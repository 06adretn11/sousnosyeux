// =====================================================================
// scripts/lib/muse-inbox.mjs — LECTEUR de l'archive Muse (dépôt privé 06adretn11/sny-muse-inbox) et premier ENRICHISSEMENT de fiche qui relie Instagram et la presse.
//
//   instagram/AAAA-MM-JJ.md (Markdown v1 : un bloc ```json) ── lecture SEULE, commit épinglé ──► signaux
//     signal = une publication Instagram repérée par Muse. Le résumé de Muse sert au REPÉRAGE ; il n'est jamais une preuve.
//     repérage  (classer, sources-suivies) → affaire candidate unique ? sinon : annonce transversale · position générale · rattachement suspendu (aucun lien forcé)
//     preuve    le POST ORIGINAL effectivement lu (légende, Business Discovery) : même auteur, même date, rattachement CONFIRMÉ par son texte
//     fait      une PAROLE attribuée au compte (identité vérifiée au registre des acteurs), citation littérale de la légende, circuit ENRICHMENT existant :
//               proposition `+reactions` → décision Telegram → ACCEPT → state_proposals.facts → matière validée → « Paroles et réactions » de la FICHE
//     jamais    un statut judiciaire (PROPOSED_CHANGE = NO_CHANGE), une candidate, un Hub, une diffusion sociale ; un compte non vérifié reste une piste consignée.
//
// Fonctions PURES ou à ports injectés : la Maintenance (Neon) et le rejeu à blanc (scripts/muse-rejeu.mjs, fichier local, mémoire en fichier) exécutent le MÊME code.
// Dépôt public ⇒ journaux publics : rien de ce module ne journalise le contenu d'une publication ni un jeton ; les motifs sont des CODES.
// =====================================================================
import { createHash } from 'node:crypto';
import { canonique } from './preuve-claim.mjs';
import { classer, passages, cleDocument, empreinteSubstance, METHODE } from './sources-suivies.mjs';
import { postVersDocument } from './veille-instagram.mjs';
import { validerPseudo } from './business-discovery.mjs';
import { appliquerIdentites } from './comptes-suivis.mjs';
import { lireCouverture } from './lecture-muse.mjs';
import { fingerprint } from './etat-affaire.mjs';
import { NOM_INITIALE, NOMBRE_ENFANTS } from './paroles-attribuees.mjs';
import { relaisPresse, pisteId } from './pistes-a-qualifier.mjs';
import { jetonsEtab, actes } from './routage-veille.mjs';
import { aplatir } from './capteurs.mjs';
import { expressionPresente } from './alias-etablissements.mjs';
import { dejaConnu } from './nouveaute.mjs';
import { sourceDejaReferencee } from './fait-deja-publie.mjs';
import { messageEnrichissement } from './discovery-messages.mjs';
import { pagesSiValide, pagesParFait, construireMatiere } from './destinations.mjs';
import { lireMatiereValidee } from './matiere-validee.mjs';
import { repere } from './chronologie.mjs';

export const MUSE_VERSION = 'muse-inbox-0.1.0';
export const MOTEUR_MUSE = 'muse-inbox';
export const DEPOT_MUSE = '06adretn11/sny-muse-inbox';
export const CANAL = 'publication_acteur';          // porté par le fait : la parole est la PUBLICATION de son auteur, pas un propos rapporté par un média
export const HEURE_ATTENDUE = 17;                   // heure de Paris à partir de laquelle le fichier du jour est dû (la collecte de Muse se fait en milieu d'après-midi)
const MAX_FICHIER = 2_000_000, MAX_PUBLICATIONS = 500;
/** Convention de correction (schéma v1 strict) : même permalien dans un dépôt ultérieur, `synthese` commençant par ce préfixe. */
export const PREFIXE_CORRECTION = 'Correction : ';

const sha256 = (b) => createHash('sha256').update(b).digest('hex');
const blobGit = (buf) => createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
const cut = (s, n) => (String(s).length > n ? `${String(s).slice(0, n - 1)}…` : String(s));
const FMT_JOUR = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
const FMT_HEURE = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' });
const heureParis = (d) => Number(FMT_HEURE.formatToParts(d).find((x) => x.type === 'hour')?.value);
export const jourParis = (iso) => FMT_JOUR.format(new Date(iso));
export const jj = (d) => (d ? new Date(String(d).length === 10 ? `${d}T12:00:00Z` : d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }) : 'date inconnue');
/** Identité d'un permalien : URL sans paramètre (`?igsh=…`), barre finale unique. */
export const permalienCanonique = (u) => { try { const x = new URL(u); x.search = ''; x.hash = ''; return x.toString().replace(/\/?$/, '/'); } catch { return String(u); } };

