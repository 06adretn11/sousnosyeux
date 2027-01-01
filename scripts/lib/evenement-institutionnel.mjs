// =====================================================================
// scripts/lib/evenement-institutionnel.mjs — réactions et mesures des institutions, distinctes du judiciaire.
//
// Fonction PURE (aucune base, aucun réseau, aucun modèle).
//
// TROIS CATÉGORIES (le modèle `case_events` les porte déjà ; seule la colonne `realisation` est ajoutée) :
//   1. judiciaire     plainte, enquête, mise en examen, audience, décision, voie de recours…  → fait évoluer l'état
//   2. institutionnel suspension, réponse_institutionnelle, mobilisation                      → JAMAIS l'état judiciaire
//   3. nouvelle source sans événement distinct                                               → sources de l'affaire
//
// PREUVE ≠ PUBLICATION. Le libellé public d'un événement institutionnel n'est JAMAIS du texte libre (ni du modèle, ni de
// l'article) : il sort d'une table fermée (mesure × réalisation), comme les libellés judiciaires. Le fait précis et sa
// citation restent en mémoire privée (state_proposals / payload).
//
// ANNONCÉE ≠ RÉALISÉE. « réalisée » exige un verbe d'accomplissement explicite dans la citation et aucun marqueur
// d'annonce ; au moindre doute, « annoncée ». Une intention n'est pas une mesure (doctrine SOURCE_EVIDENCE).
// =====================================================================

export const TYPES_JUDICIAIRES = Object.freeze(['plainte', 'enquête', 'garde_à_vue', 'mise_en_examen', 'audience', 'délibéré', 'décision', 'voie_de_recours', 'mesure_procédurale']);
export const TYPES_INSTITUTIONNELS = Object.freeze(['suspension', 'réponse_institutionnelle', 'mobilisation']);
/** Faits STRUCTURÉS décidables d'une proposition « enrichissement » : mesure, libellé public fermé, citation. Une seule définition, lue par la demande de décision ET par l'application. */
export const faitsStructures = (facts) => (Array.isArray(facts) ? facts.filter((x) => x?.mesure && x.libelle_public && x.evidence?.length) : []);
export const categorieEvenement = (t) => (TYPES_INSTITUTIONNELS.includes(t) ? 'institutionnel' : TYPES_JUDICIAIRES.includes(t) ? 'judiciaire' : 'autre');

// ⚠ Tous les motifs sont écrits SANS accents et appliqués sur un texte normalisé (`norm`) : en JavaScript `\b` ne reconnaît pas
// les lettres accentuées, donc « municipalité » n'était jamais vu comme un acteur — défaut révélé par le rejeu sur l'article
// réel d'une mairie (la fixture synthétique passait seulement grâce au mot « maire »).
// Acteurs MUNICIPAUX (leur étendue naturelle est la commune) ; le rectorat, la préfecture… n'en font pas partie.
const MUNICIPAL = /^(?:maire|mairie|municipalite|conseil municipal|la commune|ville de|la ville|services? de la ville|service jeunesse)$/;
const PASSIF = /\b(?:sera|seront|est|sont)\s+(?:organise|mis|mise|mises|instaure|propose|lance|prevu)\w*/;
const ACTEUR = /\b(maire|mairie|municipalite|conseil municipal|collectivite|la commune|ville de|la ville|rectorat|academie|dsden|prefet|prefecture|education nationale|ministere|direction des services|service jeunesse|services? de la ville)\b/;

