#!/usr/bin/env node
// scripts/qa/test-registre-regles.mjs — le registre exécutable des règles est cohérent, à jour, et détecte une décision modifiée sans réévaluation.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifier, empreinte, vue } from '../referentiel/registre.mjs';
import { REGLES } from '../referentiel/registre-source.mjs';
import { EVALUATIONS } from '../referentiel/evaluations.mjs';
import { SCENARIOS } from './test-banc-reference.mjs';
import { ETAPES } from './run-all.mjs';
import { trace, VERSION_DOCTRINE } from '../referentiel/trace.mjs';
import { synthJournal, rapport } from '../referentiel/rapport-hebdo.mjs';

const racine = (p) => new URL(`../../${p}`, import.meta.url);
const lire = (p) => readFileSync(racine(p), 'utf8').replace(/\r\n/g, '\n');
const banc = new Set(SCENARIOS.map((s) => s.id));
const etapes = new Set(ETAPES.map((e) => e.script));
let ok = 0, ko = 0;
const t = (nom, f) => { try { f(); ok++; console.log(`  ✓ ${nom}`); } catch (e) { ko++; console.log(`  ✘ ${nom}\n      ${String(e.message).split('\n')[0].slice(0, 400)}`); } };

t('registre réel : cadre E/F/T, fichiers existants, scénarios du banc et tests exécutés par la QA, décisions toutes réévaluées', () => {
  const { ecarts } = verifier({ banc, etapes });
  assert.deepEqual(ecarts, []);
});
t('garde : une décision MODIFIÉE sans réévaluation est détectée, avec la liste de ce qu’il faut revoir', () => {
  const regles = REGLES.map((r) => (r.id === 'E3-ETAT-CARTE-NON-VETO' ? { ...r, decision: { ...r.decision, texte: r.decision.texte + ' (modifié)' } } : r));
  const { ecarts, impacts } = verifier({ regles });
  assert.equal(impacts.length, 1); assert.equal(impacts[0].id, 'E3-ETAT-CARTE-NON-VETO');
  assert.ok(impacts[0].revoir.includes('composant scripts/lib/fiche-composer.mjs') && impacts[0].revoir.includes('scénario B01'), impacts[0].revoir.join(' ; '));
  assert.ok(ecarts.some((e) => /SANS RÉÉVALUATION/.test(e)));
});
t('garde : un PARAMÈTRE commun modifié (paywall_veto) exige la réévaluation des règles qui le lisent', () => {
  const params = JSON.parse(lire('data/parametres-editoriaux.json'));
  params.acces_sources.paywall_veto = true;
  const { impacts } = verifier({ params });
  assert.deepEqual(impacts.map((i) => i.id), ['E2-ACCES-LECTURE-PARTIELLE']);
});
t('cycle : « déployée » ou « vérifiée » sans preuve de production est refusé ; « testée » sans test aussi', () => {
  const base = REGLES.find((r) => r.id === 'E3-ETAT-CARTE-NON-VETO');
  assert.ok(verifier({ regles: [{ ...base, cycle: 'verifiee' }], evaluations: { [base.id]: EVALUATIONS[base.id] } }).ecarts.some((e) => /sans preuve de production/.test(e)));
  assert.ok(verifier({ regles: [{ ...base, tests: { scripts: [], banc: [] } }], evaluations: { [base.id]: EVALUATIONS[base.id] } }).ecarts.some((e) => /sans aucun test/.test(e)));
});
t('aucune règle n’est déclarée vérifiée en production par cette PR (rien n’est fusionné)', () => {
  assert.ok(!REGLES.some((r) => r.cycle === 'verifiee'));
});
t('vues générées à jour : docs/referentiel/registre-regles.json reflète la source (sinon : node scripts/referentiel/registre.mjs ecrire)', () => {
  const servi = JSON.parse(lire('docs/referentiel/registre-regles.json')).regles.map((r) => `${r.id}|${r.empreinte}|${r.cycle}`);
  assert.deepEqual(servi, vue().map((r) => `${r.id}|${r.empreinte}|${r.cycle}`));
});
t('instructions LLM / agents conformes à la doctrine active (E5 maintenue, pas de veto paywall ni d’établissement dans les consignes)', () => {
  const sys = lire('scripts/lib/fiche-extraction.mjs');
  assert.match(sys, /N'écris JAMAIS le nom d'une personne mise en cause/);
  assert.match(lire('docs/prompt_crawler.md'), /nombre exact d'enfants/);
  for (const [f, interdit] of [['scripts/lib/fiche-extraction.mjs', /ignore (?:les )?(?:articles|sources) payant|établissement (?:est )?obligatoire/i], ['docs/referentiel/FORMAT_TRANSMISSION_DOT.md', /payant(?:e|es)? (?:est|sont) interdit/i]]) assert.ok(!interdit.test(lire(f)), `${f} : consigne contraire à la doctrine`);
});
t('chaque scénario du banc est rattaché à une règle du cadre et porte sa décision', () => {
  for (const s of SCENARIOS) { assert.match(s.regle, /^(E[1-5]|F[1-6]|T[1-4])/, s.id); assert.ok(s.decision && s.cas && s.attente, s.id); }
  const couverts = new Set(REGLES.flatMap((r) => r.tests.banc));
  assert.deepEqual(SCENARIOS.map((s) => s.id).filter((id) => !couverts.has(id)), [], 'scénario non rattaché au registre');
});
t('trace de décision : versions de composant et de doctrine, règles et action suivante, AUCUN texte éditorial', () => {
  const x = trace({ objet: 'FR-2026-0115', surface: 'fiche', composant: 'scripts/proposer-premieres-fiches.mjs', resultat: 'bloquee', motifs: ['ETAT_CARTE_EN_RETARD', 'HOLD', 'HOLD'] }).trace;
  assert.equal(x.version_doctrine, VERSION_DOCTRINE); assert.deepEqual(x.regles, ['E3', 'F5']); assert.deepEqual(x.motifs, ['ETAT_CARTE_EN_RETARD', 'HOLD']); assert.ok(x.suite);
  assert.deepEqual(Object.keys(x).sort(), ['composant', 'decision_humaine', 'motifs', 'objet', 'preuve', 'regles', 'resultat', 'suite', 'surface', 'version_composant', 'version_doctrine']);
});
t('rapport hebdomadaire : les GO non aboutis restent comptés ; sans lecture du journal, aucun chiffre de production', () => {
  const j = synthJournal([{ kind: 'clic', resultat: 'appliqué' }, { kind: 'clic', resultat: 'erreur : base périmée' }, { kind: 'clic_echec', resultat: 'x' }, { kind: 'clic_abandonne' },
    { kind: 'application', cle: 'maj-fiche:FR-2026-0115', resultat: 'bloquee', trace: { motifs: ['HOLD'], regles: ['F5'], version_doctrine: 'a' } }]);
  assert.equal(j.clics, 2); assert.equal(j.echecsGo, 3); assert.equal(j.motifs.get('HOLD'), 1); assert.equal(j.fiches.get('bloquee'), 1);
  const r = rapport({ j: null }); assert.match(r, /non lu/); assert.doesNotMatch(r, /GO \(7 j\)/);
  assert.match(rapport({ j, b: { total: 20, ko: [{ id: 'B01', composant: 'web' }] } }), /RÉGRESSION B01 \(web\)[\s\S]*3 non abouti/);
});
console.log(`\n  ${ok} réussi(s), ${ko} échec(s)\n`);
process.exit(ko ? 1 : 0);
