#!/usr/bin/env node
// =====================================================================
// scripts/consolider-rapprochement.mjs — UN rapprochement par affaire : réunit en UNE proposition les rapprochements ouverts ou mis de côté
// qui visent la même affaire, et réexamine « RAPPROCHER ET PUBLIER » sur le dossier réuni.
//
//   node scripts/consolider-rapprochement.mjs --case FR-2026-0153                          # plan : message et boutons, aucune écriture
//   node scripts/consolider-rapprochement.mjs --case FR-2026-0153 --inclure-mis-de-cote    # y compris les propositions mises de côté (REVIEW)
//   node scripts/consolider-rapprochement.mjs --case FR-2026-0153 --inclure-mis-de-cote --ecrire   # crée la proposition consolidée (NON envoyée)
//
// Cas d'origine (14/12/2026, Lamarck) : deux messages RAPPROCHER vers FR-2026-0153 à deux minutes d'intervalle, mis de côté tous les deux.
// Le moteur Discovery applique désormais la règle au fil de l'eau (lib/qualifier-signal : chercherRapprochementOuvert) ; ce script rattrape
// l'existant, sur demande explicite de l'éditeur. Une mise de côté (REVIEW) n'est reprise qu'avec --inclure-mis-de-cote : c'est l'éditeur qui la lève.
// Les propositions réunies SANS décision reçoivent une décision MACHINE (remplacées : leur bouton devient inerte) ; les décisions humaines ne sont
// jamais réécrites. L'ENVOI reste `telegram-v0.mjs notifier-nouvelles`. Idempotent : clé `attach|<affaire>|consolide|<empreinte des articles>`.
// =====================================================================
import { createHash } from 'node:crypto';
import { connecter } from './lib/neon.mjs';
import { fusionnerRapprochement, MACHINE_RE, DECIDEUR_MACHINE } from './lib/qualifier-signal.mjs';
import { dossierRapprocherPublier, poserPublier } from './lib/rapprocher-publier.mjs';
import { messageDecision, boutons } from './lib/discovery-messages.mjs';
import { geocoderCommune } from './lib/geocoder-commune.mjs';
import { holdsPour } from './lib/holds.mjs';
import { canonique } from './lib/preuve-claim.mjs';

const A = process.argv.slice(2);
const arg = (n) => (A.includes(n) ? A[A.indexOf(n) + 1] : null);
const CASE = arg('--case');
const ECRIRE = A.includes('--ecrire');
const MIS_DE_COTE = A.includes('--inclure-mis-de-cote');
const CI = !!process.env.CI;
if (!/^(?:FR-\d{4}-\d{4}|POC-\d+)$/.test(CASE || '')) { console.error('--case <FR-AAAA-NNNN> requis'); process.exit(1); }

const { sql } = connecter();
const rows = (await sql`
  select proposal_id::text pid, dedup_key, recommendation, payload, decision::text decision, decided_by, applied_at,
         exists (select 1 from telegram_envois t where t.cle = proposal_id::text) envoye
    from new_case_proposals
   where attach_case_id = ${CASE} and payload ? 'attach' and created_at > now() - interval '45 days'
     and ((decision is null and applied_at is null) or decision = 'REVIEW_REQUIRED')
   order by created_at`).filter((r) => !MACHINE_RE.test(r.decided_by || '') && (MIS_DE_COTE || r.decision !== 'REVIEW_REQUIRED'));
if (!rows.length) { console.log(`${CASE} : aucun rapprochement ouvert${MIS_DE_COTE ? ' ni mis de côté' : ' (les mises de côté exigent --inclure-mis-de-cote)'} — rien à consolider`); process.exit(0); }

// Réunion chronologique, puis retrait des articles DÉJÀ rattachés à l'affaire (un rapprochement appliqué entre-temps).
let p = rows.map((r) => r.payload).reduce((a, b) => fusionnerRapprochement(a, b));
const connues = new Set((await sql`select url from sources where case_id = ${CASE}`).map((s) => canonique(s.url)));
p.attach.nouvelles = (p.attach.nouvelles || []).filter((n) => !connues.has(canonique(n.url)));
if (!p.attach.nouvelles.length) { console.log(`${CASE} : tous les articles sont déjà rattachés — rien à proposer`); process.exit(0); }
p = poserPublier(p, await dossierRapprocherPublier({ sql, case_id: CASE, payload: p, geocoder: geocoderCommune, holds: holdsPour('carte') }));
p.consolide_de = rows.map((r) => r.pid.slice(0, 8));
delete p.remplace;
const recommendation = rows.some((r) => r.recommendation === 'ATTACH_EXISTING') ? 'ATTACH_EXISTING' : 'REVIEW';
const empreinte = createHash('sha1').update(p.attach.nouvelles.map((n) => canonique(n.url)).sort().join('\n')).digest('hex').slice(0, 12);
const dedup = `attach|${CASE}|consolide|${empreinte}`;

console.log(`${CASE} : ${rows.length} proposition(s) réunie(s) (${rows.map((r) => `${r.pid.slice(0, 8)}:${r.decision || (r.envoye ? 'envoyée' : 'non envoyée')}`).join(', ')}) → ${p.attach.nouvelles.length} article(s) nouveau(x) · `
  + (p.attach.publier ? `RAPPROCHER ET PUBLIER${p.attach.publier.etat ? ` (état « ${p.attach.publier.etat.de} » → « ${p.attach.publier.etat.vers} »)` : ''}` : `RAPPROCHER seul (publication non proposée : ${(p.attach.publication_non || []).join(' ; ') || '—'})`));
if (!CI) {
  console.log('\n' + messageDecision(p, recommendation).replace(/<\/?b>/g, '') + '\n');
  console.log('boutons : ' + boutons(recommendation, 'abcdef12', p).inline_keyboard.flat().map((b) => b.text).join(' | '));
}
if (!ECRIRE) { console.log('\nplan : aucune écriture (ajouter --ecrire)'); process.exit(0); }

const [deja] = await sql`select proposal_id::text pid from new_case_proposals where dedup_key = ${dedup}`;
if (deja) { console.log(`déjà consolidée : ${deja.pid.slice(0, 8)} (aucun doublon)`); process.exit(0); }
const ouvertes = rows.filter((r) => !r.decision).map((r) => r.pid);
const [o] = await sql`
  with nouvelle as (
    insert into new_case_proposals (dedup_key, recommendation, attach_case_id, payload)
    values (${dedup}, ${recommendation}, ${CASE}, ${JSON.stringify(p)}::jsonb) returning proposal_id::text pid),
  anciennes as (
    update new_case_proposals set decision = 'REJECT'::proposal_decision, decided_by = ${DECIDEUR_MACHINE}, decided_at = now(), applied_at = now(),
           decision_comment = 'SUPERSEDED — réunie dans un rapprochement consolidé (une affaire, un rapprochement) ; ce bouton est inerte'
     where proposal_id = any(${ouvertes}::uuid[]) and decision is null and applied_at is null returning 1)
  select (select pid from nouvelle) pid, (select count(*)::int from anciennes) n`;
console.log(`proposition consolidée ${o.pid.slice(0, 8)} créée (NON envoyée : telegram-v0.mjs notifier-nouvelles) · ${o.n} proposition(s) ouverte(s) rendue(s) inerte(s)`);
process.exit(0);
