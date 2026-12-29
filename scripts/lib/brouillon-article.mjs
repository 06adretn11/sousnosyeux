// =====================================================================
// scripts/lib/brouillon-article.mjs — CONTRÔLES GÉNÉRIQUES des brouillons d'articles (docs/editorial/brouillons/). Fonctions PURES.
//
// Né du NO GO éditorial du 19/12/2026 (brouillon « lois-protection-des-enfants-2026 ») :
//   · l'empreinte déclarée (a5c7f0f7…) ne couvrait que la seconde moitié du fichier : l'ébauche automatique restée au-dessus
//     n'était couverte par aucune empreinte, et l'annonce Telegram affichait celle de l'ébauche régénérée (474cb2…), pas celle du fichier ;
//   · deux titres, sections dupliquées, phrase-gabarit restée dans le texte (« Pour chaque texte : … ») ;
//   · « aucune réaction » alors que des réactions officielles existaient ; promesse du titre non tenue.
//
// Règles :
//   1. L'empreinte se calcule sur TOUT le texte sous l'en-tête (fin de ligne normalisée en LF). Déclarée ≠ calculée ⇒ anomalie.
//   2. Un GO ne vaut que pour l'empreinte CALCULÉE sur le fichier relu (autoriserPublication) — jamais pour celle déclarée ni annoncée.
//   3. Un article (nature: article) : un seul titre, aucune section en double, aucun gabarit, blocs promis tous présents et remplis,
//      réactions datées et sourcées (ou absence explicitement constatée), recherche datée, matrice juridique couverte.
//   4. Une ébauche (nature: ebauche, sortie automatique de redigerBrouillon) n'est JAMAIS publiable : elle doit être rédigée.
// =====================================================================
import { createHash } from 'node:crypto';

export const h16 = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const lf = (s) => String(s ?? '').replace(/\r\n/g, '\n');
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

/** En-tête YAML simple (clé: valeur sur une ligne) + corps. L'empreinte couvre le corps ENTIER. */
export function lireBrouillon(texte) {
  const t = lf(texte);
  const m = /^---\n([\s\S]*?)\n---\n/.exec(t);
  if (!m) return { entete: {}, corps: t, empreinteDeclaree: null, empreinteCalculee: h16(t), sansEntete: true };
  const entete = {};
  for (const l of m[1].split('\n')) { const i = l.indexOf(':'); if (i > 0) entete[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  const corps = t.slice(m[0].length);
  const d = /^[0-9a-f]{16}$/.exec(entete.empreinte_brouillon ?? '');
  return { entete, corps, empreinteDeclaree: d ? d[0] : null, empreinteCalculee: h16(corps), sansEntete: false };
}

/** Inscrit dans l'en-tête l'empreinte calculée sur le corps (après rédaction humaine). */
export function sceller(texte) {
  const b = lireBrouillon(texte);
  if (b.sansEntete) throw new Error('brouillon sans en-tête');
  const t = lf(texte).replace(/^empreinte_brouillon: .*$/m, `empreinte_brouillon: ${b.empreinteCalculee}`);
  return { texte: t, empreinte: b.empreinteCalculee };
}

/** Phrases-gabarits et marqueurs de travail : jamais dans un article relisible. */
export const GABARITS = [
  /\{[A-Z_]{3,}\}/, /\[(?:date|à compléter|a completer|TODO)[^\]]*\]/i, /\bTODO\b/, /\bXXX\b/, /lorem ipsum/i,
  /Pour chaque texte : objet, étape législative/i, // ébauche automatique (redigerBrouillon)
  /Aucune réaction d’acteur prouvée à ce jour \(identité vérifiée et original lu\)/, // ligne d'ébauche
  /https?:\/\/\S*(?:\.\.\.|…)(?=[\s)\]]|$)/m, // URL tronquée (signal d'hallucination)
];

const sections = (corps, niveau) => {
  const re = new RegExp(`^${'#'.repeat(niveau)} (.+)$`, 'gm');
  const titres = [...corps.matchAll(re)].map((x) => ({ titre: x[1].trim(), index: x.index }));
  return titres.map((s, i) => {
    const debut = s.index + s.titre.length + niveau + 1;
    // Une section s'arrête au titre suivant de même niveau ou de niveau supérieur.
    const suite = corps.slice(debut);
    const fin = new RegExp(`^#{1,${niveau}} `, 'm').exec(suite);
    return { titre: s.titre, texte: fin ? suite.slice(0, fin.index) : suite };
  });
};
const MOTS_VIDES = new Set(['protection', 'comment', 'pourquoi', 'quelles', 'quelle', 'toutes', 'autres']);
const DATE_FR = /\b\d{1,2}(?:er)? (?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre) 20\d\d\b/;

