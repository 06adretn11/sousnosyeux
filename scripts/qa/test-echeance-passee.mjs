#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-echeance-passee.mjs — LE PASSAGE DU TEMPS SANS MATIÈRE NOUVELLE (contrôle du 29/11/2026).
//
// Même fiche, mêmes sources, même version : audience annoncée au 7 décembre (article du 12 novembre), vue le 6 puis le 8 décembre, sans article nouveau ni état nouveau.
// Horloge contrôlée (paramètre `aujourdhui`) ; circuit normal : sélection de la Maintenance des fiches (lib/fiche-miseajour) → relecture (composer + lib/fiche-acquis)
// → admission de la proposition (rectificationDerivee, comme proposer-fiche) → rejeu. Aucun réseau, aucun Neon, aucun modèle, aucune écriture.
// =====================================================================
import assert from 'node:assert/strict';
import { composer, INCONNUE_AUDIENCE_ANNONCEE, INCONNUE_ETAPE_NON_ETABLIE } from '../lib/fiche-composer.mjs';
import { conserverAcquis, rectificationDerivee } from '../lib/fiche-acquis.mjs';
import { changementsFiche } from '../lib/fiche-page.mjs';
import { selectionnerEcheancesPassees, perimesTextuels } from '../lib/fiche-miseajour.mjs';

let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };
const carte = { case_id: 'FR-TEST-0001', etablissement: 'Lycée Test', commune: 'Rouen', type_structure: 'lycée', role_mis_en_cause: 'enseignant', type_affaire: 'atteinte sexuelle', statut_judiciaire: 'mise en examen' };
const doc = (url, date) => ({ media: 'ici', url, publication_date: date, acces: 'libre', origine: 'memoire' });
const E = (o) => ({ portee: 'affaire', acteur: 'Tribunal', date_nature: 'evenement', realisation: 'non_applicable', ...o });
const v = (evenements) => ({ pertinence: 'CETTE_AFFAIRE', pertinence_raison: '', noms: [], faits: [], declarations: [], lacunes: [], ecartes: [], issue: null, evenements });
const MEE = E({ type: 'mise_en_examen', texte: 'Selon ici, l’animateur a été mis en examen le 12 novembre.', date: '2026-11-12', citation: 'mis en examen' });
const ANNONCE = E({ type: 'audience', texte: 'Selon ici, l’animateur sera jugé le 7 décembre 2026 par le tribunal correctionnel.', date: '2026-12-07', citation: 'sera jugé le 7 décembre' });
const extractions = [{ doc: doc('https://exemple.test/ici', '2026-11-12'), v: v([MEE, ANNONCE]) }];
const compose = (j, x = extractions) => composer({ c: carte, extractions: x, aujourdhui: j });
const servie = compose('2026-12-06').dossier;
const publie = new Map([[carte.case_id, { d: servie }]]);
const selection = (j, essais = new Map(), p = publie) => selectionnerEcheancesPassees({ publie: p, approuvee: () => true, holds: new Set(), essais, aujourdhui: j });
const relecture = (j) => conserverAcquis({ precedent: servie, candidat: compose(j).dossier, sources: [{ url: 'https://exemple.test/ici', acces: 'libre' }], aujourdhui: j });

