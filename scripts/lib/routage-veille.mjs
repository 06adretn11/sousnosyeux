// =====================================================================
// scripts/lib/routage-veille.mjs
//
// ROUTAGE PRUDENT des résultats de veille, puis regroupement en CLAIMS.
//
//   Le titre sert à décider où regarder.
//   La source sert à décider ce qui est vrai.
//
// Ce module ne lit QUE des métadonnées (titre, date de publication, média,
// domaine). Il ne produit jamais un fait, un état, une date d'événement
// ni une finalité. Sa seule sortie est une DIRECTION :
//
//   POTENTIAL_UPDATE                    un acte plausiblement nouveau est annoncé
//   CONTEXT_ONLY                        synthèse / politique publique / hors sujet
//   WRONG_SCOPE_CERTAIN                 l'objet du titre est ailleurs, explicitement
//   HISTORICAL_OR_ALREADY_KNOWN_CERTAIN antérieur à l'état connu, sans rien d'avancé
//   UNCERTAIN                           on ne sait pas — CONTINUE comme POTENTIAL_UPDATE
//
// Règle de conception : optimiser la PRÉCISION des exclusions, pas leur
// volume. Chaque exclusion exige des indices convergents ; au moindre
// doute le résultat continue. Les exclusions ne sont JAMAIS mémorisées
// (elles se recalculent, gratuitement, à chaque cycle) : une décision de
// routage fondée sur un titre ne doit pas devenir irrévocable.
//
// Ce n'est pas une ontologie judiciaire. Les « actes » ci-dessous servent
// uniquement à empêcher les confusions déjà observées :
//   RÉQUISITION ≠ VERDICT · AUDIENCE ≠ VERDICT
//   DEMANDE DE REMISE EN LIBERTÉ ≠ REMISE EN LIBERTÉ
//   COUR D'APPEL (juridiction) ≠ APPEL FORMÉ
// =====================================================================

export const ROUTAGE_VERSION = 'routage-veille-0.3.0';

export const ROUTES = Object.freeze([
  'POTENTIAL_UPDATE', 'CONTEXT_ONLY', 'WRONG_SCOPE_CERTAIN',
  'HISTORICAL_OR_ALREADY_KNOWN_CERTAIN', 'UNCERTAIN',
]);

import { STRUCTURES, FAITS, MINEURS } from './capteurs.mjs';

