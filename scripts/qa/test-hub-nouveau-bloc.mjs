#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-hub-nouveau-bloc.mjs — règle F1 (référentiel éditorial, divergence D6, profil H) : l'absence d'un bloc dédié sur un Hub n'est PAS un veto.
// Décisions : DST-05 « une absence de bloc dédié ne peut pas être la raison d'un rejet — seule raison valable de rejet = pas de sens éditorialement parlant » ;
// DST-07 « 1 GO pour enrichir 1 hub = doit engendrer 1 publication ». Le bloc manquant devient un travail de PRÉPARATION, montré AVANT le GO.
// Résultats attendus tirés de la doctrine, pas du code. Données SYNTHÉTIQUES. Sans base, sans réseau, sans modèle.
// =====================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { destinationsDe, pagesSiValide, pagesParFait, construireMatiere, NOUVEAU_BLOC } from '../lib/destinations.mjs';

let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };
const src = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const SITE = 'https://sousnosyeux.org';

// Hub Gironde SANS bloc « familles » ni bloc de collectivité ; Hub Paris 11e AVEC les deux.
const ctx = (o = {}) => ({
  publiques: new Set(['G-1', 'P-11', 'G-HOLD']), holds: new Set(['G-HOLD']), approuvees: new Set(['G-1']),
  cases: new Map([['G-1', { commune: 'Cenon', departement: 'Gironde', etablissement: 'École C' }], ['P-11', { commune: 'Paris 11e', departement: 'Paris', etablissement: 'École A' }],
    ['G-HOLD', { commune: 'Mérignac', departement: 'Gironde', etablissement: 'École H' }], ['CAND', { commune: 'Bordeaux', departement: 'Gironde', etablissement: 'École K' }]]),
  hubs: { 'bordeaux-gironde': { publie: true, groupes: ['Justice'] }, 'paris-11e': { publie: true, groupes: ['Justice', 'Ville de Paris et mairie du 11e', 'Familles, avocats, syndicats, associations'] } }, ...o,
});
const fait = (o) => ({ id: 'f1', case_id: 'G-1', nature: 'mobilisation', portee: 'établissement', libelle: 'Selon la presse, des parents ont tenu un rassemblement.', realisation: 'réalisée', acteur: 'parents', territoire: null, date: '2026-10-14', periode: null, source: { media: 'M', url: 'https://m.example/a', publie_le: '2026-10-14' }, ...o });

console.log('\n  POSITIF — aucun bloc existant ne convient : nouveau bloc préparé, annoncé avant le GO, projeté');
t('mobilisation, Hub sans bloc « familles » → destination Hub avec nouveau_bloc (nom dérivé de la nature), aucun blocage ; la fiche reste servie', () => {
  const d = destinationsDe(fait(), ctx());
  assert.deepEqual(d.hubs, [{ hub: 'bordeaux-gironde', groupe: NOUVEAU_BLOC.mobilisation, nouveau_bloc: true }]);
  assert.deepEqual(d.bloques, []); assert.equal(d.fiche, 'G-1');
});
t('mesure de collectivité, Hub sans bloc de collectivité → nouveau bloc « Collectivités et institutions » ; une parole → bloc des familles/associations', () => {
  assert.deepEqual(destinationsDe(fait({ nature: 'mesure', acteur: 'mairie' }), ctx()).hubs, [{ hub: 'bordeaux-gironde', groupe: 'Collectivités et institutions', nouveau_bloc: true }]);
  assert.equal(destinationsDe(fait({ nature: 'parole' }), ctx()).hubs[0].groupe, NOUVEAU_BLOC.mobilisation);
});
t('le nom préparé répond au même motif que les blocs existants : une fois écrit dans le Hub, les informations suivantes de même nature y vont sans nouveau bloc', () => {
  const d = destinationsDe(fait(), ctx({ hubs: { 'bordeaux-gironde': { publie: true, groupes: ['Justice', NOUVEAU_BLOC.mobilisation] } } }));
  assert.deepEqual(d.hubs, [{ hub: 'bordeaux-gironde', groupe: NOUVEAU_BLOC.mobilisation }]);
  const m = destinationsDe(fait({ nature: 'mesure' }), ctx({ hubs: { 'bordeaux-gironde': { publie: true, groupes: ['Justice', NOUVEAU_BLOC.mesure] } } }));
  assert.deepEqual(m.hubs, [{ hub: 'bordeaux-gironde', groupe: NOUVEAU_BLOC.mesure }]);
});
t('message de proposition (AVANT le GO) : « nouveau bloc « … » à créer sur le Hub », avec l’URL du Hub ; jamais « non intégrable »', () => {
  const lignes = pagesSiValide([fait()], ctx(), SITE);
  assert.ok(lignes.includes(`Hub Bordeaux / Gironde, nouveau bloc « ${NOUVEAU_BLOC.mobilisation} » à créer sur le Hub (aucun bloc existant n’a ce sens ; votre GO couvre sa création avec cette information) — ${SITE}/territoires/bordeaux-gironde/`), lignes.join(' | '));
  assert.ok(lignes.includes(`fiche G-1 — ${SITE}/affaires/g-1/`));
  assert.ok(!lignes.some((l) => /non intégrable|revue ciblée/.test(l)));
  const pf = pagesParFait([fait()], ctx(), SITE)[0]; assert.equal(pf.aucune, null); assert.ok(pf.pages.some((l) => /nouveau bloc « Familles, parents et associations » à créer/.test(l)));
});
t('projection après le GO : l’information porte la destination nouveau_bloc (le Hub la place dans ce bloc) ; ni bloquée, ni « conservée » ; rejeu identique', () => {
  const r = construireMatiere([fait()], ctx());
  assert.equal(r.bloques.length, 0); assert.equal(r.conservees.length, 0); assert.equal(r.matiere.length, 1);
  assert.deepEqual(r.matiere[0].destinations, { fiche: 'G-1', hubs: [{ hub: 'bordeaux-gironde', groupe: NOUVEAU_BLOC.mobilisation, nouveau_bloc: true }] });
  assert.equal(JSON.stringify(construireMatiere([fait()], ctx())), JSON.stringify(r));
});
t('fait de TERRITOIRE (« Bordeaux ») dans un Hub sans bloc adapté : nouveau bloc aussi, et toujours aucune fiche d’une autre commune', () => {
  const d = destinationsDe(fait({ portee: 'territoire', territoire: 'Bordeaux', nature: 'mesure' }), ctx({ cases: new Map([...ctx().cases, ['B-1', { commune: 'Bordeaux', departement: 'Gironde', etablissement: 'École B' }]]) }));
  assert.deepEqual(d.hubs, [{ hub: 'bordeaux-gironde', groupe: NOUVEAU_BLOC.mesure, nouveau_bloc: true }]); assert.equal(d.fiche, null);
});
t('rendu du Hub : le bloc préparé est créé APRÈS les blocs écrits (intacts), pour la destination nouveau_bloc de CE Hub seulement, via le composant générique Reponses', () => {
  const h = src('web/src/lib/hub-matiere.ts');
  const creation = h.slice(h.indexOf('const titres = new Set('), h.indexOf('return { matiere: { ...m, reponses }'));
  assert.ok(creation.includes('h.hub === id && h.nouveau_bloc && !titres.has(h.groupe)'), 'seul un nouveau_bloc de ce Hub, absent des blocs écrits, crée un groupe');
  assert.ok(creation.includes('reponses.push({ titre, nouveau_bloc: true, items: inserer([],'), 'ajouté à la suite, items en ordre chronologique');
  assert.ok(!/if \(!ajouts\.length \|\| !m\.reponses\)/.test(h), 'un Hub sans bloc « réponses » écrit reçoit aussi le bloc préparé');
  const r = src('web/src/components/Reponses.astro'); assert.ok(r.includes('groupes.map((g) =>') && r.includes('<h3>{g.titre}</h3>'), 'rendu générique : tout groupe nommé est affiché');
});

