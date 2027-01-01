// scripts/qa/test-peremption-resume.mjs — péremption des blocs « Situation » et « Suite » (lib/fiche-miseajour.mjs, perimesResume), EN SIMULATION.
// Corpus figé (24 cas qualifiés à la main le 31/12/2026, identifiants neutres) + cas indépendants synthétiques. Aucune base, aucun réseau, aucun envoi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { perimesResume } from '../lib/fiche-miseajour.mjs';
import { mesurer } from './mesurer-peremption-resume.mjs';

const F = JSON.parse(readFileSync(new URL('./fixtures/peremption-resume.json', import.meta.url), 'utf8'));
let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };
const J = F._meta.aujourdhui;
const alertes = (d, j = J) => [...new Set(perimesResume(d, j).map((c) => c.code).filter((c) => c !== 'COMPLEMENT_DOCUMENTAIRE'))];

for (const c of F.cas) t(`${c.cas} : ${c.attendu ?? 'aucune alerte'}`, () => assert.deepEqual(alertes(c.dossier), c.attendu ? [c.attendu] : []));

// ---- Cas indépendants : formulations, professions et procédures absentes du corpus -------------------------------------------------
const etape = (texte, date = null, publie_le = null, type = 'decision') => ({ date, type, texte, source: { publie_le } });
const fiche = (texte, deroule, suite = ['La personne mise en cause est présumée innocente.'], meta) => ({ situation: { decision: { titre: 'Mise en examen', meta, texte }, suite: { lignes: suite } }, deroule });
const ECROU = etape('Selon le média, la surveillante a été mise en examen et écrouée.', '2026-03-02', '2026-03-03', 'mise_en_examen');
const SIT = 'Selon le média, la surveillante a été mise en examen et écrouée le 2 mars 2026.';

t('détention puis libération, autres mots : contradiction', () => {
  assert.deepEqual(alertes(fiche(SIT, [ECROU, etape('Selon le média, la surveillante a été libérée après cinq semaines.', '2026-04-06')])), ['CONTRADICTION_JUDICIAIRE']);
  assert.deepEqual(alertes(fiche(SIT, [ECROU, etape('Selon le média, la cour a ordonné sa remise en liberté.', null, '2026-04-07')])), ['CONTRADICTION_JUDICIAIRE']);
  assert.deepEqual(alertes(fiche(SIT, [ECROU, etape('Selon le média, elle est assignée à résidence.', '2026-04-06')])), ['CONTRADICTION_JUDICIAIRE']);
});
t('libération seulement demandée, requise ou refusée ; libération antérieure ; libération déjà dite : aucune alerte', () => {
  for (const x of ['Selon le média, son avocate a demandé sa remise en liberté.', 'Selon le média, l’avocat général a requis la remise en liberté.', 'Selon le média, la cour a rejeté la demande de remise en liberté ; elle est maintenue en détention.', 'Selon le média, le parquet a fait appel de la remise en liberté.'])
    assert.deepEqual(alertes(fiche(SIT, [ECROU, etape(x, '2026-04-06')])), [], x);
  assert.deepEqual(alertes(fiche(SIT, [ECROU, etape('Selon le média, elle avait été remise en liberté après une première garde à vue.', '2026-02-10')])), []);
  assert.deepEqual(alertes(fiche(SIT, [ECROU, etape('Selon le média, elle a été remise en liberté.', '2026-04-06')], ['Évolution rapportée : Selon le média, elle a été remise en liberté le 6 avril 2026.'])), []);
});
t('détention puis libération dites dans la même phrase de la Situation, sans auxiliaire répété : aucune alerte', () =>
  assert.deepEqual(alertes(fiche('Selon le média, la surveillante a été mise en examen et écrouée, puis remise en liberté sous contrôle judiciaire.', [ECROU, etape('Selon le média, elle a été remise en liberté.', '2026-04-06')])), []));
