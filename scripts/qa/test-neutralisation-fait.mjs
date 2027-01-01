#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-neutralisation-fait.mjs — un fait ACCEPT reconnu erroné est NEUTRALISÉ sans effacer la décision (marqueur `neutralise` dans
// state_proposals.facts, posé par une correction de données GO-NNN épinglée). Mécanisme GÉNÉRIQUE : aucune affaire nommée dans le code.
//
// Chaque lecteur qui fait sortir un fait validé de Neon l'exclut : matière validée (fiche, rappel territorial, Hub, dossier éditorial, social, premières
// fiches, enrichissement de fiche), application (case_events), mises à jour de fiche. Les lecteurs d'ANTI-DOUBLON le voient toujours (pas de re-proposition).
// Témoin systématique : le MÊME fait non neutralisé atteint bien chaque surface (le test ne passe pas parce que la chaîne serait vide).
// Données SYNTHÉTIQUES. Aucun réseau, aucune base, aucun modèle.
// =====================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireMatiereValidee, matierePourFiche } from '../lib/matiere-validee.mjs';
import { construireMatiere } from '../lib/destinations.mjs';
import { matiereApprouvee } from '../lib/social-editorial.mjs';
import { selectionnerMisesAJour } from '../lib/fiche-miseajour.mjs';
import { dejaConnu } from '../lib/nouveaute.mjs';
import { preparer, attendus, correctionFaitsEpinglee, jugerInstruction } from '../lib/correction-donnees.mjs';

let n = 0; const t = async (nom, f) => { await f(); n++; console.log(`  ✓ ${nom}`); };
const src = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

const MARQUEUR = { le: '2026-12-31', motif: 'information erronée (test)', par: 'éditeur (GO-999)', correction: '999' };
const territorial = { event_type: 'mobilisation', nature: 'mobilisation', mesure: 'lettre_ouverte', realisation: 'annoncée', portee: 'territoire', territoire: 'Paris', acteur: 'parents',
  event_date: '2026-12-07', libelle_public: 'Selon la presse, des parents ont annoncé l’envoi d’une lettre.', evidence: ['Une phrase citée (synthétique).'] };
const temoin = { ...territorial, mesure: 'rassemblement', realisation: 'réalisée', event_date: '2026-12-08', libelle_public: 'Selon la presse, des parents se sont rassemblés.' };
const ligne = (fait, k = 'p1') => ({ proposal_id: k, case_id: 'FR-2026-9101', applied_event_id: null, decided_at: '2026-12-31T07:46:26Z', fait, commune: 'Paris 13e', departement: 'Paris', etablissement: 'École maternelle Test', media: 'Média test', url: `https://media.example/${k}`, publie_le: '2026-12-08' });
const fakeSql = (rows) => async () => rows;
const ctx = {
  publiques: new Set(['FR-2026-9101']), holds: new Set(), approuvees: new Set(['FR-2026-9101']),
  cases: new Map([['FR-2026-9101', { commune: 'Paris 13e', departement: 'Paris', etablissement: 'École maternelle Test' }]]),
  hubs: {}, dossiers: { 'paris-11e': { titre: 'Périscolaire à Paris', ids: [] } },
};

