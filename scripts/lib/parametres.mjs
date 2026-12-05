// =====================================================================
// scripts/lib/parametres.mjs — paramètres éditoriaux COMMUNS (data/parametres-editoriaux.json), lus par toutes les surfaces.
//
// D2 (référentiel 05/12) : la liste des médias payants était recopiée en dur dans 3 fichiers (fiche-page, hub-brouillon, web/territoires) et appliquée comme
// un VETO (SOURCE_PAYANTE, filtres de Hub, sources de fiche) alors que la doctrine E2 (décisions SRC-04/05/06, HUB-01 d'Adrien, 01/12) dit l'inverse.
// Ici : une seule valeur, et des fonctions qui disent la règle. Fonctions PURES (sauf la lecture initiale du fichier).
// =====================================================================
import { readFileSync } from 'node:fs';

export const PARAMETRES = JSON.parse(readFileSync(new URL('../../data/parametres-editoriaux.json', import.meta.url), 'utf8'));
const A = PARAMETRES.acces_sources;

export const MEDIAS_PAYANTS = Object.freeze([...A.medias_payants]);
export const MIN_CORPS_LIBRE = A.min_corps_libre;
export const MIN_CORPS_PARTIEL = A.min_corps_partiel;
export const estPayant = (media) => MEDIAS_PAYANTS.includes(media);
/** Le média payant est-il EXCLU de cette surface ? Jamais pour l'information (paywall_veto = false) ; le social garde sa règle propre (lien non lisible par le public). */
export const payantExclu = (media, surface = 'information') => estPayant(media) && (A.paywall_veto || (surface === 'social' && A.social_lien_payant === 'exclu'));

/**
 * Classe une page lue : libre (corps complet), partiel (lecture partielle exploitable : seul le texte ACCESSIBLE est conservé), inaccessible.
 * Un média payant sans marqueur de mur reconnu : on ne sait pas séparer l'accessible du reste → inaccessible (échec fermé : jamais un passage réservé).
 * @param {{corps:string, media?:string, murDetecte?:boolean}} p
 */
export function classerAcces({ corps, media = null, murDetecte = false }) {
  const n = String(corps || '').length;
  if (estPayant(media) && !murDetecte && A.payant_sans_marqueur_de_mur === 'inaccessible') return { acces: 'inaccessible', motif: 'média payant sans mur de paiement reconnu : partie accessible non délimitable' };
  if (n >= MIN_CORPS_LIBRE && !murDetecte) return { acces: 'libre' };
  if (n >= MIN_CORPS_PARTIEL) return { acces: 'partiel', motif: `lecture partielle (${n} car. accessibles${murDetecte ? ', mur de paiement' : ''})` };
  return { acces: 'inaccessible', motif: `corps trop court (${n} car.)` };
}
/** Une source est EXPLOITABLE (extraction, citation littérale) si elle est lue en entier ou en partie : jamais au-delà de ce qui a été lu. */
export const exploitable = (doc) => doc?.acces === 'libre' || doc?.acces === 'partiel';