/** Lignes d'une matrice juridique Markdown : { id, ancre|null, motif|null }. */
export function lireMatrice(md) {
  const lignes = [];
  for (const l of lf(md).split('\n')) {
    const c = l.split('|').map((x) => x.trim());
    if (c.length < 4 || !/^[A-Z]\d+$/.test(c[1] ?? '')) continue;
    const dernier = c[c.length - 2];
    const oui = /^oui\b.*?ancre : `([^`]+)`/.exec(dernier);
    const non = /^non\s+—\s+(.{5,})/.exec(dernier);
    lignes.push({ id: c[1], ancre: oui ? oui[1] : null, motif: non ? non[1] : null, brut: dernier });
  }
  return lignes;
}

/**
 * @param {string} texte  le fichier brouillon complet
 * @param {{lireFichier?: (chemin:string) => string|null}} o  lecture des fichiers liés (matrice) ; null si absent
 * @returns {{code:string, detail:string}[]}  [] si conforme
 */
export function controlerBrouillon(texte, { lireFichier = () => null } = {}) {
  const a = []; const ko = (code, detail) => a.push({ code, detail });
  const b = lireBrouillon(texte);
  if (b.sansEntete) { ko('ENTETE_ABSENT', 'en-tête YAML absent'); return a; }
  if (!/NON PUBLIÉ/.test(b.entete.statut ?? '')) ko('STATUT', `statut inattendu : ${b.entete.statut ?? '—'}`);
  if (!b.empreinteDeclaree) ko('EMPREINTE_ABSENTE', 'empreinte_brouillon absente ou mal formée');
  else if (b.empreinteDeclaree !== b.empreinteCalculee) ko('EMPREINTE_DIVERGENTE', `déclarée ${b.empreinteDeclaree} ≠ calculée sur tout le texte ${b.empreinteCalculee}`);

  const h1 = sections(b.corps, 1);
  if (h1.length !== 1) ko('TITRE_MULTIPLE', `${h1.length} titres de niveau 1 (un document = un titre ; une ébauche résiduelle en ajoute un)`);
  const vus = new Map();
  for (const s of sections(b.corps, 2)) { const k = norm(s.titre); vus.set(k, (vus.get(k) ?? 0) + 1); }
  for (const [k, n] of vus) if (n > 1) ko('SECTION_DUPLIQUEE', `« ${k} » ×${n}`);

  const nature = b.entete.nature ?? 'ebauche';
  if (nature === 'ebauche') { ko('EBAUCHE', 'ébauche automatique : à rédiger avant toute relecture ou tout GO'); return a; }
  // guide = page pédagogique pérenne : mêmes contrôles qu'un article, sauf la section des réactions, dispensée par un motif écrit.
  if (nature !== 'article' && nature !== 'guide') { ko('NATURE', `nature inconnue : ${nature}`); return a; }

  for (const g of GABARITS) { const m = g.exec(b.corps); if (m) ko('GABARIT', `marqueur ou gabarit restant : « ${m[0].slice(0, 60)} »`); }
  if (/\d+\s+(enfants|élèves|victimes|fillettes|garçons)\b/i.test(b.corps)) ko('DECOMPTE_ENFANTS', 'nombre exact d’enfants (principe éditorial)');
  if (/Mediapart|Libération/.test(b.corps)) ko('MEDIA_EXCLU', 'média payant cité');
  for (const m of b.corps.matchAll(/\]\((\/[^)]*)\)/g)) if (/^\/brouillons\//.test(m[1])) ko('LIEN_NON_PUBLIC', m[1]);

  // Promesse : chaque bloc promis est une section de niveau 2, non vide ; chaque terme du titre est traité dans le texte.
  const h2 = sections(b.corps, 2);
  const promis = String(b.entete.blocs_promis ?? '').split('|').map((x) => x.trim()).filter(Boolean);
  if (!promis.length) ko('PROMESSE', 'blocs_promis absent de l’en-tête');
  for (const p of promis) {
    const s = h2.find((x) => norm(x.titre) === norm(p));
    if (!s) ko('PROMESSE', `bloc promis absent : « ${p} »`);
    else if (s.texte.split(/\s+/).filter(Boolean).length < 40) ko('PROMESSE', `bloc promis presque vide : « ${p} »`);
  }
  if (h1[0]) {
    const sansTitre = norm(b.corps.replace(/^# .+$/m, ''));
    // Singulier et pluriel comptent ensemble (« écoles » ⇐ « école »).
    for (const mot of norm(h1[0].titre).split(/[^a-z]+/).filter((x) => x.length >= 6 && !MOTS_VIDES.has(x)).map((x) => x.replace(/s$/, ''))) {
      const n = sansTitre.split(mot).length - 1;
      if (n < 2) ko('PROMESSE', `terme du titre peu ou pas traité : « ${mot} » (${n} occurrence)`);
    }
  }

  const sansReactions = nature === 'guide' && /^sans objet — .{10,}/.test(b.entete.reactions ?? '');
  // Réactions : recherche datée ; chaque réaction attribuée, datée et liée à son original ; une absence est dite explicitement.
  if (!sansReactions && !/^\d{4}-\d{2}-\d{2}$/.test(b.entete.recherche_reactions_le ?? '')) ko('REACTIONS', 'recherche_reactions_le absente : la recherche des réactions doit être datée');
  const sr = h2.find((x) => /reaction/.test(norm(x.titre)));
  if (sansReactions) { /* dispense motivée */ }
  else if (!sr) ko('REACTIONS', 'section des réactions absente');
  else {
    const puces = sr.texte.split('\n').filter((l) => /^- /.test(l));
    if (!puces.length) ko('REACTIONS', 'section des réactions vide');
    for (const p of puces) {
      if (/n'a pas trouv|n’a pas trouv|aucune prise de position/i.test(p)) continue; // absence constatée, à la date de recherche
      if (!/\]\(https:\/\/[^)]+\)|https:\/\/\S+/.test(p)) ko('REACTIONS', `réaction sans lien vers l’original : « ${p.slice(0, 50)} »`);
      if (!DATE_FR.test(p)) ko('REACTIONS', `réaction non datée : « ${p.slice(0, 50)} »`);
    }
  }

  // Matrice juridique : présente ; chaque disposition retenue est citée (ancre) ; chaque disposition écartée a son motif.
  if (!b.entete.matrice) ko('MATRICE', 'matrice juridique non déclarée (en-tête « matrice »)');
  else {
    const md = lireFichier(b.entete.matrice);
    if (md == null) ko('MATRICE', `matrice introuvable : ${b.entete.matrice}`);
    else {
      const lignes = lireMatrice(md);
      if (!lignes.length) ko('MATRICE', 'matrice sans ligne lisible');
      for (const l of lignes) {
        if (l.ancre) { if (!b.corps.includes(l.ancre)) ko('MATRICE', `${l.id} retenue mais absente de l’article (ancre « ${l.ancre} »)`); }
        else if (!l.motif) ko('MATRICE', `${l.id} sans décision (oui + ancre, ou non — motif) : « ${l.brut} »`);
      }
    }
  }
  return a;
}

/**
 * Porte de publication : la SEULE autorisée pour un article. Le GO humain porte une empreinte ; la publication n'est permise que si
 * le fichier relu au moment de publier a EXACTEMENT cette empreinte (calculée, pas déclarée) et ne présente aucune anomalie.
 * Toute modification du texte après le GO change l'empreinte calculée ⇒ refus.
 */
export function autoriserPublication(texte, { go, lireFichier } = {}) {
  const b = lireBrouillon(texte);
  if (!/^[0-9a-f]{16}$/.test(go ?? '')) return { ok: false, motif: 'GO absent ou sans empreinte' };
  if (b.empreinteCalculee !== go) return { ok: false, motif: `le texte relu (${b.empreinteCalculee}) n’est pas celui validé (${go})` };
  const an = controlerBrouillon(texte, { lireFichier });
  if (an.length) return { ok: false, motif: `brouillon non conforme : ${an.map((x) => x.code).join(', ')}` };
  return { ok: true, empreinte: go };
}
