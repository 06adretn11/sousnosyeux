#!/usr/bin/env node
// =====================================================================
// scripts/consolider-doublon.mjs — réconcilier DEUX fiches qui décrivent UNE affaire (doublon démontré), sans rien supprimer.
//
//   … --garde FR-2026-0146 --retire FR-2026-0147 --motif "…"                 PLAN (défaut) : lecture seule, affiche l'empreinte du plan
//   … --ecrire --mandat JJ/MM/AAAA --plan <empreinte> --confirmation GO-CONSOLIDATION-FR-2026-0147-VERS-FR-2026-0146
//   … --annuler [--ecrire --mandat JJ/MM/AAAA --confirmation GO-ANNULATION-FR-2026-0147-VERS-FR-2026-0146]     retour arrière (plan par défaut)
// En CI : workflow « sny-correction-donnees » (écriture depuis main seulement).
//
// Même convention que docs/industrialisation/consolidations-30-10.mjs (PARIS-009, PARIS-010…) :
//   · la fiche CONSERVÉE (canonique) est la plus ancienne et reste publique, inchangée dans son contenu ;
//   · les sources de la fiche retirée qui ne figurent pas déjà sur la canonique sont RÉAFFECTÉES (même ligne, autre affaire) : aucune source perdue ;
//   · la fiche en double passe à « retirée » (aucune suppression : l'affaire, ses sources restantes, ses revues et sa proposition d'origine restent en base) ;
//   · chaque écriture laisse une revue ; la proposition d'origine garde son identité, sa décision et sa date (seule une note de réconciliation est ajoutée) ;
//   · l'ancienne adresse est préservée par data/redirections-affaires.json (alias lu par la page d'accueil : /#affaire-<ancien id> → /#affaire-<id conservé>).
// Aucune approbation humaine n'est créée : les sources rattachées figuraient déjà sur la fiche retirée, publiée ; la revue le dit.
//
// UNE transaction sérialisable, contrôlée avant et après : tout est écrit, ou rien. La revue de la fiche retirée porte l'état d'avant (« retour arrière : {…} »),
// que --annuler relit : sources à leur place, source principale d'origine, fiche republiée, alias retiré. Rejouer une consolidation faite ne change rien ;
// une consolidation annulée peut être refaite, sur un nouveau plan.
// Refus (échec fermé) : fiche introuvable ; communes différentes ; fiche conservée non publique ; fiche à retirer ni publiée, ni déjà retirée par CETTE consolidation.
// =====================================================================
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { connecter } from './lib/neon.mjs';

const A = process.argv.slice(2);
const val = (n) => (A.includes(n) ? A[A.indexOf(n) + 1] : null);
const ECRIRE = A.includes('--ecrire'), ANNULER = A.includes('--annuler');
const GARDE = val('--garde'), RETIRE = val('--retire'), MOTIF = val('--motif'), MANDAT = val('--mandat');
const refus = (m, code = 1) => { console.error(`REFUS : ${m}`); process.exit(code); };
const ID = /^(?:FR-\d{4}-\d{4}|PARIS-\d{3}|POC-\d{2})$/;
if (!ID.test(GARDE || '') || !ID.test(RETIRE || '') || GARDE === RETIRE || (!ANNULER && (!MOTIF || MOTIF.length < 30))) {
  console.error('usage : --garde <id> --retire <id> --motif "<démonstration de l’identité, ≥ 30 caractères>" [--ecrire …] | --annuler'); process.exit(2);
}
// La confirmation engage le COUPLE et son SENS ; le mandat est celui de CETTE décision, daté (la revue en garde la trace).
const CONFIRMATION = `GO-${ANNULER ? 'ANNULATION' : 'CONSOLIDATION'}-${RETIRE}-VERS-${GARDE}`;
if (ECRIRE && val('--confirmation') !== CONFIRMATION) refus(`confirmation attendue ${CONFIRMATION}`, 2);
if (ECRIRE && !/^\d{2}\/\d{2}\/\d{4}$/.test(MANDAT || '')) refus('--ecrire exige --mandat JJ/MM/AAAA (date du GO de l’éditeur pour cette décision)', 2);
const PAR = `Agent Claude (réconciliation d’un doublon, mandat de l’éditeur du ${MANDAT} — pas un clic Telegram)`;
const JOUR = new Date().toISOString().slice(0, 10);
const REDIRECTIONS = new URL('../data/redirections-affaires.json', import.meta.url);
const { sql } = connecter();

