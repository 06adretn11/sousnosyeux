#!/usr/bin/env node
// =====================================================================
// scripts/promouvoir-fiche.mjs — après « APPROUVER LA FICHE » : le dossier généré approuvé entre dans data/hub-matiere/isoles.json.
//
//   node scripts/promouvoir-fiche.mjs FR-2026-0115            # plan : dit si la promotion est permise, n'écrit rien
//   node scripts/promouvoir-fiche.mjs FR-2026-0115 --ecrire   # écrit isoles.json (puis : project-evenements, QA, commit, PR — circuit habituel)
//   node scripts/promouvoir-fiche.mjs --depuis-propositions [--ecrire]     # circuit de la CI (sny-telegram, sny-clics)
//   node scripts/promouvoir-fiche.mjs --controle-final        # relecture des autorisations JUSTE AVANT le commit/push de la CI
//
// Lecture seule sur Neon (tables reviews, new_case_proposals, cases). Refus par défaut : voir lib/promouvoir-fiche.mjs.
//
// SÉLECTION (--depuis-propositions) : sans copie locale du générateur (CI), le dossier approuvé est celui que la PROPOSITION a porté (payload.page.dossier).
// On détermine D'ABORD l'empreinte de la dernière approbation valide de l'affaire, PUIS les propositions ACCEPT qui la portent : une proposition dépassée par une
// autorisation plus récente est refusée (consignée avant son exclusion), quel que soit le dossier présent. Aucune proposition ne porte l'empreinte attendue :
// dossier présent conforme ⇒ conservation sans écriture ; contenu attendu absent ⇒ refus motivé (un GO de lot n'écrit que des revues : sa source est dans le dépôt).
//
// RELECTURE : l'état qui détermine la décision (approbations, candidats, retrait, statut en base) est relu et la décision recalculée (1) juste avant l'écriture
// d'isoles.json et (2) dans l'étape --controle-final, après QA et au plus près du commit. Une autorisation devenue différente ⇒ abandon de l'écriture concernée.
// Ce n'est pas une transaction distribuée entre Git et Neon : la fenêtre résiduelle va de la dernière relecture au push (commit + push, quelques secondes).
// =====================================================================
import { readFileSync, writeFileSync, appendFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { connecter } from './lib/neon.mjs';
import { dossierGeneree, hashDossier } from './lib/fiche-page.mjs';
import { decider, inscrire, evaluerPromotions, confirmerPlan, affairesAJour } from './lib/promouvoir-fiche.mjs';
import { defautsChronologie, appliquerRelectures } from './lib/chronologie.mjs';
import { prevenirUneFois, esc } from './lib/prevenir.mjs';
import { holdsPour, posesPour } from './lib/holds.mjs';

const A = process.argv.slice(2);
let ids = A.filter((a) => /^(?:[A-Z]+-\d{4}-\d{4}|POC-\d+|PARIS-\d+)$/.test(a));
const ECRIRE = A.includes('--ecrire');
const DEPUIS_PROPOSITIONS = A.includes('--depuis-propositions');
const CONTROLE_FINAL = A.includes('--controle-final');
if (!ids.length && !DEPUIS_PROPOSITIONS && !CONTROLE_FINAL) { console.error('usage : promouvoir-fiche.mjs <case_id>… | --depuis-propositions [--ecrire] | --controle-final'); process.exit(2); }

const racine = (f) => new URL(`../${f}`, import.meta.url);
const lire = (f) => JSON.parse(readFileSync(racine(f), 'utf8'));
const cases = lire('data/cases.json').cases;
const holds = holdsPour('fiche');   // D3
const holdsPoses = posesPour('fiche');   // GO-07 : version approuvée avant la pose du HOLD
const fichiersHubs = readdirSync(racine('data/hub-matiere/')).filter((f) => f.endsWith('.json') && f !== 'isoles.json').sort();
const hubs = fichiersHubs.map((f) => lire(`data/hub-matiere/${f}`));
const hubsModifies = new Set();
let isoles = lire('data/hub-matiere/isoles.json');
const TABLE_REPERES = lire('data/chronologie-reperes.json');
// Garde propre à chaque dossier : un défaut de chronologie refuse SA promotion (la version en ligne reste servie), il ne fait plus échouer la QA de toutes les affaires.
const controle = (id, d) => defautsChronologie(appliquerRelectures(id, d, TABLE_REPERES));
const { sql } = connecter();
const sortie = (k, v) => { if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); };

