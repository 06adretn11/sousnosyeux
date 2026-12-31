#!/usr/bin/env node
// =====================================================================
// scripts/telegram-v0.mjs — SNY Telegram V0
//
//   node scripts/telegram-v0.mjs info <cle>       message INFORMATION, sans bouton
//   node scripts/telegram-v0.mjs decision <cle>  message DECISION, 3 boutons
//   node scripts/telegram-v0.mjs poll [secondes]  reçoit les clics (long polling)
//   node scripts/telegram-v0.mjs recevoir         traite UNE fois les clics en attente (CI) ; journalise chaque passage et chaque clic
//   node scripts/telegram-v0.mjs test-clic        envoie un bouton de TEST (aucune donnée éditoriale) ; son clic est retrouvé par « diagnostic »
//   node scripts/telegram-v0.mjs diagnostic       bot, webhook, clics en attente chez Telegram, dernières lignes du journal (lecture seule)
//
// <cle> = préfixe hexadécimal de proposal_id (8 caractères).
// Secrets lus dans .env.local : TELEGRAM_BOT_TOKEN, TELEGRAM_ALLOWED_USER_ID.
// Le token n'est jamais affiché ni journalisé (il fait partie de l'URL de l'API :
// aucune erreur réseau n'est donc relayée telle quelle).
// VALIDATE n'écrit que state_proposals.decision. Aucune publication, ici ni ailleurs.
// =====================================================================
import { readFileSync } from 'node:fs';
import { connecter } from './lib/neon.mjs';
import { hashMatiere, CHEMIN_MATIERE } from './lib/hub-publication.mjs';
import { dossierFiche, hashDossier } from './lib/fiche-page.mjs';
import { messageDecision, boutons, modeCreation, messageEnrichissement, avertissementSource } from './lib/discovery-messages.mjs';
import { VERS_DB, NC_VERS_DB, ACTION_NC, ESSAIS_MAX, ESSAIS_ALERTE, decoderCallback, boutonValable, schemaBoucle, journaliser, essaisDe, dernierAConfirmer, suiteClicNouvelle, accuseVersion } from './lib/telegram-clics.mjs';
import { evenementDejaValide } from './lib/routage-veille.mjs';
import { detecterInstitutionnel, planReactions, moisFr, faitsStructures } from './lib/evenement-institutionnel.mjs';
import { dejaPublie } from './lib/fait-deja-publie.mjs';
import { detecterActesProcéduraux, faitDeInstitutionnel } from './lib/acte-procedural.mjs';
import { signauxNonRetenus } from './lib/signaux-actes.mjs';
import { memeFait } from './lib/nouveaute.mjs';
import { pagesSiValide, pagesParFait } from './lib/destinations.mjs';
import { dossiersPublies } from './lib/qualification-hubs.mjs';
import { porteeRelais, evolutionSignificative } from './lib/diffusion-sociale.mjs';
import { portNeon } from './lib/relais-social-db.mjs';
import { enregistrerDecision, verifierActivation, ACTIONS_SOCIALES } from './lib/relais-social.mjs';
import { apercuInformation, aSolliciter, complementDecision } from './lib/sources-suivies.mjs';
import { envoyerPistes, chargerDecisionsPistes } from './lib/pistes-a-qualifier.mjs';
import { traiterContributions, enregistrerDecisionContribution, activation } from './lib/contributions.mjs';
import { chargerReferentiel, chargerFiches, chargerInstructions, chargerActivation, chargerMagasin, chargerComptes } from './lib/contributions-disque.mjs';
import { rechercherBing } from './lib/preuve-claim.mjs';
import { defautsStructurels } from './lib/appliquer-contrat.mjs';
import { defautsChronologie, appliquerRelectures } from './lib/chronologie.mjs';
import { holdsPour } from './lib/holds.mjs';
import { appliquerPassage } from './lib/instruction-dossier.mjs';
import { ETABLIT } from './lib/pont-etat.mjs';

// Relectures documentées de datation (data/chronologie-reperes.json) : même table que la QA et la promotion, pour juger AVANT envoi si une version serait refusée.
const TABLE_REPERES = JSON.parse(readFileSync(new URL('../data/chronologie-reperes.json', import.meta.url), 'utf8'));


const { sql } = connecter(); // charge aussi .env.local dans process.env
const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const ALLOWED = Number(process.env.TELEGRAM_ALLOWED_USER_ID);
if (!TOKEN || !Number.isInteger(ALLOWED)) {
  console.error('TELEGRAM_BOT_TOKEN / TELEGRAM_ALLOWED_USER_ID manquants dans .env.local');
  process.exit(1);
}

async function tg(method, body = {}) {
  let r;
  try {
    r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(`Telegram ${method} : erreur réseau`);
  }
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(`Telegram ${method} : ${j.description || r.status}`);
  return j.result;
}

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const jour = (d) => (d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }) : 'date inconnue');
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

async function charger(cle) {
  if (!/^[0-9a-f]{8}$/.test(cle || '')) throw new Error('clé attendue : 8 caractères hexadécimaux');
  const r = await sql`
    select p.proposal_id, p.case_id, p.statut_avant::text avant, p.statut_propose::text apres,
           p.event_date::text ed, c.statut_judiciaire::text courant,
           p.analysis_action, p.facts, p.decision::text decision, p.payload->>'rattachement' rat, p.payload->>'note_limite' limite, p.payload->'declaration' decl, p.payload->>'_claim' claim, p.payload->'muse' muse,
           c.etablissement, c.commune, a.media, a.publication_date, a.publication_date::text pd, a.url
      from state_proposals p
      join cases c using (case_id)
      left join articles a using (article_id)
     where p.proposal_id::text like ${cle + '%'}`;
  if (r.length !== 1) throw new Error(`clé ${cle} : ${r.length} proposition(s) trouvée(s)`);
  return r[0];
}

const citation = (p) => {
  const f = Array.isArray(p.facts) ? p.facts.find((x) => x?.evidence?.length) : null;
  return f ? cut(String(f.evidence[0]).replace(/\s+/g, ' '), 220) : null;
};

