// =====================================================================
// scripts/lib/referentiel-editorial.mjs — RÉFÉRENTIEL DU PATRIMOINE ÉDITORIAL : tout ce que le moteur de Maintenance peut proposer d'enrichir
// (articles, pages pérennes, dossiers, hubs territoriaux), avec ses dimensions INDÉPENDANTES. Fonctions PURES, accès disque injecté.
//
// AUCUN catalogue tenu à la main : chaque objet est DÉRIVÉ de ce qui le publie déjà —
//   · articles        data/articles-publies.json + la copie figée servie (titre, intertitres, corps) ;
//   · pages pérennes  PAGES_EDITORIALES + data/pages-editoriales/<slug>.json ;
//   · dossiers        DOSSIERS_EDITORIAUX + data/hub-matiere/<slug>.json (dossier_editorial) ;
//   · hubs            data/hub-matiere/<slug>.json.
// Un nouvel article ou un nouveau hub entre donc dans le référentiel le jour où il est publié, sans développement.
// Seuls les VOCABULAIRES (thématiques, institutions) sont fermés ici : ils décrivent une langue, pas une liste de contenus.
//
// Un élément `a_verifier` d'une page n'est pas servi : il n'est jamais lu comme « déjà publié ».
// =====================================================================
import { aplatir } from './capteurs.mjs';
import { PAGES_EDITORIALES, publiable, toutesSources } from './pages-editoriales.mjs';
import { resoudreArticles, DOSSIER_PUBLIES } from './articles-publies.mjs';
import { DOSSIERS_EDITORIAUX, PERIMETRES_REDIGES, cheminDossier } from './qualification-hubs.mjs';
import { THEMES } from './opportunites.mjs';