// ---------------------------------------------------------------------
// Normalisation
// ---------------------------------------------------------------------
export const aplat = (s) => String(s || '')
  .replace(/&amp;/g, '&')
  .toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[’‘`]/g, "'");

/** Texte de comparaison : sans accent, ponctuation → espace. */
export const mots = (s) => ' ' + aplat(s).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';

/** Retire le suffixe « - Média » ajouté par Google News. */
export const titreSansMedia = (t) => String(t || '')
  .replace(/&amp;/g, '&').replace(/\s+-\s+[^-]{2,50}$/, '').trim();

// ---------------------------------------------------------------------
// ACTES — lus dans le TITRE (routage) ou dans une CITATION (vérification
// de suffisance, après lecture de la source). Ordre = priorité du primaire.
// « stage » : avancement maximal que l'acte peut représenter.
// ---------------------------------------------------------------------
const ACTES = [
  // Un appel FORMÉ : acte d'interjection, jamais la seule juridiction.
  ['APPEL_FORME', 6,
    /\b(?:fai\w*|font|fera|feront|ont fait|a fait|interjet\w*)\s+(?:un\s+)?appel\b(?!\s+(?:a|aux|au|d'offres?|d'urgence|public|national)\b)|\bappel\s+(?:de|du|contre)\s+(?:la|le|cette)\s+(?:relaxe|condamnation|decision|jugement|peine)|\bse\s+pourvoi\w*|\bappel\s+(?:a|ont)\s+(?:ete\s+)?(?:forme|interjete|releve|depose)\w*/],
  // « classée sans suite » (féminin) et « non lieu » (sans trait d'union) n'étaient pas reconnus (audit du 21/11/2026).
  ['VERDICT_RELAXE', 5, /\b(?:relax\w*|acquitt\w*|non[- ]lieu|classe(?:e|es|s)? sans suite|classement sans suite)\b/],
  ['VERDICT_CONDAMNATION', 5, /\b(?:condamn\w*|ecop\w*|reclusion criminelle)\b/],
  // Deux actes distincts : la demande n'est pas la mesure.
  ['DEMANDE_LIBERTE', 3, /\bdemand\w*\s+(?:sa\s+|une\s+|de\s+|la\s+)?(?:remise en liberte|mise en liberte|liberation)\b/],
  ['REMISE_LIBERTE', 3, /\b(?:remise en liberte|remis(?:e|es)? en liberte|remettre en liberte|liberee?s?(?!\s+(?:de|d')\s*(?:ses|son|sa|leurs|la|l'|le|les|des|cette|ce)\b))\b/],
  ['REQUISITION', 4, /\b(?:requis|requise|requises|requiert|requisitions?|requisitoire|reclam\w+\s+\d+)\b/],
  ['DELIBERE', 4, /\b(?:delibere|rend sa decision|decision attendue|verdict attendu)\b/],
  ['RENVOI', 4, /\brenvoy\w*\s+(?:devant|au tribunal|en correctionnelle|aux assises)|\brenvoi\s+devant\b/],
  ['AUDIENCE', 4, /\b(?:proces|comparait|comparution|audience|juge(?:e|es|s)?\b(?:\s+pour|\s+a|\s+ce|\s+mardi|\s+lundi)|s'ouvre)\b/],
  ['MISE_EN_EXAMEN', 3, /\bmis(?:e|es)?\s+en\s+examen\b|\bmise\s+en\s+examen\b/],
  ['ECROU', 3, /\becroue?s?\b|\bdetention provisoire\b|\bplac\w+ en detention\b|\bmandat de depot\b/],
  ['INTERPELLATION', 2, /\bgarde a vue\b|\binterpell\w*|\bdefere\w*/],
  ['SUSPENSION', 2, /\bsuspendu\w*|\bsuspension\b|\becarte\w*|\blicenci\w*/],
  ['PLAINTE', 1, /\bplaintes?\b/],
  // Vocabulaire de la phase initiale : « soupçonné », « accusé », « visé par ».
  ['SOUPCON', 1, /\bsoupconn\w*|\bsuspect\w*|\baccus\w*|\bvise(?:e|es|s)? par\b/],
  ['ENQUETE', 2, /\benquete\b|\binformation judiciaire\b|\bjuge d'instruction\b/],
  // Juridiction seule : n'établit PAS un appel. Stage inconnu → ne jamais exclure.
  ['COUR_APPEL', null, /\bcour d'appel\b|\ben appel\b/],
  // « 3 ans de prison » sans « condamné » ni « requis » : verdict OU réquisitions.
  ['PEINE_NON_QUALIFIEE', null, /\b\d+\s+(?:ans?|mois)\s+de\s+prison\b|\bprison\s+(?:ferme|avec sursis)\b|\bans?\s+ferme\b/],
];
export const STAGE_ACTE = Object.fromEntries(ACTES.map(([a, s]) => [a, s]));
export const ACTES_REGEX = Object.fromEntries(ACTES.map(([a, , re]) => [a, re]));

/**
 * Actes énoncés dans un texte, du plus prioritaire au moins.
 * Un verdict dans le texte l'emporte sur une réquisition qui y est rappelée
 * (« relaxé alors que le parquet avait requis »).
 */
// ---------------------------------------------------------------------
// NÉGATION ET RAPPEL (audit du 21/11/2026). Un acte n'est « énoncé » que s'il est AFFIRMÉ et COURANT dans sa proposition :
//   « n'a pas été mis en examen », « présenté au juge sans mise en examen », « aucune mise en examen », « pas de condamnation »
//   → l'acte est NIÉ (jamais dans la liste) ;
//   « avait été mis en examen », « six mois après la mise en examen », « déjà condamné » → l'acte est RAPPELÉ : il date d'avant
//   l'article et n'établit rien de nouveau (jamais dans la liste).
// Portée : la négation ne couvre que la PROPOSITION qui la porte. Une virgule, « mais », « puis », « et a/est/ont… » ouvrent une
// proposition neuve (« n'a pas été condamné mais a été mis en examen » → mise en examen AFFIRMÉE). Seuls des mots-outils peuvent
// séparer la marque de négation de l'acte : « n'a pas contesté la condamnation » n'est PAS une négation de la condamnation.
// ---------------------------------------------------------------------
const FRONTIERE_PROPOSITION = /[.;:!?,]|\b(?:mais|puis|toutefois|cependant|alors que|tandis que|en revanche|et (?:a|ont|est|sont|va|vont)|et (?:l'|le |la |les )?\w+ (?:a|ont|est|sont|va|vont)|et (?:il|elle|ils|elles) \w+)\b/g;
const FILLER = "(?:(?:a|ont|eu|ete|etre|est|sont|placement|en|mise|examen|mandat|depot|remise|liberte|encore|finalement|toujours|donc|meme|fait|l'objet|d'une?|une?|la|le|les|des?|du|pas|ni|sa|son|ses|leur|aucun|aucune|formellement|officiellement|non plus|plutot)\\s+){0,5}";
const NEGATION_AVANT = new RegExp(`(?:\\bpas|\\bsans|\\baucune?s?|\\bjamais|\\bni|\\bnon|\\bnul(?:le)?)\\s+${FILLER}$`);
// Incises courtes qui ne changent pas le sujet : « n'a pas, pour l'instant, été mis en examen » reste UNE proposition.
const INCISE = /,\s*(?:pour l'instant|pour le moment|a ce stade|a ce jour|dans un premier temps|a priori|pour autant|officiellement|formellement|en l'etat|toutefois|d'ailleurs)\s*,/g;
// Négation par le clitique « ne / n' » suivi de pas / jamais / plus avant l'acte, quels que soient les mots intercalés (même proposition, 80 caractères) :
// « n'a pas été formellement mis en examen », « ne sera pas placé en garde à vue », « de ne pas le placer en garde à vue », « n'a pas ordonné sa remise en liberté ».
const NEG_CLITIQUE = /(?:\bn'|\bne\s)(?:[a-z']+\s+){0,3}(?:pas|jamais|plus|point|guere)\b/;
// Un verbe de parole ou d'attitude entre la négation et l'acte nie le COMMENTAIRE, pas l'acte : « n'a pas souhaité commenter sa mise en examen », « n'a pas contesté la mise en examen »,
// « ne conteste pas sa mise en examen mais nie les faits » → la mise en examen a bien eu lieu.
const ATTITUDE = /\b(?:comment\w*|contest\w*|nie|nier|nient|niee|souhait\w*|regrett\w*|confirm\w*|evoqu\w*|oppos\w*|reconna\w*|dement\w*|discut\w*|critiqu\w*|reproch\w*)\b/;
/** Un verbe de parole ou d'attitude figure-t-il APRÈS le dernier « ne / n' » de la proposition (« ne conteste pas sa mise en examen ») ? */
function attitudeApresClitique(avant) {
  let idx = -1;
  for (const m of avant.matchAll(/\bn'|\bne\s/g)) idx = m.index;
  return idx >= 0 && ATTITUDE.test(avant.slice(idx));
}
// Sujet négatif : « Aucun des deux hommes n'a été mis en examen », « Personne n'a été placé… », « Ni l'un ni l'autre n'ont été… ».
const NEG_SUJET = /\b(?:aucun\w*|nul(?:le)?|ni)\b[^.;:!?]{0,40}?(?:\bn'|\bne\s)|\bpersonne\s+(?:n'|ne\s)/;
// Refus, rejet, renonciation, requête ou demande : l'acte est VOULU, REFUSÉ ou REQUIS, jamais constaté (« a refusé de le placer en détention provisoire »,
// « a requis son placement en détention », « renonce à faire appel », « plutôt qu'en détention provisoire »). Ni affirmé ni rappelé.
const ECARTEMENT = /\b(?:refus\w*|rejet\w*|ecart\w*|renonc\w*|abandonn\w*|requis\w*|requer\w*|souhait\w*|intention|entend\w*|pas question|pourr\w+|peut|peuvent|droit de|possibilite|delai pour)\b|\bplutot qu|\b(?:a|ont|avait|va|vont)\s+(?:\w+\s+)?demand\w*|\bdemand(?:ent|era\w*|ant)\b/;
/** Négation par clitique ou sujet négatif, sauf si un verbe de parole ou d'attitude s'intercale (le commentaire est nié, pas l'acte). */
function nieParClitique(avant) {
  for (const re of [NEG_CLITIQUE, NEG_SUJET]) {
    const m = re.exec(avant);
    if (m && !ATTITUDE.test(avant.slice(m.index))) return true;
  }
  return false;
}
// Actes dont la négation / l'écartement se lit sur le clitique ou le refus qui précède (participes d'une mesure à l'égard d'une personne).
const CODES_MESURE = new Set(['MISE_EN_EXAMEN', 'ECROU', 'INTERPELLATION', 'REMISE_LIBERTE', 'APPEL_FORME', 'PRESENTATION']);
// « avait + participe » ne rappelle PAS un fait ancien quand il est rapporté au plus-que-parfait d'un discours du jour
// (« Le parquet a indiqué que l'animateur avait été mis en examen jeudi ») : verbe de report dans la proposition, ou jour de semaine écrit juste après.
const REPORT = /\b(?:indiqu\w*|precis\w*|annonc\w*|confirm\w*|declar\w*|explic\w*|affirm\w*|assur\w*|fait savoir|selon|d'apres)\b/;
const JOUR_RECENT_APRES = /^\W*(?:\w+\s+){0,4}?(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|hier|aujourd'hui|ce matin|ce soir|cette nuit)\b/;
// « après la relaxe » SEUL n'est pas un rappel : un titre de réaction du lendemain parle de la décision du jour. Seules les marques
// d'ancienneté explicites rappellent : plus-que-parfait, « déjà », durée écoulée (« six mois après »), « depuis sa/la ».
const RAPPEL_AVANT = new RegExp("(?:\\b(?:avait|avaient)\\s+(?:deja\\s+)?(?:ete\\s+)?(?:[a-z']+\\s+){0,2}|\\bdeja\\s+(?:ete\\s+)?|\\bdepuis\\s+(?:la\\s+|sa\\s+|son\\s+|leur\\s+)|\\b(?:mois|semaines?|jours?|ans?)\\s+apres\\s+(?:l'|la\\s+|sa\\s+|son\\s+)?)$");
const PLUS_QUE_PARFAIT = /\b(?:avait|avaient)\s+(?:deja\s+)?(?:ete\s+)?(?:[a-z']+\s+){0,2}$/;
/** Ce qui, dans SA proposition, précède l'occurrence (borné à 80 caractères). */
function avantDansProposition(t, indice) {
  const debut = t.slice(Math.max(0, indice - 80), indice).replace(INCISE, ' ');
  let coupe = 0;
  for (const m of debut.matchAll(FRONTIERE_PROPOSITION)) coupe = m.index + m[0].length;
  return debut.slice(coupe).replace(/\s+/g, ' ');
}
const global = (re) => new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
/**
 * Polarité de chaque occurrence d'un acte : au moins une occurrence AFFIRMÉE et COURANTE suffit.
 * `nie` : négation (la phrase dit que l'acte n'a PAS eu lieu) ; `ecarte` : refusé / requis / demandé / abandonné (ni fait, ni nié) ; `rappele` : acte ancien.
 */
export function polarites(re, t, code = null) {
  const p = { affirme: false, nie: false, rappele: false, ecarte: false };
  for (const m of t.matchAll(global(re))) {
    const avant = avantDansProposition(t, m.index);
    const mesure = CODES_MESURE.has(code);
    if ((NEGATION_AVANT.test(avant) && !(mesure && attitudeApresClitique(avant))) || (mesure && nieParClitique(avant))) p.nie = true;
    else if (mesure && ECARTEMENT.test(avant)) p.ecarte = true;
    // Une DEMANDE passée (« avait fait une demande de remise en liberté ») reste énoncée : le rappel ne s'applique qu'aux actes de procédure.
    else if (code !== 'DEMANDE_LIBERTE' && RAPPEL_AVANT.test(avant) && !(PLUS_QUE_PARFAIT.test(avant) && (REPORT.test(avant) || JOUR_RECENT_APRES.test(t.slice(m.index + m[0].length, m.index + m[0].length + 60))))) p.rappele = true;
    else p.affirme = true;
  }
  return p;
}
/** Détail pour l'audit et les tests : actes affirmés, niés (et jamais affirmés), rappelés (et jamais affirmés). */
export function actesDetail(texte) {
  const t = aplat(texte);
  // demande ≠ mesure, comme dans actes() : « pour demander sa remise en liberté » n'est PAS une remise en liberté (faux fait trouvé à la revue du 23/11/2026).
  const sansDemande = t.replace(/\bdemand\w*\s+(?:sa\s+|une\s+|de\s+|la\s+)?(?:remise en liberte|mise en liberte|liberation)\b/g, ' ');
  const out = { affirmes: [], nies: [], rappeles: [], ecartes: [] };
  for (const [a, , re] of ACTES) {
    const p = polarites(re, a === 'REMISE_LIBERTE' ? sansDemande : t, a);
    if (p.affirme) out.affirmes.push(a); else if (p.nie) out.nies.push(a); else if (p.ecarte) out.ecartes.push(a); else if (p.rappele) out.rappeles.push(a);
  }
  return out;
}
export function actes(texte) {
  const t = aplat(texte);
  // demande ≠ mesure : « demande sa remise en liberté » n'est pas une remise en liberté. On retire les
  // DEMANDES avant de chercher la MESURE, au lieu de supprimer la mesure dès qu'une demande est citée :
  // un corps qui rappelle la demande ET rapporte la mesure (Vic-la-Gardiole : « accepté de remettre en
  // liberté ») énonce bien les deux.
  const sansDemande = t.replace(/\bdemand\w*\s+(?:sa\s+|une\s+|de\s+|la\s+)?(?:remise en liberte|mise en liberte|liberation)\b/g, ' ');
  const trouves = ACTES.filter(([a, , re]) => polarites(re, a === 'REMISE_LIBERTE' ? sansDemande : t, a).affirme).map(([a]) => a);
  const set = new Set(trouves);
  // La peine chiffrée n'est qualifiée que par le verbe qui l'accompagne.
  if (set.has('REQUISITION') || set.has('VERDICT_CONDAMNATION') || set.has('VERDICT_RELAXE')) set.delete('PEINE_NON_QUALIFIEE');
  // Réquisitions rappelées dans un titre de verdict : le verdict est l'information.
  if (set.has('REQUISITION') && (set.has('VERDICT_CONDAMNATION') || set.has('VERDICT_RELAXE'))) set.delete('REQUISITION');
  // RENVOI est plus précis qu'AUDIENCE.
  if (set.has('RENVOI')) set.delete('AUDIENCE');
  return ACTES.map(([a]) => a).filter((a) => set.has(a));
}

/** Acte principal : le premier de la liste de priorité, sinon null. */
export const acteprimaire = (liste) => (liste.length ? liste[0] : null);

// ---------------------------------------------------------------------
// État courant → avancement (comparaison de stade UNIQUEMENT)
// ---------------------------------------------------------------------
export const STADE_ETAT = {
  'à qualifier': 0, plainte: 1, 'enquête': 2, 'mise en examen': 3, 'procès': 4,
  'condamnation non définitive': 5, 'relaxe / non-lieu / classement': 5,
  'condamnation définitive': 6,
};

/** Un état cible plus en arrière que l'état courant. Relaxe et condamnation : même rang. */
export function estRegression(courant, cible) {
  const a = STADE_ETAT[courant], b = STADE_ETAT[cible];
  return a !== undefined && b !== undefined && b < a;
}

// ---------------------------------------------------------------------
// Boosters de recherche par état courant — JAMAIS une liste fermée :
// la veille exécute toujours, en plus, la requête ouverte.
// ---------------------------------------------------------------------
export const BOOSTERS = {
  plainte: ['enquête', 'garde à vue', 'mis en examen', 'classement sans suite', 'interpellé'],
  'enquête': ['mis en examen', 'garde à vue', 'renvoyé', 'procès', 'non-lieu', 'classement sans suite'],
  'mise en examen': ['non-lieu', 'renvoyé', 'procès', 'tribunal correctionnel', 'cour d\'assises', 'remise en liberté', 'contrôle judiciaire'],
  'procès': ['condamné', 'relaxé', 'délibéré', 'verdict', 'jugement', 'requis', 'appel'],
  'condamnation non définitive': ['appel', 'fait appel', 'cour d\'appel', 'cassation', 'condamnation confirmée', 'définitive'],
  'relaxe / non-lieu / classement': ['appel', 'fait appel', 'parquet', 'cour d\'appel', 'cassation', 'nouvelle plainte', 'réouverture'],
  'condamnation définitive': ['incarcéré', 'libéré', 'FIJAIS', 'détention'],
  'à qualifier': ['enquête', 'plainte', 'mis en examen', 'condamné', 'procès'],
};

// ---------------------------------------------------------------------
// Contexte de routage (construit une fois par cycle)
// ---------------------------------------------------------------------
const GENERIQUES = new Set(['ecole', 'maternelle', 'elementaire', 'primaire', 'college', 'lycee', 'creche',
  'institution', 'centre', 'loisirs', 'groupe', 'scolaire', 'prive', 'publique', 'public',
  'de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'sur', 'aux', 'au', 'multi', 'accueil', 'micro',
  'halte', 'garderie', 'jardin', 'enfants', 'notre', 'dame', 'sacre', 'coeur']);
const STOP_LOCALITES = new Set(['plaisir', 'rue', 'ham', 'albert', 'lens', 'nord', 'somme', 'gap', 'pau', 'vie',
  'sens', 'mars', 'saint', 'chauny', 'roye', 'creil', 'laon', 'melun', 'dax']);

/** Racine de commune : « Paris 11e » → « paris ». */
// L'ARTICLE d'une commune n'en fait pas partie pour la recherche : la presse écrit « AU Perreux-sur-Marne », « AUX Mureaux », « DU Mans ». Audit du 28/11/2026 (FR-2026-0148) :
// avec l'article, aucun titre « Au Perreux-sur-Marne, … » ne passait le filtre de repli. Le reste du nom suffit (l'établissement reste exigé ailleurs).
export const racineCommune = (c) => aplat(c).replace(/\s*\d+\s*(?:er|e|eme)?\s*$/, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(?:les?|la|l) (?=\S{4})/, '');

/** Jetons distinctifs d'un nom d'établissement. */
export function jetonsEtab(nom, { saint = false } = {}) {
  // « saint » ne désigne rien seul (Saint-Valery ≠ Saint-Dominique) : gardé pour
  // les PHRASES distinctives, écarté des jetons isolés.
  return aplat(nom).split(/[^a-z0-9]+/)
    .filter((j) => j.length >= 4 && !GENERIQUES.has(j) && (saint || !/^sainte?$/.test(j)));
}

/** Grandes villes ajoutées au gazetteer — jamais la seule source de « ailleurs ». */
const VILLES = ['paris', 'lyon', 'marseille', 'toulouse', 'nice', 'nantes', 'montpellier', 'strasbourg', 'bordeaux',
  'lille', 'rennes', 'reims', 'toulon', 'grenoble', 'dijon', 'angers', 'nimes', 'villeurbanne', 'clermont-ferrand',
  'le mans', 'aix-en-provence', 'brest', 'tours', 'amiens', 'limoges', 'perpignan', 'metz', 'besancon', 'orleans',
  'rouen', 'mulhouse', 'caen', 'nancy', 'avignon', 'poitiers', 'versailles', 'cannes', 'ajaccio', 'bayonne',
  'saint-denis', 'saint-etienne', 'nanterre', 'creteil', 'bobigny', 'evry', 'pontoise', 'la rochelle', 'valence'];

/**
 * @param {object} p
 * @param {Array}  p.fiches            toutes les affaires (case_id, etablissement, commune)
 * @param {Array}  p.etablissements    lignes de case_establishments
 * @param {Map}    p.derniereSource    case_id → 'YYYY-MM-DD' (source la plus récente connue)
 * @param {Array}  p.evenements        lignes de case_events
 */
export function construireContexte({ fiches, etablissements = [], derniereSource = new Map(), evenements = [] }) {
  const propres = new Map();
  const ajouter = (case_id, nom, commune) => {
    if (!propres.has(case_id)) propres.set(case_id, { phrases: new Set(), jetons: new Set(), communes: new Set() });
    const p = propres.get(case_id);
    const j = jetonsEtab(nom);
    const ph = jetonsEtab(nom, { saint: true });
    if (ph.length) p.phrases.add(' ' + ph.join(' ') + ' ');
    j.forEach((x) => p.jetons.add(x));
    if (commune) p.communes.add(racineCommune(commune));
  };
  for (const f of fiches) ajouter(f.case_id, f.etablissement, f.commune);
  for (const e of etablissements) ajouter(e.case_id, e.etablissement, e.commune);

  const gazetteer = new Set(VILLES.map((v) => v.replace(/-/g, " ")));
  for (const f of fiches) { const r = racineCommune(f.commune); if (r.length >= 5) gazetteer.add(r); }
  STOP_LOCALITES.forEach((s) => gazetteer.delete(s));

  // Tous les établissements connus (phrase distinctive → cases concernés).
  const etabs = new Map();
  for (const [case_id, p] of propres) {
    for (const ph of p.phrases) {
      if (ph.trim().length < 5) continue;
      if (!etabs.has(ph)) etabs.set(ph, new Set());
      etabs.get(ph).add(case_id);
    }
  }
  // La chronologie connue inclut les événements VALIDÉS, pas seulement les sources citées :
  // un verdict validé le 10/07 date l'état même si aucune source n'est datée de ce jour.
  const derniere = new Map(derniereSource);
  for (const e of evenements) {
    if (!e.event_date) continue;
    const d = String(e.event_date).slice(0, 10);
    if (!derniere.get(e.case_id) || d > derniere.get(e.case_id)) derniere.set(e.case_id, d);
  }
  return { propres, gazetteer, etabs, derniereSource: derniere, evenements };
}

// ---------------------------------------------------------------------
// Lexiques de contexte
// ---------------------------------------------------------------------
// Synthèses, politiques publiques, dossiers thématiques : ne portent pas
// UN fait sur UNE affaire. Exclusion posée seulement si le titre ne nomme
// aucun élément propre à l'affaire.
const RE_CONTEXTE = /\b(?:plan d'action|que contient|campagne municipale|ou en est[- ]on|on fait le point|toutes les enquetes|que revele|scandale du periscolaire|cinq proces|procedures? programmee?s?|proces deja programmes|informations judiciaires|la crise enflamme|tourne? dans les ecoles|restaurer la confiance|temoignages? -)/;
// Hors sujet judiciaire : sujet positivement identifié comme autre chose.
const RE_HORS_SUJET = /\b(?:pollution|mercure|amiante|travaux|incendie|greve|carte scolaire|menu|kermesse|fermeture de classe|rentree scolaire)\b/;
// Une juridiction ou une institution qui précède une localité : la localité
// n'est PAS l'endroit des faits (« cour d'appel de Montpellier »).
const RE_INSTITUTION_AVANT = /(?:cour d'appel|cour d'assises|tribunal(?: judiciaire| correctionnel| administratif)?|parquet|procureur(?:e)?|juge(?:s)?|rectorat|academie|prefecture|conseil|mairie|ville|barreau|avocat(?:e)?s?)\s+(?:de|du|d'|des)\s*$|(?:pres|proche|environs|banlieue|peripherie|region|agglomeration|portes)\s+(?:de|du|d'|des)\s*$/;

// Mots du dossier que les lexiques du capteur ne portent pas (« Scandale dans une maternelle à Paris »).
const VOCAB_DOSSIER = ['maternelle', 'scandale', 'affaire', 'scolaire', 'ecole', 'college', 'lycee', 'proviseur', 'professeur',
  'surveillant', 'parent', 'abus', 'sexuel', 'pedo', 'periscolaire', 'creche'];
const ROMAINS_ARR = { 1: 'i', 2: 'ii', 3: 'iii', 4: 'iv', 5: 'v', 6: 'vi', 7: 'vii', 8: 'viii', 9: 'ix', 10: 'x', 11: 'xi',
  12: 'xii', 13: 'xiii', 14: 'xiv', 15: 'xv', 16: 'xvi', 17: 'xvii', 18: 'xviii', 19: 'xix', 20: 'xx' };
const RE_REFERENCE =/\b(?:apres|aussi|comme|depuis|contrairement|similaire|lie|liee|echo)\b/;
// Un titre de synthèse qui porte un acte décisif peut porter la nouvelle : il continue.
const ACTES_DECISIFS = new Set(['APPEL_FORME', 'VERDICT_RELAXE', 'VERDICT_CONDAMNATION', 'MISE_EN_EXAMEN', 'ECROU', 'REMISE_LIBERTE', 'PEINE_NON_QUALIFIEE']);
const contient = (txtMots, phrase) => txtMots.includes(phrase);

// ---------------------------------------------------------------------
// ROUTEUR
// ---------------------------------------------------------------------
/**
 * @param {object} o
 * @param {string} o.titre       titre brut Google News
 * @param {string} [o.published] 'YYYY-MM-DD' (date de la SOURCE, jamais celle de l'événement)
 * @param {object} o.fiche       { case_id, statut_judiciaire, ... }
 * @param {object} o.ctx         construireContexte()
 * @returns {{route:string, regle:string|null, actes:string[], primaire:string|null, raisons:string[]}}
 */
export function router({ titre, published = null, fiche, ctx }) {
  const t = titreSansMedia(titre);
  const tm = mots(t);
  const brut = aplat(t);
  const liste = actes(t);
  const primaire = acteprimaire(liste);
  const propre = ctx.propres.get(fiche.case_id) || { phrases: new Set(), jetons: new Set(), communes: new Set() };

  const nommeMonEtab = [...propre.jetons].some((j) => contient(tm, ' ' + j + ' '))
    || [...propre.phrases].some((ph) => contient(tm, ph));
  const nommeMaCommune = [...propre.communes].some((c) => c && contient(tm, ' ' + c + ' '));
  // Pour une ville à arrondissements, « Paris » ne désigne pas MON arrondissement :
  // sans cela, aucun établissement parisien ne pourrait jamais être « ailleurs » d'un autre.
  const arr = /(\d{1,2})\s*(?:er|e|eme|ème)?\s*$/i.exec(String(fiche.commune || ''));
  const nommeMonArrondissement = arr
    ? nommeMaCommune && new RegExp(
      `(?: ${arr[1]}(?:er|e|eme)? (?:arrondissement|arr) | ${ROMAINS_ARR[Number(arr[1])] || '#'}(?:er|e|eme)? arrondissement | ${arr[1]}(?:er|e|eme)? )`).test(tm)
    : nommeMaCommune;

  const sortie = (route, regle, raisons = []) => ({ route, regle, actes: liste, primaire, raisons });

  // --- W1 · localité explicitement AILLEURS --------------------------------
  // Le titre nomme une localité connue qui n'est pas la nôtre, sans nommer ni
  // notre commune ni notre établissement, et sans que la localité soit
  // introduite par une juridiction/institution (« cour d'appel de X »).
  // Une localité à côté d'un acte judiciaire est souvent celle du TRIBUNAL, pas des
  // faits (« jugé à Rouen », affaire de Saint-Valery) : dans ce cas on continue.
  // Seuls les actes d'avant procès (soupçon, plainte, enquête, GAV, suspension) laissent
  // penser que la localité est celle des FAITS ; un acte de tribunal la rend ambiguë.
  if (!nommeMonEtab && !nommeMaCommune
      && liste.every((a) => ['SOUPCON', 'PLAINTE', 'ENQUETE', 'INTERPELLATION', 'SUSPENSION'].includes(a))) {
    const ailleurs = [];
    for (const loc of ctx.gazetteer) {
      if ([...propre.communes].includes(loc)) continue;
      const re = new RegExp(`(?<![a-z0-9])${loc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`);
      const m = re.exec(brut.replace(/-/g, ' ').replace(/'/g, "' "));
      if (!m) continue;
      const avant = brut.replace(/-/g, ' ').replace(/'/g, "' ").slice(Math.max(0, m.index - 40), m.index);
      if (RE_INSTITUTION_AVANT.test(avant)) continue;
      ailleurs.push(loc);
    }
    if (ailleurs.length === 1) {
      return sortie('WRONG_SCOPE_CERTAIN', 'W1_AUTRE_LOCALITE',
        [`le titre situe les faits à « ${ailleurs[0]} » ; ni notre commune ni notre établissement ne sont nommés`]);
    }
  }

  // --- W2 · un AUTRE établissement connu est nommé, pas le nôtre -----------
  // « Affaire Bétharram », « après Bétharram » citent un autre dossier en RÉFÉRENCE :
  // seul un établissement désigné comme tel (« l'école X ») compte, et jamais
  // quand notre commune est nommée ou qu'une marque de référence est présente.
  if (!nommeMonEtab && !nommeMonArrondissement && !RE_CONTEXTE.test(brut) && !RE_REFERENCE.test(brut)) {
    const autres = [];
    for (const [ph, ids] of ctx.etabs) {
      if (ids.has(fiche.case_id)) continue;
      if (!contient(tm, ph)) continue;
      const echap = ph.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`(?:ecole|college|lycee|creche|institution|maternelle)\\s+(?:\\w+\\s+){0,2}${echap}`).test(tm)) autres.push(ph.trim());
    }
    if (autres.length >= 1) {
      return sortie('WRONG_SCOPE_CERTAIN', 'W2_AUTRE_ETABLISSEMENT',
        [`le titre nomme « ${autres.join(' / ')} », établissement d'une autre affaire, et pas le nôtre`]);
    }
  }

  // --- C · contexte : synthèse, politique publique, hors sujet -------------
  if (!nommeMonEtab) {
    if (RE_CONTEXTE.test(brut) && !ACTES_DECISIFS.has(primaire)) return sortie('CONTEXT_ONLY', 'C1_SYNTHESE', ['titre de synthèse ou de politique publique, aucun élément propre à l\'affaire']);
    if (RE_HORS_SUJET.test(brut) && !liste.length) return sortie('CONTEXT_ONLY', 'C2_HORS_SUJET', ['sujet identifié comme non judiciaire']);
  } else if (RE_HORS_SUJET.test(brut) && !liste.length) {
    return sortie('CONTEXT_ONLY', 'C2_HORS_SUJET', ['sujet identifié comme non judiciaire']);
  }

  // Sans aucun mot du dossier (structure, fait, mineur, acte), sans notre établissement,
  // assez long pour ne pas être un titre dégénéré (« Sainte-Rose - lequotidien.re » doit
  // CONTINUER : c'est un cas de lecture humaine) : un club de foot, un menu de restaurant.
  if (!nommeMonEtab && liste.length === 0 && t.split(/\s+/).length >= 5
      && ![...STRUCTURES, ...FAITS, ...MINEURS, ...VOCAB_DOSSIER].some((m) => brut.includes(m))) {
    return sortie('CONTEXT_ONLY', 'C3_SANS_VOCABULAIRE_DU_DOSSIER',
      ['aucun mot de structure, de fait, de mineur ni d\'acte ; notre établissement n\'est pas nommé']);
  }

  // --- H · historique certain ---------------------------------------------
  // Tous les actes du titre sont d'un stade STRICTEMENT antérieur à l'état
  // courant, aucun acte de stade inconnu, aucun mot « appel/cassation », et
  // la date de la source est antérieure à la source connue la plus récente.
  // La date seule ne suffit JAMAIS : sans acte reconnu, le résultat continue.
  const stadeEtat = STADE_ETAT[fiche.statut_judiciaire];
  const derniere = ctx.derniereSource.get(fiche.case_id) || null;
  if (liste.length && stadeEtat !== undefined && published && derniere && published < derniere
      && !/\bappel\b|\bcassation\b|\bsuites?\b|\bapres\b|\bnouvel\w*|\bnouveau\b|\bfinalement\b|\bdeja\b/.test(brut)) {
    const stades = liste.map((a) => STAGE_ACTE[a]);
    if (stades.every((s) => s !== null && s < stadeEtat)) {
      return sortie('HISTORICAL_OR_ALREADY_KNOWN_CERTAIN', 'H1_STADE_ANTERIEUR',
        [`actes ${liste.join('+')} de stade < « ${fiche.statut_judiciaire} » ; source du ${published} antérieure à la source connue du ${derniere}`]);
    }
  }

  // --- avancé ou inconnu ---------------------------------------------------
  const avance = liste.some((a) => STAGE_ACTE[a] === null || stadeEtat === undefined || STAGE_ACTE[a] >= stadeEtat);
  return avance
    ? sortie('POTENTIAL_UPDATE', 'P1_ACTE_AVANCE', [`acte(s) ${liste.join('+')} de stade ≥ état courant`])
    : sortie('UNCERTAIN', 'U1_SANS_ACTE', liste.length ? ['actes de stade antérieur mais chronologie non établie'] : ['aucun acte reconnu dans le titre']);
}

