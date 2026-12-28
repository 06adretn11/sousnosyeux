#!/usr/bin/env node
// =====================================================================
// scripts/appliquer-correction.mjs — applique à Neon une CORRECTION DE DONNÉES versionnée (supabase/migrations/NNN_xxx.sql), depuis la CI.
//
//   node scripts/appliquer-correction.mjs 029_fr_2026_0048_correction_et_go.sql [--affaire FR-2026-0048]                    # plan : aucune écriture
//   node scripts/appliquer-correction.mjs 029_fr_2026_0048_correction_et_go.sql --affaire FR-2026-0048 --ecrire --confirmation GO-029
//
// Garde-fous : lib/correction-donnees.mjs (INSERT/UPDATE gardés sur cases, sources, reviews ; jamais de DELETE, DROP, ALTER ; jamais publication_status).
// Écriture dans UNE transaction. Ce script ne publie rien : l'exposition publique reste la projection (reconcilier-publication → project-public).
// Dépôt public ⇒ journaux publics : compteurs et valeurs de champs PUBLICS de l'affaire seulement ; jamais d'URL, de commentaire ni de nom.
// =====================================================================
import { readFileSync } from 'node:fs';
import { connecter } from './lib/neon.mjs';
import { validerNom, confirmationValide, preparer, kindsAjoutes, attendus, ecartsAttendus, enumManquantes, COLONNES_ATTENDU } from './lib/correction-donnees.mjs';

const A = process.argv.slice(2);
const nom = A.find((a) => !a.startsWith('--') && /\.sql$/.test(a));
const val = (k) => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; };
const ECRIRE = A.includes('--ecrire');
const AFFAIRE = val('--affaire');
const log = (m) => console.log(m);

const v = validerNom(nom);
if (!v.ok) { console.error(`refusé : ${v.raison}`); process.exit(2); }
if (AFFAIRE !== null && !/^(?:FR-\d{4}-\d{4}|POC-\d{2}|PARIS-\d{3})$/.test(AFFAIRE)) { console.error('refusé : --affaire attend FR-AAAA-NNNN, POC-NN ou PARIS-NNN'); process.exit(2); }
if (ECRIRE && !confirmationValide(val('--confirmation'), v.numero)) { console.error(`refusé : confirmation attendue GO-${v.numero}`); process.exit(2); }

const texte = readFileSync(new URL(`../supabase/migrations/${nom}`, import.meta.url), 'utf8');
const p = preparer(texte, nom);
log(`${nom} : ${p.instructions.length} instruction(s) — ${p.resume.insert} insert, ${p.resume.update} update, ${p.resume.schema} schéma, ${p.resume.lecture} lecture`);
if (!p.ok) { console.error(`REFUS :\n  · ${p.refus.join('\n  · ')}`); process.exit(2); }
// État attendu déclaré dans la migration (avant / après / enum) : vérifié en plan ET en écriture ; un champ attendu exige --affaire.
const att = attendus(texte, nom);
if (!att.ok) { console.error(`REFUS :\n  · ${att.refus.join('\n  · ')}`); process.exit(2); }
if ((att.avant.length || att.apres.length) && !AFFAIRE) { console.error('refusé : la migration déclare un état attendu d’affaire, --affaire requis'); process.exit(2); }
log(`état attendu : ${att.avant.length} avant, ${att.apres.length} après, ${att.enumApres.length} valeur(s) d’enum, ${att.controleAvant.length + att.controleApres.length} contrôle(s) SQL (fichier épinglé)`);

