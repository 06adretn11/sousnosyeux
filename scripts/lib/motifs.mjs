// =====================================================================
// scripts/lib/motifs.mjs — TABLE UNIQUE « motif → règle → classe → correction » (référentiel éditorial, docs/referentiel/REFERENTIEL_EDITORIAL.md §5).
//
// Rôle : rendre un échec compréhensible là où il est DÉJÀ annoncé (messages existants), sans nouvelle notification ni nouvelle règle.
// Une entrée NE DÉCIDE RIEN : elle traduit un code émis ailleurs (fiche-composer, fiche-miseajour, maintenance-cycle, promouvoir-fiche, vérification du site).
// La règle parente est celle du cadre E1–E5 / F1–F6 / T1–T4 (mandat du 01/12/2026) ; aucune nomenclature concurrente.
// Le test scripts/qa/test-referentiel.mjs vérifie que tout code `bloque('…')` du générateur de fiches a une entrée ici.
// Aucun texte d'article, aucun nom : seulement des libellés fermés (sûr pour Telegram et les journaux publics de la CI).
// =====================================================================

/** Les six classes d'échec (mission « explicabilité », 05/12/2026). */
export const CLASSES = Object.freeze({
  EDITORIALE: 'erreur factuelle ou éditoriale',
  PREUVE: 'source ou preuve insuffisante',
  TECHNIQUE: 'erreur technique',
  REGLE: 'règle trop restrictive ou ambiguë',
  DECISION: 'décision humaine manquante',
  EXTERNE: 'échec de publication externe',
});

const m = (regle, classe, cause, correction, divergence = null) => Object.freeze({ regle, classe, cause, correction, divergence });

/**
 * Codes → explication. `divergence` renvoie à docs/referentiel/CARTOGRAPHIE_ET_DIVERGENCES.md quand le contrôle applique une doctrine
 * que le cadre du 01/12 a modifiée : l'écart est DIT, jamais résolu ici (aucun garde-fou assoupli en silence).
 */
