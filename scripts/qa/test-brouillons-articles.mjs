#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-brouillons-articles.mjs — contrôles génériques des brouillons d'articles et porte de publication liée à l'empreinte.
// Rejoue le NO GO du 19/12/2026 : le fichier figé de main (6b5884a2) doit être refusé pour les mêmes raisons que l'éditeur.
// =====================================================================
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const { lireBrouillon, controlerBrouillon, autoriserPublication, sceller, lireMatrice } = await import('../lib/brouillon-article.mjs');
const { redigerBrouillon, empreinteBrouillon } = await import('../lib/opportunites.mjs');

let n = 0; const t = async (nom, f) => { await f(); n++; console.log(`  ✓ ${nom}`); };
const src = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const lireFichier = (p) => { try { return src(p); } catch { return null; } };
const codes = (a) => [...new Set(a.map((x) => x.code))].sort();

const INCIDENT = src('scripts/qa/fixtures/brouillon-loi-main-6b5884a2.md');
const ARTICLE_CHEMIN = 'docs/editorial/brouillons/lois-protection-des-enfants-2026-df557b17591135ef.md';
const ARTICLE = src(ARTICLE_CHEMIN);

console.log('A. Rejeu de l’incident du 19/12 (fichier de main 6b5884a2)');
await t('l’empreinte déclarée a5c7f0f7… ne couvre pas tout le texte : calculée ffbc70d2… ⇒ EMPREINTE_DIVERGENTE', () => {
  const b = lireBrouillon(INCIDENT);
  assert.equal(b.empreinteDeclaree, 'a5c7f0f7939b0862');
  assert.equal(b.empreinteCalculee, 'ffbc70d265e89820');
});
await t('ébauche + article dans un fichier : deux titres, section dupliquée, empreinte divergente, ébauche non relisible', () => {
  const c = codes(controlerBrouillon(INCIDENT, { lireFichier }));
  for (const k of ['EMPREINTE_DIVERGENTE', 'TITRE_MULTIPLE', 'SECTION_DUPLIQUEE', 'EBAUCHE']) assert.ok(c.includes(k), `${k} attendu, reçu ${c}`);
});
await t('aucune des deux empreintes de l’incident (474cb2… annoncée, a5c7f0f7… déclarée) n’autorise la publication de ce fichier', () => {
  for (const go of ['474cb2e203bd2b69', 'a5c7f0f7939b0862', 'ffbc70d265e89820']) assert.equal(autoriserPublication(INCIDENT, { go, lireFichier }).ok, false, go);
});

console.log('B. Porte de publication : le GO vaut pour UN texte');
await t('le brouillon courant est conforme, scellé sur tout le texte, et publiable avec SON empreinte seulement', () => {
  const b = lireBrouillon(ARTICLE);
  assert.deepEqual(controlerBrouillon(ARTICLE, { lireFichier }), []);
  assert.equal(b.empreinteDeclaree, b.empreinteCalculee);
  assert.equal(autoriserPublication(ARTICLE, { go: b.empreinteCalculee, lireFichier }).ok, true);
  assert.equal(autoriserPublication(ARTICLE, { go: 'a5c7f0f7939b0862', lireFichier }).ok, false);
  assert.equal(autoriserPublication(ARTICLE, { lireFichier }).ok, false, 'sans GO');
});
await t('un caractère modifié après le GO ⇒ refus, même si l’en-tête est rescellé', () => {
  const go = lireBrouillon(ARTICLE).empreinteCalculee;
  const modifie = ARTICLE.replace('au plus tard le 1er septembre 2028', 'au plus tard le 1er septembre 2029');
  assert.notEqual(modifie, ARTICLE);
  assert.equal(autoriserPublication(modifie, { go, lireFichier }).ok, false);
  assert.match(autoriserPublication(modifie, { go, lireFichier }).motif, /n’est pas celui validé/);
  const rescelle = sceller(modifie).texte;
  assert.equal(autoriserPublication(rescelle, { go, lireFichier }).ok, false, 'rescellé : nouvelle empreinte, nouveau GO requis');
  assert.equal(autoriserPublication(ARTICLE.replace(/\n/g, '\r\n'), { go, lireFichier }).ok, true, 'fin de ligne Windows : même texte, même empreinte');
});
await t('une ébauche automatique n’est jamais publiable, même avec sa propre empreinte', () => {
  const carte = { slug: 'x', hash: '0123456789abcdef', sujet: 'Sujet', angle: 'Angle.', officielles: [{ libelle: 'L', url: 'https://a.fr' }], acteurs: [], sources: [], limites: ['l'] };
  const e = redigerBrouillon(carte, { valide_le: '2026-12-19', proposition: 'p' });
  assert.match(e.texte, /^nature: ebauche$/m);
  assert.equal(lireBrouillon(e.texte).empreinteCalculee, e.empreinte, 'empreinte de l’ébauche = corps entier');
  assert.ok(codes(controlerBrouillon(e.texte)).includes('EBAUCHE'));
  assert.equal(autoriserPublication(e.texte, { go: e.empreinte }).ok, false);
});

