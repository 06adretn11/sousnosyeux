// =====================================================================
// scripts/qa/check-corpus.mjs
//
// Applique les règles éditoriales déterministes au corpus RÉEL
// (data/cases.json). Lecture seule — ne modifie jamais les données.
//
// Usage :
//   node scripts/qa/check-corpus.mjs
//   node scripts/qa/check-corpus.mjs --json
// =====================================================================

import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { checkCase, ruleDuplicates, deriveCounters } from './lib/rules.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const AS_JSON = process.argv.includes('--json');
const TODAY = new Date();

const doc = JSON.parse(await readFile(resolve(ROOT, 'data/cases.json'), 'utf8'));
const cases = doc.cases;

// Fiches individuelles approuvées (projetées dans data/evenements.json) : seule exception à « à qualifier » interdit en publication (R5).
const fichesApprouvees = new Set(Object.keys(JSON.parse(await readFile(resolve(ROOT, 'data/evenements.json'), 'utf8')).fiches_approuvees ?? {}));
const findings = [...cases.flatMap((c) => checkCase(c, TODAY, { fichesApprouvees })), ...ruleDuplicates(cases)];

// R3 SUR LA SURFACE SERVIE (audit du 23/12) : data/cases.json ne porte aucun événement, R3 y était « non exerçable » ; les dossiers
// réellement servis sont ceux de data/hub-matiere/. Alerte seulement : une échéance passée n'est pas la preuve de sa réalisation,
// la correction passe par une source (sny-maj-fiches) et le GO habituel. Le message ne cite aucun texte (journaux publics).
const { perimesTextuels, perimesResume } = await import('../lib/fiche-miseajour.mjs');
const { readdirSync } = await import('node:fs');
const LIBELLE_PERIME = { ANNONCE_ECHUE_SANS_SUITE: 'échéance annoncée passée, aucune suite datée dans le déroulé', MESURE_ANNONCEE_ECHUE: 'mesure annoncée échue, réalisation non documentée',
  ANNONCE_EN_DOUBLE: 'même échéance annoncée par plusieurs entrées', ETAT_AU_PRESENT_PERIME: 'détention dite au présent alors que le déroulé rapporte une étape ultérieure' };
const servis = new Set(cases.map((c) => c.case_id));
for (const f of readdirSync(resolve(ROOT, 'data/hub-matiere')).filter((x) => x.endsWith('.json'))) {
  const m = JSON.parse(await readFile(resolve(ROOT, 'data/hub-matiere', f), 'utf8'));
  for (const [id, d] of Object.entries(m.dossiers ?? {})) {
    if (!servis.has(id)) continue;
    const vus = new Set();
    for (const c of perimesTextuels(d, TODAY.toISOString().slice(0, 10))) {
      const k = `${c.code}|${c.echeance}`; if (vus.has(k)) continue; vus.add(k);
      findings.push({ rule: 'R3b_PEREMPTION_TEXTUELLE', severity: 'alerte', case_id: id, message: LIBELLE_PERIME[c.code], evidence: [c.code, c.echeance].filter(Boolean).join(' ') });
    }
  }
}

// BLOCS « SITUATION » ET « SUITE » (GO du 31/12/2026) : SIMULATION seulement, sur demande (--simulation-resume). Rien n'est ajouté aux constats de la CI,
// ni aux rapports, ni à Telegram, tant que l'activation n'est pas décidée. Aucun texte de fiche n'est cité.
if (process.argv.includes('--simulation-resume')) {
  const LIBELLE_RESUME = { CONTRADICTION_JUDICIAIRE: 'détention dite dans la Situation, remise en liberté rapportée ensuite', SYNTHESE_DEPASSEE: 'Situation ou Suite matériellement dépassée',
    DATE_INSUFFISANTE: 'ordre des mesures non établi : à lire dans la source', IDENTITE_INCERTAINE: 'plusieurs personnes mises en examen, une seule dans la Situation', COMPLEMENT_DOCUMENTAIRE: 'complément documentaire, sans changement de situation' };
  const lignes = [];
  for (const f of readdirSync(resolve(ROOT, 'data/hub-matiere')).filter((x) => x.endsWith('.json')))
    for (const [id, d] of Object.entries(JSON.parse(await readFile(resolve(ROOT, 'data/hub-matiere', f), 'utf8')).dossiers ?? {}))
      if (servis.has(id) && fichesApprouvees.has(id)) for (const c of perimesResume(d, TODAY.toISOString().slice(0, 10))) lignes.push({ id, ...c });
  const alertesResume = lignes.filter((l) => l.code !== 'COMPLEMENT_DOCUMENTAIRE');
  console.log(`SIMULATION péremption du résumé : ${alertesResume.length} alerte(s) sur ${new Set(alertesResume.map((l) => l.id)).size} fiche(s), ${lignes.length - alertesResume.length} complément(s) documentaire(s) sans alerte`);
  for (const l of alertesResume) console.log(`  ${l.id} ${l.code} — ${LIBELLE_RESUME[l.code]}${l.echeance ? ` (${l.echeance})` : ''}`);
  process.exit(0);
}