// ---------------------------------------------------------------------
// CLAIMS — regroupement prudent
// ---------------------------------------------------------------------
const JOUR = 864e5;
const ecartJours = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / JOUR;

/**
 * Regroupe les résultats d'UNE affaire en claims candidats.
 *
 * Deux résultats convergent seulement s'ils portent LE MÊME acte principal
 * et sont publiés à moins de `fenetre` jours l'un de l'autre (chaînage).
 * Deux actes différents ne fusionnent jamais, même le même jour (la
 * relaxe du 07/07 et l'appel du 08/07 sont deux claims). Un résultat sans
 * acte reconnu reste seul. Regrouper ne valide rien : cela réduit le nombre
 * de recherches de preuve.
 *
 * @param {Array} items  { titre, published, media, cle, route, actes, primaire }
 * @returns {Array} claims { acte, items[], debut, fin, cle_claim }
 */
export function clusteriser(items, { fenetre = 5 } = {}) {
  const parActe = new Map();
  const claims = [];
  for (const it of items) {
    const acte = it.primaire || null;
    if (!acte) {
      claims.push({ acte: 'NON_QUALIFIE', items: [it], debut: it.published, fin: it.published });
      continue;
    }
    if (!parActe.has(acte)) parActe.set(acte, []);
    parActe.get(acte).push(it);
  }
  for (const [acte, liste] of parActe) {
    liste.sort((x, y) => String(x.published || '').localeCompare(String(y.published || '')));
    let courant = null;
    for (const it of liste) {
      if (courant && it.published && courant.fin && ecartJours(it.published, courant.fin) <= fenetre) {
        courant.items.push(it); courant.fin = it.published;
      } else {
        courant = { acte, items: [it], debut: it.published, fin: it.published };
        claims.push(courant);
      }
    }
  }
  return claims;
}