const { sql } = connecter();
// Assertions « après » exécutées DANS la transaction : un UPDATE à 0 ligne (état inchangé) la fait échouer et l'annule. Colonnes : liste fermée ;
// contrôles SQL : seulement ceux d'un fichier épinglé (exception n° 3), relus en revue.
// Le CAST porte sur le résultat du CASE (non constant) : un cast du LITTÉRAL écrit en branche serait évalué dès la planification par
// Postgres (constante) et échouerait TOUJOURS, même état atteint — constaté le 28/12 sur un vrai moteur (PGlite), voir SNY_AUDIT_DELTA_FINAL.
const ASSERTION = (condition) => `select cast(case when ${condition} then '1' else 'ATTENDU_APRES_NON_ATTEINT' end as int) as attendu`;
const assertions = () => [
  ...att.apres.map((a) => sql.query(
    ASSERTION(`(select ${COLONNES_ATTENDU[a.champ]} from cases where case_id = $1) is not distinct from $2`),
    [AFFAIRE, a.valeur])),
  ...att.controleApres.map((expr) => sql.query(ASSERTION(`(${expr})`))),
];
const controlesFaux = async (liste) => { const ko = []; for (const [i, expr] of liste.entries()) if (!(await sql.query(`select (${expr}) as ok`))[0]?.ok) ko.push(`contrôle SQL n° ${i + 1}`); return ko; };

async function etat() {
  if (!AFFAIRE) return null;
  // commune : champ public (carte, fiche) — relevé pour les corrections d'arrondissement (migration 034).
  const [c] = await sql`select commune, role_mis_en_cause::text role, type_affaire::text type_affaire, statut_judiciaire::text statut, statut_des_faits::text faits,
                               enfants_concernes_public::text enfants, publication_status::text publication, fiabilite_info_10 fiabilite from cases where case_id = ${AFFAIRE}`;
  if (!c) return { absente: true };
  const [s] = await sql`select count(*)::int n, count(*) filter (where is_primary)::int principales, count(*) filter (where access_checked_at is not null)::int verifiees from sources where case_id = ${AFFAIRE}`;
  const [g] = await sql`select count(*)::int n from reviews where case_id = ${AFFAIRE} and comment like '[Publication %] GO d''Adrien : %'`;
  return { ...c, sources: s.n, sources_principales: s.principales, sources_verifiees: s.verifiees, go_publication: g.n };
}

const avant = await etat();
if (avant) log(`AVANT : ${JSON.stringify(avant)}`);
const ecartsAvant = [...ecartsAttendus(avant, att.avant), ...(await controlesFaux(att.controleAvant))];
if (ecartsAvant.length) { console.error(`REFUS : état AVANT non conforme (déjà appliquée ou affaire différente ?)\n  · ${ecartsAvant.join('\n  · ')}`); process.exit(1); }
if (att.avant.length || att.controleAvant.length) log('état AVANT conforme');

