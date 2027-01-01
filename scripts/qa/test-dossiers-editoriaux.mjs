// Doctrine « dossier éditorial » : un regroupement d'affaires n'est un dossier que sur un lien transversal DOCUMENTÉ ; sinon c'est une navigation
// territoriale neutre. Aucune composition automatique ne produit un dossier ; un dossier n'est servi qu'après GO consigné (statut 'publie').
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { qualification, accueilleAutomatiquement, dossiersPublies, DOSSIERS_EDITORIAUX } from '../lib/qualification-hubs.mjs';
import { ecarts, consolideVers } from './check-hub-matiere-direct.mjs';

const lireJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const src = (p) => fs.readFileSync(p, 'utf8');
let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };

t('qualification : Paris (périscolaire) et Paris 7e/15e sont des dossiers ; Bordeaux, Landes, Hautes-Alpes et tout regroupement composé sont des navigations', () => {
  assert.equal(qualification('paris-11e'), 'dossier'); assert.equal(qualification('paris-7e-15e'), 'dossier');
  for (const s of ['bordeaux-gironde', 'landes', 'hautes-alpes', 'seine-maritime', 'n-importe-quel-departement']) assert.equal(qualification(s), 'navigation', s);
});
t('un fait propre à UNE affaire n’entre jamais d’office dans un regroupement ; seul un dossier à zone accueille une information territoriale', () => {
  assert.equal(accueilleAutomatiquement('paris-11e', { portee: 'territoire' }), true);
  assert.equal(accueilleAutomatiquement('paris-11e', { portee: 'affaire' }), false);
  assert.equal(accueilleAutomatiquement('paris-7e-15e', { portee: 'territoire' }), false, 'dossier sans zone : rien d’office');
  for (const s of ['landes', 'seine-maritime']) for (const portee of ['affaire', 'territoire']) assert.equal(accueilleAutomatiquement(s, { portee }), false);
});
t('un dossier n’est « publié » que par son statut consigné : a_valider → absent ; publie → présent', () => {
  const lire = (statut) => (p) => (p.endsWith('paris-7e-15e.json') ? { dossier_editorial: { statut, titre: 'T', affaires: [{ case_id: 'A' }, { case_id: 'B' }] } } : null);
  assert.deepEqual(dossiersPublies(lire('a_valider')), {});
  assert.deepEqual(dossiersPublies(lire('publie')), { 'paris-7e-15e': { titre: 'T', ids: ['A', 'B'] } });
});