/**
 * État qui détermine la décision, relu à chaque appel : propositions ACCEPT à dossier, TOUTES les revues de ces affaires (approbations, retrait), statut en base.
 * SOBRIÉTÉ (incident Neon 10/12/2026) : le dossier d'une proposition n'est téléchargé que pour une affaire dont le dossier présent (isolé ET Hubs) n'est pas
 * déjà, partout, celui de la dernière approbation. Pour une affaire à jour, toute promotion réécrirait un contenu identique : aucune écriture possible,
 * seules les lignes « conservé » du journal disparaissent (un total les remplace). Avant : ~1,5 Mo de dossiers relus à chaque passage.
 */
async function lireEtat(base = { isoles, hubs }) {
  const legeres = await sql`select payload->'page'->>'case_id' id, left(proposal_id::text, 8) id8, proposal_id::text pid,
      to_char(decided_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US') decided_at,
      payload->'page'->>'hash' declare, payload->'page'->'mise_a_jour'->>'precedent_hash' precedent
    from new_case_proposals where decision = 'ACCEPT' and payload->'page' ? 'dossier' order by 1, 4`;
  const aff = [...new Set(legeres.map((p) => p.id))];
  const revues = aff.length ? await sql`select case_id, reviewed_by, decision::text decision, comment,
      to_char(reviewed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US') reviewed_at from reviews where case_id = any(${aff}) order by reviewed_at, review_id` : [];
  const statuts = aff.length ? await sql`select case_id, publication_status::text statut from cases where case_id = any(${aff})` : [];
  const revuesParAffaire = new Map();
  for (const r of revues) revuesParAffaire.set(r.case_id, [...(revuesParAffaire.get(r.case_id) || []), r]);
  const aJour = affairesAJour({ ids: aff, revuesParAffaire, isoles: base.isoles, hubs: base.hubs });
  const aLire = legeres.filter((p) => !aJour.has(p.id));
  const dossiers = aLire.length ? new Map((await sql`select proposal_id::text pid, payload->'page'->'dossier' dossier
      from new_case_proposals where proposal_id = any(${aLire.map((p) => p.pid)}::uuid[])`).map((r) => [r.pid, r.dossier])) : new Map();
  const propositions = aLire.map(({ pid, ...p }) => ({ ...p, dossier: dossiers.get(pid) }));
  if (aJour.size) console.log(`· ${aJour.size} affaire(s) dont le dossier présent est déjà la dernière version approuvée — conservée(s), dossiers non relus`);
  return { propositions, revuesParAffaire, statuts: new Map(statuts.map((s) => [s.case_id, s.statut])) };
}

