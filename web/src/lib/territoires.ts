// =====================================================================
// web/src/lib/territoires.ts — prévisualisations « 3 hubs réels ».
//
// Source UNIQUE : data/cases.json, l'artefact public compilé depuis Neon.
// Aucune candidate, REVIEW ou affaire sous HOLD n'y figure, et ce module
// REFUSE (échec de build) une sélection qui contiendrait une affaire
// listée dans data/publication-holds.json ou absente de l'artefact.
//
// Les sélections sont EXPLICITES (listes de case_id dans chaque page) :
// aucune requête géographique implicite au rendu.
// =====================================================================

import casesDoc from '../../../data/cases.json';
import holdsDoc from '../../../data/publication-holds.json';
import { finaliteNonEtablie } from './etat-wording';

export const memoireCompileeLe: string = (casesDoc as any)._meta.generated_at;

// D3 (référentiel 05/12) : même règle que scripts/lib/holds.mjs — HOLD limité à son périmètre (sans périmètre valide : toutes les surfaces, échec fermé).
const SURFACES_HOLD = ['carte', 'etat', 'fiche', 'hub', 'social', 'enrichissement'];
const couvre = (h: any, s: string) => !(Array.isArray(h.perimetre) && h.perimetre.length && h.perimetre.every((x: string) => SURFACES_HOLD.includes(x))) || h.perimetre.includes(s);
const holds = new Set((holdsDoc as any).holds.filter((h: any) => couvre(h, 'hub')).map((h: any) => h.case_id));

/**
 * Hub COMPOSÉ publié : sa version approuvée peut citer une affaire devenue gelée (HOLD) ou retirée depuis. Une protection de publication l'emporte sur
 * le maintien de la version : ces affaires sont ÉCARTÉES de l'affichage (jamais d'erreur de build, jamais de contenu devenu interdit).
 */
export const idsAffichables = (ids: string[]): string[] => ids.filter((id) => !holds.has(id) && (casesDoc as any).cases.some((x: any) => x.case_id === id));

export function casesParIds(ids: string[]): any[] {
  return ids.map((id) => {
    if (holds.has(id)) throw new Error(`[territoires] ${id} est sous HOLD : jamais affichable`);
    const c = (casesDoc as any).cases.find((x: any) => x.case_id === id);
    if (!c) throw new Error(`[territoires] ${id} absente de l'artefact public`);
    return c;
  });
}

/**
 * Décision verrouillée (CLAUDE.md §3, « Paywall dans les hubs ») : un hub ne cite
 * que des articles librement accessibles. Ces médias restent sur la fiche de la
 * carte ; ils ne sont ni cités ni liés dans les vues territoriales.
 */
// D2 (05/12, HUB-01/SRC-06) : liste et règle CENTRALES (data/parametres-editoriaux.json) ; le média payant n'est plus masqué (paywall_veto = false).
import parametres from '../../../data/parametres-editoriaux.json';
export const MEDIAS_PAYANTS: string[] = parametres.acces_sources.medias_payants;
export const libre = (media: string) => !(parametres.acces_sources.paywall_veto && MEDIAS_PAYANTS.includes(media));

export const STATUT_LABELS: Record<string, string> = {
  'plainte': 'Plainte',
  'enquête': 'Enquête',
  'mise en examen': 'Mise en examen',
  'procès': 'Procès',
  'condamnation non définitive': 'Condamnation non définitive',
  'condamnation définitive': 'Condamnation définitive',
  'relaxe / non-lieu / classement': 'Relaxe / non-lieu / classement',
  'alternative aux poursuites': 'Alternative aux poursuites',
  'à qualifier': 'À qualifier',
};

/**
 * Libellé public d'un statut — même règle de finalité que la carte (pages/index.astro, statutLabel) et la phrase d'état (lib/etat-wording.ts, phrasesEtat) :
 * « non définitive » n'est écrit que si un appel est en cours ou si la finalité « non_definitive » est validée. Sinon (finalité non documentée) : « Condamnation »,
 * sans rien affirmer sur le caractère définitif. Sans `etat` (pastilles et filtres agrégés par statut) : libellé neutre, vrai pour toutes les affaires du groupe.
 * Écart corrigé le 29/11/2026 : les Hubs et la fiche sans bloc de situation affichaient « Condamnation non définitive » sur la seule valeur stockée.
 */
