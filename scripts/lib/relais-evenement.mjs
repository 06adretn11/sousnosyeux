// =====================================================================
// scripts/lib/relais-evenement.mjs — UN ÉVÉNEMENT, UNE FENÊTRE (doctrine d'Adrien du 30/12/2026, commune à X, Facebook et Instagram). Fonctions PURES.
//
//   · une proposition initiale par événement et par réseau ;
//   · après une expiration NOTIFIÉE sans GO : aucune relance pour un changement rédactionnel, graphique ou d'angle (correction de fiche, bascule d'horloge, visuel) ;
//   · reproposition seulement pour un APPORT DOCUMENTAIRE SUBSTANTIEL, et seulement dans la fenêtre encore ouverte de l'événement ;
//   · fenêtre FIGÉE à la première ouverture : une affaire qui était une actualité à sa première mise en ligne n'obtient pas de seconde fenêtre « ajoutée sur SNY » ;
//   · une évolution judiciaire ou institutionnelle significative a déjà sa propre clé (case_update|…) : c'est un nouvel événement, rien ici ne la touche.
//
// INACTIF PAR DÉFAUT : seul compo.unEvenement === true (variable SNY_SOCIAL_UN_EVENEMENT=1, lue par diffuser-social.mjs et posée dans AUCUN workflow) l'active.
// Drapeau absent ⇒ comportement antérieur, à l'identique. Aucune base, aucun réseau, aucune migration : tout se déduit des propositions et de la matière existantes.
// =====================================================================
import { FENETRE_SOURCE_JOURS } from './diffusion-sociale.mjs';

export const DRAPEAU_UN_EVENEMENT = 'SNY_SOCIAL_UN_EVENEMENT';
export const unEvenementActif = (compo) => compo?.unEvenement === true;
/** Accès qui font d'une source une source LUE par SNY (même liste que le contrôle de fraîcheur). */
export const ACCES_VALIDE = Object.freeze(['libre', 'événement validé', 'information validée']);
const JOUR = 864e5;
const FENETRE_MS = FENETRE_SOURCE_JOURS * JOUR;
const dateOuNull = (d) => { if (d == null || d === '') return null; const x = d instanceof Date ? d : new Date(d); return Number.isNaN(x.getTime()) ? null : x; };
/** Minuit UTC du jour d'une date (AAAA-MM-JJ…) — même convention que ageJours. NaN si illisible ou partielle. */
const jourMs = (iso) => { const m = /^(\d{4}-\d{2}-\d{2})/.exec(iso instanceof Date ? iso.toISOString() : String(iso ?? '')); return m ? Date.parse(`${m[1]}T00:00:00Z`) : NaN; };
const jourIso = (ms) => new Date(ms).toISOString().slice(0, 10);
const id8 = (p) => String(p?.proposal_id ?? '').slice(0, 8);

/** Expiration NOTIFIÉE sans GO : l'éditeur a reçu la proposition et n'a rien décidé. (L'expiration NON notifiée garde sa reprise existante : jamais vue, jamais un refus.) */
export const expireeNotifiee = (p) => p?.decision === 'EXPIREE' && /^expiree(?:$|: notification non confirm)/.test(String(p.resolution ?? ''));

/**
 * Qualification FIGÉE d'une nouvelle affaire à sa première mise en ligne : était-elle une actualité à cet instant ?
 * Repère = la source datée la plus récente rattachée à l'affaire et publiée au plus tard le jour de la mise en ligne ; actualité si elle avait < 7 j à cet instant.
 * @returns {{actualite:boolean, source:object|null}|null} null = mise en ligne non datée (l'attente existante s'applique)
 */
export function actualiteALaMiseEnLigne({ sources, depuis }) {
  const t = dateOuNull(depuis);
  if (!t) return null;
  let best = null;
  for (const s of sources || []) {
    const j = jourMs(s?.publie_le);
    if (Number.isFinite(j) && j <= t.getTime() && (!best || j > best.j)) best = { j, s };
  }
  return best ? { actualite: t.getTime() - best.j < FENETRE_MS, source: best.s } : { actualite: false, source: null };
}

