// =====================================================================
// scripts/lib/remontees.mjs — registre des REMONTÉES (Dot, relecture humaine, audit) : lecture, validation, déduplication. Fonctions PURES.
//
// Le registre est un fichier Markdown versionné (docs/referentiel/REMONTEES.md) ; une remontée = un bloc
//   ### RM-AAAAMMJJ-NN · titre libre
//   - cle : valeur
// Le MÊME bloc (sans identifiant : « ### REMONTEE · titre ») est le format de transmission de Dot (docs/referentiel/FORMAT_TRANSMISSION_DOT.md).
// Une remontée n'est ni une source vérifiée ni une autorisation de publier : elle ouvre un diagnostic rattaché à une règle E/F/T existante.
// Fermé par défaut : un bloc invalide est refusé avec sa raison ; rien n'est écrit (scripts/remontees.mjs).
// =====================================================================

export const TYPES = Object.freeze({
  apport_documentaire: 'information nouvelle utile, absente des pages publiques',
  fiche_perimee: 'page publique devenue inexacte par le temps (annonce réalisée, état dépassé)',
  erreur_factuelle_editoriale: 'erreur factuelle ou éditoriale sur une page ou un message',
  preuve_insuffisante: 'source ou preuve insuffisante pour publier',
  erreur_technique: 'erreur technique (génération, application, rendu)',
  regle_restrictive_ou_ambigue: 'règle trop restrictive ou ambiguë',
  decision_humaine_manquante: 'décision humaine manquante (GO, arbitrage)',
  echec_publication_externe: 'échec de publication externe (Buffer, Cloudflare, GitHub)',
  a_qualifier: 'pas encore qualifiée',
});
export const STATUTS = Object.freeze({
  recue: 'reçue, non qualifiée',
  qualifiee: 'diagnostic, règle et action posés',
  en_correction: 'correction préparée dans un circuit existant',
  attente_go: 'proposition faite, GO d’Adrien attendu',
  attente_arbitrage: 'arbitrage éditorial d’Adrien nécessaire',
  verifiee: 'corrigée et résultat public vérifié',
  deja_integree: 'déjà présente sur les pages publiques (vérifié)',
  non_retenue: 'écartée avec motif et règle',
  doublon: 'doublon d’une autre remontée',
});
export const TERMINAUX = Object.freeze(['verifiee', 'deja_integree', 'non_retenue', 'doublon']);
const REGLE = /^(?:\?|(?:E[1-5]|F[1-6]|T[1-4])(?:\/(?:E[1-5]|F[1-6]|T[1-4]|C|F|H|S))*)$/;
const ID = /^RM-\d{8}-\d{2}$/;
const OBJET = /^(?:[A-Z]+-\d{4}-\d{4}|POC-\d+|PARIS-\d{3}|hub:[a-z0-9-]{2,40}|page:[a-z0-9-]{2,40}|composant:[A-Za-z0-9_./-]{3,120})$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LIMITES = { observation: 1200, action: 600, resultat: 800, preuves: 1500, emetteur: 120, titre: 140 };
const OBLIGATOIRES = ['emetteur', 'recu_le', 'objet', 'observation', 'preuves', 'type', 'regle', 'action', 'statut'];
const CLES = new Set([...OBLIGATOIRES, 'resultat', 'doublon_de', 'mis_a_jour_le']);
// Minimisation (RGPD) : un registre public ne contient ni adresse e-mail ni numéro de téléphone.
const PERSONNEL = /[\w.+-]+@[\w-]+\.[\w.]+|(?:\+33|\b0)[1-9](?:[ .-]?\d{2}){4}\b/;