const cases = new Map(lireJson('data/cases.json').cases.map((c) => [c.case_id, c]));
const holds = new Set(lireJson('data/publication-holds.json').holds.map((h) => h.case_id));
for (const slug of Object.keys(DOSSIERS_EDITORIAUX)) {
  const de = lireJson(`data/hub-matiere/${slug}.json`).dossier_editorial;
  t(`${slug} : rédaction complète — au moins deux affaires publiques hors HOLD, justification commune, acteurs par leur rôle, lien et évolution sourcés`, () => {
    assert.ok(de && de.titre && de.chapo && de.affaires_commun && ['a_valider', 'publie'].includes(de.statut));
    assert.ok(de.affaires.length >= 2);
    for (const a of de.affaires) { assert.ok(cases.has(a.case_id), `${a.case_id} absente de l’artefact public`); assert.ok(!holds.has(a.case_id), `${a.case_id} sous HOLD`); }
    assert.ok(de.lien.natures.length && de.lien.natures.every((x) => DOSSIERS_EDITORIAUX[slug].lien.includes(x)));
    assert.ok(de.lien.sources.length && de.lien.evolution.length);
    for (const e of de.lien.evolution) assert.ok(e.date && e.sources?.length, `évolution non sourcée : ${e.texte.slice(0, 60)}`);
    for (const a of de.acteurs) assert.ok(a.role && a.sources?.length && !a.actions, `acteur sans rôle sourcé ou avec chronologie : ${a.nom}`);
    for (const g of de.reponses) for (const i of g.items) assert.ok(['annonce', 'decision', 'mise_en_oeuvre', 'resultat', 'recommandation', 'position', 'mobilisation'].includes(i.niveau) && i.sources?.length, i.texte.slice(0, 60));
    // Une position ou une mobilisation n'est jamais un fait affirmé par SNY : toujours « Selon <média de sa source> », et une position est dite attribuée.
    for (const g of de.reponses) for (const i of g.items.filter((x) => ['position', 'mobilisation'].includes(x.niveau))) {
      assert.ok(i.sources.some((s) => i.texte.startsWith(`Selon ${s.media}`)), `non attribué à sa source : ${i.texte.slice(0, 60)}`);
      if (i.niveau === 'position') assert.ok(/Position attribuée/.test(i.texte) && i.acteur, `position sans attribution : ${i.texte.slice(0, 60)}`);
    }
  });
  t(`${slug} : principes éditoriaux — aucun média de la liste MEDIAS_PAYANTS (règle existante des hubs), aucun décompte d’enfants, aucun libellé technique, faits en cours présentés au conditionnel ou attribués`, () => {
    const texte = JSON.stringify(de);
    assert.ok(!/Mediapart|Libération/.test(texte));
    assert.ok(!/\d+\s+(enfants|élèves|victimes|fillettes|garçons)\b/i.test(texte), 'décompte d’enfants');
    assert.ok(!/"nature":/.test(texte) && !/constat_officiel|"(accusation|declaration|revendication)"/.test(texte), 'libellé technique');
    assert.ok(!/faits commis/.test(texte), 'faits sous procédure présentés comme commis');
    assert.ok(!/plainte commune déposée/i.test(texte), 'une plainte seulement annoncée présentée comme déposée');
  });
}