// ---------------------------------------------------------------------
// 1. FORMAT — Markdown v1 : un seul bloc ```json ; tout écart est un MOTIF (code), jamais une exception ni un contenu recopié
// ---------------------------------------------------------------------
const RE_PERMALIEN = /^https:\/\/www\.instagram\.com\/(?:p|reel|reels|tv)\/[A-Za-z0-9_-]{5,40}\/?(?:\?[^\s#]*)?$/;
const RE_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
export const PROVENANCES = Object.freeze(['original', 'mixte', 'repartage']);

function validerPublication(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return { motif: 'PUBLICATION_NON_OBJET' };
  const permalien = typeof p.permalien === 'string' ? p.permalien.trim() : '';
  if (!RE_PERMALIEN.test(permalien)) return { motif: 'PERMALIEN_INVALIDE' };
  let compte; try { compte = validerPseudo(p.compte_auteur).toLowerCase(); } catch { return { motif: 'COMPTE_INVALIDE' }; }
  if (typeof p.publie_le !== 'string' || !RE_ISO.test(p.publie_le) || Number.isNaN(Date.parse(p.publie_le))) return { motif: 'DATE_PUBLICATION_INVALIDE' };
  const synthese = typeof p.synthese === 'string' ? p.synthese.normalize('NFC').trim() : '';
  if (!synthese || synthese.length > 2000) return { motif: 'SYNTHESE_ABSENTE_OU_TROP_LONGUE' };
  // « reprise » : libellé employé par Muse depuis le 16/12 pour un relais sans légende = « repartage » du contrat (même sens). Toute autre valeur reste refusée.
  const provenance = p.provenance === 'reprise' ? 'repartage' : p.provenance;
  if (!PROVENANCES.includes(provenance)) return { motif: 'PROVENANCE_INCONNUE' };
  const court = (v, max) => v == null || (typeof v === 'string' && v.length <= max);
  if (!court(p.etablissement, 200) || !court(p.commune, 120)) return { motif: 'LOCALISATION_INVALIDE' };
  if (p.source_primaire_url != null && !(typeof p.source_primaire_url === 'string' && /^https:\/\/\S{4,480}$/.test(p.source_primaire_url))) return { motif: 'SOURCE_PRIMAIRE_INVALIDE' };
  if (p.date_du_fait != null && !/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(String(p.date_du_fait))) return { motif: 'DATE_DU_FAIT_INVALIDE' };
  return { pub: {
    permalien: permalienCanonique(permalien), compte_auteur: compte, publie_le: p.publie_le, jour_publication: jourParis(p.publie_le), date_du_fait: p.date_du_fait ?? null,
    synthese, etablissement: p.etablissement?.trim() || null, commune: p.commune?.trim() || null, source_primaire_url: p.source_primaire_url ? canonique(p.source_primaire_url) : null, provenance,
    ...(p.lecture === undefined ? {} : { lecture: lireCouverture(p.lecture) }),
  } };
}

/**
 * @returns {{ ok:true, fichier:{version:1, collecte_le, statut, comptes_consultes:number, comptes_inaccessibles:number, publications:object[]}, rejetees:{rang:number, motif:string}[] }
 *         | { ok:false, motif:string }}
 * Fail closed : structure inconnue ⇒ fichier invalide (rien n'est traité) ; une publication invalide est écartée SEULE (motif consigné), les autres sont traitées.
 */
export function parserFichierMuse(texte) {
  const t = String(texte ?? '');
  if (!t.trim()) return { ok: false, motif: 'FICHIER_VIDE' };
  if (t.length > MAX_FICHIER) return { ok: false, motif: 'FICHIER_TROP_VOLUMINEUX' };
  const blocs = [...t.matchAll(/```json[ \t]*\r?\n([\s\S]*?)\r?\n```/g)];
  if (blocs.length !== 1) return { ok: false, motif: blocs.length ? 'FICHIER_INVALIDE:BLOCS_JSON_MULTIPLES' : 'FICHIER_INVALIDE:BLOC_JSON_ABSENT' };
  let j; try { j = JSON.parse(blocs[0][1]); } catch { return { ok: false, motif: 'FICHIER_INVALIDE:JSON_ILLISIBLE' }; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return { ok: false, motif: 'FICHIER_INVALIDE:RACINE' };
  if (j.version !== 1) return { ok: false, motif: 'FICHIER_INVALIDE:VERSION_INCONNUE' };
  if (typeof j.collecte_le !== 'string' || !RE_ISO.test(j.collecte_le) || Number.isNaN(Date.parse(j.collecte_le))) return { ok: false, motif: 'FICHIER_INVALIDE:DATE_COLLECTE' };
  if (!Array.isArray(j.publications)) return { ok: false, motif: 'FICHIER_INVALIDE:PUBLICATIONS_ABSENTES' };
  if (j.publications.length > MAX_PUBLICATIONS) return { ok: false, motif: 'FICHIER_INVALIDE:TROP_DE_PUBLICATIONS' };
  const statut = typeof j.statut === 'string' ? j.statut.slice(0, 20) : '';
  if (!['ok', 'partiel'].includes(statut)) return { ok: false, motif: `COLLECTE_NON_OK:${/^[a-z_]{1,20}$/.test(statut) ? statut : 'inconnu'}` };
  const publications = [], rejetees = [], corrections = [], vus = new Set();
  j.publications.forEach((p, i) => {
    const v = validerPublication(p);
    if (v.motif) { rejetees.push({ rang: i + 1, motif: v.motif }); return; }
    // Convention de correction (schéma v1 inchangé) : MÊME permalien, dépôt ultérieur, `synthese` commençant par « Correction : ».
    // Jamais traitée comme une publication nouvelle : consignée pour réexamen manuel (aucune proposition).
    if (v.pub.synthese.startsWith(PREFIXE_CORRECTION)) {
      if (!corrections.some((x) => x.cible === v.pub.permalien)) corrections.push({ cible: v.pub.permalien, rang: i + 1, compte: v.pub.compte_auteur });
      return;
    }
    if (vus.has(v.pub.permalien)) { rejetees.push({ rang: i + 1, motif: 'PERMALIEN_EN_DOUBLE_DANS_LE_FICHIER' }); return; }
    vus.add(v.pub.permalien); publications.push(v.pub);
  });
  // Collecte « partiel » : motifs DISPONIBLES du fichier conservés tels quels pour le rapport (comptes inaccessibles = pseudos validés ; erreurs = codes courts, jamais de texte libre).
  const comptesInaccessibles = (Array.isArray(j.comptes_inaccessibles) ? j.comptes_inaccessibles : []).slice(0, 100).map((c) => { try { return validerPseudo(typeof c === 'object' && c ? c.compte ?? c.pseudo : c).toLowerCase(); } catch { return null; } }).filter(Boolean);
  const erreursCollecte = (Array.isArray(j.erreurs) ? j.erreurs : []).slice(0, 50).map((x) => (typeof x === 'string' ? x : x && typeof x === 'object' ? x.code ?? x.motif ?? x.type : null))
    .map((m) => (typeof m === 'string' && /^[A-Za-z0-9_:. -]{1,60}$/.test(m.trim()) ? m.trim() : 'ERREUR_NON_CODEE')).filter((m, i, a) => a.indexOf(m) === i);
  return { ok: true, fichier: { version: 1, collecte_le: j.collecte_le, statut, comptes_consultes: Array.isArray(j.comptes_consultes) ? j.comptes_consultes.length : 0,
    comptes_inaccessibles: Array.isArray(j.comptes_inaccessibles) ? j.comptes_inaccessibles.length : 0, comptes_inaccessibles_liste: comptesInaccessibles, erreurs_collecte: erreursCollecte, publications, corrections }, rejetees };
}

// ---------------------------------------------------------------------
// 2. LECTURE SEULE — dépôt privé (accès dédié) ou fichier local (rejeu)
// ---------------------------------------------------------------------
/** Fichier local (rejeu à blanc) : même analyse, même empreinte ; `blob` = identifiant Git du contenu (comparable à celui du commit lu par le dépôt). */
export function lireFichierLocal(texte, chemin, commit = null) {
  const buf = Buffer.from(String(texte), 'utf8');
  return { ok: true, chemin, commit: /^[0-9a-f]{40}$/.test(commit ?? '') ? commit : 'local', blob: blobGit(buf), sha256: sha256(buf), texte: buf.toString('utf8') };
}

/**
 * Lecture du fichier d'un jour dans le dépôt privé : deux appels GET (commit le plus récent qui touche le fichier, puis contenu AU COMMIT lu — jamais « main » flottant).
 * Jeton : `SNY_MUSE_INBOX_TOKEN`, jeton à grain fin, lecture seule du contenu de CE dépôt (jamais le jeton d'écriture du dépôt applicatif). Jamais journalisé.
 */
export async function lireDepotMuse({ jour, jeton, depot = DEPOT_MUSE, branche = 'main', fetchImpl = fetch, timeoutMs = 20000 }) {
  const chemin = `instagram/${jour}.md`;
  const base = { jour, chemin };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour || '')) return { ok: false, ...base, motif: 'JOUR_INVALIDE' };
  if (!/^[A-Za-z0-9_]{20,255}$/.test(String(jeton ?? ''))) return { ok: false, ...base, motif: 'ACCES_DEPOT_ABSENT' };
  const entetes = { authorization: `Bearer ${jeton}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'sousnosyeux-maintenance' };
  const appel = async (url) => {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
    try { const r = await fetchImpl(url, { headers: entetes, signal: ctl.signal, redirect: 'error' }); return { status: r.status, corps: await r.json().catch(() => null) }; }
    catch { return { status: 0, corps: null }; } finally { clearTimeout(t); }
  };
  const motifHttp = (s) => (s === 401 || s === 403 || s === 404 ? 'ACCES_DEPOT_REFUSE' : s === 429 ? 'ACCES_DEPOT_LIMITE' : s === 0 ? 'ACCES_DEPOT_RESEAU' : `ACCES_DEPOT_HTTP_${s >= 500 ? '5XX' : s}`);
  const c = await appel(`https://api.github.com/repos/${depot}/commits?path=${encodeURIComponent(chemin)}&sha=${encodeURIComponent(branche)}&per_page=1`);
  if (c.status !== 200 || !Array.isArray(c.corps)) return { ok: false, ...base, motif: motifHttp(c.status) };
  if (!c.corps.length) return { ok: false, ...base, motif: 'ABSENT' };
  const commit = String(c.corps[0]?.sha ?? '');
  if (!/^[0-9a-f]{40}$/.test(commit)) return { ok: false, ...base, motif: 'COMMIT_ILLISIBLE' };
  const f = await appel(`https://api.github.com/repos/${depot}/contents/${chemin.split('/').map(encodeURIComponent).join('/')}?ref=${commit}`);
  if (f.status !== 200 || f.corps?.encoding !== 'base64' || typeof f.corps?.content !== 'string') return { ok: false, ...base, commit, motif: f.status === 200 ? 'CONTENU_ILLISIBLE' : motifHttp(f.status) };
  const buf = Buffer.from(f.corps.content, 'base64');
  if (buf.length > MAX_FICHIER) return { ok: false, ...base, commit, motif: 'FICHIER_TROP_VOLUMINEUX' };
  if (blobGit(buf) !== f.corps.sha) return { ok: false, ...base, commit, motif: 'CONTENU_INCOHERENT' };   // le contenu reçu n'est pas celui du blob annoncé
  return { ok: true, ...base, commit, blob: f.corps.sha, sha256: sha256(buf), texte: buf.toString('utf8') };
}

/**
 * REPRISE à l'activation de la filière « contributions » (data/contributions-activation.json, « reprise_depuis ») : avant elle, une position écartée par le tri, ou une
 * piste dont l'ancien envoi groupé a effacé l'extrait, est marquée « lue ». Ces issues-là, et elles seules, sont RELUES une fois. Tout le reste (parole déjà proposée,
 * affaire, veille, témoignage écarté) garde sa mémoire. Une publication remise à la veille d'une affaire ne l'est pas une seconde fois (signalerVeille neutre).
 */
export const TRANCHE_REPRISE = 7; // jours d'archive relus par passage
/** Tranche suivante de la reprise. `curseur` : premier jour non encore relu (null au départ) ou « termine ». @returns {{ jours:string[], suite:string }|null} */
export function trancheReprise({ depuis, curseur = null, jusqua, taille = TRANCHE_REPRISE }) {
  const J = /^\d{4}-\d{2}-\d{2}$/; if (!J.test(depuis ?? '') || !J.test(jusqua ?? '') || curseur === 'termine') return null;
  const debut = J.test(curseur ?? '') ? curseur : depuis; if (debut > jusqua) return null;
  const jours = []; let t = Date.parse(debut + 'T00:00:00Z'); while (jours.length < taille) { const j = new Date(t).toISOString().slice(0, 10); if (j > jusqua) break; jours.push(j); t += 864e5; }
  const suite = new Date(t).toISOString().slice(0, 10); return { jours, suite: suite > jusqua ? 'termine' : suite };
}
/** Stock préservé : jours attendus depuis `depuis` et fichiers absents de l'archive. Ne lit aucun contenu. */
export function etatStock({ depuis, jusqua, fichiers }) {
  const la = new Set(fichiers.map((f) => /^(\d{4}-\d{2}-\d{2})\.md$/.exec(f)?.[1])); const attendus = trancheReprise({ depuis, jusqua, taille: 4000 })?.jours ?? [];
  return { jours: attendus.length, presents: attendus.filter((j) => la.has(j)).length, manquants: attendus.filter((j) => !la.has(j)) };
}
/** Noms des fichiers de l'archive (un seul GET, lecture seule). Null : non vérifié, jamais « rien ne manque ». */
export async function listerArchive({ jeton, depot = DEPOT_MUSE, fetchImpl = fetch }) {
  if (!/^[A-Za-z0-9_]{20,255}$/.test(String(jeton ?? ''))) return null;
  try { const r = await fetchImpl(`https://api.github.com/repos/${depot}/contents/instagram?ref=main`, { headers: { authorization: `Bearer ${jeton}`, accept: 'application/vnd.github+json', 'user-agent': 'sousnosyeux-maintenance' }, redirect: 'error', signal: AbortSignal.timeout(20000) }); const l = r.status === 200 ? await r.json() : null; return Array.isArray(l) ? l.map((x) => String(x.name)) : null; } catch { return null; }
}
const RELISIBLES = /MUSE:(?:POSITION_GENERALE|HORS_PERIMETRE|ANNONCE_TRANSVERSALE_A_EXAMINER|PISTE_A_QUALIFIER)$/;
export const relisible = (ligne) => ligne?.fetch_status === 'OK' && RELISIBLES.test(String(ligne.resolution_method ?? ''));
/** `permis` : permaliens des jours de la TRANCHE en cours (null = tous). Le passage quotidien normal n'est jamais relu. */
export function portsReprise(ports, memoire, permis = null) {
  const relus = new Set();
  return { ...ports, relus, connu: (p) => { const l = memoire.get(cleDocument(p)); if (relisible(l) && !relus.has(p) && (!permis || permis.has(p))) { relus.add(p); return false; } return ports.connu(p); },
    signalerVeille: ports.signalerVeille && (async (x) => (relus.has(x.url) ? 'deja_signale' : ports.signalerVeille(x))) };
}
/** Jours à lire : aujourd'hui et la veille (heure de Paris) ; les publications déjà traitées sont reconnues par leur permalien (mémoire), jamais retraitées. */
export function joursALire(maintenant = new Date().toISOString(), n = 2) {
  const t = Date.parse(maintenant); const jours = [];
  for (let i = 0; i < n; i++) jours.push(jourParis(new Date(t - i * 864e5).toISOString()));
  return jours;
}
export const fichierAttendu = (jour, maintenant) => jour < jourParis(maintenant) || (jour === jourParis(maintenant) && heureParis(new Date(maintenant)) >= HEURE_ATTENDUE);

/**
 * Lit et analyse les fichiers des jours demandés. Absent, en retard, inaccessible ou invalide : le MOTIF est consigné et le cycle continue (aucune exception).
 * @param {{ jours:string[], lire:(jour:string)=>Promise<object>, maintenant?:string }} o
 */
export async function lireFichiersMuse({ jours, lire, maintenant = new Date().toISOString() }) {
  const sortie = [];
  for (const jour of jours) {
    let r; try { r = await lire(jour); } catch { r = { ok: false, jour, chemin: `instagram/${jour}.md`, motif: 'ACCES_DEPOT_ERREUR' }; }
    const base = { jour, chemin: r.chemin ?? `instagram/${jour}.md`, commit: r.commit ?? null, blob: r.blob ?? null, sha256: r.sha256 ?? null };
    if (!r.ok) {
      const absent = r.motif === 'ABSENT';
      sortie.push({ ...base, resultat: absent ? (fichierAttendu(jour, maintenant) ? 'EN_RETARD' : 'PAS_ENCORE_ATTENDU') : r.motif.startsWith('ACCES') || r.motif === 'JOUR_INVALIDE' ? 'INACCESSIBLE' : 'INVALIDE', motif: r.motif });
      continue;
    }
    const a = parserFichierMuse(r.texte);
    if (!a.ok) { sortie.push({ ...base, resultat: 'INVALIDE', motif: a.motif }); continue; }
    sortie.push({ ...base, resultat: 'LU', motif: null, fichier: a.fichier, rejetees: a.rejetees });
  }
  return sortie;
}

// ---------------------------------------------------------------------
// 3. REGISTRE DES ACTEURS — compte → organisme ; identité VÉRIFIÉE ou piste
// ---------------------------------------------------------------------
/** Identité vérifiée = organisme daté (`verifie_le`) dont l'identité n'est pas « à confirmer » et dont la page du compte ne porte pas de réserve. Sinon : piste. */
export const identiteVerifiee = (o, page) => Boolean(o?.verifie_le) && o.role !== 'identite_a_confirmer' && page?.identite_non_demontree !== true;
/** `identites` : décisions humaines (data/comptes-suivis.json) ; elles priment sur le registre, dans les deux sens. */
export function indexComptes(registre, identites = null, jour = new Date().toISOString().slice(0, 10)) {
  const m = new Map();
  // Comptes SUIVIS (veille, suivi.pages) et comptes seulement IDENTIFIÉS (comptes_identifies : reconnus quand Muse les signale, jamais collectés).
  for (const o of registre.organismes || []) for (const p of [...(o.suivi?.pages || []), ...(o.comptes_identifies || []).filter((c) => c.reseau === 'instagram').map((c) => ({ ...c, type: 'instagram' }))]) {
    if (p.type !== 'instagram' || !p.compte) continue;
    const cle = String(p.compte).toLowerCase();
    // un même compte déclaré par deux organismes : identité ambiguë, jamais vérifiée
    m.set(cle, m.has(cle) && m.get(cle).organisme.id !== o.id ? { ...m.get(cle), identite_verifiee: false, ambigu: true } : { organisme: o, page: p, acteur_id: o.id, identite_verifiee: identiteVerifiee(o, p) });
  }
  if (identites) appliquerIdentites(m, identites, jour, registre.organismes || []);
  return m;
}

// ---------------------------------------------------------------------
// 4. LA PAROLE — citation LITTÉRALE de la légende lue ; aucune paraphrase
// ---------------------------------------------------------------------
const CTA = /\b(?:lien (?:en|dans la) bio|abonn(?:e|ez)[- ]vous|partag(?:ez|e) (?:ce|cette|ce post)|swipe|rejoignez[- ]nous|signez)\b/i;
const EMOJI = /\p{Extended_Pictographic}/u;
const MOTS = (s) => (String(s).match(/[\p{L}\p{N}'’-]+/gu) || []).length;
// « Selon Le Télégramme, … » en tête de phrase : la règle de relais de presse veut « selon » en minuscule — on la passe aussi sur la phrase dont l'initiale est minuscule.
const relais = (s) => relaisPresse(s) || relaisPresse(s.replace(/^./u, (c) => c.toLowerCase()));
const phrases = (t) => String(t).split(/(?<=[.!?…])\s+(?=[A-ZÉÈÀ"«“(])/).map((s) => s.trim()).filter(Boolean);
const nommeEtablissement = (phrase, fiche) => { const j = jetonsEtab(fiche.etablissement, { saint: true }); const n = aplatir(phrase);
  return (j.length > 0 && j.every((x) => n.includes(x))) || (fiche.etablissement_alias || []).some((a) => expressionPresente(phrase, a)); };

/**
 * Citation(s) de la légende à reprendre : phrases DÉCLARATIVES de l'auteur qui nomment l'établissement, consécutives, ≤ 420 signes, retrouvées mot pour mot dans la légende.
 * Écartées : relais de presse (le média est le sujet), appels à l'action, phrases à nombre d'enfants, personne désignée par prénom + initiale, tout ce qui porte lien, mot-clic,
 * mention ou emoji (la citation resterait ambiguë). @returns {{ citations:string[], partiel:boolean }|{ motif:string }}
 */
export function extraireCitations(legende, fiche) {
  const brut = String(legende ?? '').normalize('NFC');
  const lignes = brut.split(/\r?\n+/).map((l) => l.replace(/(?:\s+#[\p{L}\p{N}_]+)+\s*$/u, '').trim()).filter((l) => l && !/^(?:#[\p{L}\p{N}_]+\s*)+$/u.test(l));
  const toutes = lignes.flatMap((l) => phrases(l.replace(/^[^\p{L}\p{N}«"“(]+/u, '')));
  if (!toutes.length) return { motif: 'LEGENDE_VIDE' };
  const ok = toutes.map((p) => ({ p, ok: MOTS(p) >= 6 && !/[#@]|https?:|www\./i.test(p) && !EMOJI.test(p) && !CTA.test(p) && !relais(p) && !NOMBRE_ENFANTS.test(p) && !NOM_INITIALE.test(p) && brut.includes(p) }));
  const i = ok.findIndex((x) => x.ok && nommeEtablissement(x.p, fiche));
  if (i < 0) return { motif: ok.some((x) => x.ok) ? 'AUCUNE_PHRASE_NOMMANT_L_ETABLISSEMENT' : 'AUCUNE_PHRASE_EXPLOITABLE' };
  const retenues = []; let total = 0;
  for (let k = i; k < ok.length && ok[k].ok && retenues.length < 3; k++) { if (total + ok[k].p.length > 420 && retenues.length) break; if (ok[k].p.length > 420) break; retenues.push(ok[k].p); total += ok[k].p.length; }
  if (!retenues.length) return { motif: 'PHRASE_TROP_LONGUE' };
  return { citations: retenues, partiel: retenues.length < toutes.length };
}

/** Fait « parole » (même contrat que les paroles de presse : nature, mesure, libellé fermé, acteur, portée, citation) — canal : la publication du compte lui-même. */
export function paroleDepuisPost({ citations, partiel, pub, fiche, acteur, acteur_id, emetteur, raison }) {
  const libelle = `Parole attribuée — ${acteur} : « ${citations.join(' ')} »`;
  return {
    event_type: 'parole', nature: 'parole', mesure: 'parole_attribuee', realisation: null, portee: 'établissement', canal: CANAL,
    acteur, acteur_nomme: acteur, event_date: pub.jour_publication, event_period: null, libelle_public: libelle, evidence: citations.slice(0, 2),
    parole: { acteur, acteur_id, qualite: null, citations: citations.map((texte) => ({ texte })), extrait_partiel: partiel,
      contexte: `Publication du compte Instagram de ${acteur}, lue sur la publication d’origine : propos rapportés tels qu’écrits par leur auteur ; ils n’établissent ni les faits ni une étape judiciaire.`, rattachement: raison },
    emetteur, provenance_fait: 'publication Instagram lue (légende seule)',
  };
}

// ---------------------------------------------------------------------
// 5. CE QUE LE POST APPORTE / CE QUE LA PRESSE DOCUMENTE (avant la décision)
// ---------------------------------------------------------------------
/** L'élément de PRESSE que la fiche porte déjà et que le post vient compléter : étape de presse du déroulé la plus récente au jour du post, sinon la source la plus récente. */
export function elementPresse({ dossier, sources, jour, urlPrimaire = null }) {
  const du = (d) => String(d || '').slice(0, 10);
  const etapes = (dossier?.deroule || []).filter((e) => e?.texte && e.source?.url && e.source.categorie !== 'document_acteur')
    .map((e) => ({ media: e.source.media, publie_le: du(e.source.publie_le || e.date), url: e.source.url, texte: e.texte, date: du(e.date || e.source.publie_le) }))
    .filter((e) => e.date && e.date <= jour).sort((a, b) => b.date.localeCompare(a.date));
  if (urlPrimaire) { const cite = (sources || []).find((s) => canonique(s.url) === urlPrimaire); if (cite) return { media: cite.media, publie_le: du(cite.publication_date), url: cite.url, texte: null, cite_par_le_post: true }; }
  if (etapes[0]) return etapes[0];
  const s = [...(sources || [])].filter((x) => x.url).sort((a, b) => du(b.publication_date).localeCompare(du(a.publication_date)))[0];
  return s ? { media: s.media, publie_le: du(s.publication_date), url: s.url, texte: null } : null;
}
export function textesApport({ acteur, citations, pub, presse }) {
  return {
    apport: `la position publique de ${acteur} sur cette affaire, publiée le ${jj(pub.jour_publication)} : « ${cut(citations.join(' '), 300)} ». Une prise de parole n’établit ni les faits ni une étape judiciaire.`,
    presse: presse ? `${presse.texte ? `${cut(presse.texte, 240)} ` : ''}(${presse.media ?? 'source de presse'}, ${jj(presse.publie_le)}${presse.cite_par_le_post ? ' ; article cité par le post, déjà source de la fiche' : ''}). Le post ne documente aucun fait nouveau : il réagit à ce que la presse rapporte.` : 'aucun élément de presse n’est encore rattaché à cette fiche.',
  };
}

// ---------------------------------------------------------------------
// 6. LE SIGNAL — du résumé Muse (repérage) à la proposition (preuve)
// ---------------------------------------------------------------------
/** Repérage : le RÉSUMÉ de Muse (une phrase) tient lieu de titre et de corps, avec l'établissement et la commune qu'il indique. Jamais une preuve. */
export function reperer(pub, fiches) {
  const lieu = pub.etablissement ? `${pub.etablissement}${pub.commune ? `, ${pub.commune}` : ''}.` : pub.commune ? `${pub.commune}.` : '';
  const doc = { titre: pub.synthese, corps: [lieu, pub.synthese].filter(Boolean).join('\n\n'), url: pub.permalien, extraction: 'muse-reperage' };
  return classer({ doc, page: { type: 'document', url: pub.permalien }, organisme: null, fiches });
}
const DEST_TRANSVERSALE = new Set(['SIGNAL_AFFAIRE_POSSIBLE', 'PISTE_A_QUALIFIER']);
/** Commune de la fiche compatible avec celle indiquée par Muse (« Paris 13e » / « Paris ») ; sans commune de part ou d'autre : compatible (rien à opposer). */
const TYPES_STRUCTURE = ['maternelle', 'elementaire', 'primaire', 'college', 'lycee', 'creche', 'institution', 'internat', 'centre de loisirs', 'periscolaire', 'colonie'];
// Mot entier sur texte aplati (« violence institutionnelle » n'est pas une « institution »).
export const typesDe = (texte) => { const t = ` ${aplatir(String(texte ?? '')).replace(/[^a-z0-9]+/g, ' ')} `; return TYPES_STRUCTURE.filter((x) => t.includes(` ${x} `)); };
// Affaires PUBLIÉES dont le nom propre d'établissement est écrit dans la publication (« Vandrezanne », « Lamarck ») : au plus 3, commune compatible.
// Sert à remettre une piste (mesure, mobilisation) à la VEILLE de ces affaires — recherche de preuve de presse par la chaîne existante — en plus de la piste.
const MOTS_GENERIQUES = new Set(['ecole', 'ecoles', 'maternelle', 'elementaire', 'primaire', 'groupe', 'scolaire', 'college', 'lycee', 'creche', 'nommee', 'nomme', 'centre', 'loisirs', 'accueil', 'periscolaire', 'institution', 'saint', 'sainte', 'privee', 'publique', 'internat']);
export function fichesCitees(pub, ctx, publiques) {
  const texte = ` ${aplatir(`${pub.synthese} ${pub.etablissement ?? ''}`).replace(/[^a-z0-9]+/g, ' ')} `;
  const hits = (ctx.fiches || []).filter((f) => publiques.has(f.case_id) && communeCompatible(f.commune, pub.commune)).filter((f) => {
    const mots = aplatir(String(f.etablissement ?? '')).replace(/[^a-z0-9]+/g, ' ').split(' ').filter((m) => m.length >= 5 && !MOTS_GENERIQUES.has(m));
    return mots.length > 0 && mots.every((m) => texte.includes(` ${m} `));
  });
  return hits.length <= 3 ? hits.map((f) => f.case_id) : [];
}
export const communeCompatible = (fiche, muse) => {
  if (!fiche || !muse) return true;
  const a = aplatir(String(fiche)), b = aplatir(String(muse));
  return a.startsWith(b) || b.startsWith(a);
};

/**
 * Ports (tout accès extérieur) :
 *   fichesPubliques:Set · holds:Set · connu(permalien) · noter(permalien, ligne) · sourcesDe(case_id) · dossierDe(case_id) · faitsConnus(case_id)  (validés + file)
 *   propositionsPour(case_id, article_id) · ecrireArticle(article) · ecrireProposition(prop)→{deja_presente, proposal_id} · lireOriginal({permalien, compte})→{ok, post}|{ok:false, motif}
 * ctx : { fiches (alias appliqués), parId:Map, comptes:Map, dry:boolean, fichier:{chemin, commit, sha256, jour}, vusCycle:Map, maintenant }
 */
export async function traiterPublication(pub, ctx, ports) {
  const acteur = ctx.comptes.get(pub.compte_auteur) ?? null;
  const verification = { original_lu: false, portee_lecture: null, permalien_retrouve: false, auteur_confirme: false, date_confirmee: false, ecarte: null, citation_litterale: false };
  const sig = { fichier: { chemin: ctx.fichier.chemin, commit: ctx.fichier.commit, sha256: ctx.fichier.sha256 }, permalien: pub.permalien, compte: pub.compte_auteur,
    acteur_id: acteur?.identite_verifiee ? acteur.acteur_id : null, identite_compte: acteur ? (acteur.identite_verifiee ? 'VERIFIEE' : 'NON_VERIFIEE') : 'INCONNUE_DU_REGISTRE',
    provenance: pub.provenance, verification, rattachement: { case_id: null, statut: 'AUCUN', motif: null }, destination: null, motif: null, proposition: null };
  const fin = (destination, motif, { definitif = true, case_ids = [], empreinte = null } = {}) => {
    sig.destination = destination; sig.motif = motif;
    if (definitif) { sig.memoire = { case_ids, empreinte: empreinte ?? sha256(`${pub.permalien}|${pub.synthese}`).slice(0, 16) }; }
    return sig;
  };

  // (a) déjà traité : permalien connu de la mémoire (rejeu du même fichier, ou publication déjà vue par la veille Instagram), puis dans CE cycle
  if (ctx.vusCycle.has(pub.permalien) || await ports.connu(pub.permalien)) return fin('DEJA_TRAITE', 'permalien déjà traité (mémoire documentaire)', { definitif: false });
  ctx.vusCycle.set(pub.permalien, true);

  // (b) repérage par le résumé
  const rep = reperer(pub, ctx.fiches);
  sig.reperage = { destination: rep.destination, motif: rep.motif, case_ids: rep.case_ids || [], suspendus: rep.suspendus || [] };
  const empreinteReperage = sha256(`${pub.permalien}|${pub.synthese}`).slice(0, 16);

  // (b2) SIGNAL DE RECHERCHE — un signal suffisant pour chercher n'est pas une preuve pour publier. Deux briques EXISTANTES, aucune nouvelle :
  //   · acte judiciaire énoncé pour UNE affaire publiée (rattachement plein, « à confirmer » ou suspendu sur une seule affaire) → veille de l'affaire
  //     (chaîne par claim) : l'acte n'y devient une proposition que prouvé par une source de presse, comme pour les sources suivies ;
  //   · action ou déclaration publique concrète sans affaire → piste à qualifier (table pistes_a_qualifier, notification groupée telegram-v0).
  //   Candidates : l'affaire du rattachement plein, ou 1 à 3 affaires « à confirmer » / suspendues (même nom d'établissement dans deux communes, deux écoles citées) :
  //   la chaîne par claim exige une source de presse qui nomme l'établissement ET la commune — une candidate erronée ne trouve aucune preuve, rien n'est proposé.
  const candidates = (rep.destination === 'AFFAIRE' && rep.case_ids.length === 1 ? rep.case_ids
    : ['AFFAIRE_A_CONFIRMER', 'RATTACHEMENT_SUSPENDU'].includes(rep.destination) && (rep.suspendus || []).length <= 3 ? rep.suspendus || [] : [])
    .filter((id) => ports.fichesPubliques.has(id))
    // Commune indiquée par Muse : une candidate d'une autre commune est écartée (mesuré : « violences volontaires » à Liévin rapprochait l'école des Volontaires, Paris 15e).
    .filter((id) => rep.destination === 'AFFAIRE' || communeCompatible(ctx.parId.get(id)?.commune, pub.commune))
    // Plusieurs candidates sans commune (Saint-Dominique : maternelle Paris 7e ET Institution de Neuilly) : on garde celles dont le TYPE de structure est écrit dans le résumé.
    .filter((id, _i, toutes) => toutes.length < 2 || !typesDe(ctx.parId.get(id)?.etablissement).length || typesDe(ctx.parId.get(id)?.etablissement).some((t) => typesDe(pub.synthese).includes(t))
      || !toutes.some((x) => typesDe(ctx.parId.get(x)?.etablissement).some((t) => typesDe(pub.synthese).includes(t))));
  const actesEnonces = candidates.length ? actes(pub.synthese) : [];
  if (actesEnonces.length && ports.signalerVeille) {
    sig.veille = { case_ids: candidates, actes: actesEnonces, issues: [] };
    for (const id of candidates) sig.veille.issues.push(await ports.signalerVeille({ case_id: id, titre: pub.synthese, publie_le: pub.jour_publication, url: pub.permalien }));
    if (rep.destination !== 'AFFAIRE') {
      sig.rattachement = { case_id: null, statut: 'SUSPENDU', motif: 'repérage par le résumé de Muse : affaire(s) candidate(s), rattachement non établi' };
      return fin('SIGNAL_VEILLE_AFFAIRE', `acte judiciaire énoncé (${actesEnonces.join(', ')}) : remis à la veille de ${candidates.length} affaire(s) candidate(s) (${candidates.join(', ')}), qui exige une source de presse avant toute proposition`, { case_ids: candidates, empreinte: empreinteReperage });
    }
  }
  // Structure nommée + acte judiciaire, sans affaire de SNY qui corresponde : affaire POSSIBLE hors carte → piste (Discovery n'a pas de relais propre : la piste en tient lieu).
  const horsCarte = !candidates.length && pub.etablissement && ['RATTACHEMENT_SUSPENDU', 'AFFAIRE_A_CONFIRMER', 'SIGNAL_AFFAIRE_POSSIBLE'].includes(rep.destination) && actes(pub.synthese).length;
  if (horsCarte) rep.piste = { motif_code: 'AFFAIRE_POSSIBLE_HORS_CARTE', passage: cut(`${pub.etablissement}${pub.commune ? `, ${pub.commune}` : ''} — ${actes(pub.synthese).join(', ')}`, 300),
    destination: pub.commune ? 'HUB' : 'THEMATIQUE', territoire: pub.commune || null, hub_id: null,
    classement: `structure et lieu indiqués par Muse (${pub.commune || 'commune non indiquée'}) ; aucune affaire de SNY ne correspond : à instruire comme affaire possible (Discovery)` };
  if ((rep.destination === 'PISTE_A_QUALIFIER' || horsCarte) && rep.piste && ports.ecrirePiste) {
    const p = rep.piste;
    // Une piste qui nomme une affaire publiée n'est pas laissée dormante : elle est AUSSI remise à la veille de cette affaire (preuve de presse exigée en aval).
    const citees = ['MESURE_INSTITUTIONNELLE', 'MOBILISATION_OU_DEMARCHE'].includes(p.motif_code) && ports.signalerVeille ? fichesCitees(pub, ctx, ports.fichesPubliques) : [];
    if (citees.length) {
      sig.veille = { case_ids: citees, actes: [], motif: p.motif_code, issues: [] };
      for (const id of citees) sig.veille.issues.push(await ports.signalerVeille({ case_id: id, titre: pub.synthese, publie_le: pub.jour_publication, url: pub.permalien }));
    }
    const issue = await ports.ecrirePiste({ piste_id: pisteId(pub.permalien, empreinteReperage), doc_key: cleDocument(pub.permalien), emetteur: `@${pub.compte_auteur} (repéré par Muse)`,
      compte_url: `https://www.instagram.com/${pub.compte_auteur}/`, url: pub.permalien, publie_le: pub.jour_publication, motif: p.motif_code, destination: p.destination,
      territoire: p.territoire, hub_id: p.hub_id, classement: p.classement, extrait: p.passage,
      // Pour l'instruction (lib/contributions.mjs) : jamais écrits dans la table, jamais journalisés.
      matiere: { permalien: pub.permalien, compte: pub.compte_auteur, synthese: pub.synthese, acteur_id: acteur?.identite_verifiee ? acteur.acteur_id : null, identite_verifiee: Boolean(acteur?.identite_verifiee), nom_acteur: acteur?.identite_verifiee ? acteur.organisme.nom : null, lecture: pub.lecture ?? null } });
    sig.piste = { motif: p.motif_code, destination: p.destination, hub_id: p.hub_id || null, issue };
    if (issue === 'ecrite' || issue === 'a_blanc') return fin('PISTE_A_QUALIFIER', `${p.motif_code} ; ${p.classement} : piste écrite pour revue humaine (aucune affaire, aucune publication)`, { empreinte: empreinteReperage });
    return fin('PISTE_NON_ECRITE', `piste non écrite (${issue}) : publication laissée à réexaminer`, { definitif: false });
  }
  // Le tri par motif concret laisse de côté des positions pourtant rattachables (un texte de loi suivi, un hub) : le moteur éditorial les examine.
  // Port absent (filière non active) : comportement inchangé.
  if (['POSITION_GENERALE', 'SIGNAL_AFFAIRE_POSSIBLE', 'HORS_PERIMETRE'].includes(rep.destination) && ports.examinerContribution && ports.ecrirePiste) {
    const piste_id = pisteId(pub.permalien, empreinteReperage); const matiere = { permalien: pub.permalien, compte: pub.compte_auteur, synthese: pub.synthese, acteur_id: acteur?.identite_verifiee ? acteur.acteur_id : null, identite_verifiee: Boolean(acteur?.identite_verifiee), nom_acteur: acteur?.identite_verifiee ? acteur.organisme.nom : null, lecture: pub.lecture ?? null };
    const base = { piste_id, emetteur: `@${pub.compte_auteur} (repéré par Muse)`, url: pub.permalien, publie_le: pub.jour_publication, motif: 'CONTRIBUTION_EDITORIALE', territoire: null };
    if (await ports.examinerContribution(base, matiere)) {
      const issue = await ports.ecrirePiste({ ...base, doc_key: cleDocument(pub.permalien), compte_url: `https://www.instagram.com/${pub.compte_auteur}/`, destination: 'THEMATIQUE', hub_id: null, classement: 'retenue par le moteur éditorial : pertinente et rattachable', extrait: cut(pub.synthese, 300), matiere });
      sig.piste = { motif: 'CONTRIBUTION_EDITORIALE', destination: 'THEMATIQUE', hub_id: null, issue };
      if (issue === 'ecrite' || issue === 'a_blanc') return fin('PISTE_A_QUALIFIER', 'CONTRIBUTION_EDITORIALE : piste écrite pour revue humaine (aucune affaire, aucune publication)', { empreinte: empreinteReperage });
      return fin('PISTE_NON_ECRITE', `piste non écrite (${issue}) : publication laissée à réexaminer`, { definitif: false });
    }
  }
  if (rep.destination !== 'AFFAIRE' || rep.case_ids.length !== 1) {
    if (rep.destination === 'RATTACHEMENT_SUSPENDU' || rep.destination === 'AFFAIRE_A_CONFIRMER' || (rep.destination === 'AFFAIRE')) {
      sig.rattachement = { case_id: null, statut: 'SUSPENDU', motif: 'plusieurs affaires, ou identification incomplète : aucun lien forcé, arbitrage humain' };
      return fin('RATTACHEMENT_SUSPENDU', rep.motif, { case_ids: [], empreinte: empreinteReperage });
    }
    if (DEST_TRANSVERSALE.has(rep.destination)) return fin('ANNONCE_TRANSVERSALE_A_EXAMINER', 'annonce ou action publique sans affaire identifiée : examinée, aucun rattachement, aucune candidate créée', { empreinte: empreinteReperage });
    if (rep.destination === 'POSITION_GENERALE') return fin('POSITION_GENERALE', 'position générale sans affaire ni territoire identifié', { empreinte: empreinteReperage });
    return fin(rep.destination === 'HORS_PERIMETRE' ? 'HORS_PERIMETRE' : rep.destination, rep.motif, { empreinte: empreinteReperage });
  }
  const case_id = rep.case_ids[0];
  const fiche = ctx.parId.get(case_id);
  sig.rattachement = { case_id, statut: 'CANDIDAT_PAR_LE_RESUME', motif: 'repérage par le résumé de Muse : à confirmer par le texte du post original' };
  if (!ports.fichesPubliques.has(case_id)) return fin('FICHE_NON_PUBLIQUE', 'l’affaire n’est pas une fiche publiée : aucun enrichissement', { case_ids: [case_id], empreinte: empreinteReperage });
  if (ports.holds.has(case_id)) return fin('HOLD', 'affaire sous HOLD : aucune matière nouvelle', { case_ids: [case_id], empreinte: empreinteReperage });

  // (c) repartage : un article repartagé reste UNE seule source (dédoublonnage par apport documentaire)
  const sources = (await ports.sourcesDe(case_id)) || [], dossier = (await ports.dossierDe(case_id)) || null;
  const urlPrimaire = pub.source_primaire_url;
  const articleConnu = Boolean(urlPrimaire) && (sources.some((s) => canonique(s.url) === urlPrimaire) || sourceDejaReferencee(dossier, urlPrimaire));
  if (pub.provenance === 'repartage') {
    return fin(articleConnu ? 'REPARTAGE_ARTICLE_DEJA_SOURCE' : 'REPARTAGE_ARTICLE_A_EXAMINER',
      articleConnu ? 'simple repartage d’un article déjà source de la fiche : une seule source, aucun apport' : 'simple repartage d’un article que la fiche ne porte pas : à examiner par la veille de presse, aucune parole à relayer', { case_ids: [case_id], empreinte: empreinteReperage });
  }

  // (d) identité du compte : non vérifiée ⇒ piste, jamais un enrichissement
  if (!acteur?.identite_verifiee) return fin('PISTE_COMPTE_NON_VERIFIE', `compte ${acteur ? 'dont l’identité n’est pas vérifiée au registre des acteurs' : 'absent du registre des acteurs'} : piste consignée, aucune proposition (réexaminée si l’identité du compte est vérifiée plus tard)`, { definitif: false });

  // (e) PREUVE : le post original effectivement lu
  const lu = await ports.lireOriginal({ permalien: pub.permalien, compte: pub.compte_auteur });
  if (!lu?.ok) return fin('ORIGINAL_INACCESSIBLE', `post original non lu (${/^[A-Za-z_:0-9]{3,40}$/.test(lu?.motif ?? '') ? lu.motif : 'ERREUR'}) : aucune proposition, relu au prochain cycle`, { definitif: false });
  const doc = postVersDocument({ ...lu.post, url: pub.permalien });
  verification.original_lu = true; verification.portee_lecture = doc.portee_lecture;
  verification.permalien_retrouve = permalienCanonique(lu.post.url) === pub.permalien;
  verification.auteur_confirme = String(lu.post.auteur ?? pub.compte_auteur).toLowerCase() === pub.compte_auteur;
  verification.date_confirmee = Boolean(lu.post.publie_le) && jourParis(lu.post.publie_le) === pub.jour_publication;
  if (doc.ecarte) { verification.ecarte = doc.ecarte; return fin('ECARTE_TEMOIGNAGE', 'témoignage anonyme sensible : écarté sans lecture ni conservation du texte', { case_ids: [case_id], empreinte: empreinteReperage }); }
  if (!verification.permalien_retrouve || !verification.auteur_confirme || !verification.date_confirmee) return fin('ORIGINAL_DIVERGENT', 'l’original lu ne correspond pas à l’entrée de Muse (permalien, auteur ou date) : rien n’est retenu', { case_ids: [case_id] });
  const empreinteOriginal = empreinteSubstance(doc.corps);

  // (f) rattachement CONFIRMÉ par le texte de l'original
  const cls = classer({ doc, page: { url: acteur.page.url, type: 'instagram', compte: pub.compte_auteur, organismes: [acteur.organisme.id], emetteur: acteur.page.emetteur }, organisme: acteur.organisme, fiches: ctx.fiches });
  if (!(cls.destination === 'AFFAIRE' && cls.case_ids.length === 1 && cls.case_ids[0] === case_id)) {
    sig.rattachement = { case_id, statut: 'NON_CONFIRME', motif: `le texte de l’original ne rattache pas cette affaire (${cls.destination})` };
    return fin('RATTACHEMENT_NON_CONFIRME', sig.rattachement.motif, { case_ids: [case_id], empreinte: empreinteOriginal });
  }
  sig.rattachement = { case_id, statut: 'CONFIRME', motif: `rattachement par le texte de l’original (${cls.motif})` };

  // (g) la parole : citation littérale ; rien de plus que l'article déjà source ⇒ aucun apport
  const ex = extraireCitations(doc.corps, fiche);
  if (ex.motif) return fin('SANS_PAROLE_ORIGINALE', articleConnu ? 'le post ne dit rien de plus que l’article déjà source de la fiche (une seule source)' : `aucune prise de parole exploitable (${ex.motif})`, { case_ids: [case_id], empreinte: empreinteOriginal });
  verification.citation_litterale = ex.citations.every((c) => String(doc.corps).normalize('NFC').includes(c));
  if (!verification.citation_litterale) return fin('SANS_PAROLE_ORIGINALE', 'citation non retrouvée mot pour mot dans l’original', { case_ids: [case_id], empreinte: empreinteOriginal });
  const nom = (acteur.organisme.alias || [])[0] || acteur.organisme.nom;
  const fait = paroleDepuisPost({ citations: ex.citations, partiel: ex.partiel, pub, fiche, acteur: nom, acteur_id: acteur.acteur_id, emetteur: acteur.page.emetteur, raison: sig.rattachement.motif });

  // (h) nouveauté : fait déjà validé ou déjà en file (même acteur, même propos), même apport dans ce cycle
  const connus = (await ports.faitsConnus(case_id)) || [];
  const cleApport = `${case_id}|${aplatir(fait.acteur)}|${aplatir(ex.citations.join(' '))}`;
  if (dejaConnu(fait, connus, { pubDate: pub.jour_publication })) return fin('DEJA_CONNU', 'la même parole est déjà validée ou déjà en file de décision', { case_ids: [case_id], empreinte: empreinteOriginal });
  if (ctx.vusCycle.has(cleApport)) return fin('DOUBLON_APPORT', 'le même propos du même acteur vient d’être retenu par un autre post de ce cycle : un seul apport', { case_ids: [case_id], empreinte: empreinteOriginal });
  ctx.vusCycle.set(cleApport, true);
  if (sourceDejaReferencee(dossier, pub.permalien)) return fin('DEJA_CONNU', 'le post est déjà référencé par la fiche', { case_ids: [case_id], empreinte: empreinteOriginal });
  // Le même post déjà proposé par un AUTRE circuit (déclaration d'organisme de la veille des sources suivies) : une seule demande de décision, jamais deux.
  const articleId = `ART-${fingerprint(pub.permalien).slice(0, 10)}`;
  const autres = ((await ports.propositionsPour(case_id, articleId)) || []).filter((x) => x.engine !== MOTEUR_MUSE);
  if (autres.length) return fin('DEJA_PROPOSE_PAR_LA_VEILLE_DES_SOURCES', 'le même post est déjà proposé par la veille des sources suivies : une seule demande, aucun doublon', { case_ids: [case_id], empreinte: empreinteOriginal });

  // (i) proposition ENRICHMENT (aucun statut) — décision Telegram existante
  const presse = elementPresse({ dossier, sources, jour: pub.jour_publication, urlPrimaire: articleConnu ? urlPrimaire : null });
  const { apport, presse: textePresse } = textesApport({ acteur: nom, citations: ex.citations, pub, presse });
  const article = { article_id: articleId, media: acteur.page.emetteur, publication_date: pub.jour_publication, url: pub.permalien, body: doc.corps, content_fingerprint: fingerprint(doc.corps) };
  const muse = { fichier: ctx.fichier.chemin, commit: ctx.fichier.commit, sha256_fichier: ctx.fichier.sha256, permalien: pub.permalien, compte: pub.compte_auteur, acteur_id: acteur.acteur_id, provenance: pub.provenance,
    verification: { ...verification }, rattachement: { ...sig.rattachement }, apport, presse: textePresse, presse_ref: presse ? { media: presse.media, publie_le: presse.publie_le, url: presse.url } : null };
  const faitProp = { ...fait, resulting_state: null, finality: null, appeal: 'UNKNOWN' };   // mêmes champs que les paroles de presse (circuit ENRICHMENT existant)
  const prop = {
    case_id, article_id: article.article_id, content_fingerprint: `${article.content_fingerprint}~p${fingerprint(fait.libelle_public).slice(0, 8)}`, version: `${MUSE_VERSION}+reactions`,
    CURRENT_STATE: { statut_judiciaire: fiche.statut_judiciaire }, statut_propose: null, PROPOSED_CHANGE: 'NO_CHANGE', EVENT_DATE: null, SOURCE_DATE: pub.jour_publication, transition: null, finalite: null,
    surveillance: [], inconnues: [], RATIONALE: `ENRICHMENT paroles attribuées (publication Instagram lue) — parole_attribuee (prise de parole, établissement)`, REQUIRES_HUMAN_REVIEW: true,
    review_reasons: ['vérifier l’absence de nom de personne mise en cause dans la citation'], rattachement: 'OK', engine: MOTEUR_MUSE, analysis_action: 'ENRICHMENT', facts: [faitProp], _facts: [faitProp],
    _evidence: faitProp.evidence, NEW_EVIDENCE: { events: [] }, _action_modele: 'ENRICHMENT',
    note_limite: `Publication de ${acteur.page.emetteur} du ${jj(pub.jour_publication)} : elle documente ce que son auteur déclare ; elle n’établit ni les faits ni une étape judiciaire. Aucun statut ne change.`, muse,
  };
  sig.apport = apport; sig.presse = textePresse; sig.fait = fait; sig.article = article; sig.proposition = { issue: ctx.dry ? 'A_ECRIRE (dry-run)' : null, proposal_id: null };
  const memoire = { case_ids: [case_id], empreinte: empreinteOriginal };
  if (ctx.dry) { sig.destination = 'PROPOSITION_ENRICHISSEMENT'; sig.motif = 'parole originale, vérifiable, rattachée sans ambiguïté (dry-run : rien écrit)'; sig.proposition_objet = prop; return sig; }
  await ports.ecrireArticle(article);
  const r = await ports.ecrireProposition(prop);
  sig.proposition = { issue: r.deja_presente ? 'DEJA_PRESENTE' : 'ECRITE', proposal_id: r.proposal_id ? String(r.proposal_id) : null };
  sig.destination = r.deja_presente ? 'PROPOSITION_DEJA_PRESENTE' : 'PROPOSITION_ENRICHISSEMENT';
  sig.motif = r.deja_presente ? 'la proposition existe déjà pour ce post : aucun doublon' : 'parole originale, vérifiable, rattachée sans ambiguïté : proposition ENRICHMENT écrite (aucun statut)';
  sig.memoire = memoire; sig.proposition_objet = prop;
  return sig;
}

/** Une publication à la fois (l'ordre du fichier) ; une erreur sur UNE publication est consignée et ne perd pas les autres. Écrit la mémoire des issues DÉFINITIVES (hors dry-run). */
export async function traiterFichiers({ enregs, ctx, ports }) {
  const signaux = [];
  for (const e of enregs) {
    if (e.resultat !== 'LU') continue;
    for (const pub of e.fichier.publications) {
      const c = { ...ctx, fichier: { chemin: e.chemin, commit: e.commit, sha256: e.sha256, jour: e.jour } };
      let s;
      try { s = await traiterPublication(pub, c, ports); }
      catch (err) { s = { fichier: { chemin: e.chemin, commit: e.commit, sha256: e.sha256 }, permalien: pub.permalien, compte: pub.compte_auteur, destination: 'ERREUR_TRAITEMENT', motif: `exception ${String(err?.name || 'Error').slice(0, 30)} : publication laissée à retraiter`, rattachement: { case_id: null, statut: 'AUCUN', motif: null }, verification: {}, proposition: null }; }
      // Le titre mémorisé ne reprend JAMAIS le résumé de Muse (contenu privé de l'archive) : compte et jour suffisent à retrouver la publication.
      if (s.memoire && !ctx.dry) await ports.noter(pub.permalien, { destination: s.destination, case_ids: s.memoire.case_ids, empreinte: s.memoire.empreinte, titre: `Publication de @${pub.compte_auteur} du ${pub.jour_publication}` });
      signaux.push(s);
    }
    // Corrections de Muse (même permalien, dépôt ultérieur, synthese « Correction : … ») : consignées pour RÉEXAMEN MANUEL — jamais de proposition, jamais d'écriture en mémoire, jamais de réécriture de l'archive ni de la proposition d'origine.
    for (const c of e.fichier.corrections || []) {
      let connu = null; try { connu = ctx.vusCycle.has(c.cible) || Boolean(await ports.connu(c.cible)); } catch { connu = null; }
      signaux.push({ fichier: { chemin: e.chemin, commit: e.commit, sha256: e.sha256 }, permalien: c.cible, compte: c.compte ?? null, acteur_id: null, identite_compte: null, provenance: null,
        destination: connu === false ? 'CORRECTION_PERMALIEN_NON_TRAITE' : 'CORRECTION_A_REEXAMINER',
        motif: connu === false ? 'Muse signale une correction sur un permalien jamais traité : consignée, rien n’est proposé'
          : `Muse signale une correction sur un permalien ${connu ? 'déjà traité' : 'dont le traitement n’a pu être vérifié'} : réexamen manuel de l’original, aucune proposition ni changement automatique`,
        correction: { rang: c.rang, permalien_deja_traite: connu }, rattachement: { case_id: null, statut: 'AUCUN', motif: null }, verification: {}, proposition: null });
    }
  }
  return signaux;
}

/** Entrée de mémoire documentaire (source_resolutions) : même clé que la veille Instagram — un permalien n'est jamais traité deux fois, quel que soit le canal. */
export const ligneMemoire = (permalien, { destination, case_ids, empreinte, titre }, maintenant) => ({
  doc_key: cleDocument(permalien), case_ids, titre, publisher_domain: 'instagram.com', raw_url: permalien, publisher_url: permalien,
  resolution_method: `${METHODE}/MUSE:${destination}`, content_fingerprint: empreinte, maintenant,
});

// ---------------------------------------------------------------------
// 7. RAPPORT — chemin, commit, résultat ; par signal : permalien, vérification, rattachement, motif. Sans le texte des publications.
// ---------------------------------------------------------------------
export function rapportMuse({ enregs, signaux, dry }) {
  const par_destination = {};
  for (const s of signaux) par_destination[s.destination] = (par_destination[s.destination] || 0) + 1;
  return {
    version: MUSE_VERSION, dry_run: Boolean(dry),
    // Collecte « partiel » : le statut, les comptes consultés / inaccessibles et les motifs d'erreur du fichier restent dans le rapport (les publications lues ont été traitées comme celles d'une collecte « ok »).
    fichiers: enregs.map((e) => ({ chemin: e.chemin, commit: e.commit, blob: e.blob, sha256: e.sha256, resultat: e.resultat, motif: e.motif, statut_collecte: e.fichier?.statut ?? null,
      comptes_consultes: e.fichier?.comptes_consultes ?? null, comptes_inaccessibles: e.fichier?.comptes_inaccessibles ?? null, comptes_inaccessibles_liste: e.fichier?.comptes_inaccessibles_liste ?? [], erreurs_collecte: e.fichier?.erreurs_collecte ?? [],
      publications: e.fichier?.publications.length ?? 0, corrections: e.fichier?.corrections.length ?? 0, rejetees: e.rejetees ?? [] })),
    signaux: signaux.map((s) => ({ fichier: s.fichier, permalien: s.permalien, compte: s.compte, acteur_id: s.acteur_id ?? null, identite_compte: s.identite_compte ?? null, provenance: s.provenance ?? null,
      verification: s.verification, rattachement: s.rattachement, destination: s.destination, motif: s.motif, proposition: s.proposition, ...(s.veille ? { veille: { case_ids: s.veille.case_ids, actes: s.veille.actes, motif: s.veille.motif ?? null } } : {}), ...(s.correction ? { correction: s.correction } : {}) })),
    par_destination,
    corrections_a_reexaminer: signaux.filter((s) => s.destination === 'CORRECTION_A_REEXAMINER' || s.destination === 'CORRECTION_PERMALIEN_NON_TRAITE').length,
    propositions_nouvelles: signaux.filter((s) => s.destination === 'PROPOSITION_ENRICHISSEMENT' && !dry).length,
    propositions_deja_presentes: signaux.filter((s) => s.destination === 'PROPOSITION_DEJA_PRESENTE').length,
    propositions_a_ecrire: signaux.filter((s) => s.destination === 'PROPOSITION_ENRICHISSEMENT' && dry).length,
    pistes: signaux.filter((s) => s.destination === 'PISTE_A_QUALIFIER').length,
    veilles: signaux.filter((s) => s.veille?.case_ids?.length).length,
    etat: etatMuse({ enregs, signaux }),
  };
}

// ÉTAT DU PASSAGE (audit du 23/12, contre-expertise du 27/12) : distinguer l'absence de signal de l'absence de traitement — jamais « rien » quand le circuit est en panne.
//   DEFAUT_RACCORDEMENT    INCIDENT TECHNIQUE à reprendre : un fichier dû n'a pas été lu (accès absent, dépôt inaccessible, fichier invalide), ou une
//                          publication n'a pas pu être traitée (exception, original illisible, piste non écrite), ou une issue inconnue (fail closed)
//   AUCUN_NOUVEAU_SIGNAL   fichiers lus, aucune publication nouvelle (tout déjà traité)
//   PERTINENTS_EN_ATTENTE  signal traité qui demande une décision : piste, veille d'affaire, proposition, annonce ou repartage à examiner
//   A_INSTRUIRE            correction de Muse ou rattachement restant à instruire (consignés au rapport, aucun effet automatique)
//   LUS_NON_PERTINENTS     publications nouvelles lues, aucune ne mérite instruction (position générale, hors périmètre, doublon, déjà connu…)
// Chaque issue possible de traiterPublication / traiterFichiers est rangée ci-dessous ; une issue absente des listes est un incident, jamais « non pertinent ».
const ISSUES_INCIDENT = new Set(['ERREUR_TRAITEMENT', 'PISTE_NON_ECRITE', 'ORIGINAL_INACCESSIBLE']);   // non mémorisées : reprises au passage suivant
const ISSUES_DECISION = new Set(['PISTE_A_QUALIFIER', 'SIGNAL_VEILLE_AFFAIRE', 'PROPOSITION_ENRICHISSEMENT', 'ANNONCE_TRANSVERSALE_A_EXAMINER', 'REPARTAGE_ARTICLE_A_EXAMINER']);
const ISSUES_A_INSTRUIRE = new Set(['CORRECTION_A_REEXAMINER', 'CORRECTION_PERMALIEN_NON_TRAITE', 'RATTACHEMENT_SUSPENDU', 'PISTE_COMPTE_NON_VERIFIE']);
const ISSUES_NON_PERTINENTES = new Set(['POSITION_GENERALE', 'HORS_PERIMETRE', 'RESSOURCE', 'FICHE_NON_PUBLIQUE', 'HOLD', 'REPARTAGE_ARTICLE_DEJA_SOURCE', 'ECARTE_TEMOIGNAGE',
  'ORIGINAL_DIVERGENT', 'RATTACHEMENT_NON_CONFIRME', 'SANS_PAROLE_ORIGINALE', 'DEJA_CONNU', 'DOUBLON_APPORT', 'DEJA_PROPOSE_PAR_LA_VEILLE_DES_SOURCES', 'PROPOSITION_DEJA_PRESENTE']);
export function etatMuse({ enregs, signaux }) {
  // Un fichier du jour pas encore dû n'est pas une panne ; un fichier en retard, inaccessible ou invalide en est une, comme une publication qui n'a pas pu être traitée.
  const nouveaux = signaux.filter((s) => s.destination !== 'DEJA_TRAITE');
  const connue = (d) => ISSUES_DECISION.has(d) || ISSUES_A_INSTRUIRE.has(d) || ISSUES_NON_PERTINENTES.has(d);
  const panne = enregs.some((e) => ['EN_RETARD', 'INACCESSIBLE', 'INVALIDE'].includes(e.resultat)) || nouveaux.some((s) => ISSUES_INCIDENT.has(s.destination) || !connue(s.destination));
  if (!enregs.length || panne) return 'DEFAUT_RACCORDEMENT';
  if (!nouveaux.length) return 'AUCUN_NOUVEAU_SIGNAL';
  if (nouveaux.some((s) => ISSUES_DECISION.has(s.destination) || s.veille?.case_ids?.length)) return 'PERTINENTS_EN_ATTENTE';
  return nouveaux.some((s) => ISSUES_A_INSTRUIRE.has(s.destination)) ? 'A_INSTRUIRE' : 'LUS_NON_PERTINENTS';
}

// RATTRAPAGE HISTORIQUE (--muse-depuis) : consigné une seule fois, ce qui sort pour toujours les jours anciens de la fenêtre de lecture.
// Seul un INCIDENT TECHNIQUE le laisse ouvert (fail closed) : la publication en panne n'est pas mémorisée et doit être relue au passage suivant.
// Les issues « à instruire » (correction, rattachement suspendu, compte non vérifié) ne bloquent PAS : ce ne sont pas des pannes, elles sont consignées au
// rapport du passage ; relire les mêmes jours ne les instruirait pas davantage (seul un humain le fait), et bloquer la clôture garderait la fenêtre ouverte sans fin.
export const rattrapageConsignable = (etat) => etat !== 'DEFAUT_RACCORDEMENT';

// ---------------------------------------------------------------------
// 8. APERÇU AVANT / APRÈS GO (même code que la production : messageEnrichissement, lireMatiereValidee, construireMatiere)
// ---------------------------------------------------------------------
/** « sql » factice pour lireMatiereValidee : rend les lignes données quelle que soit la requête (le code de lecture et de normalisation est le vrai). */
const sqlFactice = (lignes) => async () => lignes;

/** Message Telegram de décision, tel que l'éditeur le recevrait. */
export function messageDecision({ signal, fiche, ctxDest }) {
  const f = signal.fait, p = { etablissement: fiche.etablissement, commune: fiche.commune, courant: fiche.statut_judiciaire, media: signal.article.media, publication_date: signal.article.publication_date, url: signal.article.url,
    muse: { compte: signal.compte, acteur_id: signal.acteur_id, apport: signal.apport, presse: signal.presse } };
  const faitDest = { case_id: fiche.case_id, nature: f.nature, portee: f.portee, territoire: null, territoires: null, date: f.event_date, canal: f.canal };
  const pv = { flat: pagesSiValide([faitDest], ctxDest), parFait: pagesParFait([faitDest], ctxDest) };
  return messageEnrichissement(p, [f], false, pv.flat, pv.parFait);
}

/** Matière validée projetée pour UNE affaire. `valides` : lignes { proposal_id, fait, article } ACCEPT (vide = avant le GO). */
export async function projeter({ fiche, valides, ctxDest }) {
  const lignes = valides.map((v) => ({ proposal_id: v.proposal_id ?? 'aaaaaaaa-0000-0000-0000-000000000000', case_id: fiche.case_id, applied_event_id: null, fait: v.fait, commune: fiche.commune, departement: fiche.departement,
    etablissement: fiche.etablissement, media: v.article.media, url: v.article.url, publie_le: v.article.publication_date }));
  const faits = await lireMatiereValidee(sqlFactice(lignes));
  return construireMatiere(faits, ctxDest).matiere.filter((m) => m.destinations?.fiche === fiche.case_id);
}

/** Rendu textuel du bloc « Paroles et réactions » d'une fiche (mêmes éléments que web/src/components/Paroles.astro, mode compact). */
export function rendreParoles(matiere) {
  if (!matiere.length) return ['(aucune prise de parole validée sur cette fiche)'];
  const tri = [...matiere].sort((a, b) => String(a.date ?? a.source?.publie_le ?? '').localeCompare(String(b.date ?? b.source?.publie_le ?? '')));
  return tri.flatMap((m) => [
    `${m.parole?.acteur ?? m.acteur}${m.parole?.qualite ? ` — ${m.parole.qualite}` : ''} · ${repere({ ...m, date_nature: 'evenement' }, { parole: true }).libelle}`,
    ...(m.parole?.citations ?? []).map((c) => `  « ${c.texte} »`),
    m.canal === CANAL ? '  Publié par son auteur sur son compte : il n’établit ni les faits ni le contenu d’une décision.' : '  Rapporté par le média cité : il n’établit ni les faits ni le contenu d’une décision.',
    m.source?.url ? `  Source : ${m.source.media}, ${jj(m.source.publie_le)} — ${m.source.url}` : '',
  ].filter(Boolean));
}

// ---------------------------------------------------------------------
// 9. PORTS EN MÉMOIRE (rejeu à blanc, tests) — aucune base, aucun réseau
// ---------------------------------------------------------------------
export function portsMemoire({ publiques, holds = new Set(), sources = {}, dossiers = {}, faits = {}, originaux = {}, memoire = null, maintenant = new Date().toISOString(), magasin = new Map(), autresPropositions = [] }) {
  const propositions = magasin, articles = new Map();   // `magasin` : propositions déjà écrites (partageable entre passages : simule la base)
  const pistes = new Map(), veille = [];                // pistes (clé piste_id, « on conflict do nothing » simulé) et signaux remis à la veille des affaires
  return {
    fichesPubliques: publiques, holds,
    ecrirePiste: async (p) => { if (!pistes.has(p.piste_id)) pistes.set(p.piste_id, p); return 'ecrite'; },
    signalerVeille: async (s) => { veille.push(s); return 'injecte'; },
    _pistes: pistes, _veille: veille,
    connu: (p) => memoire?.get(cleDocument(p))?.fetch_status === 'OK',
    noter: (p, ligne) => memoire?.noterSucces(ligneMemoire(p, ligne, maintenant)),
    sourcesDe: (id) => sources[id] || [], dossierDe: (id) => dossiers[id] || null,
    faitsConnus: (id) => [...(faits[id] || []), ...[...propositions.values()].filter((x) => x.case_id === id).flatMap((x) => x.facts)],
    propositionsPour: (id, art) => [...propositions.values(), ...autresPropositions].filter((x) => x.case_id === id && x.article_id === art),
    ecrireArticle: async (a) => { articles.set(a.article_id, a); },
    ecrireProposition: async (prop) => {
      const cle = `${prop.case_id}|${prop.article_id}|${prop.content_fingerprint}|${prop.version}`;
      if (propositions.has(cle)) return { deja_presente: true, proposal_id: propositions.get(cle).proposal_id };
      const proposal_id = `${sha256(cle).slice(0, 8)}-0000-4000-8000-${sha256(cle).slice(8, 20)}`;
      propositions.set(cle, { ...prop, proposal_id }); return { deja_presente: false, proposal_id };
    },
    lireOriginal: async ({ permalien }) => originaux[permalien] ? { ok: true, post: originaux[permalien] } : { ok: false, motif: 'ORIGINAL_INTROUVABLE' },
    _propositions: propositions, _articles: articles,
  };
}

// ---------------------------------------------------------------------
// 10. PORTS DE PRODUCTION — Neon (lecture/écriture des propositions) et Business Discovery (lecture de l'original)
// ---------------------------------------------------------------------
/** Ports Maintenance. `assurerArticle` / `enregistrerProposition` : fonctions de persist-etat-affaire.mjs, injectées (ce module n'ouvre aucune connexion lui-même). */
export function portsNeon({ sql, publiques, holds, fiches, dossierDe, memoire, lireOriginal, assurerArticle, enregistrerProposition, maintenant, ecrirePiste = null, signalerVeille = null, examinerContribution = null }) {
  const parId = new Map(fiches.map((f) => [f.case_id, f]));
  return {
    fichesPubliques: publiques, holds,
    ecrirePiste, signalerVeille, examinerContribution,   // injectés par la Maintenance : P.ecrirePiste(sql, …) et la veille de l'affaire (rapport.results) — mêmes briques que les sources suivies
    connu: (p) => memoire.get(cleDocument(p))?.fetch_status === 'OK',
    noter: (p, ligne) => memoire.noterSucces(ligneMemoire(p, ligne, maintenant)),
    sourcesDe: (id) => parId.get(id)?.sources || [],
    dossierDe,
    // Faits déjà consignés (événements), validés OU en file OU rejetés : une parole que l'éditeur a écartée n'est pas reproposée.
    faitsConnus: async (id) => sql`select libelle_public from case_events where case_id = ${id} and libelle_public is not null
                                   union all select f.fait->>'libelle_public' from state_proposals q cross join lateral jsonb_array_elements(q.facts) f(fait) where q.case_id = ${id}`,
    propositionsPour: async (id, article) => sql`select engine from state_proposals where case_id = ${id} and article_id = ${article}`,
    ecrireArticle: (a) => assurerArticle(sql, a),
    ecrireProposition: (p) => enregistrerProposition(sql, p),
    lireOriginal,
  };
}

/**
 * Lecteur de l'ORIGINAL (Business Discovery, légende seule) : même accès, mêmes protections et même validation du jeton que le pilote Instagram. Budget d'appels PROPRE à cette étape.
 * Jeton, configuration ou budget absents : « original inaccessible » (motif en code), jamais une exception. Un compte n'est lu qu'une fois par cycle.
 * @param {{ jeton?:string, cfg:{ig_user_id:string, version?:string, taille_page?:number}|null, budget:number, V:object }} o   V = lib/veille-instagram.mjs
 */
export function lecteurOriginalInstagram({ jeton, cfg, budget, V }) {
  let appeler = null, motifPanne = null;
  if (!cfg) motifPanne = 'CONFIG_ABSENTE'; else if (!jeton) motifPanne = 'JETON_ABSENT'; else if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') motifPanne = 'TLS_NON_VALIDE';
  else { try { appeler = V.appelerReel({ igUserId: cfg.ig_user_id, jeton, version: cfg.version, limite: cfg.taille_page }); } catch { motifPanne = 'JETON_INVALIDE'; } }
  const lus = new Map(); let appels = 0;
  const lecteur = async ({ permalien, compte }) => {
    if (motifPanne) return { ok: false, motif: `ACCES_${motifPanne}` };
    if (!lus.has(compte)) {
      if (appels >= budget) return { ok: false, motif: 'BUDGET_EPUISE' };
      const r = await V.lireComptes({ comptes: [{ page: { compte }, pseudo: compte }], connu: (u) => permalienCanonique(u) === permalien, appeler, budget: Math.min(budget - appels, 3) });
      appels += r.appels; lus.set(compte, r.comptes[0]);
    }
    const c = lus.get(compte);
    if (!c?.ok) return { ok: false, motif: String(c?.motif || 'LECTURE_ECHEC').replace(/[^A-Za-z0-9_:]/g, '_').slice(0, 40) };
    const post = c.posts.find((x) => x.url && permalienCanonique(x.url) === permalien);
    return post ? { ok: true, post } : { ok: false, motif: 'ORIGINAL_INTROUVABLE' };
  };
  lecteur.appels = () => appels;
  return lecteur;
}
