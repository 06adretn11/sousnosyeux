#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-precision-dates-enrichissement.mjs — règle E3 (référentiel éditorial, divergence D9) : la précision temporelle d'un enrichissement rédigé
// est CELLE DE LA SOURCE. Décisions : DAT-01 (date des faits ≠ date de l'article), DAT-02 (une précision mensuelle ou une date de source n'empêche pas
// la proposition), DAT-03 (une date approximative suffit si la source est claire), DAT-04 (une date indéterminée reste incertaine, jamais inventée).
// Résultats attendus tirés de la doctrine, pas du code. Données SYNTHÉTIQUES. Sans base, sans réseau, sans modèle.
// =====================================================================
import assert from 'node:assert/strict';
import { composerEnrichissement, problemeDate } from '../lib/enrichissement.mjs';
import { hashDossier } from '../lib/fiche-page.mjs';
import { repere, trierChrono, defautsChronologie } from '../lib/chronologie.mjs';
import { rendreMarkdown } from '../lib/fiche-rendu.mjs';

let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };

const approuve = { hub: null, d: { situation: { decision: { titre: 'Enquête' } }, reactions: [], inconnues: ['Aucune décision.'],
  deroule: [
    { date: '2026-10-20', date_nature: 'evenement', type: 'plainte', texte: 'Selon Média Test, une plainte a été déposée.', source: { media: 'Média Test', url: 'https://media.example/a', publie_le: '2026-10-21' } },
    { date: '2026-11-05', date_nature: 'evenement', type: 'enquete', texte: 'Selon Média Test, une enquête est ouverte.', source: { media: 'Média Test', url: 'https://media.example/b', publie_le: '2026-11-06' } },
  ] } };
const doc = (o = {}) => ({ media: 'Collectif Test', url: 'https://collectif.example/cr', publie_le: null, acces: 'libre', categorie: 'document_acteur', ...o });
const etape = (o = {}) => ({ date: '2026-11', date_nature: 'evenement', type: 'courrier', acteur: 'Collectif Test', texte: 'Selon le collectif Test, un courrier a été adressé à la mairie en novembre 2026.', source: doc(), ...o });
const composer = (...etapes) => composerEnrichissement({ approuve, patch: { base_hash: hashDossier(approuve.d), deroule_ajouts: etapes } });
const chronologieRevue = (d) => rendreMarkdown({ c: { etablissement: 'École Test', commune: 'Ville-Test', case_id: 'FR-TEST-0001', type_structure: 'école', role_mis_en_cause: 'animateur', statut_judiciaire: 'enquête' }, dossier: d,
  generation: { qualification: 'A_REVOIR', genere_le: '2026-12-05', contrat: 'test', modele: 'aucun', blocages: [], attention: [], stats: { sources_pertinentes: 0 }, trace: [], hors_perimetre: [], ecartes: [], cout: { appels: 0, usd: 0 }, sources: [] } }, { complet: false })
  .split('## Chronologie')[1].split('\n## ')[0];

