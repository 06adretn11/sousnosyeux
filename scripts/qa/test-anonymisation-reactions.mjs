// =====================================================================
// scripts/qa/test-anonymisation-reactions.mjs — ANONYMISATION DE L'ACTEUR d'une réaction approuvée (GO d'Adrien du 30/12/2026).
//
// Sur une copie FIGÉE d'une fiche approuvée (fixture revision-redigee-0151) à laquelle on ajoute des réactions FICTIVES (noms inventés : aucun nom réel) :
//   anonymisation valide · mauvaise empreinte (version, réaction) · mauvaise réaction · changement d'ordre · citation modifiée · tentative d'ajout d'une
//   nouvelle identité · version publique ayant évolué · rejeu après correction · message Telegram long · absence du nom dans les productions dérivées ;
//   plus : exclusivité de la matière, justification, forme non admise, organisme pris pour un nom, réaction ambiguë, nom restant ailleurs, nom dans la matière,
//   admission de proposer-fiche (anonymisationsSeules) et rejet sans elle (changementsFiche non substantiel).
// Aucune base, aucun réseau, aucun envoi.
// =====================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { composerEnrichissement } from '../lib/enrichissement.mjs';
import { empreinteReaction, deriverAnonymisation, anonymisationsSeules, attentionAnonymisation, dejaAnonymisees } from '../lib/anonymisation-reactions.mjs';
import { hashDossier, payloadFiche, changementsFiche } from '../lib/fiche-page.mjs';
import { messageFiche } from '../lib/discovery-messages.mjs';
import { rendreMarkdown } from '../lib/fiche-rendu.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const F = JSON.parse(readFileSync(resolve(ROOT, 'scripts/qa/fixtures/revision-redigee-0151.json'), 'utf8'));
let echecs = 0;
const t = (nom, f) => { try { f(); console.log(`  ✅ ${nom}`); } catch (e) { echecs++; console.log(`  ❌ ${nom}\n     ${e.message.split('\n')[0]}`); } };

// Noms INVENTÉS (aucune personne réelle visée).
const NOM = 'Aurélien Testevin', NOM2 = 'Odile Fictivelle';
const COLLECTIF = 'du collectif des familles de l’école Imaginaire';
const modele = F.dossier.reactions[1];
const reaction = (acteur, citation) => ({ ...structuredClone(modele), acteur, qualite: `porte-parole ${COLLECTIF}`, citations: [{ texte: citation }] });
const D = structuredClone(F.dossier);
D.reactions.push(reaction(`${NOM}, porte-parole ${COLLECTIF}`, 'Nous demandons des réponses claires.'));
D.reactions.push(reaction(`${NOM}, porte-parole ${COLLECTIF}`, 'Les familles attendent toujours.'));
const I1 = D.reactions.length - 2, I2 = D.reactions.length - 1;
const NOUVEL = `le porte-parole ${COLLECTIF}`;
const op = (index, d = D, acteur = NOUVEL) => ({ index, empreinte_reaction: empreinteReaction(d.reactions[index]), acteur, justification: 'Doctrine du 30/12/2026 : identité non nécessaire, fonction et collectif conservés.' });
const matiere = (ops, d = D, extra = {}) => ({ case_id: 'FR-2026-0151', base_hash: hashDossier(d), redige_le: '2026-12-31', motif: 'Anonymisation d’acteur (test)', revision: { anonymiser_reactions: ops }, ...extra });
const composer = (patch, d = D) => composerEnrichissement({ approuve: { d }, patch, statutCarte: F.statut_carte, sourcesAffaire: F.sources_affaire });
const refuse = (patch, re, d = D) => { const r = composer(patch, d); assert.equal(r.ok, false, 'devait être refusée'); assert.ok(r.refus.some((x) => re.test(x)), `motif attendu ${re} — obtenu : ${r.refus.join(' | ')}`); };
const contientNom = (s) => /Testevin|Aurélien|Fictivelle|Odile/.test(String(s));

console.log('Anonymisation de l’acteur d’une réaction — fixture figée + réactions fictives');
const P = matiere([op(I1), op(I2)]);
const R = composer(P);

