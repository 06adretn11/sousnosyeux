// =====================================================================
// scripts/lib/rattachement-editorial.mjs — RATTACHER une contribution à un contenu publié par des DIMENSIONS INDÉPENDANTES : affaire, territoire, thématique,
// texte législatif, institution, acteur, événement. Fonctions PURES.
//
// Une information nationale n'est pas « sous-qualifiée » parce qu'elle n'a pas de territoire : un texte de loi exact, une institution ou un acteur la rattachent.
// RÈGLE DURE : la ressemblance de sujet (thématique, intitulé approchant) SUGGÈRE, elle ne rattache pas. Un rattachement proposable exige au moins un
// élément VÉRIFIABLE. Chaque rattachement dit ses éléments et ses limites. `publiable` est toujours faux : la décision est celle de l'éditeur.
// =====================================================================
import { dimensions, plat, textesDe, INSTITUTIONS, THEMATIQUES } from './referentiel-editorial.mjs';
import { datesCitees } from './unites-information.mjs';

/** Le territoire n'est-il cité qu'À TITRE D'EXEMPLE (« il cite notamment … ») ? Alors il ne dit pas où se passe l'information. */
export function territoireIncident(texte, territoire) {
  const racine = plat(territoire).split(/\s+/)[0]; if (racine.length < 4) return false;
  const clauses = plat(texte).split(/[.;!?]\s|\n/).filter((c) => new RegExp(`\\b${racine.replace(/[^a-z0-9'-]/g, '')}`).test(c));
  return clauses.length > 0 && clauses.every((c) => /\b(?:par exemple|exemples?|(?:il|elle|ils|elles) cite(?:nt)?)\b/.test(c));
}
export const VERSION_RATTACHEMENT = 'rattachement-editorial-0.1.0';
/** VERIFIE : un élément vérifiable au moins · SUGGERE : ressemblance seule, jamais proposable · EXCLU : contradiction (territoire, autre texte). */
export const STATUTS_RATTACHEMENT = Object.freeze(['VERIFIE', 'SUGGERE', 'EXCLU']);
const LIB_I = Object.fromEntries(INSTITUTIONS.map((x) => [x.id, x.libelle])); const LIB_T = Object.fromEntries(THEMATIQUES.map((x) => [x.id, x.libelle]));

/** Section la plus proche de la nature de l'information. Null : l'éditeur choisit. */
export function sectionPour(objet, types, d) {
  const VISEES = { mobilisation: /reaction|collectif|association|mobilis|demandent|suites/, institution: /ville|institution|public|engagement|reponses|evaluation/, calendrier: /echeance|calendrier/ };
  const vise = types.has('ACTION_AUTEUR') || types.has('ANNONCE_EVENEMENT') || types.has('DECLARATION') ? VISEES.mobilisation : types.has('INFORMATION_INSTITUTION') ? VISEES.institution : null;
  if (!vise) return null;
  // Une personne ou un organisme qui a déjà sa sous-section : c'est là, quelle que soit la nature de l'information.
  const propre = objet.sections.find((x) => x.niveau === 3 && (d.acteursNoms ?? []).some((n) => plat(x.titre) === plat(n)));
  if (propre) return propre;
  // Intertitre de niveau 2 d'abord ; dans la section retenue, la sous-section qui convient aussi est préférée.
  const s = objet.sections.find((x) => x.niveau === 2 && vise.test(plat(x.titre))) ?? objet.sections.find((x) => vise.test(plat(x.titre)));
  if (!s) return null;
  const sous = objet.sections.find((x) => x.parent === s.id && vise.test(plat(x.titre)));
  return sous ?? s;
}

/** La même information figure-t-elle déjà dans ce contenu ? Même source, ou même date d'événement avec un acteur ou un sujet commun. */
export function dejaCouvert(objet, { url, dates = [], acteursNoms = [], texte = '' }) {
  if (url && objet.sources.some((s) => s.replace(/\/$/, '') === url.replace(/\/$/, ''))) return { motif: 'cette publication est déjà citée comme source', entree: null };
  const mots = new Set(plat(texte).split(/[^a-z0-9]+/).filter((m) => m.length > 6));
  for (const e of objet.entrees) {
    if (!dates.includes(e.date)) continue;
    const t = plat(`${e.section} ${e.texte}`);
    const communs = [...mots].filter((m) => t.includes(m)).length;
    if (acteursNoms.some((n) => t.includes(plat(n))) && communs >= 2) return { motif: `entrée du ${e.date} déjà publiée, même acteur et même sujet`, entree: { date: e.date, section: e.section } };
  }
  return null;
}

/**
 * @param {{ texte:string, unites?:object[], url?:string, publie_le?:string|null, acteur_id?:string|null, territoires?:string[]|null, case_ids?:string[] }} c
 *   `sujet_etabli` : la pertinence a été établie en amont (redaction-contribution.pertinence).
 *   `territoires` : territoires NOMMÉS dans le texte (à plat), jamais celui du compte. Vide = information sans territoire (nationale) : aucun malus.
 * @returns {object[]} rattachements triés (à égalité : le contenu mis à jour le plus récemment, donc le plus vivant), éléments et limites explicites
 */