// Contrat V0.1 : une preuve affichée sous un bouton doit établir l'ÉVÉNEMENT
// qui justifie l'état proposé, pas seulement les faits allégués.
// (POC-08 : la 1re citation décrivait le viol allégué, l'enquête n'était que dans la 4e.)
// Table unique (lib/pont-etat.mjs) : le pont fiche → carte choisit sa citation avec la MÊME règle que celle qui l'affiche sous le bouton.
/** La citation (parmi toutes celles des faits) qui établit statut_propose, ou null. */
function preuveDe(p) {
  const re = ETABLIT[p.apres];
  if (!re || !Array.isArray(p.facts)) return null;
  for (const f of p.facts) {
    if (f?.resulting_state && f.resulting_state !== p.apres) continue;
    const e = (f?.evidence || []).find((s) => re.test(s));
    if (e) return cut(String(e).replace(/\s+/g, ' '), 320);
  }
  return null;
}
const entete = (p) =>
  `<b>${esc(p.etablissement)}</b> — ${esc(p.commune)}\n${esc(p.media || 'source inconnue')} · ${jour(p.publication_date)}` +
  (/^https?:\/\//.test(p.url || '') ? `\n<a href="${esc(p.url).replace(/"/g, '&quot;')}">Ouvrir l’article</a>` : '');

let dernierAvecBoutons = false;
async function envoyer(text, reply_markup) {
  dernierAvecBoutons = !!reply_markup;
  if (process.env.SNY_DRY) { console.log((reply_markup ? '[BOUTONS] ' : '[sans bouton] ') + text + '\n'); return null; }
  const m = await tg('sendMessage', { chat_id: ALLOWED, text, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup });
  console.log(`envoyé (message_id ${m.message_id})`);
  return m.message_id;
}

async function info(cle) {
  const p = await charger(cle);
  const q = citation(p);
  // Publication d'un organisme suivi (maintenance-cycle --sources-suivies) : information sans bouton, texte commun avec l'aperçu des essais.
  if (p.decl) return envoyer(apercuInformation({ etablissement: p.etablissement, commune: p.commune, media: p.media, publication_date: p.publication_date, url: p.url,
    avant: p.avant, citation: q, limite: p.limite, emetteur: p.decl.emetteur, aConfirmer: p.decl.rattachement_a_confirmer === true }));
  const corps = p.analysis_action === 'STATE_CHANGE'
    ? `Évolution évoquée, mais la source ne l’établit pas assez : aucun changement proposé (état : ${esc(p.avant)}).`
    : `Nouvel article traité.\nAucun changement de la fiche (état : ${esc(p.avant)}).`;
  const doute = avertissementSource(p.rat);
  return envoyer(`🔄 <b>MAINTENANCE</b> · 📰 ${entete(p)}\n\n${corps}` + (q ? `\n\n« ${esc(q)} »` : '') + (doute ? `\n\n${doute}` : '') + (p.limite ? `\n\nLimite : ${esc(p.limite)}` : ''));
}

const boutonsEtat = (k) => ({
  inline_keyboard: [[
    { text: '✅ VALIDATE', callback_data: `sny:VALIDATE:${k}` },
    { text: '🟡 REVIEW', callback_data: `sny:REVIEW:${k}` },
    { text: '⛔ REJECT', callback_data: `sny:REJECT:${k}` },
  ]],
});

const JOUR = 864e5;
/** Deux propositions (même affaire, même état cible) rapportent-elles le MÊME fait ? Date écrite égale, ou publications à ≤ 3 jours quand une date manque. */
function memeFaitSoumis(p, q) {
  if (p.ed && q.ed) return p.ed === q.ed;
  const proche = (pub, ed) => pub && ed && Date.parse(pub) - Date.parse(ed) >= 0 && Date.parse(pub) - Date.parse(ed) <= 3 * JOUR;
  if (p.ed && !q.ed) return proche(q.pd, p.ed);
  if (!p.ed && q.ed) return proche(p.pd, q.ed);
  return !!(p.pd && q.pd && Math.abs(Date.parse(p.pd) - Date.parse(q.pd)) <= 3 * JOUR);
}

/**
 * Un même FAIT rapporté par deux articles ne se décide qu'UNE fois. Cas réel (09/10/2026, FR-2026-0004) : la condamnation du
 * 15/09 était déjà consignée, et deux nouveaux articles « de mardi » ont chacun déclenché une demande d'arbitrage.
 * Lève une erreur (la proposition est alors écartée du flux, sans message) si le fait est déjà consigné ou déjà soumis.
 */
async function verifierFaitInedit(p) {
  const evs = await sql`select case_id, event_type::text event_type, event_date::text event_date, statut_apres::text statut_apres
                          from case_events where case_id = ${p.case_id}`;
  const deja = evenementDejaValide(evs, p.case_id, p.apres, p.ed, p.pd);
  if (deja) throw new Error(`fait déjà consigné (${deja.event_type} du ${String(deja.event_date).slice(0, 10)}) : aucune nouvelle demande d’arbitrage`);
  const soeurs = await sql`
    select left(q.proposal_id::text, 8) k, q.event_date::text ed, a.publication_date::text pd
      from state_proposals q left join articles a on a.article_id = q.article_id
     where q.case_id = ${p.case_id} and q.statut_propose = ${p.apres}::statut_judiciaire and q.proposal_id <> ${p.proposal_id}
       and q.decision is null and q.payload->'ecartee' is null
       and exists (select 1 from telegram_envois t where t.kind = 'decision' and t.cle = q.proposal_id::text)`;
  const meme = soeurs.find((q) => memeFaitSoumis(p, q));
  if (meme) throw new Error(`même fait déjà soumis à décision (${meme.k}) : une seule demande d’arbitrage`);
}

async function decision(cle) {
  const p = await charger(cle);
  if (p.decision) throw new Error(`déjà décidée (${p.decision}) — rien envoyé`);
  if (p.avant !== p.courant) throw new Error(`proposition périmée (fiche : ${p.courant}, proposition partie de : ${p.avant}) — rien envoyé`);
  await verifierFaitInedit(p);
  // Un VALIDATE doit pouvoir s'APPLIQUER : une proposition d'état que le contrat d'application refuse structurellement (type d'événement non admis pour l'état, plusieurs faits…)
  // n'est jamais soumise — un bouton qui ne peut rien appliquer fait perdre du temps (constaté le 27/11 : PARIS-006 « suspension » pour « enquête », POC-05 « voie de recours » après relaxe).
  const structurels = defautsStructurels({ aa: 'STATE_CHANGE', ap: p.apres, av: p.avant, facts: p.facts, ed: p.ed, case_id: p.case_id });
  if (structurels.length) throw new Error(`non applicable automatiquement (${structurels.join(' ; ')}) — rien envoyé, à traiter hors Telegram`);
  const q = preuveDe(p);
  if (!q) {
    // Preuve insuffisante pour un changement d'état : l'article reste dans le flux, sans bouton.
    console.log('preuve ne suffisant pas à établir ' + p.apres + ' → message INFORMATION, pas de bouton');
    return info(cle);
  }
  // Fait rapporté sans jour (« en juin 2026 ») dans un article PLUS RÉCENT : la période est dite, pas la date de l'article.
  const periode = moisFr(p.facts?.find?.((f) => f?.resulting_state === p.apres && f.event_period)?.event_period);
  const quand = !p.ed && periode ? `\n<i>Fait rapporté comme intervenu en ${esc(periode)} (jour non précisé) — l’article du ${jour(p.publication_date)} le rappelle.</i>` : '';
  return envoyer(
    `🔄 <b>MAINTENANCE</b> · ⚖️ ${entete(p)}\n\nNOUVELLE ÉVOLUTION\n${esc(p.avant)} → <b>${esc(p.apres)}</b>${quand}` +
      `\n\nPreuve :\n« ${esc(q)} »` + (p.limite ? `\n\nLimite : ${esc(p.limite)}` : '') +
      `\n\nSNY a besoin de ta validation.` + (evolutionSignificative(p.avant, p.apres) && porteeRelais('case_update') ? `\n${porteeRelais('case_update')}` : ''),
    boutonsEtat(cle),
  );
}

// --- événement institutionnel (hors état judiciaire) -------------------
const citationsDe = (p) => (Array.isArray(p.facts) ? p.facts.flatMap((f) => f?.evidence || []) : []);

/**
 * ENRICHISSEMENT PROPOSÉ — informations extraites d'un article entier (proposition « +reactions » : faits structurés avec leur PORTÉE).
 * UNE décision par proposition : VALIDATE conserve l'information en mémoire (state_proposals, + case_events pour une portée affaire /
 * établissement, que project-evenements projette vers fiche et Hub) ; REVIEW / REJECT n'écrivent rien. Aucune mise à jour publique n'est
 * promise : elle dépend de l'existence de la surface. Les informations déjà validées ou déjà consignées ne sont JAMAIS redemandées.
 */
async function decisionReactions(cle, p, faits) {
  const connus = await sql`select event_type::text event_type, event_date::text event_date, null::text event_period, libelle_public from case_events where case_id = ${p.case_id} and libelle_public is not null
                           union all select f.fait->>'event_type', f.fait->>'event_date', f.fait->>'event_period', f.fait->>'libelle_public' from state_proposals q cross join lateral jsonb_array_elements(q.facts) f(fait)
                            where q.case_id = ${p.case_id} and q.decision = 'ACCEPT' and q.proposal_id <> ${p.proposal_id}`;
  const plan = planReactions(faits, connus);
  // Un fait que la FICHE PUBLIÉE porte déjà n'est pas une information à décider (Rots, 20/11/2026) : au plus, une source à rattacher.
  const dossier = dossierFiche(p.case_id)?.d ?? null;
  const publies = plan.neufs.map((f) => ({ f, pub: dejaPublie(dossier, f, p.url) })).filter((x) => x.pub);
  const neufs = plan.neufs.filter((f) => !publies.some((x) => x.f === f));
  const propres = plan.propres.filter((f) => neufs.includes(f)), territoire = plan.territoire.filter((f) => neufs.includes(f));
  if (!neufs.length && publies.length) return rattachementSeul(p, publies[0].pub);
  if (!neufs.length) throw new Error('informations déjà consignées ou validées pour cette affaire : aucune nouvelle demande');
  // Une même information déjà soumise à décision (autre article, même libellé) : une seule demande.
  const soeurs = await sql`
    select q.facts from state_proposals q
     where q.case_id = ${p.case_id} and q.proposal_id <> ${p.proposal_id} and q.decision is null and q.analysis_action = 'ENRICHMENT'
       and exists (select 1 from telegram_envois t where t.kind = 'decision' and t.cle = q.proposal_id::text)`;
  // Déduplication au niveau du FAIT (libellé + dates non contradictoires), pas du couple libellé|date exact : « appel formé » sans date et le même daté du 18/11 sont un seul fait.
  const dejaSoumis = soeurs.flatMap((q) => (Array.isArray(q.facts) ? q.facts : []));
  // Un fait déjà soumis par une autre demande ouverte n'est pas redemandé, même quand d'autres faits de cette proposition restent à décider.
  const montres = neufs.filter((f) => !dejaSoumis.some((s) => memeFait(f, s)));
  if (!montres.length) throw new Error('même information déjà soumise à décision : une seule demande');
  const propresMontres = propres.filter((f) => montres.includes(f));
  // FAITS MONTRÉS = FAITS ÉCRITS (revue du 23/11/2026). Une proposition dont les faits sont des actes procéduraux détectés sur ses citations est GELÉE à ce qui est montré :
  // `facts` devient la liste structurée des faits proposés (avec leur citation littérale). appliquer-decisions écrit exactement ceux-là, jamais une re-détection recalculée
  // sur une mémoire ou un état qui ont pu changer entre l'envoi et le clic. Idempotent : une proposition déjà structurée n'est pas réécrite.
  if (!process.env.SNY_DRY && montres.some((f) => f.nature === 'acte_procédural') && !faitsStructures(p.facts).length)
    await sql`update state_proposals set facts = ${JSON.stringify(montres)}::jsonb where proposal_id = ${p.proposal_id} and decision is null`;
  const complement = await complementDeclaration(p);
  const pv = pagesSiValidee(p.case_id, montres);   // { flat, parFait } ou null : les pages sont dites FAIT PAR FAIT (chaque fait a sa portée, donc sa destination)
  return envoyer(messageEnrichissement({ ...p, publication_date: p.pd }, montres, !propresMontres.length, pv?.flat ?? null, pv?.parFait ?? null) + complement, boutonsEtat(cle)); // `pd` = date AAAA-MM-JJ (texte), jamais l objet Date
}
/** Publication d'organisme suivi : ce que la proposition ne dit pas d'elle-même (attribution, rattachement, dates) + le lien de continuité avec l'information déjà envoyée. */
async function complementDeclaration(p) {
  if (!p.decl) return '';
  const [prec] = await sql`select sent_at from telegram_envois where kind = 'info' and cle = ${p.proposal_id} and message_id is not null`;
  return complementDecision({ decl: p.decl, limite: p.limite, publication_date: p.pd, proposal_id: p.proposal_id, information_envoyee_le: prec?.sent_at ?? null });
}
// Pages publiques concernées SI la proposition est validée : même calcul que project-evenements (destinationsDe), sur l'artefact public du dépôt.
// Fichiers illisibles → null : le message garde sa formulation générique (rien n'est deviné).
function pagesSiValidee(case_id, neufs) {
  try {
    const lire = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
    const lireSi = (f) => { try { return lire(f); } catch { return null; } };
    const cases = lire('data/cases.json').cases, ev = lire('data/evenements.json');
    const slugs = ['paris-11e', 'bordeaux-gironde', 'hautes-alpes', 'landes', ...Object.keys(ev.hubs_approuves ?? {})];
    const reponses = (s) => (lireSi(`data/hub-approuve/${s}.json`) ?? lire(CHEMIN_MATIERE(s))).reponses ?? [];
    const hubs = Object.fromEntries(slugs.map((s) => [s, { publie: true, groupes: reponses(s).map((g) => g.titre), items: Object.fromEntries(reponses(s).map((g) => [g.titre, g.items])) }]));
    const ctx = { publiques: new Set(cases.map((c) => c.case_id)), holds: holdsPour(['fiche', 'hub']),
      approuvees: new Set(Object.keys(ev.fiches_approuvees ?? {})), cases: new Map(cases.map((c) => [c.case_id, { commune: c.commune, departement: c.departement, etablissement: c.etablissement }])), hubs,
      dossiers: dossiersPublies(lireSi) };   // dossier éditorial publié : une information pertinente y est PROPOSÉE (mise à jour rédigée), jamais insérée
    const faits = neufs.map((f) => ({ case_id, nature: f.nature || 'mesure', portee: f.portee || 'établissement', territoire: f.territoire || null, territoires: f.territoires || null, date: f.event_date || null }));
    const site = process.env.SNY_SITE_URL || 'https://sousnosyeux.org';
    return { flat: pagesSiValide(faits, ctx, site), parFait: pagesParFait(faits, ctx, site) };
  } catch { return null; }
}
/**
 * Le fait proposé figure DÉJÀ dans la fiche publiée : rien à décider, aucune information à ajouter.
 *   · l'article est déjà référencé par la fiche → aucun message ;
 *   · sinon → un message d'INFORMATION sans bouton : il reste seulement à rattacher la source (aucune écriture, aucun VALIDATE).
 */
function rattachementSeul(p, { sourceDejaRattachee }) {
  if (sourceDejaRattachee) throw new Error('fait déjà publié dans la fiche et article déjà référencé : aucun message');
  return envoyer(
    `🔄 <b>MAINTENANCE</b> · 📎 ${entete(p)}

SOURCE À RATTACHER
Cette information figure déjà dans la fiche publiée ; l’article n’y est pas encore référencé.` +
      `
Aucune information ajoutée, aucun changement d’état (état : ${esc(p.courant)}).`,
  );
}
async function decisionInstitutionnelle(cle) {
  const p = await charger(cle);
  if (p.decision) throw new Error(`déjà décidée (${p.decision}) — rien envoyé`);
  const structures = faitsStructures(p.facts);
  // HOLD : aucune écriture automatique n'est possible pour un fait PROPRE à l'affaire (appliquer-decisions la refuse). Une demande de décision serait sans effet : elle n'est pas envoyée, son motif
  // est consigné avec la proposition (payload.ecartee). Un fait de TERRITOIRE suit sa propre portée (destinations.mjs) et reste proposable.
  let holds = new Set();
  holds = holdsPour('etat');   // D3 : HOLD limité à sa matière (fichier absent : aucun HOLD)
  if (holds.has(p.case_id) && !(structures.length && structures.every((f) => f.portee === 'territoire'))) throw new Error('affaire sous HOLD : aucune écriture automatique possible, demande non envoyée');
  if (p.rat === 'OK' && structures.length) return decisionReactions(cle, p, structures);
  const inst = p.rat === 'OK' ? detecterInstitutionnel(citationsDe(p)) : null;
  // ACTES PROCÉDURAUX sans changement de statut (garde à vue, présenté au juge sans mise en examen, appel, détention, remise en liberté, audience annoncée) :
  // un fait judiciaire nouveau est une proposition ARBITRABLE (VALIDATE → case_events), jamais « source seule » (audit du 21/11/2026, FR-2026-0133).
  // Le circuit est celui des faits structurés : dédoublonnage au niveau du FAIT (planReactions), fiche déjà à jour, même fait déjà soumis.
  const memoire = p.rat === 'OK' ? await sql`select event_type::text event_type, event_date::text event_date, null::text event_period, libelle_public from case_events where case_id = ${p.case_id} and libelle_public is not null` : [];
  // Établissements voisins (même commune) : une citation qui ne nomme que l'un d'eux parle d'une autre procédure (article à plusieurs écoles) — jamais attribuée à cette affaire.
  const voisins = p.rat === 'OK' && p.commune ? await sql`select etablissement from cases where commune = ${p.commune} and case_id <> ${p.case_id} and etablissement is not null` : [];
  const proc = p.rat === 'OK' ? detecterActesProcéduraux(citationsDe(p), { pubDate: p.pd, courant: p.courant, memoire, etablissements: { propre: p.etablissement, autres: voisins.map((v) => v.etablissement) } }) : [];
  if (proc.length) return decisionReactions(cle, p, [...proc, ...(inst ? [faitDeInstitutionnel(inst, p.ed)] : [])]);
  // Aucun fait nouveau à décider (nouvelle source, rappel, rejeu) : AUCUN message — jamais un clic ni une information inutile.
  if (!inst) throw new Error('aucune information nouvelle à décider (source seule) : aucun message');
  const [deja] = await sql`select 1 x from case_events where case_id = ${p.case_id} and libelle_public = ${inst.libelle_public} limit 1`;
  if (deja) throw new Error('mesure déjà consignée pour cette affaire : aucune nouvelle demande');
  const pub = dejaPublie(dossierFiche(p.case_id)?.d ?? null, { ...inst, event_date: p.ed }, p.url);
  if (pub) return rattachementSeul(p, pub);
  const soeurs = await sql`
    select q.facts from state_proposals q
     where q.case_id = ${p.case_id} and q.proposal_id <> ${p.proposal_id} and q.decision is null and q.analysis_action = 'ENRICHMENT'
       and exists (select 1 from telegram_envois t where t.kind = 'decision' and t.cle = q.proposal_id::text)`;
  if (soeurs.some((q) => detecterInstitutionnel(citationsDe(q))?.libelle_public === inst.libelle_public)) throw new Error('même mesure déjà soumise à décision : une seule demande');
  return envoyer(
    `🔄 <b>MAINTENANCE</b> · 🏛 ${entete(p)}\n\nÉVÉNEMENT INSTITUTIONNEL\n(sans effet sur l’état judiciaire : ${esc(p.courant)})` +
      `\n<b>${esc(inst.libelle_public)}</b>\n${inst.realisation ? `Mesure ${esc(inst.realisation)}.` : 'Prise de parole attribuée (son contenu n’est pas établi).'}` +
      `\n\nPreuve :\n« ${esc(cut(inst.citation, 320))} »` +
      `\n\nSNY a besoin de ta validation.`,
    boutonsEtat(cle),
  );
}

// --- nouvelle affaire potentielle (NEW_CASE_DISCOVERY V0) ---------------
// Même mécanique que decision() : le clic n'écrit QUE la décision (CREATE → ACCEPT).
// La fiche est créée plus tard, par scripts/appliquer-nouvelles-affaires.mjs.
// Discovery : VALIDATE (nouvelle affaire) ou ATTACH (rapprochement) → ACCEPT ; CREATE = ancien nom de VALIDATE, accepté
// pour ne casser aucun bouton déjà envoyé. Un bouton positif n'est valable que pour ce que SON message proposait
// (telegram-clics.mjs : boutonValable) ; le CHOIX (ATTACH | CREATE) est enregistré dans `action`.

async function nouvelle(cle) {
  if (!/^[0-9a-f]{8}$/.test(cle || '')) throw new Error('clé attendue : 8 caractères hexadécimaux');
  const r = await sql`select proposal_id::text pid, payload, decision::text decision, recommendation
                        from new_case_proposals where proposal_id::text like ${cle + '%'}`;
  if (r.length !== 1) throw new Error(`clé ${cle} : ${r.length} proposition(s) trouvée(s)`);
  if (r[0].decision) throw new Error(`déjà décidée (${r[0].decision}) — rien envoyé`);
  const k = r[0].pid.slice(0, 8);
  // Fail closed : un message qui offre RAPPROCHER et CRÉER exige la colonne `action` (migration 019). Sans elle, le choix
  // de l'humain ne pourrait pas être enregistré fidèlement : on n'envoie pas.
  if (r[0].payload?.attach && !(await schemaBoucle(sql)).action) {
    throw new Error('migration 019 non appliquée : message comparatif (RAPPROCHER / CRÉER) non envoyé');
  }
  // Proposition de FICHE : jamais envoyée pour une affaire qui n'est pas (ou plus) publique ; l'enregistrement du choix exige `action`.
  // Proposition de HUB : l'enregistrement du choix exige `action` ; le bouton prépare un brouillon, il ne publie rien.
  // Mise à jour d'un DOSSIER : jamais envoyée si le dossier n'est plus publié, si le passage y figure déjà, ou si sa section (existante) a disparu.
  if (r[0].payload?.dossier_maj) {
    const x = r[0].payload.dossier_maj;
    let de = null; try { de = JSON.parse(readFileSync(new URL(`../data/hub-matiere/${x.slug}.json`, import.meta.url), 'utf8')).dossier_editorial; } catch { /* dossier absent */ }
    if (de?.statut !== 'publie') throw new Error('proposition de dossier périmée (le dossier n’est pas publié) — rien envoyé');
    const ap = appliquerPassage(de, x);
    if (ap.deja) throw new Error('proposition de dossier périmée (le passage figure déjà dans le dossier) — rien envoyé');
    if (!ap.de) throw new Error(`proposition de dossier périmée (${ap.motif}) — rien envoyé`);
    if (!(await schemaBoucle(sql)).action) throw new Error('migration 019 non appliquée : proposition de dossier non envoyée');
  } else
  if (r[0].payload?.opportunite) {
    if (!(await schemaBoucle(sql)).action) throw new Error('migration 019 non appliquée : opportunité non envoyée');
  } else
  if (r[0].payload?.hub_publication) {
    // Publication d'un Hub : jamais proposée pour une matière qui n'est plus celle de l'aperçu (empreinte) — sinon un GO porterait sur un contenu non vu.
    const h = r[0].payload.hub_publication;
    let courante = null;
    try { courante = hashMatiere(JSON.parse(readFileSync(new URL(`../${CHEMIN_MATIERE(h.slug)}`, import.meta.url), 'utf8'))); } catch { /* matière absente */ }
    if (courante !== h.hash) throw new Error('proposition de publication de Hub périmée (la matière a changé depuis l’aperçu) — rien envoyé');
    if (!(await schemaBoucle(sql)).action) throw new Error('migration 019 non appliquée : proposition de publication de Hub non envoyée');
  } else
  if (r[0].payload?.hub) {
    if (!(await schemaBoucle(sql)).action) throw new Error('migration 019 non appliquée : proposition de Hub non envoyée');
  } else
  if (r[0].payload?.page) {
    const [cc] = await sql`select publication_status::text ps from cases where case_id = ${r[0].payload.page.case_id}`;
    if (cc?.ps !== 'publiée') throw new Error('proposition de fiche périmée (l’affaire n’est pas publique) — rien envoyé');
    // Mise à jour d'une fiche déjà publiée : jamais proposée si la version publique n'est plus celle sur laquelle elle a été construite (elle écraserait une version plus récente sans la contenir).
    const base = r[0].payload.page.mise_a_jour?.precedent_hash;
    const courant = dossierFiche(r[0].payload.page.case_id);
    if (base && (!courant || hashDossier(courant.d) !== base)) throw new Error('proposition de mise à jour périmée (la version publique a changé depuis sa génération) — rien envoyé');
    // Fiche INDIVIDUELLE à créer alors que la page existe déjà (approuvée par ailleurs) : demande périmée.
    if (!r[0].payload.page.mise_a_jour && dossierFiche(r[0].payload.page.case_id)) throw new Error('proposition de création périmée (la fiche individuelle existe déjà) — rien envoyé');
    // Plusieurs mises à jour construites sur la MÊME version de départ se concurrencent (valider l'une périme l'autre) : une seule demande à la fois.
    if (base) {
      const [conc] = await sql`select left(proposal_id::text, 8) k from new_case_proposals where decision is null and proposal_id::text <> ${r[0].pid}
        and payload->'page'->>'case_id' = ${r[0].payload.page.case_id} and payload->'page'->'mise_a_jour'->>'precedent_hash' = ${base}
        and exists (select 1 from telegram_envois t where t.cle = new_case_proposals.proposal_id::text and t.message_id is not null)`;
      if (conc) throw new Error(`mise à jour concurrente déjà soumise (${conc.k}) : une seule demande par version de départ — rien envoyé`);
    }
    // Version dont la chronologie serait refusée à la promotion (défaut de date mal lue, tri…) : jamais soumise. Une parole SANS date établie n'en est pas un (« Date non établie »).
    const defCh = r[0].payload.page.dossier ? defautsChronologie(appliquerRelectures(r[0].payload.page.case_id, r[0].payload.page.dossier, TABLE_REPERES)) : [];
    if (defCh.length) throw new Error(`chronologie incohérente (${defCh.join(' ; ')}) : la promotion serait refusée — rien envoyé`);
    if (!(await schemaBoucle(sql)).action) throw new Error('migration 019 non appliquée : proposition de fiche non envoyée');
  } else
  // Proposition de PUBLICATION : jamais envoyée pour une affaire qui n'est plus candidate (déjà publiée, retirée) ; l'enregistrement du choix exige `action`.
  if (r[0].payload?.publication) {
    const [cc] = await sql`select publication_status::text ps from cases where case_id = ${r[0].payload.publication.case_id}`;
    if (cc?.ps !== 'candidate') throw new Error('proposition de publication périmée (l’affaire n’est plus candidate) — rien envoyé');
    if (!(await schemaBoucle(sql)).action) throw new Error('migration 019 non appliquée : proposition de publication non envoyée');
  } else if (modeCreation(r[0].recommendation, r[0].payload || {}) === 'PENDING' && !(await schemaBoucle(sql)).pending) {
    throw new Error('migration 020 non appliquée : bouton « CRÉER (preuves à compléter) » indisponible, message non envoyé');
  }
  const mid = await envoyer(messageDecision(r[0].payload, r[0].recommendation), boutons(r[0].recommendation, k, r[0].payload));
  if (!process.env.SNY_DRY) await sql`insert into telegram_envois (kind, cle, message_id) values ('decision', ${r[0].pid}, ${mid}) on conflict do nothing`;
  return mid;
}

// notifierNouvelles : envoie, une seule fois, les propositions Discovery pas encore décidées. Aucun envoi s'il n'y en a pas.
async function notifierNouvelles(max = 5) {
  const rows = await sql`
    select left(p.proposal_id::text, 8) k from new_case_proposals p
     where p.decision is null and not exists (select 1 from telegram_envois t where t.cle = p.proposal_id::text)
     order by p.created_at`;
  let envoyes = 0;
  for (const r of rows) {
    if (envoyes >= max) break;
    try { await nouvelle(r.k); envoyes++; } catch (e) {
      console.log(`proposition ${r.k} non envoyée : ${e.message}`);
      // Refus DÉFINITIF d'une garde d'envoi (périmée, concurrente, parole sans date) : marqueur sans message, jamais réévaluée à chaque passage. Les autres erreurs (migration, réseau) restent retentées.
      if (!process.env.SNY_DRY && /périmée|concurrente|chronologie incohérente/.test(String(e.message))) await sql`insert into telegram_envois (kind, cle) select 'info', proposal_id::text from new_case_proposals where left(proposal_id::text, 8) = ${r.k} on conflict do nothing`;
    }
  }
  console.log(`notifier-nouvelles : ${envoyes} envoyé(s), ${rows.length - envoyes} en attente (plafond ${max}/run)`);
}

/** Accusé de réception : ce qui est enregistré, ce qui vient ensuite, et ce qui ne se fait JAMAIS tout seul (publier). */
// « Décision exécutée » arrive dans un second message (appliquée / bloquée avec motif) ; la publication d'une NOUVELLE affaire reste
// soumise à ton GO. Par webhook l'application suit dans la minute ; par relève périodique, au prochain passage.
// Le texte de l'accusé d'une NOUVELLE affaire dépend de ce que le clic porte (GO de publication ou non) : lib/telegram-clics.mjs · suiteClicNouvelle.
// SUITE (Maintenance : état, enrichissement) ne parle pas de « nouvelle affaire ».
const WEBHOOK = process.env.SNY_WEBHOOK === '1';
const SUITE = WEBHOOK
  ? '\nApplication en base en cours : tu recevras « Appliqué » ou « Non appliqué » avec le motif.'
  : '\nÉtape suivante : application en base (au prochain passage).';
// Proposition de PUBLICATION : libellés et suite propres (PUBLIER = GO enregistré ; REJECT conserve l'affaire ; REVIEW ne publie rien).
const LIBELLE_PUBLICATION = { VALIDATE: 'PUBLIER (GO publication)', REVIEW: 'REVIEW (rien publié)', REJECT: 'REFUS DE PUBLIER (l’affaire est conservée)' };
const SUITE_PUBLICATION = '\nPublication en cours : tu recevras « Publié et vérifié » seulement après lecture du site servi, ou le motif si elle ne peut pas aboutir.';
// Proposition de HUB : PRÉPARER = un brouillon consultable, jamais une publication ; le lien (ou le motif) arrive dans un second message.
// Publication d'un Hub : le clic est le GO ; la suite (projection, QA, déploiement, vérification du site) est autonome ; le lien arrive APRÈS la vérification.
const LIBELLE_HUB_PUB = { VALIDATE: 'PUBLIER LE HUB (GO de publication)', REVIEW: 'REVIEW (rien publié)', REJECT: 'REFUS DE PUBLIER (le Hub n’est pas publié)' };
const SUITE_HUB_PUB = '\nPublication en cours : tu recevras « Publié et vérifié » avec le lien public seulement après lecture du site servi, ou le motif si elle ne peut pas aboutir.';
const LIBELLE_HUB = { VALIDATE: 'PRÉPARER LE HUB (brouillon, rien publié)', REVIEW: 'REVIEW (rien préparé)', REJECT: 'REFUS (aucun Hub préparé)' };
const SUITE_HUB = '\nPréparation du brouillon en cours : tu recevras le lien du dossier de revue, ou le motif si elle ne peut pas aboutir. Aucune page n’est publiée.';
const LIBELLE_ACTION = { VALIDATE: 'VALIDER', CREATE: 'CRÉER', ATTACH: 'RAPPROCHER', PENDING: 'CRÉER (preuves à compléter)', REVIEW: 'REVIEW (mis de côté, rien créé)', REJECT: 'REJETER' };

async function accuser(cb, texte) {
  // La décision est déjà en base : un accusé qui échoue (clic ancien traité en différé par le job périodique)
  // ne doit pas faire échouer le traitement.
  await tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Décision enregistrée.' }).catch(() => {});
  await tg('sendMessage', { chat_id: ALLOWED, text: texte, parse_mode: 'HTML', disable_web_page_preview: true }).catch(() => {});
}

/** @returns {Promise<string>} issue : enregistree | double_clic | introuvable | bouton_invalide */
async function clicNouvelle(cb, d, cle) {
  const [pr] = await sql`select proposal_id::text pid, payload, recommendation, decision::text decision
                           from new_case_proposals where proposal_id::text like ${cle + '%'}`;
  if (!pr) {
    // Même format de clic qu'une proposition : la clé peut être celle d'une CONTRIBUTION (lib/contributions.mjs) ou d'une de ses corrections (REVIEW).
    const c = await enregistrerDecisionContribution({ sql, action: d, cle, redigees: chargerInstructions(), comptes: chargerComptes(), active: activation(chargerActivation()) });
    if (c.message) { await tg('answerCallbackQuery', { callback_query_id: cb.id, text: c.issue === 'revue' ? 'Choisis la correction.' : 'Version corrigée envoyée.' }).catch(() => {}); const mid = await envoyer(c.message.texte, c.message.boutons); await c.apres?.(mid); return c.issue; }
    if (c.issue === 'enregistree') { await accuser(cb, `✅ <b>Décision enregistrée</b> (${cle})\n${esc(c.texte)}`); return 'enregistree'; }
    if (c.issue !== 'introuvable') { await accuser(cb, `ℹ️ ${esc(c.texte)} (${cle})`); return c.issue; }
    console.log(`clé inconnue sur ${cle} : aucune écriture`);
    await tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Proposition introuvable.' }).catch(() => {});
    return 'introuvable';
  }
  const S = await schemaBoucle(sql);
  // Avant la migration 019, seuls les boutons « historiques » existent : ATTACH sur un rapprochement, VALIDATE sur le reste.
  const valable = d === 'PENDING' && !S.pending ? false : S.action ? boutonValable(d, pr.payload) : (NC_VERS_DB[d] !== 'ACCEPT' || (pr.recommendation === 'ATTACH_EXISTING') === (d === 'ATTACH'));
  if (!valable) {
    console.log(`bouton non valable pour ce message sur ${cle} : aucune écriture`);
    await tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Action non valable pour ce message.' }).catch(() => {});
    return 'bouton_invalide';
  }
  const action = ACTION_NC[d];
  const cible = action === 'ATTACH' ? pr.payload?.attach?.case_id ?? null : null;
  const maj = S.action
    ? await sql`
        update new_case_proposals
           set decision = ${NC_VERS_DB[d]}::proposal_decision, decided_by = 'Adrien (Telegram)',
               decided_at = now(), decision_comment = ${'Bouton Telegram : ' + d}, action = ${action},
               attach_case_id = coalesce(${cible}, attach_case_id)
         where proposal_id = ${pr.pid}::uuid and decision is null
        returning decision::text`
    : await sql`
        update new_case_proposals
           set decision = ${NC_VERS_DB[d]}::proposal_decision, decided_by = 'Adrien (Telegram)',
               decided_at = now(), decision_comment = ${'Bouton Telegram : ' + d}
         where proposal_id = ${pr.pid}::uuid and decision is null
        returning decision::text`;
  if (maj.length) {
    console.log(`nouvelle affaire : décision ${d} → ${NC_VERS_DB[d]} enregistrée sur ${cle}`);
    const quoi = pr.payload?.dossier_maj ? `dossier « ${esc(pr.payload.dossier_maj.titre)} »` : pr.payload?.opportunite ? `sujet « ${esc(pr.payload.opportunite.sujet)} »`
      : pr.payload?.etablissement ? `${esc(pr.payload.etablissement)} — ${esc(pr.payload.commune)}` : esc(pr.payload?.commune || cle);
    const pub = !!pr.payload?.publication, hub = !!pr.payload?.hub, hubPub = !!pr.payload?.hub_publication;
    // Page d'une affaire DÉJÀ publique (fiche, mise à jour) ou mise à jour d'un Hub déjà publié : accusé propre (ce clic est le GO de cette version, jamais « nouvelle affaire »).
    const ver = accuseVersion(pr.payload, d);
    if (ver) { await accuser(cb, `✅ <b>Décision enregistrée : ${ver.libelle}</b>\n${quoi} (${cle})${NC_VERS_DB[d] === 'ACCEPT' ? ver.suite : ver.ecriture}`); return 'enregistree'; }
    await accuser(cb, `✅ <b>Décision enregistrée : ${(hubPub ? LIBELLE_HUB_PUB : hub ? LIBELLE_HUB : pub ? LIBELLE_PUBLICATION : LIBELLE_ACTION)[d]}</b>\n${quoi} (${cle})` + (NC_VERS_DB[d] === 'ACCEPT' ? (hubPub ? SUITE_HUB_PUB : hub ? SUITE_HUB : pub ? SUITE_PUBLICATION : suiteClicNouvelle({ action, directe: !!pr.payload?.publication_directe, webhook: WEBHOOK, publier: !!pr.payload?.attach?.publier })) : '\nAucune écriture sur les fiches.'));
    return 'enregistree';
  }
  const [cur] = await sql`select decision::text d from new_case_proposals where proposal_id = ${pr.pid}::uuid`;
  console.log(`double clic sur ${cle} : déjà ${cur?.d}, aucune écriture`);
  await tg('answerCallbackQuery', { callback_query_id: cb.id, text: `Déjà enregistrée (${cur?.d}).` }).catch(() => {});
  return 'double_clic';
}

/** Test contrôlé : prouve que Telegram → SNY fonctionne, sans toucher à aucune donnée éditoriale. */
async function testClic() {
  const nonce = [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (process.env.SNY_DRY) { console.log('[à blanc] test ' + nonce); return; }
  const m = await tg('sendMessage', {
    chat_id: ALLOWED, parse_mode: 'HTML',
    text: '🧪 <b>SNY — test de réception</b>\nAppuie sur le bouton ci-dessous. Cela ne modifie aucune affaire : il sert uniquement à vérifier que ton clic arrive jusqu’à SNY.',
    reply_markup: { inline_keyboard: [[{ text: '🧪 Je clique', callback_data: `sny:TEST:${nonce}` }]] },
  });
  await journaliser(sql, { kind: 'test_envoye', cle: nonce, resultat: 'ok', details: { message_id: m.message_id } });
  console.log(`test envoyé (réf. ${nonce}). Clique, puis : node scripts/telegram-v0.mjs recevoir  →  node scripts/telegram-v0.mjs diagnostic`);
}

/** @returns {Promise<string>} issue (journalisée par l'appelant) */
async function clic(cb, update_id = null) {
  // Contrôle utilisateur ET chat : tout autre émetteur est ignoré en silence.
  if (cb.from?.id !== ALLOWED || cb.message?.chat?.id !== ALLOWED) {
    console.log('clic ignoré : émetteur non autorisé');
    await journaliser(sql, { kind: 'clic_ignore', update_id, resultat: 'émetteur non autorisé' });
    return 'ignore';
  }
  const t = decoderCallback(cb.data);
  if (!t) { await tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Action inconnue.' }).catch(() => {}); await journaliser(sql, { kind: 'clic', update_id, resultat: 'action_inconnue' }); return 'action_inconnue'; }
  if (t.type === 'TEST') {
    await journaliser(sql, { kind: 'test_recu', update_id, cle: t.cle, resultat: 'ok' });
    await tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Test reçu.' }).catch(() => {});
    await tg('sendMessage', { chat_id: ALLOWED, text: `🧪 Test reçu (réf. ${t.cle}) : ton clic est bien arrivé jusqu’à SNY. Aucune donnée éditoriale modifiée.` }).catch(() => {});
    console.log(`test reçu (réf. ${t.cle})`);
    return 'test_recu';
  }
  let issue;
  if (t.type === 'SG') issue = await clicSocial(cb, t.action, t.cle);
  else if (t.type === 'NC') issue = await clicNouvelle(cb, t.action, t.cle);
  else issue = await clicEtat(cb, t.action, t.cle);
  await journaliser(sql, { kind: 'clic', update_id, cle: t.cle, action: t.action, resultat: issue });
  return issue;
}

/**
 * Clic du RELAIS SOCIAL (mode REVIEW) : enregistre la décision humaine sur la proposition — rien d'autre. Aucune publication ici : elle est exécutée par
 * `diffuser-social.mjs --ecrire`, qui recontrôle l'éligibilité et l'identité (texte, sources, version approuvée) avant tout appel à Buffer.
 * @returns {Promise<string>} issue : enregistree | double_clic | introuvable | bouton_invalide | expiree | inactif
 */
async function clicSocial(cb, action, cle) {
  const port = portNeon(sql);
  const now = new Date();
  const activation = verifierActivation({ env: process.env, t0Row: await port.t0(), now });
  const r = await enregistrerDecision({ port, action, cle, now, actif: activation.actif });
  const rep = (texte) => tg('answerCallbackQuery', { callback_query_id: cb.id, text: texte }).catch(() => {});
  const dit = (texte) => tg('sendMessage', { chat_id: ALLOWED, text: texte, parse_mode: 'HTML', disable_web_page_preview: true }).catch(() => {});
  const canaux = (ACTIONS_SOCIALES[action]?.canaux || []).map((k) => (k === 'x' ? 'X' : k === 'instagram' ? 'Instagram' : 'Facebook')).join(' + ');
  if (r.issue === 'enregistree') {
    console.log(`relais social : décision ${r.decision} enregistrée sur ${cle}`);
    await rep('Décision enregistrée.');
    await dit(r.decision === 'REFUS'
      ? `⛔ <b>Refusé</b> (${cle}). Aucune publication, ni maintenant ni plus tard.`
      : `✅ <b>GO social enregistré : ${canaux}</b> (${cle})\nRecontrôle (éligibilité, source, texte, visuel, version approuvée) puis programmation avec délai d’annulation : tu recevras la confirmation, ou le motif si le recontrôle bloque. Rien n’a encore été envoyé à Buffer. Les autres réseaux de ce message restent ouverts jusqu’à son expiration ; sans GO, rien n’y est publié.`);
  } else if (r.issue === 'double_clic') { console.log(`relais social : double clic sur ${cle} : aucune écriture`); await rep(`Déjà enregistrée (${r.decision ?? r.proposition?.decision}).`); }
  else if (r.issue === 'expiree') { await rep('Proposition expirée.'); await dit(`⌛ <b>Proposition expirée</b> (${cle}) : le GO arrive trop tard, rien n’est publié. Une nouvelle proposition sera faite si l’événement reste éligible.`); }
  else if (r.issue === 'inactif') { await rep('Relais social désactivé.'); await dit(`🔒 <b>Relais social désactivé</b> (coupe-circuit ou T0 non vérifié) : ton GO (${cle}) n’est PAS enregistré, rien n’est publié.`); }
  else if (r.issue === 'introuvable') await rep('Proposition introuvable.');
  else await rep('Action non valable pour ce message.');
  return r.issue;
}

/** Clic Maintenance (state_proposals). */
async function clicEtat(cb, d, cle) {
  const p = await charger(cle).catch(() => null);
  if (!p) { await tg('answerCallbackQuery', { callback_query_id: cb.id, text: 'Proposition introuvable.' }).catch(() => {}); return 'introuvable'; }
  // Idempotence : la clause « decision is null » rend le second clic sans effet.
  const maj = await sql`
    update state_proposals
       set decision = ${VERS_DB[d]}::proposal_decision, decided_by = 'Adrien (Telegram)',
           decided_at = now(), decision_comment = ${'Bouton Telegram : ' + d}
     where proposal_id = ${p.proposal_id} and decision is null
    returning decision::text`;
  if (maj.length) {
    console.log(`décision ${d} → ${VERS_DB[d]} enregistrée sur ${cle}`);
    // Fait de TERRITOIRE : l'accusé le dit par sa portée (jamais « enrichissement de l'établissement », jamais le texte d'une nouvelle affaire).
    const faits = Array.isArray(p.facts) ? p.facts.filter((f) => f?.libelle_public) : [];
    const territorial = p.analysis_action === 'ENRICHMENT' && faits.length > 0 && faits.every((f) => f.portee === 'territoire');
    if (territorial) {
      await accuser(cb, `✅ <b>Décision enregistrée : ${LIBELLE_ACTION[d]}</b>\nInformation territoriale (${esc(faits[0].territoire || 'territoire non précisé')}) : ${esc(faits[0].libelle_public)} (${cle})\nProvenance : ${esc(p.etablissement)} — aucune affaire n’est modifiée.`
        + (VERS_DB[d] === 'ACCEPT' ? '\nSi un Hub publié couvre ce territoire, l’information y sera projetée, puis vérifiée sur le site ; vous recevrez la confirmation avec le lien (sinon : conservée, aucune page modifiée).' : '\nAucune écriture.'));
      return 'enregistree';
    }
    const quoi = p.analysis_action === 'STATE_CHANGE' && p.apres ? `${p.avant} → ${p.apres}` : 'enrichissement documentaire (état judiciaire inchangé)';
    await accuser(cb, `✅ <b>Décision enregistrée : ${LIBELLE_ACTION[d]}</b>\n${esc(p.etablissement)} — ${esc(p.commune)} : ${esc(quoi)} (${cle})` + (VERS_DB[d] === 'ACCEPT' ? SUITE : '\nAucune écriture sur la fiche.'));
    return 'enregistree';
  }
  const [cur] = await sql`select decision::text d from state_proposals where proposal_id = ${p.proposal_id}`;
  console.log(`double clic sur ${cle} : déjà ${cur.d}, aucune écriture`);
  await tg('answerCallbackQuery', { callback_query_id: cb.id, text: `Déjà enregistrée (${cur.d}).` }).catch(() => {});
  return 'double_clic';
}

// --- PAQUET PAR AFFAIRE (éditeur, 23/11/2026 : « 2 maintenance sur Rots et 6 sur Baudin : il faut absolument regrouper, sinon je ne sais plus ce que je valide ») ----------------
// UN message par affaire pour les ENRICHISSEMENTS à décider : une ligne numérotée par proposition (libellé, qui / quand, source, preuve), UNE rangée de boutons par ligne.
// Chaque bouton reste celui d'UNE proposition (sny:ACTION:clé) : la décision, l'idempotence et l'accusé sont ceux du circuit existant ; rien n'est validé en bloc.
const jjmm = (d) => String(d).slice(0, 10).split('-').reverse().join('/');
// 03/12 (retours d'Adrien, F2 « une proposition compréhensible ») : une ligne « information » sans libellé public n'affichait RIEN (Soyaux : la remise en liberté
// sous contrôle judiciaire, l'appel du parquet et l'audience du 8 décembre étaient dans l'analyse, pas dans le message) ; une parole n'avait pas son contexte.
// Sans libellé : le résumé de l'analyse + la phrase de l'article qui l'étaye. Parole : la phrase de l'article qui ENTOURE la citation (à propos de quoi).
function ligneDuPaquet(i, p) {
  const faits = Array.isArray(p.facts) ? p.facts : [];
  const f = faits.find((x) => x?.libelle_public) || faits[0] || {};
  const quand = f.event_date ? jjmm(f.event_date) : f.event_period ? String(f.event_period) : `date non écrite · article du ${jour(p.publication_date)}`;
  const parole = f.nature === 'parole';
  const preuve = parole
    ? (f.parole?.phrase ?? null)
    : (f.evidence || []).find((e) => /[.!?]["»”]?\s*$/.test(String(e))) ?? (f.evidence || [])[0];
  const titre = f.libelle_public || (p.claim ? `Information (analyse) : ${p.claim}` : 'information');
  return [
    `<b>${i}. ${esc(cut(titre, 330))}</b>${f.realisation ? ` (${esc(f.realisation)})` : ''}`,
    `   ${parole ? '' : `${esc(f.acteur_nomme || f.acteur || 'acteur non précisé')} · `}${esc(quand)}`,
    ...(preuve ? [`   ${parole ? 'Contexte dans l’article : ' : ''}« ${esc(cut(String(preuve).replace(/\s+/g, ' '), 280))} »`] : []),
  ].join('\n');
}
/** @param {string[]} ks clés (8 hex) de propositions ENRICHMENT d'UNE affaire, non décidées ; les messages individuels déjà envoyés perdent leurs boutons. */
async function envoyerPaquet(ks) {
  const ps = [];
  for (const k of ks) { const p = await charger(k); if (!p.decision && p.analysis_action === 'ENRICHMENT') ps.push({ k, p }); }
  if (ps.length < 2) return [];
  if (new Set(ps.map((x) => x.p.case_id)).size !== 1) throw new Error('un paquet ne réunit que des propositions d’une même affaire');
  ps.sort((a, b) => String(a.p.url).localeCompare(String(b.p.url))); // lignes d'une même source côte à côte (tri stable)
  const p0 = ps[0].p, ids = [];
  const entetePaquet = (n) => `🔄 <b>MAINTENANCE</b> · 📦 ${n} PROPOSITIONS À DÉCIDER\n<b>${esc(p0.etablissement)}</b> — ${esc(p0.commune)} · état judiciaire inchangé (${esc(p0.courant)})\n`
    + 'Une ligne = une décision : les boutons d’une ligne ne concernent que cette ligne. VALIDATE ne publie rien immédiatement (pages concernées calculées ensuite, avec confirmation).\n';
  // Les lignes d'une même SOURCE se suivent sous UN intitulé de source (média, parution, adresse) : jamais répété ligne à ligne.
  const sourceDe = (p) => `\n📰 <b>${esc(p.media || 'source inconnue')}</b> · parue le ${jour(p.publication_date)}${/^https?:\/\//.test(p.url || '') ? `\n${esc(p.url)}` : ''}`;
  const corps = (lot) => entetePaquet(lot.length) + lot.map((y, i) => `${i === 0 || lot[i - 1].p.url !== y.p.url ? sourceDe(y.p) + '\n' : ''}\n${ligneDuPaquet(i + 1, y.p)}`).join('\n');
  // Telegram refuse plus de 4096 caractères : paquets successifs, jamais de ligne tronquée.
  const lots = []; let cur = [];
  for (const x of ps) { if (cur.length && corps([...cur, x]).length > 3800) { lots.push(cur); cur = [x]; } else cur = [...cur, x]; }
  if (cur.length) lots.push(cur);
  for (const lot of lots) {
    const clavier = { inline_keyboard: lot.map((y, i) => [
      { text: `✅ ${i + 1}`, callback_data: `sny:VALIDATE:${y.k}` }, { text: `🟡 ${i + 1}`, callback_data: `sny:REVIEW:${y.k}` }, { text: `⛔ ${i + 1}`, callback_data: `sny:REJECT:${y.k}` }]) };
    const mid = await envoyer(corps(lot), clavier);
    if (process.env.SNY_DRY) continue;
    for (const y of lot) {
      const pid = String(y.p.proposal_id);
      const avant = await sql`select message_id from telegram_envois where cle = ${pid} and message_id is not null and kind = 'decision'`;
      // Le message individuel déjà envoyé n'a plus de raison d'avoir des boutons : un seul endroit où décider.
      for (const a of avant) await tg('editMessageReplyMarkup', { chat_id: ALLOWED, message_id: a.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => {});
      if (!avant.length) await sql`insert into telegram_envois (kind, cle, message_id) values ('decision', ${pid}, ${mid}) on conflict do nothing`;
      ids.push(y.k);
    }
  }
  return ids;
}
/** grouper <CASE_ID | clé,clé,…> : réunit en un paquet les enrichissements déjà présentés d'une affaire (ou les clés données). */
async function grouper(arg) {
  let ks;
  if (/^[0-9a-f]{8}(,[0-9a-f]{8})*$/.test(arg || '')) ks = arg.split(',');
  else {
    const r = await sql`select left(p.proposal_id::text, 8) k from state_proposals p where p.case_id = ${arg} and p.decision is null and p.analysis_action = 'ENRICHMENT'
      and exists (select 1 from telegram_envois t where t.cle = p.proposal_id::text and t.kind = 'decision' and t.message_id is not null) order by p.created_at`;
    ks = r.map((x) => x.k);
  }
  const ids = await envoyerPaquet(ks);
  console.log(`grouper : ${ids.length} proposition(s) réunie(s) en paquet${process.env.SNY_DRY ? ' (à blanc : aucune écriture, les ids ci-dessus ne sont pas comptés)' : ''}`);
}

// --- mode autonome (GitHub Actions) ------------------------------------
// notifier : envoie, une seule fois par proposition, la matière traitée par la maintenance.
//   STATE_CHANGE établi par une citation → décision (boutons) ; le reste → information.
//   Ne sont pas envoyés : NO_CHANGE, propositions sans aucune citation, propositions périmées.
/**
 * envoyer-decision <clé> : envoi IMMÉDIAT d'UNE proposition d'état (pont fiche → carte), avec les contrôles de decision() et le même marquage que le notifier
 * (telegram_envois) : le notifier du cycle ne la renverra pas. Déjà envoyée : rien.
 */
async function envoyerDecision(cle) {
  const p = await charger(cle);
  const [deja] = await sql`select 1 x from telegram_envois where cle = ${String(p.proposal_id)} limit 1`;
  if (deja) { console.log(`${cle} : déjà envoyée — rien`); return; }
  const mid = await decision(cle);
  if (process.env.SNY_DRY) return;
  await sql`insert into telegram_envois (kind, cle, message_id) values (${dernierAvecBoutons ? 'decision' : 'info'}, ${String(p.proposal_id)}, ${mid}) on conflict do nothing`;
  console.log(`${cle} : ${dernierAvecBoutons ? 'décision envoyée avec boutons' : 'information envoyée sans bouton (preuve insuffisante)'}`);
}

async function notifier(max = 10) {
  const rows = await sql`
    select left(p.proposal_id::text, 8) k, p.proposal_id::text pid, p.case_id, p.analysis_action aa,
           p.statut_propose::text ap, p.facts, (p.payload ? 'declaration') decl, p.engine,
           coalesce((select array_agg(t.kind || ':' || (t.message_id is not null)::text) from telegram_envois t
                      where t.cle in (p.proposal_id::text, p.proposal_id::text || '#suite')), '{}') envois,
           coalesce(p.payload->'declaration'->>'decidable' = 'true', false) decidable
      from state_proposals p
     where p.decision is null
     order by p.created_at desc`;
  let envoyes = 0, ecartes = 0, bruit = 0;
  const lotParAffaire = new Map(); // case_id → enrichissements à décider, envoyés en paquet après la boucle
  const reelDry = process.env.SNY_DRY;
  for (const r0 of rows) {
    // Sans décision et sans aucun envoi : comme toujours. SUITE d'une information d'organisme suivi devenue décidable : une seule demande (lib/sources-suivies : aSolliciter).
    if (!aSolliciter({ decision: null, engine: r0.engine, decidable: r0.decidable, envois: r0.envois })) continue;
    const r = r0;
    if (envoyes >= max) break;
    const utile = r.aa !== 'NO_CHANGE' && Array.isArray(r.facts) && r.facts.some((f) => f?.evidence?.length);
    if (!utile) { bruit++; continue; } // déchet technique : jamais envoyé, réexaminé au prochain cycle sans coût
    let mid;
    try {
      // Un ENRICHISSEMENT qui serait envoyé avec boutons est d'abord ÉVALUÉ à blanc (mêmes contrôles, aucune écriture, aucun envoi) : s'il est décidable, il rejoint le paquet de son affaire.
      if (!reelDry && r.aa === 'ENRICHMENT' && !(r.decl && !(Array.isArray(r.facts) && r.facts.some((f) => f?.libelle_public)))) {
        process.env.SNY_DRY = '1';
        try { await decisionInstitutionnelle(r.k); } finally { delete process.env.SNY_DRY; }
        if (dernierAvecBoutons) { lotParAffaire.set(r.case_id, [...(lotParAffaire.get(r.case_id) || []), { k: r.k, pid: r.pid }]); envoyes++; continue; }
      }
      mid = r.decl && !(Array.isArray(r.facts) && r.facts.some((f) => f?.libelle_public)) ? await info(r.k) // publication d'organisme sans fait décidable : information
        : r.aa === 'STATE_CHANGE' && r.ap ? await decision(r.k)
        : r.aa === 'ENRICHMENT' ? await decisionInstitutionnelle(r.k) // décision si une mesure d'institution est établie, sinon information
        : await info(r.k);
    } catch (e) {
      // ERREUR D'ENVOI (réseau, Telegram) : ce n'est PAS un jugement sur la proposition — rien n'est mémorisé, elle sera retentée au prochain cycle
      // (avant : la proposition était marquée « écartée » pour toujours et ne partait jamais ; constaté le 18/11/2026 sur une proposition de correction de date).
      if (/^Telegram /.test(String(e.message))) { console.log(`échec d'envoi ${r.k} : ${e.message} — retentée au prochain cycle`); continue; }
      // périmée / ambiguë : on le note pour ne plus la reconsidérer, sans message
      console.log(`écartée ${r.k} : ${e.message}`);
      // Règle opérationnelle (lib/acte-procedural.mjs) : un acte vu mais non retenu comme fait ne disparaît pas — le MOTIF et le SIGNAL (code d'acte + état, jamais une citation) sont consignés
      // avec la proposition (colonne existante payload), la source et les citations y restent déjà. Relisible par scripts/rejeu-ecartees.mjs.
      if (!process.env.SNY_DRY && (r.aa === 'ENRICHMENT' || r.aa === 'STATE_CHANGE')) {
        const cites = (Array.isArray(r.facts) ? r.facts : []).flatMap((x) => x?.evidence || []);
        const trace = { motif: String(e.message).slice(0, 200), signaux: signauxNonRetenus(cites, detecterActesProcéduraux(cites)), le: new Date().toISOString().slice(0, 10) };
        await sql`update state_proposals set payload = coalesce(payload, '{}'::jsonb) || ${JSON.stringify({ ecartee: trace })}::jsonb where proposal_id::text = ${String(r.pid)} and decision is null`;
      }
      await sql`insert into telegram_envois (kind, cle) values ('info', ${r.pid}) on conflict do nothing`;
      // Une information déjà envoyée (ligne « info » avec message) ne reçoit pas de nouveau marqueur : la suite écartée est notée à part, une fois.
      if (r.decl) await sql`insert into telegram_envois (kind, cle) values ('info', ${r.pid + '#suite'}) on conflict do nothing`;
      ecartes++;
      continue;
    }
    if (process.env.SNY_DRY) { envoyes++; continue; } // à blanc : rien n'est mémorisé
    // decision() retombe sur info() sans bouton si la preuve ne suffit pas : on note ce qui a VRAIMENT été envoyé.
    await sql`insert into telegram_envois (kind, cle, message_id)
              values (${dernierAvecBoutons ? 'decision' : 'info'}, ${r.pid}, ${mid}) on conflict do nothing`;
    envoyes++;
  }
  // Paquets : plusieurs enrichissements d'une même affaire = UN message ; un seul reste un message individuel (comportement d'avant).
  for (const [, lot] of lotParAffaire) {
    const ids = lot.length >= 2 ? await envoyerPaquet(lot.map((x) => x.k)) : [];
    for (const x of lot) {
      if (ids.includes(x.k)) continue;
      try { const mid = await decisionInstitutionnelle(x.k); await sql`insert into telegram_envois (kind, cle, message_id) values (${dernierAvecBoutons ? 'decision' : 'info'}, ${x.pid}, ${mid}) on conflict do nothing`; }
      catch (e) { console.log(`écartée ${x.k} : ${e.message}`); }
    }
  }
  console.log(`notifier : ${envoyes} envoyé(s), ${ecartes} écarté(s), ${bruit} sans matière utile, ${rows.length - envoyes - ecartes - bruit} en attente (plafond ${max}/cycle)`);
  try { await notifierPistes(); } catch (e) { console.log(`pistes : envoi impossible (${String(e.message).slice(0, 80)}) — retenté au prochain cycle`); }
}

/**
 * notifier-pistes : UNE notification pour toutes les pistes à qualifier en attente (table pistes_a_qualifier, migration 028), sans bouton, sans affaire, sans fiche.
 * Une piste n'est envoyée qu'une fois (envoyee_le posée avec le message) ; un échec d'envoi la laisse en attente. Table absente : rien à envoyer.
 */
async function notifierPistes(max = 8) {
  // Contributions INSTRUITES (lib/contributions.mjs) : un message par contribution tranchable, avec boutons ; les autres avancent sans solliciter l'éditeur.
  // ACTIVATION explicite (data/contributions-activation.json) : hors du mode « actif », rien n'est écrit ni envoyé et l'envoi groupé historique continue.
  const active = activation(chargerActivation()); if (process.env.SNY_DRY && ['actif', 'pilote'].includes(active.mode)) active.mode = 'simulation';
  let exclues = [];
  if (active.mode !== 'inactif') try {
    const b = await traiterContributions({ sql, envoyer, rechercher: rechercherBing, referentiel: chargerReferentiel(), fiches: chargerFiches(), redigees: chargerInstructions(), decisionsFichier: chargerDecisionsPistes(), publiees: chargerMagasin(), comptes: chargerComptes(), active, max: Math.min(max, 4) });
    console.log(`contributions [${b.mode}] : ${b.mode === 'pilote' ? `PILOTE (${active.refs.length} référence(s), jusqu’au ${active.jusqu_au}${b.refs_introuvables.length ? ` ; ${b.refs_introuvables.length} introuvable(s) ou non rédigée(s)` : ''}${b.refs_bloquees?.length ? ` ; retenue(s) : ${b.refs_bloquees.join(', ')}` : ''}) · ` : b.mode === 'actif' ? '' : `${b.a_envoyer} proposition(s) seraient envoyées, rien écrit · `}${b.envoyees} proposition(s) envoyée(s), ${b.restantes} au prochain passage · ${b.enquetes} enquête(s), ${b.transmis_discovery} titre(s) transmis à Discovery · ${b.hors_activation} antérieure(s) à l’activation · ${Object.entries(b.par_etat).map(([k, n]) => `${k} ${n}`).join(' · ')}`);
    if (active.mode === 'actif') return b.envoyees;
    if (active.mode === 'pilote') exclues = active.refs; // l'envoi groupé continue pour le reste ; les références du pilote n'y passent jamais
  } catch (e) {
    if (/pistes_a_qualifier/.test(String(e?.message)) && /does not exist/.test(String(e?.message))) { console.log('pistes : migration 028 non appliquée — rien à envoyer'); return; }
    console.error(`contributions : passage impossible (${String(e?.message ?? e).slice(0, 80)}) — ${['actif', 'pilote'].includes(active.mode) ? 'repris au prochain passage' : 'sans effet : simulation'}`);
    if (active.mode === 'pilote') exclues = active.refs;
    if (active.mode === 'actif') return 0; // jamais les deux circuits à la fois : l'envoi groupé marquerait « notifiées » des pistes à arbitrer
  }
  const r = await envoyerPistes({ sql, envoyer, max, dry: Boolean(process.env.SNY_DRY), exclues });
  if (r.statut === 'table_absente') console.log('pistes : migration 028 non appliquée — rien à envoyer');
  else if (r.statut === 'aucune') console.log('pistes : aucune en attente');
  else console.log(`pistes : ${r.envoyees} piste(s) en UNE notification${r.restantes ? ` (${r.restantes} en attente)` : ''}${r.statut === 'a_blanc' ? ' (à blanc : rien marqué)' : ''}`);
  return r.envoyees || 0;
}

async function poll(secondes = 600) {
  const fin = Date.now() + secondes * 1000;
  let offset = 0;
  console.log(`écoute des clics pendant ${secondes} s…`);
  while (Date.now() < fin) {
    const ups = await tg('getUpdates', { offset, timeout: 25, allowed_updates: ['callback_query'] });
    for (const u of ups) {
      offset = u.update_id + 1;
      if (u.callback_query) await clic(u.callback_query, u.update_id).catch((e) => console.error(e.message));
    }
  }
}

// recevoir : traite UNE fois les clics en attente chez Telegram (sans long polling, sans poste allumé).
// Telegram conserve les clics non confirmés ; on les confirme (offset) APRÈS traitement réussi.
// Rejeu sans danger : la décision est gardée par « decision is null ».
//
// DEUX CORRECTIONS par rapport à la version précédente :
//   1. un clic dont le traitement ÉCHOUE n'est plus confirmé (il était perdu en silence : erreur capturée puis offset avancé).
//      Il est rejoué au passage suivant, au plus ESSAIS_MAX fois (journalisé), puis abandonné pour ne pas bloquer la file ;
//   2. chaque passage laisse une ligne de journal (nb reçus, nb en attente chez Telegram, bot) : « 0 clic » devient
//      explicable (rien reçu ? webhook actif ? autre bot ?). Logs publics : compteurs seulement.
async function recevoir() {
  let pending = null, bot = null, webhook = false;
  try { const w = await tg('getWebhookInfo'); pending = w.pending_update_count ?? null; webhook = !!w.url; } catch { /* diagnostic seulement */ }
  try { bot = (await tg('getMe')).username ?? null; } catch { /* idem */ }
  if (webhook) {
    // EXCLUSIVITÉ Telegram : avec un webhook, getUpdates échoue (409) et deux consommateurs se voleraient les clics. Les clics
    // arrivent alors par le webhook (sny-telegram.yml → `traiter`) : ce passage ne lit rien, il le dit et laisse une trace.
    console.log('webhook actif : les clics arrivent par le webhook (aucune lecture getUpdates) · ' + (pending ?? '?') + ' en attente chez Telegram');
    await journaliser(sql, { kind: 'passage', resultat: 'webhook_actif', details: { pending_avant: pending, bot, webhook: true } });
    return;
  }

  // 01/12 15:30 : getWebhookInfo sans réponse (exception avalée ⇒ webhook supposé absent) puis getUpdates refusé (409 « webhook is active ») :
  // tout le passage échouait (promotion, publication, maintenance sautées). Un 409 PROUVE qu'un webhook est actif : même issue que ci-dessus.
  let ups;
  try { ups = await tg('getUpdates', { timeout: 0, allowed_updates: ['callback_query'] }); } catch (e) {
    if (/webhook is active|Conflict/i.test(String(e?.message ?? e))) {
      console.log('webhook actif (constaté par le refus de getUpdates) : les clics arrivent par le webhook · aucune lecture');
      await journaliser(sql, { kind: 'passage', resultat: 'webhook_actif', details: { pending_avant: pending, bot, webhook: true, constate: 'getUpdates_409' } });
      return;
    }
    // Réception indisponible (réseau, API) : RIEN n'est lu ni confirmé (offset inchangé) ⇒ Telegram conserve les clics, relus au passage suivant.
    // Aucune perte, et les traitements indépendants du passage (promotion, publication, maintenance) ne sont pas interrompus (T3).
    console.log('réception des clics indisponible : aucun clic lu ni confirmé (conservés par Telegram, relus au passage suivant)');
    await journaliser(sql, { kind: 'passage', resultat: 'reception_indisponible', details: { pending_avant: pending, bot, erreur: String(e?.message ?? e).slice(0, 120) } });
    return;
  }
  const traites = [];
  let n = 0;
  for (const u of ups) {
    if (!u.callback_query) { traites.push({ update_id: u.update_id, ok: true, essais: 0, age_h: 0 }); continue; }
    n++;
    const essais = await essaisDe(sql, u.update_id);
    try {
      await clic(u.callback_query, u.update_id);
      traites.push({ update_id: u.update_id, ok: true, essais, age_h: 0 });
    } catch (e) {
      console.error(`clic non traité (${essais + 1 < ESSAIS_MAX ? 'sera rejoué' : 'abandonné : essais épuisés ou journal absent'}) : ` + String(e.message).slice(0, 120));
      await journaliser(sql, { kind: 'clic_echec', update_id: u.update_id, resultat: String(e.message).slice(0, 160) });
      // Une seule alerte, au 3e échec : la décision est CONSERVÉE (non confirmée chez Telegram) et rejouée à chaque passage — aucun nouveau clic demandé.
      if (essais + 1 === ESSAIS_ALERTE) await tg('sendMessage', { chat_id: ALLOWED, text: `⚠️ Un clic (${String(u.callback_query.data || '').replace(/^sny:/, '')}) n’a pas encore pu être enregistré (${ESSAIS_ALERTE} essais). Il est conservé et rejoué automatiquement à chaque passage pendant environ 23 h : aucun nouveau clic nécessaire.` }).catch(() => {});
      // LIMITE DE RÉTENTION (~23 h, conservation de Telegram) atteinte : le clic sera confirmé (sinon Telegram le perdrait de toute façon). Jamais en silence :
      // trace « clic_abandonne » au journal (action + clé, aucun contenu) et message explicite — seule situation où la décision doit être redonnée.
      if (essais + 1 >= ESSAIS_MAX) {
        await journaliser(sql, { kind: 'clic_abandonne', update_id: u.update_id, resultat: 'retention_depassee', details: { data: String(u.callback_query.data || '').slice(0, 64), essais: essais + 1 } });
        await tg('sendMessage', { chat_id: ALLOWED, text: `⛔ Le clic (${String(u.callback_query.data || '').replace(/^sny:/, '')}) n’a pas pu être enregistré pendant ~23 h (limite de conservation de Telegram). Il n’est PAS appliqué : redonne cette décision sur le message d’origine.` }).catch(() => {});
      }
      traites.push({ update_id: u.update_id, ok: false, essais: essais + 1, age_h: 0 });
    }
  }
  const dernier = dernierAConfirmer(traites);
  if (dernier != null) await tg('getUpdates', { offset: dernier + 1, timeout: 0, limit: 1 });
  const rejoues = traites.filter((t) => dernier == null || t.update_id > dernier).length; // non confirmés : Telegram les redonnera
  await journaliser(sql, { kind: 'passage', resultat: `recus=${ups.length} clics=${n}`, details: { pending_avant: pending, bot, webhook, recus: ups.length, clics: n, confirme_jusqua: dernier, a_rejouer: rejoues } });
  console.log(`recevoir : ${n} clic(s) traité(s)` + (pending != null ? ` · ${pending} en attente chez Telegram avant lecture` : '') + (rejoues ? ` · ${rejoues} à rejouer` : ''));
}

/**
 * Un clic reçu PAR WEBHOOK (Cloudflare Worker → repository_dispatch → sny-telegram.yml). La mise à jour arrive dans
 * UPDATE_JSON ; l'authenticité est déjà contrôlée par le Worker (secret_token de Telegram) ET re-contrôlée ici (clic() ne
 * traite que l'éditeur, dans SON chat). IDEMPOTENT : une mise à jour déjà journalisée n'est jamais rejouée (Telegram ré-essaie
 * un webhook qui n'a pas répondu 200) ; la clause « decision is null » garde en plus le second clic sur la même décision.
 */
async function traiter() {
  let u;
  try { u = JSON.parse(process.env.UPDATE_JSON || ''); } catch { throw new Error('UPDATE_JSON absent ou illisible'); }
  const cb = u?.callback_query;
  if (!Number.isInteger(u?.update_id) || !cb || typeof cb.data !== 'string' || cb.data.length > 64) throw new Error('mise à jour invalide : rien traité');
  const S = await schemaBoucle(sql);
  if (S.journal) {
    const [deja] = await sql`select 1 x from telegram_journal where kind in ('clic', 'clic_ignore', 'test_recu') and update_id = ${u.update_id} limit 1`;
    if (deja) { console.log('mise à jour déjà traitée : aucune action'); return; }
  }
  // DURABLE : le webhook a déjà répondu 200 à Telegram, qui ne rejouera PLUS ce clic. Une panne passagère de Neon ne doit donc pas le
  // perdre : trois tentatives (clic() est idempotent) ; si tout échoue, l'éditeur est PRÉVENU (jamais de perte silencieuse) et le job
  // est rouge. Le callback complet reste lisible dans l'entrée du run GitHub (inputs.update) pour un rejeu ou un diagnostic.
  let derniere;
  for (const attenteMs of [0, 3000, 10000]) {
    if (attenteMs) await new Promise((r) => setTimeout(r, attenteMs));
    try {
      const issue = await clic(cb, u.update_id);
      console.log(`traiter : issue ${issue}`);
      return;
    } catch (e) { derniere = e; console.error('traiter : tentative échouée : ' + String(e.message).slice(0, 120)); }
  }
  // Reprise par sny-clics : 4 tentatives du run au plus (GITHUB_RUN_ATTEMPT). Au-delà, jamais en silence : trace « clic_abandonne » et message explicite.
  const tentative = Number(process.env.GITHUB_RUN_ATTEMPT || 1);
  if (tentative >= 4) {
    await journaliser(sql, { kind: 'clic_abandonne', update_id: u.update_id, resultat: 'reprises_epuisees', details: { data: cb.data.slice(0, 64), tentative } }).catch(() => {});
    await tg('sendMessage', { chat_id: ALLOWED, text: `⛔ Ton clic (${cb.data.replace(/^sny:/, '')}) n’a pas pu être enregistré après ${tentative} tentatives sur 24 h (base indisponible). Il n’est PAS appliqué : redonne cette décision sur le message d’origine.` }).catch(() => {});
  } else {
    await tg('sendMessage', { chat_id: ALLOWED, text: `⚠️ Ton clic (${cb.data.replace(/^sny:/, '')}) est reçu et conservé, mais pas encore enregistré (base indisponible). Aucun nouveau clic nécessaire : il sera rejoué automatiquement au prochain passage (toutes les 30 min, ${4 - tentative} reprise(s) restante(s)).` }).catch(() => {});
  }
  throw derniere;
}

/** Diagnostic en lecture seule : où en est la chaîne Telegram → SNY ? (aucun secret, aucun contenu éditorial) */
async function diagnostic() {
  const me = await tg('getMe');
  const w = await tg('getWebhookInfo');
  console.log(`bot : @${me.username}`);
  console.log(`webhook : ${w.url ? 'ACTIF (getUpdates ne reçoit rien)' : 'aucun'} · en attente chez Telegram : ${w.pending_update_count} · dernière erreur : ${w.last_error_message || 'aucune'}`);
  const S = await schemaBoucle(sql);
  if (!S.journal) { console.log('journal : migration 019 non appliquée (pas de trace des passages)'); }
  else {
    const l = await sql`select to_char(at at time zone 'Europe/Paris', 'DD/MM HH24:MI:SS') t, kind, coalesce(action, '') a, coalesce(cle, '') c, coalesce(resultat, '') r,
                               details->>'bot' bot, details->>'pending_avant' pend from telegram_journal order by id desc limit 12`;
    console.log('journal (12 dernières lignes) :');
    for (const x of l) console.log(`  ${x.t}  ${x.kind.padEnd(11)} ${x.a.padEnd(9)} ${x.c.padEnd(9)} ${x.r}${x.kind === 'passage' ? `  [bot @${x.bot ?? '?'}, en attente avant : ${x.pend ?? '?'}]` : ''}`);
  }
  const [a] = await sql`select count(*)::int n from state_proposals where decision is null and exists (select 1 from telegram_envois t where t.kind = 'decision' and t.cle = state_proposals.proposal_id::text)`;
  const [b] = await sql`select count(*)::int n from new_case_proposals where decision is null and exists (select 1 from telegram_envois t where t.kind = 'decision' and t.cle = new_case_proposals.proposal_id::text)`;
  console.log(`décisions envoyées et sans réponse : ${a.n} maintenance · ${b.n} discovery`);
}

const [cmd, arg] = process.argv.slice(2);
try {
  if (cmd === 'info') await info(arg);
  else if (cmd === 'decision') await decision(arg);
  else if (cmd === 'envoyer-decision') await envoyerDecision(arg);
  else if (cmd === 'nouvelle') await nouvelle(arg);
  else if (cmd === 'poll') await poll(Number(arg) || 600);
  else if (cmd === 'notifier') await notifier(Number(arg) || 10);
  else if (cmd === 'grouper') await grouper(arg);
  else if (cmd === 'notifier-nouvelles') await notifierNouvelles(Number(arg) || 5);
  else if (cmd === 'notifier-pistes') await notifierPistes(Number(arg) || 8);
  else if (cmd === 'recevoir') await recevoir();
  else if (cmd === 'traiter') await traiter();
  else if (cmd === 'test-clic') await testClic();
  else if (cmd === 'diagnostic') await diagnostic();
  else console.error('usage : info <cle> | decision <cle> | nouvelle <cle> | poll [s] | notifier [max] | notifier-nouvelles [max] | recevoir | test-clic | diagnostic');
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
process.exit(0);
