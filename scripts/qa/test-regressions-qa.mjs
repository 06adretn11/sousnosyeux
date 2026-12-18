// =====================================================================
// scripts/qa/test-regressions-qa.mjs — RM-20261218-01 (GO d'Adrien du 18/12/2026) : régressions introduites sur main rendues visibles.
//
//   1. constats non bloquants joints à l'alerte existante de la porte sociale ; dédoublonnés (aucune répétition sans information nouvelle) ;
//   2. commits en cause nommés, ÉTABLI (un seul commit) distingué d'une HYPOTHÈSE (plusieurs, ou aucun) ;
//   3. check de PR : échec hérité de main / introduit par la PR.
// Et les invariants : le banc pilote reste NON BLOQUANT (T3), le relais reste conditionné à la seule porte, aucun nouveau workflow.
// Aucun réseau (fetch simulé), aucune base, aucun envoi.
// =====================================================================
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireRecap, composerAlerte, signature, qualifierFenetre, NIVEAUX_ATTRIBUTION, chercherFenetre, comparerEchecs, resumerComparaison, FENETRE_PORTE_H, FENETRE_CONSTATS_H } from '../lib/regressions-qa.mjs';
import { ETAPES } from './run-all.mjs';
import { esc } from '../lib/prevenir.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const lire = (f) => readFileSync(resolve(ROOT, f), 'utf8');
let echecs = 0;
const tests = [];
const t = (nom, f) => tests.push([nom, f]);
const section = (titre) => tests.push([titre, null]);
const hash = (s) => createHash('sha256').update(s).digest('hex');

// Journal réduit au format réel de run-all.mjs (couleurs ANSI comprises) et des tests (« ❌ nom — détail »).
const JOURNAL = (o = {}) => [
  '▶ [social] Pilote éditorial social (V4.1)',
  '  ✅ S02 X : conforme',
  ...(o.assertions ?? ['  ❌ S01 X : objet de la procédure — texte : Bordeaux · crèche … (détail qui ne doit jamais sortir)']),
  '════════════',
  'RÉCAPITULATIF QA — composant social',
  '════════════',
  '  ✅ PASSED  [social] Diffusion sociale (Buffer)',
  ...(o.echecs ?? []).map((n) => `  \u001b[31m❌ FAILED\u001b[0m  [social] ${n}`),
  ...(o.constats ?? ['Pilote éditorial social (V4.1) — banc d’essai']).map((n) => `  ⚠️  CONSTATS  [social] ${n}`),
  '           Non bloquant pour la publication du site (T3)',
  o.echecs?.length ? 'QA_SOCIAL_FAILED — 1 contrôle(s)' : 'QA_SOCIAL_PASSED — porte sociale ouverte',
].join('\n');

section('\n1. Lecture du journal de run-all');
t('récapitulatif : échecs bloquants, constats, assertions — NOM seul, jamais le détail', () => {
  const lu = lireRecap(JOURNAL({ echecs: ['Format abonnement'] }));
  assert.equal(lu.lisible, true);
  assert.deepEqual(lu.echecs, ['Format abonnement']);
  assert.deepEqual(lu.constats, ['Pilote éditorial social (V4.1) — banc d’essai']);
  assert.deepEqual(lu.assertions, ['S01 X : objet de la procédure']);
  assert.doesNotMatch(JSON.stringify(lu), /Bordeaux|détail/);
});
t('journal absent ou tronqué ⇒ illisible (jamais « tout va bien »)', () => {
  assert.equal(lireRecap('').lisible, false);
  assert.equal(lireRecap('▶ étape\n  ❌ x — y').lisible, false);
});

