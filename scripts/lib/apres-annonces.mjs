// =====================================================================
// scripts/lib/apres-annonces.mjs — ANGLE « APRÈS LES ANNONCES » : propositions sociales tirées de la matière institutionnelle DÉJÀ PUBLIÉE et validée par SNY.
//
// Question centrale : « Qu'est-ce qui a réellement changé pour les enfants dans mon école ? » Référence d'arbitrage : SNY_Standard_Apres_les_annonces.md (mission du 23/12/2026).
//
// CE MODULE NE RÉDIGE AUCUN FAIT. Chaque phrase factuelle d'une proposition est la COPIE d'un segment validé d'une page publiée (data/pages-editoriales/*.json,
// statut « publie ») ; le reste est une liste fermée de libellés et de phrases fixes (PHRASES_FIXES) dont chacune décrit un travail RÉELLEMENT visible sur le site.
// Un élément `a_verifier: true`, ou adossé à une source payante / partiellement accessible, n'entre jamais (même règle que le rendu public des pages).
//
//   sujetsDepuisMatiere({ paris, ressources, aujourdhui }) → sujets candidats (tableau de bord par thème, suivi des propositions, prises de parole récentes, contacts)
//   qualifierSujet(sujet, ctx)       → angle A–I, type (actualité récente / contenu de fond / reprise contextualisée / suivi d'engagement / nouvelle réponse documentée)
//   composerSujet(sujet, ctx)        → textes Instagram / Facebook (+ premier commentaire) / X, cartes portrait + paysage + écrans de reel, storyboard, présentation Telegram
//   verifierComposition(comp, sujet) → CONTRÔLEUR INDÉPENDANT (résidu : tout ce qui n'est ni segment validé, ni phrase fixe, ni ponctuation, est refusé)
//   selectionnerDuJour(sujets, ctx)  → la meilleure proposition (une seconde seulement si elle apporte une valeur distincte), avec les motifs d'écart
//
// Garde-fous (doctrine A–F conservée) : jamais de question sur une prémisse non établie ; l'absence d'information n'est jamais présentée comme une inaction ; une réponse
// documentée remplace la question devenue obsolète ; un tampon de statut (FAIT, ANNONCÉ, EN COURS, ADOPTÉ, FINANCÉ, PROGRAMMÉ) n'est apposé que sur un statut DÉCLARÉ, au
// périmètre clair, avec son auteur et sa date ; une prise de parole publique exige une relecture humaine ; un acteur dont l'accord de diffusion n'est pas établi n'est jamais
// mis en avant. Rien ici ne publie : la décision reste un GO humain par réseau (relais-fond.mjs). PURE (aucune E/S).
// =====================================================================
import { createHash } from 'node:crypto';
import { poidsX } from './social-editorial.mjs';
import { illustrationPour, verifierCarte, GABARIT_SNY, LIBELLES_FIXES } from './visuels-sny.mjs';

export const SITE = 'https://sousnosyeux.org';
export const DESTINATIONS = Object.freeze({
  paris: `${SITE}/territoires/paris/`, paris11: `${SITE}/territoires/paris-11e/`, parents: `${SITE}/ressources/parents/`,
  loi: `${SITE}/articles/loi-protection-des-enfants-2026/`, methodologie: `${SITE}/methodologie/`,
});
export const FENETRE_ACTUALITE_J = 7;           // même horloge que le relais judiciaire (FENETRE_SOURCE_JOURS)
export const LIMITE_IG = 2200, LIMITE_X = 280, MAX_HASHTAGS = 2;
export const ANGLES = Object.freeze({
  A: 'mesure annoncée', B: 'demande de parents ou d’association', C: 'décision', D: 'financement ou recrutement autorisé', E: 'mesure déclarée mise en œuvre',
  F: 'premier bilan', G: 'réponse à un engagement antérieur', H: 'écart rapporté entre annonce et mise en œuvre', I: 'information indéterminée',
});
export const TYPES = Object.freeze({ actualite: 'actualité récente', fond: 'contenu de fond', reprise: 'reprise contextualisée', reprise_identique: 'reprise à l’identique d’un contenu pérenne', suivi: 'suivi d’engagement', reponse: 'nouvelle réponse documentée' });
/**
 * Délais EXPÉRIMENTAUX de reprise (arbitrage du 26/12/2026), en jours, comptés depuis la dernière diffusion EFFECTIVE sur CHAQUE réseau (jamais depuis une proposition).
 * Ce sont des seuils, jamais des obligations : rien n'est reproposé du seul fait que le délai est atteint si le sujet n'est pas retenu par la sélection du jour.
 * Sans délai (null) : une actualité ne revient qu'avec une évolution significative datée ; la reformuler reste interdit.
 */
export const DELAIS_REPRISE_J = Object.freeze({ contacts: 21, conseils: 21, association: 30, methodologie: 30, analyse: 30 });
/** Une page dont la vérification date de plus de 90 jours n'est jamais reprise : contacts et liens doivent d'abord être revérifiés (verifie_le). */
export const VALIDITE_MATIERE_J = 90;
export const CANAUX_SOCIAUX = Object.freeze(['facebook', 'instagram', 'x']);
/** Statuts d'un sujet Muse (donnée de campagne temporaire, data/social-calendrier-muse.json). Statut absent ou inconnu = incertain : alerte, jamais supposé publié. */
export const STATUTS_MUSE = Object.freeze(['prevue', 'proposee', 'reportee', 'diffusee', 'annulee', 'incertain']);
/** Répartition souple du fond (aucun quota bloquant) : sert seulement à départager deux sujets de fond. */
export const MIX_FOND = Object.freeze({ analyse: 0.5, ressource: 0.25, acteurs: 0.25 });
export const HASHTAGS = '#Paris #périscolaire';
export const HASHTAGS_PARENTS = '#périscolaire #protectiondelenfance';

/** Phrases fixes (liste fermée). Chacune décrit un travail visible sur le site ; aucune n'affirme un fait sur un tiers. */
export const PHRASES_FIXES = Object.freeze({
  document: 'Ce que dit le document :',
  acteurs: 'Ce que rapportent des acteurs (propos attribués) :',
  etapes: 'Les étapes publiées :',
  reste: 'Ce qui reste à vérifier :',
  depuis: 'Ce qui a été publié depuis :',
  abonnement: 'Abonnez-vous pour suivre les réponses.',
  commentaire: 'Liens des sources en premier commentaire.',
  propos: 'Propos attribués, non vérifiés par SousNosYeux.',
  apportRapproche: 'Sur SousNosYeux, nous avons rapproché, thème par thème, ce que déclare la Ville et ce que rapportent collectifs et presse.',
  apportSuivi: 'Sur SousNosYeux, nous suivons chaque proposition, de la demande aux suites publiées, étape par étape et avec ses sources.',
  apportTableau: 'Notre dossier Paris distingue les mesures annoncées des éléments de mise en œuvre disponibles.',
  apportRessource: 'Nous avons rassemblé ces contacts sur une seule page, avec leurs sources.',
  apportCitation: 'Nous relayons cette prise de parole avec sa source ; notre dossier Paris la replace à côté des engagements publiés.',
  apportFiche: 'Nous avons rassemblé ces repères sur notre page Ressources pour les parents, avec leurs sources.',
  apportAssociation: 'Nous présentons cette initiative sur notre page Ressources pour les parents ; la référencer ne fait pas d’elle un partenaire de SousNosYeux.',
  piedFiche: 'Ressources parents · SousNosYeux',
  suivi: 'Notre suivi :', dossier: 'Le dossier Paris :', parents: 'Ressources pour les parents :',
});
const RE_FIXES_DYNAMIQUES = [/^Sources consultées le \d{1,2}(?:er)? \p{L}+ \d{4}\.$/u, /^Mise à jour de notre publication du \d{1,2}(?:er)? \p{L}+ \d{4}\.$/u, /^Notre publication du \d{1,2}(?:er)? \p{L}+ \d{4}$/u];

