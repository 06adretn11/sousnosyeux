// =====================================================================
// scripts/lib/social-editorial.mjs — PILOTE ÉDITORIAL SOCIAL V3 : composition X / Facebook À PARTIR DE LA MATIÈRE DÉJÀ APPROUVÉE. Fonctions PURES.
//
// Ce module ne rédige RIEN. Un post est une suite de SEGMENTS ; chaque segment est soit
//   · un GABARIT fixe de la liste blanche GABARITS (ponctuation, libellés « Source : », « Contexte, sources et suivi : »),
//     dont les champs viennent de la fiche carte publique (établissement, commune, département) ou d'une table fixe (LIBELLES) ;
//   · une phrase APPROUVÉE reprise À L'IDENTIQUE : dossier de fiche approuvée (empreinte = celle du GO), événement validé (Neon → evenements.json),
//     information validée (matiere), réaction attribuée du dossier, ou formulation officielle du site (web/src/lib/etat-wording.ts).
// Le contrôleur `verifierPost` RECONSTRUIT indépendamment l'ensemble des valeurs autorisées depuis les données brutes et refuse toute valeur
// qui n'y figure pas : c'est la preuve « 0 invention ». Aucun modèle, aucun réseau, aucun Buffer, aucune base.
//
// N'est PAS branché sur le pipeline de diffusion (scripts/diffuser-social.mjs → composerMessage) : sans GO éditorial d'Adrien, rien ne change en production.
// =====================================================================
import { hashDossier, urlsDe, MEDIAS_PAYANTS } from './fiche-page.mjs';
import { RE_NOMBRE_ENFANTS, RE_AGE_ENFANT, RE_AGE_MIS_EN_CAUSE, RE_PROCHE_VICTIME } from './fiche-extraction.mjs';
import { lienDiffusion, LIMITE_X, LONGUEUR_LIEN_X, STATUTS_DIFFUSABLES, statutDiffusable, rang } from './diffusion-sociale.mjs';
import { titreEditorial } from './format-abonnement.mjs';
import { detecterNoms } from './detecteur-noms.mjs';
import { contexteNoms } from './contexte-noms.mjs';

export const VERSION = 'pilote-social-v4.1';
export const FAMILLES = Object.freeze(['nouvelle_affaire', 'evolution', 'declaration_association', 'declaration_victime']);
// Longueur LISIBLE d'un post Facebook, URL comprises pour 23 caractères (comme X) : les adresses longues des médias ne doivent pas évincer le contexte (défaut V3).
// Au-delà, le contexte facultatif est retiré (jamais coupé).
const LIMITE_FB_LISIBLE = 1400;
const MAX_CONTEXTE_FB = 2;
// Crédibilité : en plus du contexte tiré du média du fait, UNE phrase approuvée d'un AUTRE média (déjà rattaché à l'affaire, lu par SNY) quand il en existe une.
const MAX_CONTEXTE_AUTRE_MEDIA = 1;
// Sources liées au plus : le visuel affiche toutes les lignes « Source » de la légende, trois au plus (instagram-visuel MAX_SOURCES_AFFICHEES) — 28/12.
const MAX_SOURCES_LIEES = 3;

export const plat = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const dateLongue = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? `${Number(m[3]) === 1 ? '1er' : Number(m[3])} ${MOIS[Number(m[2]) - 1]} ${m[1]}` : null; };
/**
 * Repère temporel d'un FAIT (doctrine sociale du 11/12/2026, A) : jour connu → « le 8 décembre 2026 » ; mois seul (« AAAA-MM ») → « en décembre 2026 » ; sinon null.
 * Jamais de jour inventé. (Limite : une date partielle déjà normalisée en AAAA-MM-01 par l'import n'est plus distinguable d'un 1er du mois.)
 */
export const quandFait = (d) => { const s = String(d ?? ''); if (/^\d{4}-\d{2}-\d{2}/.test(s)) return `le ${dateLongue(s)}`; const m = /^(\d{4})-(\d{2})$/.exec(s); return m ? `en ${MOIS[Number(m[2]) - 1]} ${m[1]}` : null; };
/**
 * Libellé d'évolution (table FIXE LIBELLES.evolution) situé dans le temps (A/E, 11/12) : fait daté → « remise en liberté le 8 décembre 2026 » ; fait NON daté mais source
 * datée → « remise en liberté (information datée du 8 décembre 2026) » : la date dite est celle de l'INFORMATION, jamais un jour d'acte inventé ; jamais « le » vide.
 */
export function libelleEvolution(cle, evt) {
  const g = LIBELLES.evolution[cle];
  if (!g) return null;
  const q = quandFait(evt?.date);
  if (q) return g.replace('{quand}', q);
  const di = dateLongue(evt?.source?.publie_le);
  return di ? `${g.replace(/ ?\{quand\}/, '')} (information datée du ${di})` : null;
}
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
/**
 * « ce jeudi » est RÉSOLU (E, 11/12) quand le post affiche, dans son libellé fixe, la date établie du fait (« audience le 19 février 2026 ») et que ce jour EST un jeudi :
 * le lecteur lit la date. « hier », « demain », « jeudi dernier » ne sont jamais résolus ainsi (ils dépendent de la date de l'article).
 */