t('rendu : aucune liste brute de matière projetée dans un dossier ; pas de formule « chaque affaire suit sa propre procédure » imposée à un dossier dont les affaires partagent une procédure', () => {
  const r = src('web/src/components/territoires/DossierEditorial.astro');
  assert.ok(!r.includes('matiereHub') && !r.includes('carteReponse') && !r.includes('Informations validées depuis la rédaction'));
  assert.ok(!r.includes('suit sa propre procédure'));
});
t('aucune disparition silencieuse : publier un dossier dont une affaire hors périmètre n’a pas de fiche publique fait échouer le build', () => {
  // Garde commune (lib/dossiers.ts, 15/12) : appelée par TOUTE route qui sert un dossier publié — /territoires/<slug>/ et les routes dédiées (`chemin`).
  const g = src('web/src/lib/dossiers.ts'); assert.ok(g.includes('orphelines') && g.includes('throw new Error') && g.includes('fichePubliee(id)'));
  for (const r of ['web/src/pages/territoires/[hub].astro', 'web/src/pages/territoires/paris/[dossier].astro']) assert.ok(src(r).includes('gardeDossierPublie('), `${r} sans garde`);
});
t('pages : un dossier n’est servi qu’après GO ; les accès territoriaux n’affichent ni repères agrégés ni libellés techniques', () => {
  const page = src('web/src/pages/territoires/[hub].astro');
  assert.ok(page.includes("statut === 'publie'") && page.includes('<Navigation') && page.includes('<DossierEditorial'));
  const nav = src('web/src/components/territoires/Navigation.astro');
  assert.ok(!nav.includes('<Reperes') && nav.includes('ne suggère ni lien'));
  const idx = src('web/src/components/territoires/Index.astro');
  for (const x of ['peu dense', 'Densité', 'Hub composé']) assert.ok(!idx.includes(x), x);
  assert.ok(!src('web/src/components/territoires/Paris11e.astro').includes('Territoire dense'));
});
t('la fiche mène au dossier publié qui la rattache, et à son accès territorial quand son dossier n’est rangé nulle part', () => {
  const f = src('web/src/lib/fiche.ts'); assert.ok(f.includes('dossiersLies(id)') && f.includes('accesTerritorialDe(c)'));
  assert.ok(src('web/src/components/FicheUnique.astro').includes('Dossier lié'));
});
t('§3 quater : un dossier de fiche APPROUVÉE modifié ou retiré par une PR est un écart ; une fiche non approuvée ou nouvelle ne l’est pas', () => {
  const avant = { A: { hash: 'h1', fichier: 'isoles.json' }, B: { hash: 'h2', fichier: 'landes.json' }, C: { hash: 'h3', fichier: 'isoles.json' } };
  const apres = { A: { hash: 'h1x', fichier: 'isoles.json' }, C: { hash: 'h3', fichier: 'isoles.json' }, D: { hash: 'h4', fichier: 'isoles.json' }, B2: { hash: 'z', fichier: 'isoles.json' } };
  assert.deepEqual(ecarts({ avant, apres, approuvees: { A: {}, B: {}, C: {}, D: {} } }).map((x) => `${x.id}:${x.nature}`), ['A:modifié', 'B:retiré']);
  assert.deepEqual(ecarts({ avant, apres: { ...avant }, approuvees: { A: {}, B: {} } }), []);
  assert.ok(src('.github/workflows/sny-qa-pr.yml').includes('check-hub-matiere-direct.mjs'), 'câblé dans le check de PR');
});
t('doublon consolidé : le retrait n’est admis que si l’affaire quitte la carte ET reçoit un alias vers une affaire restée publique, dans la même PR', () => {
  const D = { hash: 'h', fichier: 'isoles.json' };
  const P0 = { cases: ['FR-1', 'FR-2', 'FR-3'], redirections: {} };
  const P1 = { cases: ['FR-2', 'FR-3'], redirections: { 'fr-1': 'fr-2' } };
  const e = (publicAvant, publicApres, apres = { 'FR-2': D }) => ecarts({ avant: { 'FR-1': D, 'FR-2': D }, apres, approuvees: { 'FR-1': {}, 'FR-2': {} }, publicAvant, publicApres }).map((x) => `${x.id}:${x.nature}`);
  const refuse = ['FR-1:retiré'];
  assert.equal(consolideVers('FR-1', P0, P1), 'FR-2');
  assert.deepEqual(e(P0, P1), [], 'consolidation complète : admise');
  assert.deepEqual(e(null, null), refuse, 'sans état public : refusé');
  assert.deepEqual(e(P0, { ...P1, redirections: {} }), refuse, 'hors carte mais sans alias');
  assert.deepEqual(e(P0, { ...P1, cases: P0.cases }), refuse, 'alias présent mais affaire encore sur la carte');
  assert.deepEqual(e(P0, { ...P1, redirections: { 'fr-1': 'fr-9' } }), refuse, 'alias vers une affaire inconnue');
  assert.deepEqual(e(P0, { ...P1, redirections: { 'fr-1': 'fr-1' } }), refuse, 'alias vers elle-même');
  assert.deepEqual(e(P0, { cases: ['FR-3'], redirections: { 'fr-1': 'fr-2' } }), refuse, 'affaire conservée retirée par la même PR');
  assert.deepEqual(e({ ...P0, cases: ['FR-1', 'FR-3'] }, P1), refuse, 'affaire conservée non publique avant la PR');
  assert.deepEqual(e({ ...P0, cases: ['FR-2', 'FR-3'] }, P1), refuse, 'affaire déjà absente de la carte avant la PR');
  assert.deepEqual(e({ ...P0, redirections: P1.redirections }, P1), refuse, 'alias antérieur à la PR');
  assert.deepEqual(e(P0, P1, { 'FR-1': { ...D, hash: 'x' }, 'FR-2': D }), ['FR-1:modifié'], 'une modification n’est jamais couverte');
  assert.deepEqual(e(P0, P1, { 'FR-2': { ...D, hash: 'x' } }), ['FR-2:modifié'], 'le dossier de l’affaire conservée reste protégé');
});
console.log(`\n${n} contrôles dossiers éditoriaux : OK`);
