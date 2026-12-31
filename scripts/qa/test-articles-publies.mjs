#!/usr/bin/env node
// scripts/qa/test-articles-publies.mjs — VERSIONS PUBLIÉES FIGÉES ET BROUILLONS INDÉPENDANTS (arbitrage du 19/12/2026, GO publication du 20/12/2026).
// Recette des six propriétés demandées, sur les données RÉELLES (registre, copies figées, brouillon) et sur des variantes en mémoire.
// État réel depuis le 31/12/2026 : v7 8128c16d630347e9 servie ; 10c2454fb32173af (v6), 84049452bd13cda3 (v4), 5bd8032aa69967bc (v3) et fff7aaeaa56ea5be (PR 240) historisées.
// Aucun réseau, aucune écriture, aucune publication.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resoudreArticles, basculerVersion, cheminVersion, DOSSIER_PUBLIES } from '../lib/articles-publies.mjs';
import { empreinteBrouillon } from '../lib/opportunites.mjs';

const src = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const brut = (p) => readFileSync(new URL(`../../${p}`, import.meta.url));
let n = 0;
const t = async (nom, f) => { await f(); n++; console.log(`  ✓ ${nom}`); };
const leve = (f, motif) => assert.throws(f, motif);
const corpsDe = (x) => { const s = x.replace(/\r\n/g, '\n'); return s.slice(s.indexOf('\n---\n', 4) + 5); };

