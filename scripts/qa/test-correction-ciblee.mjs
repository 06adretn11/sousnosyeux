// =====================================================================
// scripts/qa/test-correction-ciblee.mjs — CORRECTION CIBLÉE d'un passage approuvé (RM-20261218-03, GO d'Adrien du 18/12/2026).
//
// Sur une copie FIGÉE de la fiche approuvée FR-2026-0002 (fixture : jamais le corpus vivant, cf. RM-20261218-02) :
//   · application déterministe des deux corrections de la recette Aqueduc, seuls ces deux passages changent (intégrité prouvée) ;
//   · refus TOTAL dès qu'une correction est invalide : champ structuré (date, type, source), état judiciaire, attribution, segment absent ou multiple,
//     empreinte périmée, source hors affaire, nom ou nombre d'enfants introduit, matière mêlée à des ajouts ;
//   · idempotence (rejeu après approbation ⇒ rien), admission de la proposition seulement si rien d'autre ne change ;
//   · message Telegram : champ, passage exact avant/après, modification, justification, source ; aucun changement d'état annoncé.
// Aucune base, aucun réseau, aucun envoi.
// =====================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { composerEnrichissement } from '../lib/enrichissement.mjs';
import { validerCorrections, appliquerCorrections, correctionsSeules, dejaAppliquees, integrite, lireChamp } from '../lib/corrections-ciblees.mjs';
import { hashDossier, payloadFiche } from '../lib/fiche-page.mjs';
import { messageFiche } from '../lib/discovery-messages.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const lire = (f) => JSON.parse(readFileSync(resolve(ROOT, f), 'utf8'));
const F = lire('scripts/qa/fixtures/correction-ciblee-0002.json');
const D = F.dossier;
let echecs = 0;
const t = (nom, f) => { try { f(); console.log(`  ✅ ${nom}`); } catch (e) { echecs++; console.log(`  ❌ ${nom}\n     ${e.message.split('\n')[0]}`); } };

if (hashDossier(D) !== F._meta.hash) { console.error('❌ fixture correction-ciblee-0002 altérée'); process.exit(1); }
const SOURCE = { media: 'Le Figaro', url: 'https://www.lefigaro.fr/faits-divers/soupcons-de-violences-sexuelles-trois-enseignants-de-maternelle-a-paris-suspendus-20251107', publie_le: '2025-11-07' };
const C1 = { champ: 'faits', avant: 'a été fait le 14 octobre.', apres: 'a été fait le 14 octobre 2025.', justification: 'Articles du 07/11/2025 ; étape datée du 2025-10-14.', source: SOURCE };
const C2 = { ...C1, champ: 'deroule[0].texte' };
const P = (o = {}) => ({ case_id: 'FR-2026-0002', base_hash: F._meta.hash, redige_le: '2026-12-18', motif: 'recette', corrections: [C1, C2], ...o });
const composer = (patch, approuve = { hub: null, d: D }) => composerEnrichissement({ approuve, patch, statutCarte: 'enquête' });

console.log('\n1. Recette Aqueduc : application déterministe, deux passages seulement');
const R = composer(P());
t('les deux corrections s’appliquent ; empreinte candidate ≠ approuvée', () => { assert.equal(R.ok, true, R.refus?.join(' · ')); assert.notEqual(R.apres, R.base); assert.equal(R.corrections.length, 2); });
t('diff exact : « 14 octobre. » → « 14 octobre 2025. » dans faits et deroule[0].texte, rien d’autre', () => {
  assert.equal(R.dossier.faits, D.faits.replace('a été fait le 14 octobre.', 'a été fait le 14 octobre 2025.'));
  assert.equal(R.dossier.deroule[0].texte, D.deroule[0].texte.replace('a été fait le 14 octobre.', 'a été fait le 14 octobre 2025.'));
  assert.match(R.dossier.faits, /14 octobre 2025\. Selon Le Monde\.fr/);
});
t('intégrité : en remettant les deux champs, on retrouve la version approuvée octet pour octet (et le reste n’a jamais changé)', () => {
  assert.equal(integrite(D, R.dossier, [C1, C2]), true);
  for (const k of Object.keys(D)) if (k !== 'faits' && k !== 'deroule') assert.deepEqual(R.dossier[k], D[k], k);
  assert.deepEqual(R.dossier.deroule.slice(1), D.deroule.slice(1));
  const { texte: _a, ...e0 } = R.dossier.deroule[0], { texte: _b, ...a0 } = D.deroule[0]; assert.deepEqual(e0, a0);   // date, type, source de l'étape inchangés
});
t('déterministe : même matière ⇒ même empreinte ; la version approuvée n’est jamais modifiée en place', () => {
  assert.equal(composer(P()).apres, R.apres); assert.equal(hashDossier(D), F._meta.hash);
});
t('aucun changement implicite d’état : statut, état actuel, synthèse, situation identiques', () => {
  for (const k of ['statut_affiche', 'etat_actuel', 'synthese', 'situation']) assert.deepEqual(R.dossier[k], D[k], k);
});

