// =====================================================================
// scripts/lib/qualification-hubs.mjs — STATUT ÉDITORIAL d'un regroupement d'affaires (pages /territoires/<slug>/). Module PUR (aucun accès disque) :
// lu par la projection (destinations), le diagnostic territorial ET le front (web/src/lib/territoires.ts).
//
// Doctrine (référentiel éditorial, règle « dossier éditorial ») : un DOSSIER ÉDITORIAL repose sur un lien transversal EXPLICITEMENT documenté entre
// plusieurs affaires (judiciaire, organisationnel, institutionnel ou sociétal) ; la seule proximité géographique, temporelle, procédurale ou thématique
// ne suffit pas. Tout autre regroupement est une NAVIGATION TERRITORIALE : une liste neutre des affaires publiques d'un territoire, qui ne suggère ni
// responsabilité commune ni phénomène local.
//
// Le statut ne change ni le stockage ni le routage des fiches : data/hub-matiere/<slug>.json garde les dossiers d'affaires (lus par les fiches) quel que soit
// le statut de la page. Un regroupement n'est qualifié « dossier » que par cette liste, éditée à la main sur décision humaine : aucune composition
// automatique (preparer-hub, diagnostic) ne produit un dossier.
// =====================================================================

/** Périmètre géographique des regroupements rédigés à la main (les regroupements composés déclarent le leur : `_meta.perimetre.departement`). */
export const PERIMETRES_REDIGES = {
  // `zone` : étendue géographique, pour savoir si la PORTÉE d'une information (nommée par sa source) y est contenue.
  'paris-11e': { titre: 'Paris 11e', test: (c) => c.commune === 'Paris 11e', zone: { ville: 'paris', arrondissement: 11 } },
  'bordeaux-gironde': { titre: 'Bordeaux / Gironde', test: (c) => c.departement === 'Gironde', zone: { departement: 'Gironde' } },
  'hautes-alpes': { titre: 'Hautes-Alpes', test: (c) => c.departement === 'Hautes-Alpes', zone: { departement: 'Hautes-Alpes' } },
  'landes': { titre: 'Landes', test: (c) => c.departement === 'Landes', zone: { departement: 'Landes' } },
};

/**
 * Dossiers éditoriaux QUALIFIÉS (lien transversal documenté). Tout slug absent = navigation territoriale.
 * `lien` : nature(s) du lien documenté. `accueille` : ce que la projection peut y insérer d'elle-même — jamais un fait propre à UNE affaire
 * (il va sur la fiche de cette affaire ; il n'est pas « commun » aux affaires du dossier), seulement une information de portée territoriale contenue
 * dans la zone du dossier (une mesure de la Ville de Paris, une mobilisation à l'échelle de Paris…), dans un bloc existant.
 */
export const DOSSIERS_EDITORIAUX = {
  // `zone` du DOSSIER (son sujet : le périscolaire de toute la Ville), distincte de celle de l'accès territorial Paris 11e.
  // `chemin` (arbitrage du 15/12/2026, PR 218) : le dossier est servi sous le hub Paris, à /territoires/paris/periscolaire/, et NE remplace PLUS l'accès
  // Paris 11e (/territoires/paris-11e/ garde sa page et ses liens entrants). Le slug de matière reste `paris-11e` (data/hub-matiere/paris-11e.json, lu par les fiches).
  // `instruction_depuis` : mise en service de l'instruction (instruction-dossier.mjs) = bascule du dossier en « publié » (run sny-clics 50350133858, 18/12/2026).
  // Une information validée AVANT est du STOCK (rapport consolidé, jamais un rappel par fait) ; après, chaque apport nouveau est instruit dès sa validation.
  'paris-11e': { lien: ['institutionnel', 'organisationnel'], accueille: 'territoire', zone: { ville: 'paris' }, chemin: '/territoires/paris/periscolaire/', instruction_depuis: '2026-12-18T17:32:05Z' },
  // Pas de zone : rien ne s'y insère d'office ; les informations de ses deux affaires sont signalées « à examiner pour le dossier » (destinations.mjs).
  'paris-7e-15e': { lien: ['organisationnel', 'judiciaire', 'sociétal'], accueille: 'aucune' },
};

/** URL publique d'un dossier éditorial (après GO) : son `chemin` déclaré, sinon /territoires/<slug>/. Seule source de cette URL (pages, fiches, messages de Maintenance). */
export const cheminDossier = (slug) => DOSSIERS_EDITORIAUX[slug]?.chemin ?? `/territoires/${slug}/`;
/** Le dossier a-t-il sa propre route (hors de /territoires/<slug>/) ? Alors la route [hub] ne le sert jamais à la place du territoire du même slug. */
export const dossierARouteDediee = (slug) => !!DOSSIERS_EDITORIAUX[slug]?.chemin;

/**
 * Dossiers éditoriaux PUBLIÉS et les affaires qu'ils rattachent : { slug: { titre, ids } }. `lire(chemin)` rend le JSON ou null (injecté : module pur).
 * Un dossier n'est publié que si sa rédaction porte `dossier_editorial.statut === 'publie'` (GO éditorial consigné dans le fichier versionné).
 */
export function dossiersPublies(lire) {
  const out = {};
  for (const slug of Object.keys(DOSSIERS_EDITORIAUX)) {
    const de = lire(`data/hub-matiere/${slug}.json`)?.dossier_editorial;
    if (de?.statut === 'publie') out[slug] = { titre: de.titre, ids: (de.affaires ?? []).map((a) => a.case_id) };
  }
  return out;
}

/**
 * MAINTENANCE d'un dossier PUBLIÉ : il ne reçoit plus RIEN automatiquement (pas de liste brute qui s'allonge). Une information validée pour une fiche ne vaut pas
 * validation pour un dossier. Critère : la pertinence possible pour le LIEN transversal (destinations.mjs → dossiersAExaminer) — toute information sur une affaire
 * rattachée (acte de procédure, mesure d'une école, mobilisation, parole d'un avocat ou d'une institution), sauf le témoignage individuel, et toute information de
 * portée territoriale contenue dans la zone du dossier. Elle produit une PROPOSITION de mise à jour, dite au message de décision puis rappelée une fois après
 * validation (project-evenements) ; la mise à jour est rédigée dans la section appropriée (branche), relue en brouillon, et la fusion de la PR vaut GO.
 */

/** 'dossier' | 'navigation'. */
export const qualification = (slug) => (DOSSIERS_EDITORIAUX[slug] ? 'dossier' : 'navigation');

/**
 * Le regroupement peut-il recevoir AUTOMATIQUEMENT (projection d'une information validée) ce fait ?
 *   navigation → jamais : le fait va sur la fiche de son affaire ; une information territoriale sans fiche reste en mémoire (dite au message).
 *   dossier    → seulement une information de portée territoriale (le contrôle de zone reste celui de destinations.mjs).
 */
export const accueilleAutomatiquement = (slug, fait) => DOSSIERS_EDITORIAUX[slug]?.accueille === 'territoire' && fait?.portee === 'territoire';