let ecrit = 0;
if (CONTROLE_FINAL) {
  // Dossiers modifiés dans l'arbre de travail par la promotion de CE passage (comparés au dernier commit) : toujours autorisés à la relecture ?
  const auCommit = (f) => { try { return JSON.parse(execFileSync('git', ['show', `HEAD:${f}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })); } catch { return { dossiers: {} }; } };
  const avant = auCommit('data/hub-matiere/isoles.json');
  const hubsAvant = fichiersHubs.map((f) => auCommit(`data/hub-matiere/${f}`));
  const change = (a, b) => Object.keys(b.dossiers || {}).filter((id) => !a.dossiers?.[id] || hashDossier(a.dossiers[id]) !== hashDossier(b.dossiers[id]));
  const modifies = change(avant, isoles).map((id) => ({ id, hash: hashDossier(isoles.dossiers[id]) }));
  hubs.forEach((h, i) => { for (const id of change(hubsAvant[i], h)) modifies.push({ id, hash: hashDossier(h.dossiers[id]) }); });
  if (!modifies.length) { console.log('contrôle final : aucun dossier de fiche modifié dans ce passage'); process.exit(0); }
  const { plan } = evaluerPromotions({ ...(await lireEtat({ isoles: avant, hubs: hubsAvant })), isoles: avant, hubs: hubsAvant, cases, holds, holdsPoses, controle });
  const { abandonnes } = confirmerPlan(modifies, plan);
  if (abandonnes.length) {
    // Retour à l'état déjà validé (dernier commit) pour les fichiers que la promotion a fait évoluer (isoles, Hubs, événements) ; le reste du passage est recalculé
    // au prochain passage. Les étapes de publication/vérification lisent `abandonnes` pour ne pas annoncer ce qui n'est plus publié.
    execFileSync('git', ['checkout', 'HEAD', '--', 'data/hub-matiere/', 'data/evenements.json']);
    sortie('abandonnes', abandonnes.join(','));
    console.log(`· ${abandonnes.join(', ')} : ETAT_MODIFIE_PENDANT_TRAITEMENT — écriture abandonnée à la relecture finale (isoles.json et evenements.json restaurés) ; recalcul au prochain passage`);
  } else console.log(`contrôle final : ${modifies.length} dossier(s) modifié(s) toujours autorisé(s) (${modifies.map((m) => m.id).join(', ')})`);
  process.exit(0);
}

if (DEPUIS_PROPOSITIONS) {
  const { lignes, plan, bloques } = evaluerPromotions({ ...(await lireEtat()), isoles, hubs, cases, holds, holdsPoses, controle });
  for (const l of lignes) console.log(l);          // refus des anciens candidats inclus : consignés AVANT toute exclusion, même si la sélection est vide
  // Une fiche validée dont la version présente un défaut de chronologie n'est pas promue : dit UNE fois (par version), jamais en boucle à chaque passage.
  if (ECRIRE) for (const b of bloques) await prevenirUneFois(sql, { cle: `fiche-bloquee:${b.id}:${b.hash}`, resultat: 'bloquee', texte: `⚠️ <b>Fiche validée mais NON publiée</b> — ${esc(b.id)}\nLa version approuvée (empreinte ${esc(String(b.hash).slice(0, 16))}) présente un défaut de chronologie : ${esc(b.detail)}.\nLa version actuellement en ligne reste servie ; les autres publications ne sont pas retenues. Rien à décider : la version est à corriger.` });
  if (ECRIRE && plan.length) {
    // Dernière relecture avant l'écriture : même décision recalculée sur l'état courant de Neon.
    const relu = evaluerPromotions({ ...(await lireEtat()), isoles, hubs, cases, holds, holdsPoses, controle }).plan;
    const { gardes, abandonnes } = confirmerPlan(plan, relu);
    for (const id of abandonnes) console.log(`· ${id} : écriture abandonnée — ETAT_MODIFIE_PENDANT_TRAITEMENT (autorisation différente à la relecture ; recalcul au prochain passage)`);
    for (const p of gardes) {
      // Dossier de Hub (contrat lib/hub-application vérifié par `decider`) : seul `dossiers[<id>]` du Hub change ; réponses, repères, ordre et autres dossiers restent intacts.
      if (p.hub != null) { hubs[p.hub] = inscrire(hubs[p.hub], p.id, p.dossier, p.hash); hubsModifies.add(p.hub); console.log(`· ${p.id} : version approuvée écrite dans le Hub ${fichiersHubs[p.hub]}`); }
      else isoles = inscrire(isoles, p.id, p.dossier, p.hash);
      ecrit++;
    }
  }
} else {
  for (const id of ids) {
    const revues = await sql`select reviewed_by, decision::text decision, comment,
        to_char(reviewed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US') reviewed_at from reviews where case_id = ${id} order by reviewed_at, review_id`;
    const r = decider({ id, generee: dossierGeneree(id), revues, toutesRevues: revues, isoles, hubs, cases, holds });
    console.log(`· ${id} : ${r.ok ? `promotion PERMISE (empreinte ${r.hash}${r.remplace ? `, remplace la version approuvée ${r.remplace}` : ''})` : `refusée — ${r.motif}${r.hash ? ` (empreinte ${r.hash})` : ''}`}`);
    if (!r.ok || !ECRIRE) continue;
    isoles = inscrire(isoles, id, r.dossier, r.hash);
    ecrit++;
  }
}
if (ECRIRE && ecrit) {
  writeFileSync(racine('data/hub-matiere/isoles.json'), JSON.stringify(isoles, null, 2) + '\n');
  for (const i of hubsModifies) writeFileSync(racine(`data/hub-matiere/${fichiersHubs[i]}`), JSON.stringify(hubs[i], null, 2) + '\n');
  console.log(`✅ ${ecrit} dossier(s) écrit(s) (isoles.json${hubsModifies.size ? ` + Hub(s) ${[...hubsModifies].map((i) => fichiersHubs[i]).join(', ')}` : ''}) — la page se publie par le circuit habituel.`);
}
