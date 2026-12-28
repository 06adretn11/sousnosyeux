// =====================================================================
// scripts/lib/pont-etat.mjs — PONT fiche approuvée → proposition d'état de la carte. Fonctions PURES (aucune base, aucun réseau, aucun modèle).
//
// Défaut corrigé (07/12/2026, FR-2026-0144) : la règle d'écart fiche/carte n'existait que dans UN sens. Carte en avance → la fiche est régénérée
// (fiche-miseajour.selectionnerEcartsEtat). Fiche en avance (décision citée littéralement, D4 du référentiel 05/12) → le générateur écrivait
// « transition proposée à la Maintenance », mais AUCUN code ne la proposait : la condamnation approuvée et servie sur la fiche n'atteignait ni la carte,
// ni les accès territoriaux, ni le relais social (silence « statut ambigu : fiche approuvée ≠ carte »).
//
// Le pont ne décide rien : il fabrique une proposition d'état ORDINAIRE (state_proposals, STATE_CHANGE, un seul fait, citation LITTÉRALE relue dans
// l'article, date de publication ≥ date de l'étape). Elle suit le circuit existant : bouton Telegram → ACCEPT → appliquer-decisions --generique
// (contrat AUTO_APPLICABLE) → publier-evolutions → carte → relais. La fiche n'applique JAMAIS un état elle-même.
// =====================================================================
import { RANG } from './fiche-composer.mjs';
import { stadeEtabli, MESURE_ALT } from './stade-judiciaire.mjs';

export const VERSION_PONT = 'pont-fiche-1';
export const MOTEUR_PONT = 'pont-fiche';