t('anonymisation valide : seuls les acteurs visés changent, fonction et collectif conservés', () => {
  assert.equal(R.ok, true, R.refus?.join(' | '));
  assert.notEqual(R.apres, R.base);
  assert.equal(R.dossier.reactions[I1].acteur, NOUVEL);
  assert.equal(R.dossier.reactions[I2].acteur, NOUVEL);
  const remis = structuredClone(R.dossier); remis.reactions[I1].acteur = D.reactions[I1].acteur; remis.reactions[I2].acteur = D.reactions[I2].acteur;
  assert.equal(JSON.stringify(remis), JSON.stringify(D), 'tout le reste est identique octet pour octet');
  assert.deepEqual(R.anonymisations.map((k) => [k.fonction, k.collectif]), [['porte-parole', COLLECTIF], ['porte-parole', COLLECTIF]]);
});
t('admission (proposer-fiche) : anonymisationsSeules vrai ; sans cette garde la candidate serait rejetée (non substantielle)', () => {
  assert.equal(changementsFiche(D, R.dossier).substantiel, false);
  assert.equal(anonymisationsSeules(D, R.dossier, R.anonymisations), true);
  const plus = structuredClone(R.dossier); plus.faits += ' (ajout)';
  assert.equal(anonymisationsSeules(D, plus, R.anonymisations), false, 'un autre changement ⇒ non admise');
  assert.equal(anonymisationsSeules(D, R.dossier, []), false);
});
t('mauvaise empreinte : version (base_hash) ou réaction (empreinte_reaction)', () => {
  refuse({ ...P, base_hash: '0000000000000000' }, /rédigée pour la version 0000000000000000/);
  refuse(matiere([{ ...op(I1), empreinte_reaction: 'ffffffffffffffff' }]), /réaction modifiée ou différente à cet index/);
  refuse(matiere([{ ...op(I1), empreinte_reaction: 'pas-hex' }]), /empreinte_reaction .* exigée/);
});
t('mauvaise réaction : index d’une autre réaction (empreinte et acteur ne correspondent pas)', () => {
  refuse(matiere([{ ...op(I1), index: 1 }]), /réaction (?:modifiée|déplacée)/);
  refuse(matiere([op(1, D, 'le parquet')]), /forme « <nom>, <fonction> »|article/);
  refuse(matiere([{ ...op(I1), index: 99 }]), /n'existe pas/);
});
t('changement d’ordre : réaction déplacée ⇒ refus (même si l’empreinte de version a été rafraîchie)', () => {
  const D2 = structuredClone(D); [D2.reactions[I1], D2.reactions[0]] = [D2.reactions[0], D2.reactions[I1]];
  refuse(matiere([op(I1)], D2, { revision: { anonymiser_reactions: [op(I1)] } }), /réaction déplacée \(son empreinte est à l'index 0\)/, D2);
});
t('citation modifiée : dans la version approuvée (empreinte) ou dans la candidate (admission)', () => {
  const D3 = structuredClone(D); D3.reactions[I1].citations[0].texte += ' Modifiée.';
  refuse(matiere([op(I1)], D3, { revision: { anonymiser_reactions: [op(I1)] } }), /réaction modifiée/, D3);
  const C = structuredClone(R.dossier); C.reactions[I1].citations[0].texte = 'Autre propos.';
  assert.equal(anonymisationsSeules(D, C, R.anonymisations), false);
  const C2 = structuredClone(R.dossier); C2.reactions[I1].date = '2001-01-01';
  assert.equal(anonymisationsSeules(D, C2, R.anonymisations), false, 'date modifiée');
  const C3 = structuredClone(R.dossier); C3.reactions[I1].source = { ...C3.reactions[I1].source, url: 'https://exemple.org/autre' };
  assert.equal(anonymisationsSeules(D, C3, R.anonymisations), false, 'source modifiée');
});
t('tentative d’ajout d’une nouvelle identité ou d’une qualité ⇒ refus (substitution arbitraire)', () => {
  refuse(matiere([op(I1, D, `${NOM2}, porte-parole ${COLLECTIF}`)]), /article/);
  refuse(matiere([op(I1, D, `le porte-parole ${COLLECTIF}, ${NOM2}`)]), /substitution refusée/);
  refuse(matiere([op(I1, D, `le porte-parole ${NOM2} ${COLLECTIF}`)]), /substitution refusée/);
  refuse(matiere([op(I1, D, `la victime porte-parole ${COLLECTIF}`)]), /substitution refusée/);
  refuse(matiere([op(I1, D, 'le porte-parole')]), /substitution refusée/);
  refuse(matiere([op(I1, D, `le porte-parole ${COLLECTIF} (ancienne victime)`)]), /substitution refusée/);
});
t('version publique ayant évolué : la matière vise l’ancienne version ⇒ refus, à refaire', () => {
  const D4 = structuredClone(D); D4.inconnues = [...(D4.inconnues || []), 'Une inconnue ajoutée depuis.'];
  refuse(P, /rédigée pour la version .* la version approuvée est/, D4);
});
t('rejeu après correction : sans effet (même après une évolution ultérieure de la fiche)', () => {
  const re = composer(P, R.dossier);
  assert.equal(re.ok, true); assert.equal(re.apres, re.base); assert.equal(re.base, hashDossier(R.dossier));
  const evolue = structuredClone(R.dossier); evolue.inconnues = [...(evolue.inconnues || []), 'Une inconnue ajoutée après la promotion.'];
  const re2 = composer(P, evolue); assert.equal(re2.ok, true); assert.equal(re2.apres, re2.base);
  assert.equal(dejaAnonymisees(D, P.revision.anonymiser_reactions), false);
});
t('message Telegram long : < 4096 caractères, l’anonymisation y figure, sans l’ancien nom', () => {
  const DL = structuredClone(D);
  for (let k = 0; k < 30; k++) DL.reactions.push(reaction(`${NOM2}, cofondatrice ${COLLECTIF} et de la fédération départementale des associations de parents d’élèves imaginaires`, `Propos fictif numéro ${k}, assez long pour remplir le message ${'x'.repeat(200)}.`));
  const ops = DL.reactions.map((r, i) => i).filter((i) => i >= I1).map((i) => op(i, DL, `${i <= I2 ? 'le' : 'la'} ${DL.reactions[i].acteur.split(', ').slice(1).join(', ')}`));
  const RL = composer(matiere(ops, DL), DL);
  assert.equal(RL.ok, true, RL.refus?.join(' | '));
  const c = { case_id: 'FR-2026-0151', etablissement: 'école maternelle Vandrezanne', commune: 'Paris 13e', statut_judiciaire: 'enquête', sources: [] };
  const generation = { contrat: 'enrichissement-redige-1', modele: 'aucun', genere_le: '2026-12-31', qualification: 'A_REVOIR', blocages: [], ecartes: [], sources: [],
    attention: [{ niveau: 'majeur', code: 'ENRICHISSEMENT_REDIGE', texte: 'Matière rédigée (sans modèle) : Anonymisation d’acteur (test)' }, attentionAnonymisation(RL.anonymisations)], anonymisations: RL.anonymisations };
  const payload = payloadFiche({ c, dossier: { hub: null, d: RL.dossier, generation }, precedent: { hub: null, d: DL }, sourcesNeon: [], nbEvenements: 0, previewBase: 'https://exemple.org/', generation });
  const msg = messageFiche(payload);
  assert.ok(msg.length <= 4096, `message de ${msg.length} caractères`);
  assert.match(msg, /Acteur anonymisé, sans autre changement/);
  assert.match(msg, /32 réactions/);
  assert.equal(contientNom(msg), false, 'aucun nom dans le message');
  assert.equal(contientNom(JSON.stringify(payload)), false, 'aucun nom dans la proposition enregistrée (payload)');
});
t('productions dérivées : aperçu rendu, proposition et détail sans le nom ; matière sans le nom', () => {
  assert.equal(contientNom(JSON.stringify(P)), false, 'la matière ne porte pas l’ancien acteur');
  assert.equal(contientNom(JSON.stringify(R.dossier)), false);
  assert.equal(contientNom(JSON.stringify(R.anonymisations)), false);
  const md = rendreMarkdown({ c: { case_id: 'FR-2026-0151', etablissement: 'école', commune: 'Paris 13e', statut_judiciaire: 'enquête', sources: [] }, dossier: R.dossier,
    generation: { qualification: 'A_REVOIR', attention: [attentionAnonymisation(R.anonymisations)], sources: [], ecartes: [], blocages: [], stats: {}, cout: {} } }, { complet: false });
  assert.match(md, /le porte-parole du collectif des familles/);
  assert.equal(contientNom(md), false, 'aucun nom dans l’aperçu');
});
t('nom restant ailleurs dans le dossier ⇒ refus (anonymisation incomplète, autre mécanisme)', () => {
  const D5 = structuredClone(D); D5.reactions[I1].a_propos = `Selon ${NOM}, rien n’a changé.`;
  refuse(matiere([op(I1, D5)], D5), /figure encore \d+ fois ailleurs/, D5);
});
t('nom écrit dans la matière (justification) ⇒ refus', () => {
  refuse(matiere([{ ...op(I1), justification: `Retirer le nom de ${NOM.split(' ')[1]} de la fiche.` }]), /la matière contient un mot du nom retiré/);
});
t('exclusivité, justification, forme et organisme', () => {
  refuse({ ...P, inconnues: ['x'] }, /ne porte que anonymiser_reactions/);
  refuse(matiere([op(I1)], D, { revision: { anonymiser_reactions: [op(I1)], retirer_reactions: [] } }), /ne porte que anonymiser_reactions/);
  refuse(matiere([{ ...op(I1), justification: 'court' }]), /justification exigée/);
  refuse(matiere([{ ...op(I1), avant: 'x' }]), /champ\(s\) non admis avant/);
  refuse(matiere([op(I1), op(I1)]), /une seule opération par réaction/);
  assert.equal(deriverAnonymisation(`Collectif Alpha, porte-parole ${COLLECTIF}`, `le porte-parole ${COLLECTIF}`).ok, false, 'organisme pris pour un nom');
  assert.equal(deriverAnonymisation(`SOS Familles, porte-parole ${COLLECTIF}`, `le porte-parole ${COLLECTIF}`).ok, false, 'sigle');
  assert.equal(deriverAnonymisation(`${NOM}, Porte-Parole`, 'le Porte-Parole').ok, false, 'partie conservée sans fonction');
  assert.equal(deriverAnonymisation(`Jean de La Fictive, président ${COLLECTIF}`, `le président ${COLLECTIF}`).ok, true, 'particules admises');
});
t('réaction ambiguë (même empreinte portée par deux réactions) ⇒ refus', () => {
  const D6 = structuredClone(D); D6.reactions.push({ ...structuredClone(D6.reactions[I1]), acteur: `${NOM2}, porte-parole ${COLLECTIF}` });
  refuse(matiere([op(I1, D6)], D6), /réaction ambiguë/, D6);
});

if (echecs) { console.log(`\n❌ ${echecs} échec(s)`); process.exit(1); }
console.log('\n✅ anonymisation de l’acteur : tous les contrôles passent');