// ---------------------------------------------------------------------
// Outils
// ---------------------------------------------------------------------
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const RE_ISO = /^\d{4}-\d{2}-\d{2}$/;
export const dateLongue = (iso) => { if (!RE_ISO.test(String(iso ?? ''))) return null; const [a, m, j] = iso.split('-').map(Number); return `${j === 1 ? '1er' : j} ${MOIS[m - 1]} ${a}`; };
export const datePoint = (iso) => (RE_ISO.test(String(iso ?? '')) ? iso.split('-').reverse().join('.') : null);
const jours = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
export const sha = (x) => createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex');
const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plat = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Découpe en phrases (point, ? ou ! suivi d'une majuscule ou d'un guillemet). */
export const phrases = (t) => String(t ?? '').split(/(?<=[.?!])\s+(?=[A-ZÀ-ÝÉ«])/u).map((x) => x.trim()).filter(Boolean);
const sansPointFinal = (t) => String(t).replace(/[.\s]+$/u, '');
const minusculeInitiale = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const majusculeInitiale = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** Source librement lisible : ni payante, ni partiellement accessible (arbitrage H6 du 19/12/2026, mêmes règles que les pages). */
const sourceLibre = (s) => !!s && !s.acces && !s.lecture && /^https:\/\//.test(s.url || '');
const premiereSourceLibre = (sources) => (sources || []).find(sourceLibre) ?? null;
/** Une phrase dit-elle une ABSENCE d'information (« ne donne pas », « aucun bilan », « ne mentionne ni ») ? Elle ne peut jamais devenir une accusation d'inaction. */
export const RE_ABSENCE = /\bne (?:donne|précise|mentionne|dit|détaille|fournit)\b|\baucun(?:e)? (?:bilan|chiffre|nombre|information)\b|\bnon publiés?\b|\bn['’]a pas été (?:retrouvé|trouvé)\b|\baucun bilan public\b/i;
const RE_ECART = /\bdiffère|\bdifférents? selon|\binégales?\b|\binsuffisant|\bne serait pas toujours|\bne suivent pas|\bne remontent pas|\bnombreuses erreurs|\bdysfonctionnements?\b/i;
const RE_NOMBRE_COMPTE = /(?:plus de |près de |au moins )?(\d{1,3}(?:[  \u202F]\d{3})*|\d+)\s+(contrôles?|écoles?|postes?|agents?|appels?|alertes?|signalements?|vacataires?|animateurs?|professionnels?|recrutements?|établissements?)/i;

// ---------------------------------------------------------------------
// SUJETS : une lecture structurée des pages publiées. Rien n'est inventé ; tout ce qui est `a_verifier` ou non librement lisible est écarté.
// ---------------------------------------------------------------------
/**
 * @param {{paris:object, ressources?:object, aujourdhui:string}} m  aujourdhui = AAAA-MM-JJ (heure de Paris)
 * @returns {object[]} sujets
 */
export function sujetsDepuisMatiere({ paris, ressources = null, aujourdhui }) {
  const out = [];
  if (paris?.statut === 'publie') {
    const consulte = paris.verifie_le ?? null;
    for (const t of paris.tableau?.themes || []) { const s = sujetTheme(t, consulte); if (s) out.push(s); }
    for (const i of paris.suivi?.items || []) { const s = sujetSuivi(i, consulte); if (s) out.push(s); }
    for (const s of sujetsCitations(paris, consulte)) out.push(s);
    const r = sujetContacts(paris, consulte); if (r) out.push(r);
  }
  out.push(...sujetsRessources(ressources));
  for (const s of out) s.empreinte = sha({ id: s.id, segments: s.segments.map((x) => [x.texte, x.date, x.media]), question: s.questions, tampon: s.tampon }).slice(0, 16);
  void aujourdhui;
  return out;
}

/**
 * ACCROCHE SOCIALE (28/12/2026, décision d'Adrien après K.7) — champ FACULTATIF `accroche_sociale` d'un thème ou d'un item de suivi de la page publiée : une formulation
 * sociale APPROUVÉE, plus courte que la question documentaire du site. Jamais générée. Admise seulement si c'est UNE question (un seul « ? », final), sans chiffre et sans
 * troncature ; sinon ignorée avec une alerte. Cible indicative de 65 caractères, aucun plafond bloquant (la carte refuse ce qui ne tient pas, jamais coupé).
 * Elle n'entre PAS dans l'empreinte de la matière : refus, propositions restées sans GO, délais de reprise et doublons restent indexés sur la matière, qu'une nouvelle
 * accroche ne peut donc pas contourner ; un GO reste invalidé par tout changement de texte ou de carte (recontrôle de publication, inchangé).
 */
export function accrocheSociale(v) {
  if (v == null) return { texte: null, refus: null };
  const t = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  const refus = !t ? 'vide' : !/\?$/.test(t) || (t.match(/\?/g) || []).length !== 1 ? 'doit être UNE question terminée par « ? »' : /\d/.test(t) ? 'aucun chiffre (aucun fait nouveau)' : /\.\.\.|…/.test(t) ? 'texte tronqué' : null;
  return refus ? { texte: null, refus } : { texte: t, refus: null };
}
const champsAccroche = (x) => { const a = accrocheSociale(x?.accroche_sociale); return { accroche: a.texte, accroche_refusee: a.refus }; };
/** Titre social : l'accroche approuvée tant que la question n'a pas reçu de réponse documentée ; sinon la question, comme avant. */
const accrocheActive = (sujet, q) => !!sujet.accroche && !q.reponse && !reponseA(sujet.accroche, sujet.segments); // une accroche à laquelle un segment répond déjà n'est plus une question
const titreSocial = (sujet, q) => (accrocheActive(sujet, q) ? sujet.accroche : q.questions[0] ?? null);
/** Questions complémentaires conservées dans la légende : toutes celles de la page (sauf un doublon exact de l'accroche) quand l'accroche est le titre ; sinon les suivantes. */
const questionsRestantes = (sujet, q) => (accrocheActive(sujet, q) ? q.questions.filter((x) => x !== sujet.accroche) : q.questions.slice(1));

function seg(role, texte, source, extra = {}) {
  return { role, texte: String(texte).trim(), media: source?.media ?? null, date: source?.publie_le ?? extra.date ?? null, url: source?.url ?? null, ...extra };
}

function sujetTheme(t, consulte) {
  const v = t.ville;
  if (!v?.texte) return null;
  const src = premiereSourceLibre(v.sources);
  if (!src) return null;
  const segments = [seg('document', v.texte, src, { acteur: 'Ville de Paris' })];
  for (const c of v.complements || []) {
    const s = !c.a_verifier && premiereSourceLibre(c.sources);
    if (s && (c.sources || []).every((x) => !x.acces)) segments.push(seg('complement', c.texte, s));
  }
  for (const r of t.retours || []) {
    const s = !r.a_verifier && premiereSourceLibre(r.sources);
    if (s && (r.sources || []).every((x) => !x.acces)) segments.push(seg('retour', r.texte, s, { acteur: r.acteur, accord_diffusion: r.accord_diffusion, sensible: r.sensible }));
  }
  const q = phrases(t.question);
  const questions = q.filter((x) => /\?$/.test(x));
  const constats = q.filter((x) => !/\?$/.test(x));
  // Tampon : statut DÉCLARÉ par la Ville, périmètre clair (un texte qui mêle « fait » et « en cours » n'a pas de périmètre unique ⇒ aucun tampon).
  const statutTexte = v.texte.replace(/violences? faites? aux \p{L}+/giu, '');      // « violences faites aux enfants » ne dit rien du statut
  const mixte = /\bfaite?s?\b/i.test(statutTexte) && /\ben cours\b/i.test(statutTexte);
  const auteurVille = /paris\.fr|Ville de Paris/i.test(src.media);
  const terme = v.statut === 'fait_selon_ville' ? 'FAIT' : v.statut === 'en_cours_selon_ville' ? 'EN COURS' : null;
  const tampon = terme && auteurVille && !mixte && datePoint(src.publie_le) ? { terme, attribution: `selon la Ville de Paris · ${datePoint(src.publie_le)}` } : null;
  return { id: `paris/tableau/${slug(t.theme)}`, origine: 'tableau', territoire: 'paris', theme: t.theme, categorie: 'analyse', nature: 'analyse', statut_ville: v.statut,
    segments, questions, constats, tampon, destination: DESTINATIONS.paris, consulte, illustration: illustrationPour(t.theme), ...champsAccroche(t) };
}

const NATURE_ANGLE = { recommandation: 'B', loi_adoptee: 'C', decision: 'C', annonce: 'A', mise_en_oeuvre: 'E' };
function sujetSuivi(i, consulte) {
  const p = i.proposition;
  if (!p?.texte || !RE_ISO.test(p.date || '')) return null;
  const sp = premiereSourceLibre(p.sources) ?? { media: p.acteur, publie_le: p.date, url: null };
  const segments = [seg('demande', p.texte, sp, { acteur: p.acteur, date: p.date })];
  for (const s of i.suites || []) {
    const src = premiereSourceLibre(s.sources);
    if (!src || !RE_ISO.test(s.date || '') || s.a_verifier) continue;
    segments.push({ ...seg('suite', s.texte, src, { acteur: s.acteur }), date: s.date, nature: s.nature });
  }
  if (segments.length < 2) return null;
  const reste = i.reste ? phrases(i.reste) : [];
  return { id: `paris/suivi/${slug(i.id)}`, origine: 'suivi', territoire: 'paris', theme: i.theme, categorie: 'analyse', nature: 'analyse', segments,
    questions: reste.filter((x) => /\?$/.test(x)), constats: reste.filter((x) => !/\?$/.test(x)), tampon: null, destination: DESTINATIONS.paris, consulte,
    illustration: illustrationPour(i.theme), ...champsAccroche(i) };
}

/** Prises de parole récentes avec citation exacte entre guillemets (« … ») : famille F, relecture humaine obligatoire. */
function sujetsCitations(paris, consulte) {
  const out = [];
  for (const it of paris.cette_semaine?.items || []) {
    const src = premiereSourceLibre(it.sources);
    const m = String(it.texte).match(/«\s*([^»]{6,160}?)\s*»/u);
    if (!src || !m || !RE_ISO.test(it.date || '')) continue;
    // Auteur : l'acteur du retour publié qui cite LA MÊME source (même adresse) — jamais déduit du texte.
    const retour = (paris.tableau?.themes || []).flatMap((t) => (t.retours || []).map((r) => ({ ...r, theme: t.theme }))).find((r) => !r.a_verifier && (r.sources || []).some((s) => s.url === src.url));
    if (!retour) continue;
    out.push({ id: `paris/parole/${slug(retour.acteur)}-${it.date}`, origine: 'parole', territoire: 'paris', theme: retour.theme, categorie: 'acteurs',
      segments: [seg('parole', it.texte, src, { acteur: retour.acteur, date: it.date, accord_diffusion: retour.accord_diffusion, sensible: retour.sensible })],
      citation: { texte: m[1], acteur: retour.acteur }, questions: [], constats: [], tampon: null, revue_humaine: true, destination: DESTINATIONS.paris, consulte, illustration: null });
  }
  return out;
}

function sujetContacts(paris, consulte) {
  const items = paris.contacts?.items || [];
  const ville = items.find((x) => /Ville de Paris/.test(x.libelle) && (x.valeurs || []).length >= 1);
  if (!ville) return null;
  const src = premiereSourceLibre(ville.sources);
  if (!src) return null;
  const autres = items.filter((x) => x !== ville && /^(17|112|119)$/.test(x.valeurs?.[0]?.texte ?? '')).slice(0, 2);
  return { id: 'paris/ressource/contacts', origine: 'contacts', territoire: 'paris', theme: paris.contacts.titre, categorie: 'ressource', nature: 'contacts',
    segments: [seg('contact', ville.libelle, src)], contacts: { ville, autres }, questions: [], constats: [], tampon: null, destination: DESTINATIONS.paris, consulte, illustration: null };
}

/**
 * RESSOURCES POUR LES PARENTS (data/pages-editoriales/ressources-parents.json, statut publie) : lecture DIRECTE des blocs structurés de la page, sans
 * interprétation de HTML. Contenus pérennes, jamais judiciaires : interlocuteurs, questions à poser, présentation d'initiatives (jamais présentées comme partenaires).
 * Un élément `a_verifier` ou dont une source n'est pas librement lisible est écarté, comme pour la page Paris.
 */
function sujetsRessources(rp) {
  if (!rp || rp.statut !== 'publie') return [];
  const c = rp.verifie_le ?? null;
  const ok = (x) => x && !x.a_verifier && (x.sources || []).every((s) => !s.acces);
  const out = [];
  const vq = rp.vers_qui;
  if (vq?.situations?.length) {
    const items = vq.situations.filter(ok).map((s) => {
      const cs = (s.contacts || []).filter(ok);
      return cs.length ? { titre: s.titre, texte: cs.map((k) => `${k.nom}${k.valeur ? ` : ${k.valeur}` : ''}${k.detail ? `${/^\p{Ll}/u.test(k.detail) && k.valeur ? ' ' : '. '}${sansPointFinal(k.detail)}` : ''}.`).join(' '), sources: cs.flatMap((k) => k.sources || []), contacts: cs } : null;
    }).filter(Boolean);
    out.push(sujetFiche({ id: 'parents/vers-qui', theme: vq.titre, nature: 'contacts', intros: [rp.urgence?.texte, vq.intro], items, notes: [], consulte: c, sources: [...(rp.urgence?.sources || []), ...items.flatMap((i) => i.sources)] }));
  }
  if (rp.themes?.items?.length) out.push(sujetFiche({ id: 'parents/cinq-questions', theme: rp.themes.titre, nature: 'conseils', intros: [rp.preparer?.intro], items: rp.themes.items.filter(ok), notes: [rp.themes.limite], consulte: c, sources: rp.vedette?.sources }));
  const v = rp.vedette;
  if (ok(v) && v.presentation) out.push(sujetFiche({ id: `parents/${slug(v.nom)}`, theme: v.titre, nature: 'association', intros: [], items: [{ titre: v.type, texte: v.presentation }, ...(v.grilles?.texte ? [{ titre: v.nom, texte: v.grilles.texte }] : [])], notes: [v.credit], consulte: c, sources: v.sources }));
  const r = rp.parler?.ressource;
  if (ok(r) && r.presentation) out.push(sujetFiche({ id: 'parents/parler-avec-son-enfant', theme: r.titre, nature: 'conseils', intros: [rp.parler.intro], items: [{ titre: r.type, texte: r.presentation }, ...(r.details || []).map((d) => ({ titre: null, texte: d }))], notes: [r.credit], consulte: c, sources: r.sources ?? rp.vedette?.sources }));
  for (const a of (rp.complementaires?.items || []).filter(ok)) out.push(sujetFiche({ id: `parents/${slug(a.nom)}`, theme: a.nom, nature: 'association', intros: [rp.complementaires.intro], items: [{ titre: a.type, texte: a.texte }], notes: [], consulte: c, sources: a.sources }));
  return out.filter(Boolean);
}
function sujetFiche({ id, theme, nature, intros, items, notes, consulte, sources }) {
  const src = premiereSourceLibre(sources);
  if (!src || !items?.length || !theme) return null;
  const segments = [
    ...intros.filter(Boolean).map((t) => seg('intro', t, src)),
    ...items.map((it) => seg('fiche', it.texte, premiereSourceLibre(it.sources) ?? src, it.titre ? { acteur: it.titre } : {})),
    ...notes.filter(Boolean).map((t) => seg('note', t, src)),
  ];
  return { id, origine: 'fiche', territoire: 'france', theme, categorie: nature === 'association' ? 'acteurs' : 'ressource', nature, segments,
    annuaire: nature === 'contacts' ? items.flatMap((i) => i.contacts || []).filter((k) => k.valeur) : null, questions: [], constats: [], tampon: null,
    destination: DESTINATIONS.parents, consulte, illustration: null };
}

/** Diffusions EFFECTIVES connues d'un sujet : journal des diffusions (ctx.diffusions), à défaut l'historique publié ; plus les sujets Muse marqués « diffusee ». */
function diffusionsDuSujet(sujet, ctx) {
  const out = ctx.diffusions ? ctx.diffusions.filter((d) => d.sujet_id === sujet.id).map((d) => ({ canal: d.canal, date: d.date, empreinte: d.empreinte ?? null, par: 'SNY' }))
    : (ctx.historique || []).filter((h) => h.sujet_id === sujet.id).flatMap((h) => CANAUX_SOCIAUX.map((canal) => ({ canal, date: h.date, empreinte: h.empreinte ?? null, par: 'SNY' })));
  for (const mu of ctx.muse || []) if (mu.statut === 'diffusee' && concerneMuse(mu, sujet) && RE_ISO.test(mu.date || '')) for (const canal of CANAUX_SOCIAUX) out.push({ canal, date: mu.date, empreinte: null, par: `Muse (sujet ${mu.sujet})` });
  return out.filter((d) => RE_ISO.test(d.date || ''));
}
const concerneMuse = (mu, sujet) => (mu.themes || []).includes(sujet.theme) || (mu.sujets || []).includes(sujet.id);
const plusJours = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

// ---------------------------------------------------------------------
// QUALIFICATION : angle et type, réponse éventuelle à la question, garde-fous. PURE.
// ---------------------------------------------------------------------
/** La question « Combien de X … ? » a-t-elle reçu une réponse chiffrée dans un segment validé (même objet compté) ? */
export function reponseA(question, segments) {
  const m = plat(question).match(/combien d(?:e |')\s*([a-z]+)/);
  if (!m) return null;
  const objet = m[1].replace(/s$/, '');
  // L'état demandé (« pourvus », « menés », « formés ») doit figurer dans la réponse : un nombre de postes AUTORISÉS ne répond pas à « combien de postes sont POURVUS ? ».
  const etat = plat(question).match(/\b(?:sont|ont ete|a ete|seront|etaient|ete)\s+([a-z]+)/)?.[1]?.replace(/(?:es|s|e)$/, '') ?? null;
  for (const s of segments) {
    if (!['complement', 'suite'].includes(s.role)) continue;
    const n = s.texte.match(RE_NOMBRE_COMPTE);
    if (n && plat(n[2]).replace(/s$/, '') === objet && !RE_ABSENCE.test(s.texte) && (!etat || plat(s.texte).includes(etat))) return { segment: s, valeur: n[1], unite: n[2] };
  }
  return null;
}
/** Une phrase d'absence (« le communiqué ne mentionne pas … ») contredite par un autre segment validé qui donne l'information : la phrase d'absence est retirée. */
export function absencesContredites(sujet) {
  const out = [];
  const tous = [...sujet.segments.flatMap((s) => phrases(s.texte)), ...sujet.constats];
  for (const t of tous) {
    if (!RE_ABSENCE.test(t)) continue;
    const m = plat(t).match(/(?:nombre|bilan|chiffre)s? (?:de |d')?([a-z]+)/) || plat(t).match(/ni (?:de )?([a-z]+)/);
    if (!m) continue;
    const objet = m[1].replace(/s$/, '');
    if (tous.some((u) => u !== t && !RE_ABSENCE.test(u) && (u.match(RE_NOMBRE_COMPTE) && plat(u.match(RE_NOMBRE_COMPTE)[2]).replace(/s$/, '') === objet))) out.push(t);
  }
  return [...new Set(out)];
}
/** Copie du sujet dont les segments perdent leurs phrases d'absence contredites (les segments intacts restent les MÊMES objets). */
function epurer(sujet, contredites) {
  if (!contredites.length) return sujet;
  const segments = sujet.segments.map((s) => { const ph = phrases(s.texte); const garde = ph.filter((p) => !contredites.includes(p)); return garde.length === ph.length ? s : garde.length ? { ...s, texte: garde.join(' ') } : null; }).filter(Boolean);
  return { ...sujet, segments };
}

/**
 * @param {object} sujet
 * @param {{aujourdhui:string, historique?:object[], muse?:object[], pause?:boolean}} ctx
 * @returns {{ok:boolean, motifs:string[], angle:string|null, type:string, declencheur:object|null, reponse:object|null, questions:string[], constats:string[], reprise:object|null, report:string|null}}
 */
export function qualifierSujet(sujet, ctx) {
  const motifs = [];
  const { aujourdhui } = ctx;
  // Garde générique (jamais propre à un collectif) : un acteur dont la diffusion n'est pas autorisée, ou signalé sensible sans accord établi, n'est jamais mis en avant.
  if (sujet.segments.some((s) => s.accord_diffusion === false || (s.sensible && s.accord_diffusion !== true))) motifs.push('acteur sensible sans accord de diffusion établi');
  const dates = sujet.segments.map((s) => s.date).filter((d) => RE_ISO.test(d || '') && d <= aujourdhui).sort();
  const derniere = dates[dates.length - 1] ?? null;
  const declencheur = derniere ? sujet.segments.filter((s) => s.date === derniere).slice(-1)[0] : null;
  const recent = derniere && jours(derniere, aujourdhui) <= FENETRE_ACTUALITE_J;
  // Réponse documentée à la question (premier bilan chiffré) : elle REMPLACE la question.
  let questions = [...sujet.questions], reponse = null;
  if (questions.length) { reponse = reponseA(questions[0], sujet.segments); if (reponse) questions = questions.slice(1); }
  const contredites = absencesContredites(sujet);
  const constats = sujet.constats.filter((c) => !contredites.includes(c));
  // Angle
  let angle = 'I';
  if (sujet.origine === 'tableau') angle = reponse ? 'F' : sujet.statut_ville === 'fait_selon_ville' ? (sujet.segments.some((s) => s.role === 'retour' && RE_ECART.test(s.texte)) ? 'H' : 'E') : sujet.statut_ville === 'en_cours_selon_ville' ? 'A' : 'B';
  else if (sujet.origine === 'suivi') {
    const der = sujet.segments.filter((s) => s.role === 'suite').slice(-1)[0];
    angle = reponse ? 'F' : der?.nature === 'decision' && /recrutement|postes?|budget|financ/i.test(der.texte) ? 'D'
      : der?.nature === 'annonce' && /déclarée?s? (?:faite?s?|mise?s? en place)|mis en place/i.test(der.texte) ? 'E'
      : der?.nature === 'mise_en_oeuvre' && RE_ECART.test(der.texte) ? 'H' : NATURE_ANGLE[der?.nature] ?? 'G';
    if (angle === 'C' && sujet.segments[0]?.role === 'demande') angle = 'G';           // décision qui répond à une demande publiée : réponse à un engagement antérieur
  } else if (sujet.origine === 'parole') angle = 'B';
  else if (sujet.origine === 'contacts' || sujet.origine === 'fiche') angle = null;
  // Type
  let type = recent ? 'actualite' : 'fond';
  if (sujet.origine === 'suivi' && recent) type = reponse ? 'reponse' : 'suivi';
  if (sujet.origine === 'tableau' && reponse && recent) type = 'reponse';
  // Reprise : comptée depuis la dernière diffusion EFFECTIVE (journal, ou Muse « diffusee »), réseau par réseau.
  //  - un élément NOUVEAU (daté après cette diffusion) : reprise contextualisée « mise à jour de notre publication du … », sur tous les réseaux ;
  //  - sinon, contenu pérenne : reprise À L'IDENTIQUE permise sur les seuls réseaux dont le délai de sa nature est atteint (la stabilité fait la valeur, aucune réécriture) ;
  //  - sinon (actualité, prise de parole) : jamais ; la reformuler n'est pas informer.
  let reprise = null, repriseIdentique = null, prochaine = null, canaux = [...CANAUX_SOCIAUX];
  const alertes = [];
  if (sujet.accroche_refusee) alertes.push(`accroche sociale de la page ignorée (${sujet.accroche_refusee}) : la question documentaire est utilisée`);
  const diffs = diffusionsDuSujet(sujet, ctx);
  if (diffs.length) {
    const ref = diffs.map((d) => d.date).sort().at(-1);
    const prec = (ctx.historique || []).filter((h) => h.sujet_id === sujet.id).sort((a, b) => String(a.date).localeCompare(String(b.date))).at(-1) ?? null;
    const nouveaux = sujet.segments.filter((s) => RE_ISO.test(s.date || '') && s.date > ref && s.date <= aujourdhui);
    const delai = DELAIS_REPRISE_J[sujet.nature] ?? null;
    if (nouveaux.length) { reprise = { date_origine: ref, nouveaux, obsolete: prec?.question && !questions.includes(prec.question) ? prec.question : null, angle_origine: prec?.angle ?? null }; type = 'reprise'; }
    else if (delai == null) motifs.push(`déjà diffusé le ${dateLongue(ref)} : ne revient qu’avec une évolution significative datée (aucune reformulation)`);
    else {
      const derniere = (k) => diffs.filter((d) => d.canal === k).map((d) => d.date).sort().at(-1) ?? null;
      const ouvre = (k) => (derniere(k) ? plusJours(derniere(k), delai) : null);
      canaux = CANAUX_SOCIAUX.filter((k) => !ouvre(k) || ouvre(k) <= aujourdhui);
      if (!canaux.length) { prochaine = CANAUX_SOCIAUX.map(ouvre).sort()[0]; motifs.push(`contenu pérenne diffusé le ${dateLongue(ref)} : reprise possible à partir du ${dateLongue(prochaine)} (délai de ${delai} jours, seuil et non obligation)`); }
      else {
        const modifie = diffs.some((d) => d.date === ref && d.empreinte && !String(sujet.empreinte).startsWith(String(d.empreinte).slice(0, 12)));
        repriseIdentique = { derniere: ref, delai, canaux, par: [...new Set(diffs.map((d) => d.par))], modifie, diffuses: CANAUX_SOCIAUX.filter((k) => derniere(k)) };
        type = 'reprise_identique';
      }
      if (sujet.consulte && jours(sujet.consulte, aujourdhui) > VALIDITE_MATIERE_J) motifs.push(`page vérifiée le ${dateLongue(sujet.consulte)}, il y a plus de ${VALIDITE_MATIERE_J} jours : contacts et liens à revérifier avant toute reprise`);
    }
  }
  // Coordination Muse : donnée de CAMPAGNE (data/social-calendrier-muse.json), jamais codée dans le moteur. « diffusee » compte comme une diffusion (ci-dessus) ;
  // « annulee » est ignorée ; prévue, proposée ou reportée à ±3 jours : REPORT ; plus tard : thème réservé au fond Muse ; date passée sans confirmation, ou statut
  // inconnu : l'opportunité est CONSERVÉE avec une alerte de coordination — jamais supposée publiée.
  let report = null;
  for (const mu of ctx.muse || []) {
    if (!concerneMuse(mu, sujet)) continue;
    const statut = STATUTS_MUSE.includes(mu.statut) ? mu.statut : 'incertain';
    if (statut === 'annulee' || statut === 'diffusee') continue;
    const date = statut === 'reportee' ? mu.nouvelle_date ?? null : mu.date;
    if (statut === 'incertain' || !RE_ISO.test(date || '')) { alertes.push(`coordination Muse : sujet ${mu.sujet} (${mu.titre}) au statut ${statut === 'reportee' ? 'reporté sans nouvelle date' : 'inconnu'} — vérifier avec Muse avant tout GO`); continue; }
    const ecart = jours(aujourdhui, date);
    if (Math.abs(ecart) <= 3) report = `sujet ${statut === 'proposee' ? 'proposé' : statut === 'reportee' ? 'reporté' : 'prévu'} par Muse le ${dateLongue(date)} (sujet ${mu.sujet}, ${mu.titre}) : reporté pour éviter le doublon`;
    // Un contenu de FOND sur un thème que Muse traitera plus tard lui est laissé (l'actualité, elle, ne l'attend pas).
    else if (ecart > 3 && ['fond', 'reprise_identique'].includes(type)) report = `thème réservé au sujet Muse ${mu.sujet} du ${dateLongue(date)} (${mu.titre}) : un contenu de fond le doublerait`;
    else if (ecart < -3) alertes.push(`coordination Muse : sujet ${mu.sujet} (${mu.titre}) prévu le ${dateLongue(date)}, diffusion non confirmée dans nos données — vérifier avec Muse avant tout GO (jamais supposé publié)`);
  }
  if (ctx.pause) report = report ?? 'pause éditoriale';
  if (!sujet.segments.length) motifs.push('aucun segment validé');
  if (sujet.origine === 'tableau' && !questions.length && !reponse && !constats.length && sujet.segments.length < 2) motifs.push('ni question, ni réponse, ni constat : apport insuffisant');
  return { ok: !motifs.length, motifs, angle, type, declencheur, reponse, questions, constats, contredites, reprise, reprise_identique: repriseIdentique, prochaine, canaux, alertes, report };
}

// ---------------------------------------------------------------------
// COMPOSITION. Textes = segments validés + phrases fixes ; cartes = mêmes segments. PURE.
// ---------------------------------------------------------------------
const attr = (s) => `(${s.media}, ${dateLongue(s.date) ?? s.date})`;
const avecAttribution = (s, texte = s.texte) => `${sansPointFinal(texte)} ${attr(s)}.`;
const ligneEtape = (s) => `• ${dateLongue(s.date)} — ${s.acteur ?? s.media} : ${minusculeInitiale(sansPointFinal(s.texte))}.`;
const ligneActeur = (s) => `• ${s.acteur} — ${sansPointFinal(s.texte)} ${attr(s)}.`;

/** Choisit au plus `n` retours d'acteurs, les plus récents d'abord. */
const acteursRetenus = (sujet, n) => sujet.segments.filter((s) => s.role === 'retour').sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, n);

function apportDe(sujet, q) {
  if (q.reprise) return null;
  if (sujet.origine === 'suivi') return PHRASES_FIXES.apportSuivi;
  if (sujet.origine === 'tableau') return sujet.segments.some((s) => s.role === 'retour') ? PHRASES_FIXES.apportRapproche : PHRASES_FIXES.apportTableau;
  if (sujet.origine === 'parole') return PHRASES_FIXES.apportCitation;
  if (sujet.origine === 'contacts') return PHRASES_FIXES.apportRessource;
  if (sujet.origine === 'fiche') return sujet.nature === 'association' ? PHRASES_FIXES.apportAssociation : PHRASES_FIXES.apportFiche;
  return null;
}

function blocsLongs(sujet, q, nActeurs) {
  const b = [];
  const doc = sujet.segments.find((s) => s.role === 'document');
  if (q.reprise) b.push([`Mise à jour de notre publication du ${dateLongue(q.reprise.date_origine)}.`]);
  if (sujet.origine === 'parole') {
    const s = sujet.segments[0];
    b.push([avecAttribution(s)], [PHRASES_FIXES.propos]);
  } else if (sujet.origine === 'contacts') {
    const { ville, autres } = sujet.contacts;
    b.push([`${ville.libelle} : ${ville.valeurs.map((v) => v.texte).join(' · ')} ${attr(sujet.segments[0])}.`]);
    for (const a of autres) b.push([`${a.libelle} : ${a.valeurs.map((v) => v.texte).join(' · ')}.`]);
  } else if (sujet.origine === 'fiche') {
    for (const s of sujet.segments.filter((x) => x.role === 'intro')) b.push([s.texte]);
    b.push(sujet.segments.filter((x) => x.role === 'fiche').map((s) => (s.acteur ? `• ${s.acteur} — ${s.texte}` : `• ${s.texte}`)));
    const notes = sujet.segments.filter((x) => x.role === 'note').map((s) => s.texte);
    if (notes.length) b.push(notes);
  } else if (sujet.origine === 'suivi') {
    b.push([PHRASES_FIXES.etapes, ...sujet.segments.map(ligneEtape)]);
    if (q.constats.length) b.push([PHRASES_FIXES.reste, ...q.constats.filter((c) => !q.contredites.includes(c))]);
  } else {
    if (doc) b.push([PHRASES_FIXES.document, avecAttribution(doc)]);
    if (q.reponse) b.push([PHRASES_FIXES.depuis, avecAttribution(q.reponse.segment)]);
    for (const c of sujet.segments.filter((s) => s.role === 'complement' && s !== q.reponse?.segment)) b.push([avecAttribution(c)]);
    const ac = acteursRetenus(sujet, nActeurs);
    if (ac.length) b.push([PHRASES_FIXES.acteurs, ...ac.map(ligneActeur)]);
    if (q.constats.length) b.push(q.constats);
  }
  return b;
}

function piedDe(sujet, reseau) {
  const lien = sujet.origine === 'contacts' ? DESTINATIONS.paris : sujet.destination;
  const p = [`${sujet.origine === 'fiche' ? PHRASES_FIXES.parents : PHRASES_FIXES.dossier} ${lien}`, PHRASES_FIXES.abonnement];
  if (reseau === 'facebook') p.push(PHRASES_FIXES.commentaire);
  return p;
}

/** Texte Instagram ou Facebook : accroche, faits attribués, apport SNY, question restante, renvoi, invitation à suivre, sources. Jamais coupé : on retire des acteurs, puis des compléments. */
function composerLong(sujet, q, reseau) {
  const accroche = titreSocial(sujet, q) ?? (sujet.origine === 'parole' || sujet.origine === 'contacts' ? null : sujet.theme);
  const hashtags = sujet.origine === 'fiche' ? HASHTAGS_PARENTS : HASHTAGS;
  for (let nActeurs = 2; nActeurs >= 0; nActeurs--) {
    const paras = [];
    if (accroche) paras.push([accroche]);
    else if (sujet.origine === 'contacts') paras.push([sujet.theme]);
    for (const b of blocsLongs(sujet, q, nActeurs)) paras.push(b);
    const apport = apportDe(sujet, q);
    if (apport) paras.push([apport]);
    if (questionsRestantes(sujet, q).length) paras.push(questionsRestantes(sujet, q));
    paras.push(piedDe(sujet, reseau));
    if (sujet.consulte) paras.push([`Sources consultées le ${dateLongue(sujet.consulte)}.`]);
    paras.push([hashtags]);
    const texte = paras.map((p) => p.join('\n')).join('\n\n');
    if ([...texte].length <= LIMITE_IG) return { ok: true, texte, acteurs: nActeurs };
  }
  return { ok: false, motifs: [`texte ${reseau} > ${LIMITE_IG} caractères même sans les retours d’acteurs : aucun texte plutôt qu’un texte coupé`] };
}

function premierCommentaire(sujet) {
  const vues = new Set();
  const l = [];
  for (const s of sujet.segments) if (s.url && !vues.has(s.url)) { vues.add(s.url); l.push(`• ${s.media} (${dateLongue(s.date) ?? 'date non indiquée'}) : ${s.url}`); }
  return l.length ? `Sources :\n${l.join('\n')}` : null;
}

/**
 * X : variantes décroissantes, toutes construites de segments validés ENTIERS (ou d'une phrase entière, si les phrases omises ne portent aucune réserve), jamais coupées.
 * La première ≤ 280 (comptage pondéré, URL = 23) est retenue ; aucune ⇒ X non proposable (motif).
 */
function composerX(sujet, q) {
  const url = sujet.origine === 'contacts' ? DESTINATIONS.paris : sujet.destination;
  const doc = sujet.segments.find((s) => s.role === 'document') ?? q.declencheur ?? sujet.segments[0];
  const variantesFait = [];
  if (q.reponse) variantesFait.push(avecAttribution(q.reponse.segment));
  // Suivi : X ne porte QUE l'étape la plus récente (celle qui justifie le post) ; une étape plus ancienne présentée seule serait un contresens d'actualité. Trop longue ⇒ X non proposé.
  if (sujet.origine === 'suivi') { const s = q.declencheur ?? sujet.segments.at(-1); variantesFait.push(`${dateLongue(s.date)} — ${s.acteur ?? s.media} : ${minusculeInitiale(sansPointFinal(s.texte))}.`); }
  if (sujet.origine === 'parole') variantesFait.push(`« ${sujet.citation.texte} » — ${sujet.citation.acteur} ${attr(sujet.segments[0])}.`);
  if (sujet.origine === 'fiche') for (const s of sujet.segments.filter((x) => x.role === 'intro')) phrases(s.texte).forEach((p) => variantesFait.push(p));
  if (sujet.origine === 'contacts') { const { ville } = sujet.contacts; variantesFait.push(`${ville.libelle} : ${ville.valeurs.map((v) => v.texte).join(' · ')} ${attr(sujet.segments[0])}.`, `${ville.libelle} : ${ville.valeurs[0].texte} ${attr(sujet.segments[0])}.`); }
  if (doc && sujet.origine !== 'suivi' && sujet.origine !== 'fiche') {
    variantesFait.push(avecAttribution(doc));
    const ph = phrases(doc.texte);
    if (ph.length > 1 && !ph.slice(1).some((x) => RE_ABSENCE.test(x) || /\bpas\b|\bni\b|\bnon\b/.test(x))) variantesFait.push(avecAttribution(doc, ph[0]));
  }
  const question = titreSocial(sujet, q) ?? (sujet.origine === 'fiche' ? sujet.theme : null);
  const essais = [];
  for (const fait of variantesFait) {
    for (const avecQ of [true, false]) {
      for (const pied of [`${sujet.origine === 'fiche' ? PHRASES_FIXES.parents : PHRASES_FIXES.suivi} ${url}`, url]) {
        const lignes = [avecQ && question ? question : null, fait, sujet.origine === 'parole' ? PHRASES_FIXES.propos : null, pied].filter(Boolean);
        const t = lignes.join('\n');
        const n = poidsX(t);
        essais.push(n);
        if (n <= LIMITE_X) return { ok: true, texte: t, longueur: n };
      }
    }
  }
  return { ok: false, motifs: [`X : aucune variante ≤ ${LIMITE_X} caractères (essais : ${essais.slice(0, 6).join(', ')}) — X non proposé, jamais un texte coupé`] };
}

/** Cartes (charte sny-v2) : diapositive principale (A illustrée ou C), carte détail (D), puis écrans de reel. Toutes ne montrent que des segments ou des libellés fixes. */
function cartesDe(sujet, q) {
  const kicker = sujet.origine === 'fiche' ? `Ressources parents / ${sujet.theme}` : `${sujet.territoire === 'paris' ? 'Paris' : sujet.territoire} / ${sujet.theme}`;
  const doc = sujet.segments.find((s) => s.role === 'document');
  const src = doc ?? q.declencheur ?? sujet.segments[0];
  const pied = sujet.origine === 'fiche' ? PHRASES_FIXES.piedFiche : src?.media ? `${src.media} · ${datePoint(src.date) ?? ''}`.replace(/ · $/, '') : 'Dossier Paris · SousNosYeux';
  const base = { gabarit: GABARIT_SNY, theme: 'papier', kicker, pied };
  const question = titreSocial(sujet, q);
  const ph1 = doc ? phrases(doc.texte) : [];
  let principale;
  if (sujet.origine === 'parole') {
    principale = { ...base, famille: 'F', theme: 'noir', citation: { texte: sujet.citation.texte, auteur: `${sujet.citation.acteur} · ${sujet.segments[0].media} · ${datePoint(sujet.segments[0].date)}`, note: PHRASES_FIXES.propos } };
  } else if (sujet.origine === 'contacts') {
    const { ville, autres } = sujet.contacts;
    principale = { ...base, famille: 'E', titre: sujet.theme, bande: { label: 'Ville de Paris', valeur: ville.valeurs[0].texte, sous: ville.valeurs[1]?.texte ?? null }, contacts: autres.map((a) => ({ label: a.libelle, valeur: a.valeurs.map((v) => v.texte).join(' ou ') })) };
  } else if (sujet.origine === 'fiche' && sujet.annuaire?.length) {
    const [k0, ...ks] = sujet.annuaire;
    principale = { ...base, famille: 'E', titre: sujet.theme, bande: { label: k0.nom, valeur: k0.valeur, sous: null }, contacts: ks.slice(0, 3).map((k) => ({ label: k.nom, valeur: k.valeur })) };
  } else if (sujet.origine === 'fiche') {
    const fiches = sujet.segments.filter((s) => s.role === 'fiche' && !/…|\.\.\./.test(s.texte));
    principale = { ...base, famille: 'C', titre: sujet.theme, lignes: fiches.slice(0, 3).map((s) => ({ label: s.acteur ?? null, texte: s.texte })) };
  } else if (q.reponse) {
    // Le pied attribue le CHIFFRE : source et date du segment qui le porte (jamais celles du document d'origine).
    const sr = q.reponse.segment;
    principale = { ...base, famille: 'B', theme: 'noir', pied: `${sr.media} · ${datePoint(sr.date) ?? ''}`.replace(/ · $/, ''), chiffre: { valeur: q.reponse.valeur, unite: q.reponse.unite }, chapo: sr.texte, question: question };
  } else if (sujet.origine === 'suivi') {
    principale = { ...base, famille: 'D', titre: sujet.theme, lignes: sujet.segments.slice(-3).map((s) => ({ label: dateLongue(s.date), texte: `${s.acteur} : ${minusculeInitiale(sansPointFinal(s.texte))}.` })) };
  } else if (sujet.illustration && question) {
    principale = { ...base, famille: 'A', titre: question, illustration: sujet.illustration, ...(sujet.tampon ? { tampon: sujet.tampon } : {}), chapo: doc?.texte ?? null };
  } else {
    principale = { ...base, famille: 'C', titre: question ?? sujet.theme, ...(sujet.tampon ? { tampon: sujet.tampon } : {}),
      lignes: [doc ? { label: LIBELLES_FIXES[1], texte: doc.texte } : null, q.constats[0] ? { label: LIBELLES_FIXES[2], texte: q.constats[0] } : null].filter(Boolean) };
  }
  if (q.reprise) principale = { ...base, famille: 'G', pied: PIED_COURT, titre: `Notre publication du ${dateLongue(q.reprise.date_origine)}`, lignes: [
    q.reprise.obsolete ? { label: LIBELLES_FIXES[3], texte: q.reprise.obsolete } : null,
    ...q.reprise.nouveaux.slice(-2).map((s) => ({ label: LIBELLES_FIXES[4], texte: avecAttribution(s) })),
    question ? { label: LIBELLES_FIXES[2], texte: question } : null].filter(Boolean) };
  // Carte détail (carrousel) : chronologie D pour un suivi, sinon document + question (C).
  const fichesSuite = sujet.origine === 'fiche' ? sujet.segments.filter((s) => s.role === 'fiche' && !/…|\.\.\./.test(s.texte)).slice(sujet.annuaire?.length ? 0 : 3) : [];
  const detail = sujet.origine === 'fiche' ? (fichesSuite.length ? { ...base, famille: 'C', titre: sujet.theme, lignes: fichesSuite.slice(0, 3).map((s) => ({ label: s.acteur ?? null, texte: s.texte })) } : null)
    : sujet.origine === 'suivi' || sujet.origine === 'contacts' || sujet.origine === 'parole' ? null
    : { ...base, famille: 'C', titre: sujet.theme, ...(sujet.tampon && principale.famille !== 'A' && principale.famille !== 'C' ? { tampon: sujet.tampon } : {}),
      lignes: [doc ? { label: LIBELLES_FIXES[1], texte: doc.texte } : null, question ? { label: LIBELLES_FIXES[0], texte: question } : null].filter(Boolean) };
  // Écrans de reel (10–15 s, 3 temps, lisibles sans le son).
  const reel = [
    { ...principale, mise: 'reel' },
    doc || q.declencheur ? { ...base, mise: 'reel', famille: 'D', theme: 'noir', titre: sujet.theme, lignes: [(doc ?? q.declencheur)].map((s) => ({ label: dateLongue(s.date), texte: ph1.length > 1 && !ph1.slice(1).some((x) => RE_ABSENCE.test(x)) ? ph1[0] : s.texte })) } : null,
    { ...base, mise: 'reel', famille: 'A', titre: question ?? sujet.theme, illustration: sujet.illustration ?? undefined, chapo: LIBELLES_FIXES[5] },
  ].filter(Boolean).map((c) => (c.illustration ? c : (({ illustration, ...r }) => r)(c)));
  return { portrait: ajusterCarte({ ...principale, mise: 'portrait' }), paysage: ajusterCarte({ ...principale, mise: 'paysage' }), ...(detail ? { detail: ajusterCarte({ ...detail, mise: 'portrait' }) } : {}), reel: reel.map(ajusterCarte) };
}

// Budgets mesurés au rendu réel (23/12, Chrome sans interface, gabarit sny-v2) : le pied n'est jamais mis à l'échelle ni renvoyé à la ligne ; une chronologie trop
// longue pour la mise est raccourcie par ses étapes LES PLUS ANCIENNES (la chronologie complète reste dans les textes). Jamais une phrase coupée. PURE et déterministe.
const BUDGET_PIED = { portrait: 40, paysage: 72, reel: 40 };
const BUDGET_LIGNES = { portrait: 700, paysage: 600, reel: 520 };
const PIED_COURT = 'Dossier Paris · SousNosYeux';
function ajusterCarte(c) {
  const r = { ...c };
  if (r.pied && [...r.pied].length > (BUDGET_PIED[r.mise] ?? 36)) r.pied = PIED_COURT;
  if (r.famille === 'D' && Array.isArray(r.lignes)) {
    const poids = (ls) => ls.reduce((a, l) => a + [...l.texte].length + [...(l.label ?? '')].length, 0) + [...(r.titre ?? '')].length;
    let ls = r.lignes;
    while (ls.length > 1 && poids(ls) > (BUDGET_LIGNES[r.mise] ?? 600)) ls = ls.slice(1);
    r.lignes = ls;
  }
  return r;
}

/** Segments AUTORISÉS sur les cartes : textes des segments, phrases, questions, constats, dates, attributions, libellés de contacts — tous issus de la matière. */
function autorisesDe(sujet, q, cartes) {
  const a = new Set();
  const ajoute = (x) => { if (x != null && String(x).trim()) a.add(String(x)); };
  for (const s of sujet.segments) {
    ajoute(s.texte); phrases(s.texte).forEach(ajoute); ajoute(dateLongue(s.date)); ajoute(avecAttribution(s));
    ajoute(`${s.acteur} : ${minusculeInitiale(sansPointFinal(s.texte))}.`);
    if (s.media) ajoute(`${s.media} · ${datePoint(s.date) ?? ''}`.replace(/ · $/, ''));
  }
  [...sujet.questions, ...sujet.constats, sujet.theme, `Paris / ${sujet.theme}`, 'Dossier Paris · SousNosYeux', 'Ville de Paris', accrocheSociale(sujet.accroche).texte].forEach(ajoute);
  if (sujet.tampon) { ajoute(sujet.tampon.terme); ajoute(sujet.tampon.attribution); }
  if (sujet.citation) { ajoute(sujet.citation.texte); ajoute(`${sujet.citation.acteur} · ${sujet.segments[0].media} · ${datePoint(sujet.segments[0].date)}`); }
  if (sujet.contacts) { const { ville, autres } = sujet.contacts; ville.valeurs.forEach((v) => ajoute(v.texte)); autres.forEach((x) => { ajoute(x.libelle); ajoute(x.valeurs.map((v) => v.texte).join(' ou ')); }); }
  if (sujet.origine === 'fiche') { ajoute(`Ressources parents / ${sujet.theme}`); ajoute(PHRASES_FIXES.piedFiche); sujet.segments.forEach((s) => ajoute(s.acteur)); (sujet.annuaire || []).forEach((k) => { ajoute(k.nom); ajoute(k.valeur); }); }
  if (q.reponse) { ajoute(q.reponse.valeur); ajoute(q.reponse.unite); }
  if (q.reprise) ajoute(`Notre publication du ${dateLongue(q.reprise.date_origine)}`);
  void cartes;
  return [...a];
}

/**
 * @returns {{ok:boolean, motifs:string[], textes?:object, cartes?:object, autorises?:string[], storyboard?:object, presentation?:object, empreintes?:object}}
 */
export function composerSujet(sujet, ctx) {
  const q = ctx.qualification ?? qualifierSujet(sujet, ctx);
  if (!q.ok) return { ok: false, motifs: q.motifs, qualification: q };
  const brut = sujet;
  sujet = epurer(sujet, q.contredites);                // la phrase d'absence contredite ne figure ni dans les textes, ni sur les cartes
  const ig = composerLong(sujet, q, 'instagram'), fb = composerLong(sujet, q, 'facebook');
  if (!ig.ok || !fb.ok) return { ok: false, motifs: [...(ig.motifs || []), ...(fb.motifs || [])], qualification: q };
  const x = composerX(sujet, q);
  const cartes = cartesDe(sujet, q);
  const textes = { instagram: ig.texte, facebook: fb.texte, facebook_commentaire: premierCommentaire(sujet), x: x.ok ? x.texte : null, x_motifs: x.ok ? [] : x.motifs };
  const autorises = autorisesDe(sujet, q, cartes);
  const presentation = presentationDe(sujet, q, x, cartes);
  const storyboard = storyboardDe(cartes);
  void brut;
  const comp = { ok: true, motifs: [], sujet_id: sujet.id, empreinte_matiere: sujet.empreinte, qualification: q, textes, cartes, autorises, storyboard, presentation };
  comp.empreintes = { instagram: sha({ m: sujet.empreinte, t: textes.instagram, c: cartes.portrait }), facebook: sha({ m: sujet.empreinte, t: textes.facebook, c: cartes.portrait }), x: textes.x ? sha({ m: sujet.empreinte, t: textes.x, c: cartes.paysage }) : null };
  return comp;
}

function presentationDe(sujet, q, x, cartes) {
  const ri = q.reprise_identique;
  const pourquoi = q.type === 'reprise_identique' ? `contenu pérenne : dernière diffusion le ${dateLongue(ri.derniere)} (${ri.par.join(', ')}), délai de ${ri.delai} jours atteint sur ${ri.canaux.join(', ')} ; repris à l’identique, sa stabilité en fait la valeur`
    : q.type === 'reprise' ? `élément nouveau depuis notre publication du ${dateLongue(q.reprise.date_origine)}`
    : q.type === 'actualite' || q.type === 'suivi' || q.type === 'reponse' ? `élément publié le ${dateLongue(q.declencheur?.date)} (${q.declencheur?.media}), il y a moins de ${FENETRE_ACTUALITE_J} jours`
      : 'contenu de fond (aucun élément de moins de 7 jours) : présenté comme tel, jamais comme une actualité';
  return {
    titre: `${sujet.origine === 'fiche' ? 'Ressources parents' : sujet.territoire === 'paris' ? 'Paris' : sujet.territoire} — ${sujet.theme}`,
    pourquoi_aujourdhui: pourquoi,
    declencheur: q.declencheur ? `${q.declencheur.media}, ${dateLongue(q.declencheur.date)}` : null,
    type: TYPES[q.type], angle: q.angle ? `${q.angle} — ${ANGLES[q.angle]}` : sujet.nature === 'association' ? 'présentation d’initiative' : sujet.nature === 'conseils' ? 'conseils aux parents' : 'ressource pratique',
    apport_sny: apportDe(sujet, q) ?? (q.reprise ? `mise à jour de notre publication du ${dateLongue(q.reprise.date_origine)}` : null),
    question: q.questions[0] ?? null, reponse: q.reponse ? avecAttribution(q.reponse.segment) : null,
    nouveau: ri ? `reprise à l’identique — dernière diffusion le ${dateLongue(ri.derniere)}${ri.modifie ? ' ; la page a été mise à jour depuis' : ''}` : q.reprise ? `reprise contextualisée — publication d’origine du ${dateLongue(q.reprise.date_origine)} ; nouveau : ${q.reprise.nouveaux.map((s) => `${s.media} (${dateLongue(s.date)})`).join(', ')}${q.reprise.obsolete ? ` ; question devenue obsolète : « ${q.reprise.obsolete} »` : ''}` : 'nouveau',
    reserves: [...(sujet.revue_humaine ? ['prise de parole publique : relecture humaine obligatoire avant tout GO'] : []), ...(q.alertes || []),
      ...(ri ? [`reprise : avant GO, vérifier contacts et liens (page vérifiée le ${dateLongue(sujet.consulte) ?? '—'}), les publications déjà faites ou confiées à Muse, et l’intérêt de la reprise aujourd’hui ; un GO par réseau`] : []), ...(q.contredites.length ? ['phrase d’absence retirée : l’information figure dans une autre source'] : []), ...(x.ok ? [] : x.motifs)],
    destination: sujet.destination, illustration: cartes?.portrait?.illustration ? `illustration réutilisée : ${cartes.portrait.illustration}` : 'composition typographique (aucune illustration ne correspond au sens : opportunité à signaler à Muse)',
  };
}

function storyboardDe(cartes) {
  const d = [4.5, 4.5, 4];
  return { format: '1080×1920, 13 s, 3 temps, lisible sans le son (aucune voix requise), transitions coupées', ecrans: cartes.reel.map((c, i) => ({ temps: `${d.slice(0, i).reduce((a, b) => a + b, 0)}–${d.slice(0, i + 1).reduce((a, b) => a + b, 0)} s`, famille: c.famille, texte_ecran: [c.titre, c.chapo, ...(c.lignes || []).map((l) => `${l.label ?? ''} ${l.texte}`.trim()), c.citation?.texte].filter(Boolean) })),
    production: 'Écrans fournis en PNG (rendu sny-v2) ; montage vidéo et voix éventuelle : Muse (aucune chaîne vidéo reconstruite ici).' };
}

// ---------------------------------------------------------------------
// CONTRÔLEUR INDÉPENDANT. PURE.
// ---------------------------------------------------------------------
const RE_EMOJI = /\p{Extended_Pictographic}/u;
/** Résidu d'un texte une fois retirés : segments validés (et leurs phrases), phrases fixes, attributions, URLs autorisées, dates, puces, hashtags et ponctuation. */
export function residu(texte, sujet, q) {
  let t = String(texte);
  const morceaux = new Set();
  for (const s of sujet.segments) {
    for (const v of [s.texte, ...phrases(s.texte)]) { morceaux.add(sansPointFinal(v)); morceaux.add(minusculeInitiale(sansPointFinal(v))); }
    if (s.media) morceaux.add(attr(s));
    if (s.acteur) morceaux.add(s.acteur);
    if (s.media) morceaux.add(s.media);
    if (s.date) morceaux.add(dateLongue(s.date));
  }
  for (const v of [...sujet.questions, ...sujet.constats, sujet.theme, accrocheSociale(sujet.accroche).texte].filter(Boolean)) morceaux.add(sansPointFinal(v));
  if (sujet.citation) { morceaux.add(sujet.citation.texte); morceaux.add(sujet.citation.acteur); }
  if (sujet.contacts) { const { ville, autres } = sujet.contacts; morceaux.add(ville.libelle); ville.valeurs.forEach((v) => morceaux.add(v.texte)); autres.forEach((a) => { morceaux.add(a.libelle); a.valeurs.forEach((v) => morceaux.add(v.texte)); }); }
  for (const f of Object.values(PHRASES_FIXES)) morceaux.add(f);
  for (const u of [...Object.values(DESTINATIONS), ...sujet.segments.map((s) => s.url).filter(Boolean)]) morceaux.add(u);
  morceaux.add(HASHTAGS); morceaux.add(HASHTAGS_PARENTS); morceaux.add('Sources :'); morceaux.add('date non indiquée');
  if (q?.reprise) morceaux.add(`Mise à jour de notre publication du ${dateLongue(q.reprise.date_origine)}.`);
  if (sujet.consulte) morceaux.add(`Sources consultées le ${dateLongue(sujet.consulte)}.`);
  for (const m of [...morceaux].filter(Boolean).sort((a, b) => b.length - a.length)) t = t.split(m).join(' ');
  return t.replace(/[\s•·—–:;,.()«»?!'’\-]+/gu, '').trim();
}

/** @returns {{ok:boolean, controles:{nom:string, ok:boolean, detail:string}[]}} */
export function verifierComposition(comp, sujet) {
  const c = [];
  const ok = (nom, cond, detail = '') => c.push({ nom, ok: !!cond, detail: cond ? '' : String(detail).slice(0, 300) });
  const q = comp.qualification;
  // Accroche sociale : revalidée ici, indépendamment du constructeur du sujet (une question, sans chiffre, approuvée dans la page).
  if (sujet.accroche != null) ok('accroche sociale : une seule question, sans chiffre ni troncature', accrocheSociale(sujet.accroche).texte === sujet.accroche, sujet.accroche);
  const textes = [comp.textes.instagram, comp.textes.facebook, comp.textes.x, comp.textes.facebook_commentaire].filter(Boolean);
  for (const [k, t] of Object.entries({ instagram: comp.textes.instagram, facebook: comp.textes.facebook, x: comp.textes.x, commentaire: comp.textes.facebook_commentaire })) {
    if (!t) continue;
    const r = residu(t, sujet, q);
    ok(`${k} : chaque phrase provient d’un segment validé ou de la liste fermée`, !r, r);
  }
  ok('X ≤ 280 caractères (comptage pondéré, URL = 23), jamais coupé', !comp.textes.x || poidsX(comp.textes.x) <= LIMITE_X, comp.textes.x ? poidsX(comp.textes.x) : '');
  ok('Instagram et Facebook ≤ 2200 caractères', [comp.textes.instagram, comp.textes.facebook].every((t) => [...t].length <= LIMITE_IG));
  ok('au plus deux hashtags par texte', textes.every((t) => (t.match(/(^|\s)#\p{L}/gu) || []).length <= MAX_HASHTAGS));
  const horsSegments = (t) => sujet.segments.reduce((a, s) => a.split(s.texte).join(' '), t);
  ok('aucun emoji, aucun « … » hors citation exacte d’un segment', textes.every((t) => !RE_EMOJI.test(t) && !/…|\.\.\./.test(horsSegments(t))));
  const urls = textes.flatMap((t) => t.match(/https?:\/\/\S+/g) || []);
  const permises = new Set([...Object.values(DESTINATIONS), ...sujet.segments.map((s) => s.url).filter(Boolean)]);
  ok('liens : destinations SNY et sources citées seulement', urls.every((u) => permises.has(u)), urls.filter((u) => !permises.has(u)).join(' '));
  ok('liens des textes publiés : uniquement SousNosYeux (les sources vont en premier commentaire)', [comp.textes.instagram, comp.textes.facebook, comp.textes.x].filter(Boolean).every((t) => (t.match(/https?:\/\/\S+/g) || []).every((u) => u.startsWith(SITE))));
  ok('chaque fait est attribué (média et date) dans les textes longs', sujet.origine === 'contacts' || sujet.origine === 'fiche' || sujet.segments.filter((s) => s.role !== 'retour' || comp.textes.instagram.includes(s.acteur)).every((s) => !comp.textes.instagram.includes(sansPointFinal(s.texte)) || comp.textes.instagram.includes(s.media)));
  ok('une réponse documentée remplace la question devenue obsolète', !q.reponse || ![comp.textes.instagram, comp.textes.facebook, comp.textes.x].filter(Boolean).some((t) => t.includes(sujet.questions[0])));
  ok('aucune phrase d’absence contredite par une autre source', !q.contredites.some((p) => textes.some((t) => t.includes(sansPointFinal(p)))));
  const cartes = [comp.cartes.portrait, comp.cartes.paysage, comp.cartes.detail, ...comp.cartes.reel].filter(Boolean);
  for (const k of cartes) { const v = verifierCarte(k, comp.autorises); ok(`carte ${k.famille}/${k.mise} : ${v.ok ? 'conforme' : 'non conforme'}`, v.ok, v.controles.filter((x) => !x.ok).map((x) => `${x.nom} ${x.detail}`).join(' ; ')); }
  ok('tampon de statut : seulement un statut déclaré par la Ville, périmètre clair, auteur et date', cartes.every((k) => !k.tampon || (sujet.tampon && k.tampon.terme === sujet.tampon.terme && ['fait_selon_ville', 'en_cours_selon_ville'].includes(sujet.statut_ville))));
  ok('prise de parole publique : marquée pour relecture humaine', sujet.origine !== 'parole' || (sujet.revue_humaine && comp.presentation.reserves.some((r) => /relecture humaine/.test(r))));
  // Le premier commentaire (sources) est publié À LA MAIN : le post Facebook doit rester compréhensible s'il n'est pas encore visible.
  ok('Facebook compréhensible sans le premier commentaire (aucun renvoi hors de la phrase fixe)', !/ci-dessous|en commentaire|voir commentaire/i.test(comp.textes.facebook.split(PHRASES_FIXES.commentaire).join('')));
  ok('cartes distinctes (aucun visuel identique répété)', new Set(cartes.map((k) => JSON.stringify(k))).size === cartes.length);
  return { ok: c.every((x) => x.ok), controles: c };
}

// ---------------------------------------------------------------------
// SÉLECTION DU JOUR. PURE. Une meilleure proposition ; une seconde seulement si elle apporte une valeur distincte (autre catégorie ET autre famille de carte).
// ---------------------------------------------------------------------
const RANG_TYPE = { reponse: 0, actualite: 1, suivi: 1, reprise: 2, fond: 3, reprise_identique: 4 };
/**
 * @param {object[]} sujets
 * @param {{aujourdhui:string, historique?:object[], muse?:object[], pause?:boolean, max?:number}} ctx
 * @returns {{retenus:object[], ecartes:{id:string, motif:string}[]}}
 */
export function selectionnerDuJour(sujets, ctx) {
  const ecartes = [], prets = [];
  if (ctx.pause) return { retenus: [], ecartes: sujets.map((s) => ({ id: s.id, motif: 'pause éditoriale : réévalué à la reprise' })) };
  const recents = (ctx.historique || []).filter((h) => h.date && jours(h.date, ctx.aujourdhui) <= 14);
  const parts = Object.fromEntries(Object.keys(MIX_FOND).map((k) => [k, recents.filter((h) => h.categorie === k).length]));
  const total = Object.values(parts).reduce((a, b) => a + b, 0) || 1;
  for (const s of sujets) {
    const q = qualifierSujet(s, ctx);
    if (!q.ok) { ecartes.push({ id: s.id, motif: q.motifs.join(' ; ') }); continue; }
    if (q.report) { ecartes.push({ id: s.id, motif: q.report }); continue; }
    const comp = composerSujet(s, { ...ctx, qualification: q });
    if (!comp.ok) { ecartes.push({ id: s.id, motif: comp.motifs.join(' ; ') }); continue; }
    const v = verifierComposition(comp, s);
    if (!v.ok) { ecartes.push({ id: s.id, motif: `contrôleur : ${v.controles.filter((x) => !x.ok).map((x) => x.nom).join(' ; ')}` }); continue; }
    // Réseaux réellement proposables : éligibles (délais) ET composables (X exige une variante ≤ 280). Aucun ⇒ écarté : un réseau sans format ne rend jamais un sujet éligible.
    const canaux = (q.canaux ?? CANAUX_SOCIAUX).filter((k) => k !== 'x' || !!comp.textes.x);
    if (!canaux.length) { ecartes.push({ id: s.id, motif: `aucun réseau proposable : délai de reprise non atteint là où le format existe${q.reprise_identique ? ` (dernière diffusion le ${dateLongue(q.reprise_identique.derniere)})` : ''}` }); continue; }
    q.canaux = canaux;
    const deficit = (MIX_FOND[s.categorie] ?? 0) - parts[s.categorie] / total;     // fond : catégorie sous-représentée d'abord (souple)
    const dernier = recents.filter((h) => h.sujet_id === s.id).length;
    prets.push({ sujet: s, q, comp, v, cle: [RANG_TYPE[q.type] ?? 9, ['fond', 'reprise_identique'].includes(q.type) ? -deficit : 0, dernier, q.declencheur?.date ? -Date.parse(q.declencheur.date) : 0, s.id] });
  }
  prets.sort((a, b) => { for (let i = 0; i < a.cle.length; i++) { if (a.cle[i] < b.cle[i]) return -1; if (a.cle[i] > b.cle[i]) return 1; } return 0; });
  const retenus = [];
  for (const p of prets) {
    if (!retenus.length) { retenus.push(p); continue; }
    const r0 = retenus[0];
    const urlsRecentes = (x) => new Set(x.sujet.segments.filter((s) => s.url && RE_ISO.test(s.date || '') && jours(s.date, ctx.aujourdhui) <= FENETRE_ACTUALITE_J).map((s) => s.url));
    const communes = [...urlsRecentes(p)].filter((u) => urlsRecentes(r0).has(u));
    const memeDeclencheur = !!p.q.declencheur?.url && p.q.declencheur.url === r0.q.declencheur?.url;
    const distinct = p.comp.cartes.portrait.famille !== r0.comp.cartes.portrait.famille && p.sujet.theme !== r0.sujet.theme && !communes.length && !memeDeclencheur;
    if (retenus.length < (ctx.max ?? 2) && distinct) retenus.push(p);
    else ecartes.push({ id: p.sujet.id, conserve: true, motif: retenus.length >= (ctx.max ?? 2) ? 'conservé pour un prochain passage (au plus 2 propositions de fond ouvertes et 2 par jour)' : 'valeur trop proche de la proposition retenue (même famille de carte, même thème ou même source récente)' });
  }
  return { retenus, ecartes };
}
