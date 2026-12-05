// =====================================================================
// scripts/lib/holds.mjs — HOLD limité à la MATIÈRE qu'il suspend (D3, référentiel 05/12).
//
// Décision GO-07 d'Adrien : « Un hold ou un REVIEW n'empêche PAS des mises en production de modifications passées — il ne suspend que la matière soumise à
// approbation sur la décision. » Avant : un HOLD gelait l'affaire sur TOUTES les surfaces (effet général implicite, interdit par F5).
// Ici : chaque HOLD de data/publication-holds.json porte un `perimetre` (liste de surfaces) ; un composant demande les HOLD de SA surface.
// Échec fermé : un HOLD sans périmètre, ou à périmètre illisible, vaut pour toutes les surfaces ; une surface inconnue est une erreur de code.
// =====================================================================
import { readFileSync } from 'node:fs';

/** Surfaces qu'un HOLD peut suspendre. carte = artefact public (gel) ; etat = transitions d'état ; fiche = génération/promotion de fiche ;
 *  hub = faits PROPRES à l'affaire dans un Hub ; social = relais ; enrichissement = matière rédigée. */
export const SURFACES = Object.freeze(['carte', 'etat', 'fiche', 'hub', 'social', 'enrichissement']);

export const lireHoldsDoc = (url = new URL('../../data/publication-holds.json', import.meta.url)) => {
  try { return JSON.parse(readFileSync(url, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return { holds: [] }; throw e; }
};

/** Périmètre effectif d'un HOLD (échec fermé : absent ou invalide → toutes les surfaces). */
export function perimetreDe(h) {
  const p = Array.isArray(h?.perimetre) ? h.perimetre : null;
  return p && p.length && p.every((s) => SURFACES.includes(s)) ? p : [...SURFACES];
}

/**
 * Affaires gelées pour une ou plusieurs surfaces (union). Fonction PURE sur le document fourni.
 * @param {string|string[]} surfaces
 * @returns {Set<string>}
 */
export function holdsPour(surfaces, doc = lireHoldsDoc()) {
  const liste = [].concat(surfaces);
  for (const s of liste) if (!SURFACES.includes(s)) throw new Error(`surface de HOLD inconnue : ${s}`);
  return new Set((doc?.holds || []).filter((h) => perimetreDe(h).some((s) => liste.includes(s))).map((h) => h.case_id));
}

/**
 * GO-07 : date de pose (AAAA-MM-JJ) la plus ANCIENNE des HOLD de cette surface, par affaire — une approbation antérieure à TOUS ses HOLD peut être mise en
 * production. Une affaire dont un HOLD a une date illisible est absente du résultat : son HOLD bloque sans exception (échec fermé).
 * @returns {Map<string,string>}
 */
export function posesPour(surfaces, doc = lireHoldsDoc()) {
  const m = new Map(), illisibles = new Set();
  for (const h of entreesPour(surfaces, doc)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(h.pose_le ?? '')) { illisibles.add(h.case_id); continue; }
    if (!m.has(h.case_id) || h.pose_le < m.get(h.case_id)) m.set(h.case_id, h.pose_le);
  }
  for (const id of illisibles) m.delete(id);
  return m;
}

/** Entrées complètes des HOLD d'une surface (pour qui affiche raison et critère de levée). */
export const entreesPour = (surfaces, doc = lireHoldsDoc()) => {
  const ids = holdsPour(surfaces, doc);
  return (doc?.holds || []).filter((h) => ids.has(h.case_id));
};
