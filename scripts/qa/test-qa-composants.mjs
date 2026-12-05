// =====================================================================
// scripts/qa/test-qa-composants.mjs — D10 / T3 (mandat du 01/12, exécuté le 05/12)
//
// « Un post défaillant n'arrête pas une fiche valide » ; « isoler les échecs sociaux et web, sauf défaut réellement commun » ;
// « une régression ne bloque que le composant concerné ».
// Vérifie, SANS lancer aucune étape (fonctions pures de run-all.mjs, échecs injectés) :
//   (a) une étape sociale bloquante en échec ⇒ porte web ouverte, porte sociale fermée ;
//   (b) une étape web bloquante en échec ⇒ porte web fermée ;
//   (c) une étape commune bloquante en échec ⇒ les deux portes fermées ;
// plus la classification des étapes, la simulation d'échec SNY_QA_SIMULER_ECHEC et le câblage des workflows.
// =====================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ETAPES, COMPOSANTS, composantDe, portes, codeSortie, etapesDu, lireComposant, echecsSimules, composantsInconnus } from './run-all.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
let echecs = 0;
const t = (nom, f) => { try { f(); console.log(`  ✅ ${nom}`); } catch (e) { echecs++; console.log(`  ❌ ${nom}\n     ${e.message.split('\n')[0]}`); } };

const R = (composant, ok, bloquant = true) => ({ nom: `${composant}-${ok ? 'ok' : 'ko'}`, composant, ok, bloquant });
const base = [R('web', true), R('social', true), R('commun', true)];

console.log('\n1. Portes (fonction pure)');
t('tout vert ⇒ porte web et porte sociale ouvertes, sortie 0 dans les deux modes', () => {
  const p = portes(base); assert.ok(p.web.ok && p.social.ok); assert.equal(codeSortie(p), 0); assert.equal(codeSortie(p, 'social'), 0);
});
t('(a) étape SOCIALE bloquante en échec ⇒ porte web ouverte (sortie 0), porte sociale fermée (sortie 1)', () => {
  const p = portes([...base, R('social', false)]);
  assert.equal(p.web.ok, true); assert.equal(p.social.ok, false); assert.equal(p.social.echecs.length, 1);
  assert.equal(codeSortie(p), 0, 'la publication web ne doit pas être bloquée'); assert.equal(codeSortie(p, 'web'), 0); assert.equal(codeSortie(p, 'social'), 1, 'la diffusion doit être bloquée');
});
t('(b) étape WEB bloquante en échec ⇒ porte web fermée (sortie 1) ; la porte sociale n’en dépend pas', () => {
  const p = portes([...base, R('web', false)]);
  assert.equal(p.web.ok, false); assert.equal(codeSortie(p), 1); assert.equal(p.social.ok, true);
});
t('(b bis) étape sans composant déclaré = web (défaut) ⇒ porte web fermée', () => {
  const p = portes([...base, { nom: 'x', ok: false, bloquant: true }]); assert.equal(p.web.ok, false); assert.equal(p.social.ok, true);
});
t('(c) étape COMMUNE bloquante en échec ⇒ les deux portes fermées', () => {
  const p = portes([...base, R('commun', false)]);
  assert.equal(p.web.ok, false); assert.equal(p.social.ok, false); assert.equal(codeSortie(p), 1); assert.equal(codeSortie(p, 'social'), 1);
});
t('étape NON bloquante en échec (banc social, corpus) ⇒ aucune porte fermée', () => {
  const p = portes([...base, R('social', false, false), R('web', false, false)]); assert.ok(p.web.ok && p.social.ok);
});

console.log('\n2. Classification des étapes de run-all');
const SOCIAUX = ['test-relais-social', 'test-relais-instagram', 'test-parole-x', 'test-diffuser-script', 'test-buffer-sonde', 'test-diffusion-sociale', 'test-banc-social'];
const parScript = new Map(ETAPES.map((e) => [basename(e.script, '.mjs'), e]));
t('les six tests sociaux bloquants (D10) et le banc social sont du composant « social »', () => {
  for (const s of SOCIAUX) assert.equal(composantDe(parScript.get(s) ?? {}), 'social', s);
  for (const s of SOCIAUX.slice(0, 6)) assert.equal(parScript.get(s).bloquant, true, `${s} reste bloquant pour SON composant`);
});
t('ce test est « commun » et bloquant (une porte mal calculée invalide les deux)', () => {
  const e = parScript.get('test-qa-composants'); assert.ok(e); assert.equal(e.composant, 'commun'); assert.equal(e.bloquant, true);
});
t('aucun composant inconnu ; les autres étapes restent « web »', () => {
  assert.deepEqual(composantsInconnus(), []); assert.deepEqual(composantsInconnus([{ script: 'a.mjs', composant: 'mobile' }]), ['a.mjs']);
  assert.ok(COMPOSANTS.includes('web') && COMPOSANTS.includes('social') && COMPOSANTS.includes('commun'));
  for (const s of ['check-public-surface', 'test-publication', 'test-fiche-approbation', 'test-generer-fiche']) assert.equal(composantDe(parScript.get(s)), 'web', s);
});
t('--composant social : étapes sociales + communes, aucune étape web ; --composant web : l’inverse ; défaut : tout', () => {
  const so = etapesDu('social').map((e) => composantDe(e)), we = etapesDu('web').map((e) => composantDe(e));
  assert.ok(so.length >= 8 && so.every((c) => c === 'social' || c === 'commun'));
  assert.ok(we.length > 0 && we.every((c) => c === 'web' || c === 'commun'));
  assert.equal(etapesDu(null).length, ETAPES.length);
});
t('lecture de --composant : web / social acceptés, valeur inconnue ou absente refusée (échec fermé)', () => {
  assert.deepEqual(lireComposant(['node', 'run-all.mjs']), { composant: null });
  assert.deepEqual(lireComposant(['node', 'run-all.mjs', '--composant', 'social']), { composant: 'social' });
  assert.deepEqual(lireComposant(['node', 'run-all.mjs', '--composant', 'web']), { composant: 'web' });
  assert.ok(lireComposant(['node', 'run-all.mjs', '--composant', 'commun']).erreur);
  assert.ok(lireComposant(['node', 'run-all.mjs', '--composant']).erreur);
});