export const MOTIFS = Object.freeze({
  // ---- générateur de fiches (lib/fiche-composer.mjs) --------------------------------------------------------------
  HOLD: m('F5', 'DECISION', 'affaire gelée pour CETTE surface par une décision (data/publication-holds.json, périmètre du HOLD)', 'lever ou limiter le HOLD par décision d’Adrien ; rien à corriger dans la fiche', 'D3'),
  AUCUNE_SOURCE_LISIBLE_ET_PERTINENTE: m('E2', 'PREUVE', 'aucune source lue en accès libre et pertinente pour l’affaire', 'trouver une source accessible (ou un passage complet) et la rattacher', 'D2'),
  STATUT_CONTRADICTOIRE: m('E3', 'DECISION', 'deux sources lues décrivent des issues incompatibles', 'arbitrage d’Adrien sur les passages comparés'),
  ETAT_NON_ETAYE: m('E3', 'PREUVE', 'l’état affiché sur la carte n’est établi par aucune source lue', 'rattacher la source qui établit l’état, ou corriger l’état de la carte'),
  ETAT_CARTE_PERIME_OU_CONTREDIT: m('E3', 'DECISION', 'les sources lues contredisent la carte au même rang (issue ou finalité), ou établissent un état plus avancé sans citation', 'trancher l’état de la carte (Maintenance) ; la fiche suit au passage suivant', 'D4'),
  ETAT_CARTE_EN_RETARD: m('E3', 'DECISION', 'point d’attention : la fiche affiche l’état établi par une preuve citée, la carte est en retard', 'valider la transition d’état proposée à la Maintenance (la fiche ne modifie jamais la carte)', 'D4'),
  NOM_MIS_EN_CAUSE_DANS_LA_FICHE: m('E5', 'EDITORIALE', 'un nom de mis en cause subsiste dans la fiche produite', 'corriger l’anonymisation (générateur) ; aucune exception possible'),
  AGE_ENFANT_DANS_LA_FICHE: m('E5', 'EDITORIALE', 'un âge d’enfant figure dans la fiche produite', 'retirer l’âge ou trancher l’arbitrage E5', 'D5'),
  AGE_MIS_EN_CAUSE_DANS_LA_FICHE: m('E5', 'EDITORIALE', 'un âge du mis en cause figure dans la fiche produite', 'retirer l’âge ou trancher l’arbitrage E5', 'D5'),
  NOMBRE_ENFANTS_DANS_LA_FICHE: m('E5', 'EDITORIALE', 'un nombre exact d’enfants figure dans la fiche produite', 'catégorie générale (« plusieurs enfants ») ou arbitrage E5', 'D5'),
  // qualifications sans code (proposer-premieres-fiches / proposer-mises-a-jour-fiches)
  ABSENTE: m('T4', 'TECHNIQUE', 'le générateur n’a produit aucune candidate lisible', 'incident technique : reprise au prochain passage, pas un refus éditorial'),
  ERREUR_DE_GENERATION: m('T4', 'TECHNIQUE', 'le générateur a échoué (modèle, réseau ou configuration)', 'incident technique : reprise au prochain passage, pas un refus éditorial'),
  DELAI_GENERATION: m('T4', 'TECHNIQUE', 'génération plus longue que le délai autorisé', 'nouvel essai automatique au prochain passage'),
  PAS_D_ENRICHISSEMENT: m('E4', 'PREUVE', 'la candidate n’apporte pas assez d’étapes ou de paroles', 'chercher une source qui apporte une information nouvelle'),
  SANS_APPORT: m('E4', 'PREUVE', 'la relecture n’apporte rien d’éditorial (version approuvée inchangée)', 'aucune : rien à proposer'),
  // ---- sélection des mises à jour (lib/fiche-miseajour.mjs) --------------------------------------------------------
  SOURCE_PAYANTE: m('E2', 'REGLE', 'article d’un média payant écarté (seulement si paywall_veto est réactivé dans data/parametres-editoriaux.json)', 'aucune par défaut depuis le 05/12 : lecture partielle admise (E2)', 'D2'),
  ECART_ETAT_SANS_SOURCE_LISIBLE: m('E2', 'PREUVE', 'écart carte/fiche sans source lisible (payantes filtrées)', 'rattacher une source accessible', 'D2'),
  AUCUN_EVENEMENT_JUDICIAIRE: m('E4', 'REGLE', 'source nouvelle sans acte de procédure : pas de mise à jour par ce circuit', 'passer par l’enrichissement rédigé (data/fiches-enrichissements) ou la reprise ciblée (regenerer)'),
  RATTACHEMENT_INSUFFISANT: m('E1', 'PREUVE', 'la source ne se rattache pas assez sûrement à l’affaire', 'source qui nomme établissement et commune, ou arbitrage de rattachement'),
  REFUSEE_PAR_L_EDITEUR: m('F3', 'DECISION', 'matière déjà refusée par Adrien', 'aucune : un refus n’est pas rejoué'),
  // ---- maintenance (maintenance-cycle.mjs, lib/preuve-claim.mjs, lib/etat-affaire.mjs) ------------------------------
  SOURCE_ACCESS_BLOCKED: m('T4', 'TECHNIQUE', 'page non lue (accès refusé, URL non résolue)', 'reprise au passage suivant ; chercher une autre source si persistant'),
  MODELE_TIMEOUT: m('T4', 'TECHNIQUE', 'le modèle n’a pas répondu à temps', 'reprise au passage suivant ; pas un verdict sur l’article'),
  NE_NOMME_PAS_ETABLISSEMENT_ET_COMMUNE: m('E1', 'REGLE', 'la page ne nomme pas l’établissement et la commune', 'source plus précise, ou arbitrage E1 (établissement non obligatoire depuis le 01/12)', 'D1'),
  AUCUNE_SOURCE_LISIBLE_NOMMANT_ETABLISSEMENT_ET_COMMUNE: m('E1', 'REGLE', 'aucune source lue ne nomme établissement et commune', 'source plus précise, ou arbitrage E1', 'D1'),
  SOURCES_LUES_NON_SUFFISANTES: m('E2', 'PREUVE', 'les sources lues n’établissent pas l’acte', 'source complémentaire ; rien n’est déduit'),
  RATTACHEMENT_DOUTEUX_JAMAIS_ARBITRE: m('E1', 'DECISION', 'rattachement douteux jamais arbitré', 'arbitrage d’Adrien (REVIEW)'),
  RATTACHEMENT_SANS_ETABLISSEMENT_A_ARBITRER: m('E1', 'DECISION', 'article concordant (commune, rôle, département, acte) sur une affaire dont l’établissement n’est pas nommé : jamais une preuve automatique', 'arbitrer le rattachement (REVIEW) ; la décision est mémorisée pour cet article', 'D1'),
  HORS_PERIMETRE_PUBLICATION: m('E1', 'DECISION', 'accueil à domicile : décision PER-04, conservée en base sans publication', 'aucune ; élargir le périmètre est une décision éditoriale d’Adrien'),
  AFFAIRE_SOEUR_JAMAIS_ARBITREE: m('E1', 'DECISION', 'affaire sœur au même lieu jamais arbitrée', 'arbitrage d’Adrien (REVIEW)'),
  // ---- promotion (lib/promouvoir-fiche.mjs) -------------------------------------------------------------------------
  QA_CHRONOLOGIE: m('T3', 'TECHNIQUE', 'la chronologie de la version approuvée est incohérente au contrôle final', 'corriger la version (dates) puis nouveau GO sur la version corrigée'),
  BASE_PERIMEE: m('T1', 'TECHNIQUE', 'la fiche a changé depuis la version approuvée (écriture concurrente)', 'candidate réconciliée et nouveau GO ; rien n’est écrasé'),
  // ---- vérification du site servi (verifier-site.mjs) ----------------------------------------------------------------
  SITE_INJOIGNABLE: m('T4', 'EXTERNE', 'site ou page injoignable (HTTP / Cloudflare)', 'réessai automatique ; vérifier Cloudflare si persistant'),
  SITE_CONTENU_DIFFERENT: m('T4', 'TECHNIQUE', 'la page servie ne correspond pas à la version publiée', 'contrôler la projection et le build ; aucun « Publié » annoncé tant que l’écart subsiste'),
});