console.log('\n2. Refus de l’ensemble dès qu’une correction est invalide');
const refuse = (patch, motif) => { const r = composer(patch); assert.equal(r.ok, false); assert.equal(r.dossier, undefined); if (motif) assert.match(r.refus.join(' · '), motif); };
t('champ structuré : date, type ou source d’une étape ⇒ refus', () => {
  for (const champ of ['deroule[0].date', 'deroule[0].type', 'deroule[0].source.url', 'deroule[0].date_nature']) refuse(P({ corrections: [{ ...C1, champ }] }), /non corrigeable/);
});
t('état judiciaire : etat_actuel, synthèse, situation, statut ⇒ refus', () => {
  for (const champ of ['etat_actuel[0]', 'synthese.decision', 'situation.decision.texte', 'situation.suite.lignes[1]', 'statut_affiche']) refuse(P({ corrections: [{ ...C1, champ }] }), /non corrigeable/);
});
t('une seule correction invalide sur deux ⇒ AUCUNE n’est appliquée', () => refuse(P({ corrections: [C1, { ...C2, avant: 'texte absent' }] }), /exactement une fois/));
t('segment absent ou présent plusieurs fois dans le champ ⇒ refus', () => {
  refuse(P({ corrections: [{ ...C1, avant: '15 octobre' }] }), /trouvé 0 fois/);
  refuse(P({ corrections: [{ ...C1, avant: 'Selon Le Monde.fr', apres: 'Selon Le Monde' }] }), /trouvé 2 fois/);
});
t('attribution modifiée (« Selon … ») ⇒ refus (hors périmètre)', () => refuse(P({ corrections: [{ ...C2, avant: 'Selon le rectorat,', apres: 'Selon le ministère,' }] }), /attribution/));
t('empreinte périmée (version approuvée changée depuis la rédaction) ⇒ refus', () => refuse(P({ base_hash: '0000000000000000' }), /rédigée pour la version/));
t('source absente de l’affaire, non https ou sans média ⇒ refus ; justification exigée', () => {
  refuse(P({ corrections: [{ ...C1, source: { ...SOURCE, url: 'https://exemple.org/autre' } }] }), /pas une source de l'affaire/);
  refuse(P({ corrections: [{ ...C1, source: { ...SOURCE, url: 'http://www.lefigaro.fr/x' } }] }), /https/);
  refuse(P({ corrections: [{ ...C1, justification: ' ' }] }), /justification/);
});
t('nom de personne ou nombre exact d’enfants introduit ⇒ refus (protections existantes conservées)', () => {
  refuse(P({ corrections: [{ ...C2, avant: 'un enseignant de', apres: 'M. Durand, enseignant de' }] }), /nom de personne/);
  refuse(P({ corrections: [{ ...C2, avant: 'un signalement de parents', apres: 'un signalement de parents de trois enfants' }] }), /nombre exact d'enfants/);
});
t('réécriture (segment ou écart trop long) ou correction identique ⇒ refus', () => {
  refuse(P({ corrections: [{ ...C2, avant: 'a été fait le 14 octobre.', apres: `a été fait le 14 octobre, ${'x'.repeat(90)}.` }] }), /plus de 80/);
  refuse(P({ corrections: [{ ...C1, apres: C1.avant }] }), /identique/);
});
t('deux corrections sur le même champ, ou matière mêlée à des ajouts ⇒ refus', () => {
  refuse(P({ corrections: [C1, { ...C1, avant: 'le jour même', apres: 'le jour même (14 octobre 2025)' }] }), /une seule correction par champ/);
  refuse(P({ inconnues: ['x'] }), /ne porte que des corrections/);
});
t('une date peut être corrigée DANS un texte (sourcée) ; une date STRUCTURÉE jamais', () => {
  assert.deepEqual(validerCorrections(D, [C2], { sourcesFiche: [SOURCE.url] }), []);
  assert.equal(lireChamp(D, 'deroule[0].date'), undefined);
});

console.log('\n3. Idempotence et admission de la proposition');
t('rejeu après approbation : la version approuvée porte déjà les corrections ⇒ rien à proposer (jamais une seconde application)', () => {
  const rejoue = composer(P(), { hub: null, d: R.dossier });
  assert.equal(rejoue.ok, true); assert.equal(rejoue.apres, rejoue.base); assert.equal(dejaAppliquees(R.dossier, [C1, C2]), true);
  assert.equal(dejaAppliquees(D, [C1, C2]), false);
});
t('admission : la candidate ne diffère de la version publique QUE par les segments déclarés', () => {
  assert.equal(correctionsSeules(D, R.dossier, R.corrections), true);
  const triche = structuredClone(R.dossier); triche.inconnues = [...triche.inconnues, 'ajout clandestin'];
  assert.equal(correctionsSeules(D, triche, R.corrections), false);
  const autre = structuredClone(R.dossier); autre.deroule[1].texte += ' modifié';
  assert.equal(correctionsSeules(D, autre, R.corrections), false);
  assert.equal(correctionsSeules(D, R.dossier, []), false);
});
t('appliquerCorrections ne touche pas son entrée', () => { const avant = JSON.stringify(D); appliquerCorrections(D, [C1]); assert.equal(JSON.stringify(D), avant); });

console.log('\n4. Message Telegram : champ, avant/après exacts, justification, source');
const c = { case_id: 'FR-2026-0002', commune: 'Paris 10e', etablissement: 'École Aqueduc', statut_judiciaire: 'enquête', sources: [] };
// Forme RÉELLE de la proposition 3e4be5a4 (18/12, refusée par Telegram : « message is too long ») : deux points à trancher + lien d'aperçu.
const attention = [
  { niveau: 'majeur', code: 'MATIERE_REDIGEE', texte: 'Matière rédigée (sans modèle) : Correction ciblée RM-20261218-03 : année 2025 ajoutée après « 14 octobre » dans les deux passages ambigus (premier cas de recette).' },
  { niveau: 'majeur', code: 'CORRECTION_CIBLEE', texte: 'Correction ciblée de 2 passage(s), sans autre changement (intégrité vérifiée) : faits, deroule[0].texte' }];
const generation = { contrat: 'enrichissement-redige-1', modele: 'aucun', genere_le: '2026-12-18', qualification: 'A_REVOIR', blocages: [], attention, sources: [], ecartes: [], corrections: R.corrections };
const payload = payloadFiche({ c, dossier: { hub: null, d: R.dossier, verifie_le: '2026-12-18' }, precedent: { hub: null, d: D }, sourcesNeon: [], nbEvenements: 0, previewBase: 'https://github.com/06adretn11/sousnosyeux/blob/main/docs/industrialisation/fiches-generees', generation });
const msg = messageFiche(payload);
t('MISE À JOUR : la version publique reste en ligne jusqu’au GO', () => { assert.match(msg, /MISE À JOUR DE FICHE À APPROUVER/); assert.match(msg, /reste EN LIGNE tant que vous n’approuvez pas/); });
t('chaque correction : champ, passage entier avant et après, modification, justification entière, source', () => {
  for (const k of R.corrections) {
    assert.ok(msg.includes(`Champ : <code>${k.champ}</code>`), k.champ);
    assert.ok(msg.includes(`Avant : « ${k.passage_avant} »`), `passage avant exact (${k.champ})`);
    assert.ok(msg.includes(`Après : « ${k.passage_apres} »`), `passage après exact (${k.champ})`);
  }
  assert.match(msg, /Modification : « a été fait le 14 octobre\. » → « a été fait le 14 octobre 2025\. »/);
  // Justification et source communes aux deux passages : dites UNE fois, entières.
  assert.ok(msg.includes(`Justification (commune aux 2 passages) : ${C1.justification}`));
  assert.equal(msg.split(C1.justification).length - 1, 1, 'justification commune répétée');
  assert.equal(msg.split(`Source : Le Figaro (2025-11-07) → ${SOURCE.url}`).length - 1, 1, 'source commune absente ou répétée');
});
t('justifications distinctes : chacune reste sous son passage, entière', () => {
  const autres = R.corrections.map((k, i) => ({ ...k, justification: `${k.justification} [motif ${i + 1}]` }));
  const m2 = messageFiche(payloadFiche({ c, dossier: { hub: null, d: R.dossier, verifie_le: '2026-12-18' }, precedent: { hub: null, d: D }, sourcesNeon: [], nbEvenements: 0, previewBase: null, generation: { ...generation, corrections: autres } }));
  for (const k of autres) assert.ok(m2.includes(`  Justification : ${k.justification}`), k.champ);
  assert.doesNotMatch(m2, /commune aux/);
});
t('situation judiciaire annoncée inchangée ; aucun ajout ni retrait d’étape', () => { assert.match(msg, /Situation judiciaire de cette version<\/b> \(inchangée\)/); assert.match(msg, /Aucune étape nouvelle/); assert.match(msg, /n’est retirée/); });
t('message de la forme réelle (aperçu + points à trancher) dans le budget du constructeur (3900 < 4096)', () => assert.ok(msg.length <= 3900, String(msg.length)));
// Au-delà (ex. 2 justifications distinctes de 500 car.), le message peut dépasser 4096 : Telegram le refuse, « rien envoyé » est consigné et l'envoi
// est retenté au passage suivant — jamais de justification tronquée ni d'envoi partiel silencieux.
t('pire cas réaliste (2 justifications distinctes de 300 car., passages de 600 car.) : sous 4096, passages raccourcis avec « … » visible', () => {
  const long = (s) => (s + ' ' + 'Selon Le Monde.fr, le contexte de ce passage est rapporté tel quel. '.repeat(8)).slice(0, 600);
  const pire = R.corrections.map((k, i) => ({ ...k, passage_avant: long(k.passage_avant), passage_apres: long(k.passage_apres), justification: `${i + 1} `.padEnd(300, 'j') }));
  const m3 = messageFiche(payloadFiche({ c, dossier: { hub: null, d: R.dossier, verifie_le: '2026-12-18' }, precedent: { hub: null, d: D }, sourcesNeon: [], nbEvenements: 0, previewBase: 'https://github.com/06adretn11/sousnosyeux/blob/main/docs/industrialisation/fiches-generees', generation: { ...generation, corrections: pire } }));
  assert.ok(m3.length <= 4096, String(m3.length));
  for (const k of pire) { assert.ok(m3.includes(k.justification), 'justification entière'); assert.match(m3, /Avant : « [^»]*… »/); }
  assert.match(m3, /Modification : « a été fait le 14 octobre\. » → « a été fait le 14 octobre 2025\. »/);
});

console.log('\n5. Circuit : aucun nouveau workflow ni script autonome');
t('la matière passe par enrichir-fiche (dispatch « enrichir » de sny-maj-fiches) et proposer-fiche --generee', () => {
  const y = readFileSync(resolve(ROOT, '.github/workflows/sny-maj-fiches.yml'), 'utf8');
  assert.match(y, /node scripts\/enrichir-fiche\.mjs "\$CAS" --ecrire/); assert.match(y, /node scripts\/proposer-fiche\.mjs "\$CAS" --generee --ecrire/);
  assert.match(readFileSync(resolve(ROOT, 'scripts/proposer-fiche.mjs'), 'utf8'), /correctionsSeules\(precedent\.d, dossier\.d, dossier\.generation\?\.corrections\)/);
  assert.match(readFileSync(resolve(ROOT, 'scripts/enrichir-fiche.mjs'), 'utf8'), /corrections \}/);
});

console.log('');
if (echecs) { console.log(`❌ ${echecs} échec(s)`); process.exit(1); }
console.log('✅ correction ciblée conforme (RM-20261218-03) : deux passages, intégrité, refus total, idempotence, message exact');
