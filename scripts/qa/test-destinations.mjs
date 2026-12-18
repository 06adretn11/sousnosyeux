#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-destinations.mjs — de l'information VALIDÉE à la mise à jour automatique des PAGES EXISTANTES.
// Une information, une validation, des destinations CALCULÉES (fiche approuvée, Hub publié) ; jamais une page créée, jamais une affaire
// non publique / gelée exposée, jamais une portée devinée par proximité départementale. Données SYNTHÉTIQUES.
// (La preuve que les PAGES changent réellement : scripts/qa/demo-multi-surfaces.mjs, vraie construction Astro.)
// =====================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { destinationsDe, construireMatiere, territoireDansHub, communeDansTerritoire, pagesSiValide } from '../lib/destinations.mjs';

let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };
const src = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

const GROUPES_PARIS = ['Justice', 'Ville de Paris et mairie du 11e', 'Parlement', 'Familles, avocats, syndicats, associations'];
const ctx = (o = {}) => ({
  publiques: new Set(['P-11', 'P-11B', 'P-10', 'G-1', 'ISO']), holds: new Set(['P-HOLD']), approuvees: new Set(['P-11', 'ISO']),
  cases: new Map([['P-11', { commune: 'Paris 11e', departement: 'Paris', etablissement: 'École A' }], ['P-11B', { commune: 'Paris 11e', departement: 'Paris', etablissement: 'École B2' }], ['P-10', { commune: 'Paris 10e', departement: 'Paris', etablissement: 'École B' }],
    ['G-1', { commune: 'Cenon', departement: 'Gironde', etablissement: 'École C' }], ['ISO', { commune: 'Delle', departement: 'Territoire de Belfort', etablissement: 'Collège D' }],
    ['P-HOLD', { commune: 'Paris 15e', departement: 'Paris', etablissement: 'École E' }], ['R-1', { commune: 'Villeurbanne', departement: 'Rhône', etablissement: 'École F' }], ['L-1', { commune: 'Lyon', departement: 'Rhône', etablissement: 'École G' }]]),
  hubs: { 'paris-11e': { publie: true, groupes: GROUPES_PARIS }, 'bordeaux-gironde': { publie: true, groupes: ['Justice', 'Ville de Bordeaux et Éducation nationale'] }, 'hautes-alpes': { publie: true, groupes: ['Justice'] } }, ...o,
});
const fait = (o) => ({ id: 'f1', case_id: 'P-11', nature: 'mobilisation', portee: 'établissement', libelle: 'Selon la presse, des parents ont tenu un rassemblement.', realisation: 'réalisée', acteur: 'parents', territoire: null, date: '2026-10-14', periode: null, source: { media: 'M', url: 'https://m.example/a', publie_le: '2026-10-14' }, ...o });

