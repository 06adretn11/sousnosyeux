// =====================================================================
// scripts/lib/unites-information.mjs — DÉCOMPOSER une publication en UNITÉS D'INFORMATION, chacune avec sa nature, son niveau de preuve, son attribution,
// ses limites et sa destination possible. Fonctions PURES.
//
// Une publication n'est pas une information : « nous étions à la première réunion de l'observatoire, et la Ville n'a rien décidé » porte une ACTION de
// l'auteur (il en est la source primaire) et une affirmation sur une INSTITUTION (qui appelle une source institutionnelle). Les natures ne s'excluent pas :
// une phrase peut porter plusieurs unités. La partie suffisamment documentée est exploitable sans attendre le reste.
//
// TROIS DISTINCTIONS jamais perdues :
//   · date de l'ÉVÉNEMENT ≠ date de la PUBLICATION ;
//   · ANNONCE, appel ou projet ≠ RÉALISATION (« réunir 60 députés pour saisir » n'est pas une saisine ; « porter un observatoire » n'est pas l'avoir créé) ;
//   · parole PROPRE ≠ affirmation sur un TIERS ≠ cadrage d'un journaliste.
// Un extrait vidéo publié par son auteur authentifié peut être la source primaire de SA parole — à condition d'avoir été lu ou écouté, et dit tronqué s'il l'est.
// =====================================================================
import { plat, INSTITUTIONS } from './referentiel-editorial.mjs';
import { relaisPresse } from './pistes-a-qualifier.mjs';
import { actes } from './routage-veille.mjs';

export const VERSION_UNITES = 'unites-information-0.1.0';
export const TYPES_UNITE = Object.freeze({
  ACTION_AUTEUR: 'action propre à l’auteur',
  INFORMATION_INSTITUTION: 'information sur une institution',
  ANNONCE_EVENEMENT: 'annonce d’un événement',
  DECLARATION: 'déclaration ou demande',
  RELAIS_PRESSE: 'relais de presse',
  PISTE_JUDICIAIRE: 'piste judiciaire',
});
/** Du plus faible au plus fort. Seuls les deux derniers permettent une rédaction ; aucun n'autorise une publication. */
export const PREUVES = Object.freeze({
  REPERAGE: 'repérage seulement : le texte lu est un résumé, l’original n’a pas été consulté',
  DECLARE_NON_AUTHENTIFIE: 'original lu, mais l’identité du compte n’est pas vérifiée au registre des acteurs',
  A_CORROBORER: 'affirmation sur un tiers ou une procédure : une source indépendante est nécessaire',
  SOURCE_PRIMAIRE: 'source primaire : l’auteur authentifié parle de sa propre action ou de sa propre position',
});
export const REDIGEABLES = new Set(['SOURCE_PRIMAIRE']);

const MOIS = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12 };
const iso = (a, m, j) => { const d = new Date(Date.UTC(a, m - 1, j)); return d.getUTCMonth() === m - 1 && d.getUTCDate() === j ? d.toISOString().slice(0, 10) : null; };
/** Dates ÉCRITES dans le texte. Sans année : celle qui place la date au plus près de la publication (« 6 janvier » lu le 28 décembre = l'année suivante). */
export function datesCitees(texte, publie_le = null) {
  const out = new Set(); const p = publie_le ? Date.parse(publie_le) : null;
  for (const m of plat(texte).matchAll(/\b(\d{1,2})(?:er)?\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?:\s+(20\d{2}))?\b/g)) {
    const j = Number(m[1]), mo = MOIS[m[2]];
    if (m[3]) { const d = iso(Number(m[3]), mo, j); if (d) out.add(d); continue; }
    if (p == null || Number.isNaN(p)) continue; // sans année ni date de publication : on ne devine pas
    const a = new Date(p).getUTCFullYear();
    const c = [a - 1, a, a + 1].map((x) => iso(x, mo, j)).filter(Boolean).sort((x, y) => Math.abs(Date.parse(x) - p) - Math.abs(Date.parse(y) - p));
    if (c[0]) out.add(c[0]);
  }
  return [...out].sort();
}

