// =====================================================================
// scripts/lib/diagnostic-territoire.mjs — « ce territoire mérite-t-il (encore) un Hub ? » Fonctions PURES, sans scoring complexe.
//
// Un territoire = un Hub existant (périmètre : commune ou département) ou un département sans Hub. Le diagnostic compare l'état courant
// au PRÉCÉDENT (instantané) et rend UNE sortie :
//   NO_ACTION · INTEGRER_HUB (affaire publique du périmètre absente du Hub) · ENRICHIR_HUB (matière nouvelle depuis l'instantané)
//   · PROPOSER_NOUVEAU_HUB (plusieurs affaires publiques, aucun Hub, ET une matière documentaire au-delà des fiches : événements validés,
//     réactions institutionnelles) · REVIEW (affaire non publique à arbitrer en plus).
// UN VOLUME NE FAIT PAS UN HUB : un territoire dense sans matière contextuelle, ou un territoire RÉSIDUEL (« Paris hors 11e » : reste d'un
// découpage, pas un territoire compréhensible), ne produit aucune proposition (WATCH / NO_ACTION : Adrien n'est pas sollicité).
// Ne notifie JAMAIS sans changement significatif : `significatif` n'est vrai que si les compteurs ont bougé depuis l'instantané.
// =====================================================================
import { readFileSync } from 'node:fs';
import { PERIMETRES_REDIGES, qualification } from './qualification-hubs.mjs';

// Périmètres des regroupements rédigés : définis une seule fois (scripts/lib/qualification-hubs.mjs, lu aussi par le front).
export const HUBS_PERIMETRES = { ...PERIMETRES_REDIGES };

/**
 * Déclare un Hub dont la matière a été COMPOSÉE puis approuvée (data/evenements.json → `hubs_approuves`) : son périmètre vient de sa matière
 * (`_meta.perimetre.departement`), pas d'une édition de code. Idempotent ; un Hub déjà déclaré n'est jamais remplacé.
 */
export function enregistrerHub(slug, titre, departement) {
  if (!/^[a-z0-9-]+$/.test(slug || '') || !departement || HUBS_PERIMETRES[slug]) return;
  HUBS_PERIMETRES[slug] = { titre, test: (c) => c.departement === departement, zone: { departement }, compose: true };
}
try {
  const ev = JSON.parse(readFileSync(new URL('../../data/evenements.json', import.meta.url), 'utf8'));
  for (const [slug, a] of Object.entries(ev.hubs_approuves || {})) {
    let m;
    try { m = JSON.parse(readFileSync(new URL(`../../data/hub-approuve/${slug}.json`, import.meta.url), 'utf8')); }   // version approuvée si elle existe
    catch { m = JSON.parse(readFileSync(new URL(`../../data/hub-matiere/${slug}.json`, import.meta.url), 'utf8')); }
    enregistrerHub(slug, a.titre, m._meta?.perimetre?.departement);
  }
} catch { /* aucun Hub approuvé, ou fichiers absents (tests isolés) : seuls les Hubs rédigés comptent */ }

/** Instantané comparable (nombres seulement) : ce qui change = ce qui est nouveau. */
export const instantane = (e) => ({ publiques: e.publiques.length, horsHub: e.horsHub.length, candidatesValidees: e.candidatesValidees,
  reviewNonPublic: e.reviewNonPublic, evenements: e.evenements, reactions: e.reactions, sources: e.sources });

/**
 * @param {object} e   état courant du territoire : {hub, publiques[], horsHub[], candidatesValidees, reviewNonPublic, evenements, reactions, sources}
 * @param {object|null} prev  instantané précédent (null = premier passage : base de référence, jamais de notification)
 * @returns {{decision:string, significatif:boolean, pourquoi:string[]}}
 */