const bloquants = findings.filter((f) => f.severity === 'bloquant');
const alertes = findings.filter((f) => f.severity === 'alerte');

if (AS_JSON) {
  console.log(JSON.stringify({ generated_at: TODAY.toISOString(), total: cases.length, findings }, null, 2));
  process.exit(bloquants.length ? 1 : 0);
}

const counters = deriveCounters(cases);

console.log(`Corpus réel : ${cases.length} affaires (data/cases.json, généré le ${doc._meta?.generated_at ?? '?'})\n`);

const groupe = (list) => {
  const m = new Map();
  for (const f of list) {
    if (!m.has(f.rule)) m.set(f.rule, []);
    m.get(f.rule).push(f);
  }
  return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
};

console.log(`BLOQUANTS — ${bloquants.length}`);
for (const [rule, list] of groupe(bloquants)) {
  console.log(`\n  ${rule} (${list.length})`);
  for (const f of list) console.log(`    · ${f.case_id} — ${f.message}${f.evidence ? ` [${f.evidence}]` : ''}`);
}

console.log(`\n\nALERTES — ${alertes.length}`);
for (const [rule, list] of groupe(alertes)) {
  console.log(`\n  ${rule} (${list.length})`);
  const apercu = list.slice(0, 6);
  for (const f of apercu) console.log(`    · ${f.case_id} — ${f.message}${f.evidence ? ` [${f.evidence}]` : ''}`);
  if (list.length > apercu.length) console.log(`    … et ${list.length - apercu.length} autre(s)`);
}

console.log('\n\nCompteurs dérivés du corpus');
console.log(`  affaires        : ${counters.affaires}`);
console.log(`  établissements  : ${counters.etablissements}`);
console.log(`  par statut      : ${JSON.stringify(counters.par_statut)}`);
console.log(`  dernière vérif. : ${counters.derniere_verif ?? '— (aucun verified_at en base)'}`);

// Portée réelle des règles sur ce corpus : à dire explicitement, sinon un
// « 0 constat » se lit à tort comme « 0 problème ».
console.log('\nPortée des règles sur ce corpus');
const avecTexte = cases.filter((c) => c.resume_public || c.libelle_public).length;
const avecEvents = cases.filter((c) => (c.events || []).length).length;
const avecClaims = cases.filter((c) => (c.claims || []).length).length;
const avecVerif = cases.filter((c) => c.verified_at).length;
console.log(`  R1 (information interdite) : ${avecTexte}/${cases.length} fiches portent un texte public → non exerçable`);
console.log(`  R3 (échéance dépassée)     : ${avecEvents}/${cases.length} fiches portent des événements → non exerçable`);
console.log(`  R8 (affirmations sourcées) : ${avecClaims}/${cases.length} fiches portent des claims → non exerçable`);
console.log(`  R6 (péremption)            : ${avecVerif}/${cases.length} fiches portent verified_at → non exerçable`);
console.log('  Un « 0 constat » sur ces règles signifie « pas de surface à contrôler »,');
console.log('  pas « aucun défaut ». Ces surfaces arrivent avec la migration 004.');

console.log('');
console.log(bloquants.length === 0 ? 'CORPUS_CHECK_PASSED' : `CORPUS_CHECK_FAILED — ${bloquants.length} constat(s) bloquant(s)`);
process.exit(bloquants.length ? 1 : 0);
