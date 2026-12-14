// Carte de la demande (scripts/seo/lib/carte-demande.mjs) : segments, agrégats, et SURTOUT aucune requête en sortie
// (dépôt public : une requête peut contenir le nom d'une personne). Sans réseau ; requêtes inventées.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { categoriser, construireReferentiel, carteDemande, formaterCarte, normaliser } from '../seo/lib/carte-demande.mjs';

let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };
const cases = [
  { etablissement: 'École Boulard', commune: 'Paris 14e', departement: 'Paris' },
  { etablissement: 'Crèche Le Lagon des Ours', commune: 'Gap', departement: 'Hautes-Alpes' },
  { etablissement: 'Établissement non nommé, Les Mureaux', commune: 'Les Mureaux', departement: 'Yvelines' },
];
const ref = construireReferentiel(cases);
const seg = (q) => categoriser(q, ref).segment;

t('normalisation : accents, casse, apostrophes, ponctuation', () => {
  assert.equal(normaliser('Crèche « L’Élan » — PARIS'), 'creche l elan paris');
});
t('segments : marque, établissement, territoire, générique, autre', () => {
  assert.equal(seg('sous nos yeux site'), 'marque');
  assert.equal(seg('ecole boulard maltraitance'), 'etablissement');
  assert.equal(seg('crèche lagon des ours gap'), 'etablissement');
  assert.equal(seg('maltraitance crèche gap'), 'territoire');
  assert.equal(seg('violences periscolaire paris 11'), 'territoire');
  assert.equal(seg('ecole 75011 plainte'), 'territoire');
  assert.equal(seg('comment signaler une maltraitance en crèche'), 'generique');
  assert.equal(seg('animateur periscolaire condamné'), 'generique');
  assert.equal(seg('jean exemple'), 'autre');
});
t('un établissement « non nommé » n’est jamais un nom à reconnaître ; son lieu reste un lieu', () => {
  assert.equal(seg('etablissement mureaux'), 'territoire');
  assert.ok(!ref.etablissements.some((ds) => ds.includes('nomme')));
});
t('mots entiers seulement : « gap » ne reconnaît pas « gapette », « ecole » pas « ecolerie »', () => {
  assert.equal(seg('gapette'), 'autre');
  assert.equal(seg('ecolerie'), 'autre');
});
t('agrégats : requêtes distinctes, impressions, clics, position pondérée, pages', () => {
  const rows = [
    { keys: ['maltraitance creche', 'https://sousnosyeux.org/affaires/fr-2026-0001/'], clicks: 1, impressions: 10, position: 10 },
    { keys: ['maltraitance creche', 'https://sousnosyeux.org/'], clicks: 0, impressions: 30, position: 20 },
    { keys: ['signaler maltraitance', 'https://sousnosyeux.org/'], clicks: 0, impressions: 5, position: 30 },
  ];
  const c = carteDemande(rows, ref);
  const g = c.segments.find((s) => s.nom === 'generique');
  assert.equal(g.requetes, 2);
  assert.equal(g.impressions, 45);
  assert.equal(g.clics, 1);
  assert.equal(g.position.toFixed(2), ((10 * 10 + 30 * 20 + 5 * 30) / 45).toFixed(2));
  assert.deepEqual(g.pages[0], { page: '/', impressions: 35 });
  assert.deepEqual(c.themes.find(([th]) => th === 'maltraitance'), ['maltraitance', 2], 'un terme compte une fois par requête distincte');
});
t('CONFIDENTIALITÉ : aucune requête, ni aucun de ses mots hors vocabulaire, ne sort dans le résumé', () => {
  const secrets = ['zorglubine', 'dupontel', 'martinez-octave'];
  const rows = [
    { keys: ['zorglubine dupontel crèche', 'https://sousnosyeux.org/'], clicks: 0, impressions: 3, position: 9 },
    { keys: ['martinez-octave ecole boulard', 'https://sousnosyeux.org/affaires/x/'], clicks: 1, impressions: 4, position: 5 },
    { keys: ['dupontel', 'https://sousnosyeux.org/'], clicks: 0, impressions: 2, position: 40 },
    { keys: ['sous nos yeux zorglubine', 'https://sousnosyeux.org/'], clicks: 0, impressions: 1, position: 1 },
  ];
  const texte = formaterCarte(carteDemande(rows, ref)).join('\n').toLowerCase();
  for (const s of secrets) assert.ok(!texte.includes(s), `« ${s} » a fui dans le résumé`);
  for (const r of rows) assert.ok(!texte.includes(r.keys[0].toLowerCase()), 'une requête entière a fui');
});
t('la ligne « non classée » ne liste jamais de page', () => {
  const rows = [{ keys: ['dupontel', 'https://sousnosyeux.org/affaires/fr-2026-0009/'], clicks: 0, impressions: 2, position: 40 }];
  const ligne = formaterCarte(carteDemande(rows, ref)).find((l) => l.includes('non classée'));
  assert.ok(ligne && !ligne.includes('fr-2026-0009'));
});
t('référentiel réel : data/cases.json se charge, des établissements et des lieux sont reconnus', () => {
  const vrai = JSON.parse(readFileSync(new URL('../../data/cases.json', import.meta.url), 'utf8')).cases;
  const r = construireReferentiel(vrai);
  assert.ok(r.etablissements.length > 20);
  assert.ok(r.lieux.size > 20);
  assert.equal(categoriser('maltraitance crèche paris 11e', r).segment, 'territoire');
});
console.log(`carte de la demande : ${n} tests OK`);
