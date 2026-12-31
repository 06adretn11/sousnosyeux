// =====================================================================
// scripts/lib/anonymisation-reactions.mjs — ANONYMISATION DE L'ACTEUR d'une réaction approuvée (GO d'Adrien du 30/12/2026, doctrine « personnes nommées »).
// Opération de RÉVISION RÉDIGÉE (même matière data/fiches-enrichissements/<ID>.json, clé `revision`, même enrichir-fiche.mjs, même dispatch
// sny-maj-fiches « enrichir », même proposition « MISE À JOUR » sur Telegram, même clic, même promotion). Aucun modèle, aucun nouveau workflow.
//
//   "revision": { "anonymiser_reactions": [{ "index": 0, "empreinte_reaction": "<16 hex>", "acteur": "le porte-parole du collectif …", "justification": "…" }] }
//
// Ce que l'opération fait : dans reactions[index].acteur, retire le NOM DE PERSONNE placé en tête (« Prénom Nom, fonction … ») et garde la fonction et le
// collectif tels que publiés, précédés d'un article (« le porte-parole du collectif … »). Rien d'autre ne change : citations, attribution, dates, sources,
// qualité, `a_propos`, `etabli` restent identiques octet pour octet (preuve d'intégrité après application, échec fermé).
//
// Garde-fous (échec fermé, jamais d'application partielle) :
//   · version : `base_hash` de la matière = empreinte de la version approuvée (vérifié par composerEnrichissement) ; il fixe l'acteur exact visé ;
//   · réaction : `index` ET `empreinte_reaction` = empreinte de la réaction SANS son acteur (citations, source, date…) ; réaction déplacée, modifiée,
//     absente ou ambiguë (même empreinte portée par plusieurs réactions) ⇒ refus ;
//   · acteur : le nouvel acteur est EXACTEMENT un article + la fin de l'ancien acteur après « <nom>, » : aucun mot ajouté, donc aucune identité substituée,
//     aucune qualité (victime…) introduite ; la partie retirée doit avoir la forme d'un nom de personne (2 à 4 mots à majuscule, particules admises,
//     aucun mot d'organisme) ; la partie conservée commence par une fonction (minuscule) ;
//   · confidentialité : la matière ne contient JAMAIS l'ancien acteur (ni empreinte de l'acteur ou du nom) ; un mot du nom retiré qui figurerait dans la matière
//     ou resterait ailleurs dans le dossier ⇒ refus (anonymisation incomplète : autre mécanisme) ;
//   · exclusivité (V1) : une matière d'anonymisation ne porte que cette opération (admission vérifiable par proposer-fiche : anonymisationsSeules) ;
//   · rejeu : si chaque réaction visée porte déjà le nouvel acteur et la même empreinte, rien à faire (idempotence, même après promotion).
// Pourquoi pas d'empreinte de l'acteur initial : le reste de la réaction est public après correction ; une empreinte incluant le nom permettrait de
// CONFIRMER un nom deviné (attaque par dictionnaire). L'empreinte de la réaction sans acteur n'apporte aucune information sur le nom.
// =====================================================================
import { hashDossier } from './fiche-page.mjs';
import { CIVILITE_NOM } from './acteurs-terrain.mjs';

