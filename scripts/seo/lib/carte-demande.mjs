// =====================================================================
// scripts/seo/lib/carte-demande.mjs — CARTE DE LA DEMANDE, anonymisée (décision d'Adrien du 14/12/2026, étape 1).
//
// Classe chaque requête Search Console dans UN segment, puis ne rend QUE des agrégats :
//   marque       la requête nomme le site (« sousnosyeux », « sous nos yeux »)
//   etablissement elle contient le nom d'un établissement d'une fiche publique (data/cases.json)
//   territoire   elle contient un lieu (commune, arrondissement, département, code postal) sans établissement
//   generique    elle ne contient qu'un type de structure et/ou un thème (sans nom ni lieu) : la cible des pages
//                « demande générique » de l'étape 3
//   autre        rien de reconnu (peut contenir un nom de personne : jamais affiché, jamais ciblé)
//
// DÉPÔT PUBLIC : aucune requête n'est jamais écrite, même tronquée. Seuls sortent des décomptes, des URL de pages
// (publiques) et des termes du VOCABULAIRE FIXE ci-dessous ou des lieux tirés des fiches publiques.
// Module PUR (aucune E/S) : testé par scripts/qa/test-carte-demande.mjs.
// =====================================================================

/** Minuscules, sans accents ni ponctuation, espaces simples. */
export const normaliser = (s) => String(s ?? '')
  .normalize('NFD').replace(/\p{M}/gu, '').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/['’`]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/** Types de structure : terme affiché → motifs normalisés (mots entiers). */
export const TYPES = Object.freeze({
  'crèche': ['creche', 'creches', 'micro creche', 'microcreche'],
  'halte-garderie': ['halte garderie', 'garderie'],
  'école maternelle': ['maternelle', 'ecole maternelle'],
  'école': ['ecole', 'ecoles', 'elementaire', 'primaire'],
  'périscolaire': ['periscolaire', 'cantine', 'centre de loisirs', 'centre loisirs', 'animateur', 'animatrice', 'animateurs'],
  'collège / lycée': ['college', 'lycee', 'internat'],
  'assistante maternelle': ['assistante maternelle', 'nounou', 'atsem'],
});

/** Thèmes : terme affiché → motifs normalisés (mots entiers). */
export const THEMES = Object.freeze({
  'maltraitance': ['maltraitance', 'maltraitances', 'maltraite', 'maltraitee', 'maltraites'],
  'violences': ['violence', 'violences', 'violent', 'gifle', 'coups', 'frappe'],
  'agressions sexuelles': ['agression', 'agressions', 'attouchement', 'attouchements', 'abus', 'pedocriminalite', 'viol'],
  'harcèlement': ['harcelement'],
  'procédure judiciaire': ['plainte', 'enquete', 'proces', 'condamne', 'condamnation', 'mis en examen', 'garde a vue', 'jugement', 'tribunal'],
  'signalement': ['signaler', 'signalement', '119', 'alerter', 'que faire'],
  'affaire / scandale': ['affaire', 'scandale'],
});

const MARQUE = ['sousnosyeux', 'sous nos yeux'];
const VIDES = new Set(['ecole', 'maternelle', 'elementaire', 'primaire', 'creche', 'college', 'lycee', 'institution',
  'structure', 'structures', 'periscolaire', 'periscolaires', 'de', 'des', 'du', 'la', 'le', 'les', 'l', 'd', 'rue', 'saint',
  'sainte', 'et', 'centre', 'loisirs', 'groupe', 'scolaire', 'privee', 'prive', 'publique', 'public', 'internat', 'jean']);

/** Le motif normalisé figure-t-il comme suite de mots entiers dans la requête normalisée ? */
const contient = (q, motif) => motif.length > 0 && (` ${q} `).includes(` ${motif} `);

/**
 * Référentiel tiré des fiches PUBLIQUES (data/cases.json) : noms d'établissements et lieux.
 * @param {Array<{etablissement?: string, commune?: string, departement?: string}>} cases
 */
export function construireReferentiel(cases) {
  const etablissements = [];
  const lieux = new Map(); // motif normalisé → libellé affichable
  for (const c of cases ?? []) {
    const nom = normaliser(c.etablissement);
    if (nom && !/non nomme|non precise/.test(nom)) {
      const distinctifs = nom.split(' ').filter((m) => m.length >= 3 && !VIDES.has(m) && !/^\d+$/.test(m));
      if (distinctifs.length) etablissements.push(distinctifs);
    }
    for (const lieu of [c.commune, c.departement]) {
      const n = normaliser(lieu);
      if (!n || /non precise/.test(n)) continue;
      const base = n.replace(/ \d{1,2}e$/, ''); // « paris 11e » → « paris » (l'arrondissement est repris par un motif dédié)
      const libelle = String(lieu).replace(/ \d{1,2}e$/, '');
      if (base.length >= 3) lieux.set(base, libelle);
      const sansArticle = base.replace(/^(les|le|la|l) /, ''); // « les mureaux » se cherche aussi « mureaux »
      if (sansArticle !== base && sansArticle.length >= 4) lieux.set(sansArticle, libelle);
    }
  }
  return { etablissements, lieux };
}

/**
 * Segment d'une requête et termes du vocabulaire reconnus.
 * @param {string} requete
 * @param {ReturnType<typeof construireReferentiel>} ref
 * @returns {{ segment: 'marque'|'etablissement'|'territoire'|'generique'|'autre', types: string[], themes: string[], lieux: string[] }}
 */
export function categoriser(requete, ref) {
  const q = normaliser(requete);
  const types = Object.entries(TYPES).filter(([, ms]) => ms.some((m) => contient(q, m))).map(([t]) => t);
  const themes = Object.entries(THEMES).filter(([, ms]) => ms.some((m) => contient(q, m))).map(([t]) => t);
  const lieux = [...ref.lieux].filter(([m]) => contient(q, m)).map(([, l]) => l);
  if (/\b(paris|lyon|marseille) ?\d{1,2} ?(e|er|eme)?\b/.test(q) || /\b(75|69|13)0\d\d\b/.test(q)) {
    if (!lieux.length) lieux.push('arrondissement');
  }
  let segment = 'autre';
  if (MARQUE.some((m) => contient(q, m))) segment = 'marque';
  else if (ref.etablissements.some((ds) => ds.every((d) => contient(q, d)))) segment = 'etablissement';
  else if (lieux.length) segment = 'territoire';
  else if (types.length || themes.length) segment = 'generique';
  return { segment, types, themes, lieux: [...new Set(lieux)] };
}

export const SEGMENTS = Object.freeze(['generique', 'territoire', 'etablissement', 'marque', 'autre']);

/**
 * Agrège des lignes GSC (dimensions query + page) en carte de la demande. Les requêtes ne sortent jamais.
 * @param {Array<{keys: [string, string], clicks: number, impressions: number, position: number}>} rows
 * @param {ReturnType<typeof construireReferentiel>} ref
 */
export function carteDemande(rows, ref) {
  const seg = Object.fromEntries(SEGMENTS.map((s) => [s, { requetes: new Set(), clics: 0, impressions: 0, posPond: 0, pages: new Map() }]));
  const termes = { types: new Map(), themes: new Map(), lieux: new Map() };
  const vues = new Set();
  for (const r of rows ?? []) {
    const [requete, page] = r.keys ?? [];
    const k = categoriser(requete, ref);
    const s = seg[k.segment];
    s.requetes.add(requete);
    s.clics += r.clicks; s.impressions += r.impressions; s.posPond += r.position * r.impressions;
    const p = String(page ?? '').replace(/^https:\/\/sousnosyeux\.org/, '') || '/';
    s.pages.set(p, (s.pages.get(p) ?? 0) + r.impressions);
    if (vues.has(requete) || k.segment === 'autre' || k.segment === 'marque') continue;
    vues.add(requete); // un terme est compté une fois par requête distincte, pas par couple requête × page
    for (const t of k.types) termes.types.set(t, (termes.types.get(t) ?? 0) + 1);
    for (const t of k.themes) termes.themes.set(t, (termes.themes.get(t) ?? 0) + 1);
    for (const t of k.lieux) termes.lieux.set(t, (termes.lieux.get(t) ?? 0) + 1);
  }
  const segments = SEGMENTS.map((nom) => {
    const s = seg[nom];
    return { nom, requetes: s.requetes.size, clics: s.clics, impressions: s.impressions, position: s.impressions ? s.posPond / s.impressions : null,
      pages: [...s.pages].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p, i]) => ({ page: p, impressions: i })) };
  });
  const tri = (m) => [...m].sort((a, b) => b[1] - a[1]);
  return { segments, types: tri(termes.types), themes: tri(termes.themes), lieux: tri(termes.lieux) };
}

