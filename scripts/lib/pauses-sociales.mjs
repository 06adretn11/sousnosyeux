// =====================================================================
// scripts/lib/pauses-sociales.mjs — JOURS DE PAUSE ÉDITORIALE des réseaux sociaux (data/social-pauses.json, heure de Paris).
//
// Un jour de pause : aucune proposition sociale créée, aucun GO exécuté (aucune publication, story ni reprise). Le travail privé continue (Discovery, maintenance,
// qualification, préparation, mesure) : la matière trouvée pendant la pause reste en attente et est réévaluée à la reprise, avec les règles de fraîcheur habituelles.
// Un GO donné AVANT une pause n'est PAS invalidé par la pause (arbitrage du 26/12/2026) : il attend la reprise, puis passe le recontrôle habituel (matière, textes,
// visuels, fraîcheur, expiration). Expiré, modifié ou devenu obsolète, il est refermé et l'événement reproposé ; encore valable, il suit le flux normal
// (espacement compris). Aucun rattrapage : rien n'est publié sans GO, et la pause ne crée aucune file de publications « en retard ».
// Liste fermée, sans extension automatique aux autres jours fériés. PURE (hors lecture du fichier versionné).
// =====================================================================
import { readFileSync } from 'node:fs';

const FICHIER = new URL('../../data/social-pauses.json', import.meta.url);
const RE_JOUR = /^\d{4}-\d{2}-\d{2}$/;
let cache = null;
/** @returns {{fuseau:string, jours:Set<string>}} Fichier absent ou illisible ⇒ aucune pause (le relais garde ses autres garde-fous). */
export function chargerPauses(chemin = FICHIER) {
  if (chemin === FICHIER && cache) return cache;
  let r = { fuseau: 'Europe/Paris', jours: new Set() };
  try {
    const j = JSON.parse(readFileSync(chemin, 'utf8'));
    r = { fuseau: j.fuseau || 'Europe/Paris', jours: new Set((j.jours || []).filter((d) => RE_JOUR.test(d))) };
  } catch { /* aucune pause déclarée */ }
  if (chemin === FICHIER) cache = r;
  return r;
}
/** Jour civil (AAAA-MM-JJ) d'un instant, dans le fuseau donné. */
export const jourCivil = (date, fuseau = 'Europe/Paris') => new Date(date).toLocaleDateString('sv-SE', { timeZone: fuseau });
/** L'instant tombe-t-il un jour de pause (heure de Paris) ? */
export function estJourDePause(date, pauses = chargerPauses()) { return pauses.jours.has(jourCivil(date, pauses.fuseau)); }
/** Un jour de pause s'est-il trouvé entre deux instants (bornes incluses, jour par jour, heure de Paris) ? Sert à TRACER un GO antérieur à une pause (jamais à l'invalider). */
export function pauseEntre(debut, fin, pauses = chargerPauses()) {
  const a = new Date(debut), b = new Date(fin);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b < a) return false;
  for (let t = a.getTime(); t <= b.getTime() + 864e5; t += 864e5) { const j = jourCivil(new Date(Math.min(t, b.getTime())), pauses.fuseau); if (pauses.jours.has(j)) return true; }
  return false;
}
export const MOTIF_PAUSE = 'pause éditoriale (jour sans publication sociale)';
export const NOTE_GO_PAUSE = 'GO antérieur à une pause éditoriale : non invalidé par la pause, recontrôlé comme tout GO avant exécution';
