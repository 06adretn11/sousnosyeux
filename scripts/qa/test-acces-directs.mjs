// Accès directs partagés (plan de janvier 2027) : ancres stables, lien de contexte des fiches parisiennes, suites de la semaine, alertes de relecture.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { lienContexteParis } from '../lib/liens-contexte.mjs';
import { poserAncres } from '../lib/ancres-articles.mjs';
import { defautsEdition, editionServie } from '../lib/suites-semaine.mjs';
import { alerteRelecture, derniereDateEcrite } from '../lib/alertes-relecture.mjs';

const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const J = (p) => JSON.parse(src(p));
let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };
const cases = J('data/cases.json').cases, cas = (id) => cases.find((c) => c.case_id === id);
const paris = J('data/pages-editoriales/paris.json');

t('suivi parisien : sept sujets, identifiants uniques, sûrs et distincts des autres ancres de la page', () => {
  const ids = paris.suivi.items.map((x) => x.id), page = src('web/src/components/pages-editoriales/ParisTransversal.astro');
  for (const id of ['controle-annuel', 'fichier', 'qui-encadre', 'information-familles', 'transparence', 'equipes', 'controle-ecoles']) assert.ok(ids.includes(id), `ancre partagée disparue : ${id}`);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) { assert.match(id, /^[a-z][a-z0-9-]*$/); assert.ok(!page.includes(` id="${id}"`), `conflit d’ancre : ${id}`); }
  assert.ok(page.includes('<li id={it.id}') && page.includes('data-suivi={it.id}') && page.includes('<section id="suivi"') && page.includes('<OuvrirAncre />'));
});
t('page Parents : #cinq-questions et #rendez-vous à deux endroits ; attribution et urgence conservées', () => {
  const p = src('web/src/components/pages-editoriales/RessourcesParents.astro');
  for (const id of ['cinq-questions', 'rendez-vous']) assert.equal(p.split(`id="${id}"`).length, 2, id);
  assert.ok(p.indexOf('id="cinq-questions"') < p.indexOf('class="fiche-questions"') && p.includes('<details id="rendez-vous"'));
  assert.ok(p.includes('{v.credit}') && p.includes('class="urgence"') && p.includes('urgence-rappel') && p.includes('<OuvrirAncre />'));
  assert.equal(J('data/pages-editoriales/ressources-parents.json').themes.items.length, 5);
});
t('guide : ancre posée une seule fois dans la version servie, texte intact ; intertitre absent ou en double → rien', () => {
  const slug = 'apres-plainte-violences-enfant', a = J('data/articles-publies.json').find((x) => x.slug === slug);
  assert.equal(src(`docs/editorial/publies/${slug}/${a.empreinte_go}.md`).split('\n### Un message à adapter\n').length, 2, 'intertitre de la version servie');
  const h = '<p>a</p><h3 id="x">Un message à adapter</h3><p>b</p>', r = poserAncres(slug, h);
  assert.equal(r.replace('<span class="d-ancre" id="message-apres-plainte"></span>\n', ''), h);
  assert.equal(poserAncres(slug, r), r);
  assert.equal(poserAncres(slug, h + h), h + h); assert.equal(poserAncres(slug, '<p>a</p>'), '<p>a</p>'); assert.equal(poserAncres('autre', h), h);
});
t('copie : chaque bouton copie le modèle de son bloc ; aucun envoi', () => {
  const c = src('web/src/components/CopierMessage.astro');
  assert.ok(c.includes("querySelectorAll<HTMLElement>('[data-copier]')") && c.includes('modeles?.length === 1') && c.includes('!texte.trim()'));
  assert.ok(!/fetch\(|sendBeacon|XMLHttpRequest|readText/.test(c));
});
t('fiches : les six cas parisiens ; animateur → suivi, autre rôle → liste neutre ; hors Paris, déjà relié ou page non servie → rien', () => {
  const o = { page: '/territoires/paris/', suivi: true };
  const type = (id, x = {}) => lienContexteParis(cas(id), { ...o, ...x })?.type ?? null;
  assert.deepEqual(['FR-2026-0002', 'FR-2026-0003', 'FR-2026-0012', 'FR-2026-0122', 'FR-2026-0151', 'FR-2026-0153'].map((i) => type(i)), ['liste', 'liste', 'liste', 'liste', 'suivi', 'suivi']);
  for (const id of ['FR-2026-0028', 'FR-2026-0083', 'FR-2026-0022']) assert.equal(type(id), null, `${id} hors de Paris`);
  assert.equal(type('FR-2026-0151', { dejaRelie: true }), null); assert.equal(type('FR-2026-0151', { page: null }), null);
  assert.equal(type('FR-2026-0151', { suivi: false }), 'liste');
  assert.ok(!/FR-2026|POC-|PARIS-\d/.test(src('scripts/lib/liens-contexte.mjs')), 'aucune règle par affaire');
  assert.ok(!/affaires? (liée|connexe|similaire)|même (auteur|procédure)/i.test(src('scripts/lib/liens-contexte.mjs')));
});
t('suites de la semaine : fichier conforme ; rien de servi sans GO ; ordre par date du changement', () => {
  const doc = J('data/suites-semaine.json');
  for (const e of doc.editions) assert.deepEqual(defautsEdition(e), [], e.revue_le);
  assert.equal(editionServie({ editions: [] }), null);
  const e = { revue_le: '2026-12-30', statut: 'a_valider', go_le: null, items: [{ nature: 'substantiel', fait_le: '2026-12-01', change_le: '2026-12-20', texte: 'Exemple fictif.', lien: { href: '/articles/', libelle: 'Exemple' }, sources: [{ media: 'Exemple', url: 'https://example.org/a', publie_le: '2026-12-01', lu_le: '2026-12-02' }] }] };
  assert.equal(editionServie({ editions: [e] }), null); assert.ok(editionServie({ editions: [e] }, { brouillon: true }));
  const it = { ...e.items[0], fait_le: '2026-12-01' };
  const pub = { ...e, statut: 'publie', go_le: e.revue_le, items: [{ ...it, change_le: '2026-12-10' }, { ...it, change_le: '2026-12-20' }] };
  assert.deepEqual(editionServie({ editions: [pub] }).items.map((x) => x.change_le), ['2026-12-20', '2026-12-10']);
  assert.equal(editionServie({ editions: [{ ...pub, revue_le: '2026-12-28' }, { ...e, revue_le: '2027-01-04' }] }).revue_le, '2026-12-28', 'une édition en attente ne masque pas la dernière publiée');
  assert.throws(() => editionServie({ editions: [{ ...pub, go_le: null }] }), /go_le/);
  assert.throws(() => editionServie({ editions: [{ ...pub, items: [{ ...pub.items[0], change_le_provisoire: true }] }] }), /provisoire/);
  const refuse = (x, re) => assert.ok(defautsEdition({ ...e, items: [{ ...it, ...x }] }).some((d) => re.test(d)), String(re));
  refuse({ nature: 'typographie' }, /substantiel/); refuse({ change_le: '2026-11-01' }, /avant le fait/); refuse({ lien: { href: 'https://x.fr', libelle: 'x' } }, /lien interne/); refuse({ sources: [] }, /aucune source/);
  assert.ok(defautsEdition({ ...e, items: [it, it, it, it] }).some((d) => /1 à 3/.test(d)));
});
t('alertes : un fait postérieur à la synthèse est signalé, dates séparées, absence dite ; rien si la synthèse est à jour', () => {
  assert.equal(derniereDateEcrite('le 1er août 2026 puis le 11 octobre 2026, article du 3 mars'), '2026-10-11'); assert.equal(derniereDateEcrite('en avril 2026'), null);
  const c = { case_id: 'X-1', etablissement: 'École X', commune: 'Paris 1er', departement: 'Paris' };
  const e = { type: 'mesure_procédurale', libelle: 'remise en liberté', date: '2026-12-24', source: { media: 'M', url: 'https://m.fr/a', publie_le: '2026-12-25' } };
  const d = { situation: { decision: { meta: 'rapporté le 11 octobre 2026' } } };
  const a = alerteRelecture({ c, dossier: d, evenements: [e] });
  assert.deepEqual([a.synthese_le, a.relu_le, a.change_le, a.faits[0].fait_le, a.faits[0].source_le], ['2026-10-11', null, null, '2026-12-24', '2026-12-25']);
  assert.ok(a.pages.includes('/affaires/x-1/') && a.pages.includes('/territoires/paris/'));
  assert.equal(alerteRelecture({ c, dossier: { synthese: { decision: 'le 24 décembre 2026, remis en liberté' } }, evenements: [e] }), null);
  assert.equal(alerteRelecture({ c, dossier: { synthese: { decision: 'sans date' } }, evenements: [e] }).motif, 'SYNTHESE_SANS_DATE');
});
if (existsSync(new URL('../../web/dist/index.html', import.meta.url))) t('build présent : ancres rendues une fois dans les pages servies', () => {
  const une = (p, id) => assert.equal(src(`web/dist/${p}index.html`).split(` id="${id}"`).length, 2, `${p}#${id}`);
  for (const x of paris.suivi.items.filter((i) => !i.a_verifier)) une('territoires/paris/', x.id);
  une('ressources/parents/', 'cinq-questions'); une('ressources/parents/', 'rendez-vous'); une('articles/apres-plainte-violences-enfant/', 'message-apres-plainte');
});
console.log(`accès directs : ${n} tests OK`);