const PREMIERE = /\b(?:nous|notre|nos|je|j'|on|mon|ma|mes)\b|\bfier(?:\W?e)?(?:\W?s)?\b/;
const PARTICIPATION = /\b(?:particip\w+|etions|present(?:e|es|s)?|assist\w+|rencontr\w+|recu(?:e|es|s)?|s'associe|rejoi\w+|se constitu\w+|partie civile|avons (?:ecrit|saisi|demande|depose|remis)|a (?:ecrit|saisi|depose|remis)|lanc\w+)\b/;
const EVENEMENT = /\b(?:rassemblement|manifestation|marche|reunion|conference|operation|audience|proces|greve|rendez-vous|webinaire|seance|debat)\b/;
const APPEL = /\b(?:appel(?:le|lent|ons)?\b|rejoign\w+|venez|mobilis\w+|reunir|soutenez|signez|interpell\w+|pour (?:saisir|obtenir|demander))/;
const PROJET = /\b(?:projets?|souhait\w+|veut|voulons|voudrai\w+|plaid\w+|propos\w+|candidat\w*|ambition\w*|entend(?:ons)? (?:porter|creer|mettre)|envisag\w+|creer|creation)\b/;
const REALISE = /\b(?:a (?:ete )?(?:cree|lance|mis en place|saisi|adopte|decide|vote)e?s?|ont (?:saisi|adopte|cree|vote)|est (?:cree|en service|saisi)e?|premiere? (?:reunion|seance|observatoire))\b/;
const DEMANDE = /\b(?:demand\w+|exig\w+|reclam\w+|denonc\w+|estim\w+|inacceptable|plaid\w+|regrett\w+|salu\w+|soutien\w*|alert\w+|appel\w* a)\b/;
const phrases = (t) => String(t ?? '').split(/\n+|(?<=[.!?»…])\s+(?=[\p{Lu}«"“])/u).map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s.replace(/#\S+/g, '').trim().length >= 12);

/** ANNONCE | REALISE | INDETERMINE — à partir du texte ET des dates ; une date future à la publication n'est jamais « réalisée ». */
export function realisation(phrase, { dates = [], publie_le = null } = {}) {
  const t = plat(phrase);
  if (publie_le && dates.length && dates.every((d) => d > publie_le)) return 'ANNONCE';
  if (APPEL.test(t)) return 'ANNONCE';
  if (REALISE.test(t)) return 'REALISE';
  if (PROJET.test(t)) return 'ANNONCE';
  return 'INDETERMINE';
}

/**
 * @param {{ texte:string, publie_le?:string|null, auteur:string, identite_verifiee?:boolean, original_lu?:boolean, support?:'texte'|'image'|'video', extrait?:boolean, resume_de_tiers?:boolean }} p
 *   `original_lu: false` : le texte est un résumé (Muse) → REPÉRAGE, quel que soit son contenu.
 *   `support: 'video'` + `extrait: true` : la parole est propre à la personne, mais l'entretien complet reste à rechercher.
 * @returns {object[]} unités
 */
export function decomposer(p) {
  const unites = [];
  const primaire = !p.original_lu ? 'REPERAGE' : p.identite_verifiee ? 'SOURCE_PRIMAIRE' : 'DECLARE_NON_AUTHENTIFIE';
  const tiers = !p.original_lu ? 'REPERAGE' : 'A_CORROBORER';
  for (const s of phrases(p.texte)) {
    const t = plat(s.replace(/#\S+/g, ' ')).replace(/\bprojets? de loi\b/g, 'texte de loi'); // « projet de loi » n'est pas un projet de l'auteur
    const dates = datesCitees(s, p.publie_le);
    const etat = realisation(s, { dates, publie_le: p.publie_le });
    const institutions = INSTITUTIONS.filter((x) => x.re.test(t)).map((x) => x.id);
    // La saisine du Conseil constitutionnel est une étape LÉGISLATIVE : jamais une piste judiciaire.
    const presse = relaisPresse(s); const horsLoi = plat(s).replace(/\bsaisi\w*\b[^.;]{0,60}\bconseil constitutionnel\b|\bconseil constitutionnel\b[^.;]{0,60}\bsaisi\w*\b/g, ' '); const actesLus = actes(horsLoi);
    const limites = [];
    if (!p.original_lu) limites.push('texte lu : résumé de repérage — lire l’original avant toute rédaction');
    if (p.support === 'video' && p.extrait) limites.push('extrait vidéo : rechercher l’entretien complet ; ce qui précède et suit le propos n’est pas connu');
    if (dates.length && p.publie_le && !dates.includes(p.publie_le)) limites.push(`date de l’événement (${dates.join(', ')}) distincte de la date de publication (${p.publie_le})`);
    if (etat === 'ANNONCE') limites.push('annonce, appel ou projet : la réalisation n’est pas établie par cette publication');
    const pousser = (type, preuve, plus = []) => unites.push({ type, passage: s.slice(0, 300), dates_evenement: dates, realisation: etat, institutions, attribution: type === 'RELAIS_PRESSE' ? 'média cité par l’auteur' : p.auteur, preuve, redigeable: REDIGEABLES.has(preuve), limites: [...limites, ...plus] });

    if (presse) pousser('RELAIS_PRESSE', tiers, ['le fond appartient au média cité : retrouver et lire l’article']);
    // La mention d'un média ne retire pas à la personne sa propre parole (« invité de BFM, je plaide pour… ») : unité distincte, si la phrase est à la première personne.
    const propre = !presse || PREMIERE.test(t);
    const judiciaire = actesLus.length > 0 || /\bproces\b|\btribunal\b|\baudience\b|\bpartie civile\b/.test(t);
    if (judiciaire) pousser('PISTE_JUDICIAIRE', tiers, ['une publication sociale n’établit jamais une étape judiciaire']);
    if (propre && PARTICIPATION.test(t)) pousser('ACTION_AUTEUR', primaire);
    if (propre && EVENEMENT.test(t) && (dates.length || APPEL.test(t))) pousser('ANNONCE_EVENEMENT', primaire);
    if (propre && (DEMANDE.test(t) || PROJET.test(t) || APPEL.test(t))) pousser('DECLARATION', primaire);
    if (institutions.length) pousser('INFORMATION_INSTITUTION', tiers, ['ce que l’auteur dit d’une institution ne prouve ni sa décision ni sa mise en œuvre : chercher la source officielle']);
  }
  return unites;
}

/** Nature d'une démarche citée : un appel à saisir n'est pas une saisine. */
export function demarche(texte) {
  const t = plat(texte);
  if (!/\bsaisi\w*\b/.test(t)) return null;
  const faite = /\b(?:a|ont|avons|a ete|est|sont)\s+(?:ete\s+)?saisi(?:e|s|es)?\b/.test(t);
  const appel = /\b(?:pour|de|afin de|a)\s+(?:faire\s+)?saisir\b|\bappel\w*\b[^.]{0,80}\bsaisi\w*\b|\breunir\b[^.]{0,80}\bsaisi\w*\b/.test(t);
  return faite && !appel ? 'SAISINE_DECLAREE' : appel ? 'APPEL_A_SAISIR' : 'SAISINE_EVOQUEE';
}