/** Clé de mémoire d'un claim : (affaire, acte, fenêtre de dates). */
export const cleClaim = (case_id, c) => `claim|${case_id}|${c.acte}|${c.debut || 'nd'}|${c.fin || 'nd'}`;

/** Lit une clé de claim mémorisée. */
export function lireCleClaim(s) {
  const m = /^claim\|([^|]+)\|([^|]+)\|([^|]+)\|([^|]+)(?:\|([A-Z_]+))?(?:\|(routage-veille-[\d.]+))?$/.exec(s || '');
  return m ? { case_id: m[1], acte: m[2], debut: m[3], fin: m[4], verdict: m[5] || null, version: m[6] || null } : null;
}
/** Version de routage a ≥ b (« routage-veille-0.3.0 ») ; une mémoire sans version est antérieure à toutes. */
export const versionAuMoins = (a, b) => !!a && String(a).localeCompare(String(b), 'en', { numeric: true }) >= 0;

/**
 * Un claim MÉMORISÉ (même acte, fenêtre recouvrante) fait-il écran au claim courant ?
 *   · ETABLI, DEPASSE, REVIEW_REQUIRED… : oui (la décision ou l'arbitrage en attente ne se refait pas).
 *   · SANS_PREUVE : oui, SAUF si le claim courant porte un article publié le jour du dernier essai ou après — une matière NOUVELLE.
 * Audit du 28/11/2026 (FR-2026-0148) : l'essai du 27/11 16:59 n'avait aucune page lisible ; la reprise d'Actu.fr du même jour, arrivée ensuite, restait masquée
 * 7 jours par ce verdict. Borné : le lendemain, le nouvel essai devient la référence et le même article ne relance plus rien. Sans article nouveau, l'expiration
 * de 7 jours reste la voie ordinaire de réexamen.
 * RÉEXAMEN CIBLÉ APRÈS CORRECTION (`exigeVersion`) : quand un filtre ou une extraction a été corrigé pour CETTE affaire (data/reexamens-cibles.json, versionné, motivé),
 * un verdict SANS_PREUVE écrit par un routage ANTÉRIEUR à la correction (mémoire sans version, ou de version inférieure) ne fait plus écran, quelle que soit la date de
 * l'article. Une seule fois : l'essai suivant, écrit par le routage corrigé (il porte sa version), redevient la référence. La frontière est le CODE déployé, pas une date.
 * Les autres affaires et les 554 claims mémorisés ne sont pas touchés ; ETABLI / REVIEW_REQUIRED jamais.
 */