console.log('\n3. Échec injecté (SNY_QA_SIMULER_ECHEC) sur les VRAIES étapes de run-all');
const simuler = (env, composant = null) => { const s = echecsSimules(env); return portes(etapesDu(composant).map((e) => ({ nom: e.nom, composant: composantDe(e), bloquant: e.bloquant, ok: !s.has(basename(e.script)) }))); };
t('aucun échec injecté ⇒ portes ouvertes', () => { const p = simuler({}); assert.ok(p.web.ok && p.social.ok); assert.equal(echecsSimules({}).size, 0); });
t('(a) test-relais-social.mjs injecté en échec ⇒ QA web passe (publication), porte sociale fermée (diffusion)', () => {
  const env = { SNY_QA_SIMULER_ECHEC: 'test-relais-social.mjs' };
  assert.equal(codeSortie(simuler(env)), 0); assert.equal(codeSortie(simuler(env, 'social'), 'social'), 1);
});
t('(a) les six tests sociaux injectés ensemble ⇒ QA web passe toujours', () => {
  const env = { SNY_QA_SIMULER_ECHEC: SOCIAUX.slice(0, 6).map((s) => `${s}.mjs`).join(', ') };
  assert.equal(codeSortie(simuler(env)), 0); assert.equal(simuler(env).social.echecs.length, 6);
});
t('(b) test-publication.mjs injecté ⇒ QA web échoue', () => assert.equal(codeSortie(simuler({ SNY_QA_SIMULER_ECHEC: 'test-publication.mjs' })), 1));
t('(c) test-qa-composants.mjs (commun) injecté ⇒ les deux portes fermées', () => {
  const env = { SNY_QA_SIMULER_ECHEC: 'test-qa-composants.mjs' };
  assert.equal(codeSortie(simuler(env)), 1); assert.equal(codeSortie(simuler(env, 'social'), 'social'), 1);
});

console.log('\n4. Câblage des workflows');
const lire = (f) => readFileSync(resolve(ROOT, f), 'utf8');
for (const wf of ['.github/workflows/sny-clics.yml', '.github/workflows/sny-telegram.yml']) {
  const y = lire(wf);
  t(`${wf} : la QA avant publication reste la porte WEB (sans --composant), avant la publication`, () => {
    const i = y.search(/node scripts\/qa\/run-all\.mjs(?! --composant)/); assert.ok(i > 0); assert.ok(i < y.indexOf('sh scripts/publier-projection.sh'));
  });
  t(`${wf} : porte SOCIALE avant le relais, et le relais ne s’exécute que si elle est passée`, () => {
    const g = y.indexOf('node scripts/qa/run-all.mjs --composant social'), r = y.indexOf('node scripts/diffuser-social.mjs --ecrire');
    assert.ok(g > 0 && r > g, 'porte sociale absente ou après le relais');
    const etape = y.slice(y.lastIndexOf('- name:', r), r);
    assert.match(etape, /steps\.qa_social\.outcome == 'success'/);
    const porte = y.slice(y.lastIndexOf('- name:', g), g);
    assert.match(porte, /id: qa_social/); assert.match(porte, /continue-on-error: true/, 'un échec social ne doit pas faire échouer le passage web');
  });
}
t('sny-diffusion.yml : porte sociale bloquante avant les actions qui écrivent', () => {
  const y = lire('.github/workflows/sny-diffusion.yml');
  const g = y.indexOf('node scripts/qa/run-all.mjs --composant social'); assert.ok(g > 0 && g < y.indexOf('node scripts/diffuser-social.mjs --appliquer-migration'));
  assert.doesNotMatch(y.slice(y.lastIndexOf('- name:', g), g), /continue-on-error/);
});

console.log('');
if (echecs) { console.log(`❌ ${echecs} échec(s)`); process.exit(1); }
console.log('✅ isolation des composants QA conforme (D10/T3)');