export function jourResolu(relative, segs) {
  const j = /(?:ce|cette)\s+(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)/i.exec(String(relative));
  if (!j) return false;
  return (segs || []).some((s) => {
    const m = new RegExp(`\\ble (\\d{1,2})(?:er)? (${MOIS.join('|')}) (\\d{4})`).exec(String(s.champs?.libelle?.valeur ?? ''));
    return m && JOURS[new Date(Date.UTC(Number(m[3]), MOIS.indexOf(m[2]), Number(m[1]))).getUTCDay()] === j[1].toLowerCase();
  });
}
/** Date relative non résolue (« ce mercredi », « hier », « jeudi dernier ») : lue après sa date de publication, elle situe mal le fait (E, 11/12). */
export const RE_DATE_RELATIVE = /(?:^|[^\p{L}])(?:(?:ce|cette)\s+(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|matin|soir|week-end)|(?:avant-)?hier|aujourd['’]hui|(?:après-)?demain|(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s+(?:dernier|prochain))(?![\p{L}])/iu;

// ---------------------------------------------------------------------
// LISTES BLANCHES : seuls textes qui ne sont pas des phrases approuvées. Aucun ne contient d'affirmation factuelle sur une affaire.
// ---------------------------------------------------------------------
export const GABARITS = Object.freeze({
  accroche_fb: '{commune} ({departement}) — {etablissement} : {libelle}',
  // V4 — le fait avant la procédure : l'accroche dit AUSSI l'objet de la procédure. {qualif} est un EXTRAIT EXACT d'une phrase approuvée qui porte ce statut
  // (« mis en examen pour viol sur mineur » → « viol sur mineur ») ; le contrôleur vérifie qu'il en est une sous-chaîne.
  accroche_fb_qualif: '{commune} ({departement}) — {etablissement} : {libelle} pour {qualif}',
  accroche_x: '{commune} · {etablissement}',
  // Établissement sans nom public (valeur de substitution « … non nommé(e) », « autre ») — 28/12/2026 : le LIEU seul, jamais la valeur technique (etablissementPublic).
  accroche_fb_lieu: '{commune} ({departement}) : {libelle}',
  accroche_fb_qualif_lieu: '{commune} ({departement}) : {libelle} pour {qualif}',
  accroche_x_lieu: '{commune}',
  // PREMIÈRE MISE EN LIGNE d'une affaire ancienne (doctrine sociale du 11/12/2026, D) : l'actualité est l'ajout sur SNY, jamais une « nouvelle affaire judiciaire » ;
  // la date de l'information (celle de l'article lié) est visible en tête.
  entete_ajout: 'Nouvelle affaire ajoutée sur Sous nos yeux (information publiée par la presse le {date}).',
  fait_x: '{commune} · {etablissement} : {libelle} pour {qualif} (selon {media}).',
  fait_x_lieu: '{commune} : {libelle} pour {qualif} (selon {media}).',
  phrase: '{phrase}',
  libelle_evenement: '{libelle} (selon {media}).', // le point final du libellé est reporté après l'attribution (typographie seule)
  // Même forme pour une phrase approuvée du dossier qui ne nomme AUCUN média mais dont l'étape du dossier documente l'article (10/12/2026, Paris 0151 :
  // le lien « Source » doit être celui d'un média nommé — le texte le nomme désormais, sans rien rédiger).
  phrase_selon: '{phrase} (selon {media}).',
  parole: '{acteur} ({qualite}, {date}) : « {citation} »',
  // X, prise de parole (format standard) : l'évocation est une phrase approuvée par l'éditeur pour la citation exacte (data/evocations-paroles.json) ; la citation elle-même est sur le visuel.
  parole_x: '{commune} · {lieu} : {acteur} évoque {evocation}.',
  parole_x_lieu: '{commune} : {acteur} évoque {evocation}.',
  source_fb: 'Source : {media}, {date} — {url}',
  // X (format validé par Adrien le 19/11/2026) : le fait, puis « Source : <média> », l'adresse de l'article, « A suivre sur SNY : <fiche> » — une ligne chacun (un seul retour à la ligne entre les blocs).
  source_x: 'Source : {media}\n{url}',
  source_x_compact: '{url}', // pied compact (ligne « Source : <média> » retirée, jamais le contenu ni l'adresse) — seulement si aucune option fidèle ne tient avec la ligne « Source : »
  // RENVOI VERS LA FICHE (mandat « visibilité sociale », 04/12/2026). X : accroche complète, sinon la forme courte validée le 19/11 (jamais de lien SNY retiré tant qu'une forme tient).
  // Affaire close (condamnation définitive) : pas de « suivez l'évolution », le renvoi annonce le dossier.
  suivi_x: 'Suivez l’évolution de cette affaire sur Sous nos yeux : {lien}',
  suivi_x_clos: 'Chronologie et sources de cette affaire sur Sous nos yeux : {lien}',
  suivi_x_court: 'A suivre sur SNY : {lien}',
  suivi_fb: 'Retrouvez la chronologie de cette affaire, ses évolutions judiciaires et les sources sur Sous nos yeux : {lien}',
  // CTA CONTEXTUALISÉ (28/12/2026) : seulement quand le post AFFICHE une enquête administrative décidée (phrase approuvée de fonction « enquete_administrative ») — jamais une promesse de résultat.
  // INSTAGRAM : une légende n'est pas cliquable. La source reste NOMMÉE et DATÉE (l'adresse reste portée par le champ `url`, qui prouve le rattachement mais n'est pas rendue) ;
  // le renvoi est le nom du site en clair, jamais un lien présenté comme cliquable. « Lien en bio » seulement quand la bio du compte porte ce lien (BIO_INSTAGRAM_AVEC_LIEN).
  source_ig: 'Source : {media}, {date}.',
  suivi_ig: 'Retrouvez la chronologie de cette affaire, ses évolutions judiciaires et les sources sur Sous nos yeux : sousnosyeux.org',
  suivi_ig_bio: 'Retrouvez la chronologie de cette affaire, ses évolutions judiciaires et les sources sur Sous nos yeux : sousnosyeux.org (lien en bio).',
  // FORMAT EXPÉRIMENTAL « ABONNEMENT » (15/12/2026, scripts/lib/format-abonnement.mjs) — seulement pour les affaires de data/social-format-abonnement.json.
  // {titre} : table fixe (type d'affaire × structure, faits allégués) ; {libelle} : table fixe LIBELLES. La ligne « recensée » distingue l'entrée dans le recensement d'un fait récent.
  titre_abo: '{titre} : {libelle}.',
  recensee_abo: 'Nouvelle affaire recensée par Sous nos yeux.',
  accroche_abo_sans_dep: '{commune}, {etablissement}.',
  accroche_abo_lieu: '{commune} ({departement}).',
  accroche_abo: '{commune} ({departement}), {etablissement}.', // le statut est déjà dans le titre : l'accroche ne garde que le lieu (champ libelle conservé pour le visuel)
  cta_abo: 'Abonnez-vous pour suivre les suites de cette affaire : Sous nos yeux relaie les évolutions documentées par la presse.',
});
// Bio d'@sousnosyeux_org constatée SANS lien vers sousnosyeux.org le 04/12/2026 : passer à true UNIQUEMENT après avoir ajouté le lien dans la bio (et constaté qu'il s'affiche).
export const BIO_INSTAGRAM_AVEC_LIEN = false;
/**
 * Étapes de fiche relayées (règle maîtresse, arbitrage d'Adrien le 03/12 : une mesure de DÉTENTION ou de LIBERTÉ est une étape importante de la judiciarisation).
 * Audience, appel, renvoi : par leur type. Remise en liberté, placement en détention provisoire : par le texte approuvé de l'étape, quel que soit son type,
 * et seulement si la mesure est RAPPORTÉE comme prise (jamais requise, demandée, refusée, ni un état « depuis »).
 * PROCÈS — arbitrage du 11/12/2026 (doctrine sociale B), qui REMPLACE celui du 03/12 (« toute information sur un procès fait l'objet d'une proposition ») : toute
 * matière SIGNIFICATIVE d'un procès est ÉVALUÉE ; ouverture confirmée et verdict sont prioritaires (P0) ; réquisitions, témoignages à la barre et autres apports
 * d'audience sont sélectionnés selon leur apport (P1, prioriteMatiere de relais-social). Pas de proposition quotidienne automatique, pas de veto faute de changement
 * de statut. Une étape dont le texte rapporte une audience de jugement est typée « audience », quel que soit son type ; une phrase qui ne fait que rappeler la peine
 * ENCOURUE est du contexte, pas une étape (SOC-NON-DATE n° 29). Les autres règles (fraîcheur, GO) s'appliquent inchangées. Rend le type relayé, ou null.
 */
export function typeEtapeRelayee(e) {
  if (['audience', 'appel', 'renvoi'].includes(e?.type)) return e.type;
  const t = String(e?.texte ?? '');
  if (/\bencour(?:t|ent|ue?s?)\b|risqu\w*\s+jusqu/i.test(t) && !/requi|réquisit|condamn|verdict|délibéré|s['’]est ouvert|à la barre/i.test(t)) return null;
  if (!/requi|demand|refus|rejet|sollicit|réclam/i.test(t)) {
    if (/(?:a|ont) été (?:remise?s? en liberté|libérée?s?)|(?:ordonné|obtenu|décidé|confirmé) (?:en appel )?(?:la |sa )?remise en liberté|a remis \S+(?: \S+)? en liberté|a quitté la détention/i.test(t)) return 'remise_en_liberte';
    if (/(?:a|ont) été (?:mise?s? en examen (?:et|puis) )?(?:placée?s? en détention provisoire|écrouée?s?|incarcérée?s?)|(?:et|puis) (?:placée?s? en détention provisoire|écrouée?s?)|(?:ordonné|décidé) (?:la |le )?(?:mise en |placement en )?détention provisoire/i.test(t)) return 'placement_en_detention';
  }
  if (/\bproc[eè]s\b(?!-verbal)|cour criminelle|cour d['’]assises|tribunal correctionnel|à la barre|réquisitions?\b|réquisitoire|(?:ans|mois)[^.]{0,40}\brequis|délibéré|plaidoirie|verdict/i.test(t)) return 'audience';
  return null;
}
/** « procès » n'est écrit que si l'étape parle d'un jugement ; sinon « audience » (Soyaux 03/12 : audience sur l'appel d'une remise en liberté, pas un procès). */
export const RE_JUGEMENT = /\bproc[eè]s\b(?!-verbal)|cour criminelle|cour d['’]assises|tribunal correctionnel|\bjug(?:é|ée|és|ées|ement)(?=$|[^a-zà-ÿ])|réquisitions?\b|délibéré|verdict|plaidoirie/i;
/** Fait principal de l'accroche : une table FIXE indexée par le statut public / le type d'événement validé. Jamais un texte libre. */
export const LIBELLES = Object.freeze({
  // « enquête ouverte » et non « enquête en cours » : que l'enquête se poursuive aujourd'hui n'est établi par aucune source (V4, S01 : aucun développement après juillet).
  nouvelle_affaire: { 'plainte': 'plainte déposée', 'enquête': 'enquête ouverte', 'mise en examen': 'mise en examen', 'procès': 'affaire au stade du procès', 'condamnation non définitive': 'condamnation prononcée', 'condamnation définitive': 'condamnation définitive' },
  // {quand} : repère du fait (« le 8 décembre 2026 », « en décembre 2026 ») ; sans lui, libelleEvolution date l'INFORMATION — jamais « le » vide (A, 11/12).
  evolution: { remise_en_liberte: 'remise en liberté {quand}', placement_en_detention: 'placement en détention provisoire {quand}', mise_en_examen: 'mise en examen {quand}','décision|condamnation non définitive': 'condamnation prononcée {quand}', 'décision|condamnation définitive': 'condamnation définitive {quand}', enquête: 'enquête ouverte {quand}', audience: 'procès {quand}', audience_simple: 'audience {quand}', audience_appel: 'audience d’appel {quand}', appel: 'appel interjeté', renvoi: 'renvoi devant la juridiction {quand}' },
  declaration_association: 'déclaration de {acteur}',
  declaration_victime: 'prise de parole de {acteur}',
});
/** Établissement sans le « de <commune> » final quand la commune est déjà en tête (« centre de loisirs de Rots » → « centre de loisirs »). Seul usage : le format X des prises de parole. */
export const lieuCourt = (e) => {
  const c = String(e?.commune ?? ''), t = String(etablissementPublic(e) ?? '');
  const fin = new RegExp(`\\s+(?:de|du|d['’]|à)\\s*${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  return c && fin.test(t) ? t.replace(fin, '') : t;
};
/** « Une mère d’enfant concerné » → « une mère d’enfant concerné » au milieu d'une phrase ; un nom propre ou une fonction nommée reste tel quel. */
export const acteurEnPhrase = (a) => String(a ?? '').replace(/^(Un|Une) /, (m) => m.toLowerCase());
const espaces = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
/**
 * PRÉSENTATION PUBLIQUE DE L'ÉTABLISSEMENT (28/12/2026, FR-2026-0157 « autre non nommée ») — jamais une valeur technique de substitution sur un post, un visuel ou un
 * texte alternatif. Ordre : (1) le nom tel qu'écrit ; (2) la catégorie quand la valeur ou le type de structure de la carte l'établit (« collège », « école maternelle ») ;
 * (3) null ⇒ le lieu seul (gabarits « _lieu »). Rien n'est inventé ; la donnée source n'est pas modifiée. Seul point de passage (composeur ET contrôleur).
 */
export const RE_SANS_NOM = /(?<!\p{L})non nomm(?:é|ée|és|ées)(?!\p{L})|\(type non précisé\)/iu;
const CATEGORIES_STRUCTURE = Object.freeze({ 'maternelle': 'école maternelle', 'élémentaire': 'école élémentaire', 'périscolaire': 'accueil périscolaire', 'collège': 'collège', 'lycée': 'lycée', 'crèche': 'crèche', 'centre de loisirs': 'centre de loisirs', 'internat': 'internat' });
export function etablissementPublic(e) {
  const t = espaces(e?.etablissement);
  if (!t || plat(t) === 'autre') return CATEGORIES_STRUCTURE[e?.type_structure] ?? null;
  if (!RE_SANS_NOM.test(t)) return t;
  // Catégorie écrite dans la valeur elle-même : on retire les seules marques de substitution (parenthèses, « non nommé(e) ») et ce qui suit une virgule (lieu).
  const cat = espaces(t.replace(/\([^()]*\)/g, ' ').replace(new RegExp(RE_SANS_NOM.source, 'giu'), ' ').replace(/,.*$/, '').replace(/[\s/–-]+$/, ''));
  const brut = plat(cat);
  const type = Object.keys(CATEGORIES_STRUCTURE).find((k) => plat(k) === brut);
  if (type) return CATEGORIES_STRUCTURE[type];
  if (!brut || ['autre', 'etablissement', 'structure'].includes(brut)) return CATEGORIES_STRUCTURE[e?.type_structure] ?? null;
  // Catégorie seule : minuscule initiale en milieu de phrase ; un nom propre (« École de Mées ») reste tel quel.
  return /\s\p{Lu}/u.test(cat.slice(1)) ? cat : cat.charAt(0).toLowerCase() + cat.slice(1);
}
/** « prise de parole de une mère » serait fautif : l'article indéfini de l'attribution générique s'élide (« d’une mère », « d’un père »). */
export const libelleParole = (acteur) => { const a = String(acteur ?? ''); return /^(Un|Une) /.test(a) ? 'prise de parole d’' + a.replace(/^(Un|Une) /, (m) => m.toLowerCase()) : LIBELLES.declaration_victime.replace('{acteur}', a); };

// ---------------------------------------------------------------------
// GARDES DE CONTENU (sécurité des personnes) — appliquées à chaque candidat ET au texte final (défense en profondeur).
// ---------------------------------------------------------------------
// « mineurs de 15 ans » est une QUALIFICATION PÉNALE (moins de 15 ans), pas l'âge d'un enfant : seule exception, explicite.
const QUALIF_15 = /\bmineur(?:e)?s? de (?:moins de )?15 ans\b/gi;
// Désignation de la personne visée par sa FONCTION (distingue deux procédures d'un même établissement). Testée sur le texte APLATI (sans accents) : « éducatif » compris.
const RE_FONCTION = /\b(animat\w*|enseignan\w*|professeur\w*|atsem|agents?|directeur|directrice|educat\w*|surveillant\w*|cadre\w*|instituteur\w*|institutrice\w*|assistantes? maternelles?|auxiliaires?)\b/;
export const RE_DESIGNATION_ROLE = { test: (t) => RE_FONCTION.test(plat(t)) };
const RE_FONCTION_UNIQUE = /\b(?:directeur|directrice|proviseure?|chef d['’]établissement)\b(?!\s+(?:académique|adjointe?|des services|de cabinet|d['’]académie|de la publication|général|générale|départemental|régional))/i;

// ---------------------------------------------------------------------
// ARBITRAGES ÉDITORIAUX D'ADRIEN (12/11/2026) — docs/industrialisation/PILOTE_EDITORIAL_SOCIAL_V3.md §5. Toute modification exige un nouvel arbitrage.
//   A1 fonction de la personne visée : reprise telle qu'écrite dans la fiche approuvée (la valeur exacte de la carte reste bloquée) ;
//   A2 lien dont l'adresse / le titre porte un décompte : autorisé, à condition que le TEXTE du post n'en contienne aucun (gardes sur le texte) ;
//   A3 X minimal (phrase d'état du site) autorisé ; une phrase courte approuvée (`accroche_courte` du dossier) est utilisée en priorité quand elle existe ;
//   A4 mention fixe « Caractère définitif non documenté. » — appliquée par le PILOTE seulement (`reserveA4`) ; la formulation publique
//      (web/src/lib/etat-wording.ts) reste inchangée tant qu'une validation spécifique de son effet sur le site n'est pas donnée ;
//   A5 détails déjà approuvés sur la fiche (sexe d'un enfant, peine, FIJAIS) : repris tels quels, sans revue spécifique.
// ---------------------------------------------------------------------
export const ARBITRAGES = Object.freeze({ date: '2026-11-12', lienAvecDecompte: true, revueSexeEnfant: false });
// A6 (20/11/2026, Adrien) — DÉROGATION PAR AFFAIRE à la garde « rôle exact de la fiche ». SANS EFFET depuis D8 (05/12/2026, exécution du mandat du 01/12 —
// ETH-01, HUB-02, TXT-08) : « un rôle ou une fonction explicite ne déclenche pas une interdiction automatique » ; la garde du rôle exact n'existe plus pour aucune
// affaire. Liste conservée (exportée, référencée par docs/referentiel F5 et test-banc-social) pour la traçabilité de l'arbitrage A6.
export const DEROGATIONS_ROLE = Object.freeze(['FR-2026-0149']);
// Protection juridique (ETH-01/HUB-02) = jamais le nom d'un mis en cause ou d'une victime. Défense en profondeur : une personne désignée par un prénom et une
// initiale (« Paul X. », « Jean-Marc D… ») est refusée. Lettres Unicode (pas de \b devant « É » : piège connu, cf. « municipalité »).
const RE_PRENOM_INITIALE = /(?<!\p{L})\p{Lu}\p{Ll}+(?:-\p{Lu}\p{Ll}+)*\s+\p{Lu}(?:\.|…)(?!\p{L})/u;
export const REVUE_FONCTION_UNIQUE = 'fonction unique dans l’établissement (« le directeur », « la directrice »…) : peut désigner la personne — risque d’identification à apprécier (REVUE, n’empêche pas le GO)';
const RE_SEXE_ENFANT = /\b(?:une|cette|la) enfant\b|\bfillettes?\b|\bpetite fille\b|\bmineure\b/i;
// Détecteur de noms (30/12/2026, décision d'Adrien) : BLOCAGE seulement au niveau « forte » (civilité + nom, prénom + initiale, Prénom Nom avec un rôle de
// particulier) ; le niveau « revue » (autre Prénom Nom non exclu, rôle associatif compris) est SIGNALÉ dans la proposition sans bloquer. Jamais la valeur détectée :
// un motif masqué (« P*** N*** »). Pas une garantie d'anonymisation : nom seul, prénom seul, adresse d'article ne sont pas vus.
export const PREFIXE_NOM_FORTE = 'nom de personne possible (forte confiance)';
export const PREFIXE_NOM_REVUE = 'nom de personne possible à vérifier (REVUE, n’empêche pas le GO)';
export function gardesNoms(texte) {
  const d = detecterNoms(String(texte ?? '').replace(/https?:\/\/\S+/g, ' '), contexteNoms());
  const liste = (n) => [...new Set(d.filter((x) => x.niveau === n).map((x) => x.motif))].join(', ');
  return { bloquants: d.some((x) => x.niveau === 'forte') ? [`${PREFIXE_NOM_FORTE} : ${liste('forte')}`] : [],
    attention: d.some((x) => x.niveau === 'revue') ? [`${PREFIXE_NOM_REVUE} : ${liste('revue')}`] : [] };
}
/** Ligne « Réserves » abrégée d'un message Telegram trop long (31/12) : les alertes de nom possible y restent (≤ 200 car.), le reste renvoie à la fiche. `esc` : échappement HTML de l'appelant. */
export function ligneReservesAbregee(reserves, esc) {
  const noms = (reserves || []).filter((r) => /nom de personne possible/.test(r));
  return `\n⚠️ Réserves : ${noms.length ? `${esc(noms.join(' ; ').slice(0, 200))} ; autres : ` : ''}voir la fiche et le contrôleur (liste trop longue pour ce message)`;
}

export function gardes(texte, entree) {
  const t = String(texte);
  const sansQualif = t.replace(QUALIF_15, '');
  const bloquants = [];
  if (RE_NOMBRE_ENFANTS.test(t)) bloquants.push('nombre d’enfants ou décompte de plaintes');
  // Complément : RE_AGE_ENFANT (fiche-extraction) commence par \b devant « â » et ne voit donc pas « âgée de 6 ans » (même piège que \b/« municipalité »). Le texte aplati le voit.
  if (RE_AGE_ENFANT.test(sansQualif) || /(?:^| )agee?s? de \d+(?: et \d+)? ans\b/.test(plat(sansQualif))) bloquants.push('âge d’une personne (enfant ou mis en cause)');
  if (RE_AGE_MIS_EN_CAUSE.test(t)) bloquants.push('âge de la personne mise en cause');
  if (RE_PROCHE_VICTIME.test(t)) bloquants.push('lien de parenté avec une victime');
  // D8 (05/12/2026) : le rôle exact de la fiche (« un animateur périscolaire ») n'est plus bloquant — mandat du 01/12 (ETH-01, HUB-02, TXT-08). Les protections
  // effectives restent : nom / prénom + initiale, âge, décompte, parenté (ci-dessus et ci-dessous).
  if (RE_PRENOM_INITIALE.test(t)) bloquants.push('personne désignée par un prénom et une initiale');
  const noms = gardesNoms(t);
  bloquants.push(...noms.bloquants);
  if (/\.\.\.|…\s*$/.test(t)) bloquants.push('texte tronqué');
  const attention = [...noms.attention];
  // V4.1 (S13) puis D8 (05/12/2026, TXT-08) : une fonction UNIQUE (« le directeur de l'école maternelle Goethe ») peut désigner la personne ; elle déclenche une REVUE
  // visible de l'éditeur dans la proposition, sans bloquer le GO. Les fonctions d'institution (« directeur académique des services ») ne sont pas visées.
  if (RE_FONCTION_UNIQUE.test(t)) attention.push(REVUE_FONCTION_UNIQUE);
  if (ARBITRAGES.revueSexeEnfant && RE_SEXE_ENFANT.test(sansQualif)) attention.push('indication du sexe d’un enfant (déjà publiée sur la fiche) : risque d’identification à apprécier');
  return { bloquants, attention };
}
/** URL portant un décompte d'enfants ou de plaignants dans son adresse (« …sur-douze-enfants… », « sept-parents-d-eleves… »). */
export const urlAvecDecompte = (url) => !!url && RE_NOMBRE_ENFANTS.test(decodeURIComponent(url).replace(/[-_/]+/g, ' '));
const urlSure = (url) => !!url && (ARBITRAGES.lienAvecDecompte || !urlAvecDecompte(url));

// ---------------------------------------------------------------------
// MATIÈRE APPROUVÉE d'une affaire (tout ce qui peut être repris à l'identique) et rattachement des sources.
// ---------------------------------------------------------------------
/**
 * @param {{entree:object|null, dossier:{d:object,hub:string|null}|null, empreinteApprouvee:string|null, evenements:object[], matiere:object[], wording:object}} m
 */
export function matiereApprouvee({ entree, dossier, empreinteApprouvee, evenements = [], matiere = [], wording }) {
  const d = dossier?.d ?? null;
  const approuve = !!(d && empreinteApprouvee && hashDossier(d) === empreinteApprouvee);
  const sources = new Map(); // url → { media, url, publie_le, acces }
  // Une même URL peut venir de la carte (sans niveau d'accès) puis du dossier relu (accès libre/partiel) : le niveau d'accès CONSTATÉ l'emporte.
  const ajoute = (s, acces = s?.acces ?? null) => {
    if (!s?.url) return;
    const x = sources.get(s.url);
    if (!x) sources.set(s.url, { media: s.media, url: s.url, publie_le: s.publie_le ?? s.publication_date ?? null, acces });
    else if (x.acces == null && acces != null) x.acces = acces;
  };
  for (const s of entree?.sources || []) ajoute(s, null);
  if (approuve) { for (const e of d.deroule || []) { ajoute(e.source); for (const s of e.sources_complementaires || []) ajoute(s); } for (const r of [...(d.reactions || []), ...(d.paroles || [])]) ajoute(r.source); }
  for (const e of evenements) ajoute(e.source, 'événement validé');
  for (const x of matiere) ajoute(x.source, 'information validée');
  // Adresse d'article qui contient le nom d'un mis en cause (marquée url_nomme par la fiche approuvée) : un post l'écrirait en clair — jamais utilisée (échec fermé).
  if (approuve) for (const s of [...(d.deroule || []).flatMap((e) => [e.source, ...(e.sources_complementaires || [])]), ...[...(d.reactions || []), ...(d.paroles || [])].map((r) => r.source)]) if (s?.url_nomme) sources.delete(s.url);
  // Phrase d'état du site (même calcul que scripts/diffuser-social.mjs : mêmes mots que la fiche).
  let site = null;
  if (entree && wording) {
    const p = (entree.sources || [])[0];
    const src = wording.sourceAffichee(entree.etat ?? null, p ? { media: p.media, date: p.publication_date, url: p.url } : null);
    site = wording.phrasesEtat(entree.statut_judiciaire, entree.etat ?? null, src);
  }
  return { approuve, d: approuve ? d : null, sources, site, reserveA4: reserveA4(entree), evenements, matiere, entree, empreinte: approuve ? empreinteApprouvee : null };
}

/**
 * Arbitrage A4 — mention courte fixe pour une condamnation sans recours ni finalité validés (mêmes conditions que la clause « une condamnation a été
 * prononcée » de etat-wording.ts). ISOLÉE dans le pilote : la formulation publique du site n'est PAS modifiée (validation spécifique requise).
 */
export const MENTION_A4 = 'Caractère définitif non documenté.';
export function reserveA4(entree) {
  const etat = entree?.etat ?? null;
  const cible = etat?.statut ?? entree?.statut_judiciaire;
  return cible === 'condamnation non définitive' && etat?.finalite !== 'non_definitive' && !(etat?.suites ?? []).length ? MENTION_A4 : null;
}

/**
 * Sources NOMMÉES dans une phrase (« Selon France 3 et Le Figaro, … ») parmi les sources rattachées à l'affaire.
 * Faux positifs corrigés (03/12, Saint-Dominique et Saint-Genès bloqués par le contrôle V4.1 « chaque média nommé a sa ligne Source ») :
 * un média d'UN seul mot n'est nommé que s'il est écrit avec sa majuscule (« périscolaire parisien » ne nomme pas Le Parisien) ;
 * « France » seul ne nomme aucun média précis (« France Info » ne nomme pas France Bleu).
 */
const PREMIERS_MOTS_GENERIQUES = new Set(['france']);
const sansAccents = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
export function sourcesNommees(texte, sources) {
  const t = ` ${plat(texte)} `, colle = plat(texte).replace(/ /g, '');
  const brut = sansAccents(texte);
  // Premier mot seul d'un média (« La Dépêche ») : jamais entre parenthèses sans « selon » — « Soyaux (Charente) » est le département, pas Charente Libre (Soyaux, 03/12).
  const horsParentheses = ` ${plat(String(texte ?? '').replace(/\(([^()]{1,60})\)/g, (m, x) => (/selon/i.test(x) ? m : ' ')))} `;
  return [...sources.values()].filter((s) => {
    const mots = plat(s.media).split(' ').filter((w) => w && !['le', 'la', 'les', 'l'].includes(w));
    if (!mots.length) return false;
    if (mots.length === 1 && /^[a-z]/.test(mots[0])) {
      // graphie du média lui-même (« ici »), capitalisée (« Parisien ») ou en capitales (« ICI ») — jamais un mot courant en minuscules (« parisien »)
      const m = mots[0], Maj = m.charAt(0).toUpperCase() + m.slice(1);
      const propre = (sansAccents(s.media).match(/[A-Za-z0-9]+/g) || []).find((w) => w.toLowerCase() === m) ?? Maj;
      return new RegExp(`(?:^|[^A-Za-z0-9])(?:${propre}|${Maj}|${m.toUpperCase()})(?![A-Za-z0-9])`).test(brut);
    }
    const court = mots.slice(0, Math.min(2, mots.length)).join(' ');
    const un = mots[0];
    // Premier mot seul : jamais après « de / du / des / en / d' » (« la DSDEN de Charente » est un lieu, pas Charente Libre — Soyaux, rejeu du 28/12).
    const unSeul = horsParentheses.includes(` ${un} `) && horsParentheses.replace(new RegExp(` (?:de|du|des|en|d) ${un} `, 'g'), ' ').includes(` ${un} `);
    return t.includes(` ${court} `) || (un.length >= 6 && !PREMIERS_MOTS_GENERIQUES.has(un) && unSeul) || (court.replace(/ /g, '').length >= 6 && colle.includes(court.replace(/ /g, '')));
  });
}
/**
 * Sources qui JUSTIFIENT une phrase approuvée : celles de l'étape du dossier qui porte exactement ce texte (rattachement le plus fort), sinon les médias
 * nommés dans la phrase. Défaut v1 corrigé : un « Le Figaro » quelconque de l'affaire n'est pas la source d'un fait daté d'une autre publication.
 */
export function sourcesDePhrase(texte, M) {
  const etape = (M.d?.deroule || []).find((x) => x.texte === texte);
  if (etape) {
    const refs = [etape.source, ...(etape.sources_complementaires || [])].map((s) => s?.url && M.sources.get(s.url)).filter(Boolean);
    if (refs.length) return refs;
  }
  return sourcesNommees(texte, M.sources);
}
/** Source de la phrase d'état du site : celle que le site crédite (même calcul que etat-wording.sourceAffichee). */
export function sourceDuSite(M) {
  const e = M.entree;
  const url = e?.etat?.sources?.[0]?.url ?? (e?.etat?.sources?.length ? null : e?.sources?.[0]?.url) ?? null;
  return url ? M.sources.get(url) ?? null : null;
}
/** Le niveau d'accès de la source LIÉE par un canal : partiel ou non constaté ⇒ revue humaine (pare-feu A), jamais un blocage silencieux. */
export const alerteAcces = (s) => (!s ? [] : s.acces === 'partiel' ? [`source liée (${s.media}) en accès partiel lors de la relecture`] : s.acces == null ? [`accès à la source liée (${s.media}) non constaté par SNY (référence de la carte, non relue dans le dossier)`] : []);
/** Phrases ENTIÈRES d'un texte approuvé (coupure aux seules fins de phrase suivies d'une majuscule). Une phrase entière n'est pas une troncature. */
export const phrasesDe = (t) => String(t || '').split(/(?<=[.!?])\s+(?=[A-ZÀÂÉÈÊÎÔÛÇ«])/).map((x) => x.trim()).filter(Boolean);
const sansPointFinal = (t) => String(t || '').replace(/\.\s*$/, '');
const siteL0 = (M) => (M.site || [])[0] ?? null;
const accesRang =(s) => (s.acces === 'libre' ? 0 : s.acces === 'événement validé' || s.acces === 'information validée' ? 1 : s.acces == null ? 2 : 3);
/** Source à lier : rattachée, non payante, URL sans donnée interdite ; accès libre d'abord, puis la plus récente. */
export function sourceALier(candidates) {
  return [...candidates].filter((s) => s.url && !MEDIAS_PAYANTS.includes(s.media) && urlSure(s.url))
    .sort((a, b) => accesRang(a) - accesRang(b) || String(b.publie_le || '').localeCompare(String(a.publie_le || '')))[0] ?? null;
}

// ---------------------------------------------------------------------
// SEGMENTS
// ---------------------------------------------------------------------
const seg = (gabarit, champs, role, preuve = null) => ({ gabarit, champs, role, preuve, texte: GABARITS[gabarit].replace(/\{(\w+)\}/g, (_, k) => String(champs[k]?.valeur ?? '')) });
const champ = (valeur, origine) => ({ valeur, origine });
const phrase = (texte, origine, role, preuve) => seg('phrase', { phrase: champ(texte, origine) }, role, preuve);

/**
 * ATTRIBUTION FACTORISÉE (Facebook) : quand des phrases approuvées consécutives commencent par la MÊME attribution (« Selon sweetfm, … »), seule la première la
 * porte ; les suivantes, rattachées au même paragraphe, perdent ce début EXACT (« Selon sweetfm, ») et leur initiale passe en majuscule. Rien d'autre n'est modifié :
 * la phrase restante est la fin exacte de la phrase approuvée. Le contrôleur (`verifierPost`) refuse toute suite dont le début attribué ne figure pas plus haut dans le paragraphe.
 */
export function decomposerAttribution(t) {
  const m = /^(Selon [^,]{2,80}), (\p{Ll}[\s\S]*)$/u.exec(String(t ?? ''));
  return m ? { prefixe: m[1], suite: m[2][0].toUpperCase() + m[2].slice(1) } : null;
}
export function factoriserAttribution(paras) {
  const out = []; let cur = null, pref = null;
  for (const p of paras) {
    if (!p.length || !p.every((s) => s.gabarit === 'phrase' && ['fait', 'contexte'].includes(s.role))) { out.push(p); cur = null; pref = null; continue; }
    let neuf = null;
    for (const s of p) {
      const dec = String(s.champs?.phrase?.origine || '').startsWith('extrait:') ? null : decomposerAttribution(s.texte);
      const cle = dec ? plat(dec.prefixe) : null;
      if (dec && cur && pref === cle) {
        const suite = seg('phrase', { phrase: champ(dec.suite, `suite:${s.champs.phrase.origine}`) }, s.role, s.preuve);
        if (s.fonction) suite.fonction = s.fonction; // hors texte (choix du visuel, lecture Telegram)
        cur.push(suite);
        continue;
      }
      if (!neuf) { neuf = []; out.push(neuf); }
      neuf.push(s); cur = neuf; pref = cle;
    }
  }
  return out;
}

/**
 * INSTAGRAM — légende dérivée du post Facebook déjà composé et contrôlé : MÊMES phrases approuvées, MÊMES sources, rien d'ajouté. Seuls changent les segments dont le support
 * diffère : la ligne « Source » perd son adresse (non cliquable sur Instagram) mais garde le média et la date ; le renvoi SNY devient le nom du site en clair.
 * @param {object[][]} paragraphesFb  `facebook.paragraphes` de composerPilote
 * @returns {object[][]}
 */
export function versInstagram(paragraphesFb) {
  const out = [];
  for (const para of paragraphesFb) {
    const segs = para.map((s) => (s.gabarit === 'source_fb' ? seg('source_ig', { media: s.champs.media, date: s.champs.date, url: s.champs.url }, 'attribution', s.preuve)
      : s.gabarit === 'suivi_fb' ? seg(BIO_INSTAGRAM_AVEC_LIEN ? 'suivi_ig_bio' : 'suivi_ig', {}, 'renvoi')
        : s));
    out.push(segs);
  }
  return out;
}

/** Rend un post : paragraphes (séparés par une ligne vide), segments d'un paragraphe séparés par une espace. */
export const rendre = (paragraphes, separateur = '\n\n') => paragraphes.filter((p) => p.length).map((p) => p.map((s) => s.texte).join(' ')).join(separateur);
/** X : un seul retour à la ligne entre les blocs (fait / source / adresse / renvoi SNY), pas de ligne vide. */
export const rendreX = (paragraphes) => rendre(paragraphes, '\n');
/** Longueur X : URL comptées 23 caractères (t.co), le reste en points de code. */
export function longueurX(texte) {
  const urls = String(texte).match(/https?:\/\/\S+/g) || [];
  return [...String(texte)].length - urls.reduce((n, u) => n + [...u].length, 0) + urls.length * LONGUEUR_LIEN_X;
}
/**
 * Comptage PONDÉRÉ de X (celui que Buffer applique : « X's own weighted count, where URLs are 23 and emoji are 2 »). Seul compteur du canal X ; longueurX reste celui de la lisibilité Facebook.
 *   · chaque caractère pèse 1 s'il est dans les plages latines / ponctuation courante de X (0–4351, 8192–8205, 8208–8223, 8242–8247), 2 sinon (emoji, « … », CJK…) ;
 *   · toute URL (avec protocole) pèse 23, ET tout nom de domaine nu (« actu.fr », « sousnosyeux.org ») aussi : X les rend cliquables et les compte 23 — le compte reste ainsi PRUDENT.
 */
const poidsCar = (c) => { const n = c.codePointAt(0); return (n <= 4351) || (n >= 8192 && n <= 8205) || (n >= 8208 && n <= 8223) || (n >= 8242 && n <= 8247) ? 1 : 2; };
export function poidsX(texte) {
  const t = String(texte).normalize('NFC');
  const liens = t.match(/https?:\/\/\S+|(?<![\w@./-])[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.[a-z]{2,24}(?![\w-])/gi) || [];
  return [...liens.reduce((r, l) => r.replace(l, ''), t)].reduce((n, c) => n + poidsCar(c), 0) + liens.length * LONGUEUR_LIEN_X;
}

// Réserve judiciaire : présomption d'innocence, caractère non définitif, prise de parole non probante. « faits présumés » n'en est PAS une (défaut v1, S11).
export const RE_RESERVE = /ne vaut pas culpabilit|présumée? innocente?|présomption d['’]innocence|non définiti|pas définiti|caractère définitif|n['’]établit pas|non confirmée/i;

// ---------------------------------------------------------------------
// V4 — LE FAIT AVANT LA PROCÉDURE (arbitrage éditorial n°1, 12/11/2026). Rien n'est rédigé : on EXTRAIT et on CHOISIT dans la matière approuvée.
// ---------------------------------------------------------------------
/** Ancre de la qualification dans une phrase approuvée qui porte CE statut (« mis en examen pour … », « ouvert une enquête préliminaire du chef d'… »). */
const ANCRES_QUALIF = {
  // Règle P (14/12) : plainte relayée par la presse de qualité — « une plainte a été déposée pour … », « porté plainte pour … ».
  // 28/12 : aussi l'objet placé avant le verbe — « une plainte pour des faits présumés d'attouchements sexuels a été déposée » (forme de la presse, ici 18/12).
  'plainte': /(?:plaintes? (?:a |ont |avai(?:en)?t )?(?:été )?déposées? |porté plainte )(?:du chef d['’]|pour )|\bplaintes? (?:du chef d['’]|pour )(?=[^.;]{4,120}? (?:a|ont|avai(?:en)?t) été déposée?s?\b)/i,
  // V4.1 (S13, hors corpus) : « une enquête … a été ouverte … sur les soupçons d'agressions sexuelles » — l'objet commence à « soupçons » (jamais un chef retenu).
  'enquête': /(?:ouvert une enquête(?: préliminaire| judiciaire)? |enquête(?: préliminaire| judiciaire)? (?:a été )?ouverte )(?:du chef d['’]|pour )|en garde à vue pour |enquête(?: préliminaire| judiciaire)?[^.;]{0,90}? (?:a été )?ouverte[^.;]{0,40}? sur (?:les |des )?(?=soupçons d)/i,
  'mise en examen': /mise?s? en examen (?:du chef d['’]|pour )/i,
  // Audit du 10/12 : jamais un « pour » pris dans la ventilation de la peine (« 24 mois de prison, dont 18 avec sursis probatoire pour une durée de deux ans » donnait
  // « condamnation prononcée pour une durée de deux ans » : la durée de la mise à l'épreuve lue comme la peine), jamais « pour une durée », « pour un an », « pour <nombre> ».
  'condamnation non définitive': /condamn\w*\b(?:(?!, dont )[^.;«»])*? pour (?!une durée|un an\b|\d)/i,
  'condamnation définitive': /condamn\w*\b(?:(?!, dont )[^.;«»])*? pour (?!une durée|un an\b|\d)/i,
};
/**
 * Objet de la procédure : EXTRAIT EXACT (sous-chaîne) de la première phrase approuvée qui énonce ce statut, coupé à la première ponctuation ou articulation.
 * Jamais la catégorie de la carte : « agression sexuelle » (carte, FR-2026-0001) serait faux pour une condamnation pour « atteinte sexuelle ».
 * @param {string} statut @param {{texte:string, origine:string}[]} textes  par ordre de préférence
 */
export function qualification(statut, textes, entree) {
  const ancre = ANCRES_QUALIF[statut];
  if (!ancre) return null;
  for (const t of textes) {
    const m = ancre.exec(t?.texte || '');
    if (!m) continue;
    // « plainte pour X a été déposée » : le séparateur « a été » ne vaut QUE pour l'ancre plainte (ailleurs, « des faits qui ont été qualifiés de… » serait tronqué — contre-expertise du 28/12).
    const q = t.texte.slice(m.index + m[0].length).split(statut === 'plainte' ? /[,;.()«»:]| et | pour | commis| dans | après | depuis | (?:a|ont|avai(?:en)?t) été / : /[,;.()«»:]| et | pour | commis| dans | après | depuis /)[0].trim();
    // V4.1 (arbitrage D1) : plus de variante courte. Retirer une circonstance aggravante (« par personne ayant autorité ») altère la qualification pénale.
    if (q.length >= 4 && q.length <= 90 && !gardes(q, entree).bloquants.length) return { qualif: q, texte: t.texte, origine: t.origine };
  }
  return null;
}

/** Part des mots porteurs (> 3 lettres) d'un texte déjà présents dans ce qui est dit : au-delà de 1/2, le texte n'apporte rien (doublon de fond). */
// Comparés sur leurs 5 premières lettres : « suspendus » / « suspendues », « école » / « écoles » sont le même mot (défaut V4.1 : S01 redisait la suspension).
const motsPorteurs = (t) => new Set(plat(t).split(' ').filter((w) => w.length > 3).map((w) => w.slice(0, 5)));
export function recouvrement(texte, dits) {
  const a = motsPorteurs(texte);
  if (!a.size) return 1;
  const b = new Set(dits.flatMap((x) => [...motsPorteurs(x)]));
  let n = 0; for (const w of a) if (b.has(w)) n++;
  return n / a.size;
}
/** Une phrase de contexte doit porter sa PROPRE attribution (jamais reprise derrière une autre). */
const RE_ATTRIBUEE = /\bselon\b|d['’]après|\bcité|\bindique|\bprécise|\bannonce|\brapporte/i;
/**
 * Adresse d'article qui ANNONCE une issue ou une étape (« …-ecope-d-un-an-de-prison… », « …-trois-hommes-deferes… »). Liée à une affaire qui n'en est pas là, elle
 * fait lire au lecteur une autre procédure (V4 : Linfo.re pour Pontoise titre sur la condamnation de Stanislas ; le JDD pour Aqueduc sur trois hommes déférés).
 */
const RE_URL_ETAPE = /condamn|ecope|prison|relax|acquitt|defere/;
export function urlAnnonceAutreEtape(url, statut) {
  if (!url) return false;
  const slug = plat(decodeURIComponent(url)).replace(/ /g, '-');
  if (!RE_URL_ETAPE.test(slug)) return false;
  return !/^condamnation|^relaxe|^alternative aux poursuites/.test(statut || '') || /defere/.test(slug);
}
/**
 * V4.1 (S13, hors corpus) : adresse qui annonce un ACTE (interpellation, garde à vue) que la matière approuvée n'établit pas — ou dément (« ni convoqué, ni
 * entendu, ni placé en garde à vue »). Liée, elle fait lire au lecteur un fait non établi (Midi Libre, ToutMontpellier : « … interpellé »).
 */
const RE_URL_ACTE = /interpell|garde-a-vue/;
const RE_ACTE = /(interpell\w*|placée?s? en garde à vue|en garde à vue)/gi;
export function acteEtabli(textes) {
  return textes.some((t) => [...String(t || '').matchAll(RE_ACTE)].some((m) => !/\b(ni|pas|jamais|aucune?|sans)\b[^.;]{0,30}$/i.test(String(t).slice(Math.max(0, m.index - 40), m.index))));
}
export function textesApprouves(M) {
  const d = M?.d;
  return [...(d?.etat_actuel || []), ...phrasesDe(d?.faits), ...(d?.deroule || []).map((x) => x.texte), ...(M?.evenements || []).map((x) => x.libelle)].filter(Boolean);
}
export const urlAnnonceActeNonEtabli = (url, M) => !!url && RE_URL_ACTE.test(plat(decodeURIComponent(url)).replace(/ /g, '-')) && !acteEtabli(textesApprouves(M));
/** Adresse à ne pas lier si une autre existe : autre étape judiciaire, ou acte non établi. */
export const adresseTrompeuse = (url, M) => urlAnnonceAutreEtape(url, M?.entree?.statut_judiciaire) || urlAnnonceActeNonEtabli(url, M);
/** V4.1 (S13) : un fait au conditionnel (« se seraient rassemblés ») n'est pas établi par sa source : jamais en contexte. */
// Seul le conditionnel de l'AFFIRMATION compte : dans une subordonnée (« les raisons pour lesquelles l'enfant l'aurait dénoncé », motivation d'un jugement, S04),
// il ne rapporte pas une rumeur.
const RE_COND = /\b(?:serai(?:t|ent)|aurai(?:t|ent)|pourrai(?:t|ent)|devrai(?:t|ent))\b/gi;
const RE_SUBORDONNEE = /\b(?:lesquel\w*|laquelle|lequel|que|qu['’]|si|dont|où)\b[^,;.]{0,40}$/i;
export const RE_CONDITIONNEL = { test: (t) => [...String(t).matchAll(RE_COND)].some((m) => !RE_SUBORDONNEE.test(String(t).slice(Math.max(0, m.index - 50), m.index))) };
const ACCES_CONSTATE = ['libre', 'événement validé', 'information validée'];
/**
 * V4.1 (arbitrage D3) : une contestation documentée se rapporte, sans registre émotionnel (« se dit humilié et effondré »). Rien n'est réécrit : on garde le
 * DÉBUT EXACT de la phrase approuvée jusqu'à l'articulation qui précède l'émotion (« …nie avec fermeté l'accusation de viol »). Sinon la phrase est écartée.
 * @returns {{texte:string, extrait:boolean}|null}
 */
const RE_EMOTION = /\b(humili\w*|effondr\w*|devast\w*|boulevers\w*|aneanti\w*|meurtri\w*|abattu\w*|choque\w*|traumatis\w*|desempar\w*)\b/;
export function sansRegistreEmotionnel(texte) {
  const t = String(texte || '');
  if (!RE_EMOTION.test(plat(t))) return { texte: t, extrait: false };
  const coupes = [...t.matchAll(/ et |, |; /g)].map((m) => m.index).reverse();
  for (const p of coupes) {
    const debut = t.slice(0, p).trim();
    if (debut.length >= 40 && !RE_EMOTION.test(plat(debut))) return { texte: `${debut}.`, extrait: true };
  }
  return null;
}
/** Phrase qui commence (après « Selon X, ») par un renvoi à ce qui précède dans le dossier : illisible isolée dans un post. */
const RE_ANAPHORE = /^(?:(?:selon|d['’]après) [^,]+, )?(?:ces|cette|cet|ce|ceux|celles?|celui|ils|elles|il|elle|leurs?|lui)\b/i;
/**
 * FONCTION ÉDITORIALE d'une phrase approuvée (maintenance sociale, 28/12/2026) — règles explicites et déterministes, aucun score :
 *   mesure_personne        mesure DÉCIDÉE visant la personne mise en cause (suspension, mise à l'écart, éloignement, interdiction, changement d'affectation) ;
 *   enquete_administrative enquête administrative, inspection ou audit (décidé : son résultat n'est jamais dit) ;
 *   mobilisation           action de parents, de familles ou d'un collectif (rassemblement, pétition…) — revue humaine inchangée ;
 *   annonce                mesure annoncée ou prévue, non confirmée : jamais présentée comme réalisée, jamais prioritaire ;
 *   autre                  tout le reste (faits, procédure, circonstances).
 * Une suspension conservatoire n'est ni une condamnation ni une sanction : la phrase approuvée est reprise telle quelle, sans qualification ajoutée.
 */
// Contre-expertise du 28/12 : futur et promesse (« va être lancée », « sera suspendue », « a promis », « souhaite ») = annoncée, jamais décidée.
const RE_ANNONCE_SEULE = /mesure annoncée|sans confirmation|\b(?:est|sont|serait|seraient|seront) prévue?s?\b|envisag|\bdevrai(?:t|ent)\b|\bpourrai(?:t|ent)\b|(?<!\p{L})(?:va|vont|devra|devront) être(?: [\p{L}'’]+){0,2}? (?:suspen|écart|éloign|lanc|ouv|diligent|men[ée]|confi|engag)|(?<!\p{L})(?:sera|seront|serai(?:t|ent))(?: [\p{L}'’]+){0,2}? (?:suspen|écart|éloign|lanc|ouv|diligent|men[ée]|confi|engag)|(?<!\p{L})(?:promi(?:s|se|ses)?|promet(?:tent)?|(?<!pas )souhait\p{L}*)(?: [\p{L}'’]+){0,3}? (?:suspen|écart|éloign|sanction|mesure|enquête|inspection|audit)/iu;
// Contre-recette du 29/12 : « suspendre » ne suffit pas (« a suspendu les activités sportives », « le contrat avec le prestataire »). La mesure doit porter sur une PERSONNE :
// sujet d'une forme passive, complément direct, « suspension de <personne> », pronom personnel, ou mesure personnelle par nature (mise à pied, interdiction d'exercer…).
// Faute de rattachement reconnu, la phrase reste un contexte ordinaire (aucune liste d'objets « suspendables »).
const PERSONNE = String.raw`(?:animat|agent|éducat|enseign|instit|professeu|salarié|employé|personnel|intervenant|surveillant|direct(?:eur|rice)|atsem|auxiliaire|assistante?s? maternel|puéricult|monit|entraîn|encadr|accompagnat|suspect|mis en cause|membre|homme|femme|prêtre|chauffeur|médecin|infirmi|bénévole|responsable|coach)\p{L}*`;
const VERBE_MESURE = String.raw`(?:suspendu|écarté|éloigné|évincé|révoqué|licencié|congédié)(?:e|s|es)?`;
const DET = String.raw`(?:l['’]\s?|le |la |les |un |une |des |ces |cet |cette |ce |son |sa |ses |leur |leurs |deux |trois |quatre |cinq |six |sept |huit |neuf |dix |plusieurs |\d+ )?(?:[\p{L}-]+ )?`;
const AUX = String.raw`(?:a|ont|avait|avaient|est|sont|était|étaient|aurait|auraient|avoir|d['’]être)`;
const ENTRE = String.raw`(?: [\p{L}'’«»]+){0,5}?`;   // « avait aussitôt été », « ont été retirés du terrain et », « était alors « actuellement »
const INCISE = String.raw`(?: à titre conservatoire| temporairement| provisoirement| immédiatement| aussitôt|,[^,.;]{0,40},)*`;
const RE_MESURE_PERSONNE = new RegExp([
  // mesure personnelle par nature
  String.raw`\bmis(?:e|es)? à pied\b|retir(?:é|ée|és|ées) de (?:ses|son|leurs?) |interdiction (?:d['’]exercer|de contact|d['’]approcher)|suspension d['’]exercer|chang\p{L}* d['’]affectation|(?:suspendu|écarté)(?:e|s|es)? de (?:ses|leurs) fonctions`,
  // passif : « l'animateur (…) a été suspendu », « deux agents du périscolaire ont été suspendus », « tous deux sont suspendus », « avant d'être écarté »
  String.raw`(?<!\p{L})(?:${PERSONNE}|il|elle|ils|elles|tous deux|toutes deux)(?!\p{L})[^.;]{0,120}?(?<!\p{L})${AUX}${ENTRE} ${VERBE_MESURE}(?!\p{L})`,
  // participe apposé ou épithète : « les neuf agents suspendus », « deux agents …, suspendus depuis »
  String.raw`(?<!\p{L})${PERSONNE}(?: [\p{L}-]+)?,? ${VERBE_MESURE}(?!\p{L})|(?<!\p{L})${PERSONNE}[^.;]{0,60}?, ${VERBE_MESURE}(?!\p{L})`,
  // « l'Atsem … a fait l'objet d'une suspension »
  String.raw`(?<!\p{L})${PERSONNE}[^.;]{0,80}? (?:a|ont|avait|avaient) fait l['’]objet d['’]une (?:mesure de )?(?:suspension|mise à pied|éviction|mesure d['’]éloignement)`,
  // actif, forme conjuguée seulement (« veut suspendre l'agent » reste une intention) : « a suspendu l'éducateur », « a suspendu à titre conservatoire, depuis fin janvier, neuf animateurs »
  String.raw`(?<!\p{L})(?:a|ont|avait|avaient|avoir)(?: \p{L}+)? ${VERBE_MESURE}${INCISE} ${DET}${PERSONNE}`,
  String.raw`(?<!\p{L})(?:l['’]|les) ?(?:a|ont|avait|avaient|avoir)(?: \p{L}+)? ${VERBE_MESURE}(?!\p{L})`,
  // nominal : « la suspension de neuf agents du périscolaire », « une mesure de suspension … à l'encontre de l'animateur »
  String.raw`(?:suspension|écartement|éloignement|éviction|révocation|licenciement|mise à l['’]écart)s? (?:temporaire |conservatoire |provisoire |immédiate )?(?:à titre conservatoire )?(?:de |d['’]|du |des )${DET}${PERSONNE}`,
  String.raw`(?:suspension|écartement|éloignement|éviction)[^.;]{0,60}? à l['’]encontre (?:de |d['’]|du |des )${DET}${PERSONNE}`,
].join('|'), 'iu');
const RE_OBJET_MESURE = /suspen|écart|éloign|évinc|révoqu|licenci|mis(?:e|es)? à pied|inspection|enquête administrative|audit/iu;
const RE_ENQUETE_ADM = /enquêtes? administratives?|(?<!\p{L})(?:une|l['’])\s?inspection(?! d['’]académie| académique| de l['’]éducation| du travail)|\baudits?\b/iu;
const RE_MOBILISATION = /\b(?:parents?|familles|collectifs?)\b[^.]{0,80}?(?:rassembl|manifest|pétition|mobilis|lettre ouverte|marche blanche|tribune)|(?:rassemblement|manifestation|pétition|mobilisation|marche blanche|tribune)[^.]{0,60}?\b(?:parents?|familles|collectifs?)\b/i;
// « les familles ont demandé la suspension » : une mesure DEMANDÉE (grille D : demandée ≠ annoncée ≠ décidée).
// Les deux ordres : « ont demandé la suspension » et « la suspension a été demandée / réclamée par… » (contre-expertise du 28/12).
const RE_DEMANDE_MESURE = /(?<!\p{L})(?<!(?:à la|sur) )(?:demand|réclam|exig|revendiqu|sollicit)\p{L}*[^.;]{0,60}?(?:suspen|écart|éloign|inspection|enquête administrative|audit|mesures?)|(?:suspen|écart|éloign|inspection|enquête administrative|audit)\p{L}*(?: [\p{L}'’]+){0,4}? (?:a|ont) été (?:demandé|réclamé|exigé|sollicité)e?s?(?!\p{L})/iu;
// « n'a été ni suspendu », « sans être écarté », « aucune enquête administrative » : l'ABSENCE d'une mesure n'est pas une mesure (et ne démontre ni inaction ni défaillance).
// Les deux ordres : « n'a été ni suspendu » et « une enquête administrative n'a pas (encore) été ouverte » ; une suspension LEVÉE n'est plus une mesure en cours.
const RE_NEGATION_MESURE = /(?<!\p{L})(?:ni|pas|jamais|aucune?|sans)(?!\p{L})[^.;]{0,40}?(?:suspen|écart|éloign|évinc|révoqu|licenci|inspection|enquête administrative|audit)|(?:suspen|écart|éloign|évinc|révoqu|licenci|inspection|enquête administrative|audit)\p{L}*(?: [\p{L}'’]+){0,3}? n['’]\s?(?:a|ont|est|sont|avait|avaient|était|étaient) (?:pas|jamais|toujours pas|pas encore)(?!\p{L})|(?:suspension|écartement|éloignement|mesure)(?: [\p{L}'’]+){0,4}? (?:a|ont) été levée?s?(?!\p{L})/iu;
// Contre-recette finale : refus, absence, attente, réclamation ou négation à distance (« une enquête … portant sur la gestion du signalement a été réclamée », « la mairie refuse d'ouvrir … ») — fenêtre sans virgule.
const RE_NON_DECIDEE = /(?<!\p{L})(?:refus\p{L}*|absence|attend\p{L}*|réclam\p{L}*|exig\p{L}*|revendiqu\p{L}*|sollicit\p{L}*)(?!\p{L})[^.;,]{0,80}?(?:suspen|écart|éloign|inspection|enquête|audit)|(?:suspen|écart|éloign|inspection|enquête|audit)\p{L}*[^.;,]{0,80}?(?<!\p{L})(?:réclam|exig|revendiqu|sollicit|refus)\p{L}*|(?:suspen|écart|éloign|inspection|enquête|audit)\p{L}*[^.;,]{0,80}? (?:a|ont) été demandée?s?(?!\p{L})|(?:suspen|écart|éloign|inspection|enquête administrative|audit)\p{L}*[^.;,]{0,80}? n['’]\s?(?:a|ont|est|sont|avait|avaient|était|étaient) (?:pas|jamais|toujours pas|pas encore)(?!\p{L})/iu;
export function fonctionEditoriale(c) {
  const t = String(c?.texte ?? c ?? '');
  if (RE_ANNONCE_SEULE.test(t)) return 'annonce';
  // Contre-recette (adverses) : non confirmé ou contesté (« aurait été écarté, ce que la mairie conteste », « susceptible d'être suspendu », « prête à lancer », « à l'étude », « appelle à », « votera ») → annonce.
  // 29/12 : la contestation ne rend « non confirmée » qu'une phrase qui parle d'une mesure — « la personne mise en cause conteste les faits » (PARIS-004) n'annonce rien.
  if (RE_OBJET_MESURE.test(t) && /(?<!\p{L})contest\p{L}*/iu.test(t)) return 'annonce';
  if (/(?<!\p{L})(?:aurai(?:t|ent)|pourr(?:a|ont)|susceptibles?|dément\p{L}*|démenti\p{L}*|prête?s? à|intention de|à l['’]étude|appel\p{L}* à|voter\p{L}*|pour obtenir|s['’](?:est|sont) engagée?s? à)(?!\p{L})/iu.test(t)) return 'annonce';
  // Mesure close (« ouverte puis classée », « avant d'être abandonnée ») : plus une réponse en cours.
  if (/(?<!\p{L})(?:puis|avant d['’]être) (?:classée?s?|abandonnée?s?|clôturée?s?|levée?s?)(?!\p{L})/iu.test(t)) return 'autre';
  // Contre-recette du 29/12 : sur une phrase qui parle d'une mesure, « doit préciser si », « nie avoir… » = non confirmé ; « désormais terminée / close / achevée » = plus en cours.
  if (RE_OBJET_MESURE.test(t)) {
    if (/(?<!\p{L})(?:si (?:une?|l['’]|des|elle|il)|doi(?:t|vent) (?:préciser|dire|indiquer|confirmer)|ni(?:e|ent|é|ée|ait|aient|ant)|nier)(?!\p{L})/iu.test(t)) return 'annonce';
    if (/(?<!\p{L})(?:terminée?s?|achevée?s?|close?s?|clôturée?s?)(?!\p{L})/iu.test(t)) return 'autre';
  }
  if (RE_NEGATION_MESURE.test(t)) return 'autre';
  // « Le procès a été suspendu » : une suspension de PROCÉDURE n'est pas une mesure visant la personne (contre-expertise du 28/12).
  if (/(?<!\p{L})(?:procès|audience|procédure|instruction|séance|délibéré|jugement)(?: [\p{L}'’]+){0,2}? (?:a|ont|est|sont|avait|avaient)(?: été)? suspendue?s?(?!\p{L})/iu.test(t)) return 'autre';
  // Une mesure qui vise une AUTRE personne (« a écarté un second animateur ») n'est pas une réponse à l'affaire telle que le visuel la présente (Tarnos, rejeu du 28/12).
  if (/(?<!\p{L})(?:un |une )?(?:second|seconde|deuxième|autre|troisième)s? (?:animat|agent|enseign|salarié|employé|éducat|professeur|instituteur|intervenant|surveillant|membre)|(?<!\p{L})(?:un|une|l['’]) ?autre (?:établissement|école|structure|crèche|collège|lycée)/iu.test(t)) return 'autre';
  // Une mesure DEMANDÉE (« les familles ont demandé la suspension ») n'est pas une mesure décidée : grille D (demandée ≠ décidée).
  if (RE_DEMANDE_MESURE.test(t)) return RE_MOBILISATION.test(t) || /\b(?:parents?|familles|collectifs?)\b/i.test(t) ? 'mobilisation' : 'autre';
  if (RE_NON_DECIDEE.test(t)) return /\b(?:parents?|familles|collectifs?|élus|opposition)\b/i.test(t) ? 'mobilisation' : 'autre';
  // « après la suspension » situe un autre fait dans le temps : ce n'est pas la mesure rapportée par la phrase (PARIS-004, perquisition).
  if (RE_MESURE_PERSONNE.test(t.replace(/(?:après|avant|depuis|dès|lors de) (?:la|sa|cette|leur) (?:suspension|mise à pied)/giu, ''))) return 'mesure_personne';
  if (RE_ENQUETE_ADM.test(t)) return 'enquete_administrative';
  if (RE_MOBILISATION.test(t)) return 'mobilisation';
  return 'autre';
}
/** Rang de sélection (nouvelle affaire) et d'affichage sur le visuel : réponse décidée d'abord ; mobilisation et contexte au même rang (la nouveauté départage) ; annonce en dernier. */
export const RANG_FONCTION = Object.freeze({ mesure_personne: 0, enquete_administrative: 1, mobilisation: 2, autre: 2, annonce: 3 });
const REPONSES = new Set(['mesure_personne', 'enquete_administrative']);

// ---------------------------------------------------------------------
// V4 — DÉCLARATIONS (arbitrages éditoriaux n°2 et n°3). Trois contrôles indépendants ; tout échec bloque. Une déclaration n'est JAMAIS conforme d'office.
// ---------------------------------------------------------------------
/** Ordre de priorité des prises de parole (arbitrage n°3) : 1 parents, 2 collectifs de parents, 3 associations de familles, 4 associations spécialisées, 5 avocats, 6 autres. */
export function categorieParole(acteur) {
  const a = plat(acteur);
  if (/\bavocat/.test(a) || /\bme [a-z]/.test(a)) return { rang: 5, nom: 'avocat' };
  if (/\bcollectif/.test(a)) return { rang: 2, nom: 'collectif' };
  if (/\bparents?\b|\bmere\b|\bpere\b|\bfamilles?\b/.test(a)) return { rang: 1, nom: 'parents' };
  if (/\bassociation|enfant bleu|innocence en danger|cdp enfance|une vie\b|\bcvm\b/.test(a)) return { rang: 4, nom: 'association' };
  return { rang: 6, nom: 'autre' };
}
// Réaction purement évaluative (satisfaction, déception…) sans démarche, demande, ni explication : pas de plus-value identifiable (arbitrage n°3).
const RE_EVALUATIF = /\b(satisf\w*|content\w*|heureu\w*|soulag\w*|decu\w*|deception|regrett\w*|choque\w*|scandalis\w*|indign\w*|ravi\w*|salu\w*|merci)\b/;
const RE_SUBSTANCE = /\b(demand\w*|exig\w*|reclam\w*|appel\w*|plaintes?|partie civile|recours|saisi\w*|signal\w*|petition|rassembl\w*|doit|doivent|faut|obligation|securite|parole|preuves?|elements?|enquet\w*|proces|audience|conteste\w*)\b/;
export function interetConcret(citation) {
  const t = plat(citation);
  if (RE_EVALUATIF.test(t) && !RE_SUBSTANCE.test(t)) return { ok: false, detail: 'réaction évaluative seule (satisfaction / déception) : ni démarche, ni demande, ni explication de la décision' };
  return { ok: true, detail: RE_SUBSTANCE.test(t) ? 'porte une démarche, une demande ou une explication' : 'énonce une position (à apprécier en revue)' };
}

// ---------------------------------------------------------------------
// COMPOSITION
// ---------------------------------------------------------------------
/**
 * @param {{scenario:object, M:object, publiques:Map, site:string}} a — M = matiereApprouvee(...)
 * @returns {{etat:string, motifs:string[], attention:string[], x:object, facebook:object, preuves:object[], sourcePrincipale:object|null}}
 */
export function composerPilote({ scenario, M, publiques, site, redirections = {}, ajout = false, abonnement = null }) {
  const bloque = [], attention = [], notes = [];
  const e = M.entree;
  const out = (extra = {}) => ({ etat: 'BLOQUE', motifs: bloque, attention, x: { etat: 'BLOQUE', motifs: ['scénario bloqué'] }, facebook: { etat: 'BLOQUE', motifs: ['scénario bloqué'] }, preuves: [], sourcePrincipale: null, ...extra });
  if (!FAMILLES.includes(scenario.famille)) { bloque.push(`famille inconnue : ${scenario.famille}`); return out(); }
  // V4.1 (S13/S14) : un identifiant retiré par réconciliation (data/redirections-affaires.json) n'est jamais une affaire à diffuser, même si une copie le porte encore.
  const cible = redirections[String(scenario.case_id || '').toLowerCase()];
  if (cible) { bloque.push(`identifiant retiré : doublon réconcilié vers ${cible.toUpperCase()} — aucun message ne cite ni ne lie l’ancien identifiant`); return out(); }
  if (!e) { bloque.push('affaire absente de l’artefact public (data/cases.json)'); return out(); }
  if (!M.approuve) bloque.push('aucune fiche approuvée dont l’empreinte corresponde à la version courante : la matière disponible se réduit aux champs de la carte, aux titres et aux URL (insuffisant)');
  // Statut public ↔ statut de la fiche approuvée : une divergence est une ambiguïté judiciaire.
  if (M.d && M.d.statut_affiche && M.d.statut_affiche !== e.statut_judiciaire) bloque.push(`statut ambigu : fiche approuvée « ${M.d.statut_affiche} » ≠ carte « ${e.statut_judiciaire} »`);
  if (e.statut_judiciaire === 'relaxe / non-lieu / classement' && ['nouvelle_affaire', 'evolution'].includes(scenario.famille)) bloque.push('relaxe / non-lieu / classement : finalité non établie par la presse, hors automatisation (doctrine POC-09)');
  else if (scenario.famille === 'evolution' && !STATUTS_DIFFUSABLES.has(e.statut_judiciaire)) bloque.push(`statut « ${e.statut_judiciaire} » non diffusable`);
  // Règle P : une plainte relayée par ≥ 2 éditeurs dont un titre de référence vaut publication, donc relais (nouvelle affaire seulement).
  else if (scenario.famille === 'nouvelle_affaire' && !statutDiffusable(e.statut_judiciaire, e.sources)) bloque.push(`statut « ${e.statut_judiciaire} » non diffusable`);

  // Procédures sœurs : même établissement, même commune, autre affaire.
  const soeurs = [...(publiques?.values() || [])].filter((c) => c.case_id !== e.case_id && plat(c.etablissement) === plat(e.etablissement) && plat(c.commune) === plat(e.commune)).map((c) => c.case_id);

  // --- 1. FAIT PRINCIPAL (phrases approuvées) + événement / déclaration --------------------------------------------------------------
  let principal = [], contexte = [], libelle = null, sourcesFait = [], evt = null, declaration = null;
  const validationFiche = M.empreinte ? `fiche approuvée (empreinte ${M.empreinte})` : null;
  const d = M.d;
  if (scenario.famille === 'nouvelle_affaire' && d) {
    // Préfixe CONTIGU de l'état actuel approuvé : une phrase sans attribution propre n'est reprise que derrière celle qui l'attribue.
    for (const [i, t] of (d.etat_actuel || []).entries()) {
      const g = gardes(t, e);
      if (g.bloquants.length) { if (i === 0) bloque.push(`phrase d’état approuvée inutilisable : ${g.bloquants.join(', ')}`); break; }
      attention.push(...g.attention);
      (i === 0 || !RE_RESERVE.test(t) ? principal : contexte).push({ texte: t, origine: `dossier.etat_actuel[${i}]` });
    }
    sourcesFait = principal.length ? sourcesDePhrase(principal[0].texte, M) : [];
    libelle = LIBELLES.nouvelle_affaire[e.statut_judiciaire] ?? null;
    // 29/12 (arbitrage définitif) : aucune date déduite du déroulé dans ce libellé — une date d'étape n'est pas forcément celle de l'acte
    // (« mis en examen en mars, remis en liberté le 9 avril »). La date reste celle écrite dans la phrase approuvée. Date structurée rattachée à l'acte : hors périmètre.
  } else if (scenario.famille === 'evolution') {
    evt = (M.evenements || []).find((x) => x.event_id === scenario.event_id) ?? null;
    if (!evt) bloque.push('événement non rattaché à cette affaire (absent des événements validés de la fiche) : aucune attribution par ressemblance');
    else {
      // A (11/12) : un fait non daté reste relayable si sa source est datée — le libellé dit alors la date de l'INFORMATION (libelleEvolution), jamais un jour d'acte.
      if (!quandFait(evt.date) && !dateLongue(evt.source?.publie_le)) bloque.push('événement validé non daté et source non datée : la nouvelle étape ne peut pas être située');
      if (!evt.source?.url) bloque.push('événement validé sans lien de source conservé');
      if (evt.statut !== e.statut_judiciaire) bloque.push(`statut ambigu : l’événement validé porte « ${evt.statut} », la fiche publique « ${e.statut_judiciaire} »`);
      const cleLib = LIBELLES.evolution[evt.type] ? evt.type : `${evt.type}|${evt.statut}`;
      libelle = libelleEvolution(cleLib, evt);
      if (!libelle && STATUTS_DIFFUSABLES.has(evt.statut)) bloque.push(`type d’événement « ${evt.type} » : n’est pas une étape judiciaire qui fait avancer le statut (aucune nouvelle étape à annoncer)`);
      if (/inchang|ne change pas/i.test(evt.libelle || '')) bloque.push('l’événement validé précise lui-même que l’état de l’affaire ne change pas');
      // Phrase approuvée de la fiche qui décrit CET événement : même source, même date.
      if (d) {
        const etapes = (d.deroule || []).map((x, i) => ({ x, i })).filter(({ x }) => x.source?.url === evt.source?.url);
        const meme = etapes.find(({ x }) => x.date && evt.date && x.date === evt.date && !gardes(x.texte, e).bloquants.length);
        if (meme) {
          principal.push({ texte: meme.x.texte, origine: `dossier.deroule[${meme.i}]` });
          attention.push(...gardes(meme.x.texte, e).attention);
          for (const [i, t] of (d.etat_actuel || []).entries()) if (t !== meme.x.texte && RE_RESERVE.test(t) && !gardes(t, e).bloquants.length) contexte.push({ texte: t, origine: `dossier.etat_actuel[${i}]` });
          // V4 : le contexte (autres étapes, résumé de l'affaire) est choisi plus bas, par apport réel et accès constaté (choisirContexte).
        } else if (evt.libelle && !gardes(evt.libelle, e).bloquants.length) principal.push({ texte: evt.libelle, origine: `evenement:${evt.event_id}`, media: evt.source?.media });
      }
      sourcesFait = evt.source?.url ? [M.sources.get(evt.source.url)].filter(Boolean) : [];
    }
  } else if (scenario.famille === 'declaration_association') {
    const x = (M.matiere || []).find((m) => m.id === scenario.matiere_id);
    if (!x) bloque.push('déclaration absente des informations validées rattachées à cette affaire');
    else {
      if (x.case_id !== e.case_id) bloque.push('déclaration rattachée à une autre affaire');
      if (!['mobilisation'].includes(x.nature)) bloque.push(`nature « ${x.nature} » : pas une prise de parole`);
      const g = gardes(x.libelle, e);
      if (g.bloquants.length) bloque.push(`déclaration inutilisable : ${g.bloquants.join(', ')}`);
      attention.push(...g.attention);
      // V4 (arbitrage n°2) : relayer une déclaration, c'est la FAIRE LIRE. L'information validée est une paraphrase rédigée par SNY, pas un extrait de l'association.
      const cit = (x.citations || []).find((c) => typeof c?.texte === 'string' && c.texte.trim());
      const cat = categorieParole(x.acteur);
      declaration = {
        categorie: cat,
        controles: [
          { nom: 'citation exacte visible', ok: !!cit, detail: cit ? '' : 'la matière validée ne contient qu’une paraphrase rédigée par SNY (« L’association indique… ») : aucun extrait exact de la déclaration' },
          cit ? { nom: 'intérêt concret de la déclaration', ...interetConcret(cit.texte) } : { nom: 'intérêt concret de la déclaration', ok: false, detail: 'non évaluable sans extrait exact' },
          { nom: 'lien direct avec l’affaire', ok: x.portee === 'affaire', detail: x.portee === 'affaire' ? '' : `portée validée « ${x.portee} » : publication générale de l’association (actions auprès des collectivités) ; elle ne précise ni la date de la démarche ni la procédure visée` },
        ],
      };
      principal.push({ texte: x.libelle, origine: `matiere:${x.id}` });
      sourcesFait = [M.sources.get(x.source?.url)].filter(Boolean);
      libelle = LIBELLES.declaration_association.replace('{acteur}', x.acteur);
      evt = { acteur: x.acteur };
    }
  } else if (scenario.famille === 'declaration_victime' && d) {
    const r = [...(d.reactions || []), ...(d.paroles || [])][scenario.reaction ?? -1];
    const c = r?.citations?.[scenario.citation ?? 0];
    if (!r || !c) bloque.push('prise de parole absente du dossier approuvé');
    else {
      if (r.portee && r.portee !== 'affaire') bloque.push('prise de parole hors affaire');
      if (!/rapport|diffus|interrog|déclar|communiqu/i.test(r.qualite || '')) bloque.push('caractère public de la prise de parole non établi');
      const g = gardes(`${r.acteur} ${c.texte}`, e);
      if (g.bloquants.length) bloque.push(`prise de parole inutilisable : ${g.bloquants.join(', ')}`);
      attention.push(...g.attention);
      const cat = categorieParole(r.acteur);
      const interet = interetConcret(c.texte);
      // Arbitrage n°3 : pour une affaire EN COURS (aucune décision), la parole d'un avocat doit apporter une démarche, une demande ou une explication.
      const enCours = !/^condamnation|^relaxe|^alternative aux poursuites/.test(e.statut_judiciaire);
      if (cat.nom === 'avocat' && enCours && interet.ok && !RE_SUBSTANCE.test(plat(c.texte))) { interet.ok = false; interet.detail = 'affaire en cours : la parole d’un avocat doit apporter une démarche, une demande ou une information nouvelle'; }
      declaration = {
        categorie: cat,
        controles: [
          { nom: 'citation exacte visible', ok: (r.citations || []).some((x) => x.texte === c.texte), detail: '' },
          { nom: 'intérêt concret de la déclaration', ...interet },
          { nom: 'lien direct avec l’affaire', ok: r.portee === 'affaire' && !!M.sources.get(r.source?.url), detail: r.portee === 'affaire' && M.sources.get(r.source?.url) ? '' : 'portée ou source non rattachée à cette affaire' },
        ],
      };
      principal.push({ parole: true, acteur: r.acteur, qualite: r.qualite, date: dateLongue(r.date), citation: c.texte, origine: `dossier.reactions[${scenario.reaction}]` });
      if (r.etabli) { const m = /Une prise de parole n’établit pas son contenu\./.exec(r.etabli); if (m) contexte.push({ texte: m[0], origine: `dossier.reactions[${scenario.reaction}].etabli` }); }
      sourcesFait = [M.sources.get(r.source?.url)].filter(Boolean);
      libelle = libelleParole(r.acteur);
    }
  }
  if (declaration) {
    for (const k of declaration.controles) if (!k.ok) bloque.push(`déclaration — ${k.nom} : ${k.detail}`);
    attention.push(`déclaration (${declaration.categorie.nom}, priorité ${declaration.categorie.rang}/6) : REVUE_HUMAINE obligatoire — GO social humain distinct, par réseau ; jamais couverte par le GO Telegram de la fiche`);
    if (declaration.categorie.nom === 'avocat') attention.push('déclaration d’avocat : validation humaine spécifique de sa plus-value');
  } else if (scenario.famille.startsWith('declaration') && !bloque.length) bloque.push('prise de parole absente du dossier approuvé');
  if (!principal.length && !bloque.length) bloque.push('aucun fait principal approuvé et sûr à exposer');

  // Rattachement exact : chaque source du fait doit être rattachée à CETTE affaire ; si la phrase n'en nomme aucune, elle n'est pas traçable.
  if (principal.length && !sourcesFait.length) bloque.push('fait principal sans source rattachée identifiable (aucun média nommé ne correspond aux sources de l’affaire)');
  // V4 : parmi les sources du fait, préférer celle dont l'adresse n'annonce pas une autre étape ; si c'est la seule, la revue humaine juge la confusion.
  const srcLien = sourceALier(sourcesFait.filter((s) => !adresseTrompeuse(s.url, M))) ?? sourceALier(sourcesFait);
  if (srcLien && adresseTrompeuse(srcLien.url, M)) attention.push(`l’adresse de l’article lié (${srcLien.media}) annonce une étape ou un acte non établi pour cette affaire : confusion possible à apprécier`);
  if (principal.length && sourcesFait.length && !srcLien) bloque.push('aucune source du fait n’est liable (payante, ou URL portant une donnée interdite)');

  // Procédures sœurs : le texte doit désigner la personne visée par sa fonction, sinon confusion possible.
  // Déclaration : la situer dans SA procédure. Phrase d'état approuvée de la fiche (précise, attribuée) si elle est sûre, sinon la phrase d'état du site.
  let situationDecl = null;
  if (scenario.famille.startsWith('declaration')) {
    const t0 = d?.etat_actuel?.[0];
    if (t0 && !gardes(t0, e).bloquants.length && (!soeurs.length || RE_DESIGNATION_ROLE.test(t0))) situationDecl = { texte: t0, origine: 'dossier.etat_actuel[0]' };
    else if (siteL0(M)) situationDecl = { texte: siteL0(M), origine: 'site:etat-wording' };
    if (situationDecl) attention.push(...gardes(situationDecl.texte, e).attention);
  }
  if (soeurs.length && principal.length) {
    const t = [...principal.map((p) => p.texte ?? p.citation), situationDecl?.texte ?? ''].join(' ');
    if (!RE_DESIGNATION_ROLE.test(t)) bloque.push(`même établissement que ${soeurs.join(', ')} : le fait principal ne distingue pas la procédure (confusion possible)`);
    else notes.push(`même établissement que ${soeurs.join(', ')} : procédure distinguée par la fonction de la personne visée`);
  }

  // Réserve judiciaire INDISPENSABLE : la formulation du site (mention de présomption / suite de recours), sinon une réserve approuvée de la fiche.
  const reserves = [];
  const siteL = M.site || [];
  // Ordre de lecture : réserves propres à l'affaire (fiche approuvée, prise de parole) puis la mention du site, en dernier.
  const deja = (t) => reserves.some((r) => plat(r.texte) === plat(t)) || principal.some((p) => p.texte && plat(p.texte) === plat(t));
  for (const c of contexte) if (RE_RESERVE.test(c.texte) && !deja(c.texte)) reserves.push(c);
  // Réserves de la fiche seulement si le site n'en porte pas (sinon doublon : « appel formé » dit deux fois, défaut v2 S05).
  if (siteL.length < 2) for (const [i, t] of (d?.etat_actuel || []).entries()) if (RE_RESERVE.test(t) && !gardes(t, e).bloquants.length && !deja(t) && scenario.famille !== 'nouvelle_affaire') reserves.push({ texte: t, origine: `dossier.etat_actuel[${i}]` });
  for (const l of siteL.slice(1)) if (!deja(l)) reserves.push({ texte: l, origine: 'site:etat-wording' });
  if (M.reserveA4 && !deja(M.reserveA4)) reserves.push({ texte: M.reserveA4, origine: 'arbitrage:A4' });
  const reserveIndisp = reserves.find((r) => r.origine === 'site:etat-wording') ?? reserves.find((r) => r.origine === 'arbitrage:A4') ?? reserves.find((r) => RE_RESERVE.test(r.texte)) ?? null;
  // Toutes les familles parlent d'une affaire en cours ou jugée : la réserve est exigée partout.
  if (!reserveIndisp && !principal.some((p) => RE_RESERVE.test(p.texte || ''))) bloque.push('aucune réserve judiciaire approuvée disponible (présomption / caractère non définitif) : obligatoire');

  if (bloque.length) return out({ soeurs, declaration });

  // --- 2. SEGMENTS -----------------------------------------------------------------------------------------------------------------
  const preuve = (p, src, validation) => ({ source: src ? { media: src.media, url: src.url, publie_le: src.publie_le } : null, validation });
  const validationDe = (origine) => origine.startsWith('extrait:') ? `${validationDe(origine.slice(8))} — début exact de la phrase (registre émotionnel retiré, D3)` : origine.startsWith('dossier') ? validationFiche : origine.startsWith('evenement') ? `événement validé (Neon, ${origine.split(':')[1]})` : origine.startsWith('matiere') ? `information validée (Neon, ${origine.split(':')[1]})` : origine.startsWith('site') ? 'formulation officielle du site (etat-wording.ts) — déjà servie sur la fiche' : origine === 'arbitrage:A4' ? 'mention fixe arbitrée par Adrien (A4, 12/11/2026) — pilote seulement, NON servie sur le site' : origine;
  // V4.1 (S03) : la preuve d'une phrase est l'article d'un média qu'elle NOMME (« cité par franceinfo » → franceinfo), jamais une source plus récente de la
  // même étape (le JDD du 11/10 pour une phrase qui cite franceinfo). Concordance média cité ↔ passage ↔ adresse.
  const srcDe = (t) => { const s = sourcesDePhrase(t, M); const n = sourcesNommees(t, new Map(s.map((x) => [x.url, x]))); const dejaLiee = srcLien && s.find((x) => x.url === srcLien.url); /* phrase sans média nommé (« Selon le procureur… ») : si l'article déjà cité pour le fait principal figure parmi ses références, c'est CET article qui la prouve (texte et lien désignent la même source) ; sinon une autre source nommée nulle part dans le texte ferait échouer, à raison, le contrôle de concordance */ return sourceALier(n) ?? (dejaLiee ? srcLien : null) ?? sourceALier(s) ?? s[0] ?? null; };
  // Phrase déjà attribuée à un MÉDIA (nommé : « Selon ICI » ; ou désigné : « D'après le quotidien ») : jamais une seconde attribution « (selon X) ». Une attribution à une
  // personne (« Selon le procureur de Laon ») reste complétée par le média qui la rapporte.
  // Nom propre après l'attribution (« Selon CNEWS », « Selon France 3 Régions », même absent des sources de l'affaire) : déjà attribuée — audit du 10/12.
  const attribueAUnMedia = (t) => sourcesNommees(t, M.sources).length > 0 || /\b(?:selon|d['’]après)\s+(?:le|la|l['’])\s*(?:quotidien|journal|média|hebdomadaire|site|radio|chaîne|magazine)/i.test(t)
    || /(?:^|[^\p{L}])(?:[Ss]elon|[Dd]['’]après)\s+\p{Lu}/u.test(t); // sans drapeau i : \p{Lu} sous /i accepte aussi les minuscules
  const segFait = (p, role = 'fait') => p.parole
    ? seg('parole', { acteur: champ(p.acteur, p.origine + '.acteur'), qualite: champ(p.qualite, p.origine + '.qualite'), date: champ(p.date, p.origine + '.date'), citation: champ(p.citation, p.origine + '.citations') }, role, preuve(p, srcLien, validationDe(p.origine)))
    // Libellé qui porte déjà son attribution (« Selon ICI, … ») : jamais « (selon ici) » en plus (double attribution, audit du 10/12).
    : p.origine.startsWith('evenement') && attribueAUnMedia(p.texte) ? phrase(p.texte, p.origine, role, preuve(p, srcLien, validationDe(p.origine)))
    : p.origine.startsWith('evenement') ? seg('libelle_evenement', { libelle: champ(sansPointFinal(p.texte), p.origine), media: champ(p.media, p.origine + '.source.media') }, role, preuve(p, srcLien, validationDe(p.origine)))
      : phraseAttribuee(p, role, p.origine.startsWith('site') ? (role === 'reserve' && srcLien ? srcLien : sourceDuSite(M)) : p.origine.startsWith('matiere') ? srcLien : srcDe(p.texte) ?? srcLien);
  // Fait ou contexte du dossier qui ne nomme aucun média : si l'étape du dossier qui porte EXACTEMENT ce texte documente l'article lié, le média est nommé
  // (« … (selon tf1info). », forme de libelle_evenement). Sinon, phrase inchangée (le contrôleur juge).
  function phraseAttribuee(p, role, src) {
    // Jamais sur une phrase qui porte déjà sa propre attribution (« D'après le quotidien, … » + « (selon un autre média) » : double attribution discordante).
    const documente = src && ['fait', 'contexte'].includes(role) && p.origine.startsWith('dossier') && /\.$/.test(p.texte)
      && !attribueAUnMedia(p.texte) && (M.d?.deroule || []).some((x) => x.texte === p.texte) && sourcesDePhrase(p.texte, M).some((s) => s.url === src.url);
    return documente
      ? seg('phrase_selon', { phrase: champ(sansPointFinal(p.texte), p.origine), media: champ(src.media, 'source.media') }, role, preuve(p, src, validationDe(p.origine)))
      : phrase(p.texte, p.origine, role, preuve(p, src, validationDe(p.origine)));
  }
  const segRes = (r) => segFait(r, 'reserve');
  const type = scenario.famille === 'evolution' ? 'case_update' : 'new_case';
  const fiche = !!M.empreinte;
  const lien = (canal) => lienDiffusion({ site, case_id: e.case_id, type, statut: scenario.famille === 'evolution' ? evt?.statut : null, canal, fiche });
  // Format « abonnement » (15/12) : la ligne « Source » nomme et date le média SANS l'adresse — le lien direct de l'article va dans le premier commentaire. Même gabarit
  // qu'Instagram (source_ig) : l'adresse reste dans le champ `url`, qui prouve le rattachement et que le contrôleur vérifie, mais n'est pas rendue.
  const sourceSeg = (s) => seg(abonnement ? 'source_ig' : 'source_fb', { media: champ(s.media, 'source.media'), date: champ(dateLongue(s.publie_le) ?? 'date non précisée', 'source.date'), url: champ(s.url, 'source.url') }, 'attribution');

  // V4 — OBJET DE LA PROCÉDURE (accroche) : extrait exact d'une phrase approuvée qui énonce CE statut. Pour une évolution, seulement dans le fait de CET événement.
  const statutQ = evt?.statut ?? e.statut_judiciaire;
  const textesQ = [...principal.filter((p) => p.texte).map((p) => ({ texte: p.texte, origine: p.origine })),
    ...(scenario.famille === 'evolution' && evt?.libelle ? [{ texte: evt.libelle, origine: `evenement:${evt.event_id}` }] : []),
    ...(scenario.famille === 'nouvelle_affaire' ? (d?.etat_actuel || []).map((t, i) => ({ texte: t, origine: `dossier.etat_actuel[${i}]` })) : [])];
  const Q = ['nouvelle_affaire', 'evolution'].includes(scenario.famille) && libelle ? qualification(statutQ, textesQ, e) : null;
  const srcQ = Q ? (Q.origine.startsWith('evenement') ? srcLien : sourceALier(sourcesDePhrase(Q.texte, M))) : null;
  const etabP = etablissementPublic(e);
  const lieuChamps = { commune: champ(e.commune, 'entree.commune'), departement: champ(e.departement, 'entree.departement'), ...(etabP ? { etablissement: champ(etabP, etabP === e.etablissement ? 'entree.etablissement' : 'entree.etablissement (présentation : catégorie)') } : {}), libelle: champ(libelle, 'libelle') };
  const L = (g) => (etabP ? g : `${g}_lieu`); // gabarit sans établissement quand il n'a pas de nom public
  const qualifChamp = Q ? { qualif: champ(Q.qualif, `extrait:${Q.origine}`) } : null;

  // V4 — CONTEXTE (paragraphe 2) : ce qui fait comprendre l'affaire à qui la découvre. Choisi, jamais rédigé : phrases approuvées ENTIÈRES, portant leur propre
  // attribution, à source rattachée d'accès constaté, n'apportant pas un doublon de fond (recouvrement < 1/2), et désignant la fonction si une procédure sœur existe.
  const dits = [...principal.map((p) => p.texte ?? p.citation), situationDecl?.texte ?? '', ...contexte.map((c) => c.texte)].filter(Boolean);
  const choisis = [], ecartes = [];
  const mediasFait = new Set(sourcesFait.map((x) => plat(x.media)));
  if (d && ['nouvelle_affaire', 'evolution'].includes(scenario.famille)) {
    const cands = [];
    // Évolution : d'abord les autres passages du MÊME article sur le MÊME jour (rattachement documentaire le plus fort : ils parlent de la décision annoncée).
    if (evt) for (const [i, x] of (d.deroule || []).entries()) if (x.source?.url === evt.source?.url && x.texte !== principal[0]?.texte) cands.push({ texte: x.texte, origine: `dossier.deroule[${i}]`, memeArticle: true, memeEvt: !!(x.date && x.date === evt.date) });
    for (const [i, t] of phrasesDe(d.faits).entries()) cands.push({ texte: t, origine: `dossier.faits#${i}` });
    // Étape d'un autre article DÉPASSÉE par le statut (« renvoyé … pour agression sexuelle » sous une condamnation pour atteinte sexuelle, S04) : de la procédure
    // ancienne, pas un fait nouveau, et une source de confusion. Exclue (arbitrage n°1).
    const RANG_ETAPE = { enquete: 1, garde_a_vue: 1, mise_en_examen: 2, renvoi: 3, audience: 3, decision: 4, appel: 5 };
    const RANG_STATUT = { 'plainte': 0, 'enquête': 1, 'mise en examen': 2, 'procès': 3, 'condamnation non définitive': 4, 'condamnation définitive': 4 };
    const depassee = (x) => RANG_ETAPE[x.type] != null && RANG_STATUT[statutQ] != null && RANG_ETAPE[x.type] < RANG_STATUT[statutQ];
    for (const [i, x] of (d.deroule || []).entries()) if (!depassee(x)) cands.push({ texte: x.texte, origine: `dossier.deroule[${i}]`, etape: x.type });
    // Passages de l'article de l'événement d'abord (ordre du dossier) ; ensuite le plus NOUVEAU (moindre recouvrement avec ce qui est déjà dit).
    // Défaut V4.1 : trier aussi l'article de l'événement par nouveauté faisait passer d'anciennes mesures disciplinaires avant la suite immédiate (S03).
    // Crédibilité : la phrase d'un AUTRE média qui rapporte les faits eux-mêmes (signalement, enquête, plainte, garde à vue…) passe avant une mesure annexe (cellule d'écoute, courrier aux parents).
    const CORROBORE = new Set(['signalement', 'plainte', 'enquete', 'garde_a_vue', 'mise_en_examen']);
    const autreMedia = (c) => { const n = sourcesNommees(c.texte, M.sources); return n.length > 0 && !n.some((s) => mediasFait.has(plat(s.media))); };
    const nouveaute = (c) => (c.memeArticle ? -1 : recouvrement(c.texte, dits) - (autreMedia(c) && CORROBORE.has(c.etape) ? 10 : 0));
    // 28/12 (maintenance sociale) — NOUVELLE AFFAIRE : la réponse institutionnelle DÉCIDÉE passe avant le reste, une mesure seulement annoncée après (fonctionEditoriale) ;
    // à rang égal, l'ordre de nouveauté est inchangé. Évolution : ordre inchangé (une ancienne suspension ne passe jamais devant l'évolution récente).
    const nouvelle = scenario.famille === 'nouvelle_affaire';
    const rangF = (c) => (nouvelle ? RANG_FONCTION[fonctionEditoriale(c)] : RANG_FONCTION.autre);
    const parNouveaute = cands.map((c, i) => ({ c, i, n: nouveaute(c), f: rangF(c) })).sort((a, b) => a.n - b.n || a.i - b.i);
    const ordonnes = [...parNouveaute].sort((a, b) => a.f - b.f || a.n - b.n || a.i - b.i).map((x) => x.c);
    // Le média de l'article LIÉ doit être nommé par le texte (contrôle V4.1). Si le fait RENDU ne le nomme pas (« … (selon Actu.fr). » le nomme), la première phrase
    // qui le nomme dans l'ordre d'AVANT (nouveauté) garde la tête : le classement par fonction ne la fait jamais reculer (Tarnos FR-2026-0115, rejeu du 28/12).
    const lienNomme = !srcLien || principal.some((p) => sourcesNommees(segFait(p).texte ?? '', new Map([[srcLien.url, srcLien]])).length);
    if (nouvelle && !lienNomme) {
      const tete = parNouveaute.find((x) => sourcesNommees(x.c.texte, new Map([[srcLien.url, srcLien]])).length)?.c;
      if (tete) { ordonnes.splice(ordonnes.indexOf(tete), 1); ordonnes.unshift(tete); }
    }
    // Informations IMPORTANTES non retenues (réponses, mobilisation) : le motif est montré à l'éditeur (Telegram), jamais publié.
    const ecarte = (c, motif) => { const f = fonctionEditoriale(c); if ((REPONSES.has(f) || f === 'mobilisation') && !ecartes.some((x) => x.texte === c.texte)) ecartes.push({ texte: c.texte, fonction: f, motif }); };
    for (const c0 of ordonnes) {
      if (choisis.filter((x) => !x.autre).length >= MAX_CONTEXTE_FB && choisis.filter((x) => x.autre).length >= MAX_CONTEXTE_AUTRE_MEDIA) { ecarte(c0, 'contexte déjà complet'); continue; }
      const em = sansRegistreEmotionnel(c0.texte);
      if (!em) { ecarte(c0, 'registre émotionnel'); continue; }
      // Les sources se lisent sur la phrase approuvée ENTIÈRE (étape du dossier) ; le texte publié peut en être le début exact (D3).
      const c = em.extrait ? { ...c0, texte: em.texte, entiere: c0.texte, origine: `extrait:${c0.origine}` } : c0;
      const t = c.texte;
      if (!t || t.length > 500 || RE_RESERVE.test(t) || RE_SEXE_ENFANT.test(t) || gardes(t, e).bloquants.length) { ecarte(c0, 'garde de contenu ou longueur'); continue; }
      // Attribution : la phrase porte la sienne, OU c'est une étape ENTIÈRE du dossier qui rapporte une RÉPONSE DÉCIDÉE (suspension, enquête administrative), dont le
      // média est alors nommé par le gabarit fixe « … (selon <média>). » (phrase_selon, déjà utilisé pour le fait principal). 28/12 : sans cela « La mairie d'Agde a suspendu
      // l'éducateur lundi 21 décembre… » (Midi Libre) était écartée. Les mesures annexes non attribuées (« a prévenu sa hiérarchie ») restent écartées, comme avant.
      const propre = RE_ATTRIBUEE.test(t);
      if (!propre && !(nouvelle && /^dossier\.deroule\[/.test(c.origine) && /\.$/.test(t) && REPONSES.has(fonctionEditoriale(c)))) { ecarte(c0, 'phrase sans attribution propre'); continue; }
      // Procédure sœur : la phrase doit désigner la fonction, sauf si elle décrit le même jugement, dans le même article, que le fait qui la désigne.
      if (soeurs.length && !RE_DESIGNATION_ROLE.test(t) && !c.memeEvt) { ecarte(c0, 'procédure sœur : fonction de la personne non désignée'); continue; }
      // Phrase AUTONOME : lue seule dans le post, elle ne renvoie à rien d'absent (défaut V4.2, S03 : « Selon Sud Ouest, ces images… »).
      if (RE_ANAPHORE.test(t)) { ecarte(c0, 'renvoie à une phrase absente du post'); continue; }
      // V4.1 (S13) : un fait au conditionnel n'est pas établi par sa source (« des parents se seraient rassemblés ») : jamais en contexte.
      if (RE_CONDITIONNEL.test(t)) { ecarte(c0, 'fait au conditionnel'); continue; }
      // E (11/12) : une date relative (« ce mercredi ») n'est jamais reprise en contexte : la phrase serait lue à une autre date que celle de l'article.
      if (RE_DATE_RELATIVE.test(t)) { ecarte(c0, 'date relative non résolue'); continue; }
      // Doublon de fond : seuil relevé pour l'article de l'événement, où une phrase courte partage forcément le vocabulaire du fait (« témoin assisté », S03).
      if (recouvrement(t, [...dits, ...choisis.map((x) => x.texte)]) >= (c.memeArticle ? 0.7 : 0.5)) { ecarte(c0, 'redit ce qui est déjà dit'); continue; }
      // Toutes les sources de la phrase doivent avoir été LUES par SNY (accès constaté, libre ou partiel), la source LIÉE en accès libre (défaut V4.0 : « Selon
      // Le Figaro », lu en partie, porté seul par S01), et aucune adresse ne doit annoncer une autre étape (défaut V4.0 : Linfo.re, S02).
      const srcs = sourcesDePhrase(c.entiere ?? t, M);
      // V4.1 (S01) : un développement qui repose, même en partie, sur un article lu PARTIELLEMENT n'est pas assez étayé pour un post (« mercredi selon Le Figaro »).
      if (!srcs.length || srcs.some((s) => !ACCES_CONSTATE.includes(s.acces)) || srcs.some((s) => urlAnnonceAutreEtape(s.url, e.statut_judiciaire))) { ecarte(c0, 'source non lue en entier, ou adresse annonçant une autre étape'); continue; }
      // Le lien est celui d'un média que la phrase NOMME quand elle en nomme un (défaut V4.1, S03 : « Selon Commons Média » lié à CNEWS, source complémentaire
      // de la même étape — détecté par le contrôleur indépendant).
      const lisibles = srcs.filter((s) => ACCES_CONSTATE.includes(s.acces) && !urlAnnonceActeNonEtabli(s.url, M));
      const nommes = sourcesNommees(t, new Map(lisibles.map((s) => [s.url, s])));
      // Phrase qui ne nomme aucun média (« Selon le média, … ») : seul l'article déjà lié au fait principal peut la porter — une autre source, nommée nulle part
      // dans le texte, ferait une ligne « Source » sans attribution lisible (défaut V4.1 constaté le 10/12 : contexte lié à lamontagne.fr sous un fait d'Ouest-France).
      const src = sourceALier(nommes.length ? nommes : lisibles);
      // Étape sans attribution propre : son média sera NOMMÉ par le gabarit — n'importe quelle source lue de l'étape, jamais une phrase qui nomme déjà un média sans verbe d'attribution.
      if (!src || (propre && !nommes.length && src.url !== srcLien?.url) || (!propre && nommes.length)) { ecarte(c0, 'attribution non vérifiable'); continue; }
      const autre = !mediasFait.has(plat(src.media));
      // Un autre média ne crédibilise que s'il (1) est NOMMÉ par sa phrase (« Selon Actu.fr, … » : le lecteur voit qui rapporte quoi), (2) rapporte les faits ou la procédure eux-mêmes
      // (CORROBORE : pas une mesure annexe), (3) est contemporain de la source du fait (≤ 14 jours : jamais un vieil article sans rapport de date avec l'étape annoncée).
      if (autre) {
        const ecart = srcLien?.publie_le && src.publie_le ? Math.abs(Date.parse(`${String(srcLien.publie_le).slice(0, 10)}T00:00:00Z`) - Date.parse(`${String(src.publie_le).slice(0, 10)}T00:00:00Z`)) / 864e5 : null;
        // 28/12 : une réponse institutionnelle DÉCIDÉE (suspension, enquête administrative) rapportée par un autre média est admise au même titre que les faits (mêmes conditions de date).
        if ((propre && !nommes.length) || !(CORROBORE.has(c.etape) || (nouvelle && REPONSES.has(fonctionEditoriale(c)))) || ecart === null || ecart > 14) { ecarte(c0, 'autre média : ni fait, ni procédure, ni réponse décidée contemporaine'); continue; }
      }
      if (choisis.filter((x) => !!x.autre === autre).length >= (autre ? MAX_CONTEXTE_AUTRE_MEDIA : MAX_CONTEXTE_FB)) { ecarte(c0, 'place déjà prise'); continue; }
      // Nouvelle affaire seulement (là où cette mission ajoute des contextes) : mêmes lignes « Source » que la légende (lien du fait, un média nommé par le fait s'il est nouveau, chaque contexte).
      if (nouvelle) {
        const lignes = new Map(srcLien ? [[srcLien.url, plat(srcLien.media)]] : []);
        const nommesDuFait = principal.flatMap((p) => sourcesNommees(p.texte ?? '', new Map(sourcesDePhrase(p.texte ?? '', M).map((s) => [s.url, s])))).filter((s) => !adresseTrompeuse(s.url, M) && sourceALier([s]));
        for (const s of nommesDuFait) if (![...lignes.values()].includes(plat(s.media))) lignes.set(s.url, plat(s.media));
        for (const x of choisis) lignes.set(x.src.url, plat(x.src.media));
        if (!lignes.has(src.url) && lignes.size >= MAX_SOURCES_LIEES) { ecarte(c0, `une ${lignes.size + 1}e source : le visuel n’en affiche que ${MAX_SOURCES_LIEES}`); continue; }
      }
      choisis.push({ ...c, src, autre, propre, fonction: fonctionEditoriale(c) });
    }
    choisis.sort((a, b) => (a.autre ? 1 : 0) - (b.autre ? 1 : 0)); // lecture : le média du fait d'abord (un bloc), l'autre média ensuite
  }

  // RÉSERVES — une par THÈME (présomption, caractère définitif, prise de parole, confirmation). V4 : la réserve de la fiche n'est préférée que si elle dit
  // PLUS que la mention courte (« appel pour une partie seulement… ») ; si elle constate seulement une absence (« … non documentés : aucun article… »),
  // la mention courte du site ou de l'arbitrage A4 suffit (formulation utile et suffisante, arbitrage n°1).
  const theme = (t) => (/culpabilit|présum|présomption/i.test(t) ? 'presomption' : /définiti/i.test(t) ? 'definitif' : /n['’]établit/i.test(t) ? 'parole' : /confirmée/i.test(t) ? 'confirmation' : plat(t));
  const precise = (r) => r.origine.startsWith('dossier') && !/non document/i.test(r.texte);
  const ordre = (r) => (precise(r) ? 0 : r.origine.startsWith('site') ? 1 : r.origine === 'arbitrage:A4' ? 2 : 3);
  const dejaDit = new Set(principal.map((p) => plat(p.texte ?? p.citation)));
  const themes = new Set([...principal, ...contexte].filter((p) => p.texte && RE_RESERVE.test(p.texte) && dejaDit.has(plat(p.texte))).map((p) => theme(p.texte)));
  const fbReserves = [];
  for (const r of [...reserves].sort((a, b) => ordre(a) - ordre(b))) if (!dejaDit.has(plat(r.texte)) && !themes.has(theme(r.texte))) { fbReserves.push(segRes(r)); dejaDit.add(plat(r.texte)); themes.add(theme(r.texte)); }

  // FACEBOOK : accroche (lieu + fait) · fait · contexte · mention judiciaire courte · sources (une par média nommé) · renvoi SNY.
  const fbFaits = principal.map((p) => segFait(p));
  const fbContexte = [];
  if (situationDecl && !dejaDit.has(plat(situationDecl.texte))) { fbContexte.push(segFait(situationDecl, 'contexte')); dejaDit.add(plat(situationDecl.texte)); }
  for (const c of contexte) if (!RE_RESERVE.test(c.texte) && !dejaDit.has(plat(c.texte))) { fbContexte.push(segFait(c, 'contexte')); dejaDit.add(plat(c.texte)); }
  for (const c of choisis) if (!dejaDit.has(plat(c.texte))) {
    const s = c.propre ? phrase(c.texte, c.origine, 'contexte', preuve(c, c.src, validationDe(c.origine)))
      : seg('phrase_selon', { phrase: champ(sansPointFinal(c.texte), c.origine), media: champ(c.src.media, 'source.media') }, 'contexte', preuve(c, c.src, validationDe(c.origine)));
    if (scenario.famille === 'nouvelle_affaire') s.fonction = c.fonction; // hors texte : sert au choix du visuel et à la lecture éditoriale (Telegram), jamais publié
    fbContexte.push(s); dejaDit.add(plat(c.texte));
  }
  const accrocheFb = qualifChamp ? seg(L('accroche_fb_qualif'), { ...lieuChamps, ...qualifChamp }, 'accroche', preuve(Q, srcQ, `${validationDe(Q.origine)} — extrait exact`)) : seg(L('accroche_fb'), lieuChamps, 'accroche');
  // D (11/12) : affaire ancienne mise en ligne récemment — l'en-tête dit l'ajout sur SNY et la date de l'information (article lié), avant tout le reste, sur chaque canal.
  const entete = ajout && scenario.famille === 'nouvelle_affaire' && dateLongue(srcLien?.publie_le) ? seg('entete_ajout', { date: champ(dateLongue(srcLien.publie_le), 'source.date') }, 'entete') : null; // rôle propre : l'accroche (lieu, libellé) reste celle que lit le visuel
  // Format « abonnement » : le titre éditorial avant le lieu ; « nouvelle affaire recensée » (sauf ajout, déjà dit par l'en-tête) ; le contexte réduit à une phrase.
  const titreAbo = abonnement ? [seg('titre_abo', { titre: champ(abonnement, 'table:titre_editorial(entree)'), libelle: lieuChamps.libelle }, 'titre'), ...(!entete && scenario.famille === 'nouvelle_affaire' ? [seg('recensee_abo', {}, 'entete')] : [])] : null;
  // Format « abonnement » : l'appel à s'abonner juste après la localisation (15/12, Adrien), avant les faits.
  const fbBase = [...(entete ? [[entete]] : []), ...(titreAbo ? [titreAbo, [seg(!etabP && e.departement ? 'accroche_abo_lieu' : e.departement ? 'accroche_abo' : 'accroche_abo_sans_dep', lieuChamps, 'accroche')], [seg('cta_abo', {}, 'cta')]] : [[accrocheFb]]), fbFaits];
  // La situation d'une déclaration n'est jamais retirée (elle distingue la procédure) ; le reste du contexte l'est, du dernier au premier.
  const garde = situationDecl ? 1 : 0;
  let fbCtx = abonnement ? fbContexte.slice(0, Math.max(1, garde)) : [...fbContexte];
  const sourcesFb = () => {
    const vues = new Set(); const l = [];
    // V4.1 (S01) : une ligne « Source » par média NOMMÉ dans le fait (« Selon France 3 et Le Figaro » → les deux articles), puis par phrase de contexte.
    const nommesFait = fbFaits.flatMap((x) => sourcesNommees(x.texte, new Map(sourcesDePhrase(x.texte, M).map((s) => [s.url, s])))).filter((s) => !adresseTrompeuse(s.url, M));
    const medias = new Set();
    // 29/12 : une phrase de contexte peut nommer un second média (FR-2026-0151 : « … ; selon tf1info, … ») — le contrôleur l'exige, le composeur le lie aussi.
    const nommesCtx = fbCtx.flatMap((x) => sourcesNommees(x.texte, new Map(sourcesDePhrase(x.texte, M).map((s) => [s.url, s])))).filter((s) => !adresseTrompeuse(s.url, M));
    for (const s of [srcLien, ...nommesFait, ...fbCtx.map((x) => x.preuve?.source && M.sources.get(x.preuve.source.url)), ...nommesCtx]) {
      if (!s?.url || vues.has(s.url) || !sourceALier([s])) continue;
      // Un média nommé une fois n'est lié qu'une fois (son article le plus utile vient en premier : celui du fait).
      if (s !== srcLien && medias.has(plat(s.media)) && !fbCtx.some((x) => x.preuve?.source?.url === s.url)) continue;
      vues.add(s.url); medias.add(plat(s.media)); l.push([sourceSeg(s)]);
    }
    return l;
  };
  // Appel à suivre GÉNÉRIQUE seulement (contre-recette du 29/12) : un appel propre à l'enquête administrative supposait de savoir, par expression, qu'elle est décidée —
  // « doit préciser si », « nie avoir déclaré », « désormais terminée » l'ont démenti. Toute personnalisation de l'appel reste manuelle.
  const assembler = () => [...factoriserAttribution([...fbBase, ...fbCtx.map((x) => [x])]), [...fbReserves], ...sourcesFb(), [seg('suivi_fb', { lien: champ(lien('facebook'), 'lien') }, 'renvoi')]];
  let fbParas = assembler();
  while (longueurX(rendre(fbParas)) > LIMITE_FB_LISIBLE && fbCtx.length > garde) { fbCtx = fbCtx.slice(0, -1); fbParas = assembler(); }
  // V4.1 : CHAQUE article lié est contrôlé (pas seulement le premier) — un article lu en partie reste lié s'il est nommé, mais part en revue humaine.
  const liesFb = fbParas.flat().filter((s) => s.gabarit === 'source_fb' || s.gabarit === 'source_ig').map((s) => M.sources.get(s.champs.url.valeur)).filter(Boolean);
  // D8 : les points de revue des gardes (fonction unique…) sont recalculés sur le TEXTE FINAL du canal — toute phrase reprise, même par un chemin qui ne relaie pas l'attention.
  const revueTexte = (t) => gardes(String(t).replace(/https?:\/\/\S+/g, ''), e).attention;
  const fbTexte = rendre(fbParas);
  const facebook = { paragraphes: fbParas, texte: fbTexte, attention: [...new Set([...liesFb.flatMap(alerteAcces), ...revueTexte(fbTexte)])] };

  // X : lieu + fait (phrases approuvées ENTIÈRES) + réserve indispensable + source DU fait affiché + suivi. Du plus riche au plus court ; rien ne tient ⇒ X bloqué.
  // Chaque option porte la source qu'elle cite : le lien « Source » est toujours celui du média nommé (défaut v1 : « Selon Ouest-France » → lien Le Figaro).
  const xLieu = seg(L('accroche_x'), lieuChamps, 'accroche');
  const options = [];
  const ajoutOption = (segs, src, lieuInclus = false, bonus = false) => { if (src?.url && urlSure(src.url) && !MEDIAS_PAYANTS.includes(src.media)) options.push({ segs, src, lieuInclus, bonus }); };
  // 28/12 — NOUVELLE AFFAIRE : le fait ET la mesure décidée visant la personne (suspension…), quand les deux tiennent ; sinon les options suivantes, inchangées.
  const ctxM = scenario.famille === 'nouvelle_affaire' ? fbContexte.find((s) => s.fonction === 'mesure_personne') : null;
  if (ctxM && Q && srcQ) ajoutOption([seg(L('fait_x'), { ...lieuChamps, ...qualifChamp, media: champ(srcQ.media, 'source.media') }, 'fait', preuve(Q, srcQ, `${validationDe(Q.origine)} — extrait exact`)), ctxM], srcQ, true, true);
  if (ctxM && principal[0]?.texte) ajoutOption([segFait(principal[0]), ctxM], srcLien, false, true);
  if (principal.length > 1 && !principal[0].parole) ajoutOption(principal.map((p) => segFait(p)), srcLien);
  ajoutOption([segFait(principal[0])], srcLien);
  // Arbitrage A3 : phrase courte APPROUVÉE du dossier (`accroche_courte`, ≤ 140 car., attribuée « Selon <média>, … »). Couverte par l'empreinte de la fiche :
  // l'ajouter ou la modifier exige une nouvelle approbation. N'existe encore dans aucun dossier ; pour une évolution, seulement si l'état publié EST l'événement.
  const ac = typeof d?.accroche_courte === 'string' ? d.accroche_courte.trim() : null;
  if (ac && ac.length <= 140 && /^Selon /.test(ac) && !gardes(ac, e).bloquants.length && !scenario.famille.startsWith('declaration')
    && (scenario.famille === 'nouvelle_affaire' || (evt && e.etat?.statut === evt.statut && e.etat?.date === evt.date))) {
    const src = sourceALier(sourcesNommees(ac, M.sources));
    if (src) ajoutOption([segFait({ texte: ac, origine: 'dossier.accroche_courte' })], src);
  }
  // Évolution : PREMIÈRE PHRASE ENTIÈRE du libellé de l'événement validé, attribuée à sa source (plus précise que la phrase d'état du site ; ajout v3, S03).
  if (scenario.famille === 'evolution' && evt?.libelle) { const p1 = phrasesDe(evt.libelle)[0]; if (p1 && p1 !== principal[0]?.texte && /\.$/.test(p1) && p1.length >= 40 && !gardes(p1, e).bloquants.length) { const pv = preuve(null, srcLien, `événement validé (Neon, ${evt.event_id}) — première phrase entière du libellé`); ajoutOption([attribueAUnMedia(p1) ? phrase(p1, `evenement:${evt.event_id}#phrase1`, 'fait', pv) : seg('libelle_evenement', { libelle: champ(sansPointFinal(p1), `evenement:${evt.event_id}#phrase1`), media: champ(evt.source?.media, `evenement:${evt.event_id}.source.media`) }, 'fait', pv)], srcLien); } }
  // V4 — fait qualifié : « <lieu> : <étape> pour <objet> (selon <média>). » ; l'objet est l'extrait exact déjà utilisé par l'accroche Facebook, le média celui
  // de la phrase d'où il est extrait. Remplace le repli V3 sur la seule phrase d'état du site (« Selon X, une enquête a été ouverte. ») : une formule qui ne
  // dit que l'étape, et qui créditait pour S01 un article (Ouest-France) jamais relu par SNY (arbitrage n°1 : pas de formule abstraite à la place du fait).
  if (Q && srcQ) ajoutOption([seg(L('fait_x'), { ...lieuChamps, ...qualifChamp, media: champ(srcQ.media, 'source.media') }, 'fait', preuve(Q, srcQ, `${validationDe(Q.origine)} — extrait exact`))], srcQ, true);
  // PRISE DE PAROLE — FORMAT STANDARD X (19/11/2026, Adrien) : « <lieu> : <acteur> évoque <ce qu'il évoque>. <réserve> » puis « Source : <média> », l'adresse, « A suivre sur SNY ». La citation est portée par le visuel.
  // « Ce qu'il évoque » est une phrase APPROUVÉE par l'éditeur pour CETTE citation exacte (data/evocations-paroles.json) : la machine ne paraphrase jamais. Sans elle, X garde la citation entière (option suivante).
  const evoc = scenario.famille === 'declaration_victime' && principal[0]?.parole ? (M.evocations || []).find((x) => espaces(x.citation) === espaces(principal[0].citation)) : null;
  if (evoc && typeof evoc.evocation === 'string' && evoc.approuve_par && !gardes(evoc.evocation, e).bloquants.length && srcLien) {
    ajoutOption([seg(L('parole_x'), { commune: champ(e.commune, 'entree.commune'), ...(etabP ? { lieu: champ(lieuCourt(e), 'entree.etablissement (sans « de <commune> »)') } : {}), acteur: champ(acteurEnPhrase(principal[0].acteur), `${principal[0].origine}.acteur`), evocation: champ(evoc.evocation, 'data/evocations-paroles.json') }, 'fait',
      preuve(null, srcLien, `évocation approuvée par ${evoc.approuve_par} le ${evoc.le} (data/evocations-paroles.json) pour la citation exacte du dossier approuvé`))], srcLien, true);
  }
  // X COURT — arbitrage d'Adrien (10/12/2026) : un post X peut se concentrer sur UN SEUL FAIT MAJEUR, contextualisé (lieu), avec la réserve indispensable, l'attribution
  // et le lien ; il n'a pas à restituer la fiche. Options ajoutées APRÈS les précédentes (essayées seulement si elles ne tiennent pas), toutes contrôlées par verifierPost :
  //   1. le fait principal réduit à sa PROPOSITION PRINCIPALE — début exact de la phrase approuvée, coupé seulement devant une relative explicative (« , dans le cadre de
  //      laquelle / duquel… », qui décrit le déroulement d'une procédure) : jamais au milieu d'une proposition. Jamais devant « dont » / « où » (audit du 10/12 :
  //      « 36 mois de prison, dont la moitié avec incarcération immédiate » — la coupe faisait lire 36 mois fermes). La partie retirée ne doit porter aucune nuance
  //      judiciaire, modalité, négation, opposition, attribution ni chiffre (sinon pas de coupe) ;
  //   2. l'étape du dossier qui ÉTABLIT le stade judiciaire actuel (même rang que le statut ; pour une enquête, aussi le signalement ou la plainte), entière ou réduite de
  //      même — jamais une étape dépassée par le statut, jamais au conditionnel, jamais une anaphore, sources lues, adresse qui n'annonce pas une autre étape.
  // Aucune affaire n'a de traitement propre ; rien ne tient ⇒ refus explicite inchangé.
  const RE_COUPE_X = /, dans le cadre (?:de laquelle|duquel|desquel(?:le)?s) /;
  const RE_NUANCE_RETIREE = /\d|sursis|ferme|moitié|partie|appel|définiti|présum|innocen|culpabilit|relax|acquitt|non-lieu|classement|condamn|aurai|serai|pourrai|devrai|\bne\b|\bn['’]|\bpas\b|\bplus\b|\bmais\b|cependant|toutefois|sauf|réserve|selon|d['’]après|«/i;
  const reduire = (t) => { const m = RE_COUPE_X.exec(t); const deb = m ? t.slice(0, m.index).trim() : null;
    return deb && deb.length >= 40 && !RE_NUANCE_RETIREE.test(t.slice(m.index)) && (deb.match(/«/g) || []).length === (deb.match(/»/g) || []).length ? `${deb}.` : null; };
  const segCourt = (texte, origine) => {
    const entier = segFait({ texte, origine });
    const court = reduire(texte);
    const res = [entier];
    if (court && ['phrase', 'phrase_selon'].includes(entier.gabarit)) res.push(entier.gabarit === 'phrase_selon'
      ? seg('phrase_selon', { phrase: champ(sansPointFinal(court), `extrait:${origine}`), media: entier.champs.media }, 'fait', entier.preuve)
      : seg('phrase', { phrase: champ(court, `extrait:${origine}`) }, 'fait', entier.preuve));
    return res.filter((s) => s.gabarit === 'phrase_selon' || RE_ATTRIBUEE.test(s.texte));
  };
  // Option marquée « court » : second palier, essayé seulement si AUCUNE option précédente ne tient sous aucune forme de pied (voir la boucle des passes).
  const ajoutCourt = (s) => { const src = s.preuve?.source ? M.sources.get(s.preuve.source.url) ?? s.preuve.source : null; if (src && !options.some((o) => o.segs.length === 1 && o.segs[0].texte === s.texte)) { const n = options.length; ajoutOption([s], src); if (options.length > n) options[n].court = true; } };
  if (principal[0] && !principal[0].parole && principal[0].texte && !principal[0].origine.startsWith('evenement')) for (const s of segCourt(principal[0].texte, principal[0].origine).slice(1)) ajoutCourt(s);
  if (d && !scenario.famille.startsWith('declaration')) {
    const RANG_E = { plainte: 0, signalement: 0, enquete: 1, garde_a_vue: 1, mise_en_examen: 2, renvoi: 3, audience: 3, decision: 4, appel: 5 };
    const RANG_S = { 'plainte': 0, 'enquête': 1, 'mise en examen': 2, 'procès': 3, 'condamnation non définitive': 4, 'condamnation définitive': 4 };
    const rangS = RANG_S[statutQ];
    // Audit du 10/12 : seul fait du post, l'étape doit NOMMER le stade actuel et n'annoncer aucune autre issue (« les enquêteurs vont désormais rechercher… » ne dit
    // pas qu'une enquête est ouverte ; « trois plaintes … classées sans suite » ferait lire une affaire close sous un statut d'enquête).
    const RE_STADE = { 0: /\bplaintes?\b/i, 1: /\benquête\b|\bplaintes?\b|signalement|garde à vue/i, 2: /mis\w* en examen/i, 3: /\bprocès\b|\baudience\b|\bjugé|comparaî|renvoy/i, 4: /condamn/i };
    const etablit = (x) => ((rangS != null && RANG_E[x.type] === rangS) || (rangS === 1 && ['signalement', 'plainte'].includes(x.type)))
      // (\w ne couvre pas les lettres accentuées : « classées » échappait à class\w* — classes de lettres explicites)
      && RE_STADE[rangS]?.test(x.texte) && !/class[\p{L}]*\s+sans\s+suite|non-lieu|relax|acquitt/iu.test(x.texte)
      // jamais une hypothèse comme fait unique (« des placements en garde à vue ne sont pas à exclure »)
      && !/pas à exclure|\bpourr[\p{L}]*|envisag|éventuel|possibl/iu.test(x.texte);
    const memeEvenement = (x) => scenario.famille !== 'evolution' || (evt && x.source?.url === evt.source?.url && x.date && x.date === evt.date);
    const etapes = (d.deroule || []).map((x, i) => ({ x, i })).filter(({ x }) => x.texte && etablit(x) && memeEvenement(x) && x.texte !== principal[0]?.texte
      && !RE_CONDITIONNEL.test(x.texte) && !RE_ANAPHORE.test(x.texte) && !RE_SEXE_ENFANT.test(x.texte) && !gardes(x.texte, e).bloquants.length
      && sourcesDePhrase(x.texte, M).every((s) => ACCES_CONSTATE.includes(s.acces) && !urlAnnonceAutreEtape(s.url, e.statut_judiciaire)));
    for (const { x, i } of etapes.sort((a, b) => a.x.texte.length - b.x.texte.length)) for (const s of segCourt(x.texte, `dossier.deroule[${i}]`)) ajoutCourt(s);
  }
  let x = null; const essais = []; let tentative = null;
  // X (visuel partagé) — ORDRE DE PRÉFÉRENCE : phrase courte approuvée (A3), puis le fait QUALIFIÉ « <lieu> : <étape datée> pour <objet> (selon <média>). » (lieu + information essentielle ou
  // évolution datée, en une phrase : le détail est porté par le visuel), puis les phrases approuvées entières. Le tri est stable : l'ordre relatif des autres options est inchangé.
  const premier = (o) => (o.segs[0]?.champs?.phrase?.origine === 'dossier.accroche_courte' ? 0 : o.lieuInclus ? 1 : 2);
  options.sort((a, b) => premier(a) - premier(b));
  // Trois passes. 1) « Source : <média> » + adresse de l'article + « A suivre sur SNY » (format validé) ; 2) si aucune option fidèle ne tient, pied compact : l'adresse seule (le média reste nommé dans la phrase « selon … ») ; 3) en dernier recours, sans la ligne « A suivre sur SNY » (le visuel joint porte sousnosyeux.org).
  // Jamais de raccourci de la qualification (D1) ni de réserve retirée. MEILLEURE TENTATIVE : si rien ne tient, la plus courte version fidèle est conservée avec son compte (arbitrage humain).
  // Mandat 04/12 : pour une MÊME option, l'accroche complète si elle tient, sinon la forme courte « A suivre sur SNY ». L'accroche ne déplace JAMAIS un fait plus précis ni la ligne « Source ».
  const suiviLong = e?.statut_judiciaire === 'condamnation définitive' ? 'suivi_x_clos' : 'suivi_x';
  // Deux paliers (correctif du 18/12, régression du 10/12 — 3b088d8b) : l'arbitrage « X court » ajoute ses options « APRÈS les précédentes (essayées seulement si
  // elles ne tiennent pas) ». Dans une boucle unique par forme de pied, une option courte qui tenait avec le pied complet passait devant le fait QUALIFIÉ qui ne
  // tenait qu'avec le pied compact (S01 : qualification complète perdue, D1/V4). Les trois formes sont donc épuisées sur les options d'origine avant le second palier.
  for (const palier of [options.filter((o) => !o.court), options.filter((o) => o.court)]) {
  for (const forme of ['complet', 'compact', 'court']) {
    const compact = forme !== 'complet', sansSuivi = forme === 'court';
    parOption: for (const o of palier) for (const suivi of (sansSuivi ? [null] : [suiviLong, 'suivi_x_court'])) {
      // Procédures sœurs : X doit aussi désigner la personne visée par sa fonction, sinon l'option est écartée (défaut v2 S06).
      if (soeurs.length && !RE_DESIGNATION_ROLE.test(o.segs.map((s) => s.texte).join(' '))) { if (!compact && suivi === suiviLong) essais.push('option écartée : procédure non distinguée'); continue; }
      const porteReserve = o.segs.some((s) => RE_RESERVE.test(s.texte));
      const resX = porteReserve ? [] : [segRes(reserveIndisp)];
      const tete = [...(entete ? [[entete]] : []), ...(o.lieuInclus ? [] : [[xLieu]])];
      const paras = [...tete, [...o.segs, ...resX], [seg(compact ? 'source_x_compact' : 'source_x', { media: champ(o.src.media, 'source.media'), url: champ(o.src.url, 'source.url') }, 'attribution')], ...(sansSuivi ? [] : [[seg(suivi, { lien: champ(lien('x'), 'lien') }, 'renvoi')]])];
      const t = rendreX(paras), n = poidsX(t); essais.push(`${n} car.${sansSuivi ? ' (pied compact, sans renvoi SNY)' : compact ? ' (pied compact)' : ''}${suivi === 'suivi_x_court' ? ' (renvoi court)' : ''}`);
      if (n <= LIMITE_X) { x = { paragraphes: paras, texte: t, repli: o !== (options.find((y) => !y.bonus) ?? options[0]) && !o.bonus, compact, source: o.src, attention: [...new Set([...alerteAcces(o.src), ...revueTexte(t)])] }; break parOption; }
      if (!tentative || n < tentative.longueur) tentative = { texte: t, longueur: n, compact, source: o.src };
    }
    if (x) break;
  }
    if (x) break;
  }
  const xRes = x ? { etat: 'OK', ...x } : { etat: 'BLOQUE', motifs: [`aucune version fidèle ne tient en ${LIMITE_X} caractères avec la réserve indispensable et le lien de l’article (essais : ${essais.join(' ; ') || 'aucune option sourcée'})`], tentative };
  // ANALYSE ÉDITORIALE (28/12) : ce qui est retenu, ce qui ne l'est pas et pourquoi — pour l'éditeur (Telegram) et la recette ; jamais publié.
  const analyse = { libelle, qualif: Q?.qualif ?? null, contexte: fbCtx.map((s) => ({ texte: s.texte, fonction: s.fonction ?? fonctionEditoriale(s.texte) })),
    ecartes: [...ecartes, ...fbContexte.filter((s) => !fbCtx.includes(s) && REPONSES.has(s.fonction)).map((s) => ({ texte: s.texte, fonction: s.fonction, motif: 'retirée pour la longueur du post Facebook' }))] };
  return { etat: 'OK', motifs: [], attention: [...new Set(attention)], notes, soeurs, declaration, x: xRes, facebook: { etat: 'OK', ...facebook }, sourcePrincipale: srcLien, analyse };
}

// ---------------------------------------------------------------------
// CONTRÔLE INDÉPENDANT d'un post composé — reconstruit les valeurs autorisées depuis les données brutes (ne fait PAS confiance au composeur).
// ---------------------------------------------------------------------
export function valeursAutorisees(M, site) {
  const v = new Set();
  const add = (s) => { if (s != null && s !== '') v.add(String(s)); };
  const e = M.entree;
  if (e) { add(e.commune); add(e.departement); add(etablissementPublic(e)); add(titreEditorial(e)); }
  if (M.d) {
    for (const t of M.d.etat_actuel || []) add(t);
    if (typeof M.d.accroche_courte === 'string') add(M.d.accroche_courte.trim());
    for (const x of M.d.deroule || []) { add(x.texte); add(sansPointFinal(x.texte)); } // sans point final : gabarit phrase_selon (point reporté après l'attribution)
    for (const p of phrasesDe(M.d.faits)) add(p);
    for (const r of [...(M.d.reactions || []), ...(M.d.paroles || [])]) { add(r.acteur); add(r.qualite); add(dateLongue(r.date)); for (const c of r.citations || []) add(c.texte); if (/Une prise de parole n’établit pas son contenu\./.test(r.etabli || '')) add('Une prise de parole n’établit pas son contenu.'); }
  }
  for (const x of M.evenements || []) { add(x.libelle); for (const p of [x.libelle, ...phrasesDe(x.libelle)]) { add(p); add(sansPointFinal(p)); } add(x.source?.media); }
  for (const x of M.matiere || []) add(x.libelle);
  for (const l of M.site || []) add(l);
  add(M.reserveA4);
  for (const s of M.sources.values()) { add(s.media); add(s.url); add(dateLongue(s.publie_le)); }
  add('date non précisée');
  // Libellés fixes (avec date d'un événement validé de CETTE affaire) et liens SNY de CETTE affaire.
  for (const l of Object.values(LIBELLES.nouvelle_affaire)) add(l);
  // Chaque libellé situé par la date de CET événement, sinon par la date de son information ; jamais un « le » vide (A, 11/12 — l'ancienne liste admettait « … le »).
  for (const k of Object.keys(LIBELLES.evolution)) for (const x of M.evenements || []) add(libelleEvolution(k, x));
  for (const x of M.matiere || []) add(LIBELLES.declaration_association.replace('{acteur}', x.acteur));
  if (M.d) for (const r of [...(M.d.reactions || []), ...(M.d.paroles || [])]) add(libelleParole(r.acteur));
  // Format X des prises de parole : lieu sans « de <commune> », acteur en milieu de phrase, évocations approuvées par l'éditeur.
  if (e) add(lieuCourt(e));
  if (M.d) for (const r of [...(M.d.reactions || []), ...(M.d.paroles || [])]) add(acteurEnPhrase(r.acteur));
  for (const x of M.evocations || []) add(x.evocation);
  if (e) for (const canal of ['x', 'facebook']) for (const fiche of [true, false]) {
    add(lienDiffusion({ site, case_id: e.case_id, type: 'new_case', canal, fiche }));
    for (const x of M.evenements || []) add(lienDiffusion({ site, case_id: e.case_id, type: 'case_update', statut: x.statut, canal, fiche }));
  }
  return v;
}

/** @returns {{ok:boolean, controles:{nom:string, ok:boolean, detail?:string}[]}} */
export function verifierPost(post, canal, M, site, redirections = {}) {
  const c = [];
  const ok = (nom, cond, detail = '') => c.push({ nom, ok: !!cond, detail: cond ? '' : detail });
  const autorise = valeursAutorisees(M, site);
  const segs = post.paragraphes.flat();
  ok('texte = assemblage exact des segments (rien d’ajouté)', (canal === 'x' ? rendreX(post.paragraphes) : rendre(post.paragraphes)) === post.texte);
  const gab = segs.filter((s) => !GABARITS[s.gabarit] || GABARITS[s.gabarit].replace(/\{(\w+)\}/g, (_, k) => String(s.champs[k]?.valeur ?? '')) !== s.texte);
  ok('gabarits de la liste blanche uniquement', !gab.length, gab.map((s) => s.gabarit).join(', '));
  // Un EXTRAIT (objet de la procédure, V4) n'est pas une valeur entière : il doit être une sous-chaîne exacte d'une phrase approuvée de cette affaire.
  const approuvees = [...autorise].filter((t) => t.length >= 40);
  // V4.1 (D3) : une phrase peut être le DÉBUT EXACT d'une phrase approuvée (contestation sans registre émotionnel), jamais un morceau pris au milieu.
  const admis = (k, v) => autorise.has(String(v.valeur)) || (String(v.origine || '').startsWith('extrait:') && (k === 'qualif'
    ? approuvees.some((t) => t.includes(String(v.valeur)))
    : k === 'phrase' && sansPointFinal(String(v.valeur)).length >= 40 && approuvees.some((t) => phrasesDe(t).some((p) => [' ', ', '].some((sep) => p.startsWith(sansPointFinal(String(v.valeur)) + sep))))));
  const estSuite = (k, v) => k === 'phrase' && String(v.origine || '').startsWith('suite:');
  const admisSuite = (v) => approuvees.some((t) => decomposerAttribution(t)?.suite === String(v.valeur));
  const admisVal = (k, v) => admis(k, v) || (estSuite(k, v) && admisSuite(v));
  const hors = segs.flatMap((s) => Object.entries(s.champs).filter(([k, v]) => !admisVal(k, v)).map(([k, v]) => `${s.gabarit}.${k} = « ${String(v.valeur).slice(0, 60)} »`));
  ok('100 % des valeurs proviennent de la matière approuvée de CETTE affaire (extraits : sous-chaîne exacte d’une phrase approuvée)', !hors.length, hors.join(' | '));
  // Attribution factorisée : une phrase sans « Selon X » n'est admise que si elle est la fin exacte d'une phrase approuvée qui commence par « Selon X, » ET si une phrase
  // plus haut DANS LE MÊME PARAGRAPHE porte cette même attribution (sinon un fait se retrouverait sans source nommée).
  const orphelines = post.paragraphes.flatMap((para) => para.flatMap((s, i) => {
    if (!estSuite('phrase', s.champs.phrase ?? {})) return [];
    const t = approuvees.find((x) => decomposerAttribution(x)?.suite === s.texte);
    const pref = t ? decomposerAttribution(t).prefixe : null;
    // Même attribution au sens du composeur (factoriserAttribution compare les préfixes normalisés : « Selon ICI » = « Selon ici »).
    return pref && para.slice(0, i).some((q) => { const d = decomposerAttribution(q.texte); return d && plat(d.prefixe) === plat(pref); }) ? [] : [`« ${s.texte.slice(0, 50)}… »`];
  }));
  ok('attribution factorisée : chaque phrase sans « Selon X » suit, dans le même paragraphe, une phrase qui l’attribue à X', !orphelines.length, orphelines.join(' | '));
  const g = gardes(post.texte.replace(/https?:\/\/\S+/g, ''), M.entree);
  ok('gardes de sécurité des personnes (texte final)', !g.bloquants.length, g.bloquants.join(', '));
  const urls = post.texte.match(/https?:\/\/\S+/g) || [];
  ok(ARBITRAGES.lienAvecDecompte ? 'URL autorisées (arbitrage A2 : décompte toléré dans l’adresse, jamais dans le texte ; aucun média payant)' : 'URL sûres (aucun décompte d’enfants dans l’adresse, aucun média payant)', urls.every((u) => urlSure(u)) && !segs.some((s) => s.gabarit.startsWith('source') && MEDIAS_PAYANTS.includes(s.champs.media?.valeur)), urls.filter((u) => !urlSure(u)).join(' '));
  // X : la ligne « A suivre sur SNY » saute en dernier recours (format complet > 280) ; le visuel joint porte alors la signature sousnosyeux.org. Facebook et Instagram gardent leur renvoi.
  ok('lien SNY présent', canal === 'x' || segs.some((s) => s.role === 'renvoi'));
  const versRetire = urls.filter((u) => Object.keys(redirections).some((ancien) => u.toLowerCase().includes(`/${ancien}/`) || u.toLowerCase().includes(`affaire-${ancien}`) || u.toLowerCase().includes(`=${ancien}`)));
  ok('aucun lien vers un identifiant retiré (doublon réconcilié)', !versRetire.length, versRetire.join(' '));
  ok('lien source présent', segs.some((s) => s.role === 'attribution'));
  // Le média du lien « Source » doit être NOMMÉ par le texte qui affirme (hors ligne « Source : » elle-même). Défaut v1 non détecté : « Selon Ouest-France » + lien Le Figaro.
  const corps = segs.filter((s) => s.role !== 'attribution' && s.role !== 'renvoi').map((s) => s.texte).join(' ');
  const lies = segs.filter((s) => s.role === 'attribution').map((s) => M.sources.get(s.champs.url?.valeur)).filter(Boolean);
  // E (11/12) : aucune date relative non résolue (« ce mercredi », « hier ») — la phrase approuvée n'est jamais réécrite ; sans reformulation approuvée, le canal est refusé (motif de composition).
  // (Un mot entre « » est une citation attribuée de la source, pas une datation de SNY : hors contrôle.)
  const relative = RE_DATE_RELATIVE.exec(corps.replace(/«[^»]*»/g, '«»'));
  ok('aucune date relative non résolue (« ce mercredi », « hier »…) — « ce <jour> » est résolu par la date ÉTABLIE du libellé si le jour de la semaine concorde', !relative || jourResolu(relative[0], segs), relative ? `« ${relative[0].trim()} »` : '');
  // Prise de parole X (format standard) : la ligne « Source : <média> » EST l'attribution (le début du message n'est pas chargé) ; le lien reste celui de la source de la parole.
  const parLigneSource = segs.some((s) => s.gabarit === 'parole_x');
  ok('le lien « Source » est celui d’un média nommé dans le texte (prise de parole X : la ligne « Source : média » fait l’attribution)', lies.length > 0 && lies.every((s) => parLigneSource || sourcesNommees(corps, new Map([[s.url, s]])).length === 1), lies.map((s) => s.media).join(', '));
  // V4.1 (S03) : concordance média cité ↔ passage ↔ adresse. Une affirmation qui nomme un média est prouvée par l'article de CE média.
  const discord = segs.filter((s) => ['fait', 'contexte'].includes(s.role) && ['phrase', 'phrase_selon'].includes(s.gabarit) && s.preuve?.source?.url).filter((s) => {
    const n = sourcesNommees(s.texte, M.sources);
    return n.length && !n.some((x) => x.url === s.preuve.source.url);
  });
  ok('concordance : chaque affirmation qui nomme un média est prouvée par l’article de ce média', !discord.length, discord.map((s) => `« ${s.texte.slice(0, 50)}… » → ${s.preuve.source.media}`).join(' | '));
  // V4.1 (S01) : Facebook — chaque média liable (adresse n’annonçant pas une autre étape) nommé dans le texte a sa ligne « Source » (« Selon France 3 et Le Figaro » sans lien Le Figaro : défaut V4).
  if (canal === 'facebook' || canal === 'instagram') {
    const lignes = new Set(lies.map((s) => plat(s.media)));
    const manquants = [...new Set(sourcesNommees(corps, M.sources).filter((s) => sourceALier([s]) && !adresseTrompeuse(s.url, M)).map((s) => s.media))].filter((m) => !lignes.has(plat(m)));
    ok('chaque média nommé (et liable) a sa ligne « Source »', !manquants.length, manquants.join(', '));
  }
  ok('réserve judiciaire présente', segs.some((s) => s.role === 'reserve') || segs.some((s) => RE_RESERVE.test(s.texte)));
  if (canal === 'x') ok(`X ≤ ${LIMITE_X} caractères (comptage pondéré X : URL et noms de domaine = ${LONGUEUR_LIEN_X}, emoji = 2)`, poidsX(post.texte) <= LIMITE_X, String(poidsX(post.texte)));
  // 28/12 : jamais une valeur de substitution comme nom d'établissement (« autre non nommée », « Collège non nommé ») — même contrôle que le composeur, recalculé ici.
  const techniques = segs.flatMap((s) => Object.entries(s.champs).filter(([k, v]) => ['etablissement', 'lieu'].includes(k) && (RE_SANS_NOM.test(String(v.valeur)) || plat(v.valeur) === 'autre')).map(([, v]) => String(v.valeur)));
  ok('aucune valeur technique de présentation (établissement « non nommé », « autre »)', !techniques.length, techniques.join(' | '));
  // 30/12 (contre-expertise PR 281) : la même règle sur TOUT le texte publié (hors adresses), pas seulement les champs établissement / lieu — une phrase approuvée
  // qui porterait « autre non nommée » ou « (type non précisé) » n'est jamais publiée. Échec fermé par post (proposition et recontrôle au GO), jamais un veto web.
  const techniqueTexte = RE_SANS_NOM.exec(post.texte.replace(/https?:\/\/\S+/g, ''));
  ok('aucune valeur technique de présentation dans le texte (« non nommé(e) », « type non précisé »)', !techniqueTexte, techniqueTexte?.[0] ?? '');
  ok('aucune donnée interne (identifiant, champ technique)', !/FR-2026-\d{4}(?!\/|\?|-)|POC-\d+(?![\w/?-])|statut_judiciaire|undefined|null\b/i.test(post.texte.replace(/https?:\/\/\S+/g, '')));
  return { ok: c.every((x) => x.ok), controles: c };
}

// ---------------------------------------------------------------------
// GRILLE QUALITÉ — AIDE À LA REVUE (mécanique, explicable). N'autorise jamais rien ; un échec bloquant met la note à 0.
// ---------------------------------------------------------------------
// V4 : pondération de la mission (précision 30 · fidélité 25 · accroche 20 · lisibilité 15 · contexte judiciaire et SNY 10). Note de l'outil, pas l'avis d'Adrien.
export const GRILLE = Object.freeze({ precision: 30, fidelite: 25, accroche: 20, lisibilite: 15, judiciaire_sny: 10 });
export function noter(post, canal, verif, { famille } = {}) {
  if (!post || !verif?.ok) return { total: 0, detail: { bloquant: 'contrôle bloquant en échec' } };
  const segs = post.paragraphes.flat();
  const sansUrl = (t) => String(t).replace(/https?:\/\/\S+/g, '');
  const long = (roles) => segs.filter((s) => roles.includes(s.role)).reduce((n, s) => n + sansUrl(s.texte).length, 0);
  const faits = segs.filter((s) => s.role === 'fait');
  const ctx = segs.filter((s) => s.role === 'contexte' && !RE_RESERVE.test(s.texte));
  const qualifie = segs.some((s) => s.champs.qualif);
  const parole = segs.some((s) => s.gabarit === 'parole');
  const factuel = long(['fait', 'contexte', 'accroche']), judiciaire = long(['reserve']);
  const part = factuel / Math.max(1, factuel + judiciaire);
  // 1. Précision et richesse (30) : fait précis (objet de la procédure, ou phrase approuvée développée) 15 ; contexte (FB) / fait qualifié (X) 10 ; part factuelle ≥ 70 % 5.
  const faitPrecis = qualifie || parole || faits.some((s) => sansUrl(s.texte).length >= 80);
  const precision = (faitPrecis ? 15 : 5) + (canal === 'facebook' ? (ctx.length ? 10 : 0) : (faitPrecis ? 10 : 0)) + (part >= 0.7 ? 5 : part >= 0.5 ? 2 : 0);
  // 2. Fidélité et attribution (25) : contrôle indépendant passé (valeurs approuvées, lien = média nommé) 15 ; chaque fait et contexte porte son attribution 10.
  // Une phrase sans attribution propre est attribuée si elle suit, dans le même paragraphe, une phrase qui l'est (règle de composition du fait principal).
  const attribue = (s) => s.gabarit !== 'phrase' || RE_ATTRIBUEE.test(s.texte) || post.paragraphes.some((p) => p.indexOf(s) > 0 && p.slice(0, p.indexOf(s)).some((x) => RE_ATTRIBUEE.test(x.texte)));
  const fidelite = 15 + ([...faits, ...ctx].every(attribue) ? 10 : 4);
  // 3. Accroche (20) : territoire 5 ; information principale 15 (étape + objet, acteur d'une déclaration, ou fait développé en tête de X) — étape seule 7.
  const tete = canal === 'x' ? segs.find((s) => s.role === 'fait') : segs[0];
  const accroche = (segs[0]?.champs?.commune ? 5 : 0) + (tete?.champs?.qualif || (famille || '').startsWith('declaration') || (canal === 'x' && tete && sansUrl(tete.texte).length >= 80) ? 15 : 7);
  // 4. Lisibilité (15) : longueur adaptée au réseau 10 ; structure (≤ 3 blocs sur X, ≤ 8 sur Facebook) 5.
  const n = canal === 'x' ? poidsX(post.texte) : longueurX(post.texte), blocs = post.paragraphes.filter((p) => p.length).length;
  const lisibilite = (canal === 'x' ? (n <= LIMITE_X ? 10 : 0) + (blocs <= 4 ? 5 : 2) : (n >= 300 && n <= LIMITE_FB_LISIBLE ? 10 : 4) + (blocs <= 8 ? 5 : 2));
  // 5. Contexte judiciaire et valeur SNY (10) : mention judiciaire présente et non redondante 5 ; renvoi vers la fiche SNY 5.
  const themesRes = segs.filter((s) => s.role === 'reserve').map((s) => (/culpabilit|présum|présomption/i.test(s.texte) ? 'p' : /définiti/i.test(s.texte) ? 'd' : s.texte));
  const reserveOk = (themesRes.length || segs.some((s) => RE_RESERVE.test(s.texte))) && new Set(themesRes).size === themesRes.length;
  const judiciaire_sny = (reserveOk ? 5 : 0) + (segs.some((s) => s.role === 'renvoi' && /\/affaires\//.test(s.texte)) ? 5 : 0);
  return { total: precision + fidelite + accroche + lisibilite + judiciaire_sny, detail: { precision, fidelite, accroche, lisibilite, judiciaire_sny, part_factuelle: Math.round(part * 100), famille } };
}

/** Preuves « affirmation → source → passage → validation » d'un post (une ligne par segment porteur d'affirmation). */
export function preuvesDe(post) {
  return post.paragraphes.flat().filter((s) => ['fait', 'reserve', 'contexte', 'accroche'].includes(s.role)).map((s) => ({
    role: s.role, affirmation: s.texte,
    source: s.preuve?.source ?? null,
    passage: Object.values(s.champs).map((v) => `${v.origine} : « ${String(v.valeur).slice(0, 240)}${String(v.valeur).length > 240 ? '…' : ''} »`).join(' ; '),
    validation: s.role === 'accroche' ? `champs publics de la fiche carte (data/cases.json) + libellé fixe${s.preuve?.validation ? ` + objet : ${s.preuve.validation}` : ''}` : s.preuve?.validation ?? '—',
  }));
}

export { rang };
