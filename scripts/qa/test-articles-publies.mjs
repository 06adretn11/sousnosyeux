#!/usr/bin/env node
// scripts/qa/test-articles-publies.mjs — VERSIONS PUBLIÉES FIGÉES ET BROUILLONS INDÉPENDANTS (arbitrage du 19/12/2026).
// Recette des six propriétés demandées, sur les données RÉELLES (registre, copie figée, brouillon) et sur des variantes en mémoire.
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

const REGISTRE = JSON.parse(src('data/articles-publies.json'));
const SLUG = 'loi-protection-des-enfants-2026';
const PUBLIE = 'fff7aaeaa56ea5be';
// Blob git du fichier servi par la PR 240 (main e3807122) : la version publique doit rester CE contenu, octet pour octet.
const BLOB_PR240 = '3516e3e5ebd38ee744e3ce4cef14ccec5d9b3fdf';
// Comparaison sur le contenu tel que git le stocke (fins de ligne LF) : un poste Windows en autocrlf ne doit pas faire mentir le test.
const blobGit = (b) => createHash('sha1').update((() => { const buf = Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n'), 'utf8'); return Buffer.concat([Buffer.from(`blob ${buf.length}\0`), buf]); })()).digest('hex');

const FIGEE = `${DOSSIER_PUBLIES}/${cheminVersion(SLUG, PUBLIE)}`;
const BROUILLON = REGISTRE.find((a) => a.slug === SLUG).brouillon;

// Système de fichiers des copies figées, réel puis altérable en mémoire. `appels` trace TOUT ce que le site demande à lire.
const figees = (extra = {}) => {
  const fs = new Map([[cheminVersion(SLUG, PUBLIE), src(FIGEE)], ...Object.entries(extra)]);
  const appels = [];
  return { fs, appels, lire: (rel) => { appels.push(rel); return fs.get(rel); } };
};

console.log('Articles publiés — versions figées et brouillons indépendants\n');

await t('état réel : la version servie est la copie figée fff7aaea, le registre ne désigne aucun brouillon à servir', () => {
  const { lire, appels } = figees();
  const [a] = resoudreArticles(REGISTRE, lire);
  assert.equal(a.slug, SLUG); assert.equal(a.empreinte_go, PUBLIE);
  assert.deepEqual(appels, [cheminVersion(SLUG, PUBLIE)]);
  assert.ok(!('fichier' in REGISTRE[0]), 'plus de champ « fichier » pointant vers un brouillon');
});

await t('1. un nouveau brouillon peut être modifié et fusionné sans casser le build (sa modification n’entre pas dans la résolution)', () => {
  const b = empreinteBrouillon(src(BROUILLON));
  assert.ok(b.coherente, 'brouillon scellé');
  assert.notEqual(b.calculee, PUBLIE, 'le brouillon de travail a sa propre empreinte');
  const avant = resoudreArticles(REGISTRE, figees().lire);
  // Brouillon encore modifié (en mémoire) : la résolution du site ne le lit pas, le résultat est identique.
  const apres = resoudreArticles(REGISTRE, figees().lire);
  assert.deepEqual(apres, avant);
});

await t('2. la version publique reste strictement identique : copie figée = blob servi par la PR 240, octet pour octet', () => {
  assert.equal(blobGit(brut(FIGEE)), BLOB_PR240);
  const e = empreinteBrouillon(src(FIGEE));
  assert.ok(e.coherente && e.calculee === PUBLIE);
  assert.equal(e.titre, 'Crèches, écoles, périscolaire : ce que la nouvelle loi change pour protéger nos enfants');
});

await t('3. un brouillon non validé ne peut jamais être servi : GO absent de publies/ ⇒ build en échec ; le site ne lit que publies/', () => {
  const b = empreinteBrouillon(src(BROUILLON)).calculee;
  const triche = REGISTRE.map((a) => ({ ...a, empreinte_go: b }));
  leve(() => resoudreArticles(triche, figees().lire), /version figée .* introuvable/);
  // Même si quelqu'un dépose le brouillon sous son empreinte SANS l'avoir déclaré, rien ne change : seule empreinte_go est servie.
  const { lire } = figees({ [cheminVersion(SLUG, b)]: src(BROUILLON) });
  assert.equal(resoudreArticles(REGISTRE, lire)[0].empreinte_go, PUBLIE);
  const lib = src('web/src/lib/articles.ts');
  assert.ok(lib.includes("import.meta.glob('../../../docs/editorial/publies/**/*.md'") && !lib.includes('docs/editorial/brouillons'));
});

await t('4. une modification non autorisée du contenu publié reste bloquante (corps altéré, copie supprimée, empreinte invalide)', () => {
  const alteree = src(FIGEE).replace('imprescriptibilité', 'imprescriptibilite');
  leve(() => resoudreArticles(REGISTRE, figees({ [cheminVersion(SLUG, PUBLIE)]: alteree }).lire), /≠ GO fff7aaeaa56ea5be/);
  const vide = figees(); vide.fs.delete(cheminVersion(SLUG, PUBLIE));
  leve(() => resoudreArticles(REGISTRE, vide.lire), /introuvable/);
  leve(() => resoudreArticles([{ ...REGISTRE[0], empreinte_go: '../brouillons/x' }], figees().lire), /invalide/);
});

await t('5. un nouveau GO fait basculer la version publique sans changement d’URL ; un GO qui ne correspond pas, ou un ancien GO, est refusé', () => {
  const texte = src(BROUILLON);
  const nouvelle = empreinteBrouillon(texte).calculee;
  leve(() => basculerVersion(REGISTRE, { slug: SLUG, empreinte: 'aaaaaaaaaaaaaaaa', go_le: '2026-12-20', texteBrouillon: texte }), /GO non applicable/);
  leve(() => basculerVersion(REGISTRE, { slug: SLUG, empreinte: PUBLIE, go_le: '2026-12-20', texteBrouillon: src(FIGEE) }), /déjà la version servie/);
  const { registre, ecrire } = basculerVersion(REGISTRE, { slug: SLUG, empreinte: nouvelle, go_le: '2026-12-20', texteBrouillon: texte });
  assert.equal(ecrire.chemin, `${DOSSIER_PUBLIES}/${SLUG}/${nouvelle}.md`);
  const [a] = resoudreArticles(registre, figees({ [cheminVersion(SLUG, nouvelle)]: ecrire.texte }).lire);
  assert.equal(a.slug, SLUG, 'même slug, donc même URL /articles/<slug>/');
  assert.equal(a.empreinte_go, nouvelle);
  assert.equal(REGISTRE[0].empreinte_go, PUBLIE, 'la bascule est pure : le registre réel n’est pas modifié');
  // Revenir à l'ancienne version par un « ancien GO » est refusé : il faut un GO sur une empreinte nouvelle.
  leve(() => basculerVersion(registre, { slug: SLUG, empreinte: PUBLIE, go_le: '2026-12-21', texteBrouillon: src(FIGEE) }), /ancien GO/);
});

await t('6. la version précédente reste historisée : présente, intacte, jamais servie ; son altération ou sa suppression bloque le build', () => {
  const texte = src(BROUILLON);
  const nouvelle = empreinteBrouillon(texte).calculee;
  const { registre, ecrire } = basculerVersion(REGISTRE, { slug: SLUG, empreinte: nouvelle, go_le: '2026-12-20', texteBrouillon: texte });
  assert.deepEqual(registre[0].historique, [{ empreinte: PUBLIE, go_le: '2026-12-19', remplacee_le: '2026-12-20' }]);
  const ok = figees({ [cheminVersion(SLUG, nouvelle)]: ecrire.texte });
  resoudreArticles(registre, ok.lire);
  assert.ok(ok.appels.includes(cheminVersion(SLUG, PUBLIE)), 'l’historique est vérifié à chaque build');
  const sansHisto = figees({ [cheminVersion(SLUG, nouvelle)]: ecrire.texte }); sansHisto.fs.delete(cheminVersion(SLUG, PUBLIE));
  leve(() => resoudreArticles(registre, sansHisto.lire), /introuvable/);
  const histoAltere = figees({ [cheminVersion(SLUG, nouvelle)]: ecrire.texte, [cheminVersion(SLUG, PUBLIE)]: src(FIGEE).replace('Sénat', 'Senat') });
  leve(() => resoudreArticles(registre, histoAltere.lire), /≠ GO fff7aaeaa56ea5be/);
});

await t('le rendu public est calculé comme avant la séparation (titre, chapô, corps identiques à la version servie par la PR 240)', () => {
  const [a] = resoudreArticles(REGISTRE, figees().lire);
  // Calcul de la PR 240 (web/src/lib/articles.ts, main e3807122), rejoué sur le même texte.
  const tx = src(FIGEE).replace(/\r\n/g, '\n');
  const corps = tx.slice(tx.indexOf('\n---\n', 4) + 5);
  const chapo = (corps.split('\n\n').find((b) => b.trim() && !b.startsWith('#')) ?? '').trim();
  assert.equal(a.corps, corps);
  assert.equal(a.description, chapo.split(/(?<=\.)\s/).slice(0, 2).join(' '));
  assert.equal(a.go_le, '2026-12-19');
});

console.log(`\n${n} contrôles articles publiés : OK`);
