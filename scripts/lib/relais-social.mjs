// =====================================================================
// scripts/lib/relais-social.mjs — RELAIS SOCIAL, MODE REVIEW : le seul chemin qui mène du « nouveau fait approuvé » à un post X / Facebook.
//
//   Nouveauté validée → contrôles (T0, fraîcheur, page servie) → composition V4.1 → PROPOSITION Telegram → GO social (un clic) → recontrôle → Buffer → journal
//
// Aucune base, aucun réseau, aucun secret ici : tout est INJECTÉ (port de données, client Buffer, notifieur) — le même code est exécuté par scripts/diffuser-social.mjs
// (production) et par les tests (mocks). AUCUN appel de modèle. Le composeur est le V4.1 (scripts/lib/social-editorial.mjs), jamais l'ancien gabarit générique.
//
// GARANTIES (démontrées par scripts/qa/test-relais-social.mjs)
//   · rien ne part sans GO social : le seul appel qui écrit chez Buffer (diffuserCanal) n'est atteint QUE depuis publierDecisions, pour une proposition dont la décision
//     humaine est GO_* et dont l'identité (affaire + événement + version approuvée + sources + texte + URLs, par canal) est INCHANGÉE au moment de l'envoi ;
//   · zéro historique : tout horodatage nécessaire (découverte, création, approbation de fiche, proposition, décision, événement) doit être ≥ T0 ; absent ⇒ échec fermé ;
//   · T0 vient de la base (table immuable), jamais d'une variable ; absent / incohérent / non confirmé par son témoin ⇒ aucune proposition ;
//   · source < 7 jours, accès constaté (libre ou validé), fait non plus ancien que 7 jours avant l'article ; sinon blocage ;
//   · silence, expiration, bouton obsolète, clic rejoué ⇒ zéro publication ; une décision n'est enregistrée qu'une fois.
// =====================================================================
import { createHash } from 'node:crypto';
import { matiereApprouvee, composerPilote, verifierPost, poidsX, RE_JUGEMENT, typeEtapeRelayee, versInstagram, etablissementPublic, gardesNoms, ligneReservesAbregee } from './social-editorial.mjs';
import { contexteVisuel } from './instagram-visuel.mjs';
import { formatAbonnementPour, titreEditorial, premierCommentaire } from './format-abonnement.mjs';
import { MEDIAS_PAYANTS as PAYANTS_COMMENTAIRE } from './fiche-page.mjs';
import { cleEvenement, evolutionSignificative, ageJours, FENETRE_SOURCE_JOURS, STATUTS_DIFFUSABLES, statutDiffusable, lienDiffusion } from './diffusion-sociale.mjs';
import { diffuserCanal } from './diffusion-flux.mjs';
import { dateEcriteDans } from './fiche-extraction.mjs';
import { estJourDePause, pauseEntre, MOTIF_PAUSE, NOTE_GO_PAUSE } from './pauses-sociales.mjs';
import { unEvenementActif, actualiteALaMiseEnLigne, expireeNotifiee, decisionApresExpiration, motifFenetreFigee, ACCES_VALIDE, libelleApport } from './relais-evenement.mjs';
import { visuelPartage, recontroleVisuel, imagesDeProps, examinerInstagram, dansPerimetreInstagram, creerPropositionInstagram, verifierActivationInstagram, cleProposition as cleInstagramDe } from './relais-instagram.mjs';

// X et Facebook : propositions jumelées. Instagram a SA proposition indépendante (scripts/lib/relais-instagram.mjs) : il n'entre jamais dans cette liste, donc jamais dans
// les GO, empreintes, textes ni boutons X / Facebook.
export const CANAUX_RELAIS = Object.freeze(['x', 'facebook']);
export const MODE_REVIEW = 'review';
export const T0_PLANCHER = '2026-11-13T00:00:00Z';              // aucune mise en service ne peut être antérieure à la mission
export const VALIDITE_PROPOSITION_H = 48;
const HEURE = 36e5;
/** Résolution d'un GO NON EXÉCUTÉ au recontrôle (ensemble changé, ou blocage) : l'événement est reproposé s'il reste éligible (voir « reprise après GO périmé »). */
export const RE_GO_PERIME = /^(?:obsolete|bloque):/;
/** Résolution d'une proposition EXPIRÉE alors qu'AUCUN message Telegram n'a été confirmé (identifiant null ou -1) : l'éditeur ne l'a jamais vue — ce n'est pas un refus. */
export const RESOLUTION_NON_NOTIFIEE = 'expiree: non notifiée (aucun envoi Telegram confirmé)';
export const RE_NON_NOTIFIEE = /^expiree: non notifi/;
export const RE_REPRISE = new RegExp(`${RE_GO_PERIME.source}|${RE_NON_NOTIFIEE.source}`);
const tmidDe = (p) => (p?.telegram_message_id == null ? null : Number(p.telegram_message_id));
/** Proposition ouverte dont le message n'est pas (ou pas sûrement) parti : null = jamais réclamé, -1 = réclamé (reclamerEnvoi ne reprend qu'une réclamation abandonnée). */
const aEnvoyer = (p, now) => !p.decision && !p.resolution && (tmidDe(p) === null || tmidDe(p) === -1) && new Date(p.expire_at) > now;
/** État de notification d'une proposition existante, en clair (journaux publics : aucun texte). */
export function etatNotification(p) {
  const t = tmidDe(p);
  if (p.decision) return `déjà décidée (${p.decision}${p.resolution ? `, ${String(p.resolution).split(':')[0]}` : ''})`;
  if (p.resolution) return `refermée (${String(p.resolution).split(':')[0]})`;
  if (t > 0) return 'notifiée, en attente de décision';
  if (t === -2) return 'envoyée, identifiant Telegram non confirmé';
  if (t === -1) return 'envoi réclamé, non confirmé (repris après 30 min)';
  return 'non notifiée (nouvel essai au prochain passage)';
}

// ---------------------------------------------------------------------
// QUALIFICATION : chaque matière vue par le relais reçoit UNE classe explicable (mandat du 10/12/2026). Classement par motif, sans nouvelle règle éditoriale :
// les motifs sont ceux que les contrôles existants produisent déjà ; un motif inconnu est classé « technique » (à examiner, jamais caché).
// ---------------------------------------------------------------------
export const CLASSES_RELAIS = Object.freeze(['proposee', 'eligible', 'non_pertinente', 'dedupliquee', 'attente', 'documentaire', 'technique']);
const REGLES_CLASSES = [
  ['non_pertinente', /hors de la règle|non significative|non diffusable|antérieur\(e\) à T0|revue « retirer »|finalité non établie|aucune nouveauté démontrée/],
  ['dedupliquee', /déjà proposé|déjà diffusé|déjà publié|exclusion|hors relance/],
  ['attente', /non publiée|HOLD|fiche individuelle approuvée|non servie|version servie|plus la version courante|version de fiche approuvée|artefact public|statut public n’est pas|événement non identifié|première mise en ligne non datée/],
  // TECHNIQUE = incident réel seulement (envoi, configuration, donnée de contrôle manquante, erreur) — et tout motif inconnu (échec visible). Les refus de COMPOSITION
  // (longueur, contrôle V4.1, visuel, légende) sont des limites éditoriales / documentaires : comptés en « documentaire » pour que la classe technique reste lisible (10/12).
  ['technique', /canal non configuré|Telegram|horodatage absent|erreur|exception|indisponible|échec technique/i],
  ['documentaire', /dat|récente|non récent|non lu|source|réserve|fait ancien|incohérence|programmé|prévu|ambigu|inutilisable|caractères|contrôle V4\.1|contrôle du visuel|visuel|composition impossible|légende|scénario bloqué/],
];
const RANG = ['non_pertinente', 'dedupliquee', 'attente', 'documentaire', 'technique'];
const classeDe = (m) => (REGLES_CLASSES.find(([, re]) => re.test(m)) ?? ['technique'])[0];
/** Classe d'une matière à partir de ses motifs : la plus forte selon non_pertinente > dedupliquee > attente > documentaire > technique. */
export function classerMotifs(motifs) {
  const ks = (motifs || []).map(classeDe);
  return RANG.find((k) => ks.includes(k)) ?? 'technique';
}
export const classerCanaux = (listes) => classerMotifs(listes.flat());
/** Comptes du passage, par classe (journal RELAIS_BILAN). */
export function bilanQualifications(q) {
  const parClasse = Object.fromEntries(CLASSES_RELAIS.map((k) => [k, 0]));
  // Une matière = une clé : catégories EXHAUSTIVES et EXCLUSIVES (la dernière qualification d'une clé dans le passage l'emporte ; les doublons sont comptés à part).
  const parCle = new Map(q.map((l) => [l.event_key, l]));
  for (const l of parCle.values()) parClasse[l.classe] = (parClasse[l.classe] ?? 0) + 1;
  return { matieres: parCle.size, parClasse, ...(q.length > parCle.size ? { qualifications_en_double: q.length - parCle.size } : {}) };
}
// Un âge qui avance chaque jour (« il y a 8 jours ») n'est pas un changement de qualification.
const stable = (m) => String(m ?? '').replace(/\d+ jours/g, 'N jours');
/** Persistance compacte : seules les matières dont la classe ou le motif ont changé sont écrites (aucune réécriture d'un état inchangé). Sans migration 033 : rien. */
export async function persisterQualifications(port, q) {
  if (!port.qualificationsConnues || !q.length) return { table: false, ecrites: 0 };
  const parCle = new Map(q.map((l) => [l.event_key, l]));
  const connues = await port.qualificationsConnues([...parCle.keys()]);
  if (!connues) return { table: false, ecrites: 0 };
  const lignes = [...parCle.values()].filter((l) => { const k = connues.get(l.event_key); return !k || k.classe !== l.classe || stable(k.motif) !== stable(l.motif); });
  return { table: true, ecrites: await port.enregistrerQualifications(lignes) };
}

export const sha256 = (s) => createHash('sha256').update(s).digest('hex');
/**
 * GO PARTIEL → COMPLÉMENT. Un GO « X seul » (ou « Facebook seul ») laisse l'autre canal ouvert : si sa rédaction est ensuite retravaillée, une proposition COMPLÉMENTAIRE à ce seul
 * canal est faite. Sa clé est `<clé de l'événement>#<canal>:<empreinte du texte>` : l'événement, lui, reste UN (exclusions, éligibilité, recontrôle partent de la clé de base).
 */
export const cleBase = (k) => String(k ?? '').split('#')[0];
export const cleComplement = (base, canal, texte) => `${base}#${canal}:${sha256(String(texte ?? '').replace(/\s+/g, ' ').trim()).slice(0, 8)}`;
/** Dépôt PUBLIC ⇒ journaux publics : un motif de blocage peut citer un extrait de texte ou une adresse (« valeur », URL) ; on n'en garde que la nature, abrégée. */
export const motifsPublics = (m) => String(m ?? '').replace(/«[^»]*»/g, '«…»').replace(/https?:\/\/\S+/g, '<url>').slice(0, 220);
/** Empreinte d'un texte publié, insensible aux espaces (Buffer normalise parfois les sauts de ligne) : sert aux exclusions. */
export const empreinteTexte = (t) => sha256(String(t ?? '').replace(/\s+/g, ' ').trim());
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
export const jsonCanonique = (v) => JSON.stringify(canon(v));
const dateOuNull = (d) => { if (d == null || d === '') return null; const x = d instanceof Date ? d : new Date(d); return Number.isNaN(x.getTime()) ? null : x; };