t('détention non datée dans la Situation, libération seulement dans la Suite : synthèse dépassée', () =>
  assert.deepEqual(alertes(fiche('Selon le média, la surveillante a été mise en examen, puis écrouée.', [ECROU, etape('Selon le média, elle a été remise en liberté.', '2026-04-06')], ['Évolution rapportée : Selon le média, elle a été remise en liberté.'])), ['SYNTHESE_DEPASSEE']));
t('échéance : passée au futur → dépassée ; à venir, dite au passé ou suivie sur la même ligne → rien', () => {
  const l = 'Selon le média, le procès aura lieu le 14 septembre 2026.';
  assert.deepEqual(alertes(fiche(SIT, [ECROU], [l])), ['SYNTHESE_DEPASSEE']);
  assert.deepEqual(alertes(fiche(SIT, [ECROU], [l]), '2026-09-01'), []);
  assert.deepEqual(alertes(fiche(SIT, [ECROU], ['Selon le média, le procès était annoncé pour le 14 septembre 2026 ; sa tenue n’est pas rapportée.'])), []);
  assert.deepEqual(alertes(fiche(SIT, [ECROU], [`${l} Selon le média, l’affaire a été renvoyée au 11 mars 2027.`])), []);
});
t('échéance relative : rapportée à la date de son article ; sans date d’article → date insuffisante', () => {
  const l = 'Selon le média, le tribunal rendra sa décision dans les prochaines semaines.';
  assert.deepEqual(alertes(fiche(SIT, [ECROU, etape(l, null, '2026-10-01')], [l])), ['SYNTHESE_DEPASSEE']);
  assert.deepEqual(alertes(fiche(SIT, [ECROU, etape(l, null, '2026-12-28')], [l])), []);
  assert.deepEqual(alertes(fiche(SIT, [ECROU], [l])), ['DATE_INSUFFISANTE']);
});
t('contrôle judiciaire non daté face à une détention : l’ordre n’est pas déduit', () =>
  assert.deepEqual(alertes(fiche(SIT, [ECROU, etape('Selon un autre média, elle a été placée sous contrôle judiciaire.', null, '2026-03-20')])), ['DATE_INSUFFISANTE']));
