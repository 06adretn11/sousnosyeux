// scripts/lib/contributions-disque.mjs — accès disque du référentiel éditorial et des contributions (lecture seule). Tout le reste est pur.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireReferentiel } from './referentiel-editorial.mjs';
import { chargerAlias, enrichirFiches } from './alias-etablissements.mjs';
import { indexComptes } from './muse-inbox.mjs';
import { chargerRegistre } from './sources-suivies.mjs';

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
/** Interrupteur de la filière (fichier versionné). Illisible ou absent ⇒ inactif. */
export function chargerActivation(racine = RACINE) { try { return acces(racine).lire('data/contributions-activation.json'); } catch { return null; } }
/** Décisions d'identité des comptes suivis (data/comptes-suivis.json). Absent ⇒ null ; ILLISIBLE ⇒ erreur : jamais « tout le monde est vérifié ». */
export const chargerIdentites = (racine = RACINE) => acces(racine).lire('data/comptes-suivis.json');
/** Comptes et leur identité EFFECTIVE au jour donné : registre des acteurs, puis décisions humaines. */
export const chargerComptes = (racine = RACINE, jour = new Date().toISOString().slice(0, 10)) => indexComptes(chargerRegistre(join(racine, 'data/associations-watchlist.json')), chargerIdentites(racine), jour);
/** Contributions publiées ou à valider (data/contributions-editoriales.json). */
export const chargerMagasin = (racine = RACINE) => acces(racine).lire('data/contributions-editoriales.json') ?? { contributions: [] };
/** Instructions éditoriales rédigées et relues à la main (propositions argumentées) : { ref → instruction }. */
export function chargerInstructions(racine = RACINE) {
  return acces(racine).lire('data/contributions-instruites.json')?.contributions ?? [];
}