console.log('\n  DESTINATIONS — calculées, jamais devinées');
t('information PROPRE à une affaire (fiche approuvée) → sa fiche seulement : jamais insérée dans un regroupement, même un dossier éditorial qui contient l’affaire', () => {
  const d = destinationsDe(fait(), ctx()); assert.equal(d.fiche, 'P-11'); assert.deepEqual(d.hubs, []);
});
t('fiche seule : affaire isolée (aucun Hub) mais fiche approuvée', () => { const d = destinationsDe(fait({ case_id: 'ISO' }), ctx()); assert.equal(d.fiche, 'ISO'); assert.deepEqual(d.hubs, []); });
t('affaire du périmètre sans fiche approuvée : son information propre reste en mémoire (aucun regroupement ne l’accueille d’office)', () => { assert.deepEqual(destinationsDe(fait({ case_id: 'P-10' }), ctx()).hubs, []); const d = destinationsDe(fait({ case_id: 'P-11B' }), ctx()); assert.equal(d.fiche, null); assert.equal(d.hubs.length, 0); });
t('navigation territoriale (Bordeaux / Gironde) : ne reçoit rien d’elle-même, ni fait d’affaire ni fait de territoire', () => {
  assert.deepEqual(destinationsDe(fait({ case_id: 'G-1', nature: 'mesure' }), ctx()).hubs, []);
  assert.deepEqual(destinationsDe(fait({ case_id: 'G-1', nature: 'mesure', portee: 'territoire', territoire: 'Bordeaux' }), ctx()).hubs, []);
});
// Dossier PUBLIÉ : la maintenance ne l'alimente plus par accumulation. Deux cas réels (paris-11e, dossier « périscolaire parisien ») :
const DOSSIERS = { 'paris-11e': { titre: 'Périscolaire parisien', ids: ['P-11', 'P-10'] }, 'paris-7e-15e': { titre: 'Saint-Dominique et Volontaires', ids: ['P-10'] } };
t('cas 1 — témoignage individuel d’un parent (parole, portée affaire) : sa fiche seulement ; aucune insertion ni proposition pour le dossier qui rattache l’affaire', () => {
  const temoignage = fait({ nature: 'parole', parole: { acteur: 'une mère d’élève', citations: [{ texte: 'Mon fils ne voulait plus y aller.' }] } });
  const c = ctx({ dossiers: DOSSIERS });
  assert.deepEqual(destinationsDe(temoignage, c), { fiche: 'P-11', hubs: [], bloques: [] });
  const lignes = pagesSiValide([temoignage], c);
  assert.ok(lignes.some((l) => /^fiche P-11/.test(l)) && !lignes.some((l) => /dossier|Hub/.test(l)), lignes.join(' | '));
});
t('cas 2 — nouvelle mesure de la Ville de portée parisienne : dossier publié → PROPOSITION de mise à jour (rien d’inséré) ; dossier non publié → bloc de la page actuelle, comme avant', () => {
  const mesure = fait({ case_id: 'P-10', nature: 'mesure', portee: 'territoire', territoire: 'Paris', acteur: 'mairie', libelle: 'Selon la presse, la Ville impose un contrôle d’honorabilité annuel.' });
  const publie = ctx({ dossiers: DOSSIERS });
  assert.deepEqual(destinationsDe(mesure, publie).hubs, [], 'aucune insertion automatique dans un dossier publié');
  const lignes = pagesSiValide([mesure], publie);
  assert.ok(lignes.some((l) => /proposition de mise à jour du dossier « Périscolaire parisien ».*portée « Paris ».*rien n’est ajouté automatiquement/.test(l)), lignes.join(' | '));
  assert.ok(!lignes.some((l) => /Saint-Dominique et Volontaires/.test(l)), 'le dossier sans zone ne reçoit pas une mesure territoriale');
  assert.deepEqual(destinationsDe(mesure, ctx()).hubs, [{ hub: 'paris-11e', groupe: 'Ville de Paris et mairie du 11e' }], 'avant GO : la page Paris 11e actuelle garde son comportement');
});
// Le critère est la pertinence pour le LIEN (une information sur une affaire rattachée), pas la seule portée territoriale. Trois cas du mandat de clôture (07/12) :
const propose = (f, titre) => pagesSiValide([f], ctx({ dossiers: DOSSIERS })).some((l) => new RegExp(`proposition de mise à jour du dossier « ${titre} ».*rien n’est ajouté automatiquement`).test(l));
t('cas 3 — information sur UNE école éclairant le déplacement de l’animateur (mesure d’établissement) : proposée aux dossiers qui rattachent l’affaire, sans insertion', () => {
  const f = fait({ case_id: 'P-10', nature: 'mesure', portee: 'établissement', acteur: 'direction des affaires scolaires', libelle: 'Selon la presse, l’animateur avait été affecté dans cette école après une première alerte dans une autre.' });
  assert.ok(propose(f, 'Saint-Dominique et Volontaires') && propose(f, 'Périscolaire parisien'));
  assert.deepEqual(destinationsDe(f, ctx({ dossiers: DOSSIERS })).hubs, []);
});
t('cas 4 — évolution judiciaire de la plainte commune (acte de procédure d’une affaire rattachée) : proposée, y compris au dossier à zone (Paris)', () => {
  const f = fait({ case_id: 'P-10', nature: 'acte_procédural', libelle: 'Selon la presse, le parquet a ouvert une enquête sur la plainte des familles.' });
  assert.ok(propose(f, 'Saint-Dominique et Volontaires') && propose(f, 'Périscolaire parisien'));
});
t('cas 5 — mobilisation d’un collectif / parole de l’avocat des familles sur une affaire rattachée : proposée ; même fait sur une affaire non rattachée ou gelée : non', () => {
  assert.ok(propose(fait({ case_id: 'P-10', nature: 'mobilisation', acteur: 'collectif de parents' }), 'Saint-Dominique et Volontaires'));
  assert.ok(propose(fait({ case_id: 'P-10', nature: 'parole', parole: { acteur: 'Me X, avocat des familles', citations: [{ texte: 'Les deux écoles sont liées.' }] } }), 'Saint-Dominique et Volontaires'));
  assert.ok(!propose(fait({ case_id: 'G-1', nature: 'mobilisation' }), '.*'));
  const gelee = ctx({ dossiers: { 'paris-7e-15e': { titre: 'Gel', ids: ['P-HOLD'] } }, publiques: new Set(['P-HOLD']) });
  assert.ok(!pagesSiValide([fait({ case_id: 'P-HOLD', nature: 'mobilisation' })], gelee).some((l) => /dossier/.test(l)), 'affaire sous HOLD : rien');
});
t('dossier sans zone : une mesure territoriale (Paris, Bordeaux) n’y est jamais proposée — seule la zone d’un dossier fait entrer une information territoriale', () => {
  assert.ok(!propose(fait({ case_id: 'G-1', nature: 'mesure', portee: 'territoire', territoire: 'Bordeaux' }), '.*'));
  assert.ok(!propose(fait({ case_id: 'P-10', nature: 'mesure', portee: 'territoire', territoire: 'Paris' }), 'Saint-Dominique et Volontaires'));
});
t('rappel DURABLE après validation : la projection liste l’information à examiner (une entrée par dossier), sans rien insérer', () => {
  const r = construireMatiere([fait({ id: 'fx', case_id: 'P-10', nature: 'acte_procédural' }), fait({ id: 'ft', nature: 'parole', parole: { acteur: 'un parent', citations: [{ texte: 'x' }] } })], ctx({ dossiers: DOSSIERS }));
  assert.deepEqual(r.aExaminer.map((x) => `${x.id}:${x.slug}`), ['fx:paris-11e', 'fx:paris-7e-15e']);
  assert.ok(r.matiere.every((m) => m.destinations.hubs.length === 0));
  // Le rappel brut unitaire (36 messages le 18/12) est remplacé par l'instruction : propositions instruites + un rapport de stock.
  const pe = src('scripts/project-evenements.mjs');
  assert.ok(pe.includes('await instruireDossiers({ sql, aExaminer, faits: faitsValides'));
  assert.ok(!pe.includes('texteADossier'));
});
t('aucune page : affaire non publique → rien (l’information reste en mémoire, aucune page créée)', () => { const d = destinationsDe(fait({ case_id: 'CANDIDATE' }), ctx()); assert.deepEqual(d, { fiche: null, hubs: [], bloques: [] }); });
// Affaire PUBLIQUE sous HOLD (cas FR-2026-0004) : `publiques` la contient, c'est donc bien le HOLD — et lui seul — qui décide.
const ctxHold = (o = {}) => ctx({ publiques: new Set(['P-11', 'P-11B', 'P-10', 'G-1', 'ISO', 'P-HOLD']), ...o });
t('affaire sous HOLD : ses faits PROPRES ne sont jamais projetés, ni fiche ni Hub (même fiche approuvée)', () => {
  assert.deepEqual(destinationsDe(fait({ case_id: 'P-HOLD' }), ctxHold()), { fiche: null, hubs: [], bloques: [] });
  assert.deepEqual(destinationsDe(fait({ case_id: 'P-HOLD', portee: 'affaire' }), ctxHold({ approuvees: new Set(['P-HOLD']) })), { fiche: null, hubs: [], bloques: [] });
});
t('HOLD ≠ provenance : un fait de TERRITOIRE validé, découvert via une affaire gelée, suit sa propre portée (Hub qui contient « Paris »), jamais la fiche de l’affaire gelée', () => {
  const d = destinationsDe(fait({ case_id: 'P-HOLD', nature: 'mobilisation', portee: 'territoire', territoire: 'Paris' }), ctxHold({ approuvees: new Set(['P-HOLD']) }));
  assert.equal(d.fiche, null, 'la fiche d’une affaire gelée n’est jamais alimentée');
  assert.deepEqual(d.hubs, [{ hub: 'paris-11e', groupe: 'Familles, avocats, syndicats, associations' }]);
  // aucun rattachement artificiel : un territoire hors de tout Hub publié, ou non nommé, reste en mémoire
  assert.deepEqual(destinationsDe(fait({ case_id: 'P-HOLD', portee: 'territoire', territoire: 'Lyon' }), ctxHold()), { fiche: null, hubs: [], bloques: [] });
  assert.deepEqual(destinationsDe(fait({ case_id: 'P-HOLD', portee: 'territoire', territoire: null }), ctxHold()), { fiche: null, hubs: [], bloques: [] });
  // une affaire NON publique n'ouvre rien, même pour un fait de territoire
  assert.deepEqual(destinationsDe(fait({ case_id: 'CANDIDATE', portee: 'territoire', territoire: 'Paris' }), ctxHold()), { fiche: null, hubs: [], bloques: [] });
});
t('projection : la provenance gelée n’est pas exposée (case_id absent côté public) ; un fait propre à l’affaire gelée reste conservé, non publié ; rejeu identique', () => {
  const faits = [fait({ id: 'a', case_id: 'P-HOLD', nature: 'mobilisation', portee: 'territoire', territoire: 'Paris' }), fait({ id: 'b', case_id: 'P-HOLD', portee: 'affaire' })];
  const r = construireMatiere(faits, ctxHold());
  assert.equal(r.matiere.length, 1); assert.equal(r.matiere[0].id, 'a'); assert.equal(r.matiere[0].case_id, null); assert.ok(!('etablissement' in r.matiere[0]));
  assert.ok(!JSON.stringify(r.matiere).includes('P-HOLD') && !JSON.stringify(r.matiere).includes('École E'), 'aucune trace de l’affaire gelée dans la projection publique');
  assert.deepEqual(r.conservees.map((x) => x.id), ['b']);
  assert.equal(JSON.stringify(construireMatiere(faits, ctxHold())), JSON.stringify(r), 'aucune duplication au rejeu');
});
t('mesure territoriale « Ville de Paris » rattachée à Aqueduc-like (Paris 10e) : Hub Paris oui ; fiche d’origine seulement si approuvée ET commune dans la portée', () => {
  const f = fait({ case_id: 'P-10', nature: 'mesure', portee: 'territoire', territoire: 'Paris', acteur: 'Ville de Paris' });
  const d = destinationsDe(f, ctx()); assert.deepEqual(d.hubs, [{ hub: 'paris-11e', groupe: 'Ville de Paris et mairie du 11e' }]); assert.equal(d.fiche, null);
  assert.equal(destinationsDe(fait({ ...f, case_id: 'P-11' }), ctx()).fiche, 'P-11');                       // fiche approuvée, commune ⊂ Paris : rappel attribué
});
t('aucune AUTRE fiche n’est modifiée : une mesure territoriale rattachée à P-10 ne touche pas la fiche approuvée P-11', () => {
  const d = destinationsDe(fait({ case_id: 'P-10', nature: 'mesure', portee: 'territoire', territoire: 'Paris' }), ctx()); assert.notEqual(d.fiche, 'P-11');
});