const lireCas = async (id) => (await sql`select case_id, commune, publication_status::text ps, etablissement from cases where case_id = ${id}`)[0];
const lireSources = (id) => sql`select source_id::text source_id, url, media, is_primary from sources where case_id = ${id} order by publication_date, url, source_id`;
const g = await lireCas(GARDE), r = await lireCas(RETIRE);
if (!g || !r) refus('fiche introuvable');
if (g.commune !== r.commune) refus('communes différentes — ce n’est pas démontré comme un doublon');
// Dernière réconciliation consignée sur la fiche retirée : active, annulée, ou aucune. L'état d'avant y est écrit en clair.
const [derniere] = await sql`select comment from reviews where case_id = ${RETIRE} and comment like '[Réconciliation%' order by reviewed_at desc, created_at desc limit 1`;
const active = !!derniere && !derniere.comment.startsWith('[Réconciliation annulée');
const etatAvant = (() => { try { return JSON.parse(/retour arrière : (\{.*\})/.exec(derniere?.comment ?? '')[1]); } catch { return null; } })();
const faite = active && r.ps === 'retirée' && etatAvant?.garde === GARDE;
const sg = await lireSources(GARDE), sr = await lireSources(RETIRE);

// Contrôle DANS la transaction : une condition fausse lève une erreur de conversion, donc annule tout. Le CAST porte sur un CASE non constant.
const verifier = (texte, params) => sql.query(`select cast(case when ${texte} then '1' else 'ETAT_NON_ATTENDU' end as int) ok`, params);
const etatDe = (id, ps, n) => verifier('(select publication_status::text from cases where case_id = $1) = $2 and (select count(*) from sources where case_id = $1) = $3 and (select count(*) from sources where case_id = $1 and is_primary) <= 1', [id, ps, n]);
async function transaction(E) {
  try { await sql.transaction(E, { isolationLevel: 'Serializable' }); }
  catch (e) { refus(`${/ETAT_NON_ATTENDU/.test(String(e?.message)) ? 'l’état de la base n’est pas celui du plan' : `transaction refusée par la base (SQLSTATE ${e?.code ?? '?'})`} — transaction ANNULÉE, rien n’est écrit`); }
}
const revue = (id, decision, texte) => sql`insert into reviews (case_id, reviewed_by, decision, comment) values (${id}, ${PAR}, ${decision}, ${texte})`;
function alias(poser) {
  let doc;
  try { doc = JSON.parse(readFileSync(REDIRECTIONS, 'utf8')); } catch { doc = { _meta: { note: 'Anciens identifiants d’affaires (doublons réconciliés) → affaire conservée. Lu par la page d’accueil : /#affaire-<ancien> mène à /#affaire-<conservé>. Compilé par scripts/consolider-doublon.mjs.' }, redirections: {} }; }
  if (poser) doc.redirections[RETIRE.toLowerCase()] = GARDE.toLowerCase(); else delete doc.redirections[RETIRE.toLowerCase()];
  writeFileSync(REDIRECTIONS, JSON.stringify(doc, null, 2) + '\n');
}
async function constat() { for (const id of [GARDE, RETIRE]) { const c = await lireCas(id), s = await lireSources(id); console.log(`  relu : ${id} ${c.ps}, ${s.length} source(s), principale ${s.find((x) => x.is_primary)?.media ?? 'aucune'}`); } }
const NOTE = ` · affaire créée ${RETIRE} réconciliée avec ${GARDE} (doublon établi)`;