console.log('\n  MATIÈRE VALIDÉE — la mémoire unique lue par toutes les surfaces');
const avec = await lireMatiereValidee(fakeSql([ligne(territorial, 'p1'), ligne(temoin, 'p2')]));
const sans = await lireMatiereValidee(fakeSql([ligne({ ...territorial, neutralise: MARQUEUR }, 'p1'), ligne(temoin, 'p2')]));
await t('témoin : le fait NON neutralisé est une information validée ; neutralisé, il disparaît et seul l’autre fait reste', () => {
  assert.equal(avec.length, 2);
  assert.deepEqual(sans.map((i) => i.libelle), [temoin.libelle_public]);
});
await t('filtres d’affaire, de commune et de département : le fait neutralisé n’est rendu par aucun', async () => {
  for (const filtre of [{ case_id: 'FR-2026-9101' }, { commune: 'Paris' }, { departement: 'Paris' }]) {
    const lus = await lireMatiereValidee(fakeSql([ligne({ ...territorial, neutralise: MARQUEUR })]), filtre);
    const temoins = await lireMatiereValidee(fakeSql([ligne(territorial)]), filtre);
    assert.equal(temoins.length, 1, `témoin ${JSON.stringify(filtre)}`); assert.equal(lus.length, 0, JSON.stringify(filtre));
  }
});
await t('fiche : ni détail propre ni rappel territorial attribué', async () => {
  const f0 = await matierePourFiche(fakeSql([ligne(territorial)]), { case_id: 'FR-2026-9101' });
  const f1 = await matierePourFiche(fakeSql([ligne({ ...territorial, neutralise: MARQUEUR })]), { case_id: 'FR-2026-9101' });
  assert.equal(f0.rappelTerritorial.length, 1); assert.equal(f1.rappelTerritorial.length + f1.propres.length, 0);
});

