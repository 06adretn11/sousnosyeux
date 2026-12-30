// =====================================================================
// scripts/lib/discovery-file.mjs — la FILE d'un passage Discovery : quels signaux sont qualifiés, dans quel ordre, sous le plafond.
//
// Fonction PURE (aucun réseau, aucune base, aucun modèle), appelée par discovery-quotidien.mjs ET par ses tests : la sélection testée est la
// sélection exécutée.
//
// RÈGLE (09/11/2026). Les signaux en attente sont examinés dans l'ordre de leur DERNIER EXAMEN (le moins récent d'abord, puis le plus ancien) :
// chaque dossier reçoit son tour, aucun n'est évincé indéfiniment par les mêmes objets, et un dossier qui vient d'être examiné (inchangé, ou en
// échec technique — son examen est alors consigné) ne repasse qu'après tous les autres.
//
// RÈGLE (23/12/2026, arbitrage d'Adrien). Plafond porté de 8 à 16 histoires qualifiées par passage. Mesuré du 14 au 22/12 : ≥ 11 candidats neufs
// par jour remplissaient les 8 places, aucun dossier en attente n'était réexaminé (20 expirés sans réexamen) et les neufs reportés n'étaient
// consignés nulle part (ils pouvaient sortir de la fenêtre de recherche sans trace). Désormais :
//   · un neuf reporté est consigné « attente », jamais examiné (last_checked nul) : son identité (clé du titre), sa première détection
//     (first_seen) et sa provenance (média, URL directes) sont conservées ; il n'est plus « neuf » au passage suivant (pas de doublon) ;
//   · les signaux JAMAIS EXAMINÉS (neufs du jour et reportés) passent par ordre de première détection — un reporté d'hier avant un neuf du jour ;
//   · PART_REEXAMEN places du plafond sont réservées aux dossiers DÉJÀ examinés (en attente de recoupement) : un afflux de neufs ne les condamne
//     plus à l'expiration ; une place réservée inutilisée revient aux autres, et inversement.
// Le délai d'expiration (21 jours après la première détection) et les critères éditoriaux ne changent pas.
// =====================================================================
import { createHash } from 'node:crypto';
import { aplatir } from './capteurs.mjs';

/** Identité d'un signal de presse : son titre. Partagée par le passage quotidien et par les contributions sociales (lib/contributions.mjs). */
export const cleSignal = (titre) => createHash('sha1').update(aplatir(titre).slice(0, 80)).digest('hex').slice(0, 20);
export const ATTENTE_JOURS = 21;
export const PLAFOND = 16;
export const PART_REEXAMEN = 4;
const mots = (s) => new Set(aplatir(s).split(/[^a-z0-9]+/).filter((w) => w.length > 3));
const jaccard = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / ((a.size + b.size - i) || 1); };
const ms = (d) => (d == null ? null : new Date(d).getTime());

/**
 * @param {{candidatsNeufs:object[], attente:{cle:string, titre:string, first_seen:any, last_checked?:any, urls?:any}[], maintenant?:number, attenteJours?:number, plafond?:number, partReexamen?:number}} o
 * @returns {{expires:object[], aReexaminer:object[], file:object[], grappes:{t:Set<string>, rep:object, membres:object[]}[]}}
 */
export function composerFile({ candidatsNeufs, attente, maintenant = Date.now(), attenteJours = ATTENTE_JOURS, plafond = PLAFOND, partReexamen = PART_REEXAMEN }) {
  const expires = attente.filter((r) => maintenant - ms(r.first_seen) > attenteJours * 864e5);
  const aReexaminer = attente
    .filter((r) => !expires.includes(r))
    .filter((r) => !candidatsNeufs.some((c) => c.cle === r.cle))
    // dernier examen le plus ancien d'abord (jamais examiné = 0), puis première apparition, puis clé : ordre total, donc déterministe
    .sort((a, b) => (ms(a.last_checked) ?? 0) - (ms(b.last_checked) ?? 0) || ms(a.first_seen) - ms(b.first_seen) || (a.cle < b.cle ? -1 : 1));
  const requalif = aReexaminer.map((r) => ({ ...r, urls: r.urls || [], requalif: true }));
  // Jamais examinés : les reportés (déjà consignés, plus anciens) puis les neufs du jour ; déjà examinés : par ancienneté du dernier examen.
  const inedits = [...requalif.filter((r) => r.last_checked == null), ...candidatsNeufs];
  const examines = requalif.filter((r) => r.last_checked != null);
  const part = Math.min(partReexamen, examines.length);
  const file = [...inedits.slice(0, plafond - part), ...examines.slice(0, part), ...inedits.slice(plafond - part), ...examines.slice(part)];
  // Grappes : une histoire = une qualification (un titre par histoire : similarité de mots ≥ 0,5).
  const grappes = [];
  for (const s of file) {
    const t = mots(s.titre);
    const gr = grappes.find((x) => jaccard(x.t, t) >= 0.5);
    if (gr) gr.membres.push(s); else grappes.push({ t, rep: s, membres: [s] });
  }
  // Les URL directes de tous les membres servent à la qualification de l'histoire.
  for (const gr of grappes) gr.rep = { ...gr.rep, urls: gr.membres.flatMap((m) => m.urls || []) };
  return { expires, aReexaminer, file, grappes };
}