// Modification de schéma (exception fermée : contrainte de kind du journal, additive) : DRY RUN RÉEL avant toute écriture.
//   1. définition actuelle ; 2. lignes existantes qui violeraient la nouvelle liste (doit être 0) ; 3. instructions exécutées dans une transaction
//   volontairement ANNULÉE (division par zéro finale) ; 4. définition relue : inchangée. Aucune ligne n'est modifiée ; seul un comptage par kind est lu.
const lecture = p.instructions.filter((i) => /^\s*select\b/i.test(i));
const ecritures = p.instructions.filter((i) => !/^\s*select\b/i.test(i));
const kindsNouveaux = ecritures.map((i) => kindsAjoutes(String(i).replace(/\s+/g, ' ').trim())).find(Boolean) ?? null;
// Définition relue avant/après l'essai : contrainte de kind ET valeurs de l'enum statut_judiciaire (deux exceptions fermées, voir lib/correction-donnees.mjs).
const definition = async () => `${(await sql`select pg_get_constraintdef(oid) d from pg_constraint where conname = 'telegram_journal_kind_check'`)[0]?.d ?? '(absente)'} · statut_judiciaire ${(await sql`select enum_range(null::statut_judiciaire)::text r`)[0]?.r ?? '?'}`;
if (p.resume.schema) {
  let conforme = true;
  const d0 = await definition();
  log(`contrainte actuelle : ${d0}`);
  const parKind = await sql`select kind, count(*)::int n from telegram_journal group by kind order by kind`;
  log(`lignes par kind : ${parKind.map((r) => `${r.kind} ${r.n}`).join(' · ') || 'aucune'}`);
  const hors = kindsNouveaux ? parKind.filter((r) => !kindsNouveaux.includes(r.kind)) : [];
  log(`lignes existantes hors de la nouvelle liste : ${hors.reduce((a, r) => a + r.n, 0)} (doit être 0)`);
  if (hors.length) conforme = false;
  if (!ECRIRE) {
    try { await sql.transaction([...ecritures.map((i) => sql.query(i)), sql`select 1 / 0 as annulation_volontaire`]); log('ANOMALIE : la transaction d’essai n’a pas été annulée'); conforme = false; }
    catch (e) { const ok = /division by zero/i.test(String(e?.message)); log(ok ? 'essai : instructions valides, transaction ANNULÉE comme prévu' : `essai : instruction refusée par la base (SQLSTATE ${e?.code ?? '?'})`); if (!ok) conforme = false; }
    const d1 = await definition();
    log(`contrainte après essai : ${d1 === d0 ? 'INCHANGÉE' : 'MODIFIÉE (anomalie)'}`);
    if (d1 !== d0) conforme = false;
  }
  if (!conforme) { console.error('REFUS : dry run de schéma non conforme'); process.exit(1); }
}
// Essai des écritures de données avec l'état attendu APRÈS, dans une transaction volontairement ANNULÉE : un UPDATE à 0 ligne est refusé dès le plan.
if (!ECRIRE && (att.apres.length || att.controleApres.length) && !p.resume.schema) {
  try { await sql.transaction([...ecritures.map((i) => sql.query(i)), ...assertions(), sql`select 1 / 0 as annulation_volontaire`]); console.error('REFUS : la transaction d’essai n’a pas été annulée'); process.exit(1); }
  catch (e) {
    const m = String(e?.message);
    if (/ATTENDU_APRES_NON_ATTEINT/.test(m)) { console.error('REFUS : l’essai n’atteint pas l’état APRÈS attendu (UPDATE à 0 ligne ?) — transaction annulée'); process.exit(1); }
    if (!/division by zero/i.test(m)) { console.error(`REFUS : essai refusé par la base (SQLSTATE ${e?.code ?? '?'})`); process.exit(1); }
    log('essai : état APRÈS atteint, transaction ANNULÉE comme prévu');
  }
}
if (!ECRIRE) { log(`plan seulement (aucune écriture)${p.resume.schema ? ' — dry run de schéma CONFORME' : ''}`); process.exit(0); }

try { await sql.transaction([...ecritures.map((i) => sql.query(i)), ...(p.resume.schema ? [] : assertions())]); }
catch (e) {
  const m = String(e?.message);
  console.error(/ATTENDU_APRES_NON_ATTEINT/.test(m) ? 'REFUS : état APRÈS attendu non atteint (UPDATE à 0 ligne ?) — transaction ANNULÉE, rien n’est écrit' : `REFUS : transaction refusée par la base (SQLSTATE ${e?.code ?? '?'}) — rien n’est écrit`);
  process.exit(1);
}
for (const q of lecture) log(`contrôle : ${JSON.stringify(await sql.query(q))}`);
log(`✅ ${p.instructions.length} instruction(s) appliquée(s) dans une transaction`);
const apres = await etat();
if (apres) log(`APRÈS : ${JSON.stringify(apres)}`);
// Relecture après validation (l'ajout d'une valeur d'enum ne se relit qu'une fois validé) : un écart est signalé en échec.
const ecartsApres = [...ecartsAttendus(apres, att.apres), ...(await controlesFaux(att.controleApres))];
if (att.enumApres.length) ecartsApres.push(...enumManquantes((await sql`select enum_range(null::statut_judiciaire)::text r`)[0]?.r, att.enumApres).map((v) => `valeur d’enum absente : ${v}`));
if (ecartsApres.length) { console.error(`ÉCHEC : état APRÈS non conforme\n  · ${ecartsApres.join('\n  · ')}`); process.exit(1); }
if (att.apres.length || att.enumApres.length || att.controleApres.length) log('état APRÈS conforme');
process.exit(0);