/**
 * APPORT DOCUMENTAIRE SUBSTANTIEL (définition fermée) : une source rattachée à l'affaire, LUE par SNY (accès constaté ou validé), dont le jour de publication est
 * STRICTEMENT postérieur au jour de création de la proposition expirée — elle ne pouvait donc pas être dans la matière proposée. Tout le reste (correction de phrase,
 * changement de source principale parmi des sources déjà connues, en-tête d'horloge, visuel, angle) est rédactionnel.
 * @returns {{media,url,publie_le}|null} la plus récente
 */
export function apportSubstantiel({ sources, apres }) {
  const ja = jourMs(dateOuNull(apres) ?? '');
  if (!Number.isFinite(ja)) return null;                     // proposition sans date de création : apport non démontrable (échec fermé)
  let best = null;
  for (const s of sources || []) {
    if (!ACCES_VALIDE.includes(s?.acces)) continue;
    const j = jourMs(s?.publie_le);
    if (Number.isFinite(j) && j > ja && (!best || j > best.j)) best = { j, s };
  }
  return best ? { media: best.s.media, url: best.s.url, publie_le: best.s.publie_le } : null;
}

/**
 * Fin de la fenêtre de l'événement, FIGÉE à sa première ouverture :
 *   · nouvelle affaire ancienne à sa mise en ligne (comp.ajout) : mise en ligne + 7 j ;
 *   · sinon : jour de la source la plus récente citée par la PREMIÈRE proposition de l'événement + 7 j (une source arrivée ensuite ne la prolonge pas) ;
 *   · échéance annoncée encore à venir : ouverte jusqu'au lendemain de la date annoncée.
 * @returns {Date|null} null = fenêtre non démontrable (échec fermé)
 */
export function finFenetre({ comp, premiere }) {
  if (comp?.ajout) { const d = dateOuNull(comp.ajout.depuis); return d ? new Date(d.getTime() + FENETRE_MS) : null; }
  const cites = Object.values(premiere?.identite?.canaux ?? {}).map((k) => jourMs(k?.source?.publie_le)).filter(Number.isFinite);
  let fin = cites.length ? Math.max(...cites) + FENETRE_MS : NaN;
  if (comp?.annonce && /^\d{4}-\d{2}-\d{2}/.test(String(comp.dateFait ?? ''))) { const a = jourMs(comp.dateFait) + JOUR; fin = Number.isFinite(fin) ? Math.max(fin, a) : a; }
  return Number.isFinite(fin) ? new Date(fin) : null;
}

/**
 * Après une expiration NOTIFIÉE : reproposer ou non, avec le motif. Même décision pour X / Facebook et pour Instagram.
 * @param {{expiree:object, premiere:object|null, comp:object, now:Date}} a
 * @returns {{ok:true, apport:object, fin:Date|null, reprend:string}|{ok:false, motif:string}}
 */
export function decisionApresExpiration({ expiree, premiere, comp, now }) {
  const apport = apportSubstantiel({ sources: comp?.M?.sources?.values?.() ?? [], apres: expiree?.created_at });
  if (!apport) return { ok: false, motif: `événement déjà proposé (${id8(expiree)}, expirée sans GO) : aucun apport documentaire substantiel depuis — un changement rédactionnel, graphique ou d’angle ne vaut pas nouvelle sollicitation` };
  if (comp?.exceptionFraicheur) return { ok: true, apport, fin: null, reprend: id8(expiree) };   // exception nominative de l'éditeur (F5) : la règle des 7 jours est levée par lui
  const fin = finFenetre({ comp, premiere });
  if (!fin || now.getTime() >= fin.getTime()) return { ok: false, motif: `apport documentaire (${apport.media}, ${apport.publie_le}) hors de la fenêtre de l’événement${fin ? ` (close le ${jourIso(fin.getTime())})` : ' (fenêtre non datée)'} : information non récente, silence` };
  return { ok: true, apport, fin, reprend: id8(expiree) };
}

/** Motif ajouté quand la fenêtre « ajoutée sur SNY » est refusée parce que l'affaire était une actualité à sa première mise en ligne. */
export const motifFenetreFigee = (q) => `affaire d’actualité à sa première mise en ligne (source du ${String(q?.source?.publie_le ?? '?').slice(0, 10)}) : fenêtre de l’événement figée à sa première ouverture, pas de seconde fenêtre « ajoutée sur SNY »`;