export function diagnostiquer(e, prev) {
  const s = instantane(e);
  const hausse = (k) => (prev ? Math.max(0, s[k] - (prev[k] ?? 0)) : 0);
  const pourquoi = [];
  let decision = 'NO_ACTION';
  if (e.hub && qualification(e.hub) === 'navigation') {
    // NAVIGATION TERRITORIALE : la page liste d'elle-même les affaires publiques de son périmètre (aucune rédaction, aucun GO à demander) et n'a rien
    // d'éditorial à enrichir. Un regroupement ne devient « dossier » que sur un lien transversal documenté, qualifié à la main (qualification-hubs.mjs).
    if (hausse('reviewNonPublic')) { decision = 'REVIEW'; pourquoi.push(`+${hausse('reviewNonPublic')} affaire(s) mise(s) de côté (REVIEW) dans le périmètre`); }
    else if (e.horsHub.length) pourquoi.push(`navigation territoriale : ${e.horsHub.length} affaire(s) publique(s) listée(s) automatiquement (${e.horsHub.join(', ')}), aucune décision à prendre`);
  } else if (e.hub) {
    if (e.horsHub.length) { decision = 'INTEGRER_HUB'; pourquoi.push(`${e.horsHub.length} affaire(s) publique(s) du périmètre absente(s) du Hub : ${e.horsHub.join(', ')}`); }
    else if (hausse('evenements') + hausse('reactions') + hausse('sources') + hausse('publiques') + hausse('candidatesValidees') > 0) {
      decision = 'ENRICHIR_HUB';
      if (hausse('publiques')) pourquoi.push(`+${hausse('publiques')} affaire(s) publique(s)`);
      if (hausse('candidatesValidees')) pourquoi.push(`+${hausse('candidatesValidees')} candidate(s) validée(s)`);
      if (hausse('evenements')) pourquoi.push(`+${hausse('evenements')} événement(s) validé(s)`);
      if (hausse('reactions')) pourquoi.push(`+${hausse('reactions')} réaction(s) institutionnelle(s) ou mobilisation(s)`);
      if (hausse('sources')) pourquoi.push(`+${hausse('sources')} source(s)`);
    } else if (hausse('reviewNonPublic')) { decision = 'REVIEW'; pourquoi.push(`+${hausse('reviewNonPublic')} affaire(s) mise(s) de côté (REVIEW) dans le périmètre`); }
  } else if (!e.residuel && e.publiques.length >= 2 && (e.reactions > 0 || (e.avecMatiere ?? 0) >= 2)) {
    // Matière au-delà des fiches = une réaction institutionnelle / mobilisation, OU une chronologie validée sur PLUSIEURS affaires du territoire
    // (l'événement d'une seule affaire est de la matière de fiche, pas de territoire).
    decision = 'PROPOSER_NOUVEAU_HUB';
    pourquoi.push(`${e.publiques.length} affaires publiques sans Hub, avec de la matière au-delà des fiches : ${e.reactions} réaction(s)/mobilisation(s) institutionnelle(s), chronologie validée sur ${e.avecMatiere ?? 0} affaire(s) (${e.evenements} événement(s))`);
  }
  // Significatif = quelque chose a BOUGÉ depuis l'instantané (jamais au premier passage) ET la sortie appelle une décision.
  const bouge = !!prev && Object.keys(s).some((k) => s[k] !== prev[k]);
  return { decision, significatif: decision !== 'NO_ACTION' && bouge, pourquoi };
}

/** Message Telegram d'une proposition de décision territoriale (aucun bouton : la décision se prend dans la conversation). */
export function messageDiagnostic(terr, e, d) {
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const attendu = { INTEGRER_HUB: 'intégrer ces affaires au Hub existant (rédaction du dossier + validation)', ENRICHIR_HUB: 'décider si la matière nouvelle change le Hub (dossier, réponses publiques)',
    PROPOSER_NOUVEAU_HUB: 'décider d’ouvrir un ACCÈS TERRITORIAL (navigation neutre : les affaires publiques du territoire et les réponses rapportées, sans angle ni lecture commune). Ce n’est pas un dossier éditorial : plusieurs affaires dans un même territoire ne font pas un lien ; un dossier exige un lien transversal documenté (judiciaire, organisationnel, institutionnel ou sociétal), qualifié à la main. Aucune page n’est publiée sans ta validation', REVIEW: 'arbitrer les affaires non publiques du territoire' }[d.decision];
  return [
    `🗺 <b>TERRITOIRE · ${esc(d.decision)}</b> · ${esc(terr)}`,
    '', '<b>Pourquoi maintenant</b> : ' + d.pourquoi.map(esc).join(' ; '),
    `<b>Affaires publiques</b> : ${e.publiques.length}${e.hub ? ` (Hub : ${esc(e.hub)})` : ' (aucun Hub)'} · candidates validées : ${e.candidatesValidees} · REVIEW non publiques : ${e.reviewNonPublic}`,
    `<b>Matière</b> : ${e.evenements} événement(s) validé(s), ${e.reactions} réaction(s)/mobilisation(s), ${e.sources} source(s)`,
    `<b>Décision attendue</b> : ${esc(attendu)}.`,
    '', 'Rien n’est publié automatiquement.',
  ].join('\n');
}