export const VERSION_REFERENTIEL = 'referentiel-editorial-0.1.0';
export const plat = (s) => aplatir(String(s ?? '').normalize('NFKC')).replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------------
// Vocabulaires fermés (langue, jamais contenus)
// ---------------------------------------------------------------------
export const THEMATIQUES = Object.freeze([
  { id: 'periscolaire', libelle: 'périscolaire', re: /\bperi-?scolaires?\b|\banimateurs?\b|\baccueils? de loisirs\b/ },
  { id: 'controle-encadrants', libelle: 'contrôle des adultes encadrants', re: /\bantecedents judiciaires\b|\bfijais\b|\bhonorabilite\b|\btrombinoscopes?\b|\bcontroles? (?:des|inopines?|avant)\b|\bbadges?\b/ },
  { id: 'reforme-legislative', libelle: 'réforme législative', re: /\b(?:projet|proposition) de loi\b|\bpromulgation\b|\bconstitutionnel\b|\bamendements?\b/ },
  { id: 'mobilisations', libelle: 'mobilisations et demandes des associations', re: /\brassemblements?\b|\bmobilis\w+\b|\bpetitions?\b|\bmanifestations?\b|\bcollectifs?\b|\bgreves?\b|\blettres? ouvertes?\b/ },
  { id: 'traitement-judiciaire', libelle: 'traitement judiciaire des violences sexuelles', re: /\bimprescriptib\w+\b|\bprescription\b|\bclassements? sans suite\b|\btraitement judiciaire\b|\bparole de l'enfant\b|\bvictimes? de violences sexuelles\b|\bactes minimaux\b/ },
  { id: 'evaluation-publique', libelle: 'observation et évaluation des politiques publiques', re: /\bobservatoires?\b|\bevaluations?\b|\bcommissions? (?:independante|d'enquete)\b/ },
  { id: 'prevention', libelle: 'prévention et information des parents', re: /\bprevention\b|\bguides?\b|\bressources?\b|\b119\b/ },
  { id: 'institutions-religieuses', libelle: 'établissements et institutions religieuses', re: /\breligieu\w+\b|\bcongregations?\b|\bpretres?\b|\bdioceses?\b/ },
]);
export const INSTITUTIONS = Object.freeze([
  { id: 'ville-de-paris', libelle: 'Ville de Paris', territoire: 'paris', re: /\bville de paris\b|\bmairie de paris\b|\bmaire de paris\b|\bconseil de paris\b|\bhotel de ville\b(?=[^.]{0,60}\bparis\b)|\bobservatoire (?:parisien )?du periscolaire\b/ },
  { id: 'dasco', libelle: 'Direction des affaires scolaires (Paris)', territoire: 'paris', re: /\bdasco\b|\bdirection des affaires scolaires\b/ },
  { id: 'conseil-constitutionnel', libelle: 'Conseil constitutionnel', re: /\bconseil constitutionnel\b/ },
  { id: 'senat', libelle: 'Sénat', re: /\bsenat\b|\bsenateurs?\b|\bsenatrices?\b/ },
  { id: 'assemblee-nationale', libelle: 'Assemblée nationale', re: /\bassemblee nationale\b|\bdeputee?s?\b/ },
  { id: 'parlement', libelle: 'Parlement', re: /\bparlement\b/ },
  { id: 'gouvernement', libelle: 'Gouvernement', re: /\bgouvernement\b|\bministeres?\b|\bministres?\b/ },
  { id: 'barreau-de-paris', libelle: 'Barreau de Paris', re: /\bbarreau de paris\b|\bconseil de l'ordre\b/ },
  { id: 'defenseur-des-droits', libelle: 'Défenseur des droits', re: /\bdefenseure? des droits\b/ },
]);

// ---------------------------------------------------------------------
// Textes législatifs suivis — dérivés des sources officielles déclarées par les sujets (opportunites.THEMES)
// ---------------------------------------------------------------------
const VIDES = new Set(['pour', 'dans', 'avec', 'relatif', 'relative', 'contre', 'projet', 'proposition', 'apporter', 'phenomene', 'reponse', 'femmes', 'sexuel', 'sexuelle']);
const racine = (m) => m.replace(/(?:ances?|ants?|ances|ales?|aux|elles?|els?|istes?|es|s|e)$/, '').slice(0, 7);
const racines = (s) => [...new Set(plat(s).split(/[^a-z]+/).filter((m) => m.length > 5 && !VIDES.has(m)).map(racine))];
/** « protection des enfants » → texte pjl25-911, etc. `exact` : l'intitulé officiel ; `racines` : mots distinctifs pour un intitulé APPROCHANT. */
export function textesSuivis(themes = THEMES) {
  const out = [];
  for (const t of themes) for (const s of t.sources_officielles ?? []) {
    const id = (String(s.url).match(/\b((?:pjl|ppl)\d{2}-\d{3})\b/) || [])[1]; if (!id) continue;
    out.push({ id, nature: id.startsWith('pjl') ? 'projet de loi' : 'proposition de loi', intitule: s.attendu, exact: plat(s.attendu), racines: racines(s.attendu), dispositions: s.dispositions ?? [], url: s.url, sujet: t.slug });
  }
  return out;
}
/**
 * Textes de loi désignés. `certitude` : EXACT (numéro de dossier, ou « loi / projet de loi » suivi de l'intitulé officiel) · APPROCHANT (intitulé proche).
 * Deux textes également approchants : `ambigu` — jamais départagés par la machine.
 */
export function textesDe(texte, suivis = textesSuivis()) {
  const t = plat(texte); const out = [];
  for (const s of suivis) {
    if (t.includes(s.id)) { out.push({ id: s.id, certitude: 'EXACT', element: `numéro de dossier ${s.id}` }); continue; }
    if (new RegExp(`\\b(?:pro(?:jet|position) de )?loi (?:relati(?:f|ve) (?:a|au) (?:la |le |l')?|visant a |pour )?${s.exact.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t)) { out.push({ id: s.id, certitude: 'EXACT', element: `intitulé « ${s.intitule} »` }); continue; }
    // Une DISPOSITION propre au texte, votée ou adoptée, le désigne sans le nommer (« le Parlement a voté l'imprescriptibilité des viols sur mineurs »). Approchant : à vérifier.
    if (s.dispositions?.some((r) => r.test(t))) { out.push({ id: s.id, certitude: 'APPROCHANT', element: 'disposition votée de ce texte', score: 2 }); continue; }
    // Approchant : dans les 90 caractères qui suivent « loi », au moins deux mots distinctifs du titre officiel (« loi protection de l'enfance »).
    let mieux = 0;
    for (const m of t.matchAll(/\blois?\b/g)) { const f = racines(t.slice(m.index, m.index + 90)); mieux = Math.max(mieux, s.racines.filter((r) => f.includes(r)).length); }
    if (mieux >= 2 || (mieux === 1 && /\bloi integrale\b/.test(t) && s.racines.includes(racine('integrale')))) out.push({ id: s.id, certitude: 'APPROCHANT', element: `intitulé approchant (${mieux} mot(s) distinctif(s) commun(s))`, score: mieux });
  }
  const app = out.filter((x) => x.certitude === 'APPROCHANT');
  if (app.length > 1) { const max = Math.max(...app.map((x) => x.score)); const tete = app.filter((x) => x.score === max); if (tete.length > 1) for (const x of tete) x.ambigu = true; return out.filter((x) => x.certitude === 'EXACT' || x.score === max); }
  return out;
}

// ---------------------------------------------------------------------
// Dimensions d'un texte (communes aux contenus publiés et aux unités d'information)
// ---------------------------------------------------------------------
const mot = (s) => ` ${plat(s).replace(/[^a-z0-9]+/g, ' ').trim()} `;
export const formesActeur = (o) => [o?.nom, ...(o?.alias ?? [])].filter(Boolean).map((a) => mot(String(a).replace(/\s[–—-]\s.*$/, ''))).filter((a) => a.trim().length >= 5);
export function dimensions(texte, { organismes = [], suivis = textesSuivis() } = {}) {
  const t = plat(texte), m = mot(texte);
  return {
    thematiques: THEMATIQUES.filter((x) => x.re.test(t)).map((x) => x.id),
    institutions: INSTITUTIONS.filter((x) => x.re.test(t)).map((x) => x.id),
    textes: textesDe(texte, suivis),
    acteurs: organismes.filter((o) => formesActeur(o).some((f) => m.includes(f))).map((o) => o.id),
  };
}

// ---------------------------------------------------------------------
// Construction
// ---------------------------------------------------------------------
const chaines = (x, out = []) => { if (typeof x === 'string') { if (!/^https?:/.test(x)) out.push(x); } else if (Array.isArray(x)) x.forEach((e) => chaines(e, out)); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (!k.startsWith('_')) chaines(v, out); return out; };
const slugTitre = (s) => plat(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
const liensInternes = (texte) => [...new Set([...String(texte).matchAll(/(?:https:\/\/sousnosyeux\.org)?(\/(?:articles|territoires|ressources)\/[a-z0-9/-]+\/?)/g)].map((m) => m[1].replace(/\/?$/, '/')))];
/** Entrées DATÉES d'un contenu structuré : ce qui permet de dire « déjà couvert ». */
function entreesDatees(x, section = null, out = []) {
  if (Array.isArray(x)) { for (const e of x) entreesDatees(e, section, out); return out; }
  if (!x || typeof x !== 'object') return out;
  const s = x.nom ?? x.theme ?? x.titre ?? section;
  if (/^\d{4}-\d{2}-\d{2}$/.test(x.date ?? '') && Object.entries(x).some(([k, v]) => k !== 'url' && typeof v === 'string' && v.length >= 40)) out.push({ date: x.date, section: s, texte: chaines(x).join(' ') });
  for (const [k, v] of Object.entries(x)) if (k !== 'sources') entreesDatees(v, s, out); // la date d'un article cité n'est pas celle d'un événement
  return out;
}
function sectionsPage(page) {
  const out = [];
  for (const [cle, v] of Object.entries(page)) {
    if (!v || typeof v !== 'object' || Array.isArray(v) || !v.titre || cle.startsWith('_')) continue;
    out.push({ id: cle, titre: v.titre, niveau: 2 });
    for (const liste of Object.values(v)) if (Array.isArray(liste)) for (const e of liste) { const t = e?.nom ?? e?.theme; if (t && !e.date) out.push({ id: `${cle}/${slugTitre(t)}`, titre: t, niveau: 3, parent: cle }); }
  }
  return out;
}
const sectionsMarkdown = (corps) => { let parent = null; return [...corps.matchAll(/^(#{2,3}) (.+)$/gm)].map((m) => { const s = { id: slugTitre(m[2]), titre: m[2].trim(), niveau: m[1].length, ...(m[1].length === 3 && parent ? { parent } : {}) }; if (m[1].length === 2) parent = s.id; return s; }); };

/**
 * @param {{ lire:(chemin:string)=>any|null, lireTexte:(chemin:string)=>string|undefined, lister:(dossier:string)=>string[] }} acces chemins relatifs à la racine du dépôt
 * @returns {{ version:string, objets:object[], organismes:object[], suivis:object[] }}
 */
export function construireReferentiel({ lire, lireTexte, lister }) {
  const organismes = lire('data/associations-watchlist.json')?.organismes ?? [];
  const suivis = textesSuivis();
  const casesDoc = lire('data/cases.json'); const fiches = Array.isArray(casesDoc) ? casesDoc : casesDoc?.cases ?? [];
  const publics = new Map(fiches.map((f) => [f.case_id, f]));
  const approuves = lire('data/evenements.json')?.hubs_approuves ?? {};
  const geles = new Set((lire('data/publication-holds.json')?.holds ?? []).map((x) => x.case_id));
  const objets = [];
  const ajouter = (o, texte) => {
    const d = dimensions(texte, { organismes, suivis });
    objets.push({ publie: true, territoires: [], affaires: [], sources: [], entrees: [], ...o, ...d, textes: d.textes.filter((x) => x.certitude === 'EXACT').map((x) => x.id), liens: liensInternes(o._liens ?? texte), _liens: undefined });
  };

  for (const a of resoudreArticles(lire('data/articles-publies.json') ?? [], (rel) => lireTexte(`${DOSSIER_PUBLIES}/${rel}`))) {
    ajouter({ id: `article:${a.slug}`, type: 'article', url: `/articles/${a.slug}/`, titre: a.titre, description: a.description, portee: 'nationale',
      sections: sectionsMarkdown(a.corps), sources: [...new Set([...a.corps.matchAll(/https?:\/\/[^\s)>\]]+/g)].map((m) => m[0].replace(/[.,;]$/, '')))],
      version: { empreinte: a.empreinte_go, date: a.mis_a_jour_le ?? a.publie_le }, circuit: 'nouvelle version du brouillon, puis GO sur sa nouvelle empreinte' }, `${a.titre}\n${a.corps}`);
  }
  for (const [slug, r] of Object.entries(PAGES_EDITORIALES)) {
    const brut = lire(`data/pages-editoriales/${slug}.json`); if (!brut || brut.statut !== 'publie') continue;
    const page = publiable(brut); const ville = /^\/territoires\/([a-z-]+)\/$/.exec(r.chemin)?.[1] ?? null;
    ajouter({ id: `page:${slug}`, type: ville ? 'hub-editorial' : 'ressource', url: r.chemin, titre: page.h1 ?? page.titre, description: page.description, portee: ville ? 'territoire' : 'nationale',
      territoires: ville ? [ville] : [], sections: sectionsPage(page), sources: toutesSources(page).map((s) => s.url), entrees: entreesDatees(page),
      version: { empreinte: null, date: page.maj?.date ?? page.verifie_le }, circuit: 'modification de data/pages-editoriales, relue en PR : la fusion vaut GO', _liens: JSON.stringify(page) }, chaines(page).join('\n'));
  }
  for (const nom of lister('data/hub-matiere').filter((n) => /^[a-z0-9-]+\.json$/.test(n) && n !== 'isoles.json')) {
    const slug = nom.slice(0, -5), h = lire(`data/hub-matiere/${nom}`); if (!h) continue;
    const de = h.dossier_editorial;
    if (DOSSIERS_EDITORIAUX[slug] && de?.statut === 'publie') {
      const ids = (de.affaires ?? []).map((a) => a.case_id);
      ajouter({ id: `dossier:${slug}`, type: 'dossier', url: cheminDossier(slug), titre: de.titre, description: de.chapo, portee: 'territoire', territoires: DOSSIERS_EDITORIAUX[slug].zone?.ville ? [DOSSIERS_EDITORIAUX[slug].zone.ville] : [],
        sections: (de.reponses ?? []).map((x) => ({ id: slugTitre(x.titre), titre: x.titre, niveau: 2 })), affaires: ids, entrees: entreesDatees(de), sources: [...new Set(JSON.stringify(de).match(/https:\/\/[^"\\\s]+/g) ?? [])],
        version: { empreinte: null, date: de.redige_le ?? null }, circuit: 'passage relu puis approuvé (instruction-dossier), ou PR', _liens: JSON.stringify(de) }, chaines(de).join('\n'));
      if (cheminDossier(slug) === `/territoires/${slug}/`) continue; // même adresse : le dossier tient lieu de hub
    }
    // Mêmes règles que la route web/src/pages/territoires/[hub].astro : hubs rédigés, puis hubs composés APPROUVÉS (data/evenements.json). Sinon : pas de page.
    const p = PERIMETRES_REDIGES[slug]; if (!p && !approuves[slug]) continue;
    const dep = h._meta?.perimetre?.departement ?? p?.zone?.departement;
    const ids = fiches.filter((f) => !geles.has(f.case_id) && (p ? p.test(f) : dep && f.departement === dep)).map((f) => f.case_id);
    ajouter({ id: `hub:${slug}`, type: 'hub-territorial', url: `/territoires/${slug}/`, titre: p?.titre ?? approuves[slug]?.titre ?? dep ?? slug, description: null, portee: 'territoire',
      territoires: [...new Set([dep && plat(dep), slug, ...ids.map((id) => plat(publics.get(id).commune))].filter(Boolean))], affaires: ids,
      sections: [{ id: 'reponses-publiques', titre: 'Réponses publiques', niveau: 2 }], entrees: entreesDatees(h.reponses), sources: [...new Set(JSON.stringify(h.reponses ?? []).match(/https:\/\/[^"\\\s]+/g) ?? [])],
      version: { empreinte: null, date: h._meta?.redige_le ?? null }, circuit: 'mise à jour du hub (preparer-hub --maj), puis GO sur sa version' }, chaines([h.reponses, h.reperes]).join('\n'));
  }
  // Relations : liens écrits dans les contenus, et affaires communes. Jamais une parenté déduite d'un thème partagé.
  const parUrl = new Map(objets.map((o) => [o.url, o.id]));
  for (const o of objets) {
    const r = new Set(o.liens.map((u) => parUrl.get(u)).filter((id) => id && id !== o.id));
    for (const x of objets) if (x !== o && x.affaires.some((id) => o.affaires.includes(id))) r.add(x.id);
    o.relations = [...r].sort(); delete o.liens; delete o._liens;
  }
  return { version: VERSION_REFERENTIEL, objets, organismes, suivis };
}