console.log('C. Contrôles génériques d’un article');
const varier = (f) => sceller(f(ARTICLE)).texte;
const anomalies = (f) => codes(controlerBrouillon(varier(f), { lireFichier }));
await t('gabarit restant, marqueur, URL tronquée ⇒ GABARIT', () => {
  assert.ok(anomalies((x) => x.replace('## Sources', 'Pour chaque texte : objet, étape législative et dispositions.\n\n## Sources')).includes('GABARIT'));
  assert.ok(anomalies((x) => x.replace('## Sources', '[à compléter]\n\n## Sources')).includes('GABARIT'));
  assert.ok(anomalies((x) => x.replace('https://www.senat.fr/leg/ppl26-045.html', 'https://www.senat.fr/leg/ppl26...')).includes('GABARIT'));
});
await t('section dupliquée ou second titre ⇒ refus', () => {
  assert.ok(anomalies((x) => `${x}\n## Sources\n\n- https://a.fr\n`).includes('SECTION_DUPLIQUEE'));
  assert.ok(anomalies((x) => `${x}\n# Autre titre\n`).includes('TITRE_MULTIPLE'));
});
await t('promesse : bloc promis absent ou vidé, terme du titre non traité ⇒ PROMESSE', () => {
  assert.ok(anomalies((x) => x.replace('## Les mesures encore en discussion', '## Autre chose')).includes('PROMESSE'));
  // Le titre promet les crèches : le corps qui n'en parle plus (titre intact) ne tient pas la promesse.
  assert.ok(anomalies((x) => x.replace(/(^# .+\n)([\s\S]*)/m, (m, titre, corps) => titre + corps.replace(/crèche/gi, 'structure'))).includes('PROMESSE'), 'crèches promises par le titre');
});
await t('réactions : sans lien, sans date, ou recherche non datée ⇒ REACTIONS ; absence explicitement constatée acceptée', () => {
  assert.ok(anomalies((x) => x.replace('[Article de franceinfo](https://www.franceinfo.fr/societe/enfance-et-adolescence/un-jour-historique-salue-le-mouvement-be-brave-france-apres-le-vote-de-l-imprescriptibilite-des-crimes-sexuels-sur-mineurs_8322147.html)', '')).includes('REACTIONS'));
  assert.ok(anomalies((x) => x.replace('Interrogée sur franceinfo le 9 décembre 2026, sa', 'Interrogée sur franceinfo, sa')).includes('REACTIONS'));
  assert.ok(anomalies((x) => x.replace(/^recherche_reactions_le: .*\n/m, '')).includes('REACTIONS'));
});
await t('matrice : une disposition retenue absente de l’article, ou une ligne sans décision ⇒ MATRICE', () => {
  assert.ok(anomalies((x) => x.replace("l'identité et de la fonction", "l'identité")).includes('MATRICE'), 'information des parents (B4) retirée');
  const m = lireMatrice(src('docs/editorial/matrices/lois-protection-des-enfants-2026.md'));
  assert.equal(m.length, 38, `${m.length} lignes`);
  assert.equal(m.filter((l) => l.ancre).length, 28, 'dispositions retenues');
  for (const id of ['A2', 'A5', 'A7', 'A10', 'B1', 'B4', 'C1', 'C2', 'D1', 'D2', 'D4', 'D11']) assert.ok(m.find((l) => l.id === id)?.ancre, `${id} retenue`);
  assert.ok(m.filter((l) => !l.ancre).every((l) => l.motif), 'chaque exclusion motivée');
});
await t('réconciliation sur le texte adopté n° 53 (GO finalisation du 19/12)', () => {
  const mat = src('docs/editorial/matrices/lois-protection-des-enfants-2026.md');
  assert.match(mat, /^reference_juridique: texte adopté n° 53/m, 'la matrice déclare le texte adopté comme référence');
  assert.ok(!/\| CMP n° 234/.test(mat), 'colonne Source : T.A. n° 53, plus la CMP');
  const ligne = (id) => mat.split('\n').find((x) => x.startsWith(`| ${id} |`));
  assert.match(ligne('A9'), /L\. 551-2\*\* code de l'éducation \| Les organisateurs du périscolaire/, 'L. 551-2 = sanctions au préfet');
  assert.match(ligne('B4'), /L\. 551-3\*\* code de l'éducation \| \*\*Les parents sont informés/, 'L. 551-3 = information des parents');
  assert.match(ligne('A1'), /art\. 13, XII, A/, 'date butoir : article 13, XII');
  assert.match(ligne('C1'), /^\| C1 \| Art\. 42 :/, 'imprescriptibilité : article 42');
  assert.match(ligne('A10'), /\*\*demande\*\*/, 'L. 533-6 : une demande, pas un effacement automatique');
  const corps = lireBrouillon(ARTICLE).corps;
  assert.match(corps, /identité et de la fonction[^\n]*L\. 551-3 du code de l'éducation/, 'article : information des parents sous L. 551-3');
  assert.match(corps, /au préfet[^\n]*L\. 551-2 du code de l'éducation/, 'article : sanctions au préfet sous L. 551-2');
  assert.match(corps, /déjà prescrits[^\n]*le restent/, 'imprescriptibilité : limite des prescriptions acquises expliquée');
  assert.match(corps, /n'est pas automatique/, 'L. 533-6 expliqué comme une demande');
  assert.match(corps, /18 janvier 2027[^\n]*22/, 'séance PPL : 18 janvier, prolongation éventuelle au 22');
  for (const s of ['### Avis institutionnel', "### Réactions d'associations", '### Témoignages de collectifs']) assert.ok(corps.includes(s), s);
  assert.match(corps, /### Avis institutionnel\n\n- \*\*Commission nationale consultative des droits de l'homme/, 'CNCDH classée en avis institutionnel');
  assert.match(corps, /Interrogée sur franceinfo/, 'Be Brave : prise de parole directe sur franceinfo');
});
await t('principes éditoriaux : décompte d’enfants, média payant, lien vers un brouillon ⇒ refus', () => {
  assert.ok(anomalies((x) => x.replace('pour toute personne qui éduque', 'pour 12 enfants et toute personne qui éduque')).includes('DECOMPTE_ENFANTS'));
  assert.ok(anomalies((x) => x.replace('## Sources', 'Selon Mediapart.\n\n## Sources')).includes('MEDIA_EXCLU'));
  assert.ok(anomalies((x) => x.replace('(/ressources/parents/)', '(/brouillons/ressources/parents/)')).includes('LIEN_NON_PUBLIC'));
});

await t('images d’article : le nom porte l’empreinte du contenu, donc l’empreinte du texte fige aussi les dessins ; aucune image orpheline', () => {
  const cites = new Set();
  for (const f of ['brouillons', 'publies'].flatMap((d) => readdirSync(new URL(`../../docs/editorial/${d}/`, import.meta.url), { recursive: true }).map((x) => `${d}/${String(x).replaceAll('\\', '/')}`)).filter((x) => x.endsWith('.md'))) {
    for (const [, dossier, nom, h] of src(`docs/editorial/${f}`).matchAll(/src="\/visuels\/([a-z0-9-]+)\/([a-z0-9-]+-([0-9a-f]{8})\.(?:svg|webp))"/g)) {
      const octets = readFileSync(new URL(`../../web/public/visuels/${dossier}/${nom}`, import.meta.url));
      assert.equal(createHash('sha256').update(octets).digest('hex').slice(0, 8), h, nom);
      cites.add(`${dossier}/${nom}`);
    }
  }
  assert.ok(cites.size > 0);
  for (const d of new Set([...cites].map((x) => x.split('/')[0]))) for (const n of readdirSync(new URL(`../../web/public/visuels/${d}/`, import.meta.url))) assert.ok(cites.has(`${d}/${n}`), `orpheline : ${n}`);
});

await t('guide : réactions dispensées seulement avec un motif écrit ; un article ne peut pas s’en dispenser ; les autres contrôles restent', () => {
  const G = src('docs/editorial/brouillons/apres-plainte-violences-enfant.md');
  const v = (f) => codes(controlerBrouillon(sceller(f(G)).texte, { lireFichier }));
  assert.deepEqual(v((x) => x), []);
  assert.ok(v((x) => x.replace(/^reactions: .*$/m, 'reactions: sans objet')).includes('REACTIONS'));
  assert.ok(v((x) => x.replace('nature: guide', 'nature: article')).includes('REACTIONS'));
  assert.ok(v((x) => x.replace('C\'est l\'article 15-3', 'C\'est l\'article 15')).includes('MATRICE'));
});

console.log('D. Dépôt et chaîne');
await t('tout brouillon du dépôt : empreinte couvrant tout le texte, un titre, aucune section en double ; un article est entièrement conforme', () => {
  const dir = new URL('../../docs/editorial/brouillons/', import.meta.url);
  const fichiers = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')) : [];
  assert.ok(fichiers.length >= 1);
  for (const f of fichiers) {
    const tx = src(`docs/editorial/brouillons/${f}`); const a = controlerBrouillon(tx, { lireFichier });
    for (const k of ['EMPREINTE_ABSENTE', 'EMPREINTE_DIVERGENTE', 'TITRE_MULTIPLE', 'SECTION_DUPLIQUEE', 'ENTETE_ABSENT']) assert.ok(!a.some((x) => x.code === k), `${f} : ${k}`);
    if (['article', 'guide'].includes(lireBrouillon(tx).entete.nature)) assert.deepEqual(a, [], f);
  }
});
await t('une seule empreinte : empreinteBrouillon (PR 234, annonce) et lireBrouillon (porte de publication) donnent le même résultat', () => {
  for (const tx of [ARTICLE, INCIDENT, ARTICLE.replace(/\n/g, '\r\n')]) {
    const a = empreinteBrouillon(tx); const b = lireBrouillon(tx);
    assert.equal(a.calculee, b.empreinteCalculee);
    assert.equal(a.declaree, b.empreinteDeclaree);
  }
});
await t('l’annonce Telegram cite l’empreinte CALCULÉE sur le fichier lu et refuse « prêt » à un brouillon non conforme', () => {
  const s = src('scripts/appliquer-editorial.mjs');
  assert.ok(s.includes('empreinteBrouillon(texte)') && s.includes('controlerBrouillon(texte'), 'empreinte et contrôles sur le fichier lu');
  assert.ok(/if \(anomalies\.length\) \{[\s\S]*?Brouillon non relisible en l’état[\s\S]*?continue;[\s\S]*?Brouillon d’article prêt/.test(s), 'non conforme ⇒ alerte, jamais « prêt »');
  assert.ok(!/Empreinte du brouillon : \$\{esc\(b\.empreinte\)\}/.test(s));
  assert.ok(/if \(existsSync\(url\)\)/.test(s), 'un brouillon présent n’est jamais réécrit par l’ébauche');
});
await t('aucune voie de publication des brouillons : ni route, ni sitemap, ni relais ne lit docs/editorial/brouillons ; le site ne lit que les versions figées', () => {
  const lister = (d) => (existsSync(new URL(`../../${d}`, import.meta.url)) ? readdirSync(new URL(`../../${d}`, import.meta.url), { recursive: true }).map((f) => `${d}/${String(f).replace(/\\/g, '/')}`) : []);
  const fichiers = [...lister('web/src'), 'web/astro.config.mjs', 'scripts/relais-social.mjs', 'scripts/telegram-v0.mjs'].filter((f) => /\.(astro|mjs|ts|js)$/.test(f));
  for (const f of fichiers) {
    let s; try { s = src(f); } catch { continue; }
    // Seule exception admise : web/src/lib/articles.ts lit docs/editorial/publies/ (copies figées sous GO), jamais rien d'autre de docs/editorial.
    const reste = f === 'web/src/lib/articles.ts' ? s.replaceAll('docs/editorial/publies/', '') : s;
    assert.ok(!reste.includes('docs/editorial'), f);
  }
  for (const f of ['scripts/relais-social.mjs', 'scripts/telegram-v0.mjs']) { let s; try { s = src(f); } catch { continue; } assert.ok(!s.includes('editorial/publies'), f); }
});

console.log(`\n${n} contrôles brouillons d’articles : OK`);