console.log('\n  DESTINATIONS — projection (data/evenements.json), dossiers éditoriaux, alertes « conservée »');
const m0 = construireMatiere(avec.filter((i) => i.mesure === 'lettre_ouverte'), ctx);
const m1 = construireMatiere(sans.filter((i) => i.mesure === 'lettre_ouverte'), ctx);
await t('témoin : avec un territoire établi, le fait irait sur la fiche ET serait proposé au dossier Paris', () => {
  assert.equal(m0.matiere.length, 1); assert.equal(m0.matiere[0].destinations.fiche, 'FR-2026-9101');
  assert.ok(m0.aExaminer.some((x) => x.slug === 'paris-11e'));
});
await t('neutralisé : aucune projection, aucun dossier à examiner, aucune alerte « conservée », aucun blocage', () => {
  assert.deepEqual([m1.matiere.length, m1.aExaminer.length, m1.conservees.length, m1.bloques.length], [0, 0, 0, 0]);
});
await t('social : la matière approuvée d’un post ne reçoit ni le fait ni sa source', () => {
  const s0 = matiereApprouvee({ entree: null, dossier: null, empreinteApprouvee: null, matiere: m0.matiere });
  const s1 = matiereApprouvee({ entree: null, dossier: null, empreinteApprouvee: null, matiere: m1.matiere });
  assert.ok(s0.sources.has('https://media.example/p1')); assert.ok(!s1.sources.has('https://media.example/p1')); assert.equal(s1.matiere.length, 0);
});
await t('toutes les surfaces qui sortent un fait validé passent par lireMatiereValidee (projection, dossiers, premières fiches, enrichissement, aperçu Muse)', () => {
  for (const f of ['scripts/project-evenements.mjs', 'scripts/proposer-premieres-fiches.mjs', 'scripts/enrichir-fiche.mjs', 'scripts/lib/muse-inbox.mjs']) assert.match(src(f), /lireMatiereValidee\(/, f);
  assert.match(src('scripts/project-evenements.mjs'), /instruireDossiers\(\{ sql, aExaminer, faits: faitsValides/);
  assert.match(src('scripts/lib/matiere-validee.mjs'), /rows\.filter\(\(r\) => !r\.fait\?\.neutralise\)/);
});

console.log('\n  APPLICATION ET MISES À JOUR DE FICHE');
await t('appliquer-decisions : un fait neutralisé n’est jamais écrit en case_events, et ne retombe pas sur la re-détection depuis sa citation', () => {
  const s = src('scripts/appliquer-decisions.mjs');
  assert.match(s, /structures\.length \? structures\.filter\(\(x\) => x\.portee !== 'territoire' && x\.nature !== 'parole' && !x\.neutralise\)/);
  assert.match(s, /FAIT NEUTRALISÉ : aucune écriture/);
  assert.match(src('scripts/lib/evenement-institutionnel.mjs'), /export const faitsStructures = \(facts\) => \(Array\.isArray\(facts\) \? facts\.filter\(\(x\) => x\?\.mesure && x\.libelle_public && x\.evidence\?\.length\) : \[\]\);/,
    'faitsStructures garde le fait neutralisé : sinon appliquer-decisions re-détecterait depuis la citation');
});
await t('mise à jour de fiche : une mesure « réalisée » neutralisée ne déclenche rien (témoin : non neutralisée, elle déclenche)', () => {
  const pub = { d: { deroule: [{ texte: 'Mesure annoncée, sans confirmation de sa réalisation.' }], sources: [] } };
  const base = { k: 'k1', case_id: 'FR-2026-9101', url: 'https://media.example/x', media: 'Média test', pd: '2026-12-08', rat: 'OK', decision: 'ACCEPT' };
  const fait = { mesure: 'controle', realisation: 'réalisée', evidence: ['Une phrase citée.'] };
  const arg = (facts) => ({ lignes: [{ ...base, facts }], publie: new Map([['FR-2026-9101', pub]]), approuvee: () => true, holds: new Set(), deja: new Set() });
  assert.equal(selectionnerMisesAJour(arg([fait])).groupes.length, 1);
  const r = selectionnerMisesAJour(arg([{ ...fait, neutralise: MARQUEUR }]));
  assert.equal(r.groupes.length, 0); assert.equal(r.ecartees[0].motif, 'AUCUN_EVENEMENT_JUDICIAIRE');
});

console.log('\n  RÉACTIVATION ACCIDENTELLE');
await t('anti-doublon : le fait neutralisé reste « connu » — le même fait faux n’est pas re-proposé', () => {
  assert.equal(dejaConnu({ event_type: 'mobilisation', libelle_public: territorial.libelle_public, event_date: '2026-12-07' }, [{ ...territorial, neutralise: MARQUEUR }], { pubDate: '2026-12-08' }), true);
  for (const f of ['scripts/telegram-v0.mjs', 'scripts/maintenance-cycle.mjs', 'scripts/rejeu-ecartees.mjs']) assert.ok(!/neutralise\b/.test(src(f)), `${f} ne filtre pas les faits neutralisés (mémoire d’anti-doublon)`);
});
await t('le marqueur ne s’écrit que par une correction épinglée GO-NNN : fermé par défaut, décision jamais assignable', () => {
  const nom = '046_fr_2026_0151_neutraliser_fait_0c2ff2ca.sql', texte = src(`supabase/migrations/${nom}`);
  assert.equal(correctionFaitsEpinglee(nom, texte), true);
  const p = preparer(texte, nom); assert.equal(p.ok, true); assert.deepEqual(p.resume, { insert: 0, update: 1, schema: 0, lecture: 0 });
  const a = attendus(texte, nom); assert.equal(a.ok, true); assert.equal(a.controleAvant.length, 1); assert.equal(a.controleApres.length, 2);
  assert.match(p.instructions[0], /where p\.case_id = '[A-Z0-9-]+'\s+and p\.decision = 'ACCEPT'\s+and p\.proposal_id::text like '[0-9a-f]{8}%'/);
  assert.equal(preparer(texte + '\n-- retouche', nom).ok, false, 'toute retouche du fichier est refusée');
  assert.equal(preparer(texte, '047_autre_nom.sql').ok, false, 'un autre nom est refusé');
  assert.equal(jugerInstruction("update state_proposals p set facts = (select 1), decision = 'REJECT' where p.case_id = 'FR-2026-9101' and p.decision = 'ACCEPT'", { faitsAccept: true }).ok, false);
});
await t('l’outil de neutralisation des propositions non décidées refuse toujours ACCEPT (inchangé) ; le marqueur vit dans le fait, pas dans la décision', () => {
  assert.match(src('scripts/neutraliser-faits-non-etayes.mjs'), /if \(p\.decision === 'ACCEPT'\) \{ console\.log\(`· \$\{pid\} : REFUS/);
  assert.match(src('supabase/migrations/046_fr_2026_0151_neutraliser_fait_0c2ff2ca.sql'), /f \|\| jsonb_build_object\('neutralise'/);
});

console.log(`\n${n} vérifications — neutralisation d’un fait accepté : OK`);
