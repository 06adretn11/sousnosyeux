// =====================================================================
// scripts/qa/test-relais-social.mjs — RELAIS SOCIAL, MODE REVIEW : anti-backfill (zéro historique) + GO social + Buffer + retraits + coupe-circuit.
//
// Exécute les VRAIES fonctions de production (executerCycle, enregistrerDecision, verifierActivation, composeur V4.1, flux Buffer) contre une base, un Buffer et un Telegram
// SIMULÉS EN MÉMOIRE, avec les VRAIES données du dépôt (data/cases.json, evenements.json, dossiers approuvés). Aucun réseau, aucune publication, aucun secret.
// Usage : node scripts/qa/test-relais-social.mjs
// =====================================================================
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { dossierFiche as dossierFicheVivant, hashDossier } from '../lib/fiche-page.mjs';
import { ErreurBuffer, clientBuffer } from '../lib/buffer.mjs';
import { composerInstagram, texteAlternatif, controlerImageDistante, specPartagee } from '../lib/relais-instagram.mjs';
import { urlMedia } from '../lib/media-github.mjs';
import { LARGEUR, HAUTEUR } from '../lib/instagram-visuel.mjs';
import { poidsX, qualification } from '../lib/social-editorial.mjs';
import { signatureTexte } from '../lib/diffusion-sociale.mjs';
import { decoderCallback } from '../lib/telegram-clics.mjs';
import { DATA_RE } from '../../workers/telegram-webhook/worker.mjs';
import { verifierActivation, executerCycle, enregistrerDecision, evaluerCandidat, controlerFraicheur, decouperInstructions, instructionDestructrice, boutonsProposition,
  CANAUX_RELAIS, T0_PLANCHER, sha256, empreinteTexte, motifsPublics, controlerPareFeu, themeDe, composerEvenement, classerMotifs, persisterQualifications, bilanQualifications, etatNotification,
  RESOLUTION_NON_NOTIFIEE } from '../lib/relais-social.mjs';
import { dedoublonnerActes } from '../lib/relais-social-db.mjs';
const dbTexte = readFileSync(fileURLToPath(new URL('../lib/relais-social-db.mjs', import.meta.url)), 'utf8');

let ko = 0;
const verifie = (nom, cond, detail = '') => { console.log(`  ${cond ? '✅' : '❌'} ${nom}${cond ? '' : ' — ' + String(detail).slice(0, 400)}`); if (!cond) ko++; };
const racine = fileURLToPath(new URL('../../', import.meta.url));
const lire = (f) => JSON.parse(readFileSync(join(racine, f), 'utf8'));
const wording = await import('../../web/src/lib/etat-wording.ts');
const casesPubliques = new Map(lire('data/cases.json').cases.map((c) => [c.case_id, c]));
const ev = lire('data/evenements.json');
// FR-2026-0146 sert de « nouvelle affaire » aux scénarios du relais. Son dossier VIVANT est un texte éditorial qui change (nouvelle version approuvée, phrases que le
// garde-fou social refuse à bon droit : fonction unique de l'établissement). La mécanique du relais ne doit pas dépendre de ce texte : on la rejoue sur la version
// approuvée FIGÉE (scripts/qa/fixtures/fiche-0146-8b38c2d4b2470bf8.json, empreinte recalculée à chaque exécution). Les autres affaires restent lues en direct.
const FICHE_0146_FIGEE = lire('scripts/qa/fixtures/fiche-0146-8b38c2d4b2470bf8.json');
ev.fiches_approuvees = { ...(ev.fiches_approuvees ?? {}), 'FR-2026-0146': { ...(ev.fiches_approuvees?.['FR-2026-0146'] ?? {}), hash: hashDossier(FICHE_0146_FIGEE.dossier) } };
if (hashDossier(FICHE_0146_FIGEE.dossier) !== FICHE_0146_FIGEE._meta.hash) { console.error('❌ fixture fiche-0146 altérée : empreinte ≠ _meta.hash'); process.exit(1); }
// Les trois affaires-scénarios sont FIGÉES en entier (carte publique, événements, informations validées, dossier) : un texte éditorial qui change en production
// (nouvelle version de fiche, nouvel événement) ne doit plus jamais bloquer la QA de la chaîne de publication (incident du 13 au 16/11 : ~63 h de projection perdues).
const FIGES = lire('scripts/qa/fixtures/relais-scenarios-figes.json');
const dossiersFiges = { 'FR-2026-0146': { hub: FICHE_0146_FIGEE._meta.hub, d: FICHE_0146_FIGEE.dossier, verifie_le: FICHE_0146_FIGEE.dossier.verifie_le } };
for (const id of ['FR-2026-0005', 'FR-2026-0113', 'FR-2026-0146']) {
  const f = FIGES[id];
  casesPubliques.set(id, f.entree);
  ev.affaires = { ...ev.affaires, [id]: f.evenements };
  ev.matiere = [...(ev.matiere || []).filter((m) => m.case_id !== id), ...f.matiere];
  if (f.dossier) dossiersFiges[id] = f.dossier;
  ev.fiches_approuvees[id] = { hash: hashDossier(dossiersFiges[id].d) };
}
const dossierFiche = (id) => dossiersFiges[id] ?? dossierFicheVivant(id);
const redirections = lire('data/redirections-affaires.json').redirections ?? {};
const SITE = 'https://sousnosyeux.org';
const H = 36e5;

// --- cas de test réels ------------------------------------------------------------------------------------------------------------------
const NOUVELLE = { id: 'FR-2026-0146', now: new Date('2026-11-13T12:00:00Z') };                       // nouvelle affaire (Montpellier), source du 11/11
const EVOLUTION = { id: 'FR-2026-0005', event_id: '54946f38-6f58-4631-a904-a07ea92545ce', now: new Date('2026-05-23T12:00:00Z') }; // mise en examen du 22/05
const PARTIELLE = { id: 'FR-2026-0113', now: new Date('2026-07-03T12:00:00Z') };                    // Le Figaro lu en partie (X seulement)

const T0_DEFAUT = (now) => new Date(now.getTime() - 24 * H);
const candNouvelle = (t0, id = NOUVELLE.id) => ({ type: 'new_case', case_id: id, decouverte_at: new Date(t0.getTime() + 1 * H), cree_at: new Date(t0.getTime() + 2 * H), fiche_approuvee_at: new Date(t0.getTime() + 3 * H), ps: 'publiée', retire: false });
const candEvolution = (t0) => ({ type: 'case_update', case_id: EVOLUTION.id, event_id: EVOLUTION.event_id, statut_avant: 'enquête', statut_apres: 'mise en examen', propose_at: new Date(t0.getTime() + 1 * H), decide_at: new Date(t0.getTime() + 2 * H), evenement_enregistre_at: new Date(t0.getTime() + 3 * H), ps: 'publiée', retire: false });

// --- monde simulé -----------------------------------------------------------------------------------------------------------------------
function monde({ t0, candidats = [], exclusions = [], ps = {}, retire = {}, ficheHashServi = null } = {}) {
  const w = { t0Row: t0 ? { t0, mode: 'review', provenance: 'test' } : null, candidats, props: [], ledger: [], exclusions: new Set(exclusions.map((x) => `${x.event_key}|${x.canal}`)), empreintesExclues: new Set(),
    posts: [], appelsBuffer: [], telegram: [], envoisTg: 0, ps, retire, ficheHashServi, pannes: { creerApresCreation: 0, creerAvantCreation: 0, rendu: false, hebergement: false, photo: false }, compteurPort: 0,
    medias: new Map(), photos: [], rendus: 0 };
  const clone = (x) => (x ? JSON.parse(JSON.stringify(x)) : x);
  const parId = (id) => w.props.find((p) => p.proposal_id === id);
  w.port = new Proxy({
    t0: async () => w.t0Row,
    candidats: async (t0) => w.candidats.filter((c) => !c.apresSql || true).map((c) => ({ ...c, ps: w.ps[c.case_id] ?? c.ps, retire: !!(w.retire[c.case_id] ?? c.retire) })),
    propositionParEvenement: async (k) => clone(w.props.find((p) => p.event_key === k)) ?? null,
    propositionsDeEvenement: async (k) => w.props.filter((p) => p.event_key === k || p.event_key.startsWith(`${k}#`)).map(clone),
    propositionParCle: async (cle) => { const r = w.props.filter((p) => p.proposal_id.startsWith(cle)); return r.length === 1 ? clone(r[0]) : null; },
    creerProposition: async (p) => { if (w.props.some((x) => x.event_key === p.event_key)) return null; const row = { ...clone(p), proposal_id: sha256(p.event_key).slice(0, 8) + '-0000-4000-8000-000000000000', decision: null, canaux_autorises: null, resolution: null, telegram_message_id: null, notif_programme_at: null, notif_publie_at: null, created_at: new Date() }; w.props.push(row); return clone(row); },
    reclamerEnvoi: async (id) => { const p = parId(id); if (!p || p.decision) return false; let incertain = false; if (p.telegram_message_id === -1 && w.reclamationAbandonnee?.(p)) { p.telegram_message_id = null; incertain = true; } if (p.telegram_message_id == null) { p.telegram_message_id = -1; return { incertain }; } return false; },
    noterEnvoi: async (id, mid) => { parId(id).telegram_message_id = mid ?? -2; },
    libererEnvoi: async (id) => { const p = parId(id); if (p.telegram_message_id === -1) p.telegram_message_id = null; },
    decider: async (id, { decision, canaux, now, resolution }) => { const p = parId(id); if (!p || p.decision) return false; p.decision = decision; p.canaux_autorises = canaux; p.decided_at = now; p.resolution = resolution ?? null; return true; },
    ajouterGo: async (id, { canaux, now }) => { const p = parId(id); if (!p || ['REFUS', 'EXPIREE'].includes(p.decision) || (p.resolution && p.resolution !== 'publie') || canaux.every((k) => (p.canaux_autorises || []).includes(k))) return false; const u = [...new Set([...(p.canaux_autorises || []), ...canaux])].sort(); p.canaux_autorises = u; p.decision = u.includes('x') && u.includes('facebook') ? 'GO_XF' : u.includes('x') ? 'GO_X' : u.includes('facebook') ? 'GO_F' : 'GO_I'; p.decided_at = p.decided_at ?? now; p.resolution = null; p.notif_programme_at = null; p.notif_publie_at = null; return true; },
    propositionsInstagramDeEvenement: async (k) => w.props.filter((p) => p.event_key.startsWith(`${k}#instagram:`)).map(clone),
    propositionsExpirees: async (now) => w.props.filter((p) => !p.decision && new Date(p.expire_at) < now).map((p) => ({ proposal_id: p.proposal_id, case_id: p.case_id, telegram_message_id: p.telegram_message_id ?? null })),
    propositionsAvecGo: async () => w.props.filter((p) => ['GO_XF', 'GO_F', 'GO_X'].includes(p.decision) && !p.resolution).map(clone),
    resoudre: async (id, r) => { const p = parId(id); if (!p.resolution) p.resolution = r; },
    noterNotif: async (id, q) => { const p = parId(id); if (q === 'programme') p.notif_programme_at = p.notif_programme_at ?? new Date(); else p.notif_publie_at = p.notif_publie_at ?? new Date(); },
    propositionsAConfirmer: async () => w.props.filter((p) => p.resolution === 'publie' && !p.notif_publie_at).map(clone),
    exclusionsDe: async (k) => new Set(CANAUX_RELAIS.filter((c) => w.exclusions.has(`${k}|${c}`))),
    empreinteTexteExclue: async (c, h) => w.empreintesExclues.has(`${c}|${h}`),
    ledgerDe: async (k) => w.ledger.some((l) => l.event_key === k),
    diffusionsDeAffaire: async (id) => w.ledger.filter((l) => l.case_id === id).map(clone),
    lignesOuvertes: async () => w.ledger.filter((l) => ['reserve', 'soumis', 'programme', 'envoye', 'verifie'].includes(l.etat)).map(clone),
    etatsAffaires: async (ids) => ids.map((id) => ({ case_id: id, ps: w.ps[id] ?? 'publiée', retire: !!w.retire[id] })),
    archiverEchec: async (k, c) => { const r = w.ledger.find((l) => l.event_key === k && l.canal === c && l.etat === 'echec'); if (!r) return false; r.event_key = `${k}#echec:${String(r.buffer_post_id ?? 'sans-post').slice(0, 8)}`; return true; },
    marquerRelanceInstagram: async () => 0,
  }, { get: (t, k) => (typeof t[k] === 'function' ? (...a) => { w.compteurPort++; return t[k](...a); } : t[k]) });
  w.ledgerPort = {
    lire: async (k, c) => clone(w.ledger.find((l) => l.event_key === k && l.canal === c)) ?? null,
    reserver: async (l) => { if (w.ledger.some((x) => x.event_key === l.event_key && x.canal === l.canal)) return false; w.ledger.push({ ...l, etat: 'reserve', buffer_post_id: null, permalien: null, soumis_at: null, created_at: w.horloge ?? new Date() }); return true; },
    maj: async (k, c, p) => { const r = w.ledger.find((l) => l.event_key === k && l.canal === c); for (const [a, b] of Object.entries(p)) if (b != null) r[a === 'soumis_at' ? 'soumis_at' : a] = b; },
  };
  w.buffer = {
    creerPost: async ({ channelId, canal, texte, dueAt, imageUrl = null, altText = null, avecLienFacebook = null }) => {
      w.appelsBuffer.push({ op: 'creerPost', channelId, canal, texte, dueAt, imageUrl, altText, avecLienFacebook });
      if (w.pannes.creerAvantCreation > 0) { w.pannes.creerAvantCreation--; throw new ErreurBuffer('incertain', 'délai dépassé'); }
      const post = { id: `bp${w.posts.length + 1}`, status: 'scheduled', text: texte, channelId, dueAt, externalLink: null };
      w.posts.push(post);
      if (w.pannes.creerApresCreation > 0) { w.pannes.creerApresCreation--; throw new ErreurBuffer('incertain', 'délai dépassé après création'); }
      return post;
    },
    lirePost: async (id) => { w.appelsBuffer.push({ op: 'lirePost', id }); return w.posts.find((p) => p.id === id) ?? null; },
    trouverPost: async ({ channelId, signature }) => { w.appelsBuffer.push({ op: 'trouverPost', channelId }); return w.posts.find((p) => p.channelId === channelId && String(p.text).replace(/\s+/g, ' ').includes(signature)) ?? null; },
    supprimerPost: async (id) => { w.appelsBuffer.push({ op: 'supprimerPost', id }); const p = w.posts.find((x) => x.id === id); if (p?.status === 'sent') throw new ErreurBuffer('refus', 'déjà publié'); w.posts = w.posts.filter((x) => x.id !== id); return true; },
  };
  // Rendu, hébergement et relecture distante SIMULÉS (le rendu réel par un navigateur est vérifié à part : essai-rendu-instagram.mjs). Rendu déterministe : même HTML ⇒ mêmes octets.
  w.image = {
    rendre: async ({ html, largeur, hauteur }) => { if (w.pannes.rendu) throw new Error('le texte ne tient pas dans le gabarit'); w.rendus++; return { png: faussePng(sha256(html).slice(0, 8), largeur, hauteur), fit: { k: 1, contexte: true } }; },
    publier: async ({ chemin, png }) => { if (w.pannes.hebergement) throw new Error('dépôt du média refusé (HTTP 403)'); const url = urlMedia('06adretn11/sousnosyeux', chemin); w.medias.set(url, { status: 200, contentType: 'image/png', png }); return { url }; },
    lire: async (url) => w.medias.get(url) ?? { status: 404, contentType: 'text/html', png: Buffer.alloc(0) },
  };
  w.ecritures = () => w.appelsBuffer.filter((a) => a.op === 'creerPost' || a.op === 'supprimerPost').length;
  w.creations = () => w.appelsBuffer.filter((a) => a.op === 'creerPost').length;
  return w;
}

// PNG minimal VALIDE pour l'en-tête (signature + IHDR 1080×1350) : le test ne rend rien, il vérifie les contrôles qui entourent le rendu.
function faussePng(graine = 'a', largeur = LARGEUR, hauteur = HAUTEUR) {
  const ihdr = Buffer.alloc(25); ihdr.writeUInt32BE(13, 0); ihdr.write('IHDR', 4, 'ascii'); ihdr.writeUInt32BE(largeur, 8); ihdr.writeUInt32BE(hauteur, 12); ihdr[16] = 8; ihdr[17] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ihdr, Buffer.from(`SNY-${graine}`.padEnd(200, '.'))]);
}
const env = (t0, extra = {}) => ({ SNY_DIFFUSION_ACTIVE: '1', SNY_DIFFUSION_MODE: 'review', SNY_DIFFUSION_DEPUIS: t0.toISOString(), ...extra });
function deps(w, now, { ecrire = true, envE, ficheHashServi = undefined, compoMod = null, canauxConfigures = ['x', 'facebook'] } = {}) {
  const t0 = w.t0Row?.t0 ?? null;
  const activation = verifierActivation({ env: envE ?? (t0 ? env(t0) : { SNY_DIFFUSION_ACTIVE: '1', SNY_DIFFUSION_MODE: 'review' }), t0Row: w.t0Row, now, plancher: '2000-01-01T00:00:00Z' });
  const evCopie = JSON.parse(JSON.stringify(ev));
  const compo = { cases: casesPubliques, ev: evCopie, redirections, wording, dossierFiche, site: SITE, now };
  if (compoMod) compoMod(compo);
  w.horloge = now;
  return { port: w.port, compo, activation, holds: new Set(), ecrire, log: () => {}, alerter: async (t) => { w.telegram.push({ alerte: t }); }, buffer: w.buffer, ledger: w.ledgerPort,
    canauxConfigures, channelIds: { x: 'chX', facebook: 'chF' }, delaiMin: 15,
    envoyer: async (texte, markup) => { w.telegram.push({ texte, markup }); return 100 + ++w.envoisTg; },
    image: w.image, envoyerPhoto: async (url, legende) => { if (w.pannes.photo) throw new Error('photo HS'); w.photos.push({ url, legende }); return 50 + w.photos.length; },
    servi: () => true, ficheServie: async (id) => ({ status: 200, hash: ficheHashServi === undefined ? compo.ev.fiches_approuvees?.[id]?.hash ?? null : ficheHashServi }) };
}
const propositions = (w) => w.telegram.filter((m) => m.texte);
const cleDe = (w, i = 0) => w.props[i].proposal_id.slice(0, 8);