const LIBELLES = { generique: 'générique (type ou thème, sans nom ni lieu)', territoire: 'territoire (lieu, sans établissement)',
  etablissement: 'établissement d’une fiche', marque: 'marque (nom du site)', autre: 'non classée (jamais affichée)' };

/** Lignes Markdown du résumé de job : décomptes seulement. @param {ReturnType<typeof carteDemande>} carte */
export function formaterCarte(carte) {
  const l = ['- **Carte de la demande** (28 j, requêtes visibles dans la GSC ; aucune requête affichée) :',
    '  | Segment | Requêtes | Impressions | Clics | Position | Pages principales |', '  |---|---|---|---|---|---|'];
  for (const s of carte.segments) {
    l.push(`  | ${LIBELLES[s.nom]} | ${s.requetes} | ${s.impressions} | ${s.clics} | ${s.position == null ? '—' : s.position.toFixed(1)} | ${
      s.nom === 'autre' ? '—' : s.pages.map((p) => `${p.page} (${p.impressions})`).join(' ; ') || '—'} |`);
  }
  const liste = (xs) => xs.length ? xs.slice(0, 8).map(([t, n]) => `${t} ${n}`).join(' · ') : 'aucun';
  l.push(`  - Types de structure (requêtes distinctes, hors marque et non classées) : ${liste(carte.types)}`);
  l.push(`  - Thèmes : ${liste(carte.themes)}`);
  l.push(`  - Lieux (tirés des fiches publiques) : ${liste(carte.lieux)}`);
  return l;
}