section('\n2. Orientation 1 — constats dans l’alerte existante, dédoublonnés');
t('porte fermée ⇒ alerte « Porte sociale fermée » (cause, 6 h — règle d’origine), constats joints', () => {
  const a = composerAlerte(lireRecap(JOURNAL({ echecs: ['Format abonnement'] })), { porteFermee: true, esc, hash });
  assert.equal(a.mode, 'fermee'); assert.equal(a.fenetreH, FENETRE_PORTE_H); assert.match(a.cle, /^porte-sociale:[0-9a-f]{16}$/);
  assert.match(a.texte, /Porte sociale fermée/); assert.match(a.texte, /Format abonnement/); assert.match(a.texte, /Constats non bloquants/); assert.match(a.texte, /S01 X/);
});
t('porte ouverte + constats ⇒ message d’information (porte ouverte, relais actif), jamais répété avant 30 jours sans constat nouveau', () => {
  const a = composerAlerte(lireRecap(JOURNAL()), { porteFermee: false, esc, hash });
  assert.equal(a.mode, 'constats'); assert.equal(a.fenetreH, FENETRE_CONSTATS_H); assert.ok(FENETRE_CONSTATS_H >= 24 * 30);
  assert.match(a.cle, /^banc-constats:/); assert.match(a.texte, /non bloquants/); assert.doesNotMatch(a.texte, /Porte sociale fermée/);
});
t('porte ouverte sans constat ⇒ aucun message', () => {
  assert.equal(composerAlerte(lireRecap(JOURNAL({ constats: [], assertions: [] })), { porteFermee: false, esc, hash }), null);
});
t('même cause ⇒ même clé (dédoublonnage) ; assertion NOUVELLE ⇒ clé nouvelle (information nouvelle)', () => {
  const k = (o) => composerAlerte(lireRecap(JOURNAL(o)), { porteFermee: false, esc, hash }).cle;
  assert.equal(k({}), k({}));
  assert.notEqual(k({}), k({ assertions: ['  ❌ S01 X : objet de la procédure — a', '  ❌ S11 X : enseignant — b'] }));
  assert.equal(signature({ echecs: ['b', 'a'] }, hash), signature({ echecs: ['a', 'b'] }, hash));
});
t('porte fermée, journal illisible ⇒ alerte quand même (jamais de silence par défaut)', () => {
  const a = composerAlerte(lireRecap(''), { porteFermee: true, esc, hash });
  assert.equal(a.mode, 'fermee'); assert.match(a.texte, /illisible/);
});