// =====================================================================
console.log('A. Anti-backfill : zéro historique');
// =====================================================================
{
  const now = NOUVELLE.now, t0 = T0_DEFAUT(now);
  // 1. fiche ancienne approuvée avant T0
  let w = monde({ t0, candidats: [{ ...candNouvelle(t0), fiche_approuvee_at: new Date(t0.getTime() - 5 * H) }] });
  await executerCycle(deps(w, now));
  verifie('1. fiche approuvée AVANT T0 → aucune proposition, aucun message', w.props.length === 0 && propositions(w).length === 0);
  // 2. fiche ancienne (créée avant T0) simplement modifiée / réapprouvée après T0
  w = monde({ t0, candidats: [{ ...candNouvelle(t0), cree_at: new Date(t0.getTime() - 48 * H), decouverte_at: new Date(t0.getTime() - 50 * H), fiche_approuvee_at: new Date(t0.getTime() + 2 * H) }] });
  await executerCycle(deps(w, now));
  verifie('2. affaire créée avant T0, fiche modifiée / réapprouvée après T0 → jamais « nouvelle affaire »', w.props.length === 0 && propositions(w).length === 0);
  // 3. ancienne proposition de maintenance réapprouvée après T0
  {
    const t0b = T0_DEFAUT(EVOLUTION.now);
    w = monde({ t0: t0b, candidats: [{ ...candEvolution(t0b), decide_at: new Date(t0b.getTime() - 3 * H), evenement_enregistre_at: new Date(t0b.getTime() - 3 * H) }] });
    await executerCycle(deps(w, EVOLUTION.now));
  }
  verifie('3. ancienne proposition Telegram réapprouvée après T0 → aucun nouveau post', w.props.length === 0 && propositions(w).length === 0);
  // 4. article récent ajouté à une ancienne affaire, sans événement nouveau : aucun candidat n'existe → silence total
  w = monde({ t0, candidats: [] });
  const r4 = await executerCycle(deps(w, now));
  verifie('4. article récent ajouté à une ancienne affaire, sans événement nouveau → aucun message', propositions(w).length === 0 && w.props.length === 0 && r4.propositions.candidats === 0);
  // Les refus 1 à 3 viennent bien de T0 (aucune autre cause ne les explique : page servie, source, statut sont tous valides dans ce jeu).
  {
    const h = ev.fiches_approuvees[NOUVELLE.id].hash;
    const ctx = { t0, now, holds: new Set(), entree: casesPubliques.get(NOUVELLE.id), ficheHash: h, servi: true, ficheServie: { status: 200, hash: h }, proposition: false, ledger: false, exclusions: new Set() };
    const raisons = (c, x = ctx) => evaluerCandidat(c, x).raisons;
    const hE = ev.fiches_approuvees[EVOLUTION.id].hash, t0E2 = T0_DEFAUT(EVOLUTION.now);
    const ctxE = { ...ctx, t0: t0E2, now: EVOLUTION.now, entree: casesPubliques.get(EVOLUTION.id), ficheHash: hE, ficheServie: { status: 200, hash: hE } };
    const a = raisons({ ...candNouvelle(t0), event_key: 'k', fiche_approuvee_at: new Date(t0.getTime() - 5 * H) });
    const b = raisons({ ...candNouvelle(t0), event_key: 'k', cree_at: new Date(t0.getTime() - 48 * H) });
    const c = raisons({ ...candEvolution(t0E2), event_key: 'k', decide_at: new Date(t0E2.getTime() - 3 * H), evenement_enregistre_at: new Date(t0E2.getTime() - 3 * H) }, ctxE);
    verifie('1-3 : chaque refus cite T0 et AUCUNE autre cause (fiche approuvée, création, décision de maintenance antérieures)', [a, b].every((r) => r.length === 1 && /antérieur\(e\) à T0/.test(r[0])) && c.length === 2 && c.every((x) => /antérieur\(e\) à T0/.test(x)), JSON.stringify([a, b, c]));
    // Cas réel FR-2026-0144 (16/11) : analyse proposée AVANT T0, décidée et enregistrée APRÈS ⇒ c'est une nouveauté (l'événement approuvé), pas un rattrapage.
    verifie('proposition de maintenance créée avant T0 mais DÉCIDÉE et enregistrée après T0 ⇒ éligible (la nouveauté est l’événement approuvé)', evaluerCandidat({ ...candEvolution(t0E2), event_key: 'k', propose_at: new Date(t0E2.getTime() - 30 * H) }, ctxE).ok);
    // Règle P (15/12) : une plainte relayée par ≥ 2 éditeurs dont un titre de référence vaut publication, donc relais ; une plainte à un seul éditeur, non.
    {
      const plainte = (urls) => ({ ...ctx, entree: { ...casesPubliques.get(NOUVELLE.id), statut_judiciaire: 'plainte', sources: urls.map((url) => ({ url })) } });
      const NON = /non diffusable/;
      verifie('règle P : plainte relayée (Le Figaro + Sud Ouest) ⇒ statut diffusable pour une nouvelle affaire', !raisons({ ...candNouvelle(t0), event_key: 'k' }, plainte(['https://www.lefigaro.fr/a', 'https://www.sudouest.fr/b'])).some((x) => NON.test(x)));
      verifie('règle P : plainte à un seul éditeur ⇒ non diffusable', raisons({ ...candNouvelle(t0), event_key: 'k' }, plainte(['https://www.lefigaro.fr/a'])).some((x) => NON.test(x)));
      verifie('règle P : plainte sans titre de référence ⇒ non diffusable', raisons({ ...candNouvelle(t0), event_key: 'k' }, plainte(['https://blog-a.example/a', 'https://blog-b.example/b'])).some((x) => NON.test(x)));
    }
    verifie('contrôle témoin : le même candidat, daté après T0, est éligible à ce niveau',evaluerCandidat({ ...candNouvelle(t0), event_key: 'k' }, ctx).ok && evaluerCandidat({ ...candEvolution(t0E2), event_key: 'k' }, ctxE).ok);
  }
  // 5. événement de maintenance réellement nouveau, approuvé après T0 → proposition éligible
  const nowE = EVOLUTION.now, t0E = T0_DEFAUT(nowE);
  w = monde({ t0: t0E, candidats: [candEvolution(t0E)] });
  await executerCycle(deps(w, nowE));
  verifie('5. événement Maintenance nouveau et approuvé après T0 → UNE proposition éligible', w.props.length === 1 && w.props[0].type_event === 'case_update' && propositions(w).length === 1, JSON.stringify(w.props.map((p) => p.type_event)));
  // 6. nouvelle affaire post-T0, source récente
  w = monde({ t0, candidats: [candNouvelle(t0)] });
  await executerCycle(deps(w, now));
  verifie('6. nouvelle affaire créée et approuvée après T0, source récente → UNE proposition éligible', w.props.length === 1 && w.props[0].type_event === 'new_case' && propositions(w).length === 1);
  // 7. article de plus de sept jours
  w = monde({ t0: new Date(now.getTime() - 40 * 864e5), candidats: [candNouvelle(new Date(now.getTime() - 40 * 864e5))] });
  await executerCycle(deps(w, new Date(now.getTime() + 9 * 864e5)));
  verifie('7. article de plus de sept jours → blocage', w.props.length === 0 && propositions(w).length === 0);
  verifie('7b. contrôle de fraîcheur : 6 jours passe, 7 jours bloque, futur bloque', controlerFraicheur({ source: { url: 'u', publie_le: '2026-11-07', acces: 'libre' }, dateFait: null, now }).length === 0 && controlerFraicheur({ source: { url: 'u', publie_le: '2026-11-06', acces: 'libre' }, dateFait: null, now }).length === 1 && controlerFraicheur({ source: { url: 'u', publie_le: '2026-11-20', acces: 'libre' }, dateFait: null, now }).length === 1);
  // 8. date essentielle absente ou ambiguë
  w = monde({ t0, candidats: [{ ...candNouvelle(t0), fiche_approuvee_at: null }] });
  await executerCycle(deps(w, now));
  verifie('8a. horodatage d’approbation absent → échec fermé', w.props.length === 0);
  w = monde({ t0: t0E, candidats: [{ ...candEvolution(t0E), decide_at: 'pas une date' }] });
  await executerCycle(deps(w, nowE));
  verifie('8b. horodatage de décision ambigu → échec fermé', w.props.length === 0);
  verifie('8c. date d’article absente / fait ancien repris par un article récent / fait postérieur → blocage', controlerFraicheur({ source: { url: 'u', publie_le: null, acces: 'libre' }, now }).length >= 1
    && controlerFraicheur({ source: { url: 'u', publie_le: '2026-11-12', acces: 'libre' }, dateFait: '2026-10-01', now }).some((r) => /fait ancien/.test(r))
    && controlerFraicheur({ source: { url: 'u', publie_le: '2026-11-10', acces: 'libre' }, dateFait: '2026-11-12', now }).some((r) => /postérieur/.test(r)));
  // 9. redémarrage / redéploiement / rejeu : même résultat, aucune proposition de plus, T0 intact
  w = monde({ t0, candidats: [candNouvelle(t0)] });
  await executerCycle(deps(w, now)); await executerCycle(deps(w, new Date(now.getTime() + 36e5))); await executerCycle(deps(w, new Date(now.getTime() + 2 * H)));
  verifie('9a. rejeux successifs : UNE proposition, UN message Telegram', w.props.length === 1 && propositions(w).length === 1);
  const t0Avant = w.t0Row.t0.toISOString(); await executerCycle(deps(w, now));
  verifie('9b. T0 inchangé après redémarrage / rejeu', w.t0Row.t0.toISOString() === t0Avant);
  // un T0 plus ancien (correction de configuration) : le témoin ne concorde plus → tout bloqué, aucun rattrapage
  w = monde({ t0, candidats: [candNouvelle(t0)] });
  const r9 = await executerCycle(deps(w, now, { envE: env(new Date(t0.getTime() - 10 * 864e5)) }));
  verifie('9c. configuration corrigée vers une date plus ancienne → relais bloqué (témoin ≠ T0), aucun rattrapage', r9.actif === false && w.props.length === 0 && w.compteurPort === 0);
  // 10. Montpellier déjà publié : aucune réémission, sur chacun des deux canaux
  w = monde({ t0, candidats: [candNouvelle(t0)], exclusions: [{ event_key: 'new_case|FR-2026-0146', canal: 'x' }, { event_key: 'new_case|FR-2026-0146', canal: 'facebook' }] });
  await executerCycle(deps(w, now));
  verifie('10a. Montpellier (exclu X et Facebook) → aucune proposition, aucun message', w.props.length === 0 && propositions(w).length === 0);
  w = monde({ t0, candidats: [candNouvelle(t0)], exclusions: [{ event_key: 'new_case|FR-2026-0146', canal: 'x' }] });
  await executerCycle(deps(w, now));
  verifie('10b. exclusion d’un seul canal : l’autre reste proposable, X jamais proposé', w.props.length === 1 && w.props[0].canaux_proposes.join() === 'facebook');
  w = monde({ t0, candidats: [candNouvelle(t0)] });
  await executerCycle(deps(w, now)); const texteFb = w.props[0].texte_facebook;
  w = monde({ t0, candidats: [candNouvelle(t0)] }); w.empreintesExclues.add(`facebook|${empreinteTexte(texteFb)}`);
  await executerCycle(deps(w, now));
  verifie('10c. texte identique à celui déjà publié à la main → écarté, même sous un autre identifiant', w.props.length === 1 && w.props[0].canaux_proposes.join() === 'x');
  // une évolution FUTURE de Montpellier n'est pas bloquée par l'exclusion d'un autre événement
  w = monde({ t0, candidats: [], exclusions: [{ event_key: 'new_case|FR-2026-0146', canal: 'x' }] });
  verifie('10d. l’exclusion ne porte que sur l’événement déjà diffusé (clé new_case|…), pas sur toute l’affaire', !(await w.port.exclusionsDe('case_update|FR-2026-0146|condamnation-non-definitive')).size);
}

// =====================================================================
console.log('\nB. Activation : coupe-circuit, T0 verrouillé, mode REVIEW');
// =====================================================================
{
  const now = NOUVELLE.now, t0 = new Date(now.getTime() - 6 * H); // 06:00 UTC le 13/11 : après le plancher réel
  const ok = (e, row = { t0, mode: 'review' }) => verifierActivation({ env: e, t0Row: row, now });
  verifie('actif seulement si ACTIVE=1 ET MODE=review ET T0 en base ET témoin identique', ok(env(t0)).actif === true);
  verifie('coupe-circuit : ACTIVE=0 → inactif', !ok(env(t0, { SNY_DIFFUSION_ACTIVE: '0' })).actif);
  verifie('ACTIVE absent → inactif', !ok({ SNY_DIFFUSION_MODE: 'review', SNY_DIFFUSION_DEPUIS: t0.toISOString() }).actif);
  verifie('mode ≠ review (ex. « auto ») → inactif : aucun mode automatique n’existe', !ok(env(t0, { SNY_DIFFUSION_MODE: 'auto' })).actif && !ok(env(t0, { SNY_DIFFUSION_MODE: '' })).actif);
  verifie('T0 absent → bloqué', !ok(env(t0), null).actif && /T0 absent/.test(ok(env(t0), null).raisons.join()));
  verifie('T0 dans le futur → bloqué', !ok(env(new Date(now.getTime() + 864e5)), { t0: new Date(now.getTime() + 864e5), mode: 'review' }).actif);
  verifie('T0 antérieur au plancher de la mission → bloqué', !ok(env(new Date('2026-11-01T00:00:00Z')), { t0: new Date('2026-11-01T00:00:00Z'), mode: 'review' }).actif && T0_PLANCHER === '2026-11-13T00:00:00Z');
  verifie('témoin absent ou différent du T0 de la base → bloqué', !ok({ ...env(t0), SNY_DIFFUSION_DEPUIS: '' }).actif && !ok(env(new Date(t0.getTime() + 5000))).actif);
  verifie('témoin placeholder (valeur texte) → bloqué', !ok({ ...env(t0), SNY_DIFFUSION_DEPUIS: 'Valeur : date et heure UTC exactes de l’activation' }).actif);
  const w = monde({ t0, candidats: [candNouvelle(t0)] });
  const r = await executerCycle(deps(w, now, { envE: env(t0, { SNY_DIFFUSION_ACTIVE: '0' }) }));
  verifie('inactif : executerCycle ne touche ni la base, ni Buffer, ni Telegram', r.actif === false && w.compteurPort === 0 && w.appelsBuffer.length === 0 && w.telegram.length === 0);
  // SQL de migration : découpage et refus de l'destructif
  const m26 = decouperInstructions(readFileSync(join(racine, 'supabase/migrations/026_relais_social_review.sql'), 'utf8'));
  const m25 = decouperInstructions(readFileSync(join(racine, 'supabase/migrations/025_diffusions_sociales.sql'), 'utf8'));
  verifie('migration 026 : corps de fonction et chaînes conservés, 10 instructions, aucune destructive', m26.length === 10 && m26.some((s) => /relais_social_config_immuable\(\)[\s\S]*raise exception[\s\S]*end \$\$/.test(s)) && !m26.some(instructionDestructrice), String(m26.length));
  verifie('migration 025 : toujours additive', m25.length >= 4 && !m25.some(instructionDestructrice));
  { // garde : toute migration du relais social figure dans --appliquer-migration (033 avait été oubliée)
    const src = readFileSync(join(racine, 'scripts/diffuser-social.mjs'), 'utf8');
    const migs = readdirSync(join(racine, 'supabase/migrations')).filter((f) => /^\d{3}_(diffusions_sociales|relais_social)/.test(f));
    verifie('--appliquer-migration couvre toutes les migrations du relais social', migs.length >= 4 && migs.every((f) => src.includes(`'${f}'`)), migs.filter((f) => !src.includes(`'${f}'`)).join(', '));
  }
  verifie('un DROP / DELETE FROM / UPDATE est refusé', ['drop table x', 'DELETE FROM x', 'update x set a = 1', 'truncate x'].every(instructionDestructrice));
  verifie('trigger d’immuabilité : UPDATE, DELETE et TRUNCATE de la config refusés', /before update or delete on relais_social_config/.test(readFileSync(join(racine, 'supabase/migrations/026_relais_social_review.sql'), 'utf8')) && /before truncate on relais_social_config/.test(readFileSync(join(racine, 'supabase/migrations/026_relais_social_review.sql'), 'utf8')) && /check \(id = 1\)/.test(readFileSync(join(racine, 'supabase/migrations/026_relais_social_review.sql'), 'utf8')));
}