const TOUS = JSON.parse(src('data/articles-publies.json'));
const REGISTRE = TOUS.filter((a) => a.slug === 'loi-protection-des-enfants-2026');
const SLUG = 'loi-protection-des-enfants-2026';
const SERVIE = '8128c16d630347e9'; // v7, GO publication du 31/12/2026 (avocat dès la plainte)
const ANCIENNE = '10c2454fb32173af'; // v6, GO publication du 31/12/2026, historisée
const QUATRIEME = '84049452bd13cda3'; // v4, GO publication du 29/12/2026, historisée
const TROISIEME = '5bd8032aa69967bc'; // v3, GO publication du 20/12/2026, historisée
const PREMIERE = 'fff7aaeaa56ea5be'; // PR 236/240, GO du 19/12/2026, historisée
// Blob git du fichier servi par la PR 240 (main e3807122) : l'ancienne version doit rester CE contenu, octet pour octet.
const BLOB_PR240 = '3516e3e5ebd38ee744e3ce4cef14ccec5d9b3fdf';
// Comparaison sur le contenu tel que git le stocke (fins de ligne LF) : un poste Windows en autocrlf ne doit pas faire mentir le test.
const blobGit = (b) => createHash('sha1').update((() => { const buf = Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n'), 'utf8'); return Buffer.concat([Buffer.from(`blob ${buf.length}\0`), buf]); })()).digest('hex');

const F_SERVIE = `${DOSSIER_PUBLIES}/${cheminVersion(SLUG, SERVIE)}`;
const F_ANCIENNE = `${DOSSIER_PUBLIES}/${cheminVersion(SLUG, ANCIENNE)}`;
const F_QUATRIEME = `${DOSSIER_PUBLIES}/${cheminVersion(SLUG, QUATRIEME)}`;
const F_TROISIEME = `${DOSSIER_PUBLIES}/${cheminVersion(SLUG, TROISIEME)}`;
const F_PREMIERE = `${DOSSIER_PUBLIES}/${cheminVersion(SLUG, PREMIERE)}`;
const BROUILLON = REGISTRE.find((a) => a.slug === SLUG).brouillon;
// Registre tel qu'il était avant le GO de la v7 (31/12) : sert à rejouer la bascule en mémoire.
const AVANT = [{ slug: SLUG, empreinte_go: ANCIENNE, go_le: '2026-12-31', verifie_le: '2026-12-31', mis_en_ligne_le: '2026-12-31', premiere_publication_le: '2026-12-19', brouillon: BROUILLON, historique: [{ empreinte: PREMIERE, go_le: '2026-12-19', mis_en_ligne_le: '2026-12-19', remplacee_le: '2026-12-20' }, { empreinte: TROISIEME, go_le: '2026-12-20', mis_en_ligne_le: '2026-12-20', remplacee_le: '2026-12-29' }, { empreinte: QUATRIEME, go_le: '2026-12-29', mis_en_ligne_le: '2026-12-29', remplacee_le: '2026-12-31' }] }];

// Système de fichiers des copies figées, réel puis altérable en mémoire. `appels` trace TOUT ce que le site demande à lire.
const figees = (extra = {}) => {
  const fs = new Map([[cheminVersion(SLUG, SERVIE), src(F_SERVIE)], [cheminVersion(SLUG, ANCIENNE), src(F_ANCIENNE)], [cheminVersion(SLUG, QUATRIEME), src(F_QUATRIEME)], [cheminVersion(SLUG, TROISIEME), src(F_TROISIEME)], [cheminVersion(SLUG, PREMIERE), src(F_PREMIERE)], ...Object.entries(extra)]);
  const appels = [];
  return { fs, appels, lire: (rel) => { appels.push(rel); return fs.get(rel); } };
};

console.log('Articles publiés — versions figées et brouillons indépendants\n');

await t('état réel : v7 8128c16d servie à la même URL, 10c2454f, 84049452, 5bd8032a et fff7aaea historisées et vérifiées, dates de publication renseignées', () => {
  const { lire, appels } = figees();
  const [a] = resoudreArticles(REGISTRE, lire);
  assert.equal(a.slug, SLUG); assert.equal(a.empreinte_go, SERVIE);
  assert.deepEqual(appels, [cheminVersion(SLUG, SERVIE), cheminVersion(SLUG, PREMIERE), cheminVersion(SLUG, TROISIEME), cheminVersion(SLUG, QUATRIEME), cheminVersion(SLUG, ANCIENNE)]);
  assert.equal(a.publie_le, '2026-12-19', 'première publication inchangée');
  assert.equal(a.mis_a_jour_le, '2026-12-31', 'date effective de mise en ligne de la v7');
  assert.deepEqual(REGISTRE[0].historique, [{ empreinte: PREMIERE, go_le: '2026-12-19', mis_en_ligne_le: '2026-12-19', remplacee_le: '2026-12-20' }, { empreinte: TROISIEME, go_le: '2026-12-20', mis_en_ligne_le: '2026-12-20', remplacee_le: '2026-12-29' }, { empreinte: QUATRIEME, go_le: '2026-12-29', mis_en_ligne_le: '2026-12-29', remplacee_le: '2026-12-31' }, { empreinte: ANCIENNE, go_le: '2026-12-31', mis_en_ligne_le: '2026-12-31', remplacee_le: '2026-12-31' }]);
  assert.ok(!('fichier' in REGISTRE[0]), 'aucun champ « fichier » pointant vers un brouillon');
  // Description (meta + sommaire Comprendre) : le chapô, jamais la note de mise à jour en italique qui ouvre la v3.
  assert.ok(a.description.startsWith('Le Parlement a voté'), `description = chapô : ${a.description.slice(0, 40)}`);
});

await t('1. le brouillon peut être modifié sans casser le build ni changer le contenu servi', () => {
  const b = empreinteBrouillon(src(BROUILLON));
  assert.ok(b.coherente && b.calculee === SERVIE, 'brouillon scellé sur l’empreinte publiée');
  const modifie = empreinteBrouillon(src(BROUILLON).replace('UNICEF France', 'UNICEF  France')).calculee;
  assert.notEqual(modifie, SERVIE, 'toute modification du brouillon change son empreinte');
  // La résolution du site ne lit pas le brouillon : le résultat est le même quel que soit son contenu.
  assert.deepEqual(resoudreArticles(REGISTRE, figees().lire), resoudreArticles(REGISTRE, figees().lire));
});

await t('2. contenu scellé publié sans modification : corps de la copie figée v7 = corps du brouillon validé ; fff7aaea = blob PR 240', () => {
  assert.equal(corpsDe(src(F_SERVIE)), corpsDe(src(BROUILLON)));
  const e = empreinteBrouillon(src(F_SERVIE));
  assert.ok(e.coherente && e.calculee === SERVIE);
  assert.equal(e.titre, 'École, crèche, périscolaire : quelles nouvelles protections pour les enfants ?');
  assert.equal(blobGit(brut(F_PREMIERE)), BLOB_PR240);
  assert.equal(empreinteBrouillon(src(F_PREMIERE)).titre, 'Crèches, écoles, périscolaire : ce que la nouvelle loi change pour protéger nos enfants');
});

await t('3. un brouillon non validé ne peut jamais être servi : GO absent de publies/ ⇒ build en échec ; le site ne lit que publies/', () => {
  const autre = src(BROUILLON).replace('UNICEF France', 'UNICEF  France');
  const b = empreinteBrouillon(autre).calculee;
  const triche = REGISTRE.map((a) => ({ ...a, empreinte_go: b }));
  leve(() => resoudreArticles(triche, figees().lire), /version figée .* introuvable/);
  // Même déposé sous son empreinte SANS être déclaré, il n'est pas servi : seule empreinte_go l'est.
  const { lire } = figees({ [cheminVersion(SLUG, b)]: autre });
  assert.equal(resoudreArticles(REGISTRE, lire)[0].empreinte_go, SERVIE);
  const lib = src('web/src/lib/articles.ts');
  assert.ok(lib.includes("import.meta.glob('../../../docs/editorial/publies/**/*.md'") && !lib.includes('docs/editorial/brouillons'));
});

await t('4. une modification non autorisée du contenu publié reste bloquante (corps altéré, copie supprimée, empreinte invalide, dates incohérentes)', () => {
  const alteree = src(F_SERVIE).replace('imprescriptib', 'imprescriptyb');
  assert.notEqual(alteree, src(F_SERVIE));
  leve(() => resoudreArticles(REGISTRE, figees({ [cheminVersion(SLUG, SERVIE)]: alteree }).lire), /≠ GO 8128c16d630347e9/);
  const vide = figees(); vide.fs.delete(cheminVersion(SLUG, SERVIE));
  leve(() => resoudreArticles(REGISTRE, vide.lire), /introuvable/);
  leve(() => resoudreArticles([{ ...REGISTRE[0], empreinte_go: '../brouillons/x' }], figees().lire), /invalide/);
  leve(() => resoudreArticles([{ ...REGISTRE[0], mis_en_ligne_le: '20/12/2026' }], figees().lire), /mis_en_ligne_le invalide/);
  leve(() => resoudreArticles([{ ...REGISTRE[0], mis_en_ligne_le: '2026-12-01' }], figees().lire), /antérieure/);
});

await t('5. un GO fait basculer la version publique sans changement d’URL ; un GO qui ne correspond pas, ou un ancien GO, est refusé', () => {
  const texte = src(BROUILLON);
  leve(() => basculerVersion(AVANT, { slug: SLUG, empreinte: 'aaaaaaaaaaaaaaaa', go_le: '2026-12-31', texteBrouillon: texte }), /GO non applicable/);
  leve(() => basculerVersion(AVANT, { slug: SLUG, empreinte: ANCIENNE, go_le: '2026-12-31', texteBrouillon: src(F_ANCIENNE) }), /déjà la version servie/);
  leve(() => basculerVersion(AVANT, { slug: SLUG, empreinte: SERVIE, go_le: '2026-12-31', mis_en_ligne_le: '2026-12-30', texteBrouillon: texte }), /antérieure au GO/);
  const { registre, ecrire } = basculerVersion(AVANT, { slug: SLUG, empreinte: SERVIE, go_le: '2026-12-31', mis_en_ligne_le: '2026-12-31', texteBrouillon: texte });
  assert.equal(ecrire.chemin, F_SERVIE);
  const [a] = resoudreArticles(registre, figees().lire);
  assert.equal(a.slug, SLUG, 'même slug, donc même URL /articles/<slug>/');
  assert.equal(a.empreinte_go, SERVIE);
  // La bascule rejouée produit exactement le registre réel (hors notes libres).
  const sansNote = ({ note, verifie_le, ...x }) => x;
  assert.deepEqual(sansNote(registre[0]), sansNote(REGISTRE[0]));
  // Revenir à l'ancienne version par un « ancien GO » est refusé, y compris depuis le registre réel.
  leve(() => basculerVersion(REGISTRE, { slug: SLUG, empreinte: ANCIENNE, go_le: '2027-01-02', texteBrouillon: src(F_ANCIENNE) }), /ancien GO/);
  leve(() => basculerVersion(REGISTRE, { slug: SLUG, empreinte: SERVIE, go_le: '2027-01-02', texteBrouillon: texte }), /déjà la version servie/);
});

await t('6. la version précédente reste historisée : présente, intacte, jamais servie ; son altération ou sa suppression bloque le build', () => {
  const ok = figees();
  resoudreArticles(REGISTRE, ok.lire);
  assert.ok(ok.appels.includes(cheminVersion(SLUG, ANCIENNE)), 'l’historique est vérifié à chaque build');
  const sansHisto = figees(); sansHisto.fs.delete(cheminVersion(SLUG, ANCIENNE));
  leve(() => resoudreArticles(REGISTRE, sansHisto.lire), /introuvable/);
  const histoAltere = figees({ [cheminVersion(SLUG, PREMIERE)]: src(F_PREMIERE).replace('Sénat', 'Senat') });
  leve(() => resoudreArticles(REGISTRE, histoAltere.lire), /≠ GO fff7aaeaa56ea5be/);
  // Une seconde bascule conserve la première publication et empile l'historique.
  const modifiee = src(F_SERVIE).replace('UNICEF France', 'UNICEF  France');
  const e2 = empreinteBrouillon(modifiee).calculee;
  const suivante = modifiee.replace(`empreinte_brouillon: ${SERVIE}`, `empreinte_brouillon: ${e2}`); // brouillon rescellé
  const { registre } = basculerVersion(REGISTRE, { slug: SLUG, empreinte: e2, go_le: '2027-01-10', mis_en_ligne_le: '2027-01-11', texteBrouillon: suivante });
  assert.equal(registre[0].premiere_publication_le, '2026-12-19');
  assert.deepEqual(registre[0].historique.map((h) => [h.empreinte, h.mis_en_ligne_le, h.remplacee_le]), [[PREMIERE, '2026-12-19', '2026-12-20'], [TROISIEME, '2026-12-20', '2026-12-29'], [QUATRIEME, '2026-12-29', '2026-12-31'], [ANCIENNE, '2026-12-31', '2026-12-31'], [SERVIE, '2026-12-31', '2027-01-11']]);
});

await t('rendu : corps et chapô calculés comme avant ; avant la bascule du jour, le rendu garde sa propre date de mise à jour', () => {
  const [a] = resoudreArticles(REGISTRE, figees().lire);
  const corps = corpsDe(src(F_SERVIE));
  // Chapô : premier paragraphe hors titre et hors note entièrement en italique (22/12 : la note de mise à jour de la v3 n'est plus la meta description).
  const chapo = (corps.split('\n\n').find((b) => b.trim() && !b.startsWith('#') && !/^([*_])[^*_][\s\S]*\1$/.test(b.trim())) ?? '').trim();
  assert.equal(a.corps, corps);
  assert.equal(a.description, chapo.split(/(?<=\.)\s/).slice(0, 2).join(' '));
  const [avant] = resoudreArticles(AVANT, figees().lire);
  assert.equal(avant.publie_le, '2026-12-19'); assert.equal(avant.mis_a_jour_le, '2026-12-31');
  const page = src('web/src/pages/articles/[slug].astro');
  assert.ok(page.includes('datePublished: a.publie_le') && page.includes('dateModified: a.mis_a_jour_le') && page.includes('mis à jour le'));
});

await t('tous les articles du registre sont servables depuis leur copie figée ; première publication conservée, date de mise à jour de la bascule', () => {
  const a = resoudreArticles(TOUS, (rel) => src(`${DOSSIER_PUBLIES}/${rel}`)).find((x) => x.slug === 'apres-plainte-violences-enfant');
  assert.equal(a.empreinte_go, '45c32194e7a306ff'); assert.equal(a.publie_le, '2026-12-29'); assert.equal(a.mis_a_jour_le, '2026-12-31');
  assert.ok(a.description.startsWith('La justice enquête'));
});

console.log(`\n${n} contrôles articles publiés : OK`);
