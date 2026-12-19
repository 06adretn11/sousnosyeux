// =====================================================================
// scripts/lib/pages-editoriales.mjs — PAGES ÉDITORIALES PÉRENNES (lot Growth du 14/12/2026) : contenus qui ne sont ni une fiche d'affaire ni un
// regroupement d'affaires (doctrine « dossier éditorial », qualification-hubs.mjs). Module PUR (aucun accès disque) : lu par le front et par les tests.
//
// Écart minimal assumé au référentiel (aucun type existant ne convient) :
//   - la rédaction vit dans data/pages-editoriales/<slug>.json, versionnée ; elle ne crée aucun événement, ne change aucun état judiciaire ;
//   - même circuit que les dossiers : `statut` 'a_valider' → page relue en brouillon (build SNY_DRAFTS) ; 'publie' (GO consigné dans le fichier) → servie ;
//   - un élément marqué `a_verifier` (affirmation sans preuve relue) est montré en brouillon avec son marqueur et RETIRÉ du rendu public :
//     on bloque l'affirmation, pas la page ;
//   - GO sans date de vérification des sources, ou avec un marqueur de travail ({...}) restant, ÉCHOUE le build (échec fermé).
// =====================================================================

/** Routes publiques des pages éditoriales (slug → chemin servi après GO). */
export const PAGES_EDITORIALES = {
  'ressources-parents': { chemin: '/ressources/parents/', brouillon: '/brouillons/ressources/parents/' },
  'paris': { chemin: '/territoires/paris/', brouillon: '/brouillons/territoires/paris/' },
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Titres majoritairement payants (arbitrage H6) : jamais servis sans `acces: 'libre'` explicite. */
export const PAYANT = /^https:\/\/(www\.)?(leparisien\.fr|lemonde\.fr|mediapart\.fr|liberation\.fr|lexpress\.fr|lepoint\.fr|nouvelobs\.com|lesechos\.fr)\//i;
/** Marqueur de travail jamais publiable : `{VARIABLE}` ou `[à compléter]`/`[date ...]`. */
export const MARQUEUR = /\{[A-Z_]{3,}\}|\[(?:date|à compléter|a completer|TODO)[^\]]*\]/i;

/** Défauts BLOQUANTS d'une rédaction ; [] si conforme. `publie` en plus : les conditions du GO. */
export function defautsPage(page) {
  const d = [];
  if (!page || typeof page !== 'object') return ['rédaction absente'];
  if (!['a_valider', 'publie'].includes(page.statut)) d.push(`statut inconnu : ${page.statut}`);
  if (!page.titre || !page.description) d.push('titre ou description absent');
  if (!DATE.test(page.redige_le ?? '')) d.push('redige_le absent ou mal formé');
  const texte = JSON.stringify(page);
  if (/Mediapart|Libération/.test(texte)) d.push('média exclu des pages éditoriales');
  if (/\d+\s+(enfants|élèves|victimes|fillettes|garçons)\b/i.test(texte)) d.push('décompte d’enfants');
  for (const s of toutesSources(page)) if (!/^https:\/\/[^\s]+$/.test(s.url ?? '')) d.push(`source sans URL https : ${s.media ?? '?'}`);
  // Arbitrage H6 du 19/12/2026 (doctrine CLAUDE.md §3, sans exception) : aucune source payante ou partiellement accessible dans ce qui est servi.
  // Une source d'un titre majoritairement payant n'est admise que marquée `acces: 'libre'` (article lu intégralement sans abonnement).
  for (const s of toutesSources(publiable(page))) {
    if (s.acces === 'partiel') d.push(`source payante ou partielle servie : ${s.media ?? '?'}`);
    else if (PAYANT.test(s.url ?? '') && s.acces !== 'libre') d.push(`source d’un titre payant sans accès libre établi : ${s.media ?? '?'}`);
  }
  if (page.statut === 'publie') {
    if (!DATE.test(page.verifie_le ?? '')) d.push('GO sans date de vérification des sources (verifie_le)');
    // Un marqueur dans un élément `a_verifier` sera retiré du rendu : seul celui qui serait servi bloque.
    if (MARQUEUR.test(JSON.stringify(publiable(page)))) d.push('marqueur de travail restant dans le contenu servi');
    // Arbitrage du 15/12 : le hub n'est pas publiable tant que la colonne des retours des acteurs reste presque vide.
    const themes = publiable(page).tableau?.themes;
    if (Array.isArray(themes) && themes.length) {
      const nourris = themes.filter((t) => Array.isArray(t.retours) && t.retours.some((r) => r.acteur && r.sources?.length)).length;
      if (nourris * 2 < themes.length) d.push(`retours des acteurs trop rares dans le contenu servi (${nourris}/${themes.length} thèmes)`);
    }
  }
  return d;
}

/** La page est-elle servie publiquement ? GO consigné et rédaction conforme ; GO non conforme → erreur (jamais une page à moitié vérifiée). */
export function pageServie(slug, page) {
  if (page?.statut !== 'publie') return false;
  const d = defautsPage(page);
  if (d.length) throw new Error(`[pages-editoriales] « ${slug} » porte un GO mais n’est pas publiable : ${d.join(' ; ')}`);
  return true;
}

/** Copie profonde sans les éléments marqués `a_verifier: true` (rendu public). */
export function publiable(x) {
  if (Array.isArray(x)) return x.filter((e) => !(e && typeof e === 'object' && e.a_verifier)).map(publiable);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).filter(([, v]) => !(v && typeof v === 'object' && !Array.isArray(v) && v.a_verifier)).map(([k, v]) => [k, publiable(v)]));
  return x;
}

/** Toutes les sources citées (objets portant une `url` dans un tableau `sources`), dédupliquées par URL. */
export function toutesSources(page) {
  const vues = new Map();
  const visiter = (x) => {
    if (Array.isArray(x)) return x.forEach(visiter);
    if (!x || typeof x !== 'object') return;
    for (const [k, v] of Object.entries(x)) {
      if (k === 'sources' && Array.isArray(v)) for (const s of v) { if (s && !vues.has(s.url)) vues.set(s.url, s); }
      else visiter(v);
    }
  };
  visiter(page);
  return [...vues.values()];
}

/** Lien interne vers une page éditoriale : public si servie, brouillon en prévisualisation, sinon null (jamais de lien public vers une page non servie). */
export function lienPage(slug, page, { brouillon = false } = {}) {
  const r = PAGES_EDITORIALES[slug];
  if (!r) return null;
  if (brouillon) return r.brouillon;
  try { return pageServie(slug, page) ? r.chemin : null; } catch { return null; }
}

/** Affaires de Paris intra-muros dans l'artefact public : département « Paris » (communes limitrophes exclues), arrondissement inconnu conservé. */
export const estParisIntraMuros = (c) => c?.departement === 'Paris' && /^Paris(\s+\d{1,2}(e|er))?$/.test(c.commune ?? '');
export const arrondissement = (c) => { const m = /^Paris\s+(\d{1,2})(e|er)$/.exec(c?.commune ?? ''); return m ? Number(m[1]) : null; };
