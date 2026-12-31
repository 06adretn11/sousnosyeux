// =====================================================================
// scripts/qa/test-revision-redigee.mjs — RÉVISION RÉDIGÉE d'une fiche approuvée (GO d'Adrien du 19/12/2026, fiches Vandrezanne et Lamarck).
//
// Sur une copie FIGÉE de la fiche approuvée FR-2026-0151 et de sa matière (fixture : jamais le corpus vivant) :
//   · application déterministe : « Situation judiciaire » = procédure du parquet, plus aucune étape typée enquête qui soit l'enquête administrative
//     de la Ville, plus aucune trace de la source retirée, plus aucune fonction identifiante, chaque retrait motivé ;
//   · intégrité : hors des éléments visés, rien ne change (étapes conservées identiques à la référence retirée près) ;
//   · refus TOTAL dès qu'une opération est invalide : texte approuvé différent, index absent, source retirée encore porteuse, source non rattachée,
//     nombre d'enfants, attribution manquante, justification absente, opération inconnue, empreinte périmée, état ≠ carte ;
//   · message Telegram : retraits avec motif, source retirée nommée, situation judiciaire avant/après.
// Aucune base, aucun réseau, aucun envoi.
// =====================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { composerEnrichissement } from '../lib/enrichissement.mjs';
import { validerRevision, appliquerRevision, integriteRevision } from '../lib/revision-redigee.mjs';
import { hashDossier, payloadFiche } from '../lib/fiche-page.mjs';
import { messageFiche } from '../lib/discovery-messages.mjs';
import { faitEtatJudiciaire } from '../lib/fiche-composer.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const F = JSON.parse(readFileSync(resolve(ROOT, 'scripts/qa/fixtures/revision-redigee-0151.json'), 'utf8'));
const D = F.dossier, P = F.patch;
const LARUE = 'stephanelarue.com';
let echecs = 0;
const t = (nom, f) => { try { f(); console.log(`  ✅ ${nom}`); } catch (e) { echecs++; console.log(`  ❌ ${nom}\n     ${e.message.split('\n')[0]}`); } };
if (hashDossier(D) !== F._meta.hash) { console.error('❌ fixture revision-redigee-0151 altérée'); process.exit(1); }

const composer = (patch) => composerEnrichissement({ approuve: { d: D }, patch, statutCarte: F.statut_carte, sourcesAffaire: F.sources_affaire });
const avec = (f) => { const p = structuredClone(P); f(p); return p; };
const refuse = (patch, re) => { const r = composer(patch); assert.equal(r.ok, false, 'devait être refusée'); assert.ok(r.refus.some((x) => re.test(x)), `motif attendu ${re} — obtenu : ${r.refus.join(' | ')}`); };

console.log('Révision rédigée — FR-2026-0151 (copie figée)');
const R = composer(P);
t('la matière de la recette est admise et produit une version différente', () => { assert.equal(R.ok, true, R.refus?.join(' | ')); assert.notEqual(R.apres, R.base); });
t('« Situation judiciaire » = procédure du parquet ; l’enquête de l’Inspection générale n’est plus une étape judiciaire', () => {
  assert.equal(R.dossier.situation.decision.label, 'Situation judiciaire');
  assert.match(R.dossier.situation.decision.texte, /^Selon le parquet de Paris/);
  assert.doesNotMatch(R.dossier.situation.decision.texte, /Inspection générale/);
  assert.ok(!R.dossier.deroule.some((e) => ['enquete', 'mise_en_examen', 'garde_a_vue'].includes(e.type) && /Inspection générale/.test(e.texte)));
  assert.ok(R.dossier.deroule.some((e) => e.type === 'mesure_collectivite' && /Inspection générale/.test(e.texte)));
});
t('la source retirée n’apparaît plus nulle part dans la fiche (étapes, références, positions, faits, inconnues)', () => assert.ok(!JSON.stringify(R.dossier).includes(LARUE)));
t('aucune fonction identifiante de la personne visée par la plainte de la Ville', () => assert.ok(!/directrice du périscolaire/i.test(JSON.stringify(R.dossier))));
t('chaque retrait ou remplacement est motivé ; la position portée par la source retirée est retirée', () => {
  assert.equal(R.revision.retirees.length, P.revision.retirer_etapes.length + P.revision.remplacer_etapes.length + P.revision.retirer_reactions.length);
  assert.ok(R.revision.retirees.every((r) => String(r.motif).length >= 10));
  assert.equal(R.dossier.reactions.length, D.reactions.length - 1);
});
t('faits réattribués à des sources libres, appliqués après l’état', () => assert.equal(R.dossier.faits, P.revision.faits.texte));
t('intégrité : hors des éléments visés, rien ne change', () => {
  const r = appliquerRevision(D, P.revision);
  assert.equal(integriteRevision(D, r.dossier, P.revision), true);
  const triche = structuredClone(r.dossier); triche.deroule[1].texte += ' (ajout)';
  assert.equal(integriteRevision(D, triche, P.revision), false);
  const triche2 = structuredClone(r.dossier); triche2.hub = 'paris-11e';
  assert.equal(integriteRevision(D, triche2, P.revision), false);
});
t('déterministe : deux compositions donnent la même empreinte', () => assert.equal(composer(P).apres, R.apres));