// ---------------------------------------------------------------------
// MIGRATION : découpage des instructions (guillemets, $$ et commentaires respectés) + refus de toute instruction destructrice.
// ---------------------------------------------------------------------
export function decouperInstructions(texte) {
  const s = String(texte);
  const out = []; let cur = '', quote = false, dollar = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (!quote && !dollar && c === '-' && s[i + 1] === '-') { while (i < s.length && s[i] !== '\n') i++; cur += '\n'; continue; }
    if (!quote && s.startsWith('$$', i)) { dollar = !dollar; cur += '$$'; i++; continue; }
    if (!dollar && c === '\'') quote = !quote;
    if (c === ';' && !quote && !dollar) { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
/** Une migration additive ne contient ni DROP, ni TRUNCATE, ni DELETE FROM, ni UPDATE, ni ALTER … DROP en tête d'instruction. */
export const instructionDestructrice = (ins) => /^\s*(drop\b|truncate\b|delete\s+from\b|update\b|alter\s+table\s+\S+\s+drop\b)/i.test(ins) && !CONTRAINTE_ELARGIE.test(ins);
// SEULE exception, nominative : lever la contrainte CHECK qu'une migration additive ÉLARGIT aussitôt (027 : décision « GO_I », ligne de configuration n° 2). Une contrainte CHECK ne porte
// aucune donnée ; nulle autre instruction « alter table … drop » n'est tolérée.
const CONTRAINTE_ELARGIE = /^\s*alter\s+table\s+(?:relais_social_(?:propositions|config)\s+drop\s+constraint\s+if\s+exists\s+relais_social_(?:propositions_decision|config_id|propositions_type_event)_check|diffusions_sociales\s+drop\s+constraint\s+if\s+exists\s+diffusions_sociales_type_event_check)\s*$/i;

// ---------------------------------------------------------------------
// ACTIVATION : coupe-circuit, T0 verrouillé en base, témoin de configuration. Tout doute ⇒ inactif (échec fermé).
// ---------------------------------------------------------------------
/**
 * @param {{env:object, t0Row:{t0:Date|string, mode:string}|null, now:Date}} a
 * @returns {{actif:boolean, t0:Date|null, raisons:string[]}}
 */
export function verifierActivation({ env, t0Row, now, plancher = T0_PLANCHER }) {
  const r = [];
  if (String(env.SNY_DIFFUSION_ACTIVE ?? '').trim() !== '1') r.push('coupe-circuit : SNY_DIFFUSION_ACTIVE ≠ 1 — rien n’est proposé ni publié');
  if (String(env.SNY_DIFFUSION_MODE ?? '').trim() !== MODE_REVIEW) r.push('mode REVIEW non sélectionné (SNY_DIFFUSION_MODE ≠ review) — aucun autre mode n’existe dans ce code');
  let t0 = null;
  if (!t0Row) r.push('T0 absent : non initialisé (relais-social --initialiser-t0)');
  else {
    t0 = dateOuNull(t0Row.t0);
    if (t0Row.mode !== MODE_REVIEW) r.push('T0 enregistré pour un autre mode');
    if (!t0) r.push('T0 illisible');
    else {
      if (t0.getTime() > now.getTime() + 5 * 6e4) r.push('T0 dans le futur : incohérent');
      if (t0.getTime() < Date.parse(plancher)) r.push(`T0 antérieur au plancher ${plancher} : incohérent`);
      const temoin = dateOuNull(String(env.SNY_DIFFUSION_DEPUIS ?? '').trim());
      if (!temoin || Math.floor(temoin.getTime() / 1000) !== Math.floor(t0.getTime() / 1000)) r.push('témoin SNY_DIFFUSION_DEPUIS absent ou différent du T0 en base : configuration non vérifiable');
    }
  }
  return { actif: r.length === 0, t0: r.length === 0 ? t0 : (dateOuNull(t0Row?.t0) ?? null), raisons: r };
}

// ---------------------------------------------------------------------
// ÉLIGIBILITÉ avant composition (horodatages ≥ T0, état, page servie, exclusions, doublons). PURE.
// ---------------------------------------------------------------------
const apresT0 = (nom, d, t0, r) => { const x = dateOuNull(d); if (!x) r.push(`${nom} : horodatage absent — échec fermé`); else if (x < t0) r.push(`${nom} antérieur(e) à T0 : historique, jamais diffusé`); };

/**
 * Une matière tirée d'une version de fiche approuvée reste relayable quand une version ULTÉRIEURE approuvée et servie la CONSERVE à l'identique (acquis, E4) :
 * le 01/12, la publication des versions du 29-30/11 avait éteint 22 matières déjà approuvées. Échec fermé sinon (texte modifié, absent, ou dossier inconnu).
 * Étape : même type et même texte dans le déroulé servi. Parole : la composition la retrouve PAR SA POSITION → même position, même locuteur, même texte (jamais une autre parole).
 */
export function matiereToujoursServie(c, d) {
  if (!d) return false;
  if (c.sous_type === 'fiche_evolution' && c.etape) return (d.deroule || []).some((e) => e.type === c.etape.type && e.texte === c.etape.texte);
  if (c.sous_type === 'fiche_temoignage' && c.parole && Number.isInteger(c.reaction)) {
    const r = [...(d.reactions || []), ...(d.paroles || [])][c.reaction];
    return !!r && JSON.stringify({ acteur: r.acteur ?? null, citations: r.citations ?? null, paraphrase: r.paraphrase ?? null }) === JSON.stringify(c.parole);
  }
  return false;
}

/**
 * @param {object} c candidat (voir lireCandidats) · @param {object} ctx { t0, now, holds:Set, entree, ficheHash, servi, ficheServie:{status,hash}|null, proposition:boolean, ledger:boolean, exclusions:Set<canal> }
 * @returns {{ok:boolean, raisons:string[]}} (les raisons ne contiennent ni nom ni lieu : logs publics)
 */
export function evaluerCandidat(c, ctx) {
  const r = [];
  if (!['new_case', 'case_update'].includes(c.type)) return { ok: false, raisons: ['type d’événement hors périmètre (déclaration, correction, source ajoutée…)'] };
  if (!ctx.t0) return { ok: false, raisons: ['T0 non vérifié : aucune proposition'] };
  if (c.type === 'new_case') {
    apresT0('découverte', c.decouverte_at, ctx.t0, r);
    apresT0('création de l’affaire', c.cree_at, ctx.t0, r);
    apresT0('approbation de la fiche', c.fiche_approuvee_at, ctx.t0, r);
  } else {
    // La NOUVEAUTÉ est l'événement approuvé et enregistré après T0 ; l'analyse qui l'a proposé peut lui être antérieure (une proposition restée sans décision avant T0 n'a rien relayé).
    // Ce qui interdit le rattrapage : la DÉCISION (une seule par proposition) et l'enregistrement de l'événement sont postérieurs à T0, et la source a moins de 7 jours.
    apresT0('approbation de l’événement', c.decide_at, ctx.t0, r);
    apresT0('enregistrement de l’événement', c.evenement_enregistre_at, ctx.t0, r);
    if (c.sous_type === 'acte') {
      // Acte significatif validé par la Maintenance sans PROGRESSION de statut (typeEtapeRelayee ; doctrine du 11/12, C : une décision significative se relaie même sans progression
      // du rang du statut) : l'événement validé suffit pour la CAPTATION ; la composition exige un événement sourcé — daté, ou à défaut situé par la date de son information (A).
      if (!c.type_relais) r.push('acte hors de la règle de relais (détention / liberté, procès, audience, appel, renvoi)');
    } else if (c.sous_type) {
      // Évolution tirée d'une MISE À JOUR DE FICHE approuvée (procès/appel annoncés, parole de parent) : même rigueur qu'un événement — l'approbation (revue d'empreinte) et la décision sont postérieures à T0,
      // et la version approuvée est celle que le site sert. Aucun changement de statut n'est exigé, mais la matière doit être dans la version approuvée.
      apresT0('approbation de la version de fiche', c.fiche_approuvee_at, ctx.t0, r);
      if (!c.fiche_hash) r.push('version de fiche approuvée non identifiée');
      else if (ctx.ficheHash && c.fiche_hash !== ctx.ficheHash && !matiereToujoursServie(c, ctx.dossierCourant)) r.push('la version approuvée contenant cette matière n’est plus la version courante de la fiche');
    } else if (!evolutionSignificative(c.statut_avant, c.statut_apres)) r.push('évolution non significative (statut inchangé, en recul ou ambigu)');
    if (!c.event_id) r.push('événement non identifié');
  }
  if (c.ps !== 'publiée') r.push('affaire non publiée ou retirée');
  if (c.retire) r.push('revue « retirer » enregistrée');
  if (ctx.holds?.has(c.case_id)) r.push('sous HOLD de publication');
  const e = ctx.entree;
  if (!e) r.push('absente de l’artefact public');
  else {
    // Règle P : la plainte relayée par ≥ 2 éditeurs dont un titre de référence est publiable, donc relayée (nouvelle affaire seulement).
    if (!(c.type === 'new_case' ? statutDiffusable(e.statut_judiciaire, e.sources) : STATUTS_DIFFUSABLES.has(e.statut_judiciaire))) r.push('statut judiciaire ambigu ou non diffusable (relaxe, classement, non précisé : décision éditoriale spécifique requise)');
    if (c.type === 'case_update' && !c.sous_type && e.statut_judiciaire !== c.statut_apres) r.push('le statut public n’est pas celui de l’évolution approuvée');
  }
  if (!ctx.ficheHash) r.push('aucune fiche individuelle approuvée pour cette affaire');
  if (ctx.servi !== true) r.push('page d’accueil non servie à l’identique de la projection');
  if (!ctx.ficheServie || ctx.ficheServie.status !== 200) r.push('fiche individuelle non servie en HTTP 200');
  else if (!ctx.ficheHash || ctx.ficheServie.hash !== ctx.ficheHash) r.push('version servie de la fiche ≠ version approuvée');
  if (ctx.proposition) r.push('événement déjà proposé (doublon social)');
  if (ctx.ledger) r.push('événement déjà diffusé (journal de diffusion)');
  return { ok: r.length === 0, raisons: r };
}

// ---------------------------------------------------------------------
// FRAÎCHEUR du fait et de la source (après composition : la source citée par CHAQUE canal). PURE.
// ---------------------------------------------------------------------
/** @returns {string[]} raisons de blocage (vide = frais) */
export function controlerFraicheur({ source, dateFait, now, exception = null, annonce = false }) {
  const r = [];
  if (!source?.url) return ['source de l’affirmation introuvable'];
  const age = ageJours(source.publie_le, now);
  // Étape ANNONCÉE encore à venir (audience, renvoi) : l'information reste actuelle jusqu'à la date annoncée, quel que soit l'âge de l'article (Adrien, 03/12).
  // (Une annonce n'est « à venir » que sur une date au JOUR : un mois seul ne permet pas de dire que l'échéance n'est pas atteinte.)
  const aVenir = annonce && /^\d{4}-\d{2}-\d{2}/.test(String(dateFait ?? '')) && String(dateFait).slice(0, 10) > now.toISOString().slice(0, 10);
  if (age === null) r.push('date de l’article absente ou ambiguë : silence');
  else if (age < -1) r.push('date de l’article dans le futur : silence');
  // Exception NOMINATIVE de l'éditeur (data/relais-exceptions-fraicheur.json) : lève CETTE seule règle ; tout le reste s'applique.
  else if (age >= FENETRE_SOURCE_JOURS && !exception && !aVenir) r.push(`article publié il y a ${Math.floor(age)} jours (≥ ${FENETRE_SOURCE_JOURS}) : information non récente`);
  if (!ACCES_VALIDE.includes(source.acces)) r.push('article non lu en entier par SNY (accès partiel ou non constaté) : source insuffisante');
  if (dateFait) {
    // Fait daté AU MOIS seulement (A, 11/12) : jamais de jour inventé — le repère est le dernier jour du mois, borné par la date de l'article (écart le plus court possible).
    const mj = /^(\d{4}-\d{2}-\d{2})/.exec(String(dateFait)), mm = !mj && /^(\d{4})-(\d{2})$/.exec(String(dateFait));
    const pubMs = Date.parse(`${String(source.publie_le ?? '').slice(0, 10)}T00:00:00Z`);
    const faitMs = mj ? Date.parse(`${mj[1]}T00:00:00Z`) : mm ? Math.min(Date.UTC(Number(mm[1]), Number(mm[2]), 0), pubMs) : NaN;
    const ecart = Number.isFinite(faitMs) && Number.isFinite(pubMs) ? (pubMs - faitMs) / 864e5 : null;
    if (ecart === null) r.push('date du fait illisible : silence');
    else if (ecart > FENETRE_SOURCE_JOURS) r.push(`fait daté ${Math.floor(ecart)} jours avant l’article : republication d’un fait ancien`);
    // Une audience ou un renvoi ANNONCÉ par l'article (« audience le 8 décembre », article du 2) est par nature postérieur à l'article : admis jusqu'à 60 jours.
    else if (ecart < -1 && !(annonce && ecart >= -60)) r.push('fait postérieur à l’article : incohérence de dates');
  }
  return r;
}

// ---------------------------------------------------------------------
// DÉCISION DE FRAÎCHEUR PARTAGÉE (doctrine sociale du 11/12/2026, F) — la MÊME pour X, Facebook et Instagram. Trois horloges distinctes :
//   1. SOURCE (actualité médiatique) : controlerFraicheur ci-dessus, inchangé — source < 7 j, fait non antérieur de plus de 7 j à l'article, annonce à venir (03/12) ;
//   2. ÉCHÉANCE JUDICIAIRE confirmée : l'annonce à venir (même fonction) ; une date atteinte sans source à jour n'est jamais dite (composerEvenement, « périmé ») ;
//   3. PREMIÈRE MISE EN LIGNE (D) : seulement pour une nouvelle affaire dont la source est ancienne — fenêtre de 7 j à partir de la première mise en ligne, jamais de la
//      création en base ni d'une révision. Sans horodatage fiable : attente explicable, aucun horodatage inventé.
// `rappel` : fait non daté qui répète une information déjà documentée (A : la nouveauté doit être démontrée).
// ---------------------------------------------------------------------
export const RE_MOTIF_TEMPS = /information non récente|republication d’un fait ancien/;
export function controlerFraicheurMatiere({ source, dateFait, now, exception = null, annonce = false, ajout = null, rappel = null, figee = null }) {
  const r = controlerFraicheur({ source, dateFait, now, exception, annonce });
  if (rappel) r.push(rappel);
  // Doctrine « un événement, une fenêtre » (30/12, drapeau) : actualité à sa mise en ligne ⇒ l'horloge 3 ne s'ouvre pas ; le motif de la source est expliqué.
  if (figee && r.some((m) => RE_MOTIF_TEMPS.test(m))) r.push(motifFenetreFigee(figee));
  if (!ajout) return r;
  const reste = r.filter((m) => !RE_MOTIF_TEMPS.test(m));
  const depuis = dateOuNull(ajout.depuis);
  // Sans horodatage fiable : le motif de la source reste dit (rien n'est levé), et l'attente est explicite.
  if (!depuis) return [...r, 'affaire ancienne : première mise en ligne non datée de façon fiable (publication non appliquée ou horodatage absent) — attente, aucun horodatage inventé'];
  else {
    const age = (now.getTime() - depuis.getTime()) / 864e5;
    if (age >= FENETRE_SOURCE_JOURS) reste.push(`affaire ancienne mise en ligne sur SNY il y a ${Math.floor(age)} jours (≥ ${FENETRE_SOURCE_JOURS}) : ajout non récent`);
    else if (age < -1) reste.push('première mise en ligne dans le futur : incohérence de dates');
  }
  return reste;
}

/**
 * PRIORITÉ ÉDITORIALE (doctrine du 11/12, profil S) — affichée dans la proposition, jamais un quota ni un veto : P0 = nouvelle affaire d'actualité, changement de statut,
 * détention / liberté, ouverture de procès confirmée, verdict ; P1 = apports d'audience (réquisitions, témoignages), paroles, autres étapes — sélection selon l'apport ;
 * P2 = première mise en ligne d'une affaire ancienne.
 */
const RE_VERDICT = /\b(?:a|ont) été (?:condamnée?s?|relaxée?s?|acquittée?s?|reconnue?s? coupables?)|\bcondamnée?s? à\b|verdict|jugement (?:a été )?rendu|\bdéclarée?s? coupables?/i;
const RE_OUVERTURE = /s['’]est ouvert|s['’]est tenu|a débuté|a commencé|s['’]ouvre\b/i;
export function prioriteMatiere(c, comp) {
  if (c.type === 'new_case') return comp?.ajout ? { rang: 'P2', motif: 'première mise en ligne d’une affaire ancienne (« nouvelle affaire ajoutée sur Sous nos yeux »)' } : { rang: 'P0', motif: 'nouvelle affaire d’actualité' };
  if (!c.sous_type) return { rang: 'P0', motif: 'changement de statut judiciaire' };
  if (c.sous_type === 'fiche_temoignage') return { rang: 'P1', motif: 'prise de parole — sélection selon l’apport' };
  const t = String(c.etape?.texte ?? comp?.evt?.libelle ?? ''), type = c.type_relais ?? c.etape?.type_relais ?? c.etape?.type;
  if (['remise_en_liberte', 'placement_en_detention'].includes(type)) return { rang: 'P0', motif: 'détention / liberté' };
  if (!/requi|réquisit/i.test(t) && RE_VERDICT.test(t)) return { rang: 'P0', motif: 'verdict / décision' };
  if (RE_OUVERTURE.test(t) && !/programm|prévu|devrait|sera |doit s['’]ouvrir/i.test(t)) return { rang: 'P0', motif: 'ouverture de procès confirmée' };
  return { rang: 'P1', motif: 'apport d’audience ou étape de procédure — sélection selon l’apport (GO éditorial)' };
}

/** Distinction d'un acte (confirmation, appel, infirmation…) par rapport à une étape antérieure du même type : ce n'est pas une simple répétition. */
const RE_ACTE_DISTINCT = /appel|confirm|infirm|chambre de l['’]instruction|cassation|prolong|révoqu|levée/i;
/** Le texte présente lui-même le fait comme antérieur (« depuis », « déjà », « pour rappel »). */
const RE_RAPPEL_TEXTE = /\bdepuis (?:plus d|près d|le |la |l['’]|\d)|\bdéjà\b|pour rappel/i;
/**
 * Plus-que-parfait (PR 209) : un temps de récit, PAS une preuve d'ancienneté (« la procureure avait requis… » dans le compte rendu d'un jugement). Il n'est un rappel que si
 * une source PLUS ANCIENNE du dossier rapporte déjà le même acte ; sinon la nouveauté reste à confirmer au GO (réserve explicite), jamais un faux verdict de rappel.
 */
export const RE_PLUS_QUE_PARFAIT = /\bavai(?:t|ent)\b/i;
const RE_ACTE_VERBE = /requi|réquisit|condamn|relax|acquitt|plac\w* en détention|incarc|libér|liberté|renvo|appel|délibér|mis\w* en examen/i;
const RE_FUTUR = /\bsera\b|\bseront\b|devrai|\bdoit\b|doivent|prévu|programm|s['’]ouvrira|aura lieu|à venir|prochain/i;
const MOIS_NOMS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** Mois cité par le texte, antérieur au mois de la source (« lors du jugement rendu en janvier », article de juin) : le fait raconté est ancien. */
function moisAnterieur(texte, pub) {
  if (RE_FUTUR.test(texte)) return null;
  const [ap, mp] = [Number(pub.slice(0, 4)), Number(pub.slice(5, 7))];
  for (const m of String(texte).toLowerCase().matchAll(new RegExp(`\\b(?:en|de|d['’]|depuis|le \\d{1,2}(?:er)?)\\s*(${MOIS_NOMS.join('|')})(?:\\s+(20\\d{2}))?`, 'g'))) {
    const mo = MOIS_NOMS.indexOf(m[1]) + 1, an = m[2] ? Number(m[2]) : (mo > mp ? ap - 1 : ap);
    if (an * 12 + mo < ap * 12 + mp) return `${m[1]}${m[2] ? ` ${m[2]}` : ''}`;
  }
  return null;
}
/**
 * Fait NON daté (A) : la nouveauté doit être démontrée. Rappel (silence, motif explicite) si :
 *   · le texte présente le fait comme antérieur (plus-que-parfait, « depuis », mois cité antérieur à la source) ;
 *   · ou, pour un ACTE UNIQUE (détention, liberté, appel, renvoi), une étape du même type est déjà documentée par une source PLUS ANCIENNE — sauf acte distinct marqué
 *     (confirmation en appel, infirmation…). Une étape d'AUDIENCE n'est jamais muette par son seul type : chaque apport d'un procès est évalué (B, 11/12).
 * @returns {string|null}
 */
export function rappelNonDate({ texte, type, source, dossier, sources }) {
  const pub = String(source?.publie_le ?? '').slice(0, 10), t = String(texte ?? '');
  if (!/^\d{4}-\d{2}/.test(pub)) return null;
  if (RE_RAPPEL_TEXTE.test(t)) return 'fait non daté présenté par sa source comme antérieur (« depuis », « déjà », « pour rappel ») : aucune nouveauté démontrée (rappel)';
  if (RE_PLUS_QUE_PARFAIT.test(t) && dossier) {
    const verbe = (RE_ACTE_VERBE.exec(t)?.[0] ?? '').toLowerCase().slice(0, 5);
    for (const x of dossier.deroule || []) {
      if (!verbe || x.texte === texte) continue;
      const p = String(sources?.get(x.source?.url)?.publie_le ?? x.source?.publie_le ?? '').slice(0, 10);
      if (p && p < pub && (typeEtapeRelayee(x) ?? x.type) === type && String(x.texte ?? '').toLowerCase().includes(verbe)) return `fait au plus-que-parfait déjà rapporté par une source du ${p} : aucune nouveauté démontrée (rappel)`;
    }
  }
  const mois = moisAnterieur(t, pub);
  if (mois) return `fait non daté situé par sa source en ${mois}, avant l’article du ${pub} : aucune nouveauté démontrée (rappel)`;
  if (!dossier || RE_ACTE_DISTINCT.test(t) || !['remise_en_liberte', 'placement_en_detention', 'appel', 'renvoi'].includes(type)) return null;
  for (const x of dossier.deroule || []) {
    if (x.texte === texte && (!x.source?.url || x.source.url === source?.url)) continue; // l'étape elle-même
    const tx = typeEtapeRelayee(x);
    const p = String(sources?.get(x.source?.url)?.publie_le ?? x.source?.publie_le ?? '').slice(0, 10);
    if (tx === type && p && p < pub) return `fait non daté déjà rapporté par une source du ${p} : aucune nouveauté démontrée (rappel)`;
  }
  return null;
}

/**
 * Date de fait à sa précision RÉELLE (PR 209, dates partielles). L'import normalise « AAAA-MM » en AAAA-MM-01 et « AAAA » en AAAA-01-01 (CLAUDE.md §3) : un 1er du mois
 * n'est dit comme un jour que s'il est corroboré — étape du dossier de la même source portant la date d'origine (précision reprise telle quelle), ou date écrite dans le
 * texte. Sinon : le mois (AAAA-MM → « en mars 2026 »), et aucune date pour un 1er janvier (année seule possible → « information datée du … »). Jamais un jour inventé.
 */
export function datePrecise(date, { texte = '', publie_le = null, url = null, dossier = null } = {}) {
  const s = String(date ?? '');
  if (!/^\d{4}-\d{2}-01$/.test(s)) return date ?? null;
  const origine = (dossier?.deroule || []).find((x) => url && x.source?.url === url && x.date && !['article', 'inconnue'].includes(x.date_nature) && s.startsWith(String(x.date).slice(0, 7)));
  if (origine) return /^\d{4}-\d{2}/.test(origine.date) ? origine.date : null; // année seule : pas de date de fait dite
  if (dateEcriteDans(texte, publie_le) === s) return s;
  return s.endsWith('-01-01') ? null : s.slice(0, 7);
}
/** Date d'une étape de fiche : une date d'ARTICLE (ou inconnue) n'est jamais la date du fait ; « approximative » au plus au mois ; sans nature : précision vérifiée. */
export function dateEtape(e, dossier = null) {
  if (e?.date && !/^\d{4}-\d{2}/.test(String(e.date))) return null; // année seule : « information datée du … »
  if (['article', 'inconnue'].includes(e?.date_nature)) return null;
  if (e?.date_nature === 'approximative') return /^\d{4}-\d{2}-\d{2}/.test(e.date ?? '') ? e.date.slice(0, 7) : e.date ?? null;
  if (e?.date_nature === 'evenement') return e.date ?? null;
  return datePrecise(e?.date, { texte: e?.texte, publie_le: e?.publie_le ?? e?.source?.publie_le, url: e?.url ?? e?.source?.url, dossier });
}

// ---------------------------------------------------------------------
// COMPOSITION V4.1 + contrôleur indépendant + garde-fous du relais (accès, fraîcheur). Les textes d'ici sont CEUX de Telegram et de Buffer.
// ---------------------------------------------------------------------
/** compo = { cases:Map, ev:object (evenements.json), redirections:object, wording:object, dossierFiche:(id)=>…, site:string, now:Date } */
export function composerEvenement(c, compo) {
  const entree = compo.cases.get(c.case_id) ?? null;
  // Évolutions tirées d'une MISE À JOUR DE FICHE approuvée : une étape judiciaire (famille « evolution », événement SYNTHÉTIQUE bâti sur l'étape approuvée, jamais sur autre chose)
  // ou une parole de parent de la fiche approuvée (famille « declaration_victime » du composeur V4.1, REVUE_HUMAINE obligatoire).
  const sous = c.sous_type ?? null;
  const famille = sous === 'fiche_temoignage' ? 'declaration_victime' : c.type === 'new_case' ? 'nouvelle_affaire' : 'evolution';
  const scenario = { famille, case_id: c.case_id, ...(sous === 'fiche_temoignage' ? { reaction: c.reaction, citation: 0 } : c.type === 'case_update' ? { event_id: c.event_id } : {}) };
  const M = matiereApprouvee({ entree, dossier: compo.dossierFiche(c.case_id), empreinteApprouvee: compo.ev.fiches_approuvees?.[c.case_id]?.hash ?? null,
    evenements: compo.ev.affaires?.[c.case_id] ?? [], matiere: (compo.ev.matiere || []).filter((m) => m.case_id === c.case_id), wording: compo.wording });
  M.evocations = compo.evocations ?? []; // phrases « ce qu'il évoque » approuvées par l'éditeur (format X des prises de parole)
  if (sous === 'acte') {
    // Acte de la Maintenance : l'événement validé LUI-MÊME (libellé, source), typé par la règle maîtresse. Date : celle de l'événement, sinon une date ÉCRITE dans son libellé
    // (comme pour une étape de fiche) — jamais la date de publication de l'article.
    const evt0 = (M.evenements || []).find((x) => x.event_id === c.event_id);
    if (evt0) {
      const tx = evt0.libelle || '', t0 = c.type_relais;
      const type = t0 === 'audience' ? (/appel/i.test(tx) ? 'audience_appel' : RE_JUGEMENT.test(tx) ? 'audience' : 'audience_simple') : t0;
      M.evenements = M.evenements.map((x) => (x === evt0 ? { ...x, type, statut: entree?.statut_judiciaire ?? x.statut ?? null, date: datePrecise(x.date, { texte: tx, publie_le: x.source?.publie_le, url: x.source?.url, dossier: M.d }) ?? dateEcriteDans(tx, x.source?.publie_le) ?? null } : x));
    }
  }
  if (sous === 'fiche_evolution' && c.etape) {
    // « procès » n'est écrit que si l'étape parle d'un jugement (RE_JUGEMENT) ; « audience d’appel » pour toute audience liée à un appel (jamais « procès en appel » par défaut).
    const t0 = c.etape.type_relais ?? c.etape.type, tx = c.etape.texte || '';
    const type = t0 === 'audience' ? (/appel/i.test(tx) ? 'audience_appel' : RE_JUGEMENT.test(tx) ? 'audience' : 'audience_simple') : t0;
    M.evenements = [...(M.evenements || []), { event_id: c.event_id, type, statut: entree?.statut_judiciaire ?? null, date: dateEtape(c.etape, M.d) ?? dateEcriteDans(c.etape.texte, c.etape.publie_le), libelle: c.etape.texte, source: { media: c.etape.media, url: c.etape.url, publie_le: c.etape.publie_le } }];
  }
  // Format expérimental « abonnement » (data/social-format-abonnement.json) : titre éditorial en tête, appel à s'abonner ; X hors du test.
  const abonnement = formatAbonnementPour(c.case_id, entree, compo) ? titreEditorial(entree) : null;
  let r = composerPilote({ scenario, M, publiques: compo.cases, site: compo.site, redirections: compo.redirections, abonnement });
  const evt = c.type === 'case_update' ? (M.evenements || []).find((x) => x.event_id === c.event_id) ?? null : null;
  // Une audience ANNONCÉE dont la date est atteinte : « est programmé » est périmé et le déroulement n'est pas rapporté — ni « à venir » ni « tenu » ne peut être dit : aucune rédaction automatique.
  const aujourdhui = compo.now.toISOString().slice(0, 10);
  // Seule une phrase d'ANNONCE (« programmé », « prévu », « sera rejugé »…) dont la date est atteinte est périmée : une étape qui RAPPORTE un fait (« 8 ans requis le 18 novembre, délibéré au… ») ne l'est pas.
  const etapeOuActe = sous === 'fiche_evolution' || sous === 'acte';
  const perime = etapeOuActe && evt?.date && String(evt.date) <= aujourdhui && ['audience_appel', 'audience', 'audience_simple', 'renvoi'].includes(evt.type) && /programm|prévu|prevu|annonc|sera |seront |rejug\w+ le|à venir/i.test(String(c.etape?.texte ?? evt?.libelle ?? ''));
  const dateFait = c.type === 'case_update' ? evt?.date : datePrecise(entree?.etat?.date ?? null);
  const annonce = etapeOuActe && ['audience_appel', 'audience', 'audience_simple', 'renvoi'].includes(evt?.type);
  const exceptionFraicheur = (compo.exceptionsFraicheur || []).find((x) => x.case_id === c.case_id && c.type === 'case_update' && x.evenement === c.statut_apres) ?? null;
  // D (11/12) : nouvelle affaire dont la source est ANCIENNE — l'actualité possible est sa première mise en ligne sur SNY (horloge 3), jamais une « nouvelle affaire judiciaire ».
  // Composée alors avec l'en-tête « Nouvelle affaire ajoutée sur Sous nos yeux (information publiée par la presse le …) » ; sans horodatage fiable de mise en ligne : attente.
  let ajout = null, fenetreFigee = null;
  if (c.type === 'new_case' && r.etat !== 'BLOQUE' && r.sourcePrincipale) {
    const f0 = controlerFraicheur({ source: M.sources.get(r.sourcePrincipale.url) ?? r.sourcePrincipale, dateFait, now: compo.now });
    if (f0.length && f0.every((m) => RE_MOTIF_TEMPS.test(m))) {
      // Doctrine « un événement, une fenêtre » (30/12, drapeau) : la qualification « affaire ancienne » est FIGÉE à la première mise en ligne, jamais réévaluée à chaque passage.
      const q = unEvenementActif(compo) ? actualiteALaMiseEnLigne({ sources: M.sources.values(), depuis: c.premiere_mise_en_ligne_at }) : null;
      if (q?.actualite) fenetreFigee = q;
      else {
        ajout = { depuis: c.premiere_mise_en_ligne_at ?? null };
        if (dateOuNull(ajout.depuis)) r = composerPilote({ scenario, M, publiques: compo.cases, site: compo.site, redirections: compo.redirections, ajout: true, abonnement });
      }
    }
  }
  // A (11/12) : fait non daté — la nouveauté doit être démontrée (pas un simple rappel d'une étape déjà documentée par une source plus ancienne).
  const rappel = etapeOuActe && evt && !/^\d{4}-\d{2}/.test(String(dateFait ?? ''))
    ? rappelNonDate({ texte: c.etape?.texte ?? evt.libelle, type: c.type_relais ?? c.etape?.type_relais ?? c.etape?.type, source: evt.source ? M.sources.get(evt.source.url) ?? evt.source : null, dossier: M.d, sources: M.sources })
    : null;
  // Plus-que-parfait sans source plus ancienne du même acte : nouveauté NON démontrée mais non réfutée — réserve explicite au GO, jamais un faux rappel (PR 209).
  const anteriorite = !!(etapeOuActe && evt && !rappel && !/^\d{4}-\d{2}/.test(String(dateFait ?? '')) && RE_PLUS_QUE_PARFAIT.test(String(c.etape?.texte ?? evt.libelle ?? '')));
  const priorite = prioriteMatiere(c, { ajout, evt });
  const canaux = {};
  for (const canal of CANAUX_RELAIS) {
    const p = r[canal];
    const motifs = [];
    if (abonnement && canal === 'x') motifs.push('format abonnement (expérimental) : X hors du test — aucune proposition X pour cette affaire tant que le test dure');
    if (perime) motifs.push('date annoncée atteinte : la formulation « programmé / prévu » est périmée et aucune source lue ne rapporte le déroulement ni l’issue — ni « à venir » ni « tenu » ne peut être dit (brouillon manuel, source à jour requise)');
    if (r.etat === 'BLOQUE') motifs.push(...r.motifs);
    else if (p.etat !== 'OK') motifs.push(...(p.motifs || ['composition impossible']));
    else {
      const verif = verifierPost(p, canal, M, compo.site, compo.redirections);
      if (!verif.ok) motifs.push(...verif.controles.filter((k) => !k.ok).map((k) => `contrôle V4.1 « ${k.nom} » : ${k.detail || 'échec'}`));
      // Détecteur de noms : le niveau « revue » du texte FINAL est signalé (réserve), le niveau « forte » a déjà échoué au contrôle (gardes de verifierPost).
      const attention = [...new Set([...r.attention, ...(p.attention || []), ...gardesNoms(p.texte).attention])];
      const bloquantes = attention.filter((a) => /source liée/.test(a));
      motifs.push(...bloquantes);
      const source = canal === 'x' ? p.source : r.sourcePrincipale;
      motifs.push(...controlerFraicheurMatiere({ source: source ? M.sources.get(source.url) ?? source : null, dateFait, now: compo.now, exception: exceptionFraicheur, annonce, ajout, rappel, figee: fenetreFigee }));
      if (!motifs.length) {
        const liens = (p.texte.match(/https?:\/\/\S+/g) || []);
        canaux[canal] = { ok: true, texte: p.texte, longueur: canal === 'x' ? poidsX(p.texte) : [...p.texte].length, urls: liens, source: { media: source.media, url: source.url, publie_le: source.publie_le ?? null },
          reserves: [...attention.filter((a) => !/source liée/.test(a)), ...reservesTemps({ dateFait, ajout, anteriorite })], repli: !!p.repli };
        continue;
      }
    }
    // MEILLEURE TENTATIVE X : montrée avec son compte, jamais envoyée tant que X est bloqué (dépassement, source insuffisante…). Pas de tentative quand la formulation serait fausse (date annoncée atteinte).
    const tentative = canal === 'x' && !perime && r.etat !== 'BLOQUE' ? (p.etat === 'OK' ? { texte: p.texte, longueur: poidsX(p.texte), compact: !!p.compact } : p.tentative ?? null) : null;
    canaux[canal] = { ok: false, motifs: [...new Set(motifs)], ...(tentative ? { tentative } : {}) };
  }
  const lienSny = (canal) => lienDiffusion({ site: compo.site, case_id: c.case_id, type: c.type, statut: evt?.statut ?? c.statut_apres ?? null, canal, fiche: !!M.empreinte });
  // Format « abonnement » : premier commentaire Facebook prêt à copier (dépôt manuel, hors GO, hors empreinte).
  let commentaire = abonnement && canaux.facebook?.ok ? premierCommentaire({ lienFiche: lienSny('facebook'), sources: M.sources, sourceLiee: canaux.facebook.source, payants: PAYANTS_COMMENTAIRE }) : null;
  // Premier commentaire : même détecteur — « forte » ⇒ commentaire non proposé (réserve visible), « revue » ⇒ réserve.
  if (commentaire?.texte) {
    const gn = gardesNoms(commentaire.texte);
    if (gn.bloquants.length) { canaux.facebook.reserves.push(`premier commentaire non proposé : ${gn.bloquants.join(', ')}`); commentaire = null; }
    else canaux.facebook.reserves.push(...gn.attention.map((a) => `premier commentaire : ${a}`));
  }
  return { premierCommentaire: commentaire, famille, M, canaux, evt, entree, fiche_hash: M.empreinte, lien: { x: lienSny('x'), facebook: lienSny('facebook') }, pilote: r, dateFait, exceptionFraicheur, annonce, ajout, fenetreFigee, rappel, anteriorite, priorite, now: compo.now };
}
/** Horloge de fraîcheur retenue (F, 11/12), en clair — même libellé dans la proposition X / Facebook et dans celle d'Instagram. */
export const horlogeDe = (comp, now) => (comp?.ajout ? `première mise en ligne sur SNY (${String(comp.ajout.depuis instanceof Date ? comp.ajout.depuis.toISOString() : comp.ajout.depuis ?? '?').slice(0, 10)})`
  : comp?.exceptionFraicheur ? 'exception nominative (F5)' : comp?.annonce && /^\d{4}-\d{2}-\d{2}/.test(String(comp?.dateFait ?? '')) && String(comp.dateFait).slice(0, 10) > new Date(now).toISOString().slice(0, 10) ? 'échéance judiciaire annoncée' : 'source (< 7 j)');
/** Réserves de temporalité montrées à l'éditeur (identiques sur les trois réseaux). */
export function reservesTemps({ dateFait, ajout, anteriorite = false }) {
  const r = [];
  if (!/^\d{4}-\d{2}-\d{2}/.test(String(dateFait ?? ''))) r.push(/^\d{4}-\d{2}/.test(String(dateFait ?? '')) ? 'date du fait connue au mois seulement : jour non inventé, l’information est datée' : 'date du fait non établie : seule la date de l’article fait foi — ancienneté à apprécier');
  if (anteriorite) r.push('fait rapporté au plus-que-parfait sans source antérieure au dossier : nouveauté non démontrée, à confirmer au GO (sélection selon l’apport)');
  if (ajout) r.push('affaire ancienne : proposée comme « nouvelle affaire ajoutée sur Sous nos yeux », date de l’information visible en tête');
  return r;
}

// ---------------------------------------------------------------------
// IDENTITÉ IMMUABLE : affaire + événement + version approuvée + sources + texte + URLs + canal → empreinte. PURE.
// ---------------------------------------------------------------------
// ---------------------------------------------------------------------
// PARE-FEU ÉDITORIAL (19/11/2026, décision d'Adrien) : par affaire, par canal et par jour (Europe/Paris), AU PLUS un post de CHANGEMENT JUDICIAIRE (nouvelle affaire, évolution de statut,
// étape de procédure) et AU PLUS un post de PRISE DE PAROLE (famille ou pouvoir public) — soit 2 posts maximum, sur deux thèmes différents. La règle pourra évoluer : ces deux nombres
// sont les seuls réglages. Elle est appliquée à la proposition ET, de nouveau, à l'exécution du GO (deux GO le même jour : le second est refusé, jamais envoyé).
// Compte : les lignes du journal de diffusion (soumis, programmé, envoyé…) ; une ligne annulée ou en échec n'a pas de post et ne compte pas.
// ---------------------------------------------------------------------
export const PARE_FEU_PAR_JOUR = Object.freeze({ judiciaire: 1, parole: 1 });
const LIBELLE_THEME = Object.freeze({ judiciaire: 'changement judiciaire', parole: 'prise de parole (famille ou pouvoir public)' });
/** Thème d'une clé d'événement : « parole-… » (parole d'un parent de la fiche) = prise de parole ; tout le reste = changement judiciaire. */
export const themeDe = (cle) => (/^case_update\|[^|]+\|parole-/.test(cleBase(cle)) ? 'parole' : 'judiciaire');
export const jourParis = (d) => new Date(d).toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' });
/** @returns {string[]} raisons de refus (vide = permis). diffusions = lignes du journal de CETTE affaire (event_key, canal, etat, created_at). */
export function controlerPareFeu({ event_key, canal, diffusions, now }) {
  const theme = themeDe(event_key), base = cleBase(event_key), jour = jourParis(now);
  const deja = (diffusions || []).filter((l) => l.canal === canal && cleBase(l.event_key) !== base && themeDe(l.event_key) === theme && !['annule', 'echec'].includes(l.etat) && jourParis(l.created_at) === jour);
  return deja.length >= PARE_FEU_PAR_JOUR[theme] ? [`pare-feu : ${deja.length} post(s) de ce thème (${LIBELLE_THEME[theme]}) déjà programmé(s) ou publié(s) aujourd’hui pour cette affaire sur ${canal} — maximum ${PARE_FEU_PAR_JOUR[theme]} par jour et par thème`] : [];
}
/** Applique le pare-feu aux canaux proposables d'un événement : un canal refusé devient non proposable (le texte X reste visible comme tentative). @returns {Promise<string[]>} canaux restants */
async function appliquerPareFeu({ c, comp, canaux, port, now }) {
  const diffusions = await port.diffusionsDeAffaire(c.case_id, new Date(now.getTime() - 36 * HEURE));
  for (const k of canaux) { const r = controlerPareFeu({ event_key: c.event_key, canal: k, diffusions, now }); if (r.length) comp.canaux[k] = sansVisuel(comp.canaux[k], k, r); }
  return canaux.filter((k) => comp.canaux[k]?.ok);
}

/** Un canal fermé (visuel indisponible, pare-feu) n'est PAS envoyable ; le texte X reste visible comme tentative. */
function sansVisuel(canal, k, motifs) {
  return { ok: false, motifs, ...(k === 'x' && canal?.texte ? { tentative: { texte: canal.texte, longueur: canal.longueur } } : {}) };
}
export function identiteDe(c, comp, visuel = null) {
  const base = { case_id: c.case_id, event_key: c.event_key, type: c.type, event_id: c.event_id ?? null, statut_apres: c.statut_apres ?? null, fiche_hash: comp.fiche_hash };
  // VISUEL PARTAGÉ (le même fichier sur X, Facebook et Instagram) : adresse, empreinte du CONTENU, spécification et gabarit sont couverts par le GO.
  const im = visuel?.image ? { url: visuel.image.url, sha256: visuel.image.sha256, largeur: visuel.image.largeur, hauteur: visuel.image.hauteur, octets: visuel.image.octets, spec_hash: visuel.spec_hash, gabarit: visuel.gabarit, alt: visuel.alt ?? null } : null;
  // X : composition PAYSAGE propre (1600 × 900, charte sny-v2 — jamais un recadrage du portrait). Absente (ancien gabarit) ⇒ X garde le visuel commun.
  const imX = im && visuel?.image_x ? { url: visuel.image_x.url, sha256: visuel.image_x.sha256, largeur: visuel.image_x.largeur, hauteur: visuel.image_x.hauteur, octets: visuel.image_x.octets, spec_hash: visuel.spec_x_hash, gabarit: visuel.gabarit, alt: visuel.alt ?? null } : null;
  const parCanal = {};
  for (const canal of CANAUX_RELAIS) {
    const k = comp.canaux[canal];
    if (!k?.ok) continue;
    const vu = canal === 'x' && imX ? imX : im;
    parCanal[canal] = { texte: k.texte, urls: k.urls, source: k.source, empreinte: sha256(jsonCanonique({ ...base, canal, texte: k.texte, urls: k.urls, source: k.source, ...(vu ? { image_sha256: vu.sha256, image_url: vu.url, spec_hash: vu.spec_hash, gabarit: vu.gabarit } : {}) })) };
  }
  // Premier commentaire (format « abonnement ») : conservé avec la proposition pour l'afficher à l'identique, HORS empreinte (dépôt manuel, non couvert par le GO).
  return { ...base, canaux: parCanal, liens: comp.lien, ...(im ? { image: im } : {}), ...(imX ? { image_x: imX } : {}), ...(parCanal.facebook && comp.premierCommentaire ? { premier_commentaire: comp.premierCommentaire } : {}) };
}

// ---------------------------------------------------------------------
// MESSAGE TELEGRAM DE PROPOSITION. PURE. Contient les deux textes INTÉGRAUX, tels qu'ils partiront.
// ---------------------------------------------------------------------
export const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const jourFr = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}${/^\d{4}-\d{2}$/.test(String(iso)) ? '-15' : ''}T12:00:00Z`).toLocaleDateString('fr-FR', { ...(/^\d{4}-\d{2}$/.test(String(iso)) ? {} : { day: 'numeric' }), month: 'long', year: 'numeric', timeZone: 'UTC' }) : 'date inconnue'); // mois seul : jamais un jour
/** Ligne compacte d'une actualité judiciaire : type, apport SNY, nouveau ou reproposition (une seule ligne : jamais de surcharge). PURE. */
export function ligneAngleActualite(c, ident) {
  const reprise = /#(reprise|relance|commun|apport):/.test(ident?.event_key ?? c.event_key ?? '') ? 'reproposé' : 'nouveau';
  return `🧭 Actualité · apport SNY : fiche datée, sourcée · ${reprise}`;
}
/**
 * LECTURE ÉDITORIALE (maintenance sociale, 28/12/2026) — bloc compact de la proposition Telegram, DISTINCT des textes publiés : pourquoi, quel angle, l'information
 * centrale, la réponse ou la suite documentée (et si le visuel la montre), ce qui n'a pas été retenu et pourquoi, la vigilance éditoriale, les séquences possibles
 * d'une création manuelle. Tout vient de l'analyse du composeur (phrases approuvées, fonctions éditoriales) : rien n'est rédigé, rien n'est publié, aucun bouton.
 * @returns {string|null} HTML Telegram (échappé)
 */
const LIB_FONCTION = Object.freeze({ mesure_personne: 'mesure visant la personne mise en cause (à vérifier dans la phrase citée)', enquete_administrative: 'enquête administrative mentionnée (statut à vérifier dans la phrase citée)', mobilisation: 'mobilisation de parents ou d’un collectif', annonce: 'mesure annoncée, non confirmée' });
const LIB_FAMILLE = Object.freeze({ nouvelle_affaire: 'nouvelle affaire', evolution: 'évolution judiciaire', declaration_victime: 'prise de parole', declaration_association: 'déclaration d’association' });
export function lectureEditoriale(comp, { compacte = false } = {}) {
  const a = comp?.pilote?.analyse;
  if (!a || comp.pilote.etat === 'BLOQUE') return null;
  const court = (t, n) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s; };
  const ctx = a.contexte || [];
  const rep = ctx.filter((x) => ['mesure_personne', 'enquete_administrative'].includes(x.fonction));
  const mob = ctx.filter((x) => x.fonction === 'mobilisation');
  const visuel = new Set(contexteVisuel(versInstagram(comp.pilote.facebook?.paragraphes || []).flat()));
  const l = ['🧭 <b>Lecture éditoriale</b> — aide à la décision ; rien de ce bloc n’est publié'];
  l.push(`Angle : ${esc(LIB_FAMILLE[comp.famille] ?? comp.famille)}${[...rep, ...mob].length ? ` — ${esc([...new Set([...rep, ...mob].map((x) => LIB_FONCTION[x.fonction]))].join(', '))}` : ''}`);
  if (a.libelle) l.push(`Information centrale : ${esc(a.libelle)}${a.qualif ? ` pour ${esc(a.qualif)}` : ''}`);
  for (const x of [...rep, ...mob]) l.push(`${x.fonction === 'enquete_administrative' ? 'Enquête administrative (à vérifier)' : x.fonction === 'mesure_personne' ? 'Mesure rapportée (à vérifier)' : 'Mobilisation (revue humaine)'} : ${esc(court(x.texte, 160))} — ${visuel.has(x.texte) ? 'visuel + légendes' : 'légendes seulement'}`);
  if (compacte) return l.join('\n');
  for (const x of (a.ecartes || []).slice(0, 3)) l.push(`Non retenu : ${esc(court(x.texte, 110))} — ${esc(x.motif)}`);
  // La vigilance ne s'affiche que si AUCUNE phrase « fait » retenue ne dit la nature des faits (Lamarck : « agressions sexuelles présumées » est dans le fait → pas d'alerte).
  const faitsRetenus = (comp.pilote?.facebook?.paragraphes || []).flat().filter((s) => s.role === 'fait').map((s) => s.texte).join(' ');
  const natureDite = /agress|(?<!\p{L})viols?(?!\p{L})|atteintes? sexuel|attouchement|harcèlement|corruption de mineur|pédopornograph|exhibition|maltraitance|violences?(?!\p{L})/iu.test(faitsRetenus);
  if (comp.famille === 'nouvelle_affaire' && !a.qualif && !natureDite) l.push(`Vigilance : la nature des faits (objet de la plainte ou de l’enquête) n’apparaît dans aucune phrase retenue. La catégorie « ${esc(comp.entree?.type_affaire ?? '—')} » n’est pas une qualification et un titre d’article ne suffit pas : correction de fiche à envisager si une source lue la précise.`);
  const seq = [a.libelle ? 'le fait principal' : null, ...[...rep, ...mob].map((x) => LIB_FONCTION[x.fonction])].filter(Boolean);
  if (seq.length >= 2) l.push(`Création manuelle possible (hors GO) : ${seq.map((s, i) => `${i + 1}. ${s}`).join(' ; ')}. Une création qui change le texte ou le visuel exige sa propre validation.`);
  return l.join('\n');
}
export const TAILLE_MESSAGE = 4090; // l'API Telegram refuse plus de 4096 caractères (comptés après analyse du HTML : la longueur brute, balises comprises, est une borne sûre)
/** Regroupe les blocs dans le moins de messages possible (un bloc n'est jamais coupé) ; le DERNIER message porte les boutons. */
export function regrouper(blocs, taille = TAILLE_MESSAGE) {
  const msgs = [];
  for (const b of blocs.filter(Boolean)) {
    if (msgs.length && msgs[msgs.length - 1].length + 1 + b.length <= taille) msgs[msgs.length - 1] += `\n${b}`;
    else msgs.push(b);
  }
  return msgs;
}
const NOM_RESEAU = Object.freeze({ facebook: 'Facebook', instagram: 'Instagram', x: 'X' });
/**
 * UN message pour l'événement (précédé du visuel) : contrôles, puis les textes EXACTS de Facebook, Instagram et X, puis un bouton GO par réseau.
 * `ig` = identité de la proposition Instagram jointe (ou null). @returns {string[]} messages dans l'ordre d'envoi (le dernier porte les boutons)
 */
export function messagesProposition({ id8, c, comp, ident, expire_at, site, now, ig = null }) {
  const e = comp.entree;
  const fb = ident.canaux.facebook, x = ident.canaux.x, igc = ig?.canaux?.instagram ?? null;
  const src = (fb ?? x ?? igc).source;
  const age = ageJours(src.publie_le, now);
  const remplace = ident.remplace ?? [];
  const evenement = (ident.complementX ? '➕ <b>X seul</b> — Facebook et Instagram ont déjà été décidés pour cet événement ; seule la rédaction de X est proposée ici (format standard des prises de parole)\n' : '')
    + (remplace.length ? `🔁 <b>Remplace ${remplace.length > 1 ? 'les propositions' : 'la proposition'} ${remplace.map(esc).join(', ')}</b> (jamais décidée${remplace.length > 1 ? 's' : ''}, refermée${remplace.length > 1 ? 's' : ''} sans décision) — même événement, un seul message pour les réseaux\n` : '')
    + (ident.apport ? `🔁 <b>Reprend la proposition ${esc(ident.apport.reprend)}</b> (expirée sans GO) — apport documentaire : ${esc(libelleApport(ident.apport.source))}${ident.apport.fin ? ` ; fenêtre de l’événement jusqu’au ${jourFr(ident.apport.fin)}` : ''}\n` : '')
    + (ident.incertain ? '⚠️ <b>Renvoi</b> — un envoi précédent de cette proposition a été interrompu : si vous l’avez déjà reçue, ce message la remplace (mêmes boutons, une seule décision possible)\n' : '')
    + (c.type === 'new_case' ? 'Nouvelle affaire' : c.sous_type === 'acte' ? `Acte de procédure (événement validé) — statut judiciaire inchangé${comp.evt?.date ? ` (${jourFr(comp.evt.date)})` : ''}` : c.sous_type === 'fiche_temoignage' ? 'Parole d’un parent (mise à jour de fiche approuvée) — statut judiciaire inchangé' : c.sous_type === 'fiche_evolution' ? `Évolution de procédure (mise à jour de fiche approuvée) — statut judiciaire inchangé${comp.evt?.date ? ` (${jourFr(comp.evt.date)})` : ''}` : `Évolution judiciaire : ${esc(c.statut_avant ?? '?')} → ${esc(c.statut_apres)}${comp.evt?.date ? ` (${jourFr(comp.evt.date)})` : ''}`);
  const reserves = [...new Set([...['facebook', 'x'].flatMap((k) => comp.canaux[k]?.reserves ?? []), ...(ig?.affichage?.reserves ?? []),
    ...(ident.image?.alt ? gardesNoms(ident.image.alt).attention.map((a) => `texte alternatif : ${a}`) : [])])]
    .sort((a, b) => Number(/nom de personne possible/.test(b)) - Number(/nom de personne possible/.test(a)));   // un nom possible n'est jamais coupé par la limite de 500 caractères
  const bloques = CANAUX_RELAIS.filter((k) => !comp.canaux[k]?.ok && (!ident.complementX || k === 'x')).map((k) => `${NOM_RESEAU[k]} BLOQUÉ : ${esc((comp.canaux[k]?.motifs || []).join(' ; ').slice(0, 300))}`);
  const tete = `📣 <b>RELAIS SOCIAL — proposition</b> (${id8})\n<b>${esc(etablissementPublic(e) ?? 'établissement sans nom public')} — ${esc(e.commune)}</b>\n${evenement}\n`
    + `${ligneAngleActualite(c, ident)}\n`
    + `Source : ${esc(src.media)}, ${jourFr(src.publie_le)}${age != null ? ` (il y a ${Math.max(0, Math.floor(age))} j)` : ''} — ${esc(src.url)}\n`
    + (comp.priorite ? `${esc(comp.priorite.rang)}${comp.priorite.rang === 'P0' ? '' : ` (${esc(comp.priorite.rang === 'P1' ? 'selon l’apport' : 'ajout SNY')})`} · horloge : ${esc(horlogeDe(comp, now))}\n` : '')
    + `Fiche SNY : ${site}/affaires/${esc(c.case_id.toLowerCase())}/\n`
    + `Contrôles : T0 ✓ · fiche approuvée et servie (empreinte ${esc(comp.fiche_hash)}) ✓ · composeur ${esc('V4.1')} + vérificateur ✓ · ${comp.ajout ? `source lue ✓ · affaire ancienne : mise en ligne sur SNY depuis moins de ${FENETRE_SOURCE_JOURS} j ✓` : comp.exceptionFraicheur ? `source lue ✓ · ⚠️ EXCEPTION à la règle des ${FENETRE_SOURCE_JOURS} jours décidée par ${esc(comp.exceptionFraicheur.decide_par)} le ${esc(comp.exceptionFraicheur.le)}` : `source &lt; ${FENETRE_SOURCE_JOURS} j lue ✓`}${ident.image ? ` · visuel commun hébergé et relu (${ident.image.largeur}×${ident.image.hauteur}, ${Math.round(ident.image.octets / 1024)} Ko, empreinte ${esc(ident.image.sha256.slice(0, 12))}) ✓` : ''}`
    + (reserves.length ? `\n⚠️ Réserves : ${esc(reserves.join(' ; ').slice(0, 500))}` : '') + (bloques.length ? `\n🚫 ${bloques.join('\n🚫 ')}` : '');
  const blocs = [tete, '§LECTURE§'];
  if (fb) blocs.push(`<b>Facebook</b> (${[...fb.texte].length} car.)\n<pre>${esc(fb.texte)}</pre>`);
  if (fb && ident.premier_commentaire?.texte) blocs.push(`📝 <b>Premier commentaire à déposer après publication</b> (Facebook, à copier tel quel par le compte Sous nos yeux une fois le post vérifié ; épingler si possible — non publié par le circuit, hors GO)\n<pre>${esc(ident.premier_commentaire.texte)}</pre>`);
  if (igc) blocs.push(`<b>Instagram</b> (${[...igc.texte].length} car.)\n<pre>${esc(igc.texte)}</pre>`);
  if (x) blocs.push(`<b>X</b> (${poidsX(x.texte)}/280 car., comptage pondéré X : URL = 23)${/https:\/\/sousnosyeux\.org\//.test(x.texte) ? '' : '\nℹ️ Sans renvoi vers la fiche SNY : même « A suivre sur SNY » dépasse 280 (le visuel joint porte sousnosyeux.org).'}\n<pre>${esc(x.texte)}</pre>`);
  // MEILLEURE TENTATIVE X (jamais envoyée : X reste bloqué tant que la difficulté n'est pas levée) — l'éditeur voit le texte, son compte et la raison, pour arbitrer ou contre-proposer.
  const tx = comp.canaux?.x?.tentative;
  if (!x && tx) blocs.push(`<b>X — meilleure tentative, NON ENVOYABLE</b> (${tx.longueur}/280 car.${tx.longueur > 280 ? `, dépasse de ${tx.longueur - 280}` : ''}, comptage pondéré X)\n<pre>${esc(tx.texte)}</pre>`);
  if (ident.image) {
    const reseaux = [fb && 'Facebook', igc && 'Instagram', x && 'X'].filter(Boolean).join(' + ');
    const alt = ident.image.alt ? `Texte alternatif joint (${[...ident.image.alt].length} car.) : ${esc(ident.image.alt)}` : 'Texte alternatif : aucun (le contenu validé dépasse 1000 caractères)';
    const resume = ident.image.alt ? `Texte alternatif joint : ${[...ident.image.alt].length} car. (dérivé du visuel validé)` : alt;
    // Le texte alternatif n'est écrit en entier que s'il ne force pas un second message (les textes des posts, eux, ne sont jamais abrégés).
    // Avec la composition X (sny-v2) : deux visuels envoyés juste avant (légende de chaque photo : réseau, format, empreinte) ; l'adresse du visuel X est dans l'identité validée.
    const entete = ident.image_x
      ? `<b>Visuels</b> (ci-dessus, tels quels) : portrait ${[fb && 'Facebook', igc && 'Instagram'].filter(Boolean).join(' + ') || '—'}${x ? ` · paysage X ${ident.image_x.largeur}×${ident.image_x.hauteur}` : ''} : ${esc(ident.image.url)}\n`
      : `<b>Visuel commun</b> (envoyé juste avant ; joint tel quel aux posts ${reseaux}) : ${esc(ident.image.url)}\n`;
    blocs.push(entete + (blocs.join('\n').length + entete.length + alt.length + 450 <= TAILLE_MESSAGE ? alt : resume));
  }
  blocs.push(`Valable jusqu’au ${new Date(expire_at).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. Un bouton = SON réseau, CE texte, CE visuel (tout changement l’annule). Sans GO, rien n’est publié. Revérifié avant l’envoi, avec délai d’annulation.`);
  // La lecture éditoriale ne crée JAMAIS de message supplémentaire : complète si elle tient, sinon compacte, sinon retirée (une notification, comme avant).
  const sans = regrouper(blocs.filter((b) => b !== '§LECTURE§')).length;
  let msgs = null;
  for (const lec of [lectureEditoriale(comp), lectureEditoriale(comp, { compacte: true }), null]) {
    msgs = regrouper(blocs.map((b) => (b === '§LECTURE§' ? lec : b)));
    if (msgs.length <= sans) break;
  }
  // Les réserves sont abrégées en dernier recours (jamais les textes des posts, jamais les contrôles bloquants).
  return msgs.map((m) => (m.length > 4090 ? m.replace(/\n⚠️ Réserves : [^\n]*/, () => ligneReservesAbregee(reserves, esc)) : m));   // un nom possible reste visible
}
/** Un bouton GO par réseau proposé, sur une seule ligne ; pas de bouton « Refuser » : sans GO, rien n'est publié (la proposition expire) ; une expiration n'est pas un refus explicite — sa suite est fixée par relais-evenement.mjs. */
export function boutonsProposition(id8, canaux, igId8 = null) {
  const b = [];
  if (canaux.includes('facebook')) b.push({ text: 'GO Facebook', callback_data: `sny:SG:F:${id8}` });
  if (igId8) b.push({ text: 'GO Instagram', callback_data: `sny:SG:I:${igId8}` });
  if (canaux.includes('x')) b.push({ text: 'GO X', callback_data: `sny:SG:X:${id8}` });
  return { inline_keyboard: [b] };
}

// ---------------------------------------------------------------------
// DÉCISION HUMAINE (clic Telegram) : enregistrée UNE fois, jamais plus large que ce qui a été proposé.
// ---------------------------------------------------------------------
// `I` (GO Instagram) n'est valable QUE sur une proposition qui a proposé Instagram (relais-instagram.mjs) : le contrôle « canaux autorisés ⊂ canaux proposés » ci-dessous
// rend un GO X / Facebook sans effet sur Instagram et inversement. `R` (refuser) vaut pour la proposition cliquée, quel que soit son canal.
export const ACTIONS_SOCIALES = Object.freeze({ XF: { decision: 'GO_XF', canaux: ['x', 'facebook'] }, F: { decision: 'GO_F', canaux: ['facebook'] }, X: { decision: 'GO_X', canaux: ['x'] }, I: { decision: 'GO_I', canaux: ['instagram'] }, R: { decision: 'REFUS', canaux: [] } });
/**
 * Un clic = UN réseau. Chaque GO s'ajoute aux précédents sur la même proposition (GO Facebook puis GO X : les deux comptent) jusqu'à l'expiration ; un réseau sans GO n'est jamais publié.
 * `XF` et `R` ne sont plus proposés par les messages ; ils restent décodés pour les boutons des messages déjà envoyés.
 * @param {{port:object, action:string, cle:string, now:Date, actif:boolean}} a
 * @returns {Promise<{issue:'enregistree'|'double_clic'|'introuvable'|'bouton_invalide'|'expiree'|'inactif', proposition?:object, decision?:string}>}
 */
export async function enregistrerDecision({ port, action, cle, now, actif }) {
  const a = ACTIONS_SOCIALES[action];
  if (!a || !/^[0-9a-f]{8}$/.test(cle || '')) return { issue: 'bouton_invalide' };
  const p = await port.propositionParCle(cle);
  if (!p) return { issue: 'introuvable' };
  const dejaDit = { issue: 'double_clic', proposition: p, decision: p.decision };
  if (p.decision === 'REFUS' || p.decision === 'EXPIREE') return dejaDit;
  if (!a.canaux.length) return p.decision ? dejaDit : refuserAncien({ port, p, a, now });
  if (a.canaux.every((k) => (p.canaux_autorises || []).includes(k))) return dejaDit; // clic rejoué : ce réseau a déjà son GO
  if (p.resolution && p.resolution !== 'publie') return { issue: 'expiree', proposition: p }; // refermée sans décision, ou GO périmé (bloqué / obsolète)
  if (!actif) return { issue: 'inactif', proposition: p };
  if (a.canaux.some((k) => !(p.canaux_proposes || []).includes(k))) return { issue: 'bouton_invalide', proposition: p };
  if (dateOuNull(p.expire_at) && now.getTime() > dateOuNull(p.expire_at).getTime()) {
    if (!p.decision) await port.decider(p.proposal_id, { decision: 'EXPIREE', canaux: [], now, resolution: 'expiree' });
    return { issue: 'expiree', proposition: p };
  }
  const ok = await port.ajouterGo(p.proposal_id, { canaux: a.canaux, now });
  return ok ? { issue: 'enregistree', proposition: p, decision: a.decision } : { issue: 'double_clic', proposition: p };
}
async function refuserAncien({ port, p, a, now }) { // bouton « Refuser » d'un message envoyé avant la proposition unique
  if (p.resolution) return { issue: 'expiree', proposition: p };
  const ok = await port.decider(p.proposal_id, { decision: a.decision, canaux: [], now, resolution: 'refuse' });
  return ok ? { issue: 'enregistree', proposition: p, decision: a.decision } : { issue: 'double_clic', proposition: p };
}

// ---------------------------------------------------------------------
// PHASE 1 — PROPOSER : événements éligibles → UNE proposition Telegram chacun. Silence si rien d'éligible (aucune recherche historique pour « remplir »).
// ---------------------------------------------------------------------
/**
 * deps = { port, compo, activation:{actif,t0}, holds:Set, canauxConfigures:string[], envoyer:(texte, markup)=>Promise<number|null>, log, ecrire:boolean, ficheServie:(id)=>Promise<{status,hash}|null>, servi:(id)=>boolean }
 */
export async function proposerNouveautes(deps) {
  const { port, compo, activation, holds, canauxConfigures, envoyer, log, ecrire } = deps;
  const bilan = { candidats: 0, proposees: 0, bloquees: 0, envoyees: 0, nonEnvoyees: 0, qualifications: [] };
  deps.echecsEnvoi = 0;
  // Une matière = UNE qualification par passage (clé d'événement de base), quel que soit le chemin : c'est ce qui rend un silence explicable sans relire le code.
  const qualifier = (c, classe, motif, etape) => bilan.qualifications.push({ event_key: cleBase(c.event_key), case_id: c.case_id, type_event: c.type, sous_type: c.sous_type ?? null, classe, motif: motifsPublics(motif), etape });
  const envoyerSuivi = async (a) => { const ok = await envoyerProposition(a); if (ok) bilan.envoyees++; return ok; };
  if (!activation.actif) { log(`relais social inactif : ${activation.raisons.join(' ; ')}`); return bilan; }
  const now = compo.now;
  // Instagram rejoint le MÊME message (visuel + texte + bouton) quand son canal est actif et que l'événement est dans son périmètre ; sa décision et son envoi restent indépendants (relais-instagram.mjs).
  const igAct = deps.instagram ? verifierActivationInstagram({ activation, igRow: deps.instagram.igRow, now, canalConfigure: deps.instagram.canalConfigure }) : null;
  // RELANCE APRÈS ÉCHEC BUFFER (data/relais-relancer.json, décision de l'éditeur, 04/12 Saint-Aubin) : pour les canaux NOMMÉS dont la publication a échoué, l'échec est archivé
  // et une NOUVELLE proposition est faite (clé « <événement>#relance:1 »), recomposée avec les règles du jour, sur ces seuls canaux — un canal déjà publié n'est jamais repris.
  // Elle attend un nouveau GO, comme toute proposition.
  if (ecrire && deps.relancer?.size) {
    for (const [k, r] of deps.relancer) {
      for (const canal of r.canaux) if (await port.archiverEchec?.(k, canal)) log(`· relance ${k} [${canal}] : échec archivé, nouvelle proposition possible`);
      if (r.canaux.includes('instagram')) await port.marquerRelanceInstagram?.(k);
    }
  }
  const candidats = await port.candidats(activation.t0);
  bilan.candidats = candidats.length;
  // PAUSE ÉDITORIALE (data/social-pauses.json, heure de Paris) : aucune proposition ce jour-là. La matière reste qualifiée « en attente » et sera réévaluée à la reprise
  // (fraîcheur habituelle) — rien de ce qui est trouvé pendant la pause n'est perdu, rien n'est reproposé automatiquement s'il a expiré entre-temps.
  if (estJourDePause(now, deps.pauses)) {
    for (const c of candidats) { c.event_key = c.type === 'new_case' ? cleEvenement('new_case', c.case_id) : cleEvenement('case_update', c.case_id, c.statut_apres); qualifier(c, 'attente', MOTIF_PAUSE, 'pause'); }
    log(`pause éditoriale : ${candidats.length} candidat(s) en attente, aucune proposition aujourd’hui`);
    return bilan;
  }
  for (const c of candidats) {
    c.event_key = c.type === 'new_case' ? cleEvenement('new_case', c.case_id) : cleEvenement('case_update', c.case_id, c.statut_apres);
    const relanceListe = deps.relancer?.get(c.event_key) ?? null;
    // Relance : la proposition d'origine (décidée) est ignorée, la proposition de relance la remplace ; une seule relance par événement.
    let prop = await port.propositionParEvenement(relanceListe ? `${c.event_key}#relance:1` : c.event_key);
    // REPROPOSITION CIBLÉE (data/relais-reproposer.json) : toutes les propositions OUVERTES d'un événement NOMMÉ (X / Facebook et Instagram, jamais décidées) sont REMPLACÉES par une seule proposition commune
    // (clé « <événement>#commun:<id> »). Aucune décision n'est enregistrée sur les anciennes (elles sont seulement refermées) ; si une décision existe déjà sur cet événement, rien n'est reproposé.
    let cleProp = relanceListe ? `${c.event_key}#relance:1` : c.event_key, anterieures = [];
    // REPRISE APRÈS GO PÉRIMÉ (05/12, FR-2026-0005 : GO du 05/12 sur une proposition du 03/12 dont le texte avait changé depuis) : le message « GO non exécuté » promet une
    // nouvelle proposition si l'événement reste éligible — elle est faite ici, recomposée (clé « <événement>#reprise:<proposition périmée> »), sur les seuls réseaux pas encore
    // publiés, et attend un NOUVEAU GO. Une reprise par proposition périmée : sans nouveau GO, aucune boucle.
    let reprise = false;
    // Même reprise pour une proposition EXPIRÉE SANS NOTIFICATION (10/12/2026) : elle n'a jamais été vue par l'éditeur, son expiration n'est pas un refus.
    if (!relanceListe && prop?.decision && RE_REPRISE.test(prop.resolution ?? '')) {
      const chaine = (await port.propositionsDeEvenement(c.event_key)).filter((p) => p.event_key === c.event_key || p.event_key.startsWith(`${c.event_key}#reprise:`));
      const der = chaine[chaine.length - 1];
      if (der.decision && RE_REPRISE.test(der.resolution ?? '')) { cleProp = `${c.event_key}#reprise:${String(der.proposal_id).slice(0, 8)}`; prop = null; reprise = true; }
      else prop = der;   // dernière reprise : ouverte (renvoyée si son message n'est pas parti) ou décidée
    }
    // UN ÉVÉNEMENT, UNE FENÊTRE (doctrine du 30/12, drapeau) : une expiration NOTIFIÉE n'est plus une fin définitive pour X / Facebook, mais seul un APPORT DOCUMENTAIRE
    // SUBSTANTIEL, dans la fenêtre encore ouverte de l'événement, rouvre le circuit (clé « <événement>#apport:<proposition expirée> ») ; tout autre changement : silence.
    let apport = null;
    if (!relanceListe && !reprise && prop && unEvenementActif(compo)) {
      const chaine = (await port.propositionsDeEvenement(c.event_key)).filter((p) => p.event_key === c.event_key || /^#(?:reprise|apport|commun):/.test(p.event_key.slice(c.event_key.length)));
      const der = chaine[chaine.length - 1] ?? prop;
      if (der.decision && RE_REPRISE.test(der.resolution ?? '')) { cleProp = `${c.event_key}#reprise:${String(der.proposal_id).slice(0, 8)}`; prop = null; reprise = true; }
      else if (expireeNotifiee(der)) {
        const d = decisionApresExpiration({ expiree: der, premiere: chaine[0] ?? prop, comp: composerEvenement(c, compo), now });
        if (!d.ok) { const k = classerMotifs([d.motif]); log(`· ${c.type} ${c.case_id} : SILENCE [${k}] — ${motifsPublics(d.motif)}`); qualifier(c, k, d.motif, 'deduplication'); continue; }
        cleProp = `${c.event_key}#apport:${d.reprend}`; prop = null; reprise = true; apport = { ...d, textes: { x: der.texte_x ?? null, facebook: der.texte_facebook ?? null } };
      } else prop = der;
    }
    const relance = relanceListe || reprise;
    // Canaux réellement libres : aucun post publié ou en cours sur ce réseau pour cet événement (un échec archivé ne compte pas).
    const libres = [];
    if (relanceListe) for (const k of relanceListe.canaux) if (!(await deps.ledger?.lire(c.event_key, k))) libres.push(k);
    if (reprise) {
      const occupes = new Set((await port.diffusionsDeAffaire(c.case_id, new Date(0))).filter((l) => cleBase(l.event_key) === c.event_key && !['annule', 'echec'].includes(l.etat)).map((l) => l.canal));
      for (const k of [...CANAUX_RELAIS, 'instagram']) if (!occupes.has(k)) libres.push(k);
    }
    if (relance && !libres.length) { log(`· ${reprise ? 'reprise' : 'relance'} ${c.case_id} : aucun canal libre (déjà publié ou en cours) — rien à reproposer`); qualifier(c, 'dedupliquee', 'déjà publié ou en cours sur tous les réseaux', 'deduplication'); continue; }
    if (!relance && deps.reproposer?.has(c.event_key)) {
      const rows = await port.propositionsDeEvenement(c.event_key);
      // Proposition commune déjà faite (remplaçante, ou proposition d'origine) : on ne la refait pas ; on la renvoie si elle n'est pas partie, et on propose X seul s'il n'était pas publiable à l'époque.
      // Une proposition d'ORIGINE encore ouverte et jamais décidée n'est pas « déjà la commune » : nommer l'événement ici, c'est demander de la REMPLACER (15/12/2026, FR-2026-0154 :
      // depuis que toute proposition porte le drapeau « commun », la liste ne remplaçait plus rien). Une remplaçante (#commun:) n'est jamais remplacée à son tour : pas de boucle.
      const ouverteJamaisDecidee = (p) => !p.decision && !p.resolution && new Date(p.expire_at) > now;
      const commune = rows.find((p) => p.event_key.startsWith(`${c.event_key}#commun:`)) ?? rows.find((p) => p.identite?.commun && !/#(instagram|x):/.test(p.event_key) && !ouverteJamaisDecidee(p));
      if (commune) {
        const ok = ecrire && aEnvoyer(commune, now) && await envoyerSuivi({ prop: commune, deps, c: { ...c, event_key: commune.event_key } });
        if (ecrire) bilan.envoyees += await proposerXSeul({ c, rows, deps });
        qualifier(c, 'proposee', ok ? 'notifiée sur Telegram' : etatNotification(commune), 'notification'); continue;
      }
      if (!rows.some((p) => p.decision && p.decision !== 'EXPIREE')) {
        anterieures = rows.filter((p) => !p.decision && !p.resolution && new Date(p.expire_at) > now);
        if (anterieures.length) cleProp = `${c.event_key}#commun:${String(anterieures[0].proposal_id).slice(0, 8)}`;
      }
    }
    // Proposition déjà créée : on ne la recrée jamais ; on ne fait qu'envoyer le message si l'envoi n'a pas eu lieu (reprise après panne).
    // Un identifiant -1 (réclamation) est aussi présenté à reclamerEnvoi : seule une réclamation ABANDONNÉE (> 30 min) est reprise, avec un renvoi qui dit l'incertitude.
    if (prop && !anterieures.length) {
      const ok = ecrire && aEnvoyer(prop, now) && await envoyerSuivi({ prop, deps, c });
      const etat = ok ? 'notifiée sur Telegram' : etatNotification(prop);
      log(`· ${c.type} ${c.case_id} : déjà proposé (${String(prop.proposal_id).slice(0, 8)}) — ${etat}`);
      qualifier(c, 'proposee', etat, 'notification');
      continue;
    }
    const cc = { ...c, event_key: cleProp };
    const exclus = await port.exclusionsDe(c.event_key);
    const ctx = { t0: activation.t0, now, holds, entree: compo.cases.get(c.case_id) ?? null, ficheHash: compo.ev.fiches_approuvees?.[c.case_id]?.hash ?? null, dossierCourant: compo.dossierFiche?.(c.case_id)?.d ?? null,
      // Relance : le journal de l'événement contient la publication réussie des autres canaux (X) — seuls les canaux libres sont proposés (contrôle ci-dessus et ci-dessous).
      servi: deps.servi(c.case_id), ficheServie: await deps.ficheServie(c.case_id), proposition: false, ledger: relance ? false : await port.ledgerDe(c.event_key), exclusions: exclus };
    const v = evaluerCandidat(c, ctx);
    if (!v.ok) { const k = classerMotifs(v.raisons); bilan.bloquees++; log(`· ${c.type} ${c.case_id} : SILENCE [${k}] — ${v.raisons.join(' ; ')}`); qualifier(c, k, v.raisons.join(' ; '), 'qualification'); continue; }
    const comp = composerEvenement(c, compo);
    for (const k of CANAUX_RELAIS) {
      if (exclus.has(k) && comp.canaux[k]?.ok) comp.canaux[k] = { ok: false, motifs: ['publication déjà faite hors circuit sur ce canal (exclusion définitive)'] };
      if (comp.canaux[k]?.ok && !canauxConfigures.includes(k)) comp.canaux[k] = { ok: false, motifs: ['canal non configuré'] };
      if (comp.canaux[k]?.ok && await port.empreinteTexteExclue(k, empreinteTexte(comp.canaux[k].texte))) comp.canaux[k] = { ok: false, motifs: ['texte identique à une publication déjà faite (exclusion)'] };
    }
    let proposables = CANAUX_RELAIS.filter((k) => comp.canaux[k]?.ok && (!relance || libres.includes(k)));
    if (relance) for (const k of CANAUX_RELAIS) if (!libres.includes(k) && comp.canaux[k]?.ok) comp.canaux[k] = { ok: false, motifs: ['hors relance (déjà publié ou non relancé)'] };
    if (apport && proposables.length && proposables.every((k) => comp.canaux[k].texte === apport.textes[k])) {
      for (const k of proposables) comp.canaux[k] = sansVisuel(comp.canaux[k], k, ['événement déjà proposé : l’apport documentaire ne change pas les textes — jamais reproposé à l’identique']);
      proposables = [];
    }
    if (proposables.length) proposables = await appliquerPareFeu({ c: cc, comp, canaux: proposables, port, now });
    let visuel = null;
    if (proposables.length) {
      visuel = await visuelPartage({ c, compo, imageDeps: deps.image, ecrire, existantes: imagesDeProps(await port.propositionsDeEvenement(c.event_key)) });
      if (!visuel.ok) { for (const k of proposables) comp.canaux[k] = sansVisuel(comp.canaux[k], k, visuel.motifs); proposables = []; }
    }
    if (!proposables.length) {
      const k = classerCanaux(CANAUX_RELAIS.map((x) => comp.canaux[x]?.motifs || ['composition impossible']));
      const etape = visuel && !visuel.ok ? 'visuel' : CANAUX_RELAIS.some((x) => (comp.canaux[x]?.motifs || []).some((m) => /^pare-feu/.test(m))) ? 'pare-feu' : 'composition';
      bilan.bloquees++; log(`· ${c.type} ${c.case_id} : SILENCE [${k}] — aucun canal publiable : ${CANAUX_RELAIS.map((x) => `${x}: ${motifsPublics((comp.canaux[x]?.motifs || []).join(' ; '))}`).join(' | ')}`);
      qualifier(c, k, CANAUX_RELAIS.map((x) => `${x}: ${(comp.canaux[x]?.motifs || []).join(' ; ')}`).join(' | '), etape); continue;
    }
    // Instagram dans le même message : mêmes contrôles que son passage autonome (point de départ, décisions, pare-feu, légende, visuel). Une panne ici n'empêche jamais X / Facebook.
    let igJoint = null;
    if (ecrire && visuel?.image && igAct?.actif && (!relance || libres.includes('instagram')) && dansPerimetreInstagram(c, igAct, deps.instagram.amorcage).ok) {
      try {
        const ex = await examinerInstagram({ c, base: c.event_key, deps: { ...deps, amorcage: deps.instagram.amorcage }, act: igAct, rejouer: anterieures.length > 0, ignorer: new Set(anterieures.map((a) => a.proposal_id)) });
        if (ex.etat === 'ok') igJoint = ex; else if (ex.etat === 'silence') log(`· instagram ${c.type} ${c.case_id} : SILENCE — ${motifsPublics(ex.motif)}`);
      } catch (e) { log(`· instagram ${c.type} ${c.case_id} : erreur technique isolée (${motifsPublics(e.message).slice(0, 80)})`); }
    }
    const ident = identiteDe(cc, comp, visuel);
    if (anterieures.length) ident.remplace = anterieures.map((a) => String(a.proposal_id).slice(0, 8));
    if (apport) ident.apport = { reprend: apport.reprend, source: apport.apport, fin: apport.fin ? apport.fin.toISOString() : null };
    ident.commun = true;
    log(`· ${c.type} ${c.case_id} : ÉLIGIBLE${anterieures.length ? ' (remplace des propositions antérieures)' : ''} (${[...proposables, ...(igJoint ? ['instagram'] : [])].join(' + ')})${ecrire ? '' : ' — plan, rien enregistré ni envoyé'}`);
    if (!ecrire) { qualifier(c, 'eligible', `éligible : ${proposables.join(' + ')}`, 'proposition'); continue; }
    const expire_at = new Date(now.getTime() + VALIDITE_PROPOSITION_H * HEURE);
    const cree = await port.creerProposition({ event_key: cleProp, case_id: c.case_id, type_event: c.type, identite: ident, texte_x: ident.canaux.x?.texte ?? null, texte_facebook: ident.canaux.facebook?.texte ?? null,
      canaux_proposes: proposables, empreinte_x: ident.canaux.x?.empreinte ?? null, empreinte_facebook: ident.canaux.facebook?.empreinte ?? null, expire_at });
    if (!cree) { qualifier(c, 'proposee', 'créée par un passage concurrent', 'proposition'); continue; } // un autre passage vient de la créer
    let igProp = null;
    if (igJoint) { try { igProp = await creerPropositionInstagram({ c, base: c.event_key, ex: igJoint, image: visuel.image, deps, expire_at, commun: true, cle: anterieures.length ? `${cleInstagramDe(c.event_key, igJoint.contenu)}-${String(anterieures[0].proposal_id).slice(0, 4)}` : null }); } catch (e) { log(`· instagram ${c.type} ${c.case_id} : proposition non créée (${motifsPublics(e.message).slice(0, 80)})`); } }
    for (const a of anterieures) await port.resoudre(a.proposal_id, 'remplacee: proposition antérieure, reproposée dans le message commun (aucune décision enregistrée)');
    bilan.proposees++;
    const ok = await envoyerSuivi({ prop: cree, deps, c: cc, comp, ident, igProp });
    qualifier(c, 'proposee', ok ? 'notifiée sur Telegram' : 'créée, notification Telegram en échec (nouvel essai au prochain passage)', 'notification');
  }
  bilan.nonEnvoyees = deps.echecsEnvoi;
  log(`${bilan.candidats} candidat(s) après T0, ${bilan.proposees} proposition(s) créée(s), ${bilan.bloquees} silence(s)${bilan.nonEnvoyees ? `, ${bilan.nonEnvoyees} notification(s) en échec` : ''}`);
  return bilan;
}

/**
 * X SEUL pour un événement NOMMÉ (data/relais-reproposer.json) dont la proposition commune est déjà partie SANS X (X n'était pas publiable). Quand sa rédaction le devient (format standard), UNE proposition
 * « X seul » est faite, avec le même visuel. Mêmes contrôles qu'une proposition ordinaire ; jamais si X a déjà une proposition, une ligne de journal ou une exclusion. @returns {Promise<number>} messages envoyés
 */
async function proposerXSeul({ c, rows, deps }) {
  const { port, compo, activation, holds, canauxConfigures, log, ledger } = deps;
  const now = compo.now;
  if (rows.some((p) => (p.canaux_proposes || []).includes('x')) || await ledger.lire(c.event_key, 'x') || !canauxConfigures.includes('x')) return 0;
  const exclus = await port.exclusionsDe(c.event_key);
  if (exclus.has('x')) return 0;
  const v = evaluerCandidat(c, { t0: activation.t0, now, holds, entree: compo.cases.get(c.case_id) ?? null, ficheHash: compo.ev.fiches_approuvees?.[c.case_id]?.hash ?? null, dossierCourant: compo.dossierFiche?.(c.case_id)?.d ?? null,
    servi: deps.servi(c.case_id), ficheServie: await deps.ficheServie(c.case_id), proposition: false, ledger: false, exclusions: exclus });
  if (!v.ok) { log(`· X seul ${c.case_id} : SILENCE — ${motifsPublics(v.raisons.join(' ; '))}`); return 0; }
  const comp = composerEvenement(c, compo);
  if (!comp.canaux.x?.ok) { log(`· X seul ${c.case_id} : SILENCE — ${motifsPublics((comp.canaux.x?.motifs || []).join(' ; '))}`); return 0; }
  if (await port.empreinteTexteExclue('x', empreinteTexte(comp.canaux.x.texte))) return 0;
  const cle = `${c.event_key}#x:${empreinteTexte(comp.canaux.x.texte).slice(0, 8)}`;
  const cc = { ...c, event_key: cle };
  if (!(await appliquerPareFeu({ c: cc, comp, canaux: ['x'], port, now })).length) { log(`· X seul ${c.case_id} : SILENCE — ${motifsPublics((comp.canaux.x?.motifs || []).join(' ; '))}`); return 0; }
  const visuel = await visuelPartage({ c, compo, imageDeps: deps.image, ecrire: true, existantes: imagesDeProps(rows) });
  if (!visuel.ok) { log(`· X seul ${c.case_id} : SILENCE — ${motifsPublics(visuel.motifs.join(' ; '))}`); return 0; }
  const ident = identiteDe(cc, comp, visuel);
  ident.canaux = { x: ident.canaux.x };
  ident.complementX = true;
  log(`· X seul ${c.case_id} : rédaction X devenue publiable ⇒ proposition X seul (Facebook et Instagram déjà décidés)`);
  const cree = await port.creerProposition({ event_key: cle, case_id: c.case_id, type_event: c.type, identite: ident, texte_x: ident.canaux.x.texte, texte_facebook: null, canaux_proposes: ['x'],
    empreinte_x: ident.canaux.x.empreinte, empreinte_facebook: null, expire_at: new Date(now.getTime() + VALIDITE_PROPOSITION_H * HEURE) });
  return cree && await envoyerProposition({ prop: cree, deps, c: cc, comp, ident }) ? 1 : 0;
}

async function envoyerProposition({ prop, deps, c, comp = null, ident = null, igProp = null }) {
  const { port, compo, envoyer, log } = deps;
  const id8 = String(prop.proposal_id).slice(0, 8);
  const reconstruit = ident ?? prop.identite;
  const cp = comp ?? composerEvenement(c, compo);
  // Reprise après panne : l'Instagram créé avec cette proposition, s'il attend toujours son message, repart dans le MÊME message.
  if (!igProp) igProp = (await port.propositionsInstagramDeEvenement(cleBase(prop.event_key))).find((p) => p.identite?.commun && !p.decision && !p.resolution && p.telegram_message_id == null && new Date(p.expire_at) > compo.now) ?? null;
  // Le message reprend le texte ENREGISTRÉ (celui du GO), pas une recomposition éventuellement différente.
  const rec = await port.reclamerEnvoi(prop.proposal_id);
  if (!rec) return false;
  if (igProp && !(await port.reclamerEnvoi(igProp.proposal_id))) igProp = null;
  // Réclamation abandonnée reprise : le premier envoi a PEUT-ÊTRE atteint Telegram — le message le dit (jamais de doublon silencieux).
  const incertain = !!rec?.incertain;
  const messages = messagesProposition({ id8, c, comp: cp, ident: incertain ? { ...reconstruit, incertain: true } : reconstruit, expire_at: prop.expire_at, site: compo.site, now: compo.now, ig: igProp?.identite ?? null });
  try {
    // Le visuel EXACT (celui qui sera joint aux posts) : Telegram le télécharge à l'adresse publique, preuve de plus qu'elle est servie.
    if (reconstruit?.image?.url) {
      if (!deps.envoyerPhoto) throw new Error('envoi du visuel impossible');
      await deps.envoyerPhoto(reconstruit.image.url, `Visuel ${reconstruit.image_x ? 'Facebook + Instagram' : 'commun'} — ${reconstruit.image.largeur}×${reconstruit.image.hauteur}, empreinte ${reconstruit.image.sha256.slice(0, 12)}`);
      if (reconstruit.image_x?.url) await deps.envoyerPhoto(reconstruit.image_x.url, `Visuel X (composition paysage propre) — ${reconstruit.image_x.largeur}×${reconstruit.image_x.hauteur}, empreinte ${reconstruit.image_x.sha256.slice(0, 12)}`);
    }
    const boutons = boutonsProposition(id8, prop.canaux_proposes, igProp ? String(igProp.proposal_id).slice(0, 8) : null);
    let mid = null;
    for (const [i, m] of messages.entries()) mid = await envoyer(m, i === messages.length - 1 ? boutons : undefined);
    await port.noterEnvoi(prop.proposal_id, mid);
    if (igProp) await port.noterEnvoi(igProp.proposal_id, mid);
    log(`· proposition ${id8} (${c.case_id}) envoyée sur Telegram${igProp ? ' (avec Instagram)' : ''}${incertain ? ' — renvoi après réclamation abandonnée' : ''}`);
    return true;
  } catch (e) {
    await port.libererEnvoi(prop.proposal_id);
    if (igProp) await port.libererEnvoi(igProp.proposal_id);
    deps.echecsEnvoi = (deps.echecsEnvoi ?? 0) + 1;
    log(`· proposition ${id8} : envoi Telegram impossible (${String(e.message).slice(0, 80)}) — nouvel essai au prochain passage`);
    return false;
  }
}

// ---------------------------------------------------------------------
// PHASE 2 — PUBLIER : uniquement les propositions dotées d'un GO social, après recontrôle de l'éligibilité ET de l'identité.
// ---------------------------------------------------------------------
/**
 * deps (en plus de proposerNouveautes) = { buffer, ledger, channelIds:{x,facebook}, delaiMin, alerter:(texte)=>Promise }
 */
/**
 * Referme les propositions expirées sans décision. Trois expirations distinctes (10/12/2026) : notifiée et laissée sans GO (silence de l'éditeur) ; envoyée sans
 * identifiant confirmé (-2) ; JAMAIS notifiée (null / -1) — cette dernière n'est pas un refus : alerte, et reprise possible au passage suivant si l'événement
 * reste éligible (fraîcheur et contrôles inchangés, aucune exception).
 */
export async function refermerExpirees({ port, now, log, alerter }) {
  const r = { expirees: 0, nonNotifiees: 0 };
  for (const p of await port.propositionsExpirees(now)) {
    const t = tmidDe(p), id8 = String(p.proposal_id).slice(0, 8);
    const resolution = t > 0 ? 'expiree' : t === -2 ? 'expiree: notification non confirmée' : RESOLUTION_NON_NOTIFIEE;
    if (!(await port.decider(p.proposal_id, { decision: 'EXPIREE', canaux: [], now, resolution }))) continue; // déjà refermée par l'autre passage
    r.expirees++;
    if (t > 0) { log(`· proposition ${id8} expirée sans GO : aucun envoi`); continue; }
    r.nonNotifiees++;
    log(`· proposition ${id8} (${p.case_id}) expirée — ${resolution} : aucun envoi${t === -2 ? '' : ', reprise possible au prochain passage'}`);
    if (alerter) { try { await alerter(`⚠️ Relais social : la proposition ${id8} (${p.case_id}) a expiré sans notification Telegram confirmée. ${t === -2 ? 'Vérifier le fil Telegram.' : 'Elle sera reproposée si elle reste éligible.'}`); } catch { /* alerte non bloquante */ } }
  }
  return r;
}

export async function publierDecisions(deps) {
  const { port, compo, activation, holds, canauxConfigures, log, ecrire, buffer, ledger, channelIds, delaiMin = 15, alerter } = deps;
  const bilan = { go: 0, publiees: 0, obsoletes: 0, bloquees: 0, expirees: 0 };
  if (!activation.actif || !ecrire) return bilan;
  const now = compo.now;
  // Silence = zéro publication : une proposition sans décision et expirée est refermée, jamais publiée.
  const ex = await refermerExpirees({ port, now, log, alerter });
  bilan.expirees += ex.expirees; bilan.expireesNonNotifiees = ex.nonNotifiees;
  const aTraiter = await port.propositionsAvecGo();
  if (!aTraiter.length) return bilan;
  // PAUSE ÉDITORIALE : aucun GO exécuté un jour de pause (ni publication programmée qui y tomberait) ; il attend la reprise.
  if (estJourDePause(now, deps.pauses) || estJourDePause(new Date(now.getTime() + delaiMin * 6e4), deps.pauses)) { log(`pause éditoriale : ${aTraiter.length} GO en attente de la reprise, aucune publication`); bilan.enPause = aTraiter.length; return bilan; }
  const candidats = await port.candidats(activation.t0);
  for (const p of aTraiter) {
    bilan.go++;
    const id8 = String(p.proposal_id).slice(0, 8);
    // Un GO donné AVANT une pause n'est pas invalidé par elle : il passe le recontrôle COMPLET ci-dessous, comme tout GO (arbitrage du 26/12/2026).
    if (p.decided_at && pauseEntre(p.decided_at, now, deps.pauses)) log(`· proposition ${id8} : ${NOTE_GO_PAUSE}`);
    const autorises = (p.canaux_autorises || []).filter((k) => CANAUX_RELAIS.includes(k) && p.canaux_proposes.includes(k));
    const dejaCrees = [];
    for (const k of autorises) { const l = await ledger.lire(p.event_key, k); if (l && l.etat !== 'reserve') dejaCrees.push(k); } // une ligne « reserve » = réponse incertaine : réconciliée par diffuserCanal, après recontrôle
    const aCreer = autorises.filter((k) => !dejaCrees.includes(k));
    let bloque = null;
    if (aCreer.length) {
      // Recontrôle COMPLET : même événement, mêmes horodatages, page servie, source récente, composition et empreinte identiques.
      const c = candidats.find((x) => (x.type === 'new_case' ? cleEvenement('new_case', x.case_id) : cleEvenement('case_update', x.case_id, x.statut_apres)) === cleBase(p.event_key));
      if (!c) bloque = 'obsolete: événement introuvable ou modifié depuis la proposition';
      else {
        c.event_key = p.event_key; // clé de la PROPOSITION (celle d'un complément porte son suffixe : elle entre dans l'empreinte)
        const v = evaluerCandidat(c, { t0: activation.t0, now, holds, entree: compo.cases.get(c.case_id) ?? null, ficheHash: compo.ev.fiches_approuvees?.[c.case_id]?.hash ?? null, dossierCourant: compo.dossierFiche?.(c.case_id)?.d ?? null,
          servi: deps.servi(c.case_id), ficheServie: await deps.ficheServie(c.case_id), proposition: false, ledger: false, exclusions: await port.exclusionsDe(cleBase(p.event_key)) });
        if (!v.ok) bloque = `bloque: ${v.raisons.join(' ; ')}`;
        else {
          const comp = composerEvenement(c, compo);
          const stock = p.identite?.image;
          const stockX = p.identite?.image_x ?? null;
          const rv = await recontroleVisuel({ c, compo, stock, stockX, imageDeps: deps.image });
          const ident = identiteDe(c, comp, rv.motif ? null : { image: rv.image, image_x: rv.image_x ?? null, spec_hash: stock.spec_hash, spec_x_hash: stockX?.spec_hash ?? null, gabarit: stock.gabarit, alt: stock.alt });
          const exclus = await port.exclusionsDe(cleBase(p.event_key));
          const pfDiffusions = rv.motif ? [] : await port.diffusionsDeAffaire(c.case_id, new Date(now.getTime() - 36 * HEURE));
          const pf = rv.motif ? [] : aCreer.flatMap((k) => controlerPareFeu({ event_key: p.event_key, canal: k, diffusions: pfDiffusions, now }));
          if (rv.motif) bloque = rv.motif;
          else if (pf.length) bloque = `bloque: ${[...new Set(pf)].join(' ; ')}`;
          else for (const k of aCreer) {
            if (exclus.has(k)) bloque = `bloque: publication déjà faite hors circuit sur ${k}`;
            else if (!canauxConfigures.includes(k) || !channelIds[k]) bloque = `bloque: canal ${k} non configuré`;
            else if (!comp.canaux[k]?.ok) bloque = `bloque: ${k} n’est plus publiable (${(comp.canaux[k]?.motifs || []).join(' ; ').slice(0, 200)})`;
            else if (ident.canaux[k].empreinte !== (k === 'x' ? p.empreinte_x : p.empreinte_facebook) || ident.canaux[k].texte !== (k === 'x' ? p.texte_x : p.texte_facebook)) bloque = `obsolete: l’ensemble validé (affaire, événement, version approuvée, sources, texte, URLs) a changé pour ${k}`;
            if (bloque) break;
          }
        }
      }
    }
    if (bloque) {
      // Un GO périmé n'autorise rien : ni ce canal ni l'autre (le GO portait sur UN ensemble).
      await port.resoudre(p.proposal_id, bloque);
      if (bloque.startsWith('obsolete')) bilan.obsoletes++; else bilan.bloquees++;
      await alerter(`🛑 <b>GO social non exécuté</b> (${id8}) : ${esc(bloque.replace(/^(obsolete|bloque): /, ''))}. Aucune publication. Le GO donné ne vaut plus ; une nouvelle proposition sera faite si l’événement reste éligible.`);
      log(`· proposition ${id8} : ${motifsPublics(bloque)}`);
      continue;
    }
    let incertain = false;
    for (const k of aCreer) {
      const texte = k === 'x' ? p.texte_x : p.texte_facebook;
      try {
        const r = await diffuserCanal({ ev: { event_key: p.event_key, type: p.type_event, case_id: p.case_id }, canal: k, texte, channelId: channelIds[k], imageUrl: (k === 'x' ? p.identite?.image_x?.url : null) ?? p.identite?.image?.url ?? null, altText: (k === 'x' ? p.identite?.image_x?.alt : null) ?? p.identite?.image?.alt ?? null, lien: p.identite?.liens?.[k] ?? null, ledger, buffer, now, delaiMin, alerter });
        log(`· proposition ${id8} [${k}] : ${r.action}${r.etat ? ` (${r.etat})` : ''}`);
        if (r.action === 'echec') await alerter(`⚠️ <b>Diffusion sociale refusée par Buffer</b> (${k}, ${id8}) : ${esc(r.erreur)}`);
        if (['incertain', 'attente'].includes(r.action)) incertain = true;
      } catch (e) { incertain = true; log(`· proposition ${id8} [${k}] : erreur technique isolée (${String(e.message).slice(0, 80)})`); }
    }
    const lignes = [];
    for (const k of autorises) lignes.push(await ledger.lire(p.event_key, k));
    const tout = lignes.every((l) => l && l.etat !== 'reserve');
    if (!incertain && tout) { await port.resoudre(p.proposal_id, 'publie'); bilan.publiees++; }
    if (tout && !p.notif_programme_at) {
      await port.noterNotif(p.proposal_id, 'programme');
      await alerter(`🕒 <b>Publication programmée</b> (${id8}) : ${(aCreer.length ? aCreer : autorises).map((k) => (k === 'x' ? 'X' : 'Facebook')).join(' + ')}, envoi dans ~${delaiMin} min. Annulable avant l’envoi si la fiche est retirée ; sinon, aucune action requise.`);
    }
  }
  return bilan;
}

/** Après suivi du journal : une confirmation unique, avec les permaliens disponibles, quand chaque canal autorisé est parti. */
export async function confirmerPublications({ port, ledger, alerter }) {
  let n = 0;
  for (const p of await port.propositionsAConfirmer()) {
    const lignes = [];
    for (const k of p.canaux_autorises || []) lignes.push(await ledger.lire(p.event_key, k));
    if (!lignes.length || !lignes.every((l) => l && ['envoye', 'verifie'].includes(l.etat))) continue;
    await port.noterNotif(p.proposal_id, 'publie');
    await alerter(`📣 <b>Publié</b> (${String(p.proposal_id).slice(0, 8)}) :\n${lignes.map((l) => `• ${NOM_RESEAU[l.canal] ?? l.canal} : ${l.permalien ? esc(l.permalien) : 'envoyé (permalien non encore disponible)'}`).join('\n')}`);
    n++;
  }
  return n;
}

// ---------------------------------------------------------------------
// SUIVI ET RETRAITS des lignes ouvertes du journal (Buffer) : annulation avant envoi si la fiche est retirée, alerte prioritaire si déjà publié.
// ---------------------------------------------------------------------
import { suivreLigne, retirerLigne, reconcilierSansCreer } from './diffusion-flux.mjs';
export async function suivreEtRetirer({ port, compo, holds, buffer, ledger, channelIds, alerter, log }) {
  let erreurs = 0;
  const now = compo.now;
  const ouvertes = await port.lignesOuvertes();
  const etats = new Map((await port.etatsAffaires([...new Set(ouvertes.map((r) => r.case_id))])).map((e) => [e.case_id, e]));
  for (const row of ouvertes) {
    try {
      const e = etats.get(row.case_id);
      // Contenu de fond (« Après les annonces », relais-fond.mjs) : il ne dépend d'aucune fiche affaire — jamais retiré pour une raison d'affaire, suivi normalement.
      const motif = row.type_event === 'fond' ? null : !e || e.ps !== 'publiée' ? 'affaire retirée' : e.retire ? 'revue « retirer »' : holds.has(row.case_id) ? 'HOLD de publication' : !compo.cases.has(row.case_id) ? 'absente de l’artefact public' : null;
      if (motif) { const r = await retirerLigne({ row, motif, channelId: channelIds[row.canal], ledger, buffer, alerter }); log(`· retrait ${row.case_id} [${row.canal}] : ${r.action}`); continue; }
      if (row.etat === 'reserve') { const r = await reconcilierSansCreer({ row, channelId: channelIds[row.canal], ledger, buffer, now, alerter }); log(`· réconciliation ${row.case_id} [${row.canal}] : ${r.action}`); continue; }
      if (row.etat !== 'verifie') { const r = await suivreLigne({ row, ledger, buffer, now, alerter }); if (r.action !== 'inchange' && r.action !== 'rien') log(`· suivi ${row.case_id} [${row.canal}] : ${r.action}${r.etat ? ` (${r.etat})` : ''}`); }
    } catch (e) { erreurs++; log(`· suivi/retrait ${row.case_id} [${row.canal}] : erreur technique isolée (${String(e.message).slice(0, 80)})`); }
  }
  return erreurs;
}

/**
 * UN passage complet du relais (c'est ce que `diffuser-social.mjs --ecrire` exécute, et ce que les tests exécutent) :
 * proposer les nouveautés éligibles → publier les GO sociaux recontrôlés → suivre / retirer → confirmer. Inactif ⇒ rien, sans toucher ni Buffer ni Telegram.
 */
export async function executerCycle(deps) {
  const { activation, log } = deps;
  if (!activation.actif) { log(`relais social INACTIF : ${activation.raisons.join(' ; ')}`); return { actif: false }; }
  const propositions = await proposerNouveautes(deps);
  if (!deps.ecrire) return { actif: true, propositions };
  const publications = await publierDecisions(deps);
  const erreurs = await suivreEtRetirer(deps);
  const confirmees = await confirmerPublications(deps);
  return { actif: true, propositions, publications, erreurs, confirmees };
}