if (ANNULER) {
  if (!faite) refus(`aucune consolidation ${RETIRE} → ${GARDE} en vigueur avec son état d’avant`);
  const { deplacees, principale } = etatAvant, surGarde = new Set(sg.map((s) => s.source_id));
  if (!deplacees.every((id) => surGarde.has(id))) refus('une source déplacée n’est plus sur la fiche conservée : retour arrière à étudier à la main');
  console.log(`ANNULATION ${RETIRE} → ${GARDE}${ECRIRE ? '' : ' (plan : aucune écriture)'}\n  ${deplacees.length} source(s) à rendre à ${RETIRE}, qui redevient « publiée »`);
  if (!ECRIRE) { console.log(`  pour écrire : --confirmation ${CONFIRMATION}`); process.exit(0); }
  await transaction([
    etatDe(GARDE, g.ps, sg.length), etatDe(RETIRE, 'retirée', sr.length),
    sql`update sources set is_primary = false where case_id = ${RETIRE} and is_primary`,
    sql`update sources set case_id = ${RETIRE}, is_primary = false where case_id = ${GARDE} and source_id = any(${deplacees}::uuid[])`,
    sql`update sources set is_primary = true where case_id = ${RETIRE} and source_id = ${principale}::uuid`,
    sql`update cases set publication_status = 'publiée', updated_at = now() where case_id = ${RETIRE} and publication_status = 'retirée'`,
    revue(RETIRE, 'validé', `[Réconciliation annulée ${JOUR}] retour à deux fiches : ${RETIRE} de nouveau publiée, ${deplacees.length} source(s) rendue(s) par ${GARDE}.`),
    revue(GARDE, 'validé', `[Réconciliation annulée ${JOUR}] ${RETIRE} redevient une fiche distincte ; ${deplacees.length} source(s) rendue(s).`),
    sql`update new_case_proposals set decision_comment = nullif(replace(decision_comment, ${NOTE}, ''), '') where created_case_id = ${RETIRE}`,
    etatDe(GARDE, g.ps, sg.length - deplacees.length), etatDe(RETIRE, 'publiée', sr.length + deplacees.length),
  ]);
  alias(false); console.log(`  ✅ consolidation annulée, état d’avant rétabli, deux revues consignées`); await constat(); process.exit(0);
}

if (faite) { console.log(`· consolidation ${RETIRE} → ${GARDE} déjà faite : rien à écrire`); await constat(); process.exit(0); }
if (g.ps !== 'publiée') refus(`la fiche conservée ${GARDE} n’est pas publique (${g.ps})`);
if (r.ps !== 'publiée') refus(`${RETIRE} n’est ni publiée, ni retirée par cette consolidation (${r.ps})`);
if (active) refus(`${RETIRE} est publiée alors qu’une réconciliation est consignée sans annulation : état à éclaircir d’abord`);