// Issues de natures incompatibles (28/12/2026) : une phrase qui nomme une mesure alternative aux poursuites n'établit ni une condamnation ni une relaxe ;
// l'alternative elle-même n'est établie que par une clôture APRÈS EXÉCUTION (lib/stade-judiciaire). Objets { test } : même usage que les regex.
const sansAlt = (re) => ({ test: (s) => re.test(s) && !MESURE_ALT.test(String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’`]/g, "'")) });
/** Citation qui ÉTABLIT un état (contrat V0.1 du bouton Telegram : même table que telegram-v0.preuveDe). */
export const ETABLIT = {
  'plainte': /plainte/i,
  'enquête': /enqu[êe]te|garde à vue|information judiciaire/i,
  'mise en examen': /mis(e|es)? en examen/i,
  'procès': /proc[èe]s|comparaî|comparu|jugé|renvoy[ée]|audience/i,
  'condamnation non définitive': sansAlt(/condamn/i),
  'condamnation définitive': sansAlt(/condamn/i),
  'relaxe / non-lieu / classement': sansAlt(/relax|non-lieu|classé|classement/i),
  'alternative aux poursuites': { test: (s) => stadeEtabli('alternative aux poursuites', [String(s ?? '')]).ok },
};

// États que le pont peut proposer (type d'événement admis par appliquer-contrat.TYPE_ADMIS). Exclus, avec alerte : « procès » (aucun type admis) et
// « condamnation définitive » (la finalité n'est pas une information de presse : jamais proposée depuis un article).
const TYPE_EVENEMENT = { 'plainte': 'plainte', 'enquête': 'enquête', 'mise en examen': 'mise_en_examen', 'condamnation non définitive': 'décision', 'relaxe / non-lieu / classement': 'décision', 'alternative aux poursuites': 'décision' };
const TYPE_PRIMITIVE = { 'plainte': 'plainte', 'enquête': 'enquete', 'mise en examen': 'mise_en_examen', 'condamnation non définitive': 'condamnation', 'relaxe / non-lieu / classement': 'relaxe', 'alternative aux poursuites': 'alternative' };
// Types d'étape du déroulé (fiche) qui peuvent porter l'état.
const ETAPES = { 'plainte': ['plainte'], 'enquête': ['enquete', 'enquête', 'garde_a_vue'], 'mise en examen': ['mise_en_examen'], 'condamnation non définitive': ['decision', 'décision'], 'relaxe / non-lieu / classement': ['decision', 'décision'], 'alternative aux poursuites': ['decision', 'décision'] };

export const proposable = (vers) => !!TYPE_EVENEMENT[vers];

/**
 * Affaires dont la fiche SERVIE affiche un état PLUS AVANCÉ que la carte (rang strictement supérieur). Rang égal et états différents = contradiction :
 * jamais un pont, toujours une alerte. HOLD (fiche ou carte) : écartée.
 * @param {{cartes:Map<string,string>, publie:Map<string,{d:object}>, holds:Set<string>}} o
 */
export function ecartsFicheEnAvance({ cartes, publie, holds }) {
  const ponts = [], alertes = [];
  for (const [id, p] of publie) {
    const carte = cartes.get(id), fiche = p?.d?.statut_affiche;
    if (!carte || !fiche || carte === fiche) continue;
    if (holds.has(id)) continue;
    const r1 = RANG[fiche], r2 = RANG[carte];
    if (!r1 || !r2) { alertes.push({ case_id: id, carte, fiche, motif: 'ETAT_INCONNU' }); continue; }
    if (r1 < r2) continue;   // carte en avance : régénération de la fiche (fiche-miseajour), pas le pont
    if (r1 === r2) { alertes.push({ case_id: id, carte, fiche, motif: 'CONTRADICTION_MEME_RANG' }); continue; }
    if (!proposable(fiche)) { alertes.push({ case_id: id, carte, fiche, motif: fiche === 'condamnation définitive' ? 'FINALITE_NON_PROPOSABLE' : 'ETAT_NON_PROPOSABLE' }); continue; }
    ponts.push({ case_id: id, carte, vers: fiche, d: p.d });
  }
  return { ponts, alertes };
}

/** Étapes datées du déroulé qui portent l'état `vers` (la plus récente d'abord), avec leurs URL candidates (source puis compléments). */
export function etapesPreuve(d, vers) {
  const re = ETABLIT[vers], types = ETAPES[vers] || [];
  return (d?.deroule || [])
    .filter((e) => types.includes(String(e?.type)) && re.test(String(e?.texte ?? '')))
    .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))
    .map((e) => ({ etape: e, urls: [e.source?.url, ...(e.sources_complementaires || []).map((s) => s?.url)].filter((u) => /^https:\/\//.test(u || '')) }));
}

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
/** Texte de l'étape sans l'attribution « Selon X, » (la citation de l'article ne la porte pas). */
const sansAttribution = (t) => String(t ?? '').replace(/^selon [^,]{1,60},\s*/i, '');
/** Plus longue suite de mots communs (en mots) entre deux textes normalisés. */
function recouvrement(a, b) {
  const A = norm(a).split(' '), B = norm(b).split(' ');
  let best = 0;
  for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) {
    let k = 0; while (A[i + k] && A[i + k] === B[j + k]) k++;
    if (k > best) best = k;
  }
  return best;
}

/**
 * Citation LITTÉRALE de l'article qui établit `vers` pour CETTE affaire : une phrase du corps qui énonce l'acte (ETABLIT) ET qui reprend l'étape
 * approuvée (≥ 6 mots consécutifs communs) ou nomme l'établissement. Aucune reformulation : la phrase est rendue telle qu'elle est dans le corps.
 * @returns {string|null}
 */
export function citationLitterale(corps, { vers, etape, etablissement }) {
  const re = ETABLIT[vers];
  if (!re || !corps) return null;
  const jetons = norm(etablissement).split(' ').filter((x) => x.length >= 4 && !['ecole', 'maternelle', 'elementaire', 'primaire', 'college', 'lycee', 'creche'].includes(x));
  const phrases = String(corps).split(/\n+|(?<=[.!?»])\s+(?=[A-ZÀ-ÖØ-Ý«"])/).map((s) => s.trim()).filter((s) => s.length >= 30 && s.length <= 500);
  let meilleure = null, score = 0;
  for (const s of phrases) {
    if (!re.test(s)) continue;
    const r = recouvrement(s, sansAttribution(etape?.texte));
    const nomme = jetons.length > 0 && jetons.every((x) => ` ${norm(s)} `.includes(` ${x} `));
    if (r < 6 && !nomme) continue;
    const sc = r + (nomme ? 10 : 0);
    if (sc > score) { score = sc; meilleure = s; }
  }
  return meilleure;
}

/** Page de LISTE (rubrique d'une commune, sans date de publication) : liens d'articles situés sous son chemin, ceux dont l'adresse énonce l'acte d'abord. */
export function liensDeListe(html, url, vers) {
  let base;
  try { base = new URL(url); } catch { return []; }
  const chemin = base.pathname.replace(/\/$/, '') + '/';
  const vus = new Set();
  for (const m of String(html).matchAll(/href="([^"#?]+)"/g)) {
    let u; try { u = new URL(m[1], base); } catch { continue; }
    if (u.origin !== base.origin || !u.pathname.startsWith(chemin) || u.pathname.length <= chemin.length + 10) continue;
    vus.add(u.origin + u.pathname);
  }
  const re = ETABLIT[vers];
  return [...vus].sort((a, b) => Number(re?.test(b.replace(/-/g, ' ')) ?? 0) - Number(re?.test(a.replace(/-/g, ' ')) ?? 0)).slice(0, 4);
}

/** L'article peut-il établir l'étape ? Publié (date lue) et pas AVANT l'étape (un article d'annonce ne prouve pas la décision). */
export function articleRecevable(page, etape) {
  if (!page?.ok || !page.publie_le) return false;
  return !etape?.date || String(page.publie_le).slice(0, 10) >= String(etape.date).slice(0, 10);
}

/** Proposition d'état ORDINAIRE (forme de enregistrerProposition), revue humaine obligatoire. */
export function construireProposition({ case_id, carte, vers, etape, article, citation }) {
  const fait = { event_type: TYPE_EVENEMENT[vers], event_date: etape.date ?? null, resulting_state: vers, evidence: [citation],
    libelle_public: etape.texte, finality: null, appeal: 'UNKNOWN' };
  return {
    case_id, article_id: article.article_id, content_fingerprint: article.content_fingerprint, version: VERSION_PONT,
    CURRENT_STATE: { statut_judiciaire: carte }, statut_propose: vers, EVENT_DATE: etape.date ?? null, SOURCE_DATE: article.publication_date,
    transition: `${carte} → ${vers}`, finalite: 'inconnue', rattachement: 'OK',
    RATIONALE: `PONT fiche → carte : la fiche approuvée et servie affiche « ${vers} » (étape du ${etape.date ?? 'date inconnue'}), la carte « ${carte} » ; citation relue dans ${article.media ?? 'l’article'}.`,
    surveillance: [], inconnues: [], REQUIRES_HUMAN_REVIEW: true, review_reasons: ['pont fiche → carte : GO de l’éditeur requis'],
    engine: MOTEUR_PONT, analysis_action: 'STATE_CHANGE', facts: [fait], _evidence: [citation],
    PROPOSED_CHANGE: { libelle_public: etape.texte }, NEW_EVIDENCE: { events: [{ event_type: TYPE_PRIMITIVE[vers], statut_apres: vers, is_future: false }] },
  };
}

/** Une proposition (même état visé) déjà ouverte, acceptée ou refusée bloque un nouveau pont : on ne redemande jamais ; un refus est signalé une fois. */
export function dejaTraite(propositions, vers) {
  const memes = (propositions || []).filter((p) => p.statut_propose === vers && !p.ecartee);
  if (memes.some((p) => !p.decision || p.decision === 'ACCEPT')) return 'EN_COURS';
  if (memes.some((p) => p.decision === 'REJECT' || p.decision === 'REVIEW_REQUIRED')) return 'REFUSE';   // l'éditeur a tranché (refus ou revue) : jamais redemandé
  return null;
}