console.log('\n  POSITIF — la précision de la source suffit, sans jour inventé');
t('mois « AAAA-MM » + « evenement » : accepté (DAT-02), la donnée écrite reste « 2026-11 »', () => {
  const r = composer(etape());
  assert.equal(r.ok, true, (r.refus || []).join(' | '));
  assert.equal(r.ajouts.length, 1); assert.equal(r.ajouts[0].date, '2026-11');
});
t('rendu public (repère) : « Novembre 2026 », jamais un jour fictif ; rendu de revue : « novembre 2026 »', () => {
  const r = repere(etape());
  assert.equal(r.libelle, 'Novembre 2026'); assert.equal(r.precision, 'mois'); assert.doesNotMatch(r.libelle, /\d{1,2} novembre/);
  const chrono = chronologieRevue(composer(etape()).dossier);
  assert.match(chrono, /\*\*novembre 2026\*\* · Courrier/); assert.doesNotMatch(chrono, /null|undefined/);
});
t('année « AAAA » + « approximative » : accepté (DAT-03), rendu « Vers 2026 » (revue : « vers 2026 », jamais « vers null »)', () => {
  const e = etape({ date: '2026', date_nature: 'approximative', type: 'rencontre', texte: 'Selon le collectif Test, une rencontre a eu lieu en 2026.' });
  assert.equal(composer(e).ok, true);
  assert.equal(repere(e).libelle, 'Vers 2026');
  assert.match(chronologieRevue(composer(e).dossier), /\*\*vers 2026\*\* · Rencontre/);
});
t('jour complet + « evenement » : toujours accepté (comportement antérieur conservé)', () => assert.equal(composer(etape({ date: '2026-11-12' })).ok, true));
t('date de SOURCE (« article », date = publication du document) : acceptée et présentée comme une information datée, pas comme la date des faits (DAT-01/02)', () => {
  const e = etape({ date: '2026-11-14', date_nature: 'article', source: doc({ publie_le: '2026-11-14' }) });
  assert.equal(composer(e).ok, true);
  const r = repere(e);
  assert.equal(r.nature, 'information'); assert.equal(r.libelle, 'Information datée du 14 novembre 2026');
});
t('tri : « 2026-11 » après « 2026-10-20 » et avant « 2026-11-05 » (début de période), sans défaut de chronologie', () => {
  const d = composer(etape()).dossier;
  assert.deepEqual(trierChrono(d.deroule).map((e) => e.date), ['2026-10-20', '2026-11', '2026-11-05']);
  assert.deepEqual(defautsChronologie(d), []);
});
t('deux courriers DISTINCTS datés du même mois : les deux sont gardés (le mois ne sert pas seul de clé de doublon) ; rejeu : aucun doublon', () => {
  const a = etape(), b = etape({ texte: 'Selon le collectif Test, un second courrier a été adressé au rectorat en novembre 2026.' });
  const r = composer(a, b);
  assert.equal(r.ok, true); assert.equal(r.ajouts.length, 2);
  const rejeu = composerEnrichissement({ approuve: { hub: null, d: r.dossier }, patch: { base_hash: hashDossier(r.dossier), deroule_ajouts: [a, b] } });
  assert.equal(rejeu.ajouts.length, 0); assert.equal(rejeu.apres, rejeu.base);
});

console.log('\n  NÉGATIF — date mal formée, absente, incohérente ; texte non attribué');
for (const date of ['2026-13', '2026-02-30', '2026-7-3', 'nov. 2026', '2026/11', '11/2026', '0026', '']) {
  t(`date mal formée « ${date} » : refusée`, () => {
    const r = composer(etape({ date }));
    assert.equal(r.ok, false); assert.ok(r.refus.some((x) => /mal formée/.test(x)), r.refus.join(' | '));
  });
}
t('aucune date (null / absente) : refusée — une date indéterminée ne s’invente pas, et rien ne l’ancre (DAT-04)', () => {
  assert.equal(composer(etape({ date: null })).ok, false);
  const { date, ...sans } = etape();
  assert.ok(composer(sans).refus.some((x) => /date absente/.test(x)));
});
t('date_nature absente, « inconnue » ou hors vocabulaire (« mois ») : refusée', () => {
  for (const date_nature of [undefined, 'inconnue', 'mois', 'Evenement']) assert.ok(composer(etape({ date_nature })).refus.some((x) => /date_nature/.test(x)), String(date_nature));
});
t('incohérence précision/nature : une date « article » qui n’est PAS la date de publication de la source est refusée (jamais une date des faits déguisée)', () => {
  assert.match(problemeDate(etape({ date: '2026-11-14', date_nature: 'article', source: doc({ publie_le: '2026-11-20' }) })), /différente de la date de publication/);
  assert.match(problemeDate(etape({ date: '2026-11', date_nature: 'article', source: doc({ publie_le: null }) })), /différente de la date de publication/);
});
t('texte non attribué : toujours refusé, quelle que soit la précision de la date', () => {
  for (const date of ['2026-11-12', '2026-11', '2026']) assert.ok(composer(etape({ date, texte: 'Un courrier a été adressé à la mairie.' })).refus.some((x) => /attribué/.test(x)), date);
});

console.log(`\n  ${n} contrôles : OK`);