console.log('\n  passage d’une échéance sans matière nouvelle (horloge contrôlée)\n');
t('le 6/12 : audience à venir, rien n’est sollicité', () => {
  assert.ok(servie.inconnues.includes(INCONNUE_AUDIENCE_ANNONCEE));
  assert.equal(servie.situation.suite.titre, 'Audience le 7 décembre 2026');
  assert.deepEqual(selection('2026-12-06').groupes, []);
});
let cle;
t('le 8/12 : la fiche servie est sélectionnée par la maintenance (une relecture, sans source nouvelle)', () => {
  const s = selection('2026-12-08');
  assert.equal(s.groupes.length, 1);
  assert.deepEqual(s.groupes[0].sources, []);
  assert.match(s.groupes[0].ks[0], /^echeance:[0-9a-f]{16}$/);
  assert.equal(s.groupes[0].echeance.juste, INCONNUE_ETAPE_NON_ETABLIE);
  assert.ok(s.groupes[0].echeance.a_venir_passe);
  cle = s.groupes[0].ks[0];
});
t('la relecture du 8/12 ne dit plus « à venir » et ne déduit ni tenue ni décision ; l’état et la carte ne bougent pas', () => {
  const { dossier: d, journal } = relecture('2026-12-08');
  assert.ok(d.inconnues.includes(INCONNUE_ETAPE_NON_ETABLIE) && !d.inconnues.includes(INCONNUE_AUDIENCE_ANNONCEE), JSON.stringify(d.inconnues));
  assert.ok(!JSON.stringify(d).includes('À venir'), 'présentation « À venir » restée');
  assert.ok(!/tenue/i.test(d.situation.decision.titre) && d.situation.decision.titre === 'Mise en examen', d.situation.decision.titre);
  assert.equal(d.situation.suite.titre, 'Audience annoncée le 7 décembre 2026');
  assert.match(d.situation.suite.meta, /tenue et issue non documentées/);
  assert.ok(!d.deroule.some((e) => e.type === 'decision'));
  assert.ok(d.deroule.some((e) => /sera jugé le 7 décembre/.test(e.texte)), 'l’annonce (attribuée) doit rester au déroulé');
  assert.equal(d.statut_affiche, servie.statut_affiche);
  assert.ok(rectificationDerivee(journal), 'rectification motivée non tracée');
  assert.ok(changementsFiche(servie, d).inconnues_changees);
});
t('sans relecture, le compositeur seul ne fait pas d’une audience passée annoncée une « audience tenue »', () => {
  const d = compose('2026-12-08').dossier;
  assert.equal(d.situation.decision.titre, 'Mise en examen');
  assert.equal(d.statut_affiche ?? null, servie.statut_affiche ?? null);
});
t('non-régression : une audience RAPPORTÉE après sa date (« a été jugé ») reste une audience tenue', () => {
  const tenue = E({ type: 'audience', texte: 'Selon ici, l’animateur a été jugé le 7 décembre 2026 par le tribunal correctionnel ; le délibéré est attendu.', date: '2026-12-07', citation: 'a été jugé' });
  const d = compose('2026-12-08', [{ doc: doc('https://exemple.test/ici', '2026-11-12'), v: v([MEE, ANNONCE]) }, { doc: doc('https://exemple.test/ici2', '2026-12-08'), v: v([tenue]) }]);
  assert.ok(d.dossier.situation?.decision?.titre === 'Audience tenue' || d.blocages.some((b) => b.code === 'ETAT_CARTE_PERIME_OU_CONTREDIT'), JSON.stringify(d.dossier.situation?.decision));
});
t('rejeu sans changement : la même version servie n’est jamais resollicitée (proposée, refusée ou sans apport)', () => {
  for (const resultat of ['proposee', 'sans_changement', 'sans_apport']) {
    const s = selection('2026-12-09', new Map([[cle, { resultat, at: '2026-12-08T10:00:00Z' }]]));
    assert.equal(s.groupes.length, 0);
    assert.deepEqual(s.ecartees.map((e) => e.motif), ['DEJA_TRAITEE']);
  }
  // Un blocage technique est retenté, après 24 h seulement.
  const bloque = (now) => selectionnerEcheancesPassees({ publie, approuvee: () => true, holds: new Set(), essais: new Map([[cle, { resultat: 'bloquee', at: '2026-12-08T10:00:00Z' }]]), aujourdhui: '2026-12-09', now: new Date(now) }).groupes.length;
  assert.equal(bloque('2026-12-08T20:00:00Z'), 0);
  assert.equal(bloque('2026-12-09T11:00:00Z'), 1);
});
t('après le GO de la version rectifiée, plus rien n’est sollicité ; HOLD et version non approuvée ne sont jamais relus', () => {
  const apres = new Map([[carte.case_id, { d: relecture('2026-12-08').dossier }]]);
  assert.deepEqual(selection('2026-12-09', new Map(), apres), { groupes: [], ecartees: [] });
  assert.deepEqual(selectionnerEcheancesPassees({ publie, approuvee: () => true, holds: new Set([carte.case_id]), essais: new Map(), aujourdhui: '2026-12-08' }).ecartees.map((e) => e.motif), ['HOLD']);
  assert.deepEqual(selectionnerEcheancesPassees({ publie, approuvee: () => false, holds: new Set(), essais: new Map(), aujourdhui: '2026-12-08' }).ecartees.map((e) => e.motif), ['VERSION_PUBLIQUE_NON_APPROUVEE']);
});
// PÉREMPTION TEXTUELLE (audit du 23/12) : cas réels de forme Soyaux / Saint-Genès, textes synthétiques.
t('péremption textuelle : échéance annoncée passée sans suite, en double ; détention au présent après un procès ; aucune alerte sur une annonce datée au passé ni avant l’échéance', () => {
  const soyaux = { deroule: [
    { date: '2026-10-14', texte: 'Selon le média, l’enseignant a été mis en examen.' },
    { date: '2026-12-08', texte: 'Selon le média, une audience est annoncée pour le 8 décembre afin d’étudier l’appel du parquet.' },
    { date: '2026-12-08', texte: 'Selon le média, une audience aura lieu le 8 décembre pour étudier l’appel du parquet.' }] };
  const codes = (d, j) => perimesTextuels(d, j).map((c) => c.code).sort();
  assert.deepEqual([...new Set(codes(soyaux, '2026-12-23'))], ['ANNONCE_ECHUE_SANS_SUITE', 'ANNONCE_EN_DOUBLE']);
  assert.deepEqual(codes(soyaux, '2026-12-01'), [], 'avant l’échéance : rien');
  const tenue = { deroule: [...soyaux.deroule.slice(0, 2), { date: '2026-12-09', texte: 'Selon le média, la chambre de l’instruction a confirmé le contrôle judiciaire.' }] };
  assert.deepEqual(codes(tenue, '2026-12-23'), [], 'une suite datée après l’échéance : rien');
  const passe = { deroule: [{ date: '2026-09-22', texte: 'Le parquet a annoncé mardi 22 septembre la mise en examen de l’animateur.' }] };
  assert.deepEqual(codes(passe, '2026-12-23'), [], 'annonce d’un fait passé : pas une échéance');
  const genes = { deroule: [
    { date: null, texte: 'Selon le média, le mis en examen est toujours en détention provisoire.' },
    { date: '2026-12-10', texte: 'Selon le média, la cour criminelle a condamné l’accusé.' }] };
  assert.deepEqual(codes(genes, '2026-12-23'), ['ETAT_AU_PRESENT_PERIME']);
  assert.deepEqual(codes({ deroule: [genes.deroule[0]] }, '2026-12-23'), [], 'sans étape ultérieure rapportée : le présent n’est pas contredit');
});
console.log(`\n${n} contrôles passage d’échéance : OK`);