// =====================================================================
console.log('\nC. Proposition Telegram : textes V4.1 intégraux, boutons, canal bloqué non proposé');
// =====================================================================
{
  const now = NOUVELLE.now, t0 = T0_DEFAUT(now);
  const w = monde({ t0, candidats: [candNouvelle(t0)] });
  await executerCycle(deps(w, now));
  const p = w.props[0], msg = propositions(w)[0];
  const sansHtml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  verifie('la proposition contient le texte Facebook ET le texte X INTÉGRAUX, la source, la fiche SNY, les contrôles', sansHtml(msg.texte).includes(p.texte_facebook) && sansHtml(msg.texte).includes(p.texte_x) && /Source : /.test(msg.texte) && msg.texte.includes(`${SITE}/affaires/fr-2026-0146/`) && /Contrôles : /.test(msg.texte));
  verifie('un seul message Telegram par événement', propositions(w).length === 1);
  // Telegram (parse_mode HTML) refuse un « < » ou un « & » nus : première proposition réelle (FR-2026-0144) restée sans envoi pour « source < 7 j ». Toute proposition doit être du HTML valide.
  const htmlTg = msg.texte.replace(/<\/?(?:b|pre)>/g, '');
  verifie('proposition Telegram = HTML valide (aucun « < », « > » ni « & » nus) et ≤ 4096 caractères', !/[<>]/.test(htmlTg) && !/&(?!amp;|lt;|gt;|quot;)/.test(htmlTg) && msg.texte.length <= 4096, String(msg.texte.length));
  const cb = msg.markup.inline_keyboard.flat().map((b) => b.callback_data);
  verifie('boutons : GO Facebook et GO X seulement (callbacks ≤ 64 octets, décodables) — ni « X + Facebook », ni « Refuser »', cb.length === 2 && cb.every((d) => /^sny:SG:(F|X):/.test(d)) && cb.every((d) => d.length <= 64 && decoderCallback(d)?.type === 'SG' && DATA_RE.test(d)), cb.join(' '));
  verifie('le worker n’accepte pas une action sociale inventée', !DATA_RE.test('sny:SG:Z:abcdef12') && !DATA_RE.test('sny:SG:XF:ZZZZZZZZ') && DATA_RE.test('sny:SG:R:abcdef12'));
  // V4.1 : le texte est celui du composeur de production du pilote (fait qualifié, source, réserve), jamais l'ancien gabarit générique
  verifie('texte V4.1 : lieu + fait + réserve judiciaire + sources, pas l’ancien gabarit (« Nouvelle affaire documentée par la presse »)', !/Nouvelle affaire documentée par la presse/.test(p.texte_facebook + p.texte_x) && /Source : /.test(p.texte_facebook) && /\n(Source : Actu\.fr\n)?https:\/\/actu\.fr\/\S+\nA suivre sur SNY : https:\/\/sousnosyeux\.org\/\S+$/.test(p.texte_x));
  verifie('X ≤ 280 caractères (comptage pondéré X : URL et domaines nus = 23)', poidsX(p.texte_x) <= 280, String(poidsX(p.texte_x)));
  // canal bloqué : X bloqué ⇒ pas de bouton X
  const w2 = monde({ t0: new Date(PARTIELLE.now.getTime() - 24 * H), candidats: [candNouvelle(new Date(PARTIELLE.now.getTime() - 24 * H), PARTIELLE.id)] });
  await executerCycle(deps(w2, PARTIELLE.now));
  const q = w2.props[0];
  // Le visuel est COMMUN : il dérive de la composition validée (légende Instagram). Une source liée lue en partie bloque cette composition ⇒ aucune image honnête ⇒ aucun canal ne part (jamais d'envoi sans image).
  verifie('source partielle (Facebook) → composition du visuel refusée : ni Facebook ni X ne sont proposés, aucune ligne, aucun message, aucun rendu', !q && propositions(w2).length === 0 && w2.photos.length === 0 && w2.rendus === 0 && w2.ecritures() === 0, JSON.stringify(q?.canaux_proposes));
  verifie('boutonsProposition : un seul canal ⇒ jamais « X + Facebook »', !boutonsProposition('abcdef12', ['facebook']).inline_keyboard.flat().some((b) => /:XF:/.test(b.callback_data)));
  // Journaux publics : un motif de blocage qui cite un extrait ou une adresse n'est jamais imprimé tel quel.
  const lignes = [];
  const w5 = monde({ t0: new Date(PARTIELLE.now.getTime() - 24 * H), candidats: [candNouvelle(new Date(PARTIELLE.now.getTime() - 24 * H), PARTIELLE.id)] });
  await executerCycle({ ...deps(w5, PARTIELLE.now), canauxConfigures: [], log: (m) => lignes.push(m) });
  const sortie = lignes.join('\n');
  verifie('journal public : aucun texte de post, aucune adresse, aucun nom d’établissement ni de commune', !/https?:\/\//.test(sortie) && !sortie.includes(casesPubliques.get(PARTIELLE.id).etablissement) && !sortie.includes(casesPubliques.get(PARTIELLE.id).commune) && /SILENCE/.test(sortie), sortie.slice(0, 300));
  verifie('motifsPublics masque « extrait » et adresse', motifsPublics('valeur « Jean Dupont » et https://x.fr/a') === 'valeur «…» et <url>');
}

// =====================================================================
console.log('\nD. GO social, refus, silence, péremption, rejeu');
// =====================================================================
async function aveGo(action, { pre = null, post = null, ficheHashServi = undefined } = {}) {
  const now = NOUVELLE.now, t0 = T0_DEFAUT(now);
  const w = monde({ t0, candidats: [candNouvelle(t0)] });
  await executerCycle(deps(w, now));
  if (pre) pre(w);
  const r = await enregistrerDecision({ port: w.port, action, cle: cleDe(w), now: new Date(now.getTime() + 10 * 6e4), actif: true });
  return { w, now, r };
}
{
  // silence
  const now = NOUVELLE.now, t0 = T0_DEFAUT(now);
  let w = monde({ t0, candidats: [candNouvelle(t0)] });
  await executerCycle(deps(w, now));
  await executerCycle(deps(w, new Date(now.getTime() + 3 * H)));
  verifie('sans GO : aucun appel d’ÉCRITURE Buffer (ni création, ni suppression)', w.ecritures() === 0 && w.posts.length === 0 && w.ledger.length === 0);
  // expiration
  await executerCycle(deps(w, new Date(now.getTime() + 60 * H)));
  verifie('silence puis expiration : proposition refermée, zéro post', w.props[0].decision === 'EXPIREE' && w.props[0].resolution === 'expiree' && w.ecritures() === 0);
  const tard = await enregistrerDecision({ port: w.port, action: 'XF', cle: cleDe(w), now: new Date(now.getTime() + 61 * H), actif: true });
  verifie('bouton obsolète (clic après expiration) → refusé, zéro post', ['double_clic', 'expiree'].includes(tard.issue) && w.ecritures() === 0);
  // refus
  let g = await aveGo('R');
  await executerCycle(deps(g.w, new Date(g.now.getTime() + 15 * 6e4)));
  verifie('Refuser → décision REFUS, zéro post', g.r.issue === 'enregistree' && g.w.props[0].decision === 'REFUS' && g.w.ecritures() === 0);
  // GO double
  g = await aveGo('XF');
  await executerCycle(deps(g.w, new Date(g.now.getTime() + 15 * 6e4)));
  verifie('GO X + Facebook → UN post par canal, journal « programme »', g.w.creations() === 2 && g.w.ledger.length === 2 && g.w.ledger.every((l) => l.etat === 'programme') && ['chX', 'chF'].every((c) => g.w.posts.some((p) => p.channelId === c)), JSON.stringify(g.w.ledger.map((l) => [l.canal, l.etat])));
  const textesTg = propositions(g.w)[0].texte.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  verifie('les textes envoyés à Buffer sont EXACTEMENT ceux de la proposition Telegram', g.w.posts.every((p) => textesTg.includes(p.text)) && g.w.posts.find((p) => p.channelId === 'chX').text === g.w.props[0].texte_x && g.w.posts.find((p) => p.channelId === 'chF').text === g.w.props[0].texte_facebook);
  verifie('posts programmés dans le futur (délai d’annulation)', g.w.posts.every((p) => new Date(p.dueAt) > new Date(g.now.getTime() + 15 * 6e4)));
  // rejeu
  for (let i = 1; i <= 3; i++) await executerCycle(deps(g.w, new Date(g.now.getTime() + (15 + i) * 6e4)));
  const rejeu = await enregistrerDecision({ port: g.w.port, action: 'XF', cle: cleDe(g.w), now: new Date(g.now.getTime() + 30 * 6e4), actif: true });
  await executerCycle(deps(g.w, new Date(g.now.getTime() + 31 * 6e4)));
  verifie('callback rejoué + passages répétés → toujours UN post par canal', rejeu.issue === 'double_clic' && g.w.creations() === 2 && g.w.posts.length === 2);
  verifie('proposition résolue « publie », notification « programmée » envoyée UNE fois', g.w.props[0].resolution === 'publie' && g.w.telegram.filter((m) => m.alerte && /Publication programmée/.test(m.alerte)).length === 1);
  // GO Facebook seul / X seul
  g = await aveGo('F');
  await executerCycle(deps(g.w, new Date(g.now.getTime() + 15 * 6e4)));
  verifie('GO Facebook seul → AUCUN post X', g.w.creations() === 1 && g.w.posts.every((p) => p.channelId === 'chF') && !g.w.ledger.some((l) => l.canal === 'x'));
  g = await aveGo('X');
  await executerCycle(deps(g.w, new Date(g.now.getTime() + 15 * 6e4)));
  verifie('GO X seul → AUCUN post Facebook', g.w.creations() === 1 && g.w.posts.every((p) => p.channelId === 'chX') && !g.w.ledger.some((l) => l.canal === 'facebook'));
  verifie('aucun appel Buffer sur un canal autre que X / Facebook (jamais Instagram)', !CANAUX_RELAIS.includes('instagram') && g.w.appelsBuffer.every((a) => !a.channelId || ['chX', 'chF'].includes(a.channelId)));
  // GO sur un canal non proposé
  // (X non configuré : X bloqué, Facebook proposable — le scénario « source partielle » ne produit plus aucune proposition, le visuel étant commun)
  const w3 = monde({ t0, candidats: [candNouvelle(t0)] });
  await executerCycle({ ...deps(w3, now), canauxConfigures: ['facebook'] });
  const r3 = await enregistrerDecision({ port: w3.port, action: 'X', cle: cleDe(w3), now, actif: true });
  const r3b = await enregistrerDecision({ port: w3.port, action: 'XF', cle: cleDe(w3), now, actif: true });
  verifie('GO sur un canal bloqué (X) ou « X + Facebook » → bouton invalide, rien d’enregistré', r3.issue === 'bouton_invalide' && r3b.issue === 'bouton_invalide' && !w3.props[0].decision);
  // GO alors que le relais est désactivé
  const w4 = monde({ t0, candidats: [candNouvelle(t0)] }); await executerCycle(deps(w4, now));
  const r4 = await enregistrerDecision({ port: w4.port, action: 'XF', cle: cleDe(w4), now, actif: false });
  verifie('clic GO pendant le coupe-circuit → non enregistré', r4.issue === 'inactif' && !w4.props[0].decision);
  verifie('clé inconnue / forme invalide → rien', (await enregistrerDecision({ port: w4.port, action: 'XF', cle: 'deadbeef', now, actif: true })).issue === 'introuvable' && (await enregistrerDecision({ port: w4.port, action: 'ZZ', cle: 'deadbeef', now, actif: true })).issue === 'bouton_invalide');
}

// =====================================================================
console.log('\nD2. Un seul message par événement : un GO par réseau (ajoutés les uns aux autres), sans GO rien n’est publié');
// =====================================================================
{
  const now = NOUVELLE.now, t0 = T0_DEFAUT(now);
  const apres = (min) => new Date(now.getTime() + min * 6e4);
  const depart = async () => { const w = monde({ t0, candidats: [candNouvelle(t0)] }); await executerCycle(deps(w, now)); return w; };
  const clic = (w, action, min) => enregistrerDecision({ port: w.port, action, cle: cleDe(w), now: apres(min), actif: true });
  let w = await depart();
  const boutons = propositions(w)[0].markup.inline_keyboard;
  verifie('D2-1. un seul message, UNE ligne de boutons « GO Facebook » et « GO X » (ni « Refuser », ni « X + Facebook »)', propositions(w).length === 1 && boutons.length === 1 && boutons[0].map((b) => b.text).join() === 'GO Facebook,GO X' && !/:(R|XF):/.test(JSON.stringify(boutons)), JSON.stringify(boutons));
  verifie('D2-1b. le message n’offre aucun refus : il dit que sans GO, rien n’est publié', /Sans GO, rien n’est publié/.test(propositions(w)[0].texte) && !/Refuser/.test(propositions(w)[0].texte));
  // GO Facebook puis, plus tard, GO X sur le MÊME message : les deux comptent
  const r1 = await clic(w, 'F', 10); await executerCycle(deps(w, apres(15)));
  verifie('D2-2. GO Facebook → UN post Facebook, rien sur X', r1.issue === 'enregistree' && w.creations() === 1 && w.posts[0].channelId === 'chF' && w.props[0].decision === 'GO_F', JSON.stringify([r1.issue, w.creations()]));
  const r2 = await clic(w, 'X', 20); await executerCycle(deps(w, apres(25)));
  verifie('D2-3. GO X ajouté sur le même message → UN post X ; Facebook n’est pas republié ; décision cumulée GO_XF', r2.issue === 'enregistree' && w.creations() === 2 && w.posts.filter((p) => p.channelId === 'chF').length === 1 && w.posts.some((p) => p.channelId === 'chX') && w.props[0].decision === 'GO_XF' && w.props[0].canaux_autorises.join() === 'facebook,x', JSON.stringify([r2.issue, w.creations(), w.props[0].decision, w.props[0].canaux_autorises]));
  verifie('D2-3b. l’annonce « Publication programmée » est faite pour chaque GO exécuté (Facebook, puis X)', w.telegram.filter((m) => m.alerte && /Publication programmée/.test(m.alerte)).map((m) => (/Facebook/.test(m.alerte) ? 'F' : 'X')).join('') === 'FX', JSON.stringify(w.telegram.filter((m) => m.alerte).map((m) => m.alerte.slice(0, 80))));
  const r3 = await clic(w, 'X', 30);
  verifie('D2-4. clic rejoué sur un réseau déjà autorisé → aucune écriture', r3.issue === 'double_clic' && w.creations() === 2);
  verifie('D2-5. aucune proposition complémentaire ni second message, même si la rédaction change', w.props.length === 1 && propositions(w).length === 1);
  // GO X seul : Facebook reste sans GO, jamais publié, jamais reproposé
  w = await depart(); await clic(w, 'X', 10);
  const retravaille = (compo) => { const e = casesPubliques.get(NOUVELLE.id); compo.cases = new Map(casesPubliques); compo.cases.set(NOUVELLE.id, { ...e, etablissement: `${e.etablissement} (rédaction retravaillée)` }); };
  await executerCycle(deps(w, apres(15))); await executerCycle(deps(w, apres(30), { compoMod: retravaille }));
  verifie('D2-6. GO X seul : un post X, Facebook jamais publié, aucune nouvelle proposition (pas de « complément »)', w.creations() === 1 && w.posts[0].channelId === 'chX' && w.props.length === 1 && propositions(w).length === 1);
  // Sans GO, rien n'est publié : un GO tardif (après les 48 h) est refusé (expiration ; sa suite est fixée par relais-evenement.mjs)
  const tard = await clic(w, 'F', 61 * 60);
  verifie('D2-7. proposition expirée sans GO : un GO Facebook après les 48 h est refusé, Facebook n’est jamais publié', tard.issue === 'expiree' && w.creations() === 1 && !w.props[0].canaux_autorises.includes('facebook'));
  // Messages déjà envoyés avant ce changement : leurs anciens boutons fonctionnent encore
  w = await depart(); const rr = await clic(w, 'R', 10);
  verifie('D2-8. ancien bouton « Refuser » d’un message déjà envoyé : toujours pris en compte (REFUS, zéro post)', rr.issue === 'enregistree' && w.props[0].decision === 'REFUS' && w.creations() === 0);
  const apresRefus = await clic(w, 'F', 11);
  verifie('D2-8b. un GO après un refus est sans effet', apresRefus.issue === 'double_clic' && w.creations() === 0);
  // Un GO périmé n'autorise rien : le second GO sur une proposition refermée « bloque » est refusé
  w = await depart(); await clic(w, 'F', 10);
  await executerCycle(deps(w, apres(15), { compoMod: (c) => { c.ev.fiches_approuvees[NOUVELLE.id] = { hash: '0000000000000000' }; }, ficheHashServi: '0000000000000000' }));
  const surBloquee = await clic(w, 'X', 20);
  verifie('D2-9. GO périmé (fiche modifiée) : zéro post, et un GO X ajouté ensuite sur la proposition refermée est refusé', w.creations() === 0 && /^(obsolete|bloque)/.test(w.props[0].resolution ?? '') && surBloquee.issue === 'expiree', String(w.props[0].resolution));
}

// =====================================================================
console.log('\nE. GO périmé, retrait, Buffer en panne');
// =====================================================================
{
  // GO périmé : la fiche approuvée change entre la proposition et l'envoi
  let g = await aveGo('XF');
  const t = new Date(g.now.getTime() + 15 * 6e4);
  await executerCycle(deps(g.w, t, { compoMod: (c) => { c.ev.fiches_approuvees[NOUVELLE.id] = { hash: '0000000000000000' }; }, ficheHashServi: '0000000000000000' }));
  verifie('GO donné puis fiche approuvée modifiée → ancien GO sans effet : zéro post, résolution « obsolete/bloque »', g.w.ecritures() === 0 && /^(obsolete|bloque)/.test(g.w.props[0].resolution || ''), g.w.props[0].resolution);
  verifie('alerte Telegram « GO social non exécuté » envoyée', g.w.telegram.some((m) => m.alerte && /GO social non exécuté/.test(m.alerte)));
  // Reprise : la promesse « une nouvelle proposition sera faite si l'événement reste éligible » est tenue
  {
    const w = g.w, nAvant = propositions(w).length, a = (m) => new Date(t.getTime() + m * 6e4);
    await executerCycle(deps(w, a(30)));
    const rep = () => w.props.filter((p) => /#reprise:[0-9a-f]{8}$/.test(p.event_key));
    verifie('R1. GO périmé → UNE nouvelle proposition « #reprise: » envoyée au passage suivant', rep().length === 1 && propositions(w).length === nAvant + 1 && w.ecritures() === 0, JSON.stringify(w.props.map((p) => [p.event_key, p.decision, p.resolution])));
    await executerCycle(deps(w, a(60)));
    verifie('R2. passages répétés : pas de seconde reprise, pas de second message', rep().length === 1 && propositions(w).length === nAvant + 1);
    const r = await enregistrerDecision({ port: w.port, action: 'XF', cle: rep()[0].proposal_id.slice(0, 8), now: a(70), actif: true });
    await executerCycle(deps(w, a(90)));
    await executerCycle(deps(w, a(120)));
    verifie('R3. GO sur la reprise → UN post par canal, une seule fois', r.issue === 'enregistree' && w.creations() === 2 && w.ledger.length === 2, JSON.stringify([r.issue, w.creations(), w.ledger.map((l) => [l.event_key, l.canal, l.etat])]));
  }
  {
    // Un canal déjà publié n'est pas reproposé : X publié, GO Facebook périmé ensuite
    const g2 = await aveGo('X');
    const w = g2.w, a = (m) => new Date(g2.now.getTime() + m * 6e4);
    await executerCycle(deps(w, a(15)));
    const okX = w.creations() === 1 && w.ledger.some((l) => l.canal === 'x');
    await enregistrerDecision({ port: w.port, action: 'F', cle: cleDe(w), now: a(20), actif: true });
    await executerCycle(deps(w, a(30), { compoMod: (c) => { c.ev.fiches_approuvees[NOUVELLE.id] = { hash: '0000000000000000' }; }, ficheHashServi: '0000000000000000' }));
    const perime = /^(obsolete|bloque)/.test(w.props[0].resolution ?? '');
    await executerCycle(deps(w, a(60)));
    const rep = w.props.filter((p) => /#reprise:/.test(p.event_key));
    verifie('R4. reprise après publication partielle : X déjà publié n’est pas reproposé, Facebook l’est', okX && perime && rep.length === 1 && !(rep[0].canaux_proposes ?? []).includes('x') && (rep[0].canaux_proposes ?? []).includes('facebook'), JSON.stringify([okX, perime, w.props.map((p) => [p.event_key, p.resolution, p.canaux_proposes])]));
  }
  // texte changé (dossier modifié, même hash annoncé) : l'empreinte du texte diffère
  g = await aveGo('XF', {});
  await executerCycle(deps(g.w, t, { compoMod: (c) => {
    const d = dossierFiche(NOUVELLE.id);
    c.dossierFiche = (id) => { const x = dossierFiche(id); if (id === NOUVELLE.id && x) { const y = JSON.parse(JSON.stringify(x)); y.d.etat_actuel[0] = `${y.d.etat_actuel[0]} `; return y; } return x; };
    // L'empreinte approuvée de la fiche doit rester celle du dossier modifié pour isoler le test sur le TEXTE : on la recalcule.
  } }));
  verifie('dossier modifié depuis la proposition (version approuvée ≠ version courante) → zéro post', g.w.ecritures() === 0 && g.w.props[0].resolution && g.w.props[0].resolution !== 'publie', g.w.props[0].resolution);
  // page plus servie
  g = await aveGo('XF');
  await executerCycle(deps(g.w, t, { ficheHashServi: null }));
  verifie('fiche servie ≠ version approuvée au moment de l’envoi → zéro post', g.w.ecritures() === 0 && /servie/.test(g.w.props[0].resolution || ''), g.w.props[0].resolution);
  // GO tardif : source > 7 jours
  g = await aveGo('XF');
  await executerCycle(deps(g.w, new Date(g.now.getTime() + 9 * 24 * H)));
  verifie('GO donné tard (source devenue trop ancienne) → recontrôle bloque, zéro post', g.w.ecritures() === 0 && /bloque|obsolete/.test(g.w.props[0].resolution || '') );
  // retrait avant envoi : posts annulés
  g = await aveGo('XF');
  await executerCycle(deps(g.w, t));
  verifie('préparation : 2 posts programmés', g.w.posts.length === 2);
  g.w.ps[NOUVELLE.id] = 'retirée';
  await executerCycle(deps(g.w, new Date(t.getTime() + 5 * 6e4)));
  verifie('fiche retirée avant l’envoi → les 2 posts sont annulés chez Buffer, journal « annule »', g.w.posts.length === 0 && g.w.ledger.every((l) => l.etat === 'annule'), JSON.stringify(g.w.ledger.map((l) => l.etat)));
  verifie('alerte d’annulation envoyée', g.w.telegram.filter((m) => m.alerte && /annulée avant envoi/.test(m.alerte)).length === 2);
  // retrait APRÈS envoi : jamais « supprimé » sans preuve
  g = await aveGo('XF');
  await executerCycle(deps(g.w, t));
  for (const p of g.w.posts) { p.status = 'sent'; p.externalLink = `https://reseau.test/${p.id}`; }
  g.w.ps[NOUVELLE.id] = 'retirée';
  await executerCycle(deps(g.w, new Date(t.getTime() + 20 * 6e4)));
  verifie('retrait APRÈS publication : aucune suppression simulée, « retire_apres_envoi », alerte URGENT avec les liens', g.w.ledger.every((l) => l.etat === 'retire_apres_envoi') && g.w.appelsBuffer.every((a) => a.op !== 'supprimerPost') && g.w.telegram.some((m) => m.alerte && /URGENT/.test(m.alerte) && /reseau\.test/.test(m.alerte)));
  // confirmation avec permalien
  g = await aveGo('XF');
  await executerCycle(deps(g.w, t));
  for (const p of g.w.posts) { p.status = 'sent'; p.externalLink = `https://reseau.test/${p.id}`; }
  await executerCycle(deps(g.w, new Date(t.getTime() + 20 * 6e4)));
  await executerCycle(deps(g.w, new Date(t.getTime() + 21 * 6e4)));
  const conf = g.w.telegram.filter((m) => m.alerte && /<b>Publié<\/b>/.test(m.alerte));
  verifie('publication confirmée sur Telegram UNE fois, avec les permaliens', conf.length === 1 && /reseau\.test\/bp1/.test(conf[0].alerte) && /reseau\.test\/bp2/.test(conf[0].alerte));
  // timeout Buffer : réponse perdue APRÈS création → réconciliation, pas de doublon
  g = await aveGo('XF');
  g.w.pannes.creerApresCreation = 2;
  await executerCycle(deps(g.w, t));
  verifie('timeout Buffer (post créé mais réponse perdue) : UNE création par canal, le passage relit l’état distant au lieu de recréer', g.w.creations() === 2 && g.w.posts.length === 2 && g.w.ledger.every((l) => ['reserve', 'programme'].includes(l.etat)), JSON.stringify(g.w.ledger.map((l) => l.etat)));
  await executerCycle(deps(g.w, new Date(t.getTime() + 2 * 6e4)));
  await executerCycle(deps(g.w, new Date(t.getTime() + 40 * 6e4)));
  verifie('réconciliation AVANT tout réessai : les posts existants sont retrouvés, createPost n’est pas répété', g.w.creations() === 2 && g.w.posts.length === 2 && g.w.ledger.every((l) => l.etat === 'programme'), `${g.w.creations()} créations ; ${JSON.stringify(g.w.ledger.map((l) => l.etat))}`);
  // timeout AVANT création : un seul nouvel essai, après délai de grâce
  g = await aveGo('X');
  g.w.pannes.creerAvantCreation = 1;
  await executerCycle(deps(g.w, t));
  await executerCycle(deps(g.w, new Date(t.getTime() + 2 * 6e4)));
  verifie('délai de grâce non écoulé : aucun second createPost', g.w.creations() === 1);
  await executerCycle(deps(g.w, new Date(t.getTime() + 40 * 6e4)));
  verifie('rien retrouvé après le délai de grâce : UNE nouvelle création, un seul post', g.w.creations() === 2 && g.w.posts.length === 1);
}

// =====================================================================
console.log('\nG. Visuel commun X · Facebook · Instagram, texte X court, meilleure tentative, GO couvrant le texte ET le visuel');
// =====================================================================
{
  const now = NOUVELLE.now, t0 = T0_DEFAUT(now);
  const FB_FIGE = lire('scripts/qa/fixtures/facebook-textes-figes.json');
  const apres = (m) => new Date(now.getTime() + m * 6e4);
  const sansHtml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const go = (w, action, i = 0, m = 10) => enregistrerDecision({ port: w.port, action, cle: cleDe(w, i), now: apres(m), actif: true });

  // --- E1-E8 : cas nominal (nouvelle affaire documentée, Montpellier)
  const w = monde({ t0, candidats: [candNouvelle(t0)] });
  await executerCycle(deps(w, now));
  const p = w.props[0], im = p.identite?.image, msg = propositions(w)[0];
  verifie('G1. la proposition porte UN visuel hébergé et relu : HTTPS, 1080×1350, < 5 Mo, empreinte du contenu, spécification et gabarit (couverts par le GO)', !!im && /^https:\/\//.test(im.url) && im.largeur === LARGEUR && im.hauteur === HAUTEUR && /^[0-9a-f]{64}$/.test(im.sha256) && im.octets < 5 * 1024 * 1024 && !!im.spec_hash && !!im.gabarit, JSON.stringify(im));
  verifie('G1b. l’empreinte de CHAQUE canal couvre le visuel (autre visuel ⇒ autre empreinte)', p.identite.canaux.x.empreinte !== p.identite.canaux.facebook.empreinte && w.props.length === 1 && !!p.empreinte_x && !!p.empreinte_facebook);
  const imX = p.identite?.image_x;
  verifie('G1c. X porte SA composition paysage (1600×900, même gabarit sny-v2, autre spécification) — jamais un recadrage du portrait', !!imX && imX.largeur === 1600 && imX.hauteur === 900 && imX.gabarit === im.gabarit && imX.spec_hash !== im.spec_hash && /^[0-9a-f]{64}$/.test(imX.sha256), JSON.stringify(imX));
  verifie('G2. aperçu Telegram : les visuels EXACTS partent d’abord (portrait puis X), puis le message — compteur X, textes intégraux, adresses des visuels, texte alternatif', w.photos.length === 2 && w.photos[0].url === im.url && w.photos[1].url === imX?.url && /\/280 car\./.test(msg.texte) && msg.texte.includes(im.url) && /paysage X 1600×900/.test(msg.texte) && /Texte alternatif joint/.test(msg.texte) && sansHtml(msg.texte).includes(p.texte_x) && sansHtml(msg.texte).includes(p.texte_facebook), msg.texte.slice(0, 200));
  verifie('G3. le texte Facebook proposé est STRICTEMENT celui d’avant l’évolution (fixture figée, composée par main avant le visuel partagé)', p.texte_facebook === FB_FIGE['FR-2026-0146 nouvelle'].texte);
  verifie('G4. texte X : « lieu : fait (selon média). réserve », l’adresse de l’article (pied compact : la ligne « Source : » ne tient pas), puis « A suivre sur SNY : fiche » — une ligne chacun ; ≤ 280 (comptage pondéré)', /^Montpellier · .+ \(selon Actu\.fr\)\. .*ne vaut pas culpabilité\.\nhttps:\/\/actu\.fr\/\S+\nA suivre sur SNY : https:\/\/sousnosyeux\.org\/affaires\/fr-2026-0146\/\S*$/s.test(p.texte_x) && !/\n\n/.test(p.texte_x) && poidsX(p.texte_x) <= 280, p.texte_x);
  await go(w, 'XF');
  await executerCycle(deps(w, apres(15)));
  const pX = w.appelsBuffer.find((a) => a.op === 'creerPost' && a.canal === 'x'), pF = w.appelsBuffer.find((a) => a.op === 'creerPost' && a.canal === 'facebook');
  verifie('G5. chaque post part avec LE visuel validé de son réseau (Facebook : portrait ; X : paysage), avec le texte alternatif dérivé du contenu validé ; deux rendus, deux fichiers', pX?.imageUrl === imX?.url && pF?.imageUrl === im.url && !!im.alt && pX.altText === im.alt && pF.altText === im.alt && w.rendus === 2 && w.medias.size === 2, JSON.stringify({ x: pX?.imageUrl, f: pF?.imageUrl, rendus: w.rendus }));
  verifie('G6. texte Facebook posté = fixture figée ; texte X posté = celui de la proposition', pF.texte === FB_FIGE['FR-2026-0146 nouvelle'].texte && pX.texte === p.texte_x);

  // --- E7 : GO distincts par réseau, chacun avec le visuel
  const w7 = monde({ t0, candidats: [candNouvelle(t0)] });
  await executerCycle(deps(w7, now)); await go(w7, 'F'); await executerCycle(deps(w7, apres(15)));
  verifie('G7. GO Facebook seul → UN post Facebook AVEC le visuel, aucun post X', w7.creations() === 1 && w7.appelsBuffer.find((a) => a.op === 'creerPost').canal === 'facebook' && w7.appelsBuffer.find((a) => a.op === 'creerPost').imageUrl === w7.props[0].identite.image.url);

  // --- E8 : adaptateur réel, charge utile réelle (jamais d'appel réseau) : image native, alt, pas d'aperçu de lien en concurrence
  const envoyes = [];
  const bufReel = clientBuffer({ cle: 'k', organisationId: 'o', fetchImpl: async (u, o) => { envoyes.push(JSON.parse(o.body).variables?.input); return { ok: true, status: 200, json: async () => ({ data: { createPost: { __typename: 'PostActionSuccess', post: { id: 'p', status: 'scheduled', dueAt: 'd', channelId: 'c', text: 't' } } } }) }; } });
  await bufReel.creerPost({ channelId: 'cx', canal: 'x', texte: 't', dueAt: 'd', imageUrl: im.url, altText: im.alt });
  await bufReel.creerPost({ channelId: 'cf', canal: 'facebook', texte: 't', dueAt: 'd', imageUrl: im.url, altText: im.alt, avecLienFacebook: 'https://sousnosyeux.org/affaires/x/' });
  await bufReel.creerPost({ channelId: 'cf', canal: 'facebook', texte: 't', dueAt: 'd', avecLienFacebook: 'https://sousnosyeux.org/affaires/x/' });
  verifie('G8. adaptateur Buffer : X = assets[].image {url, metadata.altText}, sans metadata réseau ; Facebook avec image = image native et PAS de linkAttachment ; Facebook sans image = lien joint comme avant',
    JSON.stringify(envoyes[0].assets) === JSON.stringify([{ image: { url: im.url, metadata: { altText: im.alt } } }]) && envoyes[0].metadata === undefined
    && JSON.stringify(envoyes[1].assets) === JSON.stringify(envoyes[0].assets) && JSON.stringify(envoyes[1].metadata) === JSON.stringify({ facebook: { type: 'post' } })
    && envoyes[2].assets.length === 0 && envoyes[2].metadata.facebook.linkAttachment.url === 'https://sousnosyeux.org/affaires/x/', JSON.stringify(envoyes));

  // --- E9 : évolution (la nouveauté est datée, l'ancien événement n'est pas présenté comme récent)
  const t0E = T0_DEFAUT(EVOLUTION.now);
  const wE = monde({ t0: t0E, candidats: [candEvolution(t0E)] });
  await executerCycle(deps(wE, EVOLUTION.now));
  const pE = wE.props[0];
  verifie('G9. évolution : X dit QUOI et QUAND (« mise en examen le 22 mai 2026 pour … »), réserve, « Source : média », adresse, « A suivre sur SNY » ; Facebook = fixture figée', /^Paris 7e · .+ : mise en examen le 22 mai 2026 pour .+ \(selon franceinfo\)\. La mise en examen ne vaut pas culpabilité\.\n(Source : franceinfo\n)?https:\/\/www\.franceinfo\.fr\/\S+\nA suivre sur SNY : https:\/\/sousnosyeux\.org\/\S+$/s.test(pE.texte_x) && pE.texte_facebook === FB_FIGE['FR-2026-0005 évolution'].texte, pE.texte_x);

  // --- E10 : X trop long ⇒ MEILLEURE TENTATIVE montrée, X non envoyable ; Facebook et son visuel ne sont pas bloqués
  const long = (c) => { c.cases = new Map(c.cases); c.cases.set(NOUVELLE.id, { ...c.cases.get(NOUVELLE.id), etablissement: `école maternelle ${'Johann-Wolfgang-Von-Goethe-'.repeat(6)}Goethe` }); };
  const wL = monde({ t0, candidats: [candNouvelle(t0)] });
  await executerCycle(deps(wL, now, { compoMod: long }));
  const pL = wL.props[0], mL = propositions(wL)[0];
  const tentative = /meilleure tentative, NON ENVOYABLE<\/b> \((\d+)\/280 car\., dépasse de (\d+)/.exec(mL?.texte ?? '');
  verifie('G10. X trop long : la tentative est MONTRÉE avec son compte et son dépassement, X n’est pas proposé (aucun bouton X), Facebook reste proposé avec le visuel', !!pL && pL.canaux_proposes.join() === 'facebook' && pL.texte_x === null && !!tentative && Number(tentative[1]) > 280 && Number(tentative[2]) === Number(tentative[1]) - 280
    && mL.markup.inline_keyboard.flat().every((b) => !/:(X|XF):/.test(b.callback_data)) && /X BLOQUÉ/.test(mL.texte) && !!pL.identite.image, mL?.texte?.slice(0, 300));
  await go(wL, 'F'); await executerCycle(deps(wL, apres(15), { compoMod: long }));
  verifie('G10b. un problème propre à X ne bloque pas Facebook : post Facebook créé avec le visuel, aucun post X', wL.creations() === 1 && wL.appelsBuffer.find((a) => a.op === 'creerPost').canal === 'facebook' && !!wL.appelsBuffer.find((a) => a.op === 'creerPost').imageUrl);

  // --- E11 : visuel indisponible ⇒ aucun canal ne part sans image (jamais d'envoi sans image), aucune proposition à moitié
  for (const [nom, panne] of [['rendu impossible', { rendu: true }], ['hébergement refusé', { hebergement: true }]]) {
    const wp = monde({ t0, candidats: [candNouvelle(t0)] }); Object.assign(wp.pannes, panne);
    const lignes = []; await executerCycle({ ...deps(wp, now), log: (m) => lignes.push(m) });
    verifie(`G11. ${nom} → aucune proposition, aucun message, aucune photo, aucun appel Buffer ; le journal public dit pourquoi (sans texte ni adresse)`, wp.props.length === 0 && propositions(wp).length === 0 && wp.photos.length === 0 && wp.ecritures() === 0 && /visuel indisponible/.test(lignes.join('\n')) && !/https?:\/\//.test(lignes.join('\n')), lignes.join(' / '));
  }
  const wph = monde({ t0, candidats: [candNouvelle(t0)] }); wph.pannes.photo = true;
  await executerCycle(deps(wph, now));
  verifie('G11b. photo Telegram refusée → proposition conservée, message NON envoyé (il part, une seule fois, au passage suivant)', wph.props.length === 1 && wph.props[0].telegram_message_id == null && propositions(wph).length === 0);
  wph.pannes.photo = false; await executerCycle(deps(wph, apres(1))); await executerCycle(deps(wph, apres(2)));
  verifie('G11c. passage suivant : UN message, UNE série de visuels (portrait + X), aucun doublon', propositions(wph).length === 1 && wph.photos.length === 2);

  // --- E12 : GO périmé ⇒ rien n'est envoyé, l'échec est remonté, la proposition est CONSERVÉE (résolue, jamais effacée)
  const perime = async (nom, alterer, motif) => {
    const wg = monde({ t0, candidats: [candNouvelle(t0)] });
    await executerCycle(deps(wg, now)); await enregistrerDecision({ port: wg.port, action: 'XF', cle: cleDe(wg), now: apres(10), actif: true });
    alterer(wg);
    await executerCycle(deps(wg, apres(15)));
    verifie(`G12. ${nom} → aucun envoi (ni X ni Facebook), alerte, proposition conservée avec son motif`, wg.ecritures() === 0 && wg.props.length === 1 && motif.test(wg.props[0].resolution ?? '') && wg.telegram.some((m) => m.alerte && /GO social non exécuté/.test(m.alerte)), `${wg.props[0]?.resolution} | ${wg.ecritures()}`);
  };
  await perime('ancien GO sans visuel validé (proposition antérieure au visuel partagé)', (wg) => { delete wg.props[0].identite.image; }, /^obsolete: proposition antérieure au visuel partagé/);
  await perime('visuel altéré à son adresse publique (octets différents)', (wg) => { const u = wg.props[0].identite.image.url; wg.medias.get(u).png = faussePng('autre'); }, /^bloque: le visuel validé n’est plus servi à l’identique/);
  await perime('visuel injoignable (HTTP 404)', (wg) => { wg.medias.delete(wg.props[0].identite.image.url); }, /^bloque: le visuel validé n’est plus servi à l’identique \(média injoignable/);
  await perime('visuel remplacé par une autre version éditoriale (spécification différente)', (wg) => { wg.props[0].identite.image.spec_hash = 'ffffffffffffffff'; }, /^obsolete: le visuel validé a changé/);
  await perime('visuel de remplacement (même texte, autre adresse) : l’empreinte du GO ne vaut plus', (wg) => { const im2 = wg.props[0].identite.image; const u2 = im2.url.replace(/[0-9a-f]{16}\.png$/, '0000000000000000.png'); wg.medias.set(u2, wg.medias.get(im2.url)); im2.url = u2; }, /^(obsolete|bloque): /);

  // --- E13 : même visuel pour les trois réseaux (aucun second rendu : Instagram réutilise le fichier validé) — preuve détaillée dans test-relais-instagram.mjs (2b)
  // --- E14 : comptage X pondéré (celui de Buffer / X), poids maximal de l'image
  verifie('G14. poidsX : URL = 23, nom de domaine nu = 23, emoji = 2, « … » = 2, lettres accentuées et « — ’ » = 1', poidsX('a https://exemple.org/très-long-chemin-qui-ne-compte-que-23') === 25 && poidsX('Actu.fr') === 23 && poidsX('😀') === 2 && poidsX('…') === 2 && poidsX('éàç—’«»·') === 8 && poidsX('Fin de phrase. Suite') === 20);
  const gros = Buffer.concat([faussePng('gros'), Buffer.alloc(5 * 1024 * 1024)]);
  let lourd = null; try { await controlerImageDistante({ url: 'https://x.test/a.png', attendu: null, imageDeps: { lire: async () => ({ status: 200, contentType: 'image/png', png: gros }) } }); } catch (e) { lourd = e.message; }
  verifie('G14b. une image de plus de 5 Mo (plafond de X via Buffer) est refusée', /trop lourd/.test(lourd ?? ''), String(lourd));
  const ig0 = composerInstagram({ ...candNouvelle(t0), event_key: 'new_case|FR-2026-0146' }, deps(w, now).compo);
  const alt = texteAlternatif(ig0.spec);
  verifie('G15. texte alternatif : dérivé de la spécification validée (lieu, libellé, faits, réserve, sources), ≤ 1000 caractères, sans appel de modèle ; trop long ⇒ aucun plutôt que coupé', !!alt && [...alt].length <= 1000 && ig0.spec.reserves.every((r) => alt.includes(r)) && ig0.spec.sources.every((s) => alt.includes(s)) && ig0.spec.faits.every((f) => alt.includes(f)) && texteAlternatif({ ...ig0.spec, faits: ['x'.repeat(1200)] }) === null, alt);
}

// =====================================================================
console.log('\nH. Pare-feu éditorial (1 changement judiciaire + 1 prise de parole par affaire, canal et jour) et reproposition ciblée');
// =====================================================================
{
  const now = new Date('2026-11-19T10:00:00Z');
  const ligne = (cle, canal, etat = 'programme', cree = now) => ({ event_key: cle, canal, etat, created_at: cree });
  const PAROLE = 'case_update|FR-2026-0133|parole-156fffa5-7', PAROLE2 = 'case_update|FR-2026-0133|parole-156fffa5-5', NOUVELLE_K = 'new_case|FR-2026-0133', EVO = 'case_update|FR-2026-0133|mise-en-examen';
  const pf = (cle, canal, diffusions, n = now) => controlerPareFeu({ event_key: cle, canal, diffusions, now: n });
  verifie('H1. thèmes : « parole-… » = prise de parole ; nouvelle affaire, évolution de statut, étape de procédure = changement judiciaire (suffixes de proposition ignorés)', themeDe(PAROLE) === 'parole' && themeDe(`${PAROLE}#visuel:ab12cd34`) === 'parole' && themeDe(NOUVELLE_K) === 'judiciaire' && themeDe(EVO) === 'judiciaire' && themeDe('case_update|FR-2026-0133|etape-156fffa5-0') === 'judiciaire');
  verifie('H2. une 2e prise de parole le même jour, sur le même canal, est refusée ; 2 paroles = 2 posts ⇒ jamais', pf(PAROLE2, 'facebook', [ligne(PAROLE, 'facebook')]).length === 1 && /pare-feu/.test(pf(PAROLE2, 'facebook', [ligne(PAROLE, 'facebook')])[0]));
  verifie('H3. un post judiciaire ET un post de parole le même jour : permis (2 thèmes, 2 posts maximum)', pf(PAROLE, 'facebook', [ligne(EVO, 'facebook')]).length === 0 && pf(EVO, 'facebook', [ligne(PAROLE, 'facebook')]).length === 0);
  verifie('H4. 2 changements judiciaires le même jour (nouvelle affaire puis évolution) : le second est refusé', pf(EVO, 'x', [ligne(NOUVELLE_K, 'x')]).length === 1);
  verifie('H5. le compte est PAR CANAL : un post sur Facebook ne ferme pas X', pf(PAROLE2, 'x', [ligne(PAROLE, 'facebook')]).length === 0);
  verifie('H6. une ligne annulée ou en échec n’est pas un post : elle ne compte pas', pf(PAROLE2, 'facebook', [ligne(PAROLE, 'facebook', 'annule'), ligne(PAROLE, 'facebook', 'echec')]).length === 0);
  verifie('H7. la veille (jour de Paris) ne compte pas ; 23 h 30 UTC est déjà le lendemain à Paris', pf(PAROLE2, 'facebook', [ligne(PAROLE, 'facebook', 'programme', new Date('2026-11-18T10:00:00Z'))]).length === 0
    && pf(PAROLE2, 'facebook', [ligne(PAROLE, 'facebook', 'programme', new Date('2026-11-19T22:30:00Z'))], new Date('2026-11-19T23:30:00Z')).length === 0 && pf(PAROLE2, 'facebook', [ligne(PAROLE, 'facebook', 'programme', new Date('2026-11-19T22:30:00Z'))], new Date('2026-11-19T22:45:00Z')).length === 1);
  verifie('H8. les lignes du MÊME événement (reprise, complément, remplaçante) ne comptent jamais contre lui-même', pf(PAROLE, 'facebook', [ligne(`${PAROLE}#facebook:ab12cd34`, 'facebook'), ligne(PAROLE, 'facebook')]).length === 0);

  // --- intégration (affaire FR-2026-0146, Montpellier) : un post judiciaire du jour est déjà dans le journal
  const t0P = T0_DEFAUT(NOUVELLE.now), jour = (m) => new Date(NOUVELLE.now.getTime() + m * 6e4);
  const postDuJour = (w, canal, cle = 'case_update|FR-2026-0146|mise-en-examen', etat = 'programme') => w.ledger.push({ event_key: cle, canal, case_id: NOUVELLE.id, type_event: 'case_update', etat, texte: 't', created_at: NOUVELLE.now });
  const wA = monde({ t0: t0P, candidats: [candNouvelle(t0P)] }); postDuJour(wA, 'x'); postDuJour(wA, 'facebook');
  const lignes = []; await executerCycle({ ...deps(wA, jour(5)), log: (m) => lignes.push(m) });
  verifie('H9. changement judiciaire déjà posté aujourd’hui sur X et Facebook : AUCUNE proposition pour un 2e (silence « pare-feu » journalisé, sans texte ni adresse), aucun rendu, aucun message', wA.props.length === 0 && propositions(wA).length === 0 && wA.rendus === 0 && /SILENCE[^\n]*pare-feu/.test(lignes.join('\n')) && !/https?:\/\//.test(lignes.join('\n')), lignes.join(' / '));
  const wB = monde({ t0: t0P, candidats: [candNouvelle(t0P)] }); postDuJour(wB, 'x');
  await executerCycle(deps(wB, jour(5)));
  verifie('H10. le compte est par canal : X déjà servi aujourd’hui ⇒ seule Facebook est proposée (X reste visible comme refusé par le pare-feu, aucun bouton X)', wB.props.length === 1 && wB.props[0].canaux_proposes.join() === 'facebook' && /X BLOQUÉ[^\n]*pare-feu/.test(propositions(wB)[0].texte) && !propositions(wB)[0].markup.inline_keyboard.flat().some((b) => /:(X|XF):/.test(b.callback_data)));
  const wC = monde({ t0: t0P, candidats: [candNouvelle(t0P)] }); postDuJour(wC, 'x'); postDuJour(wC, 'facebook');
  await executerCycle(deps(wC, jour(26 * 60)));
  verifie('H11. le lendemain (jour de Paris suivant) : l’événement est proposé', wC.props.length === 1 && wC.props[0].canaux_proposes.join() === 'x,facebook');
  // GO donné AVANT que le pare-feu ne s'applique, un autre post du même thème part ensuite : le GO est refusé à l'exécution
  const wD = monde({ t0: t0P, candidats: [candNouvelle(t0P)] });
  await executerCycle(deps(wD, jour(1)));
  await enregistrerDecision({ port: wD.port, action: 'XF', cle: cleDe(wD), now: jour(5), actif: true });
  postDuJour(wD, 'x'); postDuJour(wD, 'facebook');
  await executerCycle(deps(wD, jour(20)));
  verifie('H12. GO donné, puis un autre post judiciaire du jour part avant lui : le GO est REFUSÉ à l’exécution (aucun post), alerte, proposition conservée avec son motif', wD.creations() === 0 && /^bloque: pare-feu/.test(wD.props[0].resolution ?? '') && wD.telegram.some((m) => m.alerte && /GO social non exécuté/.test(m.alerte) && /pare-feu/.test(m.alerte)), String(wD.props[0].resolution));
  const wE = monde({ t0: t0P, candidats: [candNouvelle(t0P)] }); postDuJour(wE, 'x', 'case_update|FR-2026-0146|mise-en-examen', 'annule'); postDuJour(wE, 'facebook', 'case_update|FR-2026-0146|mise-en-examen', 'echec');
  await executerCycle(deps(wE, jour(5)));
  verifie('H13. des lignes annulées ou en échec ne sont pas des posts : l’événement est proposé normalement', wE.props.length === 1 && wE.props[0].canaux_proposes.join() === 'x,facebook');

  // --- reproposition ciblée d'une proposition ANTÉRIEURE au visuel (jamais décidée) : remplacée, sans décision, seulement si l'événement est NOMMÉ
  const nowR = NOUVELLE.now, t0R = T0_DEFAUT(nowR), apresR = (m) => new Date(nowR.getTime() + m * 6e4);
  const cle = `new_case|${NOUVELLE.id}`;
  const anterieure = async () => { const w = monde({ t0: t0R, candidats: [candNouvelle(t0R)] }); await executerCycle(deps(w, nowR)); delete w.props[0].identite.image; delete w.props[0].identite.commun; w.photos.length = 0; w.telegram.length = 0; w.rendus = 0; return w; };
  let wR = await anterieure();
  await executerCycle(deps(wR, apresR(1)));
  verifie('H14. sans nomination, la proposition antérieure reste telle quelle (aucune nouvelle proposition, aucun message)', wR.props.length === 1 && wR.props[0].resolution === null && propositions(wR).length === 0);
  wR = await anterieure();
  await executerCycle({ ...deps(wR, apresR(1)), reproposer: new Set([cle]) });
  const [vieille, neuve] = wR.props;
  verifie('H15. événement nommé : la proposition antérieure est REFERMÉE sans décision (« remplacee ») et une proposition commune AVEC visuel la remplace', wR.props.length === 2 && vieille.decision === null && /^remplacee:/.test(vieille.resolution ?? '') && neuve.event_key === `${cle}#commun:${vieille.proposal_id.slice(0, 8)}` && !!neuve.identite.image && neuve.canaux_proposes.join() === 'x,facebook', JSON.stringify(wR.props.map((p) => [p.event_key, p.resolution])));
  verifie('H16. la remplaçante est envoyée avec les visuels exacts (portrait + X, puis message) ; textes X et Facebook = ceux de la proposition normale', wR.photos.length === 2 && propositions(wR).length === 1 && neuve.texte_facebook === lire('scripts/qa/fixtures/facebook-textes-figes.json')['FR-2026-0146 nouvelle'].texte && propositions(wR)[0].texte.includes(`Remplace la proposition ${vieille.proposal_id.slice(0, 8)}`));
  const reproposable = JSON.parse(readFileSync(join(racine, 'data/relais-reproposer.json'), 'utf8'));
  verifie('H16b. data/relais-reproposer.json : liste explicite de clés d’événement valides (aucun joker)', Array.isArray(reproposable.evenements) && reproposable.evenements.every((k) => /^(new_case\|FR-\d{4}-\d{4}|case_update\|FR-\d{4}-\d{4}\|[a-z0-9-]+)$/.test(k)), JSON.stringify(reproposable));
  await executerCycle({ ...deps(wR, apresR(2)), reproposer: new Set([cle]) }); await executerCycle({ ...deps(wR, apresR(3)), reproposer: new Set([cle]) });
  verifie('H17. passages répétés : ni doublon, ni second message', wR.props.length === 2 && propositions(wR).length === 1 && wR.photos.length === 2);
  const clicVieux = await enregistrerDecision({ port: wR.port, action: 'XF', cle: vieille.proposal_id.slice(0, 8), now: apresR(5), actif: true });
  verifie('H18. un clic sur l’ancienne proposition refermée n’enregistre AUCUNE décision', clicVieux.issue === 'expiree' && vieille.decision === null);
  await enregistrerDecision({ port: wR.port, action: 'XF', cle: neuve.proposal_id.slice(0, 8), now: apresR(10), actif: true });
  await executerCycle({ ...deps(wR, apresR(30)), reproposer: new Set([cle]) });
  verifie('H19. GO sur la remplaçante : X et Facebook partent AVEC le visuel ; le journal porte la clé de la remplaçante', wR.creations() === 2 && wR.appelsBuffer.filter((a) => a.op === 'creerPost').every((a) => a.imageUrl === (a.canal === 'x' ? neuve.identite.image_x.url : neuve.identite.image.url)) && wR.ledger.every((l) => l.event_key === neuve.event_key), JSON.stringify(wR.ledger.map((l) => l.event_key)));
  // remplaçante dont le message n'est pas parti (photo Telegram refusée) : renvoyée au passage suivant, une seule fois
  const wP = await anterieure(); wP.pannes.photo = true;
  await executerCycle({ ...deps(wP, apresR(1)), reproposer: new Set([cle]) });
  const sansMessage = wP.props.length === 2 && wP.props[1].telegram_message_id == null && propositions(wP).length === 0;
  wP.pannes.photo = false; await executerCycle({ ...deps(wP, apresR(2)), reproposer: new Set([cle]) }); await executerCycle({ ...deps(wP, apresR(3)), reproposer: new Set([cle]) });
  verifie('H20. remplaçante créée mais non envoyée (photo refusée) : renvoyée au passage suivant, une seule fois', sansMessage && propositions(wP).length === 1 && wP.photos.length === 2);
  // 15/12/2026 (FR-2026-0154, c3a989dd) : une proposition d'ORIGINE déjà « commune » (visuel, drapeau commun — cas de toutes les propositions récentes), ouverte et jamais décidée,
  // est elle aussi REMPLACÉE quand l'événement est nommé ; non nommé, rien ne change ; la remplaçante n'est jamais remplacée à son tour.
  const recente = async () => { const w = monde({ t0: t0R, candidats: [candNouvelle(t0R)] }); await executerCycle(deps(w, nowR)); w.photos.length = 0; w.telegram.length = 0; w.rendus = 0; return w; };
  const wO = await recente();
  await executerCycle(deps(wO, apresR(1)));
  verifie('H20b. proposition commune récente, événement NON nommé : inchangée, aucun message', wO.props.length === 1 && wO.props[0].resolution === null && propositions(wO).length === 0);
  const wN = await recente();
  const origine = wN.props[0];
  await executerCycle({ ...deps(wN, apresR(1)), reproposer: new Set([cle]) });
  verifie('H20c. proposition commune récente, ouverte, jamais décidée, événement NOMMÉ : refermée « remplacee » sans décision, UNE remplaçante (#commun:) envoyée avec le visuel',
    wN.props.length === 2 && origine.decision === null && /^remplacee:/.test(origine.resolution ?? '') && wN.props[1].event_key === `${cle}#commun:${origine.proposal_id.slice(0, 8)}` && propositions(wN).length === 1 && wN.photos.length === 2,
    JSON.stringify(wN.props.map((p) => [p.event_key, p.resolution])));
  await executerCycle({ ...deps(wN, apresR(2)), reproposer: new Set([cle]) });
  verifie('H20d. passage suivant : la remplaçante n’est pas remplacée à son tour (aucune boucle, aucun second message)', wN.props.length === 2 && propositions(wN).length === 1);
  const wDec = await recente();
  await enregistrerDecision({ port: wDec.port, action: 'XF', cle: wDec.props[0].proposal_id.slice(0, 8), now: apresR(1), actif: true });
  await executerCycle({ ...deps(wDec, apresR(2)), reproposer: new Set([cle]) });
  verifie('H20e. proposition d’origine DÉCIDÉE (GO) puis événement nommé : rien n’est reproposé', wDec.props.filter((p) => /#commun:/.test(p.event_key)).length === 0);

  // --- RELANCE APRÈS ÉCHEC BUFFER (04/12, Saint-Aubin : X publié, Facebook en échec — canal Meta déconnecté) : décision de l'éditeur, data/relais-relancer.json
  const wL = monde({ t0: t0R, candidats: [candNouvelle(t0R)] });
  await executerCycle(deps(wL, nowR));
  await enregistrerDecision({ port: wL.port, action: 'XF', cle: cleDe(wL), now: apresR(5), actif: true });
  await executerCycle(deps(wL, apresR(30)));
  const fbL = wL.ledger.find((l) => l.canal === 'facebook'); fbL.etat = 'echec'; fbL.erreur = 'It looks like Buffer has lost authorization';
  const relancer = new Map([[cle, { canaux: ['facebook', 'instagram'] }]]);
  await executerCycle(deps(wL, apresR(60)));
  verifie('H21. sans relance nommée, un échec ne repropose rien (le GO donné vaut décision)', wL.props.length === 1);
  const creationsAvant = wL.creations();
  await executerCycle({ ...deps(wL, apresR(61)), relancer });
  const relanceL = wL.props.find((p) => p.event_key === `${cle}#relance:1`);
  verifie('H22. relance nommée : l’échec est ARCHIVÉ (historique conservé) et UNE nouvelle proposition est faite sur Facebook seul — X, déjà publié, n’est jamais repris', !!relanceL && relanceL.canaux_proposes.join() === 'facebook' && wL.ledger.some((l) => l.event_key.startsWith(`${cle}#echec:`) && l.canal === 'facebook') && wL.ledger.some((l) => l.event_key === cle && l.canal === 'x') && wL.creations() === creationsAvant, JSON.stringify(wL.props.map((p) => [p.event_key, p.canaux_proposes])));
  await executerCycle({ ...deps(wL, apresR(62)), relancer });
  verifie('H23. passages répétés : une seule relance, aucun doublon', wL.props.filter((p) => p.event_key.startsWith(`${cle}#relance`)).length === 1);
  await executerCycle({ ...deps(wL, apresR(70)), relancer });
  verifie('H24. sans nouveau GO, rien ne part', wL.creations() === creationsAvant);
  await enregistrerDecision({ port: wL.port, action: 'F', cle: relanceL?.proposal_id.slice(0, 8), now: apresR(75), actif: true });
  await executerCycle({ ...deps(wL, apresR(90)), relancer });
  const crees = wL.appelsBuffer.filter((a) => a.op === 'creerPost').slice(creationsAvant);
  verifie('H25. nouveau GO Facebook : Facebook part UNE fois, journal sous la clé de la relance ; X intact', crees.length === 1 && crees[0].canal === 'facebook' && wL.ledger.some((l) => l.event_key === `${cle}#relance:1` && l.canal === 'facebook'), JSON.stringify(crees.map((a) => a.canal)));
  const relancable = JSON.parse(readFileSync(join(racine, 'data/relais-relancer.json'), 'utf8'));
  verifie('H26. data/relais-relancer.json : clés d’événement explicites, canaux Facebook / Instagram seulement (jamais X)', Array.isArray(relancable.relances) && relancable.relances.every((r) => /^(new_case\|FR-\d{4}-\d{4}|case_update\|FR-\d{4}-\d{4}\|[a-z0-9-]+)$/.test(r.event_key) && r.canaux.length && r.canaux.every((k) => ['facebook', 'instagram'].includes(k))), JSON.stringify(relancable));
}

// =====================================================================
console.log('\nF. Aucun contournement : seuls les chemins protégés atteignent Buffer');
// =====================================================================
{
  const fichiers = [];
  const parcourir = (d) => { for (const e of readdirSync(join(racine, d), { withFileTypes: true })) { const c = `${d}/${e.name}`; if (e.isDirectory()) { if (!['node_modules', 'qa'].includes(e.name)) parcourir(c); } else if (/\.(mjs|js|ts|yml)$/.test(e.name)) fichiers.push(c); } };
  parcourir('scripts'); parcourir('.github/workflows'); parcourir('workers'); parcourir('web/src');
  const appelants = (motif) => fichiers.filter((f) => motif.test(readFileSync(join(racine, f), 'utf8'))).sort();
  verifie('createPost n’est appelé que par le flux idempotent (diffusion-flux) ; plus aucune sonde de création', appelants(/\.creerPost\(/).join() === 'scripts/lib/diffusion-flux.mjs', appelants(/\.creerPost\(/).join());
  // Trois appelants, tous des RELAIS REVIEW soumis à un GO humain par réseau : X / Facebook (relais-social), Instagram (relais-instagram) et les contenus de fond « Après les annonces » (relais-fond, 23/12). Aucun quatrième.
  verifie('diffuserCanal n’est appelé que depuis les relais REVIEW (relais-social, relais-instagram, relais-fond)', appelants(/[^a-zA-Z]diffuserCanal\(/).filter((f) => f !== 'scripts/lib/diffusion-flux.mjs').join() === 'scripts/lib/relais-fond.mjs,scripts/lib/relais-instagram.mjs,scripts/lib/relais-social.mjs', appelants(/[^a-zA-Z]diffuserCanal\(/).join());
  verifie('l’ancien chemin « GO de publication ⇒ post automatique » n’existe plus (evaluerEvenement / composerMessage non appelés par le script)', !/evaluerEvenement\(|composerMessage\(|goPublication\(/.test(readFileSync(join(racine, 'scripts/diffuser-social.mjs'), 'utf8')));
  const dsrc = readFileSync(join(racine, 'scripts/diffuser-social.mjs'), 'utf8');
  verifie('suppression Buffer : flux de retrait + UNE sonde manuelle sur un identifiant inexistant (rien à supprimer), aucun autre appel', appelants(/\.supprimerPost\(/).join() === 'scripts/diffuser-social.mjs,scripts/lib/diffusion-flux.mjs' && (dsrc.match(/\.supprimerPost\(/g) || []).length === 1 && /supprimerPost\(INEXISTANT\)/.test(dsrc), appelants(/\.supprimerPost\(/).join());
  verifie('la publication ne dépend que de propositionsAvecGo (décision humaine enregistrée)', /propositionsAvecGo\(\)/.test(readFileSync(join(racine, 'scripts/lib/relais-social.mjs'), 'utf8')) && /decision in \('GO_XF', 'GO_F', 'GO_X'\)/.test(readFileSync(join(racine, 'scripts/lib/relais-social-db.mjs'), 'utf8')));
  const wf = ['sny-telegram', 'sny-clics', 'sny-cycle', 'sny-discovery', 'sny-maj-fiches', 'sny-reprise', 'sny-diffusion'].map((f) => readFileSync(join(racine, `.github/workflows/${f}.yml`), 'utf8'));
  verifie('tous les workflows qui lisent la configuration reçoivent SNY_DIFFUSION_MODE', wf.every((t) => /SNY_DIFFUSION_MODE: \$\{\{ vars\.SNY_DIFFUSION_MODE \}\}/.test(t)));
  verifie('aucun workflow n’écrit SNY_DIFFUSION_ACTIVE ni ne force un mode automatique', wf.every((t) => !/SNY_DIFFUSION_ACTIVE: ['"]?1/.test(t) && !/SNY_DIFFUSION_MODE: ['"]?(auto|automatique)/.test(t)));
  // Première fiche automatique : elle ne publie rien et n'atteint jamais Buffer.
  const pf = readFileSync(join(racine, 'scripts/proposer-premieres-fiches.mjs'), 'utf8');
  const maj = readFileSync(join(racine, '.github/workflows/sny-maj-fiches.yml'), 'utf8');
  verifie('premières fiches : aucun accès à Buffer, aucune publication ; seule issue = une proposition « APPROUVER LA FICHE » (clic humain)', !/buffer|creerPost|diffuserCanal|publier-affaire|sendMessage/i.test(pf.replace(/^\/\/.*$/gm, '')) && /proposer-fiche\.mjs/.test(pf));
  verifie('premières fiches : réservées aux événements que le relais jugerait nouveaux (≥ T0), sans fiche, source < 7 j, relais REVIEW actif', /port\.candidats\(activation\.t0\)/.test(pf) && /verifierActivation/.test(pf) && /FENETRE_SOURCE_JOURS/.test(pf) && /fiches_approuvees/.test(pf));
  verifie('premières fiches : branchées dans le workflow existant sny-maj-fiches (aperçu déposé puis proposition envoyée), avec la configuration du relais', /proposer-premieres-fiches\.mjs --ecrire/.test(maj) && /steps\.premieres\.outputs\.change/.test(maj) && /SNY_DIFFUSION_DEPUIS/.test(maj));
  const dm = readFileSync(join(racine, 'scripts/lib/discovery-messages.mjs'), 'utf8');
  verifie('le message du GO de publication ne promet plus de relais social', !/relais social strictement factuel/.test(dm) && /pas son relais social/.test(dm));
}

// Matière d'une version approuvée CONSERVÉE par une version ultérieure servie (01/12 : 22 matières éteintes par la publication des versions du 29-30/11).
{
  const { matiereToujoursServie } = await import('../lib/relais-social.mjs');
  const etape = { type: 'audience', texte: 'Selon X, le délibéré est fixé au 5 janvier 2027.' };
  const parole = { acteur: 'mère d’enfant concerné', citations: [{ texte: 'Nous voulons des réponses.' }], paraphrase: null };
  const servi = { deroule: [{ type: 'mise_en_examen', texte: 'a' }, { ...etape, date: '2027-01-05' }], reactions: [{ ...parole, source: {} }] };
  const ce = { sous_type: 'fiche_evolution', etape }, cp = { sous_type: 'fiche_temoignage', reaction: 0, parole };
  verifie('étape conservée à l’identique par la version servie ⇒ relayable', matiereToujoursServie(ce, servi));
  verifie('étape reformulée ou absente ⇒ refus (échec fermé)', !matiereToujoursServie({ ...ce, etape: { ...etape, texte: etape.texte + ' (modifié)' } }, servi) && !matiereToujoursServie(ce, { deroule: [] }) && !matiereToujoursServie(ce, null));
  verifie('parole à la même position, même locuteur, même texte ⇒ relayable', matiereToujoursServie(cp, servi));
  verifie('parole déplacée ou remplacée à cette position ⇒ refus (jamais la parole d’un autre)', !matiereToujoursServie(cp, { reactions: [{ acteur: 'avocat', citations: [{ texte: 'Autre.' }] }, { ...parole }] }) && !matiereToujoursServie({ ...cp, parole: undefined }, servi));
  const ctxBase = { t0: new Date('2026-11-13T12:38:56Z'), now: new Date('2026-12-01T12:00:00Z'), holds: new Set(), ficheHash: 'NOUVELLE', ficheServie: { status: 200, hash: 'NOUVELLE' }, servi: true, proposition: false, ledger: false, exclusions: new Set() };
  const cand = { type: 'case_update', case_id: 'T', ps: 'publiée', decide_at: '2026-11-29T10:00:00Z', evenement_enregistre_at: '2026-11-29T10:00:00Z', fiche_approuvee_at: '2026-11-29T10:00:00Z', fiche_hash: 'ANCIENNE', event_id: 'fiche:x:etape0', ...ce };
  const raisons = (d) => evaluerCandidat(cand, { ...ctxBase, dossierCourant: d }).raisons.filter((x) => /n’est plus la version courante/.test(x));
  verifie('evaluerCandidat : version ancienne mais matière conservée ⇒ pas de motif « plus la version courante »', raisons(servi).length === 0);
  verifie('evaluerCandidat : version ancienne et matière absente ⇒ motif conservé', raisons({ deroule: [] }).length === 1);
  // Non-récidive (01/12, 13 h) : la PR 176 n'avait raccordé que relais-social.mjs ; relais-instagram.mjs évaluait sans la version servie ⇒ 29 faux refus Instagram.
  // Chaque contexte d'éligibilité construit en production fournit `dossierCourant` (ou réutilise un contexte qui le fournit).
  for (const f of ['scripts/lib/relais-social.mjs', 'scripts/lib/relais-instagram.mjs', 'scripts/diffuser-social.mjs']) {
    const src = readFileSync(join(racine, f), 'utf8');
    const contextes = src.match(/ficheHash: compo\.ev\.fiches_approuvees\?\.\[c\.case_id\]\?\.hash \?\? null,[^\n]*/g) || [];
    verifie(`${f} : chaque contexte d’éligibilité fournit la version servie (${contextes.length} contexte(s))`, contextes.length > 0 && contextes.every((l) => l.includes('dossierCourant:')));
  }
}

// Détention / liberté (03/12, arbitrage d'Adrien : règle maîtresse élargie) : une remise en liberté ou un placement en détention RAPPORTÉS sont relayés ;
// une mesure requise, demandée, refusée, ou un état « depuis » ne l'est pas ; les clés déjà émises (audience / appel / renvoi) ne bougent pas.
{
  const { typeEtapeRelayee, LIBELLES } = await import('../lib/social-editorial.mjs');
  const T = (type, texte) => typeEtapeRelayee({ type, texte });
  verifie('remise en liberté rapportée (type décision ou mise en examen) ⇒ relayée', T('decision', "Selon France 3, la cour d'appel de Rennes a remis l'ancien animateur en liberté sous contrôle judiciaire.") === 'remise_en_liberte'
    && T('mise_en_examen', 'Selon Actu.fr, sept mois après sa mise en examen, un animateur du périscolaire parisien a été remis en liberté.') === 'remise_en_liberte');
  verifie('placement en détention rapporté ⇒ relayé', T('mise_en_examen', "Selon Ouest-France, l'enseignant a été mis en examen et placé en détention provisoire dans la soirée.") === 'placement_en_detention');
  verifie('mesure requise, demandée ou état « depuis » ⇒ jamais relayée', T('decision', "l'avocat général a requis la remise en liberté de l'animateur") === null && T('fait_rapporte', "l'animateur a demandé sa remise en liberté") === null
    && T('fait_rapporte', "l'animateur est en détention provisoire depuis bientôt huit mois") === null && T('contexte', "l'ancien animateur était incarcéré depuis le 11 février 2026.") === null);
  verifie('audience / appel / renvoi : inchangés', T('audience', 'x') === 'audience' && T('appel', 'x') === 'appel' && T('renvoi', 'x') === 'renvoi');
  verifie('libellés fixes de la table', /remise en liberté/.test(LIBELLES.evolution.remise_en_liberte) && /détention provisoire/.test(LIBELLES.evolution.placement_en_detention));
  {
    const { RE_JUGEMENT } = await import('../lib/social-editorial.mjs');
    const rsrc = readFileSync(join(racine, 'scripts/lib/relais-social.mjs'), 'utf8');
    const { sourcesNommees } = await import('../lib/social-editorial.mjs');
    const SRC = new Map(['Le Parisien', 'France Bleu', 'France Info', 'ici', 'Actu.fr', 'Le Monde', 'Ouest-France'].map((m, i) => [i, { media: m }]));
    const N = (t) => sourcesNommees(t, SRC).map((s) => s.media).join('|');
    verifie('média nommé (03/12 : Saint-Dominique et Saint-Genès bloqués à tort par le contrôle V4.1) : « périscolaire parisien » ne nomme pas Le Parisien, « France Info » ne nomme pas France Bleu ; les vrais noms restent reconnus',
      N('un animateur du périscolaire parisien a été remis en liberté') === '' && N('Selon France Info, en mars 2011') === 'France Info' && N('Selon Le Parisien, l’animateur') === 'Le Parisien'
      && N('Selon ici, le procès se tient') === 'ici' && N('Selon ICI, le groupe scolaire') === 'ici' && N('Selon France Bleu, le procès') === 'France Bleu' && N('tout le monde savait') === '' && N('selon Ouest-France, le maire') === 'Ouest-France');
    const SRC2 = new Map(['Charente Libre', 'La Dépêche du Midi'].map((m, i) => [i, { media: m }]));
    const N2 = (t) => sourcesNommees(t, SRC2).map((s) => s.media).join('|');
    verifie('média nommé (Soyaux 03/12) : « Soyaux (Charente) » — le département — ne nomme pas Charente Libre ; « Selon Charente Libre » et « selon La Dépêche » restent reconnus',
      N2('Soyaux (Charente) — école maternelle : audience d’appel le 8 décembre 2026') === '' && N2('Selon Charente Libre, le mis en cause sera déféré') === 'Charente Libre'
      && N2('Selon La Dépêche, le maire a réagi') === 'La Dépêche du Midi' && N2('Le maire a réagi (selon La Dépêche).') === 'La Dépêche du Midi');
    verifie('libellés (Soyaux 03/12) : « procès » seulement pour un jugement ; une audience liée à un appel = « audience d’appel », jamais « procès en appel annoncé »',
      !Object.values(LIBELLES.evolution).some((l) => /procès en appel/.test(l)) && LIBELLES.evolution.audience_appel === 'audience d’appel {quand}' && LIBELLES.evolution.audience_simple === 'audience {quand}'
      && !RE_JUGEMENT.test("Selon ici, une audience est annoncée pour le 8 décembre afin d'étudier l'appel du parquet.") && RE_JUGEMENT.test('l’animateur sera jugé le 7 décembre')
      && !RE_JUGEMENT.test('le juge d’instruction a ordonné') && rsrc.includes("RE_JUGEMENT.test(tx) ? 'audience' : 'audience_simple'"));
  }
  const db = readFileSync(join(racine, 'scripts/lib/relais-social-db.mjs'), 'utf8');
  verifie('PROCÈS (03/12) : toute étape rapportant une audience de jugement est relayée comme « audience », quel que soit son type ; « procès-verbal » n’en est pas une',
    T('fait_rapporte', 'Selon ici, au deuxième jour du procès, d’anciens collègues sont venus témoigner à la barre de la cour criminelle de la Gironde.') === 'audience'
    && T('decision', 'Selon ici, huit ans de prison ont été requis et la décision mise en délibéré au 5 janvier 2027.') === 'audience'
    && T('garde_a_vue', 'déféré dans le cadre d’une procédure de comparution par procès-verbal') === null && T('enquete', 'L’enquête est confiée à la brigade des mineurs.') === null);
  const src = { url: 'https://x.test/a', publie_le: '2026-11-25', acces: 'libre' }, now = new Date('2026-12-03T12:00:00Z');
  const exc = { case_id: 'FR-2026-0005', evenement: 'liberte-8c6c1329-0', decide_par: 'Adrien', le: '2026-12-03' };
  verifie('exception de fraîcheur NOMINATIVE : lève la seule règle des 7 jours ; date du fait, accès et cohérence restent contrôlés',
    controlerFraicheur({ source: src, dateFait: '2026-11-24', now }).some((m) => /information non récente/.test(m)) && controlerFraicheur({ source: src, dateFait: '2026-11-24', now, exception: exc }).length === 0
    && controlerFraicheur({ source: { ...src, acces: 'partiel' }, dateFait: '2026-11-24', now, exception: exc }).some((m) => /source insuffisante/.test(m))
    && controlerFraicheur({ source: src, dateFait: '2026-11-30', now, exception: exc }).some((m) => /incohérence de dates/.test(m)));
  const excs = JSON.parse(readFileSync(join(racine, 'data/relais-exceptions-fraicheur.json'), 'utf8')).exceptions;
  const rs = readFileSync(join(racine, 'scripts/lib/relais-social.mjs'), 'utf8');
  verifie('exceptions : liste versionnée, chacune nominative (affaire + événement + décideur + date) ; appliquée à un seul événement et AFFICHÉE dans la proposition',
    excs.every((x) => /^(FR-\d{4}-\d{4}|POC-\d+)$/.test(x.case_id) && x.evenement && x.decide_par && /^\d{4}-\d{2}-\d{2}$/.test(x.le))
    && rs.includes("x.case_id === c.case_id && c.type === 'case_update' && x.evenement === c.statut_apres") && rs.includes('EXCEPTION à la règle des')
    && readFileSync(join(racine, 'scripts/diffuser-social.mjs'), 'utf8').includes("exceptionsFraicheur: lire('data/relais-exceptions-fraicheur.json').exceptions"));
  const mf = readFileSync(join(racine, 'scripts/proposer-mises-a-jour-fiches.mjs'), 'utf8');
  verifie('mises à jour de fiche (03/12, Soyaux) : délai minimum par affaire — pas de proposition pendant qu’une proposition de Maintenance attend une décision ni juste après une proposition de fiche ; écart d’état et affaire désignée exemptés',
    /DELAI_ENTRE_PROPOSITIONS_H = 12/.test(mf) && /decision is null and created_at > now\(\) - make_interval/.test(mf) && /dedup_key like 'fiche\|%' and created_at > now\(\) - make_interval/.test(mf) && /!SEUL && recentes\.has\(id\) && !ecarts\.groupes\.some/.test(mf));
  verifie('affaire en base avant T0 mais PUBLIÉE après T0 par un GO « création et publication » (Saint-Genès) : candidate « nouvelle affaire », création = GO de publication, rien d’antérieur à T0',
    db.includes("p.dedup_key like 'publication|' || c.case_id || '|creation|%' and p.decision = 'ACCEPT' and p.applied_at is not null") && /c\.created_at < \$\{T\}::timestamptz and p\.created_at >= \$\{T\}::timestamptz and p\.decided_at >= \$\{T\}::timestamptz/.test(db) && db.includes('min(p.decided_at) cree_at'));
  { // SOYAUX (03/12) : la date d'une étape approuvée se LIT dans son texte et la date de parution de sa source — aucune relecture de fiche, aucun modèle.
    const { dateEcriteDans } = await import('../lib/fiche-extraction.mjs');
    verifie('date lue dans l’étape approuvée : « annoncée pour le 8 décembre » (article du 2/12) ⇒ 2026-12-08 ; « ce mardi » ⇒ 1/12 ; sans date ⇒ null ; deux dates ⇒ null ; hors ±60 j sans année ⇒ null',
      dateEcriteDans('Selon ici, une audience est annoncée pour le 8 décembre afin d’étudier l’appel du parquet.', '2026-12-02') === '2026-12-08'
      && dateEcriteDans('L’instituteur a été remis en liberté ce mardi.', '2026-12-02') === '2026-12-01'
      && dateEcriteDans('Le parquet d’Angoulême a fait appel de la décision de remise en liberté.', '2026-12-02') === null
      && dateEcriteDans('Réquisitions le 18 novembre, délibéré au 2 décembre.', '2026-11-19') === null
      && dateEcriteDans('Le procès se tiendra le 16 novembre.', '2026-06-10') === null
      && dateEcriteDans('Condamné le 16 décembre 2025.', '2026-12-02') === '2025-12-16'
      && dateEcriteDans('le 8 décembre', null) === null);
    const s8 = { url: 'https://x.test/s', publie_le: '2026-12-02', acces: 'libre' }, n8 = new Date('2026-12-03T12:00:00Z');
    verifie('audience ANNONCÉE postérieure à l’article : admise (≤ 60 j) ; tout autre fait postérieur reste une incohérence',
      controlerFraicheur({ source: s8, dateFait: '2026-12-08', now: n8, annonce: true }).length === 0
      && controlerFraicheur({ source: s8, dateFait: '2026-12-08', now: n8 }).some((m) => /incohérence de dates/.test(m))
      && controlerFraicheur({ source: s8, dateFait: '2027-03-01', now: n8, annonce: true }).some((m) => /incohérence de dates/.test(m)));
    const n15 = new Date('2026-12-15T12:00:00Z'), s15 = { ...s8, publie_le: '2026-12-01' };
    verifie('étape ANNONCÉE à venir : la règle des 7 jours ne s’applique pas tant que la date n’est pas atteinte ; atteinte ⇒ la règle revient ; un fait non annoncé reste soumis aux 7 jours',
      controlerFraicheur({ source: s15, dateFait: '2026-12-20', now: n15, annonce: true }).length === 0
      && controlerFraicheur({ source: s15, dateFait: '2026-12-15', now: n15, annonce: true }).some((m) => /information non récente/.test(m))
      && controlerFraicheur({ source: s15, dateFait: '2026-11-30', now: n15 }).some((m) => /information non récente/.test(m)));
    const ph = (statut) => wording.phrasesEtat(statut, { statut, date: null, finalite: 'non_definitive', suites: [] }, { media: 'ici' }).join(' ');
    verifie('« Cette décision n’est pas définitive » seulement pour une condamnation ou une relaxe, jamais pour une mise en examen (Saint-Aubin 03/12)',
      !/décision n'est pas définitive/.test(ph('mise en examen')) && /décision n'est pas définitive/.test(ph('condamnation non définitive')) && /décision n'est pas définitive/.test(ph('relaxe / non-lieu / classement')));
    verifie('relais : date dérivée seulement si l’étape n’en a pas (à sa précision réelle, PR 209) ; « annonce » réservé aux audiences et renvois, transmis aussi à Instagram',
      rs.includes('date: dateEtape(c.etape, M.d) ?? dateEcriteDans(c.etape.texte, c.etape.publie_le)') && rs.includes("['audience_appel', 'audience', 'audience_simple', 'renvoi'].includes(evt?.type)")
      && readFileSync(join(racine, 'scripts/lib/relais-instagram.mjs'), 'utf8').includes('annonce: !!comp.annonce'));
  }
  verifie('clés propres « liberte- » ; les clés « etape- » déjà émises ne sont pas décalées', db.includes("event_id: `fiche:${h8}:etape${k}`") && db.includes("filter((e) => ['audience', 'appel', 'renvoi'].includes(e.type))") && db.includes("statut_apres: `liberte-${h8}-${k}`"));
}

// =====================================================================
console.log('\nI. Fiabilisation de bout en bout (10/12/2026) : notification, expirations distinguées, reprise, actes sans changement de statut, qualification explicable');
// =====================================================================
{
  const now = NOUVELLE.now, t0 = T0_DEFAUT(now);
  // I1. Envoi Telegram en échec : la proposition existe, n'est pas notifiée ; le passage le COMPTE (reste=true côté workflow), la matière est qualifiée.
  let w = monde({ t0, candidats: [candNouvelle(t0)] });
  let d = deps(w, now); d.envoyer = async () => { throw new Error('Telegram HS'); };
  let r = await executerCycle(d);
  verifie('I1. notification Telegram en échec → proposition créée non notifiée, comptée (nonEnvoyees = 1), qualifiée « proposee » avec l’échec',
    w.props.length === 1 && w.props[0].telegram_message_id == null && r.propositions.nonEnvoyees === 1
    && r.propositions.qualifications.some((q) => q.classe === 'proposee' && /échec/.test(q.motif)), JSON.stringify(r.propositions.qualifications));
  // I2. Expiration SANS notification : résolution distincte, alerte, puis reprise (nouvelle proposition, nouveau GO requis) — jamais un refus silencieux.
  await executerCycle(deps(w, new Date(now.getTime() + 49 * H)));
  const p0 = w.props[0];
  verifie('I2. expirée sans notification → résolution « non notifiée » (≠ « expiree »), alerte Telegram', p0.decision === 'EXPIREE' && p0.resolution === RESOLUTION_NON_NOTIFIEE
    && w.telegram.some((m) => m.alerte && /sans notification Telegram confirmée/.test(m.alerte)), p0.resolution);
  await executerCycle(deps(w, new Date(now.getTime() + 50 * H)));
  const rep = w.props.find((p) => p.event_key.includes('#reprise:'));
  verifie('I3. passage suivant → reprise (clé « #reprise: »), notifiée, mêmes contrôles (aucune exception de fraîcheur), aucun post sans GO',
    rep && rep.telegram_message_id > 0 && !rep.decision && propositions(w).length === 1 && w.ecritures() === 0, JSON.stringify(w.props.map((p) => [p.event_key, p.resolution, p.telegram_message_id])));
  // I4. Expiration APRÈS notification, drapeau inactif : jamais reprise (sans GO, rien n'est publié ; une expiration n'est pas un refus explicite — sous drapeau, seule la ligne G, relais-evenement.mjs, peut la suivre : section U).
  w = monde({ t0, candidats: [candNouvelle(t0)] });
  await executerCycle(deps(w, now));
  await executerCycle(deps(w, new Date(now.getTime() + 49 * H)));
  await executerCycle(deps(w, new Date(now.getTime() + 50 * H)));
  verifie('I4. expirée APRÈS notification → « expiree », aucune reprise, aucune alerte', w.props.length === 1 && w.props[0].resolution === 'expiree' && !w.telegram.some((m) => m.alerte), JSON.stringify(w.props.map((p) => p.event_key)));
  // I5. Envoi « -2 » (envoyé, identifiant non confirmé) : expiration distincte, pas de reprise (le message est peut-être parti).
  w = monde({ t0, candidats: [candNouvelle(t0)] });
  d = deps(w, now); d.envoyer = async (texte, markup) => { w.telegram.push({ texte, markup }); return null; };
  await executerCycle(d);
  await executerCycle(deps(w, new Date(now.getTime() + 49 * H)));
  await executerCycle(deps(w, new Date(now.getTime() + 50 * H)));
  verifie('I5. identifiant non confirmé (-2) → « expiree: notification non confirmée », alerte, aucune reprise', w.props.length === 1 && w.props[0].resolution === 'expiree: notification non confirmée'
    && w.telegram.some((m) => m.alerte && /Vérifier le fil Telegram/.test(m.alerte)), JSON.stringify(w.props.map((p) => [p.event_key, p.resolution])));
  // I6. Réclamation -1 : récente → rien (un autre passage envoie peut-être) ; abandonnée → renvoyée avec l'avertissement d'incertitude, une seule fois.
  w = monde({ t0, candidats: [candNouvelle(t0)] });
  d = deps(w, now); d.envoyer = async () => { throw new Error('coupure'); };
  await executerCycle(d);
  w.props[0].telegram_message_id = -1; w.reclamationAbandonnee = () => false;
  await executerCycle(deps(w, new Date(now.getTime() + 10 * 6e4)));
  const avant = propositions(w).length;
  w.reclamationAbandonnee = () => true;
  await executerCycle(deps(w, new Date(now.getTime() + 40 * 6e4)));
  await executerCycle(deps(w, new Date(now.getTime() + 41 * 6e4)));
  const renvois = propositions(w).filter((m) => /Renvoi/.test(m.texte));
  verifie('I6. réclamation -1 récente : aucun envoi ; abandonnée (> 30 min) : renvoyée UNE fois, avec « ⚠️ Renvoi »', avant === 0 && renvois.length === 1 && w.props[0].telegram_message_id > 0 && w.props.length === 1,
    `${avant} ${renvois.length} ${w.props[0].telegram_message_id}`);
  // I7. Déjà proposé : qualifié (état de notification dit), jamais recréé.
  w = monde({ t0, candidats: [candNouvelle(t0)] });
  await executerCycle(deps(w, now));
  r = await executerCycle(deps(w, new Date(now.getTime() + H)));
  verifie('I7. événement déjà proposé → qualifié « proposee — notifiée, en attente de décision », aucune nouvelle proposition', w.props.length === 1
    && r.propositions.qualifications.length === 1 && r.propositions.qualifications[0].classe === 'proposee' && /notifiée, en attente/.test(r.propositions.qualifications[0].motif));
}
{
  // I8. Actes sans changement de statut (Soyaux 0137, doctrine du 03/12) : captés, typés par la règle maîtresse, dédoublonnés avec la mise à jour de fiche, jamais datés par l'article.
  const now = EVOLUTION.now, t0 = T0_DEFAUT(now);
  const acte = { type: 'case_update', sous_type: 'acte', case_id: EVOLUTION.id, event_id: 'aaaaaaaa-0000-4000-8000-000000000001', statut_avant: 'mise en examen', statut_apres: 'acte-aaaaaaaa', type_relais: 'liberte',
    propose_at: new Date(t0.getTime() + H), decide_at: new Date(t0.getTime() + 2 * H), evenement_enregistre_at: new Date(t0.getTime() + 2 * H), ps: 'publiée', retire: false };
  const ctx = { t0, now, holds: new Set(), entree: casesPubliques.get(EVOLUTION.id), ficheHash: ev.fiches_approuvees[EVOLUTION.id]?.hash, dossierCourant: dossierFiche(EVOLUTION.id)?.d, servi: true,
    ficheServie: { status: 200, hash: ev.fiches_approuvees[EVOLUTION.id]?.hash }, proposition: false, ledger: false, exclusions: new Set() };
  const v1 = evaluerCandidat(acte, ctx), v2 = evaluerCandidat({ ...acte, type_relais: null }, ctx);
  verifie('I8. acte typé (liberté) sans changement de statut : pas écarté comme « évolution non significative » ; acte hors règle maîtresse : écarté avec motif',
    !v1.raisons.some((m) => /non significative|hors de la règle/.test(m)) && v2.raisons.some((m) => /hors de la règle de relais/.test(m)), JSON.stringify([v1.raisons, v2.raisons]));
  const evt = { event_id: acte.event_id, statut: 'mise en examen', type: 'mesure_procédurale', date: null, libelle: 'Selon la presse, la personne mise en cause a été remise en liberté sous contrôle judiciaire.',
    source: { media: 'Charente Libre', url: 'https://www.charentelibre.fr/exemple-acte', publie_le: '2026-05-22', acces: 'libre' } };
  const comp = composerEvenement({ ...acte, type_relais: 'remise_en_liberte' }, { cases: casesPubliques, ev: { ...ev, affaires: { ...ev.affaires, [EVOLUTION.id]: [...(ev.affaires[EVOLUTION.id] || []), evt] } }, redirections, wording, dossierFiche, site: SITE, now });
  const motifsActe = CANAUX_RELAIS.flatMap((k) => comp.canaux[k]?.motifs || []);
  // Doctrine du 11/12 (A) — REMPLACE l'ancien attendu « silence non daté » : un acte non daté à source datée est situé par la date de son INFORMATION, jamais par un jour d'acte
  // inventé ; le reste des contrôles (fraîcheur de la source, GO) s'applique inchangé.
  const textes9 = JSON.stringify([comp.pilote?.facebook?.texte ?? '', comp.pilote?.x?.texte ?? '', comp.pilote?.x?.tentative?.texte ?? '']);
  verifie('I9. acte sans date du fait (A, 11/12) : « remise en liberté (information datée du 22 mai 2026) », jamais un jour d’acte inventé (« le 22 mai ») ni un « le » vide ; plus de veto « non daté »',
    !comp.evt?.date && textes9.includes('remise en liberté (information datée du 22 mai 2026)') && !/ le 22 mai| le \(/.test(textes9) && !motifsActe.some((m) => /non daté/.test(m)), JSON.stringify([motifsActe, textes9]).slice(0, 400));
  const fiche = { type: 'case_update', sous_type: 'fiche_evolution', case_id: 'X', statut_apres: 'liberte-12345678-0', etape: { type: 'liberte' } };
  const dd = dedoublonnerActes([{ ...acte, case_id: 'X' }, fiche, { ...acte, case_id: 'X', event_id: 'b', type_relais: 'audience' }]);
  verifie('I10. acte et mise à jour de fiche de même type sur la même affaire → une seule matière (celle de la fiche) ; un acte d’un autre type reste',
    dd.length === 2 && dd.includes(fiche) && dd.some((c) => c.type_relais === 'audience'));
  // Doctrine du 11/12 (C) : une seule lecture des décisions d'état ; acte = statut inchangé, absent OU en recul, typé par typeEtapeRelayee ; progression = case_update de statut.
  verifie('I11. requête des décisions d’état : ACCEPT Telegram appliqués, décidés après T0, une seule lecture, répartis par repartirEtats (typeEtapeRelayee)',
    /repartirEtats\(etats\)/.test(dbTexte) && /typeEtapeRelayee/.test(dbTexte) && /sous_type: 'acte'/.test(dbTexte) && (dbTexte.match(/from state_proposals/g) || []).length === 1);
}
{
  // I12–I14. Qualification : classes explicables, persistance compacte (aucune réécriture d'un état inchangé).
  verifie('I12. classes : non pertinent > dédupliqué > attente > documentaire > technique ; motif inconnu ⇒ technique',
    classerMotifs(['évolution non significative (statut inchangé, en recul ou ambigu)', 'article publié il y a 9 jours (≥ 7) : information non récente']) === 'non_pertinente'
    && classerMotifs(['événement validé non daté : la nouvelle étape ne peut pas être située']) === 'documentaire'
    && classerMotifs(['affaire ancienne mise en ligne sur SNY il y a 9 jours (≥ 7) : ajout non récent']) === 'documentaire' // 1er passage réel du 11/12 : classé « technique » à tort (0072, 0077)
    && classerMotifs(['aucune version fidèle ne tient en 280 caractères avec la réserve indispensable et le lien de l’article']) === 'documentaire'
    && classerMotifs(['visuel : contrôle V4.1 « … » : France 3 Régions']) === 'documentaire'
    && classerMotifs(['affaire non publiée ou retirée']) === 'attente' && classerMotifs(['événement déjà diffusé (journal de diffusion)']) === 'dedupliquee'
    && classerMotifs(['envoi Telegram en échec']) === 'technique' && classerMotifs(['canal non configuré']) === 'technique'
    && classerMotifs(['motif jamais vu']) === 'technique');
  const bd = bilanQualifications([{ event_key: 'a', classe: 'attente' }, { event_key: 'a', classe: 'documentaire' }, { event_key: 'b', classe: 'technique' }]);
  verifie('I12 bis. bilan EXHAUSTIF et EXCLUSIF : une matière = une clé = une classe (somme des classes = matières) ; une double qualification est comptée à part, visible',
    bd.matieres === 2 && Object.values(bd.parClasse).reduce((a, x) => a + x, 0) === 2 && bd.parClasse.documentaire === 1 && bd.parClasse.attente === 0 && bd.qualifications_en_double === 1, JSON.stringify(bd));
  const ecrites = [];
  const connues = new Map([['k1', { classe: 'documentaire', motif: 'article publié il y a 8 jours (≥ 7) : information non récente' }], ['k2', { classe: 'attente', motif: 'x' }]]);
  const portQ = { qualificationsConnues: async (cles) => new Map([...connues].filter(([k]) => cles.includes(k))), enregistrerQualifications: async (l) => { ecrites.push(...l); return l.length; } };
  const q = [{ event_key: 'k1', classe: 'documentaire', motif: 'article publié il y a 9 jours (≥ 7) : information non récente' }, { event_key: 'k2', classe: 'proposee', motif: 'notifiée' }, { event_key: 'k3', classe: 'technique', motif: 'y' }];
  const res = await persisterQualifications(portQ, q);
  verifie('I13. persistance : seule une matière nouvelle (k3) ou requalifiée (k2) est écrite ; l’âge qui avance (8 → 9 jours) n’est pas un changement', res.table && res.ecrites === 2 && ecrites.map((l) => l.event_key).sort().join() === 'k2,k3');
  const sansTable = await persisterQualifications({ qualificationsConnues: async () => null, enregistrerQualifications: async () => { throw new Error('ne doit pas écrire'); } }, q);
  const b = bilanQualifications(q);
  verifie('I14. sans migration 033 : rien écrit, aucun échec ; bilan par classe (journal public : compteurs seulement)', sansTable.table === false && b.matieres === 3 && b.parClasse.technique === 1
    && !/https?:|«/.test(JSON.stringify(b)));
  verifie('I15. état de notification en clair', etatNotification({ telegram_message_id: 12 }) === 'notifiée, en attente de décision' && /non confirmé/.test(etatNotification({ telegram_message_id: -2 }))
    && /non notifiée/.test(etatNotification({ telegram_message_id: null })) && /déjà décidée \(GO_XF/.test(etatNotification({ decision: 'GO_XF', resolution: 'publie' })));
}
{
  // I16–I18. Composition (défaut B, Paris 0151 FIGÉE) et visuel partagé (défaut F) — génériques : aucune règle propre à une affaire.
  const F0151 = lire('scripts/qa/fixtures/relais-0151-fige.json');
  const id = F0151._meta.case_id, n0151 = new Date('2026-12-09T17:00:00Z');
  const ev51 = JSON.parse(JSON.stringify(ev));
  ev51.affaires = { ...ev51.affaires, [id]: F0151.evenements };
  ev51.matiere = [...(ev51.matiere || []).filter((m) => m.case_id !== id), ...F0151.matiere];
  ev51.fiches_approuvees = { ...ev51.fiches_approuvees, [id]: { hash: hashDossier(F0151.dossier.d) } };
  const cases51 = new Map(casesPubliques); cases51.set(id, F0151.entree);
  const compo51 = (now) => ({ cases: cases51, ev: ev51, redirections, wording, dossierFiche: (x) => (x === id ? F0151.dossier : dossierFiche(x)), site: SITE, now });
  const c51 = { type: 'new_case', case_id: id };
  const comp = composerEvenement(c51, compo51(n0151));
  verifie('I16. fait principal sans média nommé, article documenté par l’étape du dossier → le média est nommé (« … (selon tf1info). ») : Facebook publiable, contrôleur indépendant passé',
    hashDossier(F0151.dossier.d) === F0151._meta.hash && comp.canaux.facebook.ok && /\(selon tf1info\)\./.test(comp.canaux.facebook.texte), JSON.stringify(comp.canaux.facebook.motifs));
  // Arbitrage d'Adrien (10/12) : un post X peut se concentrer sur UN fait majeur, contextualisé, avec réserve, attribution et lien.
  const tx = comp.canaux.x.texte || '', fait51 = (/^([^\n]*?) \(selon tf1info\)\./m.exec(tx) || [])[1] || '';
  const debut51 = fait51;
  const approuvees51 = []; (function tous(v) { if (typeof v === 'string') approuvees51.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(tous); })(F0151.dossier.d);
  verifie('I17. X : un seul fait majeur = DÉBUT EXACT d’une phrase approuvée (coupé à une articulation, jamais au milieu), attribué, réserve et lien de l’article présents, ≤ 280, contrôleur passé',
    comp.canaux.x.ok && [...tx.replace(/https?:\/\/\S+/g, 'u'.repeat(23))].length <= 280 && debut51.length >= 40 && approuvees51.some((t) => t.startsWith(`${debut51}, `) || t === `${debut51}.`)
      && /ne vaut pas culpabilité/.test(tx) && /https:\/\/\S+/.test(tx), JSON.stringify([comp.canaux.x.motifs, debut51]));
  // Aucune articulation où couper (même fiche, articulations neutralisées) → refus EXPLICITE et chiffré, jamais un texte tronqué.
  const sansCoupe = JSON.parse(JSON.stringify(F0151.dossier).replace(/, (dans le cadre (?:de laquelle|duquel|desquel(?:le)?s)|dont |où )/g, ' $1'));
  const ev51b = { ...ev51, fiches_approuvees: { ...ev51.fiches_approuvees, [id]: { hash: hashDossier(sansCoupe.d) } } };
  const compB = composerEvenement(c51, { ...compo51(n0151), ev: ev51b, dossierFiche: (x) => (x === id ? sansCoupe : dossierFiche(x)) });
  const approuveesB = []; (function tous(v) { if (typeof v === 'string') approuveesB.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(tous); })(sansCoupe.d);
  const faitB = (compB.canaux.x.texte || '').split('\n')[1] || '';
  const entiereB = approuveesB.some((t) => t.length >= 40 && faitB.startsWith(t.replace(/\.$/, '')));
  verifie('I17 bis. aucune articulation où couper → soit un AUTRE fait approuvé ENTIER (attribué, réservé), soit un refus explicite et motivé ; jamais un texte tronqué ni une double attribution',
    (compB.canaux.x.ok ? entiereB : (!compB.canaux.x.texte && compB.canaux.x.motifs.length > 0)) && !/(?:selon|d['’]après) [^()\n]*\(selon/i.test(compB.canaux.x.texte || '') && !/d['’]après [^()]*\(selon/i.test(JSON.stringify(compB.pilote?.x ?? '')),
    JSON.stringify([compB.canaux.x.motifs, faitB.slice(0, 120)]));
  const ig = composerInstagram(c51, compo51(n0151)), sp = specPartagee(c51, compo51(n0151));
  const tard = new Date('2026-12-20T12:00:00Z'), igTard = composerInstagram(c51, compo51(tard)), spTard = specPartagee(c51, compo51(tard));
  verifie('I18. visuel partagé : même spécification qu’Instagram (même empreinte) ; une légende Instagram refusée pour une raison propre à la légende (source > 7 j) ne retire plus le visuel de X / Facebook',
    ig.ok && sp.ok && sp.specHash === ig.specHash && !igTard.ok && igTard.motifs.some((m) => /information non récente/.test(m)) && spTard.ok && spTard.specHash === ig.specHash,
    JSON.stringify([ig.motifs, igTard.motifs, spTard.motifs]));
  // Audit de fidélité des coupes (10/12) — génériques.
  const variante = (f) => { const dos = JSON.parse(f(JSON.stringify(F0151.dossier))); const evv = { ...ev51, fiches_approuvees: { ...ev51.fiches_approuvees, [id]: { hash: hashDossier(dos.d) } } };
    return composerEvenement(c51, { ...compo51(n0151), ev: evv, dossierFiche: (x) => (x === id ? dos : dossierFiche(x)) }); };
  const RE_DEB = /La Ville de Paris a confié une enquête administrative à l'Inspection générale de la Ville de Paris(?: \(selon [^)]+\))?\./;
  const nuance = variante((t) => t.replace('dans le cadre de laquelle les témoignages', 'dans le cadre de laquelle les témoignages ne'));
  verifie('I19. la partie retirée porte une nuance (négation, chiffre, modalité, issue) → aucune coupe : le fait n’est jamais amputé de sa nuance',
    !RE_DEB.test(nuance.canaux.x.texte || ''), JSON.stringify([nuance.canaux.x.ok, (nuance.canaux.x.texte || '').slice(0, 160)]));
  const dont = variante((t) => t.replace(', dans le cadre de laquelle', ', dont'));
  verifie('I19 bis. jamais de coupe devant « dont » (« 36 mois de prison, dont la moitié… » faisait lire 36 mois fermes)', !RE_DEB.test(dont.canaux.x.texte || ''), (dont.canaux.x.texte || '').slice(0, 160));
  const T29 = 'Le prévenu a été condamné à 24 mois de prison, dont 18 avec sursis probatoire pour une durée de deux ans, pour agressions sexuelles.';
  verifie('I20. objet de la condamnation : jamais un « pour » pris dans la ventilation de la peine (« pour une durée de deux ans » lu comme la peine)',
    qualification('condamnation non définitive', [{ texte: T29, origine: 't' }], {})?.qualif !== 'une durée de deux ans'
      && qualification('condamnation non définitive', [{ texte: "L'enseignant a été condamné à six mois de prison avec sursis, pour une agression sexuelle sur une élève.", origine: 't' }], {})?.qualif === 'une agression sexuelle sur une élève',
    JSON.stringify(qualification('condamnation non définitive', [{ texte: T29, origine: 't' }], {})));
  const deja = variante((t) => t.replace("La Ville de Paris a confié une enquête administrative", 'Selon tf1info, la Ville de Paris a confié une enquête administrative'));
  const textes = [deja.canaux.x.texte, deja.canaux.facebook.texte, deja.pilote?.facebook?.texte].filter(Boolean).join('\n');
  verifie('I21. phrase déjà attribuée à un média (« Selon tf1info, … ») : jamais « (selon tf1info) » en plus, sur aucun canal',
    !/Selon tf1info,[^\n]*\(selon tf1info\)/i.test(textes), textes.slice(0, 200));
}

// =====================================================================
console.log('\nU. Doctrine « un événement, une fenêtre » (30/12) — X / Facebook, drapeau SNY_SOCIAL_UN_EVENEMENT (inactif par défaut)');
// =====================================================================
{
  const now = NOUVELLE.now, t0 = T0_DEFAUT(now);
  const actif = (extra = null) => (compo) => { compo.unEvenement = true; if (extra) extra(compo); };
  // Apport documentaire : une information validée de CETTE affaire, sourcée le 14/11 (après la proposition du 13/11), lue (« information validée »).
  const apport = (publie_le = '2026-11-14') => (compo) => { compo.ev.matiere = [...(compo.ev.matiere || []), { case_id: NOUVELLE.id, id: 'u-apport', source: { url: 'https://exemple.test/apport-u', media: 'Exemple', publie_le } }]; };
  // Proposition initiale notifiée, puis expirée sans GO (passage à +49 h). created_at du double = l'heure simulée (le double l'horodate à l'heure réelle).
  const expiree = async (mod) => {
    const w = monde({ t0, candidats: [candNouvelle(t0)] });
    await executerCycle(deps(w, now, { compoMod: mod }));
    w.props[0].created_at = now;
    await executerCycle(deps(w, new Date(now.getTime() + 49 * H), { compoMod: mod }));
    return w;
  };
  const motif = (r) => (r.propositions?.qualifications || []).map((x) => x.motif).join(' | ');
  let w = await expiree(actif()), r;
  r = await executerCycle(deps(w, new Date(now.getTime() + 50 * H), { compoMod: actif() }));
  verifie('U1. expirée APRÈS notification, rien de nouveau (ou changement rédactionnel) : aucune nouvelle sollicitation', w.props.length === 1 && w.props[0].resolution === 'expiree' && propositions(w).length === 1 && /aucun apport documentaire substantiel/.test(motif(r)), motif(r));
  // U2. Apport substantiel dans la fenêtre (source citée du 11/11 → close le 18/11) : nouvelle proposition « #apport: », qui dit ce qu'elle reprend ; aucun post sans GO.
  w = await expiree(actif());
  w.props[0].texte_facebook = 'texte de la proposition expirée'; w.props[0].texte_x = 'texte X de la proposition expirée'; // la matière nouvelle a changé les textes
  r = await executerCycle(deps(w, new Date(now.getTime() + 50 * H), { compoMod: actif(apport()) }));
  const pa = w.props.find((p) => /#apport:[0-9a-f]{8}$/.test(p.event_key));
  verifie('U2. APPORT substantiel (source lue du 14/11) dans la fenêtre : UNE reproposition « #apport: », notifiée, qui cite la proposition reprise et l’apport ; aucun post sans GO',
    pa && pa.telegram_message_id > 0 && !pa.decision && pa.identite?.apport?.source?.media === 'Exemple' && /Reprend la proposition/.test(propositions(w).at(-1)?.texte ?? '') && w.ecritures() === 0,
    JSON.stringify(w.props.map((p) => [p.event_key, p.resolution, p.telegram_message_id])));
  if (pa) {
    const g = await enregistrerDecision({ port: w.port, action: 'F', cle: pa.proposal_id.slice(0, 8), now: new Date(now.getTime() + 51 * H), actif: true });
    await executerCycle(deps(w, new Date(now.getTime() + 52 * H), { compoMod: actif(apport()) }));
    verifie('U2 ter. GO Facebook sur la reproposition « #apport: » : recontrôle complet passé, une publication Facebook, X non publié sans son GO', g.issue === 'enregistree' && w.ledger.filter((l) => l.canal === 'facebook').length === 1 && !w.ledger.some((l) => l.canal === 'x'),
      JSON.stringify([g.issue, w.ledger.map((l) => [l.event_key, l.canal, l.etat]), w.props.map((p) => [p.event_key, p.resolution])]));
  }
  // U2 bis. Même apport, mais textes inchangés : jamais reproposé à l'identique.
  w = await expiree(actif());
  r = await executerCycle(deps(w, new Date(now.getTime() + 50 * H), { compoMod: actif(apport()) }));
  verifie('U2 bis. apport sans effet sur les textes : jamais reproposé à l’identique', w.props.length === 1 && /ne change pas les textes/.test(motif(r)), motif(r));
  // U7 / U8 (arbitrage du 31/12) : l'apport est un NOUVEL ÉLÉMENT APPROUVÉ de la fiche, jamais une source de plus. Fiche 0146 approuvée, modifiée puis ré-approuvée.
  const fiche = (mod) => (compo) => {
    compo.unEvenement = true;
    const x = JSON.parse(JSON.stringify(compo.dossierFiche(NOUVELLE.id)));
    mod(x.d);
    const dfa = compo.dossierFiche;
    compo.dossierFiche = (k, ...a) => (k === NOUVELLE.id ? x : dfa(k, ...a));
    compo.ev.fiches_approuvees[NOUVELLE.id] = { hash: hashDossier(x.d) };
  };
  const lu14 = (url, media = 'Exemple') => ({ url, media, publie_le: '2026-11-14', acces: 'libre' });
  w = await expiree(actif());
  w.props[0].texte_facebook = 'ancien'; w.props[0].texte_x = 'ancien';
  r = await executerCycle(deps(w, new Date(now.getTime() + 50 * H), { compoMod: fiche((d) => { d.deroule[0].sources_complementaires = [...(d.deroule[0].sources_complementaires || []), lu14('https://exemple.test/reprise-u7')]; }) }));
  verifie('U7. NOUVELLE SOURCE lue du 14/11 qui ne fait que reprendre une étape connue (source complémentaire) : aucune reproposition X / Facebook', w.props.length === 1 && /aucun apport documentaire substantiel/.test(motif(r)), motif(r));
  w = await expiree(actif());
  w.props[0].texte_facebook = 'ancien'; w.props[0].texte_x = 'ancien';
  r = await executerCycle(deps(w, new Date(now.getTime() + 50 * H), { compoMod: fiche((d) => { d.deroule.push({ type: 'mesure_collectivite', date: '2026-11-13', texte: 'Selon Exemple, la ville a suspendu l’intervenant le 13 novembre.', source: lu14('https://exemple.test/mesure-u8') }); }) }));
  const pa8 = w.props.find((p) => /#apport:[0-9a-f]{8}$/.test(p.event_key));
  verifie('U8. NOUVEL ÉLÉMENT approuvé (mesure datée du 13/11, source lue du 14/11) dans la fenêtre : UNE reproposition « #apport: » qui nomme l’élément',
    pa8 && pa8.identite?.apport?.source?.type === 'mesure_collectivite' && /mesure_collectivite/.test(propositions(w).at(-1)?.texte ?? ''), `${motif(r)} ${JSON.stringify(w.props.map((p) => p.event_key))}`);
  // U9–U11 (contre-recette du 31/12) : REFORMULATION d'un élément connu — même date, même type ou même locuteur, autre texte, autre média, autre nature : jamais un apport.
  const lu12 = (url) => ({ url, media: 'Exemple', publie_le: '2026-11-12', acces: 'libre' });
  const proc = (date, texte, source) => ({ acteur: 'le procureur de la République', date, citations: [{ texte }], source });
  const avecParole = (d) => { d.reactions = [...(d.reactions || []), proc('2026-11-12', 'Une enquête est en cours', lu12('https://exemple.test/proc-u'))]; };
  const cycleU = async (compoMod) => { const w2 = await expiree(actif()); w2.props[0].texte_facebook = 'ancien'; w2.props[0].texte_x = 'ancien'; return { w2, r2: await executerCycle(deps(w2, new Date(now.getTime() + 50 * H), { compoMod })) }; };
  let u = await cycleU(fiche((d) => { avecParole(d); d.reactions.push(proc('2026-11-12', 'Les investigations se poursuivent', lu14('https://exemple.test/proc-u9'))); }));
  verifie('U9. PAROLE REFORMULÉE (même locuteur, même date, autre citation, autre média lu le 14/11) : aucune reproposition X / Facebook', u.w2.props.length === 1 && /aucun apport documentaire substantiel/.test(motif(u.r2)), motif(u.r2));
  u = await cycleU((compo) => { fiche((d) => { d.deroule.push({ type: 'mesure_collectivite', date: '2026-11-12', texte: 'Selon la presse, la ville a suspendu l’intervenant le 12 novembre.', source: lu12('https://exemple.test/mesure-u') }); })(compo);
    compo.ev.affaires = { ...compo.ev.affaires, [NOUVELLE.id]: [...(compo.ev.affaires?.[NOUVELLE.id] || []), { event_id: 'u10', date: '2026-11-12', type: 'suspension', statut: null, libelle: 'Selon la presse, l’agent concerné a été suspendu de ses fonctions.', realisation: 'réalisée', source: { media: 'Autre', url: 'https://exemple.test/suspension-u10', publie_le: '2026-11-14' } }] }; });
  verifie('U10. la même mesure revalidée comme ÉVÉNEMENT (autre nature, autre média lu le 14/11, même date, même famille) : aucune reproposition X / Facebook', u.w2.props.length === 1 && /aucun apport documentaire substantiel/.test(motif(u.r2)), motif(u.r2));
  u = await cycleU(fiche((d) => { avecParole(d); d.reactions.push(proc('2026-11-14', 'Une information judiciaire sera ouverte', lu14('https://exemple.test/proc-u11'))); }));
  const pa11 = u.w2.props.find((p) => /#apport:[0-9a-f]{8}$/.test(p.event_key));
  verifie('U11. témoin : le même locuteur s’exprime à une AUTRE date (14/11, source lue) : UNE reproposition « #apport: » (parole)', pa11 && pa11.identite?.apport?.source?.nature === 'parole', `${motif(u.r2)} ${JSON.stringify(u.w2.props.map((p) => p.event_key))}`);
  // U3. Apport réel mais hors de la fenêtre figée de l'événement (première proposition sur une source du 05/11 → close le 12/11).
  w = await expiree(actif());
  w.props[0].texte_facebook = 'ancien'; w.props[0].texte_x = 'ancien';
  for (const k of Object.keys(w.props[0].identite.canaux)) w.props[0].identite.canaux[k].source.publie_le = '2026-11-05';
  r = await executerCycle(deps(w, new Date(now.getTime() + 50 * H), { compoMod: actif(apport()) }));
  verifie('U3. apport HORS de la fenêtre de l’événement : silence (aucune proposition)', w.props.length === 1 && /hors de la fenêtre de l’événement/.test(motif(r)), motif(r));
  // U4. Témoin : drapeau INACTIF ⇒ règle actuelle (expiration notifiée = fin définitive pour X / Facebook, même avec un apport) — l'asymétrie que la doctrine corrige.
  w = await expiree(null);
  w.props[0].texte_facebook = 'ancien'; w.props[0].texte_x = 'ancien';
  r = await executerCycle(deps(w, new Date(now.getTime() + 50 * H), { compoMod: apport() }));
  verifie('U4. témoin drapeau inactif : comportement antérieur inchangé (aucune reproposition X / Facebook, même avec apport)', w.props.length === 1, JSON.stringify(w.props.map((p) => p.event_key)));
  // U5. Évolution judiciaire significative = NOUVEL événement : une nouvelle affaire expirée sans GO ne bloque pas le case_update de la même affaire.
  {
    const t0e = T0_DEFAUT(EVOLUTION.now);
    const we = monde({ t0: t0e, candidats: [candEvolution(t0e)] });
    we.props.push({ event_key: `new_case|${EVOLUTION.id}`, case_id: EVOLUTION.id, proposal_id: 'eeeeeeee-0000-4000-8000-000000000000', decision: 'EXPIREE', resolution: 'expiree', telegram_message_id: 9, expire_at: new Date(t0e.getTime() - H), created_at: new Date(t0e.getTime() - 50 * H), identite: { canaux: {} } });
    await executerCycle(deps(we, EVOLUTION.now, { compoMod: actif() }));
    verifie('U5. évolution judiciaire (mise en examen) après une nouvelle affaire expirée : proposée comme nouvel événement (clé distincte)', we.props.some((p) => p.event_key === `case_update|${EVOLUTION.id}|mise-en-examen` && p.telegram_message_id > 0), JSON.stringify(we.props.map((p) => p.event_key)));
  }
  // U6. GO DISTINCTS conservés sous le drapeau : GO Facebook puis GO X sur la même proposition — deux publications, chacune recontrôlée, empreintes inchangées.
  {
    const wg = monde({ t0, candidats: [candNouvelle(t0)] });
    await executerCycle(deps(wg, now, { compoMod: actif() }));
    const id = cleDe(wg);
    const g1 = await enregistrerDecision({ port: wg.port, action: 'F', cle: id, now: new Date(now.getTime() + H), actif: true });
    await executerCycle(deps(wg, new Date(now.getTime() + 2 * H), { compoMod: actif() }));
    const g2 = await enregistrerDecision({ port: wg.port, action: 'X', cle: id, now: new Date(now.getTime() + 3 * H), actif: true });
    await executerCycle(deps(wg, new Date(now.getTime() + 4 * H), { compoMod: actif() }));
    const canaux = wg.ledger.map((l) => l.canal).sort();
    verifie('U6. GO Facebook puis GO X sous le drapeau : deux GO enregistrés, deux publications distinctes, aucune autre proposition', g1.issue === 'enregistree' && g2.issue === 'enregistree' && JSON.stringify(canaux) === '["facebook","x"]' && wg.props.length === 1,
      JSON.stringify([g1.issue, g2.issue, canaux, wg.props.map((p) => [p.event_key, p.decision, p.canaux_autorises])]));
  }
}

console.log(ko ? `\n❌ ${ko} vérification(s) en échec` : '\n✅ relais social REVIEW : anti-backfill, GO, retraits, coupe-circuit et absence de contournement démontrés');
process.exit(ko ? 1 : 0);