t('plusieurs personnes mises en examen : identité incertaine, sauf si la Situation les distingue', () => {
  const deux = etape('Selon le parquet, trois éducateurs du foyer ont été mis en examen.', '2026-05-04', '2026-05-05', 'mise_en_examen');
  assert.deepEqual(alertes(fiche('Selon le média, un éducateur mis en examen a changé d’affectation.', [deux])), ['IDENTITE_INCERTAINE']);
  assert.deepEqual(alertes(fiche('Selon le média, trois éducateurs ont été mis en examen ; le premier a changé d’affectation.', [deux])), []);
});
t('étape plus récente sans changement de situation : complément documentaire, jamais une alerte', () => {
  const d = fiche(SIT, [ECROU, etape('Selon le média, une cellule d’écoute a été ouverte.', '2026-06-01', null, 'mesure_etablissement')]);
  assert.deepEqual(perimesResume(d, J).map((c) => c.code), ['COMPLEMENT_DOCUMENTAIRE']);
});
t('dossier sans résumé, vide ou incomplet : rien, sans erreur', () => { for (const d of [null, {}, { deroule: [] }, { situation: {}, deroule: [{}] }]) assert.deepEqual(perimesResume(d, J), []); });
t('changement d’année : « le 8 décembre » sans année reste signalé en janvier ; « le 8 janvier » lu en décembre ou janvier reste à venir', () => {
  const d = (jour) => fiche(`Selon le média, l'audience est fixée au ${jour}.`, [ECROU]);
  for (const j of ['2026-12-31', '2027-01-01', '2027-02-15']) assert.deepEqual(alertes(d('8 décembre'), j), ['SYNTHESE_DEPASSEE'], j);
  assert.deepEqual(alertes(d('8 janvier'), '2027-01-01'), []);
  assert.deepEqual(alertes(d('8 janvier'), '2027-01-09'), ['SYNTHESE_DEPASSEE']);
});
// ---- Mesure sur cas indépendants (mesurer-peremption-resume.mjs) et étape du cycle ----
const PERIMEE = F.cas.find((c) => c.attendu).dossier, SAINE = F.cas.find((c) => !c.attendu && c.dossier?.situation?.decision).dossier;
const autre = (d) => ({ ...d, situation: { ...d.situation, decision: { ...d.situation.decision, texte: 'Autre texte.' } } });
const v = (id, avant, apres) => ({ le: `${J}T10:00:00Z`, id, avant, apres });
t('mesure : suivie, non signalée et ouverte distinguées ; fiche de conception et changement hors Situation/Suite ignorés', () => {
  const r = mesurer({ aujourdhui: J, conception: { fiches: ['C'] }, versions: [v('A', PERIMEE, autre(PERIMEE)), v('B', SAINE, autre(SAINE)), v('C', PERIMEE, autre(PERIMEE)), v('D', PERIMEE, { ...PERIMEE, inconnues: ['x'], situation: { ...PERIMEE.situation, decision: Object.fromEntries(Object.entries(PERIMEE.situation.decision).reverse()) } })], servies: { E: PERIMEE, G: SAINE } });
  assert.deepEqual([r.suivies, r.non_signalees, r.ouvertes].map((l) => l.map((x) => x.id)), [['A'], ['B'], ['E']]);
});
t('mesure : une fiche de conception ne redevient un cas qu’après une nouvelle version', () => {
  const m = (versions) => mesurer({ aujourdhui: J, conception: { fiches: ['C'] }, versions, servies: { C: PERIMEE } }).ouvertes.length;
  assert.equal(m([]), 0); assert.equal(m([v('C', SAINE, autre(SAINE))]), 1);
});
t('mesure : une modification après alerte n’est jamais une péremption confirmée ; seul un verdict de lecture l’est', () => {
  const base = { aujourdhui: J, conception: { fiches: [] }, versions: [v('A', PERIMEE, autre(PERIMEE)), v('B', SAINE, autre(SAINE))], servies: { E: PERIMEE } };
  assert.deepEqual(mesurer(base).bilan, { confirmees: 0, fausses: 0, ratees: 0, silences_justifies: 0, a_lire: 3 });
  const lu = (A, B, E) => mesurer({ ...base, verdicts: { [`A|${J}`]: { verdict: A }, [`B|${J}`]: { verdict: B }, 'E|ouverte': { verdict: E } } }).bilan;
  assert.deepEqual(lu('PEREMPTION', 'AUTRE', 'AUTRE'), { confirmees: 1, fausses: 1, ratees: 0, silences_justifies: 1, a_lire: 0 });
  assert.deepEqual(lu('AUTRE', 'PEREMPTION', 'PEREMPTION'), { confirmees: 1, fausses: 1, ratees: 1, silences_justifies: 0, a_lire: 0 });
  assert.equal(mesurer({ ...base, versions: [v('A', PERIMEE, SAINE)] }).suivies[0].levee, true); assert.equal(mesurer({ ...base, versions: [v('A', PERIMEE, { ...PERIMEE, situation: { ...PERIMEE.situation, suite: { ...PERIMEE.situation.suite, titre: 'Autre titre' } } })] }).suivies[0].levee, false);
});
t('étape du cycle : sans base, sans Telegram, non bloquante', () => {
  const y = readFileSync(new URL('../../.github/workflows/sny-cycle.yml', import.meta.url), 'utf8'), b3 = y.slice(y.indexOf('- name: B3.'), y.indexOf('# C-E tournent'));
  for (const x of ['continue-on-error: true', '--simulation-resume', "NEON_DATABASE_URL: ''", "TELEGRAM_BOT_TOKEN: ''"]) assert.ok(b3.includes(x), x);
  assert.ok(!/telegram-v0|--ecrire/.test(b3));
});
console.log(`\n${n} contrôles péremption du résumé : OK`);