export const libelleStatut = (s: string, etat: { finalite?: string | null; suites?: string[] } | null = null): string =>
  finaliteNonEtablie(s, etat) ? 'Condamnation' : (STATUT_LABELS[s] ?? s);

export const statutCat = (s: string): 'red' | 'blue' | 'orange' | 'green' | 'slate' =>
  s === 'alternative aux poursuites' ? 'slate'   // procédure close sans jugement : ni condamnation (rouge) ni relaxe (vert)
  : ['condamnation définitive', 'condamnation non définitive'].includes(s) ? 'red'
  : ['mise en examen', 'enquête', 'procès'].includes(s) ? 'blue'
  : ['plainte', 'à qualifier'].includes(s) ? 'orange'
  : 'green';

/** L'état courant d'une fiche : l'état validé s'il existe, sinon le statut de la fiche. */
export const statutCourant = (c: any): string => c.etat?.statut ?? c.statut_judiciaire;

/** Dossier de Hub rédigé pour un autre état que celui de la carte (évolution validée depuis la rédaction) : sa lecture de l'état n'est plus affichable. */
export const dossierDepasse = (c: any, d: any): boolean => !!d?.statut_affiche && d.statut_affiche !== statutCourant(c);

/** Source la plus récente PAR DATE DE PUBLICATION. Ce n'est pas la date d'un événement. */
export function derniereSource(c: any): { media: string; date: string | null; url: string | null } | null {
  const toutes = [
    ...(c.etat?.sources ?? []).map((s: any) => ({ media: s.media, date: s.date ?? null, url: s.url ?? null })),
    ...(c.sources ?? []).filter((s: any) => libre(s.media)).map((s: any) => ({ media: s.media, date: s.publication_date ?? null, url: s.url ?? null })),
  ];
  const datees = toutes.filter((s) => s.date).sort((a, b) => b.date!.localeCompare(a.date!));
  return datees[0] ?? toutes[0] ?? null;
}

// =====================================================================
// STATUT ÉDITORIAL des regroupements (doctrine « dossier éditorial », scripts/lib/qualification-hubs.mjs — même module que la projection).
//   dossier    : lien transversal documenté entre plusieurs affaires, rédigé et approuvé (bloc `dossier_editorial` de la matière) ;
//   navigation : accès territorial NEUTRE — les affaires publiques du périmètre, leurs réponses attribuées, sans angle ni lecture commune.
// =====================================================================
import { PERIMETRES_REDIGES, qualification } from '../../../scripts/lib/qualification-hubs.mjs';
export { qualification };

/** Périmètre d'un accès territorial : celui des regroupements rédigés, sinon le département déclaré par la matière composée. */
export function perimetreDe(slug: string, matiere: any): ((c: any) => boolean) | null {
  if ((PERIMETRES_REDIGES as any)[slug]) return (PERIMETRES_REDIGES as any)[slug].test;
  const dep = matiere?._meta?.perimetre?.departement;
  return dep ? (c: any) => c.departement === dep : null;
}

/**
 * Affaires d'un accès territorial : TOUTES les affaires publiques (artefact public, jamais sous HOLD) de son périmètre — celles que la matière range déjà
 * (dans son ordre), puis les autres par commune. Une affaire publiée dans le périmètre y figure d'elle-même : ni rédaction ni GO, puisque la page n'affirme rien.
 */
export function affairesDuPerimetre(slug: string, matiere: any): any[] {
  const test = perimetreDe(slug, matiere);
  const rangees = idsAffichables(matiere?.ordre ?? []);
  const autres = test ? (casesDoc as any).cases.filter((c: any) => test(c) && !holds.has(c.case_id) && !rangees.includes(c.case_id))
    .sort((a: any, b: any) => a.commune.localeCompare(b.commune, 'fr') || a.etablissement.localeCompare(b.etablissement, 'fr')).map((c: any) => c.case_id) : [];
  return casesParIds([...rangees, ...autres]);
}
