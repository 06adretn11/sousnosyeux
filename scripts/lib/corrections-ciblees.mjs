// =====================================================================
// scripts/lib/corrections-ciblees.mjs — CORRECTION CIBLÉE d'un passage d'une fiche APPROUVÉE (RM-20261218-03, GO d'Adrien du 18/12/2026).
// Fonctions PURES, utilisées par la composition d'un enrichissement rédigé (lib/enrichissement.mjs) : même fichier de matière
// (data/fiches-enrichissements/<ID>.json, clé `corrections`), même script (enrichir-fiche.mjs), même dispatch (sny-maj-fiches « enrichir »),
// même proposition « MISE À JOUR » sur Telegram. Aucun modèle, aucun nouveau workflow, aucune publication sans le clic de l'éditeur.
//
//   "corrections": [{ "champ": "faits" | "deroule[2].texte" | "inconnues[0]",
//                     "avant": "<segment exact, présent UNE fois dans le champ>", "apres": "<segment corrigé>",
//                     "justification": "…", "source": { "media": "…", "url": "https://…", "publie_le": "AAAA-MM-JJ" } }]
//
// Cas d'usage : date incomplète ou erronée DANS UN TEXTE (sourcée), formulation ambiguë, erreur factuelle ponctuelle, coquille changeant le sens.
// HORS PÉRIMÈTRE (V1) : champs structurés (dates, types, natures de date, sources), attribution (« Selon … »), état judiciaire (etat_actuel,
// synthèse, situation, statut), réactions et blocs d'acteurs. Une seule correction invalide ⇒ REFUS de l'ensemble (jamais d'application partielle).
// Intégrité : tout ce qui n'est pas le segment corrigé reste identique, octet pour octet — vérifié après application (échec fermé).
// =====================================================================
import { CIVILITE_NOM, NOMBRE_ENFANTS } from './acteurs-terrain.mjs';
import { neutraliserDecomptes } from './garde-publique.mjs';

/** Champs textuels corrigeables (V1). Tout autre chemin — en particulier les champs structurés et l'état judiciaire — est refusé. */
const CHAMP = /^(?:faits|deroule\[(\d{1,3})\]\.texte|inconnues\[(\d{1,3})\])$/;
export const LIMITE_SEGMENT = 300;          // segment « avant » / « après » : un passage, jamais une réécriture
export const LIMITE_ECART = 80;             // partie réellement modifiée (hors préfixe et suffixe communs)
const ATTRIBUTION = /\bselon\s+[^,;:.()]+/giu;