export function memoireFaitEcran(memo, claim, { exigeVersion = null } = {}) {
  if (memo.verdict !== 'SANS_PREUVE' || !memo.vu_le) return true;
  if (exigeVersion && !versionAuMoins(memo.version, exigeVersion)) return false;
  const jour = String(memo.vu_le instanceof Date ? memo.vu_le.toISOString() : memo.vu_le).slice(0, 10);
  return !(claim.items || []).some((i) => i.published && String(i.published).slice(0, 10) >= jour);
}

// ---------------------------------------------------------------------
// Claim déjà établi ? (mémoire éditoriale : case_events validés)
// ---------------------------------------------------------------------
const TYPE_EVENT = {
  APPEL_FORME: ['voie_de_recours'],
  VERDICT_CONDAMNATION: ['décision'], VERDICT_RELAXE: ['décision'],
  MISE_EN_EXAMEN: ['mise_en_examen'], ECROU: ['mise_en_examen', 'mesure_procédurale'],
  REMISE_LIBERTE: ['mesure_procédurale'], DEMANDE_LIBERTE: ['mesure_procédurale'],
  INTERPELLATION: ['garde_à_vue'], SUSPENSION: ['suspension'],
  PLAINTE: ['plainte'], ENQUETE: ['enquête'], AUDIENCE: ['audience'], RENVOI: ['audience'],
  REQUISITION: ['audience'], DELIBERE: ['délibéré'],
};
const STATUT_ACTE = { VERDICT_CONDAMNATION: /^condamnation/, VERDICT_RELAXE: /^relaxe/ };