console.log('\n  NÉGATIF — ce qui ne change pas');
t('affaire NON publique : rien, même sans bloc (jamais de nouveau bloc pour elle)', () => {
  assert.deepEqual(destinationsDe(fait({ case_id: 'CAND' }), ctx()), { fiche: null, hubs: [], bloques: [] });
  assert.deepEqual(construireMatiere([fait({ case_id: 'CAND' })], ctx()).matiere, []);
});
t('acte procédural : jamais un Hub (ni bloc existant ni nouveau bloc) ; la fiche reste la seule destination', () => {
  const d = destinationsDe(fait({ nature: 'acte_procédural' }), ctx()); assert.deepEqual(d.hubs, []); assert.equal(d.fiche, 'G-1');
  assert.ok(!pagesSiValide([fait({ nature: 'acte_procédural' })], ctx(), SITE).some((l) => /Hub|nouveau bloc/.test(l)));
});
t('affaire gelée (HOLD) : un fait propre n’est jamais projeté, ni fiche ni Hub ni nouveau bloc', () => {
  assert.deepEqual(destinationsDe(fait({ case_id: 'G-HOLD' }), ctx({ approuvees: new Set(['G-HOLD']) })), { fiche: null, hubs: [], bloques: [] });
  assert.deepEqual(destinationsDe(fait({ case_id: 'G-HOLD', portee: 'affaire' }), ctx()), { fiche: null, hubs: [], bloques: [] });
});
t('un bloc existant adapté reste PRÉFÉRÉ : aucun nouveau bloc quand un bloc du Hub a ce sens (Paris 11e)', () => {
  const d = destinationsDe(fait({ case_id: 'P-11' }), ctx());
  assert.deepEqual(d.hubs, [{ hub: 'paris-11e', groupe: 'Familles, avocats, syndicats, associations' }]);
  assert.deepEqual(destinationsDe(fait({ case_id: 'P-11', nature: 'mesure' }), ctx()).hubs, [{ hub: 'paris-11e', groupe: 'Ville de Paris et mairie du 11e' }]);
  assert.ok(!pagesSiValide([fait({ case_id: 'P-11' })], ctx(), SITE).some((l) => /nouveau bloc/.test(l)));
});
t('Hub non publié ou hors périmètre : aucun nouveau bloc (la préparation ne crée jamais de Hub ni n’élargit un périmètre)', () => {
  assert.deepEqual(destinationsDe(fait(), ctx({ hubs: { 'bordeaux-gironde': { publie: false, groupes: [] } } })).hubs, []);
  assert.deepEqual(destinationsDe(fait({ portee: 'territoire', territoire: 'Lyon' }), ctx()).hubs, []);
});

console.log(`\n  ${n} contrôles : OK`);
