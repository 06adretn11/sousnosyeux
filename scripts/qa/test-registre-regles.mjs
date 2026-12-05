#!/usr/bin/env node
// scripts/qa/test-registre-regles.mjs — le registre exécutable des règles est cohérent, à jour, et détecte une décision modifiée sans réévaluation.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { DECISIONS, STATUTS_COUVERTURE } from '../referentiel/couverture-source.mjs';
import { verifier, empreinte, vue } from '../referentiel/registre.mjs';
import { REGLES } from '../referentiel/registre-source.mjs';
import { EVALUATIONS } from '../referentiel/evaluations.mjs';
import { SCENARIOS } from './test-banc-reference.mjs';
import { ETAPES } from './run-all.mjs';
import { trace, VERSION_DOCTRINE } from '../referentiel/trace.mjs';
import { rapport } from '../referentiel/rapport-hebdo.mjs';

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
t('statuts honnêtes : test local ≠ test CI ; déploiement ≠ vérification ; « vérifiée » exige une occasion réelle { objet, le, constat }', () => {
  const base = REGLES.find((r) => r.id === 'E3-ETAT-CARTE-NON-VETO'), ev = { [base.id]: EVALUATIONS[base.id] };
  const ec = (r) => verifier({ regles: [{ ...base, ...r }], evaluations: ev }).ecarts.join(' | ');
  assert.match(ec({ cycle: 'testee_ci' }), /sans preuve CI/);
  assert.doesNotMatch(ec({ cycle: 'testee_ci', preuve_ci: 'sny-qa-pr run 1' }), /preuve CI/);
  assert.match(ec({ cycle: 'deployee', preuve_ci: 'x' }), /sans preuve de déploiement/);
  assert.match(ec({ cycle: 'verifiee', preuve_ci: 'x', preuve_deploiement: 'y' }), /un déploiement n’est pas une vérification/);
  assert.match(ec({ cycle: 'verifiee', preuve_ci: 'x', preuve_deploiement: 'y', preuve_production: 'une semaine sans erreur' }), /occasion réelle/);
  assert.equal(ec({ cycle: 'verifiee', preuve_ci: 'x', preuve_deploiement: 'y', preuve_production: { objet: 'FR-2026-0115', le: '2026-12-08', constat: 'fiche servie contrôlée' } }), '');
  assert.ok(!REGLES.some((r) => ['testee_ci', 'deployee', 'verifiee'].includes(r.cycle) && !r.preuve_ci), 'statut CI revendiqué sans passage CI');
});
t('une HYPOTHÈSE d’implémentation modifiée (seuil de lecture partielle) est détectée comme une décision modifiée', () => {
  const regles = REGLES.map((r) => (r.id === 'E2-ACCES-LECTURE-PARTIELLE' ? { ...r, hypotheses: r.hypotheses.map((x, i) => (i === 0 ? { ...x, valeur: '≥ 100 caractères' } : x)) } : r));
  assert.deepEqual(verifier({ regles }).impacts.map((i) => i.id), ['E2-ACCES-LECTURE-PARTIELLE']);
});
t('couverture des décisions : les 96 entrées de l’annexe présentes une fois ; statuts fermés ; « couverte » ⇒ entrée de registre réelle ; chemins existants', () => {
  const annexe = [...lire('docs/referentiel/ANNEXE_96_ENTREES.md').matchAll(/^\| ([A-Z]{2,4}-\d{2}) \|/gm)].map((x) => x[1]);
  assert.equal(annexe.length, 96);
  const ids = DECISIONS.map((d) => d.id);
  assert.deepEqual(ids.filter((id) => !/^ULT-/.test(id)), annexe, 'ordre ou présence des 96');
  assert.equal(new Set(ids).size, ids.length, 'identifiant en double');
  const regles = new Set(REGLES.map((r) => r.id));
  for (const d of DECISIONS) {
    assert.ok(d.statut in STATUTS_COUVERTURE, `${d.id} : statut`); assert.match(d.regle, /^(E[1-5]|F[1-6]|T[1-4])$/, d.id);
    if (d.statut === 'couverte') assert.ok(d.registre.length && d.registre.every((r) => regles.has(r)), `${d.id} : couverte sans entrée de registre réelle`);
    for (const f of [...d.code, ...d.tests]) assert.ok(existsSync(racine(f.replace(/:\d+$/, ''))), `${d.id} : ${f} introuvable`);
    if (d.statut === 'remplacee') assert.ok(ids.includes(d.remplacee_par), `${d.id} : remplacée par une décision inconnue`);
  }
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
t('rapport du lundi (A–G) : sans mesure de production, tout est « n/m » (jamais 0) ; GO échoués visibles ; une étape non mesurable reste « n/m » ; régression nommée', () => {
  const r = rapport({ m: null });
  for (const s of ['### A.', '### B.', '### C.', '### D.', '### E.', '### F.', '### G.', 'Trous d’observabilité']) assert.ok(r.includes(s), s);
  assert.match(r, /NON LUES/); assert.doesNotMatch(r, /reçus 0|échoués 0/);
  const flux = { unite: 'affaire', detectees: null, qualifiees: null, ecartees: 2, proposees: 3, approuvees: 1, publiees: null, verifiees: null, stock_ouvert: 4, ids: ['FR-2026-0115'] };
  const m = { mesure_le: '2026-12-07T06:30:00Z', flux: { premieres_fiches: flux }, go: { recus: 5, appliques: 3, echoues: 2, ids_echoues: ['u123'] }, motifs: { par_code: { HOLD: 1 }, par_classe: { regle_restrictive: 1 } }, qualite: { constats: 0, par_regle: {} }, trous: ['premieres_fiches.publiees : commit Git'] };
  const r2 = rapport({ m, b: { total: 22, ko: [{ id: 'B01', composant: 'web' }] } });
  assert.match(r2, /RÉGRESSION\*\* B01 \(web\)/); assert.match(r2, /\*\*échoués 2\*\*/); assert.match(r2, /u123/);
  assert.match(r2, /\| premieres_fiches \(affaire\) \| n\/m \| n\/m \| 2 \| 3 \| 1 \| n\/m \| n\/m \| 4 \| FR-2026-0115 \|/); assert.match(r2, /commit Git/);
});
console.log(`\n  ${ok} réussi(s), ${ko} échec(s)\n`);
process.exit(ko ? 1 : 0);