console.log('\n  PORTÉE NÉGATIVE — la source décide, jamais la proximité départementale');
const dep = new Map([['lyon', 'Rhône'], ['villeurbanne', 'Rhône'], ['bordeaux', 'Gironde'], ['cenon', 'Gironde'], ['paris', 'Paris']]);
t('Villeurbanne n’est ni dans Paris, ni en Gironde, ni dans les Hautes-Alpes ; Lyon non plus', () => {
  for (const z of [{ ville: 'paris' }, { departement: 'Gironde' }, { departement: 'Hautes-Alpes' }]) { assert.equal(territoireDansHub('Villeurbanne', z, dep), false); assert.equal(territoireDansHub('Lyon', z, dep), false); }
});
t('Paris et Paris 11e ⊂ Hub Paris ; Bordeaux ⊂ Gironde (commune connue) ; inconnu → échec fermé', () => {
  assert.equal(territoireDansHub('Paris', { ville: 'paris' }, dep), true); assert.equal(territoireDansHub('Paris 11e', { ville: 'paris' }, dep), true);
  assert.equal(territoireDansHub('Bordeaux', { departement: 'Gironde' }, dep), true); assert.equal(territoireDansHub('Commune-Inconnue', { departement: 'Gironde' }, dep), false);
});
t('une mesure municipale de Villeurbanne n’apparaît NI à Lyon NI dans un Hub existant NI sur une affaire sans lien démontré', () => {
  const c = ctx({ publiques: new Set(['P-11', 'G-1', 'R-1', 'L-1']), approuvees: new Set(['G-1', 'L-1', 'R-1']) });
  const mesure = (case_id) => fait({ case_id, nature: 'mesure', portee: 'territoire', territoire: 'Villeurbanne', acteur: 'Ville de Villeurbanne' });
  assert.deepEqual(destinationsDe(mesure('L-1'), c), { fiche: null, hubs: [], bloques: [] });      // affaire de Lyon : commune ∉ Villeurbanne
  assert.deepEqual(destinationsDe(mesure('G-1'), c), { fiche: null, hubs: [], bloques: [] });      // affaire de Gironde : aucun lien démontré
  assert.equal(destinationsDe(mesure('R-1'), c).fiche, 'R-1');                                      // affaire de Villeurbanne approuvée : rappel attribué
  assert.deepEqual(destinationsDe(mesure('R-1'), c).hubs, []);                                      // aucun Hub ne couvre Villeurbanne : aucune page créée
});
t('communeDansTerritoire : Paris ⊃ Paris 10e ; Lyon ⊅ Cenon ; le département nommé par la source contient ses communes', () => {
  assert.equal(communeDansTerritoire('Paris 10e', 'Paris'), true); assert.equal(communeDansTerritoire('Cenon', 'Lyon', 'Gironde'), false); assert.equal(communeDansTerritoire('Cenon', 'Gironde', 'Gironde'), true);
});