console.log('Refus total');
t('texte approuvé différent (matière rédigée pour une autre version)', () => refuse(avec((p) => { p.revision.retirer_etapes[0].texte_avant += ' '; }), /texte_avant/));
t('index absent', () => refuse(avec((p) => { p.revision.retirer_etapes[0].index = 999; }), /n'existe pas/));
t('deux opérations sur la même étape', () => refuse(avec((p) => { p.revision.retirer_etapes.push({ ...p.revision.remplacer_etapes[0], etape: undefined }); }), /une seule opération/));
t('source retirée encore porteuse d’une étape conservée', () => refuse(avec((p) => { p.revision.retirer_etapes = p.revision.retirer_etapes.filter((o) => o.index !== 7); }), /portée par une source retirée/));
t('position conservée portée par la source retirée', () => refuse(avec((p) => { p.revision.retirer_reactions = []; }), /position 0/));
t('étape nouvelle citant une source non rattachée', () => refuse(avec((p) => { p.revision.remplacer_etapes[0].etape.source = { ...p.revision.remplacer_etapes[0].etape.source, url: 'https://exemple.org/inconnu' }; }), /non rattachée/));
t('étape nouvelle citant la source retirée', () => refuse(avec((p) => { p.revision.remplacer_etapes[0].etape.sources_complementaires = [{ media: 'Stéphane Larue', url: P.revision.retirer_source[0].url }]; }), /retirée par cette révision/));
t('nombre d’enfants introduit', () => refuse(avec((p) => { p.revision.remplacer_etapes[0].etape.texte = 'Selon le parquet de Paris, trois enfants ont été entendus.'; }), /enfants/));
t('texte non attribué', () => refuse(avec((p) => { p.revision.remplacer_etapes[0].etape.texte = 'Une enquête a été ouverte.'; }), /attribué/));
t('date non conforme aux règles E3', () => refuse(avec((p) => { p.revision.remplacer_etapes[0].etape.date = 'sept. 2026'; }), /date/));
t('justification absente', () => refuse(avec((p) => { p.revision.retirer_etapes[0].justification = ''; }), /justification/));
t('opération inconnue', () => refuse(avec((p) => { p.revision.reecrire_tout = true; }), /inconnue/));
t('empreinte périmée', () => refuse(avec((p) => { p.base_hash = '0000000000000000'; }), /version approuvée est/));
t('état différent de la carte', () => refuse(avec((p) => { p.etat.statut_affiche = 'mise en examen'; }), /état de la carte/));
t('validerRevision seul : révision vide refusée', () => assert.ok(validerRevision(D, {}, { typesAdmis: ['enquete'] }).some((x) => /vide/.test(x))));

console.log('Cause racine (générateur)');
t('une enquête administrative typée « enquete » ne fait jamais l’état judiciaire ; une enquête du parquet, si', () => {
  assert.equal(faitEtatJudiciaire(D.deroule[11]), false);   // IGVP, version approuvée fautive
  assert.equal(faitEtatJudiciaire({ type: 'enquete', texte: 'La Ville a confié une enquête administrative à l’IGVP.' }), false);
  assert.equal(faitEtatJudiciaire({ type: 'enquete', texte: 'Selon le parquet, une enquête a été confiée à la brigade de protection des mineurs ; une enquête administrative est aussi menée.' }), true);
  assert.equal(faitEtatJudiciaire(D.deroule[4]), true);
  assert.equal(faitEtatJudiciaire({ type: 'mesure_collectivite', texte: 'enquête administrative' }), true);   // ne concerne que les étapes « enquete »
});

console.log('Message de proposition');
t('retraits avec motif, source retirée nommée, situation judiciaire modifiée avec l’avant', () => {
  const c = { case_id: 'FR-2026-0151', etablissement: 'école maternelle Vandrezanne', commune: 'Paris 13e', statut_judiciaire: 'enquête', sources: [] };
  const generation = { contrat: 'enrichissement-redige-1', modele: 'aucun', genere_le: '2026-12-19', qualification: 'A_REVOIR', blocages: [], attention: [], sources: [], ecartes: [],
    acquis: { precedent_hash: R.base, inchange: false, retirees: R.revision.retirees, conservees: [], references_ajoutees: [], devenues_secondaires: [], enrichies: [], divergences: [], ambigues: [], non_relues: [], reactions_conservees: 0, reactions_ajoutees: 0 } };
  const payload = payloadFiche({ c, dossier: { hub: null, d: R.dossier, generation }, precedent: { hub: null, d: D }, sourcesNeon: [], nbEvenements: 0, previewBase: 'https://exemple.org/', generation });
  const msg = messageFiche(payload);
  assert.match(msg, /MISE À JOUR DE FICHE/);
  assert.match(msg, /Situation judiciaire de cette version<\/b> \(modifiée\)/);
  assert.match(msg, /Motif : /);
  assert.match(msg, /Source retirée : Stéphane Larue/);
  assert.doesNotMatch(msg, /AUCUN MOTIF ÉTABLI/);
});

t('bloc Suite : les lignes « mesure » sont recalculées depuis le déroulé révisé (aucune étape retirée ou remplacée n’y survit)', () => {
  const avant = (D.situation?.suite?.lignes || []).filter((l) => /^Mesure/.test(l));
  assert.ok(avant.some((l) => /envoyé lundi/.test(l)), 'fixture : la ligne périmée doit exister avant révision');
  const apres = R.dossier.situation.suite.lignes;
  assert.ok(!apres.some((l) => /envoyé lundi/.test(l)), 'ligne d’une étape remplacée encore présente');
  assert.ok(apres.includes('La personne mise en cause est présumée innocente.'), 'présomption d’innocence perdue');
  const mesures = R.dossier.deroule.filter((e) => /^mesure_/.test(e.type)).slice(0, 2);
  for (const e of mesures) assert.ok(apres.some((l) => l.endsWith(e.texte.slice(1))), `mesure révisée absente : ${e.texte.slice(0, 60)}`);
  assert.equal(apres.filter((l) => /^Mesure/.test(l)).length, mesures.length);
});

t('message Telegram : révision longue sans ajout ⇒ sous 4096 caractères, chaque retrait compté, aucun motif absent', () => {
  const c = { case_id: 'FR-2026-0151', etablissement: 'école maternelle Vandrezanne', commune: 'Paris 13e', statut_judiciaire: 'enquête', sources: [] };
  const long = (s) => `${s} ${'motif détaillé et justifié de la révision rédigée, '.repeat(6)}`;
  const retirees = R.revision.retirees.map((r) => ({ ...r, motif: long(r.motif) }));
  const inconnues = Array.from({ length: 5 }, (_, i) => long(`Inconnue ${i}`));
  const generation = { contrat: 'enrichissement-redige-1', modele: 'aucun', genere_le: '2026-12-20', qualification: 'A_REVOIR', blocages: [], ecartes: [], sources: [],
    attention: [{ niveau: 'majeur', texte: long('Point à trancher A') }, { niveau: 'majeur', texte: long('Point à trancher B') }],
    acquis: { precedent_hash: R.base, inchange: false, retirees, conservees: [], references_ajoutees: [], devenues_secondaires: [], enrichies: [], divergences: [], ambigues: [], non_relues: [], reactions_conservees: 0, reactions_ajoutees: 0 } };
  const d = { ...R.dossier, inconnues };
  const payload = payloadFiche({ c, dossier: { hub: null, d, generation }, precedent: { hub: null, d: { ...D, inconnues: inconnues.map((i) => i + ' (avant)') } }, sourcesNeon: [], nbEvenements: 0, previewBase: 'https://exemple.org/', generation });
  const msg = messageFiche(payload);
  assert.ok(msg.length <= 4096, `longueur ${msg.length}`);
  assert.equal((msg.match(/➖ Retirée/g) || []).length, Math.min(4, retirees.length));
  if (retirees.length > 4) assert.match(msg, new RegExp(`\\+ ${retirees.length - 4} autre\\(s\\) retrait`));
  assert.equal((msg.match(/⚠ À trancher/g) || []).length, 2);
  assert.doesNotMatch(msg, /AUCUN MOTIF ÉTABLI/);
});

console.log('Bloc « Suite » rédigé');
const SUITE = { titre: 'Aucune décision rapportée', lignes: ['Selon Le Parisien, une audience était annoncée pour le 8 décembre ; son issue n’est pas rapportée par les sources lues.', 'Les personnes mises en cause sont présumées innocentes.'], justification: 'Ligne au futur alors que la date est passée.' };
const avecSuite = (s) => avec((p) => { p.revision.suite = { ...SUITE, ...s }; });
t('titre et lignes remplacés, mesures conservées, synthèse et phrase d’état alignées, ligne remplacée montrée avec son motif', () => {
  const r = composer(avecSuite({})); assert.equal(r.ok, true, r.refus?.join(' | '));
  const s = r.dossier.situation.suite, mesures = (x) => x.filter((l) => /^Mesure/.test(l));
  assert.equal(s.titre, SUITE.titre);
  assert.deepEqual(s.lignes.filter((l) => !/^Mesure/.test(l)), SUITE.lignes);
  assert.deepEqual(mesures(s.lignes), mesures(R.dossier.situation.suite.lignes));
  assert.equal(r.dossier.synthese.ouvert, SUITE.lignes.join(' '));
  assert.deepEqual(r.dossier.etat_actuel.slice(1), SUITE.lignes);
  assert.ok(r.revision.retirees.some((x) => x.texte === 'La personne mise en cause est présumée innocente.' && /Bloc « Suite » réécrit/.test(x.motif)));
  assert.deepEqual(r.dossier.situation.decision, R.dossier.situation.decision);
});
t('refus : présomption retirée, ligne non attribuée, ligne de mesure, nombre d’enfants, justification absente', () => {
  refuse(avecSuite({ lignes: [SUITE.lignes[0]] }), /présomption d’innocence ne peut pas/);
  refuse(avecSuite({ lignes: ['L’audience a eu lieu.', SUITE.lignes[1]] }), /suite, ligne 1/);
  refuse(avecSuite({ lignes: ['Mesure annoncée, sans confirmation : selon Le Parisien, un audit.', SUITE.lignes[1]] }), /suite, ligne 1/);
  refuse(avecSuite({ lignes: ['Selon Le Parisien, les faits concernent 12 enfants.', SUITE.lignes[1]] }), /nombre d’enfants/);
  refuse(avecSuite({ justification: '' }), /suite : justification/);
});

if (echecs) { console.log(`\n❌ ${echecs} contrôle(s) en échec — révision rédigée`); process.exit(1); }
console.log('\nRÉVISION RÉDIGÉE OK');