const dejaSurGarde = new Set(sg.map((x) => x.url));
const aDeplacer = sr.filter((s) => !dejaSurGarde.has(s.url)), communes = sr.filter((s) => dejaSurGarde.has(s.url));
// Le GO porte sur CE plan : tout changement des deux fiches (source, rang, statut) ou du motif change l'empreinte, et l'écriture est refusée.
const EMPREINTE = createHash('sha256').update(JSON.stringify([GARDE, RETIRE, MOTIF, g.ps, r.ps, ...[sg, sr].map((l) => l.map((s) => [s.source_id, s.url, s.is_primary]))])).digest('hex').slice(0, 16);
console.log(`${RETIRE} → ${GARDE}${ECRIRE ? '' : ' (plan : aucune écriture)'} · empreinte du plan ${EMPREINTE}`);
for (const s of aDeplacer) console.log(`  source à réaffecter : ${s.media} → ${s.url.slice(0, 90)} [${s.source_id}${s.is_primary ? ', principale' : ''}]`);
for (const s of communes) console.log(`  source déjà sur ${GARDE} : ${s.media} (la ligne reste sous ${RETIRE}, historique conservé)`);
console.log(`  ${aDeplacer.length} source(s) à réaffecter, ${communes.length} en commun ; ${GARDE} en compte ${sg.length}, en comptera ${sg.length + aDeplacer.length} · états : ${GARDE} ${g.ps}, ${RETIRE} ${r.ps}`);
if (!ECRIRE) { console.log(`  → réaffecterait les sources, retirerait ${RETIRE}, consignerait deux revues, ajouterait l’alias d’adresse\n  pour écrire : --plan ${EMPREINTE} --confirmation ${CONFIRMATION}`); process.exit(0); }
if (val('--plan') !== EMPREINTE) refus(`l’état a changé depuis le plan validé (${val('--plan') ?? 'aucun'} ≠ ${EMPREINTE}), rien n’est écrit`);

const ids = aDeplacer.map((s) => s.source_id), reste = sr.filter((s) => !ids.includes(s.source_id));
const quoi = `${ids.length} source(s) réaffectée(s)${communes.length ? `, ${communes.length} déjà présente(s) sur ${GARDE}` : ''}`;
const avant = JSON.stringify({ garde: GARDE, deplacees: ids, principale: sr.find((s) => s.is_primary)?.source_id ?? null });
await transaction([
  etatDe(GARDE, 'publiée', sg.length), etatDe(RETIRE, 'publiée', sr.length),
  // Index unique « une seule source primaire par affaire » : les lignes déplacées deviennent secondaires (la canonique a déjà sa primaire).
  sql`update sources set case_id = ${GARDE}, is_primary = false where case_id = ${RETIRE} and source_id = any(${ids}::uuid[])`,
  sql`update sources set is_primary = true where source_id = (select source_id from sources where case_id = ${RETIRE} order by publication_date, url, source_id limit 1)
       and not exists (select 1 from sources where case_id = ${RETIRE} and is_primary)`,
  sql`update cases set publication_status = 'retirée', updated_at = now() where case_id = ${RETIRE} and publication_status = 'publiée'`,
  revue(RETIRE, 'retirer', `[Réconciliation ${JOUR}] doublon établi de ${GARDE} : ${MOTIF}. Affaire, sources restantes, revues et proposition d’origine CONSERVÉES pour la traçabilité (${quoi}) ; fiche conservée : ${GARDE}. Ancienne adresse préservée par data/redirections-affaires.json. Plan ${EMPREINTE} ; retour arrière : ${avant}`),
  revue(GARDE, 'validé', `[Réconciliation ${JOUR}] fiche conservée : ${RETIRE} décrivait la même affaire (${MOTIF}). ${quoi}. Aucun contenu nouveau, aucune nouvelle approbation : les sources rattachées figuraient déjà sur la fiche publiée ${RETIRE} ; état judiciaire, établissement, rôle et nombre d’enfants de ${GARDE} inchangés.`),
  // Trace sur la proposition d'origine : identité, décision, auteur et date INTACTES ; une note seulement, et seulement si elle tient sans rien tronquer.
  sql`update new_case_proposals set decision_comment = coalesce(decision_comment, '') || ${NOTE}::text
       where created_case_id = ${RETIRE} and position(${NOTE}::text in coalesce(decision_comment, '')) = 0 and length(coalesce(decision_comment, '')) + length(${NOTE}::text) <= 500`,
  etatDe(GARDE, 'publiée', sg.length + ids.length), etatDe(RETIRE, 'retirée', reste.length),
]);
alias(true);
console.log(`  ✅ ${RETIRE} retirée (rien supprimé), ${quoi}, deux revues consignées, alias #affaire-${RETIRE.toLowerCase()} → #affaire-${GARDE.toLowerCase()}`);
await constat();
process.exit(0);