/**
 * Un événement validé correspond-il au claim ? Même affaire, même type
 * d'acte (et même issue pour un verdict), date de l'événement dans la
 * fenêtre du claim ± 7 jours ; un événement SANS date correspond par le
 * seul type (limite documentée : POC-09, appel « ce mercredi »).
 */
export function claimDejaEtabli({ case_id, claim, evenements }) {
  const types = TYPE_EVENT[claim.acte];
  if (!types) return null;
  const reStatut = STATUT_ACTE[claim.acte];
  for (const e of evenements) {
    if (e.case_id !== case_id || !types.includes(e.event_type)) continue;
    if (reStatut && !reStatut.test(e.statut_apres || '')) continue;
    if (!e.event_date) return e;
    const d = String(e.event_date).slice(0, 10);
    const lo = claim.debut ? Date.parse(claim.debut) - 7 * JOUR : -Infinity;
    const hi = claim.fin ? Date.parse(claim.fin) + 7 * JOUR : Infinity;
    if (Date.parse(d) >= lo && Date.parse(d) <= hi) return e;
  }
  return null;
}

// ---------------------------------------------------------------------
// Requêtes
// ---------------------------------------------------------------------
/**
 * Requêtes de VEILLE pour une affaire : une requête « en avant » (boosters
 * de l'état courant) ET une requête ouverte. Les boosters orientent, ils ne
 * bornent jamais : la requête ouverte tourne toujours.
 * Le rôle n'entre pas dans la requête en avant : il la rétrécissait
 * (mesuré sur Titon : « animateur » écartait des titres d'appel qui ne le
 * nomment pas).
 */
/** Un LIBELLÉ générique (« Structures périscolaires de Morigny-Champigny ») n'est pas un nom : aucun article ne l'écrit. Aucun mot distinctif hors commune. */
const GEN_LIBELLE = new Set(['structure', 'structures', 'periscolaire', 'periscolaires', 'centres', 'non', 'nomme', 'nommee', 'nommes']);
export function estLibelleGenerique(etab, commune) {
  const tokCommune = new Set(racineCommune(commune || '').split(' '));
  return !!etab && !aplat(etab).split(/[^a-z0-9]+/).some((j) => j.length >= 3 && !GENERIQUES.has(j) && !GEN_LIBELLE.has(j) && !tokCommune.has(j));
}