console.log('\n  BLOCAGE EXPLICITE — jamais une insertion forcée');
t('aucun bloc existant approprié (mobilisation territoriale dans un dossier sans bloc « familles ») → blocage nommé, rien d’ajouté', () => {
  const c = ctx({ approuvees: new Set(), hubs: { 'paris-11e': { publie: true, groupes: ['Justice'] } } });
  const d = destinationsDe(fait({ case_id: 'P-10', portee: 'territoire', territoire: 'Paris' }), c); assert.deepEqual(d.hubs, []); assert.match(d.bloques[0], /paris-11e.*aucun bloc existant/);
});

console.log('\n  PROJECTION — une seule information, pas de fuite, rejeu identique');
t('seules les informations avec destination sont projetées ; pas de citation, pas d’identifiant interne ; triées ; stables', () => {
  const faits = [fait({ id: 'b', case_id: 'P-11' }), fait({ id: 'a', case_id: 'CANDIDATE' }), fait({ id: 'c', case_id: 'ISO' })];
  const r1 = construireMatiere(faits, ctx()), r2 = construireMatiere([...faits].reverse(), ctx());
  assert.deepEqual(r1.matiere.map((m) => m.id), ['b', 'c']); assert.equal(JSON.stringify(r1), JSON.stringify(r2));
  for (const m of r1.matiere) { assert.ok(!('citation' in m) && !('proposal_id' in m)); assert.deepEqual(Object.keys(m).sort(), ['acteur', 'case_id', 'date', 'destinations', 'etablissement', 'event_id', 'id', 'libelle', 'nature', 'periode', 'portee', 'realisation', 'source', 'territoire']); }
});
t('une information territoriale ne porte pas d’établissement (jamais présentée comme propre à une école)', () => {
  const m = construireMatiere([fait({ case_id: 'P-10', nature: 'mesure', portee: 'territoire', territoire: 'Paris' })], ctx()).matiere[0]; assert.ok(!('etablissement' in m) || m.etablissement === undefined);
});