/** Lit (ou écrit, avec `valeur`) le champ visé ; undefined si le chemin n'existe pas ou n'est pas un texte. */
export function lireChamp(d, champ) {
  const m = CHAMP.exec(champ ?? '');
  if (!m) return undefined;
  if (champ === 'faits') return typeof d?.faits === 'string' ? d.faits : undefined;
  if (m[1] != null) { const e = d?.deroule?.[Number(m[1])]; return typeof e?.texte === 'string' ? e.texte : undefined; }
  const x = d?.inconnues?.[Number(m[2])]; return typeof x === 'string' ? x : undefined;
}
function ecrireChamp(d, champ, valeur) {
  const m = CHAMP.exec(champ);
  if (champ === 'faits') d.faits = valeur;
  else if (m[1] != null) d.deroule[Number(m[1])].texte = valeur;
  else d.inconnues[Number(m[2])] = valeur;
}
const occurrences = (texte, s) => { let n = 0, i = 0; while (s && (i = texte.indexOf(s, i)) >= 0) { n++; i += s.length; } return n; };
/** Partie réellement modifiée entre deux segments (préfixe et suffixe communs retirés). */
export function ecart(avant, apres) {
  let p = 0; while (p < avant.length && p < apres.length && avant[p] === apres[p]) p++;
  let s = 0; while (s < avant.length - p && s < apres.length - p && avant[avant.length - 1 - s] === apres[apres.length - 1 - s]) s++;
  return { retire: avant.slice(p, avant.length - s), ajoute: apres.slice(p, apres.length - s) };
}
const attributions = (t) => (String(t).match(ATTRIBUTION) || []).map((x) => x.toLowerCase().trim());
const compte = (re, t) => (String(t).match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')) || []).length;

/**
 * Valide les corrections contre la version approuvée `d`. Rend la liste des refus (vide ⇒ toutes valides).
 * `sourcesFiche` : URLs des sources de l'affaire et du dossier (la justification s'appuie sur une source déjà rattachée).
 */
export function validerCorrections(d, corrections, { sourcesFiche = [] } = {}) {
  const refus = [];
  if (!Array.isArray(corrections) || !corrections.length) return ['corrections : liste non vide attendue'];
  const connues = new Set(sourcesFiche);
  const vus = new Set();
  for (const [i, c] of corrections.entries()) {
    const n = `correction ${i + 1} (${c?.champ ?? '?'})`;
    if (!CHAMP.test(c?.champ ?? '')) { refus.push(`${n} : champ non corrigeable — V1 : « faits », « deroule[i].texte », « inconnues[i] » (dates, types, sources, attribution et état judiciaire sont hors périmètre)`); continue; }
    if (vus.has(c.champ)) refus.push(`${n} : une seule correction par champ`);
    vus.add(c.champ);
    const texte = lireChamp(d, c.champ);
    if (texte === undefined) { refus.push(`${n} : ce passage n'existe pas dans la version approuvée`); continue; }
    const avant = c?.avant, apres = c?.apres;
    if (typeof avant !== 'string' || !avant.trim() || typeof apres !== 'string' || !apres.trim()) { refus.push(`${n} : « avant » et « apres » non vides exigés`); continue; }
    if (avant === apres) refus.push(`${n} : « apres » identique à « avant »`);
    if (avant.length > LIMITE_SEGMENT || apres.length > LIMITE_SEGMENT) refus.push(`${n} : segment de plus de ${LIMITE_SEGMENT} caractères (un passage, pas une réécriture)`);
    const k = occurrences(texte, avant);
    if (k !== 1) refus.push(`${n} : le texte « avant » doit apparaître exactement une fois dans le champ (trouvé ${k} fois)`);
    const { retire, ajoute } = ecart(avant, apres);
    if (retire.length > LIMITE_ECART || ajoute.length > LIMITE_ECART) refus.push(`${n} : modification de plus de ${LIMITE_ECART} caractères`);
    const corrige = k === 1 ? texte.replace(avant, () => apres) : texte;
    if (JSON.stringify(attributions(texte)) !== JSON.stringify(attributions(corrige))) refus.push(`${n} : l'attribution (« Selon … ») change — hors périmètre de la correction ciblée`);
    if (compte(CIVILITE_NOM, corrige) > compte(CIVILITE_NOM, texte)) refus.push(`${n} : nom de personne introduit`);
    if (compte(NOMBRE_ENFANTS, corrige) > compte(NOMBRE_ENFANTS, texte) || (neutraliserDecomptes(texte) === texte && neutraliserDecomptes(corrige) !== corrige)) refus.push(`${n} : nombre exact d'enfants introduit`);
    if (!String(c?.justification ?? '').trim() || String(c.justification).length > 500) refus.push(`${n} : justification exigée (500 caractères au plus)`);
    if (!/^https:\/\/\S+$/.test(c?.source?.url ?? '') || !String(c?.source?.media ?? '').trim()) refus.push(`${n} : source https avec média exigée`);
    else if (!connues.has(c.source.url)) refus.push(`${n} : la source n'est pas une source de l'affaire ni du dossier`);
  }
  return refus;
}

/** Toutes les corrections sont-elles déjà portées par `d` (« avant » absent, « apres » présent une fois) ? Rejeu après approbation ⇒ rien à faire. */
export const dejaAppliquees = (d, corrections) => Array.isArray(corrections) && corrections.length > 0
  && corrections.every((c) => { const t = lireChamp(d, c?.champ); return t !== undefined && occurrences(t, c.avant) === 0 && occurrences(t, c.apres) === 1; });

/**
 * Applique (après validation) de façon DÉTERMINISTE : une copie du dossier où seul chaque segment visé est remplacé.
 * Rend aussi le détail pour le message (champ, passage entier avant/après, justification, source) et la preuve d'intégrité.
 */
export function appliquerCorrections(d, corrections) {
  const dossier = structuredClone(d);
  const detail = corrections.map((c) => {
    const avantChamp = lireChamp(d, c.champ), apresChamp = avantChamp.replace(c.avant, () => c.apres);
    ecrireChamp(dossier, c.champ, apresChamp);
    return { champ: c.champ, avant: c.avant, apres: c.apres, passage_avant: avantChamp, passage_apres: apresChamp,
      justification: c.justification, source: { media: c.source.media, url: c.source.url, publie_le: c.source.publie_le ?? null } };
  });
  return { dossier, detail, integre: integrite(d, dossier, corrections) };
}

/**
 * Admission d'une proposition (proposer-fiche) : la candidate `nouveau` ne diffère de la version publique `precedent` QUE par les corrections
 * déclarées — chaque champ visé vaut exactement le passage public dont le segment « avant » (unique) est remplacé par « apres », et rien d'autre ne change.
 */
export function correctionsSeules(precedent, nouveau, corrections) {
  if (!Array.isArray(corrections) || !corrections.length || !precedent || !nouveau) return false;
  for (const c of corrections) {
    const t = lireChamp(precedent, c?.champ);
    if (t === undefined || occurrences(t, c.avant) !== 1 || lireChamp(nouveau, c.champ) !== t.replace(c.avant, () => c.apres)) return false;
  }
  return integrite(precedent, nouveau, corrections);
}

/** Preuve d'intégrité : en remettant chaque champ corrigé à sa valeur approuvée, on retrouve EXACTEMENT la version approuvée. */
export function integrite(approuve, corrige, corrections) {
  const remis = structuredClone(corrige);
  for (const c of corrections) ecrireChamp(remis, c.champ, lireChamp(approuve, c.champ));
  return JSON.stringify(remis) === JSON.stringify(approuve);
}