/** Texte Markdown → [{ id|null, titre, champs, ligne }]. Les blocs commencent par « ### RM-… » ou « ### REMONTEE ». */
export function lireBlocs(texte) {
  const blocs = [];
  let cur = null;
  String(texte ?? '').split(/\r?\n/).forEach((l, i) => {
    const h = /^###\s+(RM-\d{8}-\d{2}|REMONTEE)\b\s*(?:·\s*(.*))?$/.exec(l);
    if (h) { cur = { id: h[1] === 'REMONTEE' ? null : h[1], titre: (h[2] || '').trim(), champs: {}, inconnus: [], ligne: i + 1 }; blocs.push(cur); return; }
    if (/^#{1,3}\s/.test(l)) { cur = null; return; }
    const c = cur && /^-\s+([a-z_]+)\s*:\s*(.*)$/.exec(l);
    if (c) { if (CLES.has(c[1])) cur.champs[c[1]] = c[2].trim(); else cur.inconnus.push(c[1]); }
  });
  return blocs;
}

/** URLs https d'un champ « preuves » (séparées par « ; »), normalisées pour la déduplication. */
export function urlsPreuves(preuves) {
  return [...String(preuves ?? '').matchAll(/https:\/\/[^\s;)<>]+/g)].map((m) => m[0].replace(/[#?].*$/, '').replace(/\/+$/, '').toLowerCase());
}
/** Observation normalisée (casse, accents, ponctuation, espaces) : un renvoi à l'identique ou retypographié reste le même ; un autre fait ou une autre date non. */
export const signatureObservation = (o) => String(o ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const externes = (b) => [...new Set(urlsPreuves(b.champs.preuves).filter((u) => !/^https:\/\/(?:www\.)?sousnosyeux\.org\b/.test(u)))].sort().join(',');
// Clé de déduplication : même objet, mêmes preuves EXTERNES (liens SNY ignorés) ET même observation. Une source peut porter plusieurs éléments
// distincts (deux faits d'un même article) et être mise à jour (nouvelle date, nouvel état) : ce ne sont pas des doublons (Mission 7, 05/12).
export const cleDedup = (b) => `${b.champs.objet}|${externes(b)}|${signatureObservation(b.champs.observation)}`;
/** Voisines : même objet et mêmes preuves, observation différente — signalées à la qualification, jamais fusionnées automatiquement. */
export const cleSource = (b) => `${b.champs.objet}|${externes(b)}`;

/**
 * → raisons de refus d'un bloc (vide = valide). `connus` : { cases:Set, hubs:Set } pour vérifier que l'objet existe.
 * `transmission` : bloc Dot (sans identifiant), seul le statut « recue » est admis (Dot ne qualifie ni ne clôt).
 */
export function validerBloc(b, { connus = null, transmission = false } = {}) {
  const r = [];
  const c = b.champs;
  if (!transmission && !ID.test(b.id ?? '')) r.push('identifiant RM-AAAAMMJJ-NN attendu');
  if (b.titre.length > LIMITES.titre) r.push('titre trop long');
  for (const k of b.inconnus) r.push(`champ inconnu « ${k} »`);
  for (const k of OBLIGATOIRES) if (!c[k]) r.push(`champ « ${k} » manquant`);
  for (const [k, n] of Object.entries(LIMITES)) if (c[k] && c[k].length > n) r.push(`« ${k} » dépasse ${n} caractères`);
  if (c.recu_le && !DATE.test(c.recu_le)) r.push('recu_le : AAAA-MM-JJ attendu');
  if (c.mis_a_jour_le && !DATE.test(c.mis_a_jour_le)) r.push('mis_a_jour_le : AAAA-MM-JJ attendu');
  if (c.objet && !OBJET.test(c.objet)) r.push('objet : identifiant d’affaire, hub:<slug>, page:<slug> ou composant:<chemin> attendu');
  if (connus && c.objet) {
    if (/^hub:/.test(c.objet) && !connus.hubs.has(c.objet.slice(4))) r.push(`objet : hub « ${c.objet.slice(4)} » inconnu`);
    else if (/^page:/.test(c.objet) && connus.pages && !connus.pages.has(c.objet.slice(5))) r.push(`objet : page éditoriale « ${c.objet.slice(5)} » inconnue de data/pages-editoriales`);
    else if (!/^(?:hub|page|composant):/.test(c.objet) && !connus.cases.has(c.objet)) r.push(`objet : affaire « ${c.objet} » inconnue de data/cases.json`);
  }
  if (c.preuves && !urlsPreuves(c.preuves).length && !/(?:^|\s)(?:scripts|data|docs|web|\.github)\/\S+/.test(c.preuves)) r.push('preuves : au moins une URL https ou un chemin du dépôt');
  if (/http:\/\//.test(c.preuves ?? '')) r.push('preuves : http non admis (https seulement)');
  if (c.type && !(c.type in TYPES)) r.push(`type « ${c.type} » hors liste`);
  if (c.regle && !REGLE.test(c.regle)) r.push(`regle « ${c.regle} » : E1–E5, F1–F6, T1–T4 (profil C/F/H/S en suffixe) ou « ? »`);
  if (c.statut && !(c.statut in STATUTS)) r.push(`statut « ${c.statut} » hors liste`);
  if (transmission && c.statut && c.statut !== 'recue') r.push('une transmission entre au statut « recue » (la qualification est faite par SNY)');
  if (TERMINAUX.includes(c.statut) && !c.resultat) r.push(`statut « ${c.statut} » : résultat avec preuve exigé`);
  if (['verifiee', 'deja_integree'].includes(c.statut) && !/https:\/\/|\b[0-9a-f]{7,40}\b/.test(c.resultat ?? '')) r.push('résultat : URL publique ou commit exigé pour une vérification');
  if (c.statut === 'doublon' && !ID.test(c.doublon_de ?? '')) r.push('doublon_de : identifiant RM attendu');
  if (c.statut !== 'recue' && c.statut !== 'doublon' && c.type === 'a_qualifier') r.push('une remontée qualifiée a un type');
  // Les URL de preuve contiennent des suites de chiffres : seul le motif e-mail y est cherché.
  if (Object.entries(c).some(([k, v]) => (k === 'preuves' ? /[\w.+-]+@[\w-]+\.[a-z]{2,}(?![\w/])/i.test(v.replace(/https:\/\/\S+/g, '')) : PERSONNEL.test(v)))) r.push('donnée personnelle (e-mail ou téléphone) : à retirer');
  return r;
}

/** Validation du registre entier → { erreurs:[{id, raisons}], doublons:[[id, id]] }. Deux remontées ouvertes de même objet et mêmes preuves = doublon. */
export function validerRegistre(blocs, opts = {}) {
  const erreurs = [];
  const vus = new Map(), ids = new Set(), doublons = [];
  for (const b of blocs) {
    const raisons = validerBloc(b, opts);
    if (b.id && ids.has(b.id)) raisons.push('identifiant en double');
    ids.add(b.id);
    if (raisons.length) erreurs.push({ id: b.id ?? `ligne ${b.ligne}`, raisons });
    if (b.champs.statut === 'doublon') continue;
    const k = cleDedup(b);
    if (vus.has(k)) doublons.push([vus.get(k), b.id]); else vus.set(k, b.id);
  }
  return { erreurs, doublons };
}

/** Prochain identifiant libre pour une date (AAAA-MM-JJ). */
export function prochainId(blocs, date) {
  const j = date.replace(/-/g, '');
  const n = Math.max(0, ...blocs.map((b) => b.id).filter((x) => x?.startsWith(`RM-${j}-`)).map((x) => Number(x.slice(-2))));
  if (n >= 99) throw new Error(`plus de 99 remontées le ${date}`);
  return `RM-${j}-${String(n + 1).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------
// QUALIFICATION AUTOMATIQUE à la réception (boucle Dot, 05/12) : rattachement, diagnostic déterministe, circuit EXISTANT. PURE.
// Elle ne clôt jamais : au mieux « qualifiee » (le diagnostic sémantique — l'élément est-il juste, utile, déjà dit ? — reste à la relecture SNY).
// ---------------------------------------------------------------------
const REGLE_PAR_TYPE = { fiche_perimee: 'E3/F', apport_documentaire: 'E4/F', erreur_factuelle_editoriale: 'E2/F', preuve_insuffisante: 'E2/C', erreur_technique: 'T4', echec_publication_externe: 'T4/S', regle_restrictive_ou_ambigue: '?', decision_humaine_manquante: 'F5' };
/** Circuit existant par (nature de l'objet, type). `{id}` / `{slug}` remplacés. */
export const CIRCUITS = Object.freeze({
  'affaire:fiche_perimee': 'fiche : URL ajoutée à data/fiches-sources-extra.json puis sny-maj-fiches case={id} regenerer=true → GO Telegram',
  'affaire:apport_documentaire': 'fiche : matière data/fiches-enrichissements/{id}.json puis sny-maj-fiches case={id} (enrichir) → GO Telegram',
  'affaire:erreur_factuelle_editoriale': 'fiche : sny-maj-fiches case={id} regenerer=true → GO Telegram ; si l’erreur a été diffusée : retrait social (diffuser-social)',
  'affaire:preuve_insuffisante': 'Maintenance : revue de la preuve (E2) ; HOLD de surface (data/publication-holds.json) si l’information servie est en cause',
  'hub:*': 'Hub : node scripts/preparer-hub.mjs {slug} --maj → GO Telegram',
  // Pages éditoriales (Hub Paris, Ressources parents — 19/12/2026) : même GO que leur création, la fusion d'une PR ; aucune chaîne parallèle.
  'page:*': 'page éditoriale : data/pages-editoriales/{slug}.json — bloc concerné (cette_semaine, suivi, collectifs, maj, journal), PR contrôlée par scripts/qa/test-pages-editoriales.mjs → GO par la fusion',
  'composant:*': 'PR corrective + scénario au banc (scripts/qa/test-banc-reference.mjs)',
  '*:regle_restrictive_ou_ambigue': 'registre : réévaluer l’entrée concernée (scripts/referentiel/registre-source.mjs) ; arbitrage d’Adrien si aucune décision n’existe',
  '*:decision_humaine_manquante': 'arbitrage d’Adrien (rapport du lundi, section G)',
});
const natureObjet = (o) => (/^hub:/.test(o) ? 'hub' : /^page:/.test(o) ? 'page' : /^composant:/.test(o) ? 'composant' : 'affaire');

/**
 * @param {object} b bloc de transmission (statut « recue »)
 * @param {{ publiees:Set<string>, fichesServies:Map<string,Set<string>> }} ctx  fichesServies : case_id → URLs déjà citées par la fiche servie
 * @returns {{ statut:'recue'|'qualifiee', regle:string, circuit:string|null, diagnostic:string[] }}
 */
export function qualifierAuto(b, { publiees = new Set(), fichesServies = new Map() } = {}) {
  const c = b.champs, nat = natureObjet(c.objet ?? ''), diag = [];
  if (nat === 'affaire') {
    diag.push(publiees.has(c.objet) ? 'affaire publiée' : 'affaire absente de la carte');
    const citees = fichesServies.get(c.objet);
    if (!citees) diag.push('aucune fiche servie');
    else {
      const urls = urlsPreuves(c.preuves).filter((u) => !/sousnosyeux\.org/.test(u));
      const deja = urls.filter((u) => [...citees].some((x) => x.replace(/[#?].*$/, '').replace(/\/+$/, '').toLowerCase() === u));
      diag.push(deja.length ? `${deja.length}/${urls.length} preuve(s) déjà citée(s) par la fiche : vérifier si l’élément y figure (déjà intégrée ?)` : 'preuve nouvelle pour la fiche');
    }
  }
  if (/\bnon lu\b/i.test(c.preuves ?? '')) diag.push('preuve non lue par l’émetteur : relecture SNY obligatoire avant tout usage (E2)');
  const type = c.type;
  const circuit = CIRCUITS[`${nat}:${type}`] ?? CIRCUITS[`${nat}:*`] ?? CIRCUITS[`*:${type}`] ?? null;
  const regle = c.regle && c.regle !== '?' ? c.regle : (REGLE_PAR_TYPE[type] ?? '?');
  const statut = type && type !== 'a_qualifier' && circuit && regle !== '?' ? 'qualifiee' : 'recue';
  return { statut, regle, diagnostic: diag, circuit: circuit && circuit.replace('{id}', c.objet).replace('{slug}', (c.objet ?? '').replace(/^(?:hub|page):/, '')) };
}

/** Bloc → Markdown (ordre stable des champs). */
export function ecrireBloc(b) {
  const ordre = ['emetteur', 'recu_le', 'objet', 'observation', 'preuves', 'type', 'regle', 'action', 'statut', 'resultat', 'doublon_de', 'mis_a_jour_le'];
  return [`### ${b.id}${b.titre ? ` · ${b.titre}` : ''}`, ...ordre.filter((k) => b.champs[k]).map((k) => `- ${k} : ${b.champs[k]}`)].join('\n');
}

/** Synthèse pour la revue (aucune notification) : compteurs par statut, type et règle ; remontées ouvertes avec leur âge en jours. */
export function etat(blocs, aujourdhui) {
  const compte = (k) => blocs.reduce((m, b) => m.set(b.champs[k] ?? '?', (m.get(b.champs[k] ?? '?') || 0) + 1), new Map());
  const age = (d) => Math.round((Date.parse(aujourdhui) - Date.parse(d)) / 86400000);
  const ouvertes = blocs.filter((b) => !TERMINAUX.includes(b.champs.statut)).map((b) => ({ id: b.id, objet: b.champs.objet, statut: b.champs.statut, regle: b.champs.regle, age: age(b.champs.recu_le) }));
  return { total: blocs.length, parStatut: compte('statut'), parType: compte('type'), parRegle: compte('regle'), ouvertes: ouvertes.sort((a, b) => b.age - a.age) };
}