// ── Ventilation des PAGES par gabarit et des requêtes CONNUES par intention (plan de janvier 2027) ───────────────────────────────────────
/** Gabarit d'une URL du site. */
export function gabarit(url) {
  const p = String(url ?? '').replace(/^https?:\/\/[^/]+/, '').replace(/[?#].*$/, '') || '/';
  if (p === '/') return 'accueil';
  if (/^\/affaires\/[^/]+/.test(p)) return 'fiche';
  if (/^\/territoires(\/|$)/.test(p)) return 'territoire';
  if (/^\/articles\/[^/]+/.test(p)) return 'article';
  if (/^\/articles\/?$/.test(p)) return 'comprendre';
  if (/^\/ressources\//.test(p)) return 'ressource';
  return 'autre';
}

/**
 * Pages de deux fenêtres, par gabarit : présentes dans les deux (comparables), nouvelles, disparues. Une URL nouvelle n'est jamais comptée comme une progression.
 * Lignes GSC de dimension page.
 */
export function ventilerPages(rows, precedentes) {
  const chemin = (r) => String(r.keys[0]).replace(/[#?].*$/, '');
  const somme = (rs) => { const m = new Map(); for (const r of rs ?? []) { const x = m.get(chemin(r)) ?? { clics: 0, impressions: 0 }; x.clics += r.clicks; x.impressions += r.impressions; m.set(chemin(r), x); } return m; };
  const A = somme(rows), B = somme(precedentes), out = new Map();
  const g = (u) => { const k = gabarit(u); if (!out.has(k)) out.set(k, { gabarit: k, communes: 0, impressions: 0, clics: 0, impressions_avant: 0, clics_avant: 0, nouvelles: 0, impressions_nouvelles: 0, clics_nouvelles: 0, disparues: 0 }); return out.get(k); };
  for (const [u, a] of A) {
    const x = g(u), b = B.get(u);
    if (b) { x.communes++; x.impressions += a.impressions; x.clics += a.clics; x.impressions_avant += b.impressions; x.clics_avant += b.clics; }
    else { x.nouvelles++; x.impressions_nouvelles += a.impressions; x.clics_nouvelles += a.clics; }
  }
  for (const u of B.keys()) if (!A.has(u)) g(u).disparues++;
  return [...out.values()].sort((a, b) => (b.impressions + b.impressions_nouvelles) - (a.impressions + a.impressions_nouvelles));
}

/** Intentions, de la plus précise à la plus large : la première reconnue l'emporte. Vocabulaire fixe, mots entiers. */
export const INTENTIONS = Object.freeze({
  'préparer un échange': ['questions', 'rendez vous', 'conseil d ecole', 'modele', 'lettre', 'courrier', 'mail', 'reunion'],
  'agir ou signaler': ['signaler', 'signalement', 'que faire', 'porter plainte', 'alerter', '119', 'comment reagir'],
  'comprendre la loi ou la procédure': ['loi', 'decret', 'procedure', 'apres une plainte', 'apres plainte', 'mis en examen', 'controle judiciaire', 'classement sans suite', 'definition'],
  'trouver de l’aide': ['aide', 'association', 'avocat', 'numero', 'contact', 'cellule'],
});

/** Requêtes connues par intention ; décomptes seulement. */
export function ventilerIntentions(rows, ref) {
  const out = new Map();
  for (const r of rows ?? []) {
    const q = normaliser(r.keys[0]), k = categoriser(r.keys[0], ref);
    const i = k.segment === 'marque' ? 'retrouver le site'
      : Object.entries(INTENTIONS).find(([, ms]) => ms.some((m) => contient(q, m)))?.[0]
      ?? (k.segment === 'etablissement' ? 'suivre une affaire' : k.segment === 'territoire' ? 'chercher par lieu' : k.segment === 'generique' ? 's’informer sur le thème' : 'non classée');
    const x = out.get(i) ?? { intention: i, requetes: new Set(), impressions: 0, clics: 0 };
    x.requetes.add(r.keys[0]); x.impressions += r.impressions; x.clics += r.clicks; out.set(i, x);
  }
  return [...out.values()].map((x) => ({ ...x, requetes: x.requetes.size })).sort((a, b) => b.impressions - a.impressions);
}

/** Lignes Markdown : agrégats seulement. */
export function formaterVentilation(pages, intentions) {
  const l = ['- **Pages par gabarit** (28 j vs 28 j précédents ; les URL nouvelles sont comptées à part) :',
    '  | Gabarit | Pages communes | Impressions (avant) | Clics (avant) | Nouvelles URL | Imp. / clics des nouvelles | Disparues |', '  |---|---|---|---|---|---|---|'];
  for (const x of pages) l.push('  | ' + [x.gabarit, x.communes, x.impressions + ' (' + x.impressions_avant + ')', x.clics + ' (' + x.clics_avant + ')', x.nouvelles, x.impressions_nouvelles + ' / ' + x.clics_nouvelles, x.disparues].join(' | ') + ' |');
  l.push('- **Requêtes connues par intention** (28 j ; les requêtes masquées par Google ne sont ni affichées ni estimées) :', '  | Intention | Requêtes | Impressions | Clics |', '  |---|---|---|---|');
  for (const x of intentions) l.push('  | ' + [x.intention, x.requetes, x.impressions, x.clics].join(' | ') + ' |');
  return l;
}
