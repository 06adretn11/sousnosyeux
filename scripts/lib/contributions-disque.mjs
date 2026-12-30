// scripts/lib/contributions-disque.mjs — accès disque du référentiel éditorial et des contributions (lecture seule). Tout le reste est pur.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireReferentiel } from './referentiel-editorial.mjs';
import { chargerAlias, enrichirFiches } from './alias-etablissements.mjs';

export const RACINE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function acces(racine = RACINE) {
  const lireTexte = (rel) => { try { return readFileSync(join(racine, rel), 'utf8'); } catch (e) { if (e.code === 'ENOENT') return undefined; throw e; } };
  // Fichier absent = null ; fichier ILLISIBLE = erreur (jamais « rien à enrichir »).
  const lire = (rel) => { const t = lireTexte(rel); return t === undefined ? null : JSON.parse(t); };
  const lister = (rel) => { try { return readdirSync(join(racine, rel)); } catch { return []; } };
  return { lire, lireTexte, lister };
}
export const chargerReferentiel = (racine = RACINE) => construireReferentiel(acces(racine));

/** Affaires publiques, alias propres compris (recherche des variantes de nom). */
export function chargerFiches(racine = RACINE) {
  const d = acces(racine).lire('data/cases.json');
  return enrichirFiches(Array.isArray(d) ? d : d.cases, chargerAlias(join(racine, 'data', 'alias-etablissements.json')));
}
/** Instructions éditoriales rédigées et relues à la main (propositions argumentées) : { ref → instruction }. */
export function chargerInstructions(racine = RACINE) {
  return acces(racine).lire('data/contributions-instruites.json')?.contributions ?? [];
}