export function rattacher(c, ref) {
  const d = dimensions(c.texte, ref);
  const acteurs = new Set([...d.acteurs, ...(c.acteur_id ? [c.acteur_id] : [])]);
  // Le nom du compte (« @prenom_nom ») sert à trouver la sous-section d'une personne déjà présente ; il n'est jamais un élément de rattachement.
  const compte = plat(String(c.auteur ?? '').replace(/^@/, '').replace(/\s*\(.*$/, '').replace(/[._]+/g, ' ')).trim();
  const noms = [...(compte.length > 5 ? [compte] : []), ...[...acteurs].flatMap((id) => { const o = ref.organismes.find((x) => x.id === id); return o ? [o.nom, ...(o.alias ?? [])] : []; })];
  // Une institution territoriale (Ville de Paris) donne le territoire de l'information : c'est son ressort, pas une déduction sur le compte.
  const incidents = new Set((c.territoires ?? []).map(plat).filter((x) => territoireIncident(c.texte, x)));
  const terr = new Set([...(c.territoires ?? []).map(plat).filter((x) => !incidents.has(x)), ...INSTITUTIONS.filter((x) => x.territoire && d.institutions.includes(x.id)).map((x) => x.territoire)]);
  const types = new Set((c.unites ?? []).map((u) => u.type));
  const dates = datesCitees(c.texte, c.publie_le); const datesEtPublication = [...dates, ...(c.publie_le ? [c.publie_le] : [])];
  const out = [];
  for (const o of ref.objets) {
    const elements = [], limites = []; let exclu = null;
    const el = (dimension, valeur, force) => elements.push({ dimension, valeur, force });
    for (const id of (c.case_ids ?? []).filter((x) => o.affaires.includes(x))) el('affaire', id, 'VERIFIABLE');
    for (const t of d.textes) {
      if (!o.textes.includes(t.id)) continue;
      if (t.certitude === 'EXACT') el('texte législatif', `${t.id} — ${t.element}`, 'VERIFIABLE');
      else { el('texte législatif', `${t.id} — ${t.element}`, 'RESSEMBLANCE'); limites.push(t.ambigu ? 'plusieurs textes de loi correspondent également : dire lequel avant toute rédaction' : `texte de loi nommé de façon approchante : vérifier qu’il s’agit bien du dossier ${t.id}`); }
    }
    if (d.textes.some((t) => t.certitude === 'EXACT') && o.textes.length && !d.textes.some((t) => o.textes.includes(t.id))) exclu = 'autre texte de loi';
    const communs = o.territoires.map(plat).filter((x) => terr.has(x));
    for (const x of communs) el('territoire', x, 'VERIFIABLE');
    if (o.portee === 'territoire' && !communs.length) exclu ??= terr.size ? `territoire différent (${[...terr].join(', ')})` : incidents.size ? 'territoire cité à titre d’exemple seulement' : 'contenu territorial, information sans territoire';
    for (const i of d.institutions.filter((x) => o.institutions.includes(x))) el('institution', LIB_I[i], 'VERIFIABLE');
    for (const a of [...acteurs].filter((x) => o.acteurs.includes(x))) el('acteur', ref.organismes.find((x) => x.id === a)?.nom ?? a, 'VERIFIABLE');
    for (const x of d.thematiques.filter((y) => o.thematiques.includes(y))) el('thématique', LIB_T[x], 'RESSEMBLANCE');
    if (!elements.length) continue;
    // Le territoire seul (« Paris ») ou un acteur seul ne disent pas de QUOI l'on parle : il faut aussi un sujet commun.
    const verifiables = elements.filter((e) => e.force === 'VERIFIABLE');
    const sujet = elements.some((e) => ['affaire', 'texte législatif', 'institution', 'thématique'].includes(e.dimension)) || (c.sujet_etabli === true && o.portee === 'territoire'); // un contenu territorial traite déjà des violences dans les lieux d'accueil
    // Intitulé de loi approchant + institution commune : deux indices de nature différente. Une institution seule, elle, ne dit pas quel sujet.
    const assez = verifiables.some((e) => e.dimension !== 'institution') || (verifiables.length > 0 && elements.some((e) => ['texte législatif', 'thématique'].includes(e.dimension)));
    const statut = exclu ? 'EXCLU' : assez && sujet ? 'VERIFIE' : 'SUGGERE';
    if (statut === 'SUGGERE') limites.push('ressemblance de sujet seulement : aucun élément vérifiable, non proposable en l’état');
    if (exclu) limites.push(exclu);
    const section = sectionPour(o, types, { acteursNoms: noms });
    const couvert = exclu ? null : dejaCouvert(o, { url: c.url, dates: datesEtPublication, acteursNoms: noms, texte: c.texte });
    const poids = { affaire: 6, 'texte législatif': 4, territoire: 3, institution: 2, acteur: 2, thématique: 1 };
    out.push({ objet: o.id, url: o.url, titre: o.titre, circuit: o.circuit, section: section ? { id: section.id, titre: section.titre } : null, statut, elements, limites, deja_couvert: couvert, publiable: false, version_du: o.version.date,
      score: (d.textes.length && o.textes.length && (textesDe(o.titre).length || /^article:loi-/.test(o.id)) ? 3 : 0) /* le contenu dont le sujet EST la loi passe avant celui qui la cite */ + elements.reduce((n, e) => n + poids[e.dimension] * (e.force === 'RESSEMBLANCE' && e.dimension === 'texte législatif' ? 0.5 : 1), 0) });
  }
  const rang = { VERIFIE: 0, SUGGERE: 1, EXCLU: 2 };
  return out.sort((a, b) => rang[a.statut] - rang[b.statut] || b.score - a.score || String(b.version_du).localeCompare(String(a.version_du)) || a.objet.localeCompare(b.objet));
}