// Vocabulaire fermé : code → motif. `suspension_agent` s'écrit en `suspension`, le reste en `réponse_institutionnelle`.
const MESURES = [
  // Seulement ce que le libellé « suspendu de ses fonctions » dit VRAIMENT : ni licenciement ni révocation (autre mesure, autre libellé),
  // et « écarté » seulement s'il s'agit des fonctions (« écarté de l'enquête » n'est pas une suspension).
  ['suspension_agent', /\b(suspendu\w*|suspension|mis(?:e)? a pied|ecarte\w*(?:\s+[^\s.]+){0,4}\s+(?:de\s+)?(?:ses|son)\s+(?:fonctions?|poste))\b/],
  // « plan d'action » seulement quand la source le dit ; un simple renforcement de l'encadrement est une mesure plus étroite (libellé qui ne grossit pas la source).
  ['plan_action_encadrement', /plan d'action/],
  ['renforcement_encadrement', /^(?!.*plan d'action).*(?:renforc\w+\s+(?:de\s+)?(?:l'|les\s+)?(?:encadrement|controles?|recrutements?)|taux d'encadrement|binomes?|double encadrement|recrut\w+\s+(?:de\s+)?(?:nouveaux\s+)?animateurs?)/],
  ['controle_inspection', /\b(inspection|inspecteurs?|audit|controle administratif|enquete administrative|mission d'inspection)\b/],
  ['fermeture_structure', /\bferm\w+\b(?=[^.]{0,60}\b(?:centre|accueil|ecole|structure|creche|periscolaire)\b)|\bfermeture\b/],
  ['information_familles', /reunion d'information|information (?:aux|des) (?:familles|parents)|temps d'echange[^.]{0,80}\bparents\b|cellule d'ecoute|cellule psychologique|accompagnement psychologique|soutien psychologique/],
  // Mesures de collectivité (cas Villeurbanne, 15/10/2026) : jusqu'ici invisibles parce que seul l'audit / l'inspection était reconnu.
  ['commission_independante', /commission independante/],
  ['plan_formation', /plan de formation|formations?\b[^.]{0,60}\b(?:agents|managers|personnels?|animateurs)\b|\bformer\b[^.]{0,40}\b(?:agents|personnels?|animateurs)\b/],
  ['verification_antecedents', /verifications?\s+(?:des\s+)?casiers?|fichier des auteurs d'infractions/],
];

const ANNONCE = /\b(annonc\w+|va|vont|sera|seront|serait|prevu\w*|prevoit|prevoient|projette\w*|compte|comptent|s'engage\w*|promet\w*|propos\w+|presente\w*\s+(?:un|une|des)\s+(?:plan|serie|mesures?)|presentera|decide\s+de|lancera|mettra|souhait\w+|envisag\w+|il y aura|veut|veulent)\b/;
const ACCOMPLI = /\b(a|ont|avait|avaient)\s+(?:ete\s+)?(?:suspendu\w*|ecarte\w*|licenci\w+|ferme\w*|mis(?:e|es)?\s+a\s+pied|mis(?:e|es)?\s+en\s+place|instaur\w*|remplac\w*|lance\w*|ordonne\w*|declenche\w*|conduit\w*|realise\w*|effectue\w*|diligent\w*|rendu\w*\s+obligatoire\w*)|\b(est|sont)\s+(?:desormais\s+|actuellement\s+|en ce moment\s+)?(?:en place|en cours|effectifs?|suspendu\w*|ferme\w*|termine\w*|menee?s?|conduite?s?)\b|\b(?:se\s+sont|s'est)\s+(?:reuni|rassembl|mobilis)\w*|\ba eu lieu\b|\b(?:a|ont)\s+(?:manifeste|defile|rassemble|mobilise)\w*/;
// Un début de mobilisation RAPPORTÉ au passé (« a marqué le début de la mobilisation », « a déclenché ») est un fait accompli ; sans ces marques, le doute reste « annoncée ».
const MOBILISATION_ACCOMPLIE = /\b(?:a|ont)\s+(?:marque|declenche|suscite|provoque|lance)\w*[^.]{0,60}\bmobilis|\bdebut\s+de\s+la\s+mobilis/;
/** Texte comparable : sans accents, minuscules, apostrophes unifiées. */
import { dejaConnu } from './nouveaute.mjs';
import { estPisteDeNavigation } from './corps-article.mjs';
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, "'");

// Libellés publics : table fermée. Jamais de nom (personne mise en cause, élu), jamais de détail des faits.
const LIBELLES = {
  suspension_agent: {
    annoncée: 'Selon la presse, une suspension de l’agent concerné a été annoncée.',
    réalisée: 'Selon la presse, l’agent concerné a été suspendu de ses fonctions.',
  },
  plan_action_encadrement: {
    annoncée: 'Selon la presse, la collectivité a annoncé un plan d’action pour renforcer l’encadrement des enfants.',
    réalisée: 'Selon la presse, la collectivité a mis en œuvre des mesures de renforcement de l’encadrement des enfants.',
  },
  renforcement_encadrement: {
    annoncée: 'Selon la presse, la collectivité a annoncé un renforcement de l’encadrement des enfants.',
    réalisée: 'Selon la presse, la collectivité a mis en œuvre des mesures de renforcement de l’encadrement des enfants.',
  },
  controle_inspection: {
    annoncée: 'Selon la presse, un contrôle ou une inspection a été annoncé.',
    réalisée: 'Selon la presse, un contrôle ou une inspection a été conduit.',
  },
  fermeture_structure: {
    annoncée: 'Selon la presse, la fermeture de la structure a été annoncée.',
    réalisée: 'Selon la presse, la structure a été fermée.',
  },
  information_familles: {
    annoncée: 'Selon la presse, des mesures d’information et d’accompagnement des familles ont été annoncées.',
    réalisée: 'Selon la presse, des mesures d’information et d’accompagnement des familles ont été mises en œuvre.',
  },
  commission_independante: {
    annoncée: 'Selon la presse, la collectivité a annoncé la mise en place d’une commission indépendante chargée d’évaluer ses procédures.',
    réalisée: 'Selon la presse, la collectivité a mis en place une commission indépendante chargée d’évaluer ses procédures.',
  },
  plan_formation: {
    annoncée: 'Selon la presse, la collectivité a annoncé un plan de formation de ses agents au contact des enfants.',
    réalisée: 'Selon la presse, la collectivité a mis en œuvre une formation de ses agents au contact des enfants.',
  },
  verification_antecedents: {
    annoncée: 'Selon la presse, la collectivité a annoncé des vérifications des antécédents judiciaires de ses agents au contact des enfants.',
    réalisée: 'Selon la presse, la collectivité a procédé à la vérification des antécédents judiciaires de ses agents au contact des enfants.',
  },
};

// PRISE DE PAROLE (hors mesure) : « X a déclaré Y » n'établit pas Y. Libellé fermé, sans annoncée/réalisée (realisation NULL).
const DECLARATIONS = [
  ['declaration_employeur', /association[^.]{0,80}responsabilites? d'employeur|responsabilites? d'employeur[^.]{0,80}gestionnaire/],
];
const LIBELLES_DECLARATION = {
  declaration_employeur: 'Selon la presse, l’employeur de l’agent concerné a publié un communiqué par lequel il affirme avoir assumé ses responsabilités d’employeur. Position de l’employeur, non vérifiée par ailleurs.',
};

/** Codes de mesure (vocabulaire fermé) qu'un texte énonce — lecture d'une étape DÉJÀ publiée, sans exiger d'acteur ni de réalisation. */
export function mesuresDeTexte(texte) {
  const n = norm(texte);
  return MESURES.filter(([, motif]) => motif.test(n)).map(([code]) => code);
}

export function libelleInstitutionnel(mesure, realisation) {
  return LIBELLES[mesure]?.[realisation] || null;
}

const REMISE_CONCLUSIONS = /\b(?:a|ont)\s+(?:rendu|remis|publie|presente|livre)\w*\s+(?:ses|son|leurs?|sa|le|la|les)\s+(?:conclusions?|rapport|avis|recommandations?|preconisations?|propositions?)\b/;
const PLAN_COMME_CONTEXTE = /\bcomme\s+(?:l'une|l'un|une|un)\s+(?:des\s+)?(?:mesures?|volets?|axes?|piliers?)\b[^.]{0,60}\b(?:de|du)\s+(?:son|leur|ce|la|le)?\s*plan d'action/;
/** Le « plan d'action » de cette phrase n'est-il qu'un contexte (remise de conclusions, « présentée comme une mesure de son plan ») ? `texte` : déjà normalisé (`norm`) ou non. */
// Constat ANCIEN rappelé (« Dès 2015, l'Inspection générale avait pointé… ») : un rapport passé n'est ni un contrôle annoncé ni un contrôle conduit aujourd'hui (rejeu du 23/11/2026, POC-10).
const RAPPEL_ANCIEN_CONSTAT = /\b(?:des|depuis|en)\s+(?:19|20)\d{2}\b[^.]{0,60}\b(?:avait|avaient)\s+(?:pointe|releve|epingle|denonce|alerte|souligne|critique|constate)\w*/;
export const planSeulementEnContexte = (texte) => { const n = norm(texte); return REMISE_CONCLUSIONS.test(n) || PLAN_COMME_CONTEXTE.test(n) || RAPPEL_ANCIEN_CONSTAT.test(n); };

// « deux jours après l'annonce de la relaxe » : le NOM « annonce » rappelle une décision déjà rendue, il n'annonce pas la mesure ou le rassemblement de la phrase.
// Mesuré le 23/11/2026 sur l'article BFMTV du 10/07 : le rassemblement du 9 juillet (« se sont réunis ») était lu « annoncé » à cause de ce seul nom.
const ANNONCE_DE_DECISION = /\b(?:l'|cette |son |leur )annonces?\s+(?:de la |du |de l'|des )(?:relaxe|decision|jugement|verdict|condamnation|peine|appel|renvoi|delibere|acquittement)\w*/g;
export const annonceFuture = (n) => ANNONCE.test(String(n).replace(ANNONCE_DE_DECISION, ' '));

/** « réalisée » seulement si la citation établit l'accomplissement ET n'annonce rien. */
export function realisationDe(citation) {
  const n = norm(citation);
  return ACCOMPLI.test(n) && !annonceFuture(n) ? 'réalisée' : 'annoncée';
}

const MOIS = { janvier: '01', fevrier: '02', mars: '03', avril: '04', mai: '05', juin: '06', juillet: '07', aout: '08', septembre: '09', octobre: '10', novembre: '11', decembre: '12' };
const NOMS_MOIS = Object.keys(MOIS).join('|');

const JOURS = { dimanche: 0, lundi: 1, mardi: 2, mercredi: 3, jeudi: 4, vendredi: 5, samedi: 6 };
// Présent d'ANNONCE d'une mobilisation (« se mobilisent ce lundi soir », « appellent à un rassemblement ce lundi ») : le jour de semaine est à venir, pas passé. « était organisé ce samedi » reste un passé.
const PRESENT_ANNONCE = /\b(?:se mobilisent|se rassemblent|se reunissent|se retrouvent|appellent? a|sont appele(?:e)?s? a|appel a)\b/;
/** Date de parution ÉCRITE dans le corps (« Publié le dimanche 15 novembre 2026 », « Diffusé le lundi 16 novembre 2026 ») ; la première citée ; ignorée si elle s'écarte de plus de 7 jours de la métadonnée. */
export function dateDuCorps(corps, meta = null) {
  const m = new RegExp(`\\b(?:diffuse|publie)e?\\s+le\\s+(?:(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\\s+)?(\\d{1,2})(?:er)?\\s+(${NOMS_MOIS})\\s+(\\d{4})\\b`).exec(norm(String(corps || '').slice(0, 6000)));
  if (!m) return null;
  const d = `${m[3]}-${MOIS[m[2]]}-${String(Number(m[1])).padStart(2, '0')}`;
  if (!meta || !parseRef(meta)?.d) return d;
  return Math.abs(Date.parse(d) - Date.parse(String(meta).slice(0, 10))) <= 7 * 864e5 ? d : null;
}
const FUTUR = /\b(prochain\w*|sera|seront|va|vont|prevu\w*|a venir)\b/; // « a annoncé » est un passé : ce n'est pas une marque d'avenir
const parseRef = (r) => { const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/.exec(String(r || '')); return m ? { y: Number(m[1]), m: m[2] ? Number(m[2]) : null, d: m[3] ? Number(m[3]) : null } : null; };
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/**
 * Date d'un fait telle que l'ÉCRIT la phrase, RAPPORTÉE à la date de PUBLICATION de l'article — jamais inventée.
 *   jour complet (« 12 octobre ») → `date` ; jour de semaine (« ce jeudi ») → la date de CE jour relativement à la publication ;
 *   mois seul (« en juin 2026 », « depuis juillet ») → `periode` AAAA-MM, `date` reste null.
 * `ref` : date de publication « AAAA-MM-JJ » (ou seulement l'année). Un passé RELATIF (« en novembre dernier » dans un article de mars 2026
 * = novembre 2025) n'est jamais daté du futur de l'article : sans marque d'avenir (« prochain », « sera »…), une date postérieure à la
 * publication est ramenée à l'année précédente. Sans référence suffisante : null, jamais deviné.
 * @returns {{date:string|null, periode:string|null}}
 */
export function dateEcrite(texte, ref = null, { avenir = false } = {}) {
  const n = norm(texte), R = parseRef(ref), futur = FUTUR.test(n);
  const apresRef = (y, m, d) => !!(R?.m && R?.d) && iso(y, m, d) > iso(R.y, R.m, R.d);
  const j = new RegExp(`\\b(\\d{1,2})(?:er)?\\s+(${NOMS_MOIS})(?:\\s+(\\d{4}))?\\b`).exec(n);
  if (j) {
    const m = Number(MOIS[j[2]]), d = Number(j[1]);
    let y = j[3] ? Number(j[3]) : R?.y;
    if (y) { if (!j[3] && !futur && apresRef(y, m, d)) y -= 1; return { date: iso(y, m, d), periode: null }; }
  }
  const w = new RegExp(`\\b(?:ce\\s+|le\\s+)?(${Object.keys(JOURS).join('|')})(\\s+dernier)?\\b`).exec(n);
  if (w && R?.m && R?.d) {
    const pub = new Date(Date.UTC(R.y, R.m - 1, R.d));
    let ecart = (pub.getUTCDay() - JOURS[w[1]] + 7) % 7;
    if (w[2] && ecart === 0) ecart = 7;
    // Fait ANNONCÉ ou à venir (« se mobilisent ce lundi soir », « sera organisée ce jeudi ») : le jour de semaine ne se déduit PAS d'un recul depuis la parution (défaut Rots : 9 novembre au lieu du 16).
    // Si le jour cité n'est pas celui de la référence, la date est AMBIGUË : elle reste inconnue plutôt qu'inventée. Même jour que la référence : cette date.
    if ((avenir || futur) && !w[2] && ecart !== 0) return { date: null, periode: null };
    const dt = new Date(pub.getTime() - ecart * 864e5);
    return { date: iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()), periode: null };
  }
  const m = new RegExp(`\\b(?:en|depuis|durant|courant|au mois de|du mois de|fin|debut)\\s+(${NOMS_MOIS})(?:\\s+(\\d{4}))?(\\s+(?:dernier|passe))?\\b`).exec(n);
  if (m) {
    const mois = Number(MOIS[m[1]]);
    let y = m[2] ? Number(m[2]) : R?.y;
    if (y && !m[2] && R?.m && !futur) { const ecart = y * 12 + mois - (R.y * 12 + R.m); if (ecart > 0 || (m[3] && ecart >= 0)) y -= 1; }
    if (y && !(m[3] && !m[2] && !R?.m)) return { date: null, periode: `${y}-${String(mois).padStart(2, '0')}` };
  }
  return { date: null, periode: null };
}

const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** « 2026-06 » → « juin 2026 » (période rapportée sans jour) ; '' si le format n'est pas AAAA-MM. */
export const moisFr = (p) => { const m = /^(\d{4})-(\d{2})$/.exec(p || ''); return m ? `${MOIS_FR[Number(m[2]) - 1]} ${m[1]}` : ''; };

/**
 * Ce qu'une proposition « +reactions » demande vraiment : les mesures NOUVELLES (libellé absent de la mémoire de l'affaire), séparées
 * selon la portée. `propres` (établissement) peuvent devenir des événements de l'affaire ; `territoire` jamais.
 */
export function planReactions(faits, memoire = []) {
  // `memoire` : faits connus {event_type, event_date, event_period, libelle_public} (un Set de libellés reste accepté : comparaison par libellé seul).
  const liste = memoire instanceof Set ? [...memoire].map((libelle_public) => ({ libelle_public })) : memoire;
  const neufs = (faits || []).filter((f) => f?.libelle_public && !dejaConnu(f, liste.map((e) => ({ event_type: f.event_type, ...e }))));
  return { neufs, propres: neufs.filter((f) => f.portee !== 'territoire'), territoire: neufs.filter((f) => f.portee === 'territoire') };
}

/**
 * UNE DÉCISION = UNE PORTÉE. Les faits d'un même article ne se décident pas ensemble quand leur portée diffère : un fait lié à l'affaire / à l'établissement, un fait
 * du territoire A, un fait du territoire B sont des décisions distinctes (une mobilisation à Montreuil et une mesure de la Ville de Paris n'ont ni la même preuve, ni la
 * même destination, ni le même acteur). Ordre déterministe (rejeu idempotent) : l'affaire d'abord, puis les territoires par ordre alphabétique ; un territoire non
 * établi forme son propre groupe.
 * @returns {{cle:string, faits:object[]}[]}
 */
export function separerParPortee(faits) {
  const groupes = new Map();
  for (const f of faits || []) {
    const cle = f.portee === 'territoire' ? `territoire|${norm(f.territoire || '')}` : 'affaire';
    (groupes.get(cle) || groupes.set(cle, []).get(cle)).push(f);
  }
  return [...groupes.entries()]
    .sort(([a], [b]) => (a === 'affaire' ? -1 : b === 'affaire' ? 1 : a.localeCompare(b)))
    .map(([cle, fs]) => ({ cle, faits: fs }));
}

// MOBILISATIONS de la société civile (parents, enseignants, collectifs…) : vocabulaire fermé, acteur COLLECTIF seulement. Un acteur
// institutionnel dans la phrase n'est jamais une mobilisation. Le libellé public ne reprend ni parole ni citation de parent.
const COLLECTIF = /\b(parents?(?: d'eleves)?|enseignants?|professeurs?|personnels?|collectifs?|associations?|riverains|habitants|syndicats?)\b/g;
const MOBILISATIONS = [
  // Un RASSEMBLEMENT est un fait précis (des personnes réunies ou manifestant) : le mot « mobilisation » seul n'en est pas un (cas Paris Match 27/05/2026 : « le début de la mobilisation des parents
  // d'élèves » ne dit pas qu'un rassemblement a été tenu ni annoncé).
  ['rassemblement', /\b(?:se\s+sont\s+(?:reuni|rassembl)\w*|rassembl\w+|manifest(?!ement)\w+|sit-in|veillee|marche blanche|cercle de silence)\b/, { annoncee: 'ont annoncé un rassemblement', realisee: 'ont tenu un rassemblement' }],
  // Mobilisation sans forme précise : ni rassemblement, ni pétition, ni lettre (voir `generique` plus bas). Libellé aussi large que la source, pas davantage.
  ['mobilisation', /\bmobilis\w+/, { annoncee: 'ont annoncé une mobilisation', realisee: 'se sont mobilisés' }],
  ['petition', /\bpetitions?\b/, { annoncee: 'ont annoncé une pétition', realisee: 'ont lancé une pétition' }],
  // Courrier : tournures de presse RÉELLES relevées dans le corpus (31/12/2026) — « courrier commun au maire », « courrier aux ministères », « lettre adressée au maire »,
  // « ont signé une lettre ». Le déclencheur s'élargit, l'AUTEUR reste exigé écrit (auteursDuCourrier) : un courrier reçu ou adressé AUX parents ne devient jamais le leur.
  ['lettre_ouverte', /\blettres? ouvertes?\b|\bcourriers?\s+(?:commun\s+)?(?:(?:aux?|a la|adresse\w*)\b|a l')|\blettres?\s+(?:commune\s+)?(?:adresse|envoye|signe)\w*|\b(?:signe|ecrit|adresse|envoye|redige)\w*\s+(?:une|un|leur)\s+(?:lettres?|courriers?)\b/, { annoncee: 'ont annoncé l’envoi d’une lettre', realisee: 'ont adressé une lettre aux autorités' }],
];
// ÉMETTEUR ≠ DESTINATAIRE (cas réel du 31/12/2026 : « Dans un courrier adressé lundi aux parents, la direction des affaires scolaires de la Ville… » proposé comme
// « des parents ont annoncé l'envoi d'une lettre »). Un collectif n'est l'auteur d'une mobilisation que s'il apparaît AILLEURS que comme destinataire (« aux parents »,
// « à l'attention des familles »), récepteur (« les parents ont reçu ») ou appelé à agir (« invite les parents à… »).
// Verbes d'APPEL conjugués seulement : « à la demande des parents », « à l'appel des parents » (noms) désignent au contraire les auteurs.
const VERBE_APPEL = "(?<!la )(?<!l')\\b(?:demand(?:e|ent|ait|aient|er)|appell\\w*|invit(?:e|ent|ait|aient|er)|incit\\w*|encourag\\w*|exhort\\w*)";
const POSITION_DESTINATAIRE = new RegExp(`(?:\\baux|\\bau|(?<![a-z])a\\s+(?:la|l'|les|des|tous\\s+les|toutes\\s+les|l'ensemble\\s+des)|\\bdestination\\s+(?:des|du)|\\battention\\s+(?:des|du)|\\baupres\\s+(?:des|du)|${VERBE_APPEL}\\s+(?:les|des|aux))\\s+(?:[a-z0-9'-]+\\s+)?$`);
const POSITION_RECEPTEUR = /^[a-z' -]{0,40}?\b(?:ont|avaient|auraient)?\s*(?:recu\w*|recoiv\w*|recevr\w*|destinataires?)\b/;
const estDestinataire = (n, i, lg) => POSITION_DESTINATAIRE.test(n.slice(Math.max(0, i - 60), i)) || POSITION_RECEPTEUR.test(n.slice(i + lg, i + lg + 60));
const groupeCollectif = (m) => (/parent/.test(m[1]) ? 'parents' : /enseignant|professeur|personnel/.test(m[1]) ? 'enseignants' : 'collectif');
const acteursCollectifs = (n) => [...new Set([...n.matchAll(COLLECTIF)].filter((m) => !estDestinataire(n, m.index, m[0].length)).map(groupeCollectif))];
// COURRIER : l'auteur doit être ÉCRIT, pas déduit de la seule présence d'un collectif dans la phrase (« le directeur a envoyé un courrier à la direction diocésaine
// et l'enseignant… » n'est pas une lettre d'enseignants). Auteur établi quand le collectif est le SUJET du verbe d'écriture (« les parents ont adressé un courrier »),
// le COMPLÉMENT du courrier (« une lettre ouverte signée par des parents ») ou le sujet d'une phrase cadrée par le courrier (« Dans une lettre ouverte…, un collectif
// de parents réclame… »). Appel à écrire (« demande aux parents d'écrire ») : auteur incertain. Sinon AUCUN libellé fermé n'est affirmé (l'article reste une source).
const APPEL_A_ECRIRE = new RegExp(`${VERBE_APPEL}\\b[^.]{0,60}?(?:\\ba\\s+|\\bd'|\\bde\\s+)(?:ecrire|signer|envoyer|adresser|rediger)\\b`);
const SUJET_DU_COURRIER = /^(?:\s*,?\s*qui)?\s+(?:[a-z'-]+\s+){0,3}?(?:(?:ont|a|avaient|avait|vont|va|comptent|veulent|souhaitent|ont\s+decide\s+d'|s'appretent\s+a)\s*)?(?:adress\w*|envo\w*|ecri\w*|redig\w*|sign(?:e|ee|es|ees|ent|er|era|eront)\b|publi(?:e|ee|es|ees|ent|er)\b|lanc\w*|transm\w*|remi(?:s|se|ses)\b)/;
const COURRIER_DE = new RegExp(`\\b(?:lettres?|courriers?)\\s+(?:ouvertes?\\s+)?(?:(?:co-?)?signee?s?\\s+par|redigee?s?\\s+par|emanant\\s+d\\w*|de|des|du|d'un|d'une)\\s+(?:[a-z'-]+\\s+){0,2}?$`);
const CADRE_COURRIER = /^(?:selon [^,]+,\s*)?dans (?:une|un|leur|sa|son|cette) (?:lettres?|courriers?)\b[^,]*,\s*(?:[a-z'-]+\s+){0,3}?$/;
// « … », ont écrit, au début des vacances, des parents du 10e arrondissement dans une lettre adressée au maire : le collectif suivi de « dans une lettre » en est l'auteur.
const AUTEUR_DANS_COURRIER = /^\s+(?:[a-z0-9'-]+\s+){0,3}?dans (?:une|un|leur|leurs) (?:lettres?|courriers?)\b/;
const auteursDuCourrier = (n) => (APPEL_A_ECRIRE.test(n) ? [] : [...new Set([...n.matchAll(COLLECTIF)].filter((m) => !estDestinataire(n, m.index, m[0].length)
  && (SUJET_DU_COURRIER.test(n.slice(m.index + m[0].length, m.index + m[0].length + 80)) || AUTEUR_DANS_COURRIER.test(n.slice(m.index + m[0].length, m.index + m[0].length + 80)) || COURRIER_DE.test(n.slice(Math.max(0, m.index - 80), m.index)) || CADRE_COURRIER.test(n.slice(0, m.index))))
  .map(groupeCollectif))]);
// Un courrier DÉJÀ envoyé (« ont adressé », « a été envoyée », « un courrier adressé lundi ») est réalisé ; sans ces marques, le doute reste « annoncée ».
// « Dans un courrier commun au maire, huit collectifs demandent… » : le courrier dont on rapporte le contenu existe déjà (réalisé), sauf marque d'annonce (annonceFuture).
const COURRIER_CADRE_EXISTANT = /^(?:selon [^,]+,\s*)?dans (?:une|un|leur|sa|son|cette) (?:lettres?|courriers?)\b[^,]*,/;
const COURRIER_ACCOMPLI = /\b(?:a|ont|avait|avaient)\s+(?:ete\s+)?(?:adresse|envoye|ecrit|redige|publie|transmis|remis)\w*|\b(?:lettres?|courriers?)\s+(?:ouvertes?\s+)?(?:adresse|envoye|ecrit|redige|publie|transmis|remis)\w*/;
const GN_ACTEURS = (a) => (a.includes('parents') && a.includes('enseignants') ? 'des parents et des enseignants' : a.includes('parents') ? 'des parents' : a.includes('enseignants') ? 'des enseignants et personnels' : 'un collectif ou une association');
export function libelleMobilisation(mesure, realisation, acteurs) {
  const t = MOBILISATIONS.find(([m]) => m === mesure)?.[2];
  const gn = GN_ACTEURS(acteurs || []);
  const verbe = (v) => (gn.startsWith('un ') ? v.replace(/^ont /, 'a ').replace(/^se sont /, 's’est ') : v);   // « un collectif ou une association a tenu… » (singulier)
  return t ? `Selon la presse, ${gn} ${verbe(realisation === 'réalisée' ? t.realisee : t.annoncee)}.` : null;
}
// « la Ville de Paris », « la mairie de Villeurbanne » : acteur NOMMÉ et territoire de la mesure, tels qu'écrits.
const ACTEUR_NOMME = /\b(?:la\s+)?([Vv]ille|[Mm]airie|[Mm]unicipalité|[Cc]ommune|[Pp]réfecture|[Rr]ectorat)\s+(?:de|d['’])\s*([A-ZÀ-Ý][\p{L}'’-]*(?:\s+[A-ZÀ-Ý][\p{L}'’-]*){0,2})/u;
const acteurNomme = (phrase) => { const m = ACTEUR_NOMME.exec(phrase); return m ? { acteur_nomme: `${m[1][0].toUpperCase()}${m[1].slice(1)} de ${m[2]}`, territoire: m[2] } : {}; };

const jetonsEtab = (e) => norm(e).split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !['ecole', 'maternelle', 'elementaire', 'college', 'lycee', 'creche', 'periscolaire', 'centre', 'loisirs'].includes(w));
// Coupe aux fins de phrase seulement : les guillemets à espaces de la presse (« " texte " ») ne sont pas des frontières.
// Les crédits photo (« © Radio France – Prénom Nom ») collés à une phrase sont retirés : jamais un nom de journaliste dans une citation.
// Bandeau d'alerte + bouton « fermer » + fil d'Ariane collés au titre (Actu.fr : « …orages en France fermer Actu Normandie Calvados Rots <titre> <chapeau> ») : ce qui précède le fil d'Ariane n'est pas
// l'article. Sans cela le bouton « fermer » devant « centre de loisirs » était lu comme « la structure a été fermée » (fait faux proposé à la validation, 17/11/2026).
const sansChromeDePage = (s) => s.replace(/^.*?\bfermer\s+(?=Actu\b|Accueil\b)/, '');
const decoupe = (corps) => String(corps || '').split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý"«])|\n+/).map((s) => sansChromeDePage(s.replace(/\s*©.*$/, '').replace(/\s+/g, ' ').trim()))
  // Un « À lire aussi » est le titre d'un AUTRE article : jamais une phrase de celui-ci, donc jamais une preuve (même sur un corps déjà mémorisé).
  .filter((s) => s.length >= 25 && !estPisteDeNavigation(s));

/** Territoire NOMMÉ par la phrase (« rassemblés à Paris ») — jamais la commune de l'affaire dont on est parti. */
// (`\b` ne voit pas les lettres accentuées : « à » s'ancre par lookbehind.)
const TERRITOIRE_RE = /(?<![\p{L}])(?:à\s+travers|à|au|aux|en|dans|(?:la\s+)?(?:mairie|ville)\s+de|(?:le\s+)?(?:tribunal|palais de justice|préfecture|rectorat)\s+(?:judiciaire\s+|correctionnel\s+)?(?:de|d['’]))(?:\s+|(?<=['’]))(?:la\s+ville\s+de\s+)?([A-ZÀ-Ý][\p{L}'’-]+(?:[ -][A-ZÀ-Ý][\p{L}'’-]+){0,2})/gu;
// Une phrase qui nomme PLUSIEURS territoires (« dans le 7e arrondissement parisien et à Montreuil ») n'a aucun territoire unique : en retenir un seul, c'est
// attribuer le fait à un lieu et faire disparaître l'autre. Le territoire reste « non établi » ; le fait n'ira vers aucun Hub par déduction.
/** Tous les territoires NOMMÉS par une phrase, dans l'ordre (« le 7e arrondissement parisien et à Montreuil » → Paris 7e, Montreuil). */
export const territoiresDePhrase = (phrase) => {
  const lieux = [...String(phrase || '').matchAll(TERRITOIRE_RE)].map((m) => m[1]);
  for (const m of String(phrase || '').matchAll(/\b(\d{1,2})\s*(?:er|e|eme|ème)\s*(?:<sup>[^<]*<\/sup>\s*)?arrondissement\s+(?:parisien|de\s+Paris)/giu)) lieux.unshift(`Paris ${m[1]}e`);
  const vus = new Set();
  return lieux.filter((l) => { const k = norm(l); if (vus.has(k)) return false; vus.add(k); return true; });
};
/**
 * Une phrase qui nomme PLUSIEURS territoires n'a pas UN territoire : le fait n'est rattaché à aucun (aucune page déduite) mais il n'est NI abandonné NI caché — il garde la
 * liste `territoires` et reste proposé à l'éditeur avec la mention « plusieurs territoires nommés : … » (revue explicite, décision humaine, rien d'automatique).
 */
const avecTerritoires = (f) => {
  if (f.nature !== 'mobilisation' || f.territoire) return f;
  const multi = f.evidence.map(territoiresDePhrase).find((l) => l.length > 1);
  return multi ? { ...f, territoires: multi } : f;
};
const territoireDe = (phrase) => {
  const lieux = [...String(phrase || '').matchAll(TERRITOIRE_RE)].map((m) => m[1]);
  if (new Set(lieux.map(norm)).size > 1) return null;
  if (lieux.length && !/^paris\b/.test(norm(lieux[0])) && /\b\d{1,2}\s*(?:er|e|eme|ème)?\s*arrondissement\b/i.test(norm(phrase))) return null;
  return lieux[0] ?? null;
};

/**
 * Réactions et mesures d'institutions rapportées par un ARTICLE ENTIER (et non seulement par la citation qui porte l'événement
 * judiciaire). Fonction PURE, sans modèle : même vocabulaire fermé et mêmes libellés publics que `detecterInstitutionnel`.
 *
 * PORTÉE. « établissement » seulement si la phrase NOMME l'établissement de l'affaire ; sinon « territoire » : une politique municipale
 * qui vise plusieurs structures n'est pas un événement propre à cet établissement (jamais rattachée automatiquement à sa fiche).
 * Une mesure vue dans plusieurs phrases n'est comptée qu'une fois ; « réalisée » exige que TOUTES ses phrases le soient.
 * @returns {Array<{event_type:string, mesure:string, realisation:'annoncée'|'réalisée', portee:'établissement'|'territoire', acteur:string,
 *                  event_date:string|null, event_period:string|null, libelle_public:string, evidence:string[]}>}
 */
export function extraireReactions(corps, { etablissement = '', anneeRef: anneeRefMeta = null, autres = [], titre = '', lieAffaire = false, commune = '', soeursMemeEtablissement = false } = {}) {
  // Date de référence : celle que l'article ÉCRIT (« Diffusé le lundi 16 novembre 2026 ») prime sur la métadonnée de parution quand elles diffèrent de moins d'une semaine.
  const anneeRef = dateDuCorps(corps, anneeRefMeta) ?? anneeRefMeta;
  const jetons = jetonsEtab(etablissement);
  // `titre` : titre de la page. Il repère l'article mais ne l'étaye pas : un fait dont TOUTES les citations sont ce titre n'est pas retenu.
  const estTitre = (e) => !!titre && norm(e) === norm(titre);
  // Jetons des AUTRES établissements du même territoire : une phrase qui les nomme parle de plusieurs structures (portée territoire).
  const jetonsAutres = autres.flatMap((e) => jetonsEtab(e)).filter((t) => !jetons.includes(t));
  const parMesure = new Map();
  const corpsNorm = norm(corps);
  const articleMultiAffaires = jetonsAutres.some((t) => corpsNorm.includes(t));   // l'article parle aussi d'autres établissements du territoire
  // Phrases avec leur paragraphe : une phrase impersonnelle ne reprend l'acteur de la phrase précédente que dans le MÊME paragraphe.
  const decoupees = String(corps || '').split(/\n{2,}/).flatMap((b, bi) => decoupe(b).map((p) => [p, bi]));
  const phrases = decoupees.map((x) => x[0]);
  const bloc = decoupees.map((x) => x[1]);
  // Mobilisations collectives (parents, enseignants…) : un événement par type, acteur(s) COLLECTIF(S), jamais de parole citée.
  for (const phrase of phrases) {
    const n = norm(phrase);
    const acteursPhrase = acteursCollectifs(n);
    if (!acteursPhrase.length) continue;
    for (const [mesure, motif] of MOBILISATIONS) {
      if (!motif.test(n)) continue;
      // « mobilisation » générique : seulement si la phrase ne décrit pas une forme précise (rassemblement, pétition, lettre) — sinon c'est cette forme qui est rapportée.
      if (mesure === 'mobilisation' && MOBILISATIONS.some(([m, re]) => m !== 'mobilisation' && re.test(n))) continue;
      const acteurs = mesure === 'lettre_ouverte' ? auteursDuCourrier(n) : acteursPhrase;
      if (!acteurs.length) continue;   // courrier sans auteur collectif ÉCRIT : rien d'affirmé (revue humaine)
      // Un titre (« … parents et enseignants rassemblés à l'école ») et la phrase du corps rapportent le MÊME rassemblement : « réalisé » dès
      // qu'une phrase l'établit (participe passé ou verbe d'accomplissement) sans marque d'annonce ; sinon « annoncé » (doute = annoncé).
      const passe = ACCOMPLI.test(n) || /\b(?:rassembl|reuni|mobilis)\w*s\b/.test(n) || (mesure === 'mobilisation' && MOBILISATION_ACCOMPLIE.test(n)) || (mesure === 'lettre_ouverte' && (COURRIER_ACCOMPLI.test(n) || COURRIER_CADRE_EXISTANT.test(n)));
      const realisation = passe && !annonceFuture(n) ? 'réalisée' : 'annoncée';
      const nomme = !!jetons.length && jetons.some((t) => n.includes(t));
      const multi = jetonsAutres.some((t) => n.includes(t));
      // Lien à l'AFFAIRE : la phrase se rapporte explicitement à la PROCÉDURE de l'affaire (« en soutien aux familles de cette procédure »), dans un article rattaché à l'affaire et qui ne
      // parle pas d'autres établissements du territoire. « Cette affaire » seule (l'origine d'un mouvement) ne suffit pas : la mobilisation n'est alors pas propre à l'établissement.
      // Plusieurs affaires au même établissement (ex. deux procédures distinctes à Aqueduc) : « cette procédure » ne désigne plus une affaire — aucun lien automatique.
      const lieeProcedure = lieAffaire && !multi && !soeursMemeEtablissement && /\b(?:cette|ce)\s+(?:procedure|proces|audience)\b/.test(n);
      const origine = !lieeProcedure && /\bcette\s+affaire\b/.test(n);
      const d = dateEcrite(phrase, anneeRef, { avenir: realisation === 'annoncée' && PRESENT_ANNONCE.test(n) });
      // UN fait par (type, jour) : deux rassemblements de jours différents ne fusionnent pas ; une phrase sans date rejoint le fait déjà vu.
      const cle = [...parMesure.keys()].find((k) => k.startsWith(`mob:${mesure}|`) && (!d.date || !parMesure.get(k).event_date || parMesure.get(k).event_date === d.date)) ?? `mob:${mesure}|${d.date ?? d.periode ?? parMesure.size}`;
      const f = parMesure.get(cle);
      if (!f) parMesure.set(cle, { event_type: 'mobilisation', nature: 'mobilisation', mesure, realisation, portee: (nomme && !multi) || lieeProcedure ? 'établissement' : 'territoire', acteur: acteurs.join(', '), acteurs, event_date: d.date, event_period: d.periode, evidence: [phrase], territoire: territoireDe(phrase), _nomme: nomme && !multi, ...(lieeProcedure ? { lien: 'procédure' } : origine ? { lien: 'origine' } : {}) });
      else {
        f.event_date ||= d.date; f.event_period ||= d.periode; f.territoire ||= territoireDe(phrase);
        for (const a of acteurs) if (!f.acteurs.includes(a)) f.acteurs.push(a);
        if (realisation === 'réalisée') f.realisation = 'réalisée';
        if (lieeProcedure && f.portee !== 'établissement') { f.portee = 'établissement'; f.lien = 'procédure'; f.evidence.unshift(phrase); }
        if (nomme && !multi && !f._nomme) { f._nomme = true; f.portee = 'établissement'; f.evidence.unshift(phrase); }
        else if (f.evidence.length < 2) f.evidence.push(phrase);
        f.evidence = f.evidence.slice(0, 2);
        f.acteur = f.acteurs.join(', ');
      }
    }
  }
  // Date de l'ÉVÉNEMENT établie ailleurs dans le même article (légende « … à Paris, le 21 mars 2026 ») : adoptée seulement si elle porte une année
  // écrite et si l'article n'en nomme qu'une pour ce type de mobilisation. La date de PUBLICATION n'est jamais la date du rassemblement.
  for (const f of parMesure.values()) {
    if (f.nature !== 'mobilisation' || f.event_date) continue;
    const motif = MOBILISATIONS.find(([m]) => m === f.mesure)[1];
    const datees = phrases.filter((p) => motif.test(norm(p)) && /\b\d{4}\b/.test(p)).map((p) => [dateEcrite(p, anneeRef).date, p]).filter(([d]) => d);
    if (datees.length && new Set(datees.map(([d]) => d)).size === 1) {
      f.event_date = datees[0][0]; f.event_period = null;
      if (f.evidence.length < 2) f.evidence.push(datees[0][1]);
    }
  }
  for (let i = 0; i < phrases.length; i++) {
    // Une mesure dont l'acteur est nommé dans la phrase SUIVANTE (« Une commission indépendante sera installée. Elle auditera les
    // processus de la commune. ») : les deux phrases forment alors UNE citation — jamais un acteur recoupé entre deux citations.
    let phrase = phrases[i];
    const unePhraseMesure = (p) => MESURES.some(([m, re]) => m !== 'suspension_agent' && re.test(norm(p)));
    // Phrase IMPERSONNELLE (« Un temps d'échange sera organisé… ») sans acteur, juste après la phrase du MÊME paragraphe qui nomme l'institution :
    // les deux phrases forment UNE citation (l'acteur et la mesure sont tous deux écrits). Un verbe actif ou un autre paragraphe : aucune attribution.
    let propre = null;   // phrase qui PORTE la mesure quand la citation en réunit deux : mesure, date et réalisation ne viennent que d'elle
    if (!ACTEUR.test(norm(phrase)) && i > 0 && bloc[i - 1] === bloc[i] && ACTEUR.test(norm(phrases[i - 1])) && PASSIF.test(norm(phrase)) && unePhraseMesure(phrase)) { propre = phrase; phrase = `${phrases[i - 1]} ${phrase}`; }
    else if (!ACTEUR.test(norm(phrase)) && phrases[i + 1] && unePhraseMesure(phrase)) phrase = `${phrase} ${phrases[i + 1]}`;
    const n = norm(phrase);
    const acteur = ACTEUR.exec(n)?.[1];
    if (!acteur) continue;
    for (const [mesure, motif] of MESURES) {
      if (mesure === 'suspension_agent' || !motif.test(propre ? norm(propre) : n)) continue;
      // Un plan d'action cité seulement comme CONTEXTE d'un autre acte (« la convention citoyenne, présentée comme l'une des mesures phare de son plan d'action,
      // a rendu ses conclusions le 23 juin ») n'est pas l'annonce d'un plan : la phrase rapporte la remise de conclusions, qu'aucun libellé fermé ne couvre.
      if (mesure === 'plan_action_encadrement' && planSeulementEnContexte(propre ?? n)) continue;
      if (RAPPEL_ANCIEN_CONSTAT.test(propre ? norm(propre) : n)) continue;   // « Dès 2015, l'Inspection générale avait pointé… » : constat ancien rappelé, pas une mesure
      const realisation = realisationDe(propre ?? phrase);
      // Lien à l'affaire ≠ étendue. Le rattachement de l'ARTICLE aide à comprendre le fait, il ne décide pas seul de sa portée : la réponse reste liée à l'affaire
      // (même si la mesure vise plusieurs structures ; étendue conservée à part dans `territoire`) SEULEMENT si le contexte ne la contredit pas :
      //   · la phrase, ou l'article, ne nomme pas d'autres établissements du même territoire (article multi-affaires : le lien est incertain) ;
      //   · l'acteur n'est pas explicitement celui d'un AUTRE territoire que la commune de l'affaire.
      // Doute ⇒ « territoire » (jamais une attribution forcée à l'affaire).
      const nomme = jetons.length && jetons.some((t) => n.includes(t));
      const nommeTerr = acteurNomme(phrase);
      const memeTerritoire = !nommeTerr.territoire || (!!commune && (norm(commune).startsWith(norm(nommeTerr.territoire)) || norm(nommeTerr.territoire).startsWith(norm(commune))));
      const lie = lieAffaire && !articleMultiAffaires && !jetonsAutres.some((t) => n.includes(t)) && memeTerritoire;
      const portee = nomme || lie ? 'établissement' : 'territoire';
      const communal = !nommeTerr.territoire && lieAffaire && commune && MUNICIPAL.test(acteur) ? commune.replace(/\s+\d+\s*(?:er|e|eme)?$/i, '') : null;
      const d = dateEcrite(propre ?? phrase, anneeRef);
      const f = parMesure.get(mesure);
      if (!f) parMesure.set(mesure, { event_type: 'réponse_institutionnelle', nature: 'mesure', mesure, realisation, portee, acteur, ...nommeTerr, ...(communal ? { territoire: communal } : {}), event_date: d.date, event_period: d.periode, evidence: [phrase] });
      else {
        if (realisation === 'annoncée') f.realisation = 'annoncée';
        if (portee === 'établissement') f.portee = 'établissement';
        f.event_date ||= d.date; f.event_period ||= d.periode;
        if (f.evidence.length < 2) f.evidence.push(phrase);
      }
    }
  }
  return [...parMesure.values()].filter((f) => !f.evidence.every(estTitre)).map(avecTerritoires).map(({ _nomme, ...f }) => (f.nature === 'mobilisation' && ((f.portee !== 'territoire' && f.lien !== 'procédure') || !f.territoire) ? (delete f.territoire, f) : f)).map((f) => ({ ...f,libelle_public: f.nature === 'mobilisation' ? libelleMobilisation(f.mesure, f.realisation, f.acteurs) : libelleInstitutionnel(f.mesure, f.realisation) }));
}

/**
 * Cherche, parmi des citations LITTÉRALES déjà vérifiées, un fait institutionnel : un acteur institutionnel ET une mesure
 * dans la MÊME citation (jamais recoupé entre deux citations). Une mesure sans acteur (« l'animateur a été suspendu » par
 * son employeur non nommé) ne suffit pas ; un acteur sans mesure (le maire « est choqué ») non plus.
 * @param {string[]} citations
 * @returns {null | { event_type:'suspension'|'réponse_institutionnelle', mesure:string, realisation:'annoncée'|'réalisée',
 *                    libelle_public:string, citation:string }}
 */
export function detecterInstitutionnel(citations) {
  for (const brut of citations || []) {
    const c = String(brut || '').replace(/\s+/g, ' ').trim();
    const n = norm(c);
    const decl = c.length >= 25 ? DECLARATIONS.find(([, m]) => m.test(n)) : null;
    if (decl) return { event_type: 'réponse_institutionnelle', mesure: decl[0], realisation: null, libelle_public: LIBELLES_DECLARATION[decl[0]], citation: c };
    if (c.length < 25 || !ACTEUR.test(n)) continue;
    for (const [mesure, motif] of MESURES) {
      if (!motif.test(n)) continue;
      if (RAPPEL_ANCIEN_CONSTAT.test(n)) continue;   // constat ancien rappelé : ni mesure annoncée ni mesure conduite
      const realisation = realisationDe(c);
      return {
        event_type: mesure === 'suspension_agent' ? 'suspension' : 'réponse_institutionnelle',
        mesure, realisation, libelle_public: libelleInstitutionnel(mesure, realisation), citation: c,
      };
    }
  }
  return null;
}