section('\n3. Orientation 2 — commits possibles : un seul commit n’est pas une preuve (arbitrage du 18/12)');
const C = (n) => Array.from({ length: n }, (_, i) => ({ sha: `${String(i).padStart(2, '0')}${'a'.repeat(38)}`, sujet: `publication: mise à jour (FR-2026-01${i})` }));
t('un seul commit ⇒ SUSPECT PRINCIPAL, nommé, jamais « établi » (réservé à une reproduction avant/après)', () => {
  const f = qualifierFenetre(C(1), { trouve: true, esc });
  assert.equal(f.niveau, 'suspect_principal'); assert.match(f.texte, /Suspect principal/); assert.match(f.texte, /Non établi/); assert.match(f.texte, /00aaaaaa/);
});
t('plusieurs commits ⇒ HYPOTHÈSES, candidats listés (5 au plus, les plus récents)', () => {
  const f = qualifierFenetre(C(8), { trouve: true, esc });
  assert.equal(f.niveau, 'hypotheses'); assert.match(f.texte, /Hypothèses/); assert.match(f.texte, /Non établi/);
  assert.match(f.texte, /07aaaaaa/); assert.doesNotMatch(f.texte, /00aaaaaa/); assert.match(f.texte, /3 plus ancien/);
});
t('aucun commit, ou passage de référence introuvable ⇒ CAUSE INDÉTERMINÉE', () => {
  for (const f of [qualifierFenetre([], { trouve: true }), qualifierFenetre([], { trouve: false })]) { assert.equal(f.niveau, 'indeterminee'); assert.match(f.texte, /Cause indéterminée/); }
});
t('aucune entrée ne rend le niveau « établi » ; les quatre niveaux sont nommés', () => {
  for (const n of [0, 1, 2, 9]) for (const trouve of [true, false]) assert.notEqual(qualifierFenetre(C(n), { trouve, esc }).niveau, 'etabli');
  assert.deepEqual(Object.keys(NIVEAUX_ATTRIBUTION), ['etabli', 'suspect_principal', 'hypotheses', 'indeterminee']);
});
const ENV = { GITHUB_REPOSITORY: 'o/r', GITHUB_RUN_ID: '100', GH_TOKEN: 'jeton-de-test', GITHUB_SHA: 'f'.repeat(40) };
const etapes = (alerte) => ({ jobs: [{ steps: [{ name: 'QA du composant social (porte de la diffusion — publication web non affectée)', conclusion: 'success' }, { name: alerte[0], conclusion: alerte[1] }] }] });
const faux = (routes, vus = []) => async (url) => { vus.push(url); const k = Object.keys(routes).find((x) => url.endsWith(x)); return k ? { ok: true, json: async () => routes[k] } : { ok: false, status: 404 }; };
t('lecture GitHub : le dernier passage où l’alerte n’est PAS partie sert de référence ; passages sautés ignorés', async () => {
  const vus = [];
  const f = await chercherFenetre({ env: ENV, esc, fetch: faux({
    'actions/runs/100': { workflow_id: 7 },
    'actions/workflows/7/runs?per_page=30&status=completed': { workflow_runs: [{ id: 100 }, { id: 99, head_sha: 'b'.repeat(40) }, { id: 98, head_sha: 'c'.repeat(40) }, { id: 97, head_sha: 'd'.repeat(40) }] },
    'actions/runs/99/jobs?filter=latest': { jobs: [{ steps: [{ name: 'QA du composant social', conclusion: 'skipped' }] }] },
    'actions/runs/98/jobs?filter=latest': etapes(['Alerter si la porte sociale est fermée ou si le banc a des constats', 'success']),
    'actions/runs/97/jobs?filter=latest': etapes(['Alerter si la porte sociale est fermée', 'skipped']),
    [`compare/${'d'.repeat(40)}...${'f'.repeat(40)}`]: { commits: [{ sha: 'e'.repeat(40), commit: { message: 'publication: mise à jour validée (FR-2026-0154)\n\ncorps' } }] },
  }, vus) });
  assert.equal(f.niveau, 'suspect_principal'); assert.match(f.texte, /FR-2026-0154/); assert.doesNotMatch(f.texte, /corps/);
  assert.ok(vus.every((u) => u.startsWith('https://api.github.com/repos/o/r/')), 'seule l’API GitHub du dépôt est lue');
});
t('contexte GitHub absent ou API en panne ⇒ null, jamais d’exception (l’alerte part quand même)', async () => {
  assert.equal(await chercherFenetre({ env: {}, fetch: faux({}) }), null);
  assert.equal(await chercherFenetre({ env: ENV, fetch: async () => { throw new Error('réseau'); } }), null);
});

section('\n4. Orientation 3 — check de PR : hérité de main / introduit par la PR');
t('comparaison par étape : hérité (des deux côtés), introduit (PR seule), corrigé (base seule)', () => {
  const c = comparerEchecs({ echecs: ['A', 'B'], constats: ['K'] }, { echecs: ['A', 'C'], constats: ['K'] });
  assert.deepEqual(c.echecs, { herites: ['A'], introduits: ['B'], corriges: ['C'] });
  assert.deepEqual(c.constats.herites, ['K']);
});
t('résumé : « tous hérités de main » quand la PR n’introduit rien ; base non rejouable ⇒ origine non déterminée', () => {
  assert.match(resumerComparaison(comparerEchecs({ echecs: ['A'], constats: [] }, { echecs: ['A'], constats: [] })), /Tous les échecs bloquants sont hérités de main/);
  assert.match(resumerComparaison(comparerEchecs({ echecs: ['B'], constats: [] }, { echecs: [], constats: [] })), /1 échec\(s\) introduit\(s\) par la PR/);
  assert.match(resumerComparaison(null, { baseLisible: false }), /non déterminée/);
});