/** Code brut (« ERREUR DE GÉNÉRATION », « ABSENTE ») → clé de la table. */
export const cleMotif = (code) => String(code ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');

/** → { code, regle, classe, libelleClasse, cause, correction, divergence } ; un code inconnu reste dit tel quel, classé « à qualifier ». */
export function expliquer(code) {
  const e = MOTIFS[cleMotif(code)];
  if (!e) return { code, regle: '?', classe: null, libelleClasse: 'à qualifier (code absent du référentiel)', cause: String(code), correction: 'ajouter ce code à scripts/lib/motifs.mjs', divergence: null };
  return { code, ...e, libelleClasse: CLASSES[e.classe] };
}

/** Une ligne lisible par motif, pour un message EXISTANT (Telegram ou journal). Codes dédoublonnés, 3 au plus. */
export function lignesMotifs(codes, { max = 3 } = {}) {
  const vus = [...new Set((codes || []).filter(Boolean))];
  const l = vus.slice(0, max).map((c) => { const x = expliquer(c); return `• ${x.regle} · ${x.libelleClasse} — ${x.cause}. Correction : ${x.correction}.`; });
  if (vus.length > max) l.push(`• +${vus.length - max} autre(s) motif(s) dans le journal`);
  return l;
}

/** Vrai si TOUS les motifs sont des incidents techniques (le message ne doit pas parler de refus). */
export const toutTechnique = (codes) => (codes || []).length > 0 && codes.every((c) => ['TECHNIQUE', 'EXTERNE'].includes(MOTIFS[cleMotif(c)]?.classe));

/** Écarts de verifier-site → code de motif (injoignable/HTTP = externe ; sinon contenu). */
export const motifEcartsSite = (ecarts) => ((ecarts || []).every((e) => /injoignable|HTTP \d{3}/.test(e)) ? 'SITE_INJOIGNABLE' : 'SITE_CONTENU_DIFFERENT');