// Rôles trop génériques pour fonder une requête de repli (« bordeaux autre », « saint valery en caux tiers ») : une requête absurde ne trouve rien ou trouve du bruit.
const ROLES_GENERIQUES = ['scolaire', 'public', 'prive', 'autre', 'autres', 'tiers', 'parent', 'parents', 'direction', 'personnel', 'agent', 'agents', 'salarie', 'salaries', 'inconnu', 'precise'];
const TERME_AFFAIRE = /\b(?:enquete|garde a vue|mis(?:e|es)? en examen|condamn\w*|proces|plaintes?|suspendu\w*|suspension|interpell\w*|agressions?|violences?|soupcon\w*|accus\w*|tribunal|parquet|signalements?|ecroue\w*|relax\w*|poursuivi\w*|licenci\w*|detention)\b/;
const TERME_REPONSE = /\b(?:mairie|maire|ville|municipal\w*|conseil municipal|elus?|parents?|familles?|reunion|mesures?|soutiens?|cellule|psycholog\w*|formation|controles?|enquete administrative|inspection|collectif|rassembl\w*|mobilis\w*)\b/;
// Le SUJET exigé est un terme d'AFFAIRE (« école » + « parents » ramenait toute la vie scolaire de Bordeaux : 11 titres hors sujet sur un jour, mesuré le 26/12/2026).
const TERME_SUJET = /\b(?:attouchements?|abus|pedocrimin\w*|sexuel\w*)\b/;
export function requetesVeille(c, { fenetreJours = 45, now = Date.now() } = {}) {
  // Un établissement ANONYME (« Centre périscolaire de Charly (non nommé) », « École non nommée ») ne se
  // cherche pas entre guillemets : la phrase exacte n'existera dans aucun article, la requête ne ramène
  // rien et l'affaire n'est jamais surveillée. On cherche alors les mots du nom, sans la mention
  // « non nommé » ni la parenthèse (mesuré à l'ouverture des dossiers REVIEW de Discovery #1).
  const etab = c.etablissement || '';
  // Un LIBELLÉ générique (« Structures périscolaires de Morigny-Champigny ») n'est pas un nom : aucun article ne l'écrit, la phrase entre
  // guillemets ne ramène rien (mesuré : 0 résultat sur FR-2026-0011). Sans mot distinctif hors commune, on cherche la commune seule.
  const libelleGenerique = estLibelleGenerique(etab, c.commune);
  const anonyme = /non nomm|\(/i.test(etab) || libelleGenerique;
  const nomCherche = libelleGenerique ? '' : etab.replace(/\(.*?\)/g, ' ').replace(/non nomm[ée]e?s?/gi, ' ').replace(/[/,]/g, ' ').replace(/\s+/g, ' ').trim();
  // Un SUBSTITUT de commune (« commune non précisée », « inconnue ») n'est pas un lieu : l'injecter dans la requête exige que ces mots figurent dans l'article (audit du 21/11/2026,
  // FR-2026-0026 : 0 résultat). Le placeholder reste en base (anonymat conservé) ; il ne part jamais dans la recherche.
  const communeBrute = (c.commune || '').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  const commune = /\b(?:non precis|inconnu|non renseign|non nomm)/.test(aplat(communeBrute)) ? '' : communeBrute;
  const base = [etab ? (anonyme ? nomCherche : `"${etab}"`) : '', commune].filter(Boolean).join(' ');
  const b = BOOSTERS[c.statut_judiciaire] || BOOSTERS['à qualifier'];
  const bq = b.map((x) => (/\s/.test(x) ? `"${x}"` : x)).join(' OR ');
  // REPLI (jamais systématique : la veille ne le lance que si « avant » et « ouverte » ramènent 0 résultat, flux vide, sans erreur) : les mots DISTINCTIFS du nom, sans guillemets
  // (la presse écrit « Saint-Jean-de-Passy », pas « Collège-lycée Saint-Jean-de-Passy ») + la commune. Un nom anonyme ou générique n'a pas de repli : rien de distinctif à chercher.
  const jetons = anonyme ? [] : jetonsEtab(etab, { saint: true });
  const repli = jetons.length ? `${jetons.join(' ')} ${racineCommune(commune)} (${bq})`.replace(/\s+/g, ' ').replace(/\s\(/, ' (') : null;
  // La requête ouverte est BORNÉE DANS LE TEMPS : sans borne, elle remonte tout l'historique
  // de l'établissement (mesuré : 686 résultats bruts contre 140, dont un club de foot et un
  // menu de restaurant). La requête « en avant » n'est, elle, jamais bornée : c'est elle qui
  // retrouve un appel déposé il y a trois mois.
  // REPLI COMMUNE : la presse titre souvent sur la COMMUNE et le rôle (« à Courbevoie, l'angoisse des parents après la suspension d'un animateur ») sans nommer l'école — FR-2026-0143 :
  // l'article du 11/11 n'apparaissait qu'avec « Courbevoie animateur périscolaire ». Réservé aux communes SANS arrondissement (« Paris » + « animateur » ramène la capitale entière) ;
  // borné dans le temps ; la lecture de la page vérifie ensuite que l'établissement est bien nommé (sinon SANS_PREUVE, jamais rattaché).
  const roleMots = aplat(c.role_mis_en_cause || '').split(/[^a-z]+/).filter((m) => m.length >= 5 && !ROLES_GENERIQUES.includes(m)).join(' ');
  const repliCommune = commune && !/\d/.test(commune) && !/\b(?:paris|lyon|marseille)\b/.test(aplat(commune)) && roleMots ? `${racineCommune(commune)} ${roleMots} when:${fenetreJours}d` : null;
  // REQUÊTE INSTITUTIONNELLE (audit Dot du 23/12/2026 : 5/5 évolutions judiciaires captées, 0/13 apports institutionnels). Les réponses de la mairie, réunions et mesures
  // titrent sur la COMMUNE et la réponse (« la Ville de Tarnos annonce un fonds d'urgence… »), sans acte judiciaire ni nom d'école : aucune des requêtes ci-dessus ne les atteint.
  // Réservée aux affaires ACTIVES (une source citée dans la fenêtre, comme `rechercheMaigre`) et aux communes sans arrondissement (même raison que le repli commune), bornée dans le temps.
  // Ses résultats ne sont gardés que si leur TITRE nomme la commune, une réponse publique et le sujet (titreDeRepli, forme « institution »). Rien n'est établi par le titre.
  const active = (c.sources || []).some((s) => s?.publication_date && now - Date.parse(s.publication_date) <= fenetreJours * 864e5 && Date.parse(s.publication_date) <= now);
  const institutionnelle = active && commune && !/\d/.test(commune) && !/\b(?:paris|lyon|marseille)\b/.test(aplat(commune))
    ? `${racineCommune(commune)} (mairie OR ville OR municipalité OR "conseil municipal" OR parents OR familles OR réunion OR mesures) (animateur OR périscolaire OR "centre de loisirs" OR école OR crèche) when:${fenetreJours}d` : null;
  return { avant: `${base} (${bq})`, ouverte: `${base} when:${fenetreJours}d`, repli, repliCommune, institutionnelle,
    // `anonyme` : sans nom distinctif, la requête « en avant » se réduit à la commune et ramène le bruit de toute la ville (FR-2026-0149 : 100 résultats, l'article
    // de L'Observateur de Beauvais du 20/11 absent) ; la recherche n'est donc jamais « maigre » et le repli commune, seul ciblé, ne partait jamais.
    anonyme: anonyme || libelleGenerique,
    repliCtx: { jetons, commune: racineCommune(commune), roleMots: roleMots.split(' ').filter(Boolean) } };
}

/**
 * Les résultats d'un REPLI ne sont gardés que s'ils parlent de CETTE affaire dans leur TITRE (mesuré le 23/11/2026 : sans ce filtre le repli ajoutait jusqu'à 51 résultats hors sujet pour
 * « Accueil de loisirs Jardin des petits » — « Père Jacques Hamel », « vol de carburant »).
 *   · repli « distinctif » : au moins min(2, n) mots distinctifs du nom dans le titre, et pour un nom d'un seul mot distinctif, la commune aussi ;
 *   · repli « commune »    : la commune ET un mot du rôle (« animateur ») dans le titre.
 * Ne remplace ni le routage ni la lecture de la page (qui doit nommer l'établissement) : il évite seulement de leur envoyer le bruit.
 */
/**
 * La recherche principale est-elle MAIGRE (le repli doit-il partir) ? Toujours : aucun résultat nouveau. Puis :
 *   · moins de `seuil` résultats au total (règle d'origine) ;
 *   · OU, pour une affaire ACTIVE (une source citée publiée dans la fenêtre), moins de `seuil` résultats DANS la fenêtre : des articles anciens ne prouvent
 *     pas que la requête atteint l'actualité (audit du 28/11/2026 : la règle d'origine ne relançait jamais le repli dès 3 résultats, même tous périmés).
 *     Réservé aux affaires actives pour rester dans le budget de veille : une affaire dormante garde la règle d'origine.
 */
export function rechercheMaigre({ articles, nouveaux, sources = [], fenetreJours = 45, seuil = 3, now = Date.now() }) {
  if (nouveaux > 0) return false;
  if (articles.length < seuil) return true;
  const dansFenetre = (d) => !!d && now - Date.parse(d) <= fenetreJours * 864e5;
  if (!sources.some((s) => dansFenetre(s.publication_date))) return false;
  return articles.filter((a) => dansFenetre(a.published)).length < seuil;
}

export function titreDeRepli(titre, forme, ctx) {
  const t = aplat(titreSansMedia(titre));
  const commune = ctx?.commune && ` ${t.replace(/[^a-z0-9]+/g, ' ')} `.includes(` ${ctx.commune} `);
  // Le titre doit en outre DIRE une affaire (enquête, suspension, mis en examen…) : « Les animateurs de Courbevoie en grève » ou « Courbevoie : un animateur recrute » ne sont pas la même affaire.
  if (forme === 'commune') return !!commune && (ctx.roleMots || []).some((m) => t.includes(m)) && TERME_AFFAIRE.test(t);
  // Forme « institution » : la commune, une RÉPONSE PUBLIQUE (mairie, ville, conseil, parents, familles, réunion, mesures, soutien…) et le SUJET (terme d'affaire).
  // « Beauvais : la ville rouvre son marché de Noël » n'a pas le sujet ; « À Courbevoie, l'angoisse des parents après la suspension d'un animateur » a les trois.
  if (forme === 'institution') return !!commune && TERME_REPONSE.test(t) && (TERME_AFFAIRE.test(t) || TERME_SUJET.test(t));
  const jetons = ctx?.jetons || [];
  if (!jetons.length) return false;
  const presents = jetons.filter((j) => t.includes(j)).length;
  return presents >= Math.min(2, jetons.length) && (jetons.length >= 2 || !!commune);
}

const MOTS_ACTE = {
  APPEL_FORME: 'parquet fait appel', VERDICT_RELAXE: 'relaxe', VERDICT_CONDAMNATION: 'condamné',
  REQUISITION: 'requis', DELIBERE: 'délibéré', RENVOI: 'renvoyé tribunal', AUDIENCE: 'procès',
  MISE_EN_EXAMEN: 'mis en examen', ECROU: 'détention provisoire', REMISE_LIBERTE: 'remise en liberté',
  DEMANDE_LIBERTE: 'demande remise en liberté', INTERPELLATION: 'garde à vue', SUSPENSION: 'suspendu',
  PLAINTE: 'plainte', ENQUETE: 'enquête', COUR_APPEL: 'cour d\'appel', PEINE_NON_QUALIFIEE: 'prison',
};

/**
 * Requête de PREUVE pour un claim : établissement + commune + acte candidat
 * (+ rôle quand il départage deux affaires d'un même établissement).
 * Un claim sans acte reconnu cherche par son propre titre.
 */
export function requetePreuve({ fiche, claim }) {
  const commune = racineCommune(fiche.commune);
  const generique = estLibelleGenerique(fiche.etablissement, fiche.commune);   // libellé sans nom : la commune porte la recherche
  if (claim.acte === 'NON_QUALIFIE') return [titreSansMedia(claim.items[0].titre), generique ? commune : `"${fiche.etablissement}" ${commune}`];
  // Première requête : jetons distinctifs de l'établissement, SANS guillemets ni arrondissement.
  // Mesuré sur Titon : `"École Titon" Paris 11e parquet fait appel` ne rend qu'UN résultat (la presse
  // écrit « XIe arrondissement »), `Titon Paris relaxe appel parquet` en rend dix, dont l'appel.
  const jetons = generique ? '' : (jetonsEtab(fiche.etablissement, { saint: true }).join(' ') || fiche.etablissement);
  // Un appel porte sur une décision : la nommer resserre la recherche sans la fermer.
  const objet = claim.acte === 'APPEL_FORME'
    ? (/relaxe/.test(fiche.statut_judiciaire || '') ? 'relaxe' : /condamnation/.test(fiche.statut_judiciaire || '') ? 'condamnation' : '')
    : '';
  const mots = [MOTS_ACTE[claim.acte] || '', objet].filter(Boolean).join(' ');
  const role = String(fiche.role_mis_en_cause || '').replace(/périscolaire|scolaire/gi, '').trim();
  return [`${jetons} ${commune} ${mots}`.replace(/\s+/g, ' ').trim(), `${generique ? commune : `"${fiche.etablissement}"`} ${role} ${mots}`.replace(/\s+/g, ' ').trim()];
}

// ---------------------------------------------------------------------
// SUFFISANCE ET CACHE — une seule décision métier, fraîche ou réutilisée
// ---------------------------------------------------------------------
/**
 * Une source établit-elle CE claim ? Même fonction pour une analyse neuve et une analyse
 * réutilisée : c'est ce qui garantit `fraîche == en cache`.
 * `arbitre` : le rattachement (affaire, article) a déjà été validé par un humain et persisté
 * (`state_proposals.decision = ACCEPT`) — il remplace l'avis du modèle sur le rattachement,
 * jamais le contrôle de la citation, de l'acte ni de la date.
 */
export function suffisance({ moteur, rattachement, evidence, evidenceInvalide = false, acte = null, dateOk = true, arbitre = false }) {
  const ev = evidence || [];
  const acteEtabli = !acte || acte === 'NON_QUALIFIE' ? ev.length > 0 : actes(ev.join(' ')).includes(acte);
  const suffisante = moteur !== 'rules' && (rattachement === 'OK' || arbitre === true)
    && !evidenceInvalide && ev.length > 0 && acteEtabli && dateOk;
  return { acteEtabli, suffisante };
}

/** Ce que le cache d'analyse conserve : TOUT ce dont `suffisance` a besoin (citations vérifiées incluses). */
export function entreeCache(out, action) {
  return {
    analysis_action: action, evidence: out._evidence || [], evidence_invalide: !!out._evidence_invalide,
    statut_propose: out.statut_propose || null, event_date: out.EVENT_DATE || null,
    rattachement: out.rattachement, claim: out._claim || null,
  };
}

/** Même forme, depuis une ligne `state_proposals` : citations vérifiées du payload, à défaut les faits. */
export function entreeDepuisBase(row) {
  const ev = Array.isArray(row.ev) && row.ev.length ? row.ev : (row.facts || []).flatMap((f) => f.evidence || []);
  return {
    analysis_action: row.analysis_action, evidence: ev, evidence_invalide: row.evinv === 'true' || row.evinv === true,
    statut_propose: row.statut_propose || null, event_date: row.event_date || null,
    rattachement: row.rattachement, claim: row.claim || null,
  };
}

/**
 * Un événement HUMAINEMENT VALIDÉ couvre-t-il déjà cette proposition d'état ? Même affaire, même état
 * cible, même date d'événement ÉCRITE des deux côtés.
 *
 * Date du fait NON écrite (« condamné ce mardi », mesuré le 09/10/2026 : 2 articles du 15/09 sur FR-2026-0004, fait validé
 * le 25/09, 2 nouvelles demandes d'arbitrage) : on s'appuie sur la date de PUBLICATION, qui ne peut pas précéder le fait.
 * Un article publié le jour du fait validé, ou dans les 3 jours qui suivent, rapporte CE fait — à condition qu'un seul
 * événement validé de même état tombe dans cette fenêtre : deux faits possibles → on ne tranche pas (jamais de fusion
 * de deux faits réellement distincts au seul motif qu'ils partagent un état). Sans aucune date : la proposition est
 * conservée (jamais d'effacement par défaut).
 */
export function evenementDejaValide(evenements, case_id, statutPropose, dateEvenement, datePublication = null) {
  if (!statutPropose) return null;
  const memes = (evenements || []).filter((e) => e.case_id === case_id && e.statut_apres === statutPropose && e.event_date);
  if (dateEvenement) return memes.find((e) => String(e.event_date).slice(0, 10) === dateEvenement) || null;
  if (!datePublication) return null;
  const pub = Date.parse(String(datePublication).slice(0, 10));
  if (Number.isNaN(pub)) return null;
  const proches = memes.filter((e) => { const j = (pub - Date.parse(String(e.event_date).slice(0, 10))) / 864e5; return j >= 0 && j <= 3; });
  return proches.length === 1 ? { ...proches[0], rapproche_par_publication: true } : null;
}