export const OP_ANONYMISER = 'anonymiser_reactions';
const ARTICLE = /^(?:(?:le|la|les)\s+|l['’])/u;
const MOT_NOM = /^\p{Lu}[\p{Ll}'’]+(?:-\p{Lu}[\p{Ll}'’]+)*$/u;           // Prénom, Nom, Jean-Pierre (jamais un sigle tout en capitales)
const PARTICULE = /^(?:de|du|des|d['’]|van|von|der|den|ben|bin|el|al|di|da|dos|del|della|le|la)$/u;
const MOT_ORGANISME = /^(?:collectif|association|amicale|mairie|ville|commune|conseil|parquet|tribunal|minist[eè]re|syndicat|f[ée]d[ée]ration|union|comit[ée]|fondation|[ée]cole|coll[eè]ge|lyc[ée]e|cr[eè]che|institut|institution|centre|acad[ée]mie|rectorat|pr[ée]fecture|d[ée]partement|r[ée]gion|saint|sainte|sos|soci[ée]t[ée]|groupe|direction)$/iu;
const plat = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
const justifiee = (o) => String(o?.justification ?? '').trim().length >= 10 && String(o.justification).length <= 500;

/** Empreinte d'une réaction SANS son acteur (même calcul que l'empreinte de dossier) : identifie la réaction sans rien révéler du nom. */
export function empreinteReaction(r) {
  if (!r || typeof r !== 'object') return null;
  const { acteur, ...reste } = r;
  return hashDossier(reste);
}

/**
 * Dérivation stricte : `ancien` = « <nom>, <fonction…> » et `nouveau` = « <article> <fonction…> ». Rend { ok, motif?, retire?, conserve? }.
 * `retire` (le nom) n'est JAMAIS écrit ni affiché : il ne sert qu'aux contrôles en mémoire.
 */
export function deriverAnonymisation(ancien, nouveau) {
  const a = String(ancien ?? ''), n = String(nouveau ?? '');
  const art = ARTICLE.exec(n);
  if (!art) return { ok: false, motif: 'le nouvel acteur commence par un article (« le », « la », « l’ », « les ») suivi de la fonction conservée' };
  const conserve = n.slice(art[0].length);
  const v = a.indexOf(', ');
  if (v < 0) return { ok: false, motif: 'acteur approuvé sans la forme « <nom>, <fonction> » : hors périmètre de l’anonymisation (V1)' };
  if (a.slice(v + 2) !== conserve) return { ok: false, motif: 'le nouvel acteur n’est pas exactement la fonction et le collectif de l’acteur approuvé (mot ajouté, retiré ou modifié : substitution refusée)' };
  if (!/^\p{Ll}/u.test(conserve) || conserve.split(/\s+/).length < 2) return { ok: false, motif: 'la partie conservée doit commencer par une fonction (minuscule) et la décrire (2 mots au moins)' };
  const retire = a.slice(0, v);
  const mots = retire.split(/\s+/).filter(Boolean);
  const caps = mots.filter((m) => MOT_NOM.test(m));
  if (mots.length < 2 || mots.length > 4 || caps.length < 2 || !MOT_NOM.test(mots[0]) || !MOT_NOM.test(mots.at(-1))
    || mots.some((m) => !MOT_NOM.test(m) && !PARTICULE.test(m)) || mots.some((m) => MOT_ORGANISME.test(m)))
    return { ok: false, motif: 'la partie retirée n’a pas la forme d’un nom de personne (2 à 4 mots à majuscule, sans organisme ni sigle) : refus' };
  if (CIVILITE_NOM.test(conserve)) return { ok: false, motif: 'la partie conservée contient encore un nom de personne' };
  return { ok: true, retire, conserve };
}

/** Fonction et rattachement (collectif, organisme) conservés, pour le message et le rapport. */
export function fonctionEtCollectif(conserve) {
  const m = /^(.+?)\s+((?:du|des|de la|de l['’]|de|d['’]).+)$/u.exec(String(conserve ?? ''));
  return m ? { fonction: m[1], collectif: m[2] } : { fonction: String(conserve ?? ''), collectif: null };
}

/** Point d'attention « majeur » de la proposition (affiché « À trancher » dans le message Telegram) : jamais l'ancien acteur, seulement ce qui est conservé. */
export function attentionAnonymisation(detail) {
  const conserves = [...new Set(detail.map((k) => `« ${k.fonction}${k.collectif ? ' ' + k.collectif : ''} »`))];
  return { niveau: 'majeur', code: 'ANONYMISATION_ACTEUR',
    texte: `Acteur anonymisé, sans autre changement (intégrité vérifiée ; citations, attribution, dates et sources inchangées) : ${detail.length > 6 ? `${detail.length} réactions` : detail.map((k) => `réaction ${k.index + 1}`).join(', ')} ; fonction conservée : ${conserves.slice(0, 3).join(', ')}${conserves.length > 3 ? ` (+ ${conserves.length - 3})` : ''}.` };
}

/** Mots du nom retiré (3 lettres au moins) présents dans un texte, comptés aux frontières de mots, sur la forme aplatie. */
function occurrencesNom(retire, texte) {
  const t = ` ${plat(texte).replace(/[^\p{L}\p{N}']+/gu, ' ')} `;
  const mots = [plat(retire), ...plat(retire).split(' ').filter((m) => m.length >= 3 && !PARTICULE.test(m))];
  return mots.reduce((n, m) => n + (t.split(` ${m} `).length - 1), 0);
}

/** Les opérations sont-elles déjà portées par `d` (même acteur, même empreinte, à l'index visé) ? ⇒ rejeu sans effet. */
export function dejaAnonymisees(d, ops) {
  return Array.isArray(ops) && ops.length > 0 && ops.every((o) => {
    const r = d?.reactions?.[o?.index];
    return !!r && r.acteur === o.acteur && empreinteReaction(r) === o.empreinte_reaction;
  });
}

/** Valide contre la version approuvée `d` ; `patch` = la matière entière (contrôle de confidentialité). Rend la liste des refus (vide ⇒ valide). */
export function validerAnonymisations(d, ops, patch = {}) {
  if (!Array.isArray(ops) || !ops.length) return [`${OP_ANONYMISER} : liste non vide attendue`];
  const refus = [];
  const reactions = d?.reactions || [];
  const vus = new Set();
  const matiere = JSON.stringify(patch ?? {});
  for (const [i, o] of ops.entries()) {
    const n = `${OP_ANONYMISER} ${i + 1} (réaction ${o?.index})`;
    const inconnues = Object.keys(o ?? {}).filter((k) => !['index', 'empreinte_reaction', 'acteur', 'justification'].includes(k));
    if (inconnues.length) refus.push(`${n} : champ(s) non admis ${inconnues.join(', ')} (seuls index, empreinte_reaction, acteur, justification)`);
    const r = Number.isInteger(o?.index) ? reactions[o.index] : undefined;
    if (!r) { refus.push(`${n} : cette réaction n'existe pas dans la version approuvée`); continue; }
    if (vus.has(o.index)) refus.push(`${n} : une seule opération par réaction`);
    vus.add(o.index);
    if (!/^[0-9a-f]{16}$/.test(o?.empreinte_reaction ?? '')) { refus.push(`${n} : empreinte_reaction (16 caractères hexadécimaux) exigée`); continue; }
    const e = empreinteReaction(r);
    if (e !== o.empreinte_reaction) {
      const ailleurs = reactions.findIndex((x) => empreinteReaction(x) === o.empreinte_reaction);
      refus.push(ailleurs >= 0 ? `${n} : réaction déplacée (son empreinte est à l'index ${ailleurs}) — matière à refaire` : `${n} : réaction modifiée ou différente à cet index (empreinte ${e}) — matière à refaire`);
      continue;
    }
    if (reactions.filter((x) => empreinteReaction(x) === e).length !== 1) { refus.push(`${n} : réaction ambiguë (plusieurs réactions portent la même empreinte)`); continue; }
    if (!justifiee(o)) refus.push(`${n} : justification exigée (10 à 500 caractères)`);
    const dv = deriverAnonymisation(r.acteur, o?.acteur);
    if (!dv.ok) { refus.push(`${n} : ${dv.motif}`); continue; }
    if (occurrencesNom(dv.retire, matiere)) refus.push(`${n} : la matière contient un mot du nom retiré — jamais le nom initial dans un fichier de correction`);
  }
  return refus;
}

/** Applique (après validation) : copie du dossier où seuls les acteurs visés changent ; détail SANS l'ancien acteur ; preuve d'intégrité et résidus. */
export function appliquerAnonymisations(d, ops) {
  const dossier = structuredClone(d);
  const retires = [];
  const detail = ops.map((o) => {
    const dv = deriverAnonymisation(d.reactions[o.index].acteur, o.acteur);
    retires.push(dv.retire);
    dossier.reactions[o.index].acteur = o.acteur;
    return { index: o.index, acteur: o.acteur, empreinte_reaction: o.empreinte_reaction, ...fonctionEtCollectif(dv.conserve), justification: o.justification };
  });
  const residus = retires.reduce((n, x) => n + occurrencesNom(x, JSON.stringify(dossier)), 0);
  return { dossier, detail, integre: integriteAnonymisation(d, dossier, ops), residus };
}

/** Intégrité : en remettant chaque acteur visé à sa valeur approuvée, on retrouve EXACTEMENT la version approuvée. */
export function integriteAnonymisation(approuve, revise, ops) {
  if ((approuve?.reactions || []).length !== (revise?.reactions || []).length) return false;
  const remis = structuredClone(revise);
  for (const o of ops) { if (!remis.reactions?.[o.index]) return false; remis.reactions[o.index].acteur = approuve.reactions[o.index].acteur; }
  return JSON.stringify(remis) === JSON.stringify(approuve);
}

/**
 * Admission (proposer-fiche) : la candidate ne diffère de la version publique QUE par les anonymisations déclarées — chaque acteur visé est la dérivation
 * stricte de l'acteur public, chaque réaction garde son empreinte et son index, et rien d'autre ne change.
 */
export function anonymisationsSeules(precedent, nouveau, ops) {
  if (!Array.isArray(ops) || !ops.length || !precedent || !nouveau) return false;
  for (const o of ops) {
    const p = precedent.reactions?.[o?.index], n = nouveau.reactions?.[o?.index];
    if (!p || !n || n.acteur !== o.acteur || p.acteur === n.acteur) return false;
    if (empreinteReaction(p) !== o.empreinte_reaction || empreinteReaction(n) !== o.empreinte_reaction) return false;
    if (!deriverAnonymisation(p.acteur, n.acteur).ok) return false;
  }
  return integriteAnonymisation(precedent, nouveau, ops);
}
