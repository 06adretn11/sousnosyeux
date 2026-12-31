// =====================================================================
// scripts/lib/contexte-noms.mjs — registres d'exclusion du détecteur de noms, lus UNE fois dans les données du dépôt (lecture seule, rien n'est écrit ni affiché).
// Un fichier absent ou illisible est ignoré : le détecteur fonctionne alors avec moins d'exclusions, donc PLUS d'alertes (échec du côté prudent).
// =====================================================================
import { readFileSync, readdirSync } from 'node:fs';
import { construireContexte, alertesNomsObjet, pointNomPossible } from './detecteur-noms.mjs';

const RACINE = new URL('../../', import.meta.url);
const lire = (f) => { try { return JSON.parse(readFileSync(new URL(f, RACINE), 'utf8')); } catch { return null; } };
const dossier = (d) => { try { return readdirSync(new URL(d, RACINE)).filter((f) => f.endsWith('.json')).map((f) => `${d}/${f}`); } catch { return []; } };

let cache = null;
/** Contexte construit depuis les données publiques du dépôt (mémorisé pour le processus). */
export function contexteNoms() {
  if (cache) return cache;
  const fichiers = ['data/cases.json', 'data/evenements.json', 'data/evocations-paroles.json', 'data/chronologie-reperes.json',
    ...['data/hub-matiere', 'data/hub-approuve', 'data/pages-editoriales', 'data/fiches-enrichissements'].flatMap(dossier)];
  const documents = fichiers.map(lire).filter(Boolean);
  cache = construireContexte({ documents, cases: lire('data/cases.json')?.cases ?? [], organismes: lire('data/associations-watchlist.json')?.organismes ?? [], alias: lire('data/alias-etablissements.json')?.alias ?? null });
  return cache;
}

/** Point d'attention MAJEUR NOM_POSSIBLE (non bloquant) d'un dossier de fiche, ou null — motif masqué et champ, jamais la valeur. */
export const pointNomsDossier = (dossier, ctx = contexteNoms()) => pointNomPossible(alertesNomsObjet(dossier, ctx));