console.log('\n  RACCORDEMENT — pages et chaîne existantes, rien de nouveau');
t('project-evenements : la projection existante porte la matière ; sorties fiches ET hubs ; blocage notifié UNE fois', () => {
  const s = src('scripts/project-evenements.mjs');
  assert.ok(s.includes('construireMatiere') && s.includes('fiches_approuvees: fiches, matiere') && s.includes('hubs=') && s.includes('prevenirUneFois'));
  assert.ok(s.includes("select e.case_id, e.event_id::text event_id"), 'case_events toujours projetés comme avant');
});
t('pages : la matière s’ajoute AUX blocs existants (Paroles et réactions ; réponses d’un Hub) ; un bloc n’est créé QUE pour une destination `nouveau_bloc` (annoncée avant le GO) ; introduction/angle intouchés', () => {
  const h = src('web/src/lib/hub-matiere.ts'); const f = src('web/src/lib/fiche.ts');
  assert.ok(h.includes('existants.map((g: any) => ({ ...g, items: inserer(g.items,'), 'ajout dans le groupe existant désigné');
  const creation = h.slice(h.indexOf('const nouveaux ='), h.indexOf('return { matiere: { ...m, reponses }'));
  assert.ok(creation.includes('h.nouveau_bloc && !titres.has(h.groupe)') && creation.includes('reponses.push({ titre,'), 'nouveau groupe seulement pour une destination nouveau_bloc absente des blocs écrits, ajouté APRÈS eux');
  assert.equal((h.match(/reponses\.push\(/g) || []).length, 1, 'aucun autre chemin ne crée de groupe');
  const ins = h.slice(h.indexOf('function inserer'));
  assert.ok(ins.includes('const out = [...items]') && ins.includes('out.splice('), 'insertion chronologique : les éléments écrits du bloc restent tous, dans leur ordre');
  assert.ok(f.includes('reactions: [...(d?.reactions ?? []), ...cartes]') && f.includes('dejaCartes'));
  assert.ok(!src('web/src/components/FicheUnique.astro').includes('Contexte territorial'), 'template V1 : aucun bloc ajouté');
});
t('une fiche déjà approuvée ne demande AUCUNE nouvelle approbation : l’empreinte porte sur le dossier éditorial, pas sur la matière projetée', () => {
  const p = src('scripts/lib/fiche-page.mjs');
  const h = p.slice(p.indexOf('export function hashDossier'), p.indexOf('/** Revue d'));                  // l'empreinte ne dépend que du dossier passé en argument
  assert.ok(h.includes('hashDossier(d)') && !/evenements|matiere/.test(h));
  assert.ok(p.includes('const h = dossier ? hashDossier(dossier.d) : null') && p.includes('empreintesApprouvees(revues, id).includes(h)'), 'approbation = empreinte du dossier éditorial seul');
});
t('vérification du site : fiches ET Hubs (data-matiere + libellé présent) ; Telegram nomme les pages ; mêmes workflows (aucun scheduler)', () => {
  const v = src('scripts/verifier-site.mjs');
  const lib = src('scripts/lib/ecarts-site.mjs'); // le contrôle des Hubs vit dans ecartsHubPur (testé dans test-audit-26-11)
  assert.ok(v.includes('--hubs') && v.includes('ecartsHubPur') && lib.includes('data-matiere') && lib.includes('absente de la page servie') && v.includes('Hub ${h}'));
  for (const w of ['sny-clics', 'sny-telegram']) { const y = src(`.github/workflows/${w}.yml`); assert.ok(y.includes('--hubs $HUBS') && y.includes('steps.evenements.outputs.hubs')); }
});
t('Telegram : le blocage est signalé précisément (« NON intégré aux pages », motif exact), la validation est conservée, aucun nouveau GO ; un fait de territoire est présenté par sa portée', async () => {
  const { texteBloquee, texteConservee } = await import('../lib/prevenir.mjs');
  assert.ok(src('scripts/project-evenements.mjs').includes('texteBloquee(b)'));
  const m = texteBloquee({ etablissement: 'École E', case_id: 'X', libelle: 'L', raison: 'motif exact' });
  for (const s of ['NON intégré aux pages', 'motif exact', 'La validation est conservée', 'Aucun nouveau GO']) assert.ok(m.includes(s), s);
  const t = texteBloquee({ portee: 'territoire', territoire: 'Paris', etablissement: null, libelle: 'L', raison: 'r' });
  assert.ok(t.includes('Information territoriale validée mais NON intégrée') && t.includes('Paris') && !t.includes('École'));
  const c = texteConservee({ portee: 'territoire', territoire: 'Paris', etablissement: null, case_id: null, libelle: 'Selon la presse, des parents ont tenu un rassemblement.' });
  assert.ok(c.includes('Information territoriale validée et conservée') && c.includes('Paris') && !/Vigée|FR-2026/.test(c));
});

console.log('\n  RÉCUPÉRABLE — la matière territoriale validée ne dépend pas de l’état public de l’affaire support');
t('une information territoriale validée reste LISIBLE (mémoire) quand l’affaire support est candidate, retirée ou sous HOLD ; elle n’est exposée sur aucune page', async () => {
  const { lireMatiereValidee } = await import('../lib/matiere-validee.mjs');
  const fait0 = fait({ nature: 'mesure', portee: 'territoire', territoire: 'Paris', acteur: 'Ville de Paris', date: null, periode: '2025-11' });
  for (const support of ['CANDIDATE', 'P-HOLD', 'RETIREE']) {
    const sql = async () => [{ proposal_id: 'p', case_id: support, applied_event_id: null, fait: { nature: 'mesure', portee: 'territoire', territoire: 'Paris', acteur_nomme: 'Ville de Paris', event_period: '2025-11', libelle_public: fait0.libelle, mesure: 'plan_formation', evidence: ['citation privée'] }, commune: 'Paris 10e', departement: 'Paris', media: 'M', url: 'https://m.example/a', publie_le: '2026-03-21' }];
    const lus = await lireMatiereValidee(sql, { departement: 'Paris' });
    assert.equal(lus.length, 1); assert.equal(lus[0].periode, '2025-11');                                   // récupérable pour un futur Hub / diagnostic
    assert.deepEqual(destinationsDe({ ...fait0, case_id: support }, ctx()), { fiche: null, hubs: [], bloques: [] });   // mais jamais exposée via une affaire non publique
  }
});
t('la lecture ne filtre ni sur publication_status ni sur applied_at ; l’application d’une portée territoire n’écrit RIEN (la décision ACCEPT et le fait restent la mémoire)', () => {
  const r = src('scripts/lib/matiere-validee.mjs');
  assert.ok(r.includes("p.decision = 'ACCEPT'") && !/publication_status|applied_at|applied_event_id is/.test(r.slice(r.indexOf('export async function lireMatiereValidee'), r.indexOf('const items'))));
  const a = src('scripts/appliquer-decisions.mjs'); const bloc = a.slice(a.indexOf("if (p.rat === 'OK' && structures.length && !insts.length)"), a.indexOf('if (insts.length)'));
  assert.ok(bloc.includes('continue;') && !/insert|update/i.test(bloc), 'portée territoriale : aucune écriture à l’application');
});
t('l’affaire support devenue publique plus tard : la même information apparaît alors (destinations recalculées), sans nouvelle validation', () => {
  const f1 = fait({ case_id: 'LATE', nature: 'mesure', portee: 'territoire', territoire: 'Paris', acteur: 'Ville de Paris' });
  const avant = ctx(), apres = ctx({ publiques: new Set([...avant.publiques, 'LATE']), cases: new Map([...avant.cases, ['LATE', { commune: 'Paris 10e', departement: 'Paris', etablissement: 'École L' }]]) });
  assert.deepEqual(destinationsDe(f1, avant).hubs, []); assert.equal(destinationsDe(f1, apres).hubs.length, 1);
});

console.log(`\n  ${n} contrôles : OK\n`);