section('\n5. Invariants et câblage');
t('le banc pilote reste NON BLOQUANT (T3, maintenu provisoirement le 18/12)', () => {
  const b = ETAPES.find((e) => e.script === 'scripts/qa/test-banc-social.mjs');
  assert.equal(b.bloquant, process.argv.includes('--strict'));
});
t('run-all écrit constats=true|false (sortie GitHub) sans changer aucune porte', () => {
  const s = lire('scripts/qa/run-all.mjs');
  assert.match(s, /`constats=\$\{resume\.some\(\(r\) => !r\.ok && !r\.bloquant\)\}`/);
});
for (const wf of ['sny-clics', 'sny-telegram']) {
  t(`${wf} : l’alerte part sur porte fermée OU constats ; le relais reste conditionné à la seule porte`, () => {
    const y = lire(`.github/workflows/${wf}.yml`);
    const i = y.indexOf('node scripts/alerte-porte-sociale.mjs'); assert.ok(i > 0);
    const bloc = y.slice(y.lastIndexOf('- name:', i), i);
    assert.match(bloc, /steps\.qa_social\.outcome == 'failure' \|\| steps\.qa_social\.outputs\.constats == 'true'/);
    assert.match(bloc, /continue-on-error: true/); assert.match(bloc, /PORTE: \$\{\{ steps\.qa_social\.outcome \}\}/); assert.match(bloc, /GH_TOKEN/);
    const r = y.indexOf('node scripts/diffuser-social.mjs --ecrire');
    assert.match(y.slice(y.lastIndexOf('- name:', r), r), /if: \$\{\{ !cancelled\(\) && steps\.qa_social\.outcome == 'success' \}\}/);
  });
}
t('sny-qa-pr : rejeu sur la base SEULEMENT en cas d’échec, journaux des deux QA conservés', () => {
  const y = lire('.github/workflows/sny-qa-pr.yml');
  const i = y.indexOf('node scripts/qa/echec-herite.mjs'); assert.ok(i > 0);
  assert.match(y.slice(y.lastIndexOf('- name:', i), i), /if: failure\(\) && github\.event_name == 'pull_request'/);
  assert.match(y, /tee "\$RUNNER_TEMP\/qa\.log"/); assert.match(y, /tee "\$RUNNER_TEMP\/qa-social\.log"/);
  assert.match(lire('scripts/qa/echec-herite.mjs'), /process\.exit\(0\)/);
});
t('aucun nouveau workflow (la remontée l’exclut)', () => {
  const wfs = readdirSync(resolve(ROOT, '.github/workflows'));
  assert.ok(!wfs.some((f) => /regression|herite|main-push/i.test(f)), wfs.join(', '));
});
t('l’alerte n’écrit dans le journal public qu’un booléen (aucun intitulé, aucun texte)', () => {
  const s = lire('scripts/alerte-porte-sociale.mjs');
  for (const m of s.matchAll(/console\.log\(([^;]*)\);/g)) assert.doesNotMatch(m[1], /texte|fenetre\.|lireRecap|echecs|assertions/);
});

for (const [nom, f] of tests) {
  if (!f) { console.log(nom); continue; }
  try { await f(); console.log(`  ✅ ${nom}`); } catch (e) { echecs++; console.log(`  ❌ ${nom}\n     ${e.message.split('\n')[0]}`); }
}
console.log('');
if (echecs) { console.log(`❌ ${echecs} échec(s)`); process.exit(1); }
console.log('✅ régressions de main rendues visibles (RM-20261218-01) : constats dédoublonnés, commits en cause, échec hérité de main');
