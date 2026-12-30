// =====================================================================
// scripts/referentiel/mesures-production.mjs — MESURES RÉELLES DE PRODUCTION pour le rapport hebdomadaire (rapport-hebdo.mjs, job `controle`, lundi).
//
// LECTURE SEULE (SELECT uniquement), 7 jours glissants. Distingue le FLUX de la semaine (objets créés / décidés / publiés dans la fenêtre) du STOCK
// antérieur encore ouvert (objets créés avant la fenêtre, toujours en attente).
//
// Règles de mesure :
//   · une requête en échec, une table absente (migration non appliquée) ou une étape sans trace en base ⇒ la mesure vaut `null` ET un texte va dans `trous` ;
//     jamais 0 à la place d'une mesure manquante ;
//   · aucun GO ne disparaît : un clic en échec, abandonné ou non abouti reste compté et listé (identifiant technique) ;
//   · DÉPÔT PUBLIC : la sortie ne contient QUE des comptes, codes fermés, dates et identifiants d'affaires (FR-2026-0001) ou préfixes de proposition
//     (8 caractères hexadécimaux). Jamais de titre, d'extrait, d'URL, de nom, de message d'erreur brut.
//
// Tables lues (migrations) : discovery_signaux (017), new_case_proposals (016, 019), telegram_envois (015), state_proposals (005, 009), telegram_journal (019),
// cases, relais_social_propositions (026, 027), diffusions_sociales (025). Chaque requête porte un marqueur `/* m:<nom> */` (diagnostic, tests).
//
//   import { mesurer } from './mesures-production.mjs'; const m = await mesurer(sql);   // `sql` = client tagged-template (connecter().sql)
// =====================================================================
import { execFileSync } from 'node:child_process';
import { expliquer, cleMotif } from '../lib/motifs.mjs';
import { DECIDEUR_MACHINE } from '../lib/decision-machine.mjs';
import { cleEvenement } from '../lib/diffusion-sociale.mjs';
import { typeEtapeRelayee } from '../lib/social-editorial.mjs';
import { readdirSync } from 'node:fs';
import { chargerDecisionsPistes, pistesOuvertes } from '../lib/pistes-a-qualifier.mjs';
import { chargerMemoire, indicateurs, activation } from '../lib/contributions.mjs';
import { chargerInstructions, chargerMagasin, chargerActivation } from '../lib/contributions-disque.mjs';

export const FENETRE = '7 days';
const ETAPES = ['detectees', 'qualifiees', 'ecartees', 'proposees', 'approuvees', 'publiees', 'verifiees'];
const RE_CASE = /^(?:[A-Z]+-\d{4}-\d{4}|POC-\d+|PARIS-\d+)$/;
const RE_ID8 = /^[0-9a-f]{8}$/;
const RE_UPDATE = /^u\d{1,15}$/;
/** Même famille que RE_GO_ECHOUE de rapport-hebdo.mjs (non importé : éviter une dépendance circulaire quand le rapport importera ce module). */
const RE_ISSUE_ECHOUEE = /erreur|[ée]chec|inapplicable|p[ée]rim|introuvable|refus|bouton_invalide|action_inconnue|inactif/i;
const ISSUES_NEUTRES = new Set(['double_clic', 'ignore', 'test_recu']);

/** Classes de sortie (scripts/lib/motifs.mjs CLASSES → clé stable). */
const CLASSE_SORTIE = { EDITORIALE: 'refus_editorial', PREUVE: 'preuve_insuffisante', TECHNIQUE: 'incident_technique', DECISION: 'decision_manquante', EXTERNE: 'echec_externe', REGLE: 'regle_restrictive' };
/** Codes synthétiques (absents du référentiel, classe imposée) : constats de table, pas des motifs émis par un composant. */
const SYNTHETIQUES = { REFUS_EDITEUR: 'refus_editorial', DIFFUSION_ECHEC: 'echec_externe' };

export const idsSurs = (xs, max = 10) => [...new Set((xs || []).filter((x) => x != null).map(String))].filter((x) => RE_CASE.test(x) || RE_ID8.test(x) || RE_UPDATE.test(x)).slice(0, max);
const n = (x) => (x == null ? null : Number(x));

/**
 * Réconciliation de captation à la maille MATIÈRE (PURE, testée). Une ligne = une approbation éditoriale de la fenêtre ; `cles` = clés qualifiées de l'affaire depuis.
 * Clé attendue (format du relais, diffusion-sociale.cleEvenement) : publication → new_case|ID ; changement de statut → case_update|ID|<statut> ; acte sans changement
 * de statut reconnu par la règle maîtresse (typeEtapeRelayee) → case_update|ID|acte-<événement> ; mise à jour de fiche avec étape relayable → une étape de SA version.
 * Un acte mineur (hors règle) n'est pas attendu : compté à part (hors_doctrine), jamais en défaut.
 */
export function reconcilierCaptation(rows) {
  const par = {}, ids = [], horsDoctrine = { n: 0 };
  for (const a of rows) {
    const cles = new Set(a.cles || []);
    let attendu = null, vu = false;
    if (a.origine === 'publication') { attendu = cleEvenement('new_case', a.case_id); vu = cles.has(attendu); }
    else if (a.origine === 'maintenance' && a.apres && a.apres !== a.avant) { attendu = cleEvenement('case_update', a.case_id, a.apres); vu = cles.has(attendu); }
    else if (a.origine === 'maintenance') {
      if (!typeEtapeRelayee({ type: ['appel', 'renvoi', 'audience'].includes(a.type) ? a.type : null, texte: a.libelle })) { horsDoctrine.n++; continue; }
      attendu = cleEvenement('case_update', a.case_id, `acte-${String(a.event_id).slice(0, 8)}`);
      vu = cles.has(attendu) || [...cles].some((k) => k.startsWith(`case_update|${a.case_id}|etape-`) || k.startsWith(`case_update|${a.case_id}|liberte-`));
    } else if (a.origine === 'mise_a_jour_fiche') {
      if (!(a.ajoutees || []).some((e) => ['audience', 'appel', 'renvoi'].includes(e?.type) || (typeEtapeRelayee(e) && typeEtapeRelayee(e) !== e?.type))) { horsDoctrine.n++; continue; }
      const h8 = String(a.hash).slice(0, 8);
      vu = [...cles].some((k) => k.startsWith(`case_update|${a.case_id}|`) && new RegExp(`\\|(?:etape|liberte)-${h8}-`).test(k));
      attendu = `${a.case_id} v${h8}`;
    } else continue;
    const o = (par[a.origine] ??= { attendues: 0, manquantes: 0 });
    o.attendues++; if (!vu) { o.manquantes++; ids.push(a.case_id); }
  }
  const att = Object.values(par).reduce((s, x) => s + x.attendues, 0), man = Object.values(par).reduce((s, x) => s + x.manquantes, 0);
  return { captation_attendues: att, captation_manquantes: man, taux_capture: att ? Math.round((1000 * (att - man)) / att) / 1000 : null,
    captation_par_origine: par, captation_hors_doctrine: horsDoctrine.n, ids_non_captees: idsSurs(ids) };
}
const fluxVide = (unite, extra = {}) => ({ unite, ...Object.fromEntries(ETAPES.map((e) => [e, null])), stock_ouvert: null, ids: [], ...extra });

/** Exécute une lecture ; échec ⇒ null + trou (jamais 0). Le message d'erreur brut n'est jamais repris (il peut contenir du texte) : SQLSTATE seulement. */
async function lire(trous, nom, f) {
  try { return await f(); }
  catch (e) {
    const etat = /^[0-9A-Z]{5}$/.test(String(e?.code ?? '')) ? ` (SQLSTATE ${e.code})` : '';
    trous.push(`${nom} : requête en échec${etat} — mesures correspondantes à null (non mesurées, pas 0)`);
    return null;
  }
}

/** Colonnes attendues par table (preuve : migrations citées en tête). */
const ATTENDU = {
  discovery_signaux: ['statut', 'first_seen'],
  new_case_proposals: ['proposal_id', 'dedup_key', 'payload', 'decision', 'decided_by', 'decided_at', 'decision_comment', 'applied_at', 'created_at'],
  telegram_envois: ['kind', 'cle', 'message_id'],
  state_proposals: ['proposal_id', 'case_id', 'created_at', 'decision', 'decided_at', 'analysis_action', 'applied_event_id', 'payload'],
  telegram_journal: ['at', 'kind', 'update_id', 'cle', 'resultat', 'details'],
  cases: ['case_id', 'publication_status'],
  relais_social_propositions: ['proposal_id', 'case_id', 'canaux_proposes', 'canaux_autorises', 'decision', 'decided_at', 'resolution', 'resolved_at', 'expire_at', 'created_at', 'telegram_message_id'],
  diffusions_sociales: ['case_id', 'etat', 'envoye_at', 'updated_at', 'created_at'],
  relais_social_qualifications: ['event_key', 'case_id', 'classe', 'motif', 'capte_at', 'maj_at'], // 033
  case_events: ['event_id', 'event_type', 'libelle_public'],
  discovery_etat: ['cle', 'valeur'],
  pistes_a_qualifier: ['piste_id', 'emetteur', 'motif', 'created_at', 'envoyee_le'], // 028
};

/** Le prédicat « proposition Discovery » : tout new_case_proposals qui n'est ni fiche, ni publication, ni Hub (clés : lib/fiche-page cleDedupFiche, proposer-publication, lib/hub-brouillon, lib/hub-publication). */
// (répété littéralement dans les requêtes : le client tagged-template n'accepte pas de fragment SQL composé)

export async function mesurer(sql) {
  const trous = [];
  const sortie = {
    fenetre: '7 jours', mesure_le: new Date().toISOString(),
    flux: {
      discovery: fluxVide('proposition', { unite_amont: 'signal (detectees, qualifiees, ecartees)', refusees: null, en_attente_recoupement: null }),
      maintenance: fluxVide('proposition', { refusees: null, acces_bloque: null }),
      premieres_fiches: fluxVide('affaire', { refusees: null, incidents: null }),
      mises_a_jour: fluxVide('affaire', { refusees: null, incidents: null }),
      hubs: fluxVide('proposition', { unite_amont: 'diagnostic de territoire (detectees)', refusees: null, incidents: null }),
      social: fluxVide('post', { unite_amont: 'matière éditoriale (detectees, qualifiees, ecartees, par_classe)', unite_propositions: 'proposition Telegram (notifiees, expirees_non_notifiees, taux_notification)',
        refusees: null, obsoletes: null, expirees: null, echecs: null, stock_propositions: null, par_classe: null, non_datees: null, taux_qualification_explicable: null, notifiees: null, expirees_non_notifiees: null, taux_notification: null,
        unite_captation: 'approbation éditoriale de la fenêtre (affaire × origine) attendue dans la qualification sociale', captation_attendues: null, captation_manquantes: null, taux_capture: null, captation_par_origine: null, ids_non_captees: [] }),
    },
    go: { recus: null, enregistres: null, appliques: null, en_attente: null, echoues: null, abandonnes: null, non_verifies: null, obsoletes: null, autres: null, ids_echoues: [], ids_en_attente: [] },
    motifs: { par_code: {}, par_classe: {}, sources: [] },
    qualite: { constats: null, par_regle: {}, recidives: null },
    dossiers: null,
    muse: { jours: [], par_etat: {}, pistes_ecrites: null, pistes_muse: null, pistes_notifiees: null, pistes_en_attente: null, attente_max_jours: null, pistes_par_motif: {}, ouvertes: [], decisions: null },
    trous,
  };
  const F = sortie.flux;

  // ---- schéma réel (information_schema) : une table absente n'est pas interrogée, elle est DITE --------------------------------------------------------
  const cols = await lire(trous, 'schéma (information_schema)', () => sql`/* m:schema */ select table_name, column_name from information_schema.columns
      where table_schema = 'public' and table_name = any(${Object.keys(ATTENDU)})`);
  const present = cols ? cols.reduce((m, r) => m.set(r.table_name, (m.get(r.table_name) || new Set()).add(r.column_name)), new Map()) : null;
  const dispo = (...tables) => {
    if (!present) return true; // schéma illisible : on tente, l'échec éventuel devient un trou
    const manques = tables.flatMap((t) => (present.has(t) ? ATTENDU[t].filter((c) => !present.get(t).has(c)).map((c) => `${t}.${c}`) : [t]));
    if (manques.length) trous.push(`absent en base : ${manques.join(', ')} (migration non appliquée ?) — mesures dépendantes à null`);
    return !manques.length;
  };

  // ---- DISCOVERY ----------------------------------------------------------------------------------------------------------------------------------------
  if (dispo('discovery_signaux')) {
    const [r] = (await lire(trous, 'discovery : signaux', () => sql`/* m:discovery_signaux */ select
        count(*) filter (where statut <> 'baseline')::int detectees,
        count(*) filter (where statut = 'propose')::int qualifiees,
        count(*) filter (where statut = 'ecarte')::int ecartees,
        count(*) filter (where statut = 'attente')::int attente
      from discovery_signaux where first_seen > now() - ${FENETRE}::interval`)) ?? [];
    if (r) Object.assign(F.discovery, { detectees: n(r.detectees), qualifiees: n(r.qualifiees), ecartees: n(r.ecartees), en_attente_recoupement: n(r.attente) });
  }
  if (dispo('new_case_proposals', 'telegram_envois')) {
    const [r] = (await lire(trous, 'discovery : propositions', () => sql`/* m:discovery_propositions */ select
        count(*) filter (where p.created_at > now() - ${FENETRE}::interval and e.cle is not null)::int proposees,
        count(*) filter (where p.decided_at > now() - ${FENETRE}::interval and p.decision = 'ACCEPT' and coalesce(p.decided_by, '') <> ${DECIDEUR_MACHINE} and coalesce(p.decision_comment, '') not like 'SUPERSEDED%')::int approuvees,
        count(*) filter (where p.decided_at > now() - ${FENETRE}::interval and p.decision = 'REJECT' and coalesce(p.decided_by, '') <> ${DECIDEUR_MACHINE} and coalesce(p.decision_comment, '') not like 'SUPERSEDED%')::int refusees,
        count(*) filter (where p.created_at <= now() - ${FENETRE}::interval and p.decision is null and e.cle is not null)::int stock_ouvert,
        (array_agg(left(p.proposal_id::text, 8) order by p.created_at desc) filter (where p.created_at > now() - ${FENETRE}::interval and e.cle is not null))[1:10] ids
      from new_case_proposals p
      left join telegram_envois e on e.kind = 'decision' and e.cle = p.proposal_id::text and e.message_id is not null
      where p.dedup_key not like 'fiche|%' and p.dedup_key not like 'publication|%' and p.dedup_key not like 'hub|%' and p.dedup_key not like 'hubpub|%'`)) ?? [];
    if (r) Object.assign(F.discovery, { proposees: n(r.proposees), approuvees: n(r.approuvees), refusees: n(r.refusees), stock_ouvert: n(r.stock_ouvert), ids: idsSurs(r.ids) });
    if (r?.refusees) ajouterMotif(sortie.motifs, 'REFUS_EDITEUR', r.refusees);
  }
  if (dispo('new_case_proposals', 'cases')) {
    const [r] = (await lire(trous, 'discovery : publications', () => sql`/* m:discovery_publication */ select count(*)::int publiees,
        (array_agg(split_part(p.dedup_key, '|', 2) order by p.applied_at desc))[1:10] ids
      from new_case_proposals p join cases c on c.case_id = split_part(p.dedup_key, '|', 2)
      where p.dedup_key like 'publication|%' and p.decision = 'ACCEPT' and p.applied_at > now() - ${FENETRE}::interval and c.publication_status::text = 'publiée'`)) ?? [];
    if (r) { F.discovery.publiees = n(r.publiees); F.discovery.ids = idsSurs([...F.discovery.ids, ...(r.ids || [])]); }
  }
  trous.push('discovery.verifiees : aucune vérification de la page servie n’est consignée par affaire en base (verifier-site ne journalise pas) — non mesurable');
  trous.push('discovery : detectees/qualifiees/ecartees comptent des SIGNAUX (titres) selon leur statut ACTUEL, pas des propositions ; discovery_signaux.motif est un texte libre, pas un code du référentiel (non classé)');

  // ---- MAINTENANCE (state_proposals) --------------------------------------------------------------------------------------------------------------------
  if (dispo('state_proposals', 'telegram_envois')) {
    const [r] = (await lire(trous, 'maintenance : propositions d’état', () => sql`/* m:maintenance */ select
        count(*) filter (where p.created_at > now() - ${FENETRE}::interval)::int detectees,
        count(*) filter (where p.created_at > now() - ${FENETRE}::interval and p.analysis_action in ('ENRICHMENT', 'STATE_CHANGE', 'AMBIGUOUS'))::int qualifiees,
        count(*) filter (where p.created_at > now() - ${FENETRE}::interval and (p.analysis_action = 'NO_CHANGE' or p.payload ? 'ecartee'))::int ecartees,
        count(*) filter (where p.created_at > now() - ${FENETRE}::interval and p.analysis_action = 'SOURCE_ACCESS_BLOCKED')::int acces_bloque,
        count(*) filter (where p.created_at > now() - ${FENETRE}::interval and e.cle is not null)::int proposees,
        count(*) filter (where p.decided_at > now() - ${FENETRE}::interval and p.decision = 'ACCEPT')::int approuvees,
        count(*) filter (where p.decided_at > now() - ${FENETRE}::interval and p.decision = 'REJECT')::int refusees,
        count(*) filter (where p.decided_at > now() - ${FENETRE}::interval and p.decision = 'ACCEPT' and p.applied_event_id is not null)::int publiees,
        count(*) filter (where p.created_at <= now() - ${FENETRE}::interval and (p.decision is null or p.decision = 'REVIEW_REQUIRED') and e.cle is not null)::int stock_ouvert,
        (array_agg(distinct p.case_id) filter (where p.created_at > now() - ${FENETRE}::interval and e.cle is not null))[1:10] ids
      from state_proposals p
      left join telegram_envois e on e.kind = 'decision' and e.cle = p.proposal_id::text and e.message_id is not null`)) ?? [];
    if (r) {
      Object.assign(F.maintenance, { detectees: n(r.detectees), qualifiees: n(r.qualifiees), ecartees: n(r.ecartees), acces_bloque: n(r.acces_bloque), proposees: n(r.proposees),
        approuvees: n(r.approuvees), refusees: n(r.refusees), publiees: n(r.publiees), stock_ouvert: n(r.stock_ouvert), ids: idsSurs(r.ids) });
      if (r.acces_bloque) ajouterMotif(sortie.motifs, 'SOURCE_ACCESS_BLOCKED', r.acces_bloque);
      if (r.refusees) ajouterMotif(sortie.motifs, 'REFUS_EDITEUR', r.refusees);
    }
  }
  trous.push('maintenance.publiees = décision ACCEPT appliquée en base (state_proposals.applied_event_id) ; la page servie n’est pas vérifiée par affaire — maintenance.verifiees non mesurable');

  // ---- FICHES : journal (tentatives, blocages) + propositions « fiche|<ID>|<empreinte> » -------------------------------------------------------------
  if (dispo('telegram_journal')) {
    const lignes = await lire(trous, 'fiches : journal', () => sql`/* m:journal_fiches */ select split_part(cle, ':', 1) famille, split_part(cle, ':', 2) suffixe,
        details->'trace'->>'objet' objet, resultat, at
      from telegram_journal where kind = 'application' and at > now() - ${FENETRE}::interval and (cle like 'premiere-fiche:%' or cle like 'maj-fiche:%') order by at`);
    if (lignes) {
      let sansObjet = 0;
      for (const [famille, cible] of [['premiere-fiche', F.premieres_fiches], ['maj-fiche', F.mises_a_jour]]) {
        const dernier = new Map();
        for (const l of lignes.filter((x) => x.famille === famille)) {
          const id = famille === 'premiere-fiche' ? l.suffixe : l.objet;
          if (!id || !RE_CASE.test(id)) { sansObjet++; continue; }
          dernier.set(id, l.resultat);
        }
        const issues = [...dernier.values()];
        cible.detectees = dernier.size;
        cible.ecartees = issues.filter((x) => ['bloquee', 'sans_apport', 'sans_changement'].includes(x)).length;
        cible.incidents = issues.filter((x) => ['delai', 'erreur'].includes(x)).length;
        cible.ids = idsSurs([...dernier.keys()]);
      }
      if (sansObjet) trous.push(`fiches : ${sansObjet} ligne(s) de journal sans identifiant d’affaire (entrées antérieures à la trace du 05/12) — non comptées`);
    }
  }
  if (dispo('new_case_proposals', 'telegram_envois')) {
    const props = await lire(trous, 'fiches : propositions', () => sql`/* m:fiches_propositions */ select split_part(p.dedup_key, '|', 2) case_id,
        (p.payload->'page'->'mise_a_jour') is not null maj,
        (p.created_at > now() - ${FENETRE}::interval) cree_fen, (e.cle is not null) envoyee, p.decision::text decision,
        coalesce(p.decided_at > now() - ${FENETRE}::interval, false) decide_fen, coalesce(p.decision_comment, '') like 'SUPERSEDED%' machine
      from new_case_proposals p
      left join telegram_envois e on e.kind = 'decision' and e.cle = p.proposal_id::text and e.message_id is not null
      where p.dedup_key like 'fiche|%' and (p.created_at > now() - ${FENETRE}::interval or p.decided_at > now() - ${FENETRE}::interval or p.decision is null)`);
    if (props) {
      for (const [maj, cible] of [[false, F.premieres_fiches], [true, F.mises_a_jour]]) {
        const p = props.filter((x) => Boolean(x.maj) === maj);
        const ids = (f) => new Set(p.filter(f).map((x) => x.case_id).filter((x) => RE_CASE.test(x)));
        cible.proposees = ids((x) => x.cree_fen && x.envoyee).size;
        cible.approuvees = ids((x) => x.decide_fen && x.decision === 'ACCEPT' && !x.machine).size;
        cible.refusees = ids((x) => x.decide_fen && x.decision === 'REJECT' && !x.machine).size;
        cible.stock_ouvert = ids((x) => !x.cree_fen && x.decision == null && x.envoyee).size;
        cible.ids = idsSurs([...cible.ids, ...ids((x) => x.cree_fen && x.envoyee)]);
        if (cible.refusees) ajouterMotif(sortie.motifs, 'REFUS_EDITEUR', cible.refusees);
      }
    }
  }
  for (const k of ['premieres_fiches', 'mises_a_jour']) {
    trous.push(`${k}.qualifiees : pas d’étape de qualification distincte — la génération aboutit directement à « proposée » ou « bloquée » (journal premiere-fiche:/maj-fiche:) — non mesurable`);
    trous.push(`${k}.publiees / verifiees : la promotion écrit data/hub-matiere/isoles.json dans Git (promouvoir-fiche.mjs), rien en base — non mesurable depuis Neon`);
  }

  // ---- HUBS : diagnostics (journal « diag: ») + propositions « hub| » (préparer) et « hubpub| » (publier) ------------------------------------------------
  if (dispo('telegram_journal')) {
    const rows = await lire(trous, 'hubs : journal', () => sql`/* m:journal_hubs */ select resultat, count(*)::int n, count(distinct cle)::int d from telegram_journal
      where kind = 'application' and at > now() - ${FENETRE}::interval and (cle like 'diag:%' or resultat in ('hub_pret', 'hub_impossible', 'hub_erreur', 'hub_en_retard', 'hub_existant', 'hub_maj_proposee'))
      group by resultat`);
    if (rows) {
      const v = (k) => rows.filter((r) => r.resultat === k).reduce((s, r) => s + n(r.n), 0);
      // territoires DISTINCTS diagnostiqués : le journal écrit une ligne « diag:<territoire> » à chaque changement d'instantané (27 852 lignes la semaine du 07/12)
      F.hubs.detectees = rows.filter((r) => r.resultat === 'diagnostic').reduce((s, r) => s + n(r.d), 0);
      F.hubs.ecartees = v('hub_impossible') + v('hub_existant');
      F.hubs.incidents = v('hub_erreur');
    }
  }
  // ---- DOSSIERS ÉDITORIAUX (§3 quater, GO 07/12) : propositions « à examiner » (rappel unique, clé dossier:<slug>:<affaire>, project-evenements) ;
  // suite = une rédaction commitée sur data/hub-matiere/<slug>.json APRÈS la proposition (git log) ; sans suite au-delà de 14 jours ⇒ décision attendue.
  if (dispo('telegram_journal')) {
    const rows = await lire(trous, 'dossiers : propositions', () => sql`/* m:dossiers */ select cle, to_char(min(at) at time zone 'UTC', 'YYYY-MM-DD') le
      from telegram_journal where resultat = 'dossier_a_examiner' group by cle`);
    // 18/12/2026 : le rappel brut est remplacé par l'instruction (propositions dossier_maj, décidées dans new_case_proposals). Les 36 rappels du 18/12 sont
    // repris par le rapport de stock : ils ne comptent pas comme « sans suite » (fausse alerte au 01/01). Aucun rappel de ce type n'est plus émis.
    if (rows) sortie.dossiers = propositionsDossiers(rows.filter((r) => r.le < '2026-12-18'), derniereRedaction);
  }

  if (dispo('new_case_proposals', 'telegram_envois')) {
    const [r] = (await lire(trous, 'hubs : propositions', () => sql`/* m:hubs_propositions */ select
        count(*) filter (where p.created_at > now() - ${FENETRE}::interval and e.cle is not null)::int proposees,
        count(*) filter (where p.decided_at > now() - ${FENETRE}::interval and p.decision = 'ACCEPT')::int approuvees,
        count(*) filter (where p.decided_at > now() - ${FENETRE}::interval and p.decision = 'REJECT')::int refusees,
        count(*) filter (where p.created_at <= now() - ${FENETRE}::interval and p.decision is null and e.cle is not null)::int stock_ouvert,
        (array_agg(left(p.proposal_id::text, 8) order by p.created_at desc) filter (where p.created_at > now() - ${FENETRE}::interval))[1:10] ids
      from new_case_proposals p
      left join telegram_envois e on e.kind = 'decision' and e.cle = p.proposal_id::text and e.message_id is not null
      where p.dedup_key like 'hub|%' or p.dedup_key like 'hubpub|%'`)) ?? [];
    if (r) {
      Object.assign(F.hubs, { proposees: n(r.proposees), approuvees: n(r.approuvees), refusees: n(r.refusees), stock_ouvert: n(r.stock_ouvert), ids: idsSurs(r.ids) });
      if (r.refusees) ajouterMotif(sortie.motifs, 'REFUS_EDITEUR', r.refusees);
    }
  }
  trous.push('hubs.qualifiees : pas d’étape distincte entre diagnostic et proposition — non mesurable');
  trous.push('hubs.publiees / verifiees : la publication d’un Hub est un commit Git (applied_at = GO enregistré, pas page servie) — non mesurable depuis Neon');

  // ---- SOCIAL : propositions (canaux) puis diffusions (une ligne par événement × canal = un post) ------------------------------------------------------
  if (dispo('relais_social_propositions')) {
    const [r] = (await lire(trous, 'social : propositions', () => sql`/* m:social_propositions */ select
        coalesce(sum(cardinality(canaux_proposes)) filter (where created_at > now() - ${FENETRE}::interval), 0)::int proposees,
        coalesce(sum(cardinality(coalesce(canaux_autorises, '{}'::text[]))) filter (where decided_at > now() - ${FENETRE}::interval and decision like 'GO%'), 0)::int approuvees,
        count(*) filter (where decided_at > now() - ${FENETRE}::interval and decision = 'REFUS')::int refusees,
        count(*) filter (where resolved_at > now() - ${FENETRE}::interval and (resolution like 'obsolete%' or resolution like 'bloque%'))::int obsoletes,
        count(*) filter (where resolved_at > now() - ${FENETRE}::interval and resolution like 'expiree%')::int expirees,
        count(*) filter (where resolved_at > now() - ${FENETRE}::interval and resolution like 'expiree: non notifi%')::int expirees_non_notifiees,
        count(*) filter (where created_at > now() - ${FENETRE}::interval)::int creees,
        count(*) filter (where created_at > now() - ${FENETRE}::interval and telegram_message_id > 0)::int notifiees,
        count(*) filter (where created_at <= now() - ${FENETRE}::interval and decision is null and resolution is null and expire_at > now())::int stock_propositions,
        (array_agg(distinct case_id) filter (where created_at > now() - ${FENETRE}::interval))[1:10] ids
      from relais_social_propositions`)) ?? [];
    if (r) {
      Object.assign(F.social, { proposees: n(r.proposees), approuvees: n(r.approuvees), refusees: n(r.refusees), obsoletes: n(r.obsoletes), expirees: n(r.expirees),
        stock_propositions: n(r.stock_propositions), ids: idsSurs(r.ids), notifiees: n(r.notifiees), expirees_non_notifiees: n(r.expirees_non_notifiees),
        taux_notification: r.creees ? Math.round((1000 * r.notifiees) / r.creees) / 1000 : null });
      if (!r.creees) trous.push('social.taux_notification : aucune proposition créée dans la fenêtre — non calculable (pas 0)');
      if (r.refusees) ajouterMotif(sortie.motifs, 'REFUS_EDITEUR', r.refusees);
    }
  }
  if (dispo('diffusions_sociales')) {
    const [r] = (await lire(trous, 'social : diffusions', () => sql`/* m:social_diffusions */ select
        count(*) filter (where envoye_at > now() - ${FENETRE}::interval and etat in ('envoye', 'verifie'))::int publiees,
        count(*) filter (where envoye_at > now() - ${FENETRE}::interval and etat = 'verifie')::int verifiees,
        count(*) filter (where updated_at > now() - ${FENETRE}::interval and etat = 'echec')::int echecs,
        count(*) filter (where created_at <= now() - ${FENETRE}::interval and etat in ('reserve', 'soumis', 'programme', 'envoye'))::int stock_ouvert,
        count(*) filter (where etat = 'envoye')::int envoyes_non_verifies,
        (array_agg(distinct case_id) filter (where created_at > now() - ${FENETRE}::interval))[1:10] ids
      from diffusions_sociales`)) ?? [];
    if (r) {
      Object.assign(F.social, { publiees: n(r.publiees), verifiees: n(r.verifiees), echecs: n(r.echecs), stock_ouvert: n(r.stock_ouvert) });
      F.social.ids = idsSurs([...F.social.ids, ...(r.ids || [])]);
      sortie.go.non_verifies = n(r.envoyes_non_verifies);
      if (r.echecs) ajouterMotif(sortie.motifs, 'DIFFUSION_ECHEC', r.echecs);
    }
  }
  // Qualification par matière (033) : une ligne par matière vue par le relais, écrite seulement quand sa qualification change.
  if (dispo('relais_social_qualifications')) {
    const rows = await lire(trous, 'social : qualifications', () => sql`/* m:social_qualifications */ select classe, count(*)::int n,
        count(*) filter (where motif is not null and motif <> '')::int expliquees,
        -- stock (pas la fenêtre) : matières aujourd'hui silencieuses faute de date du fait — sujet d'arbitrage SOC-NON-DATE (une ligne par matière, table bornée)
        (select count(*)::int from relais_social_qualifications where motif like '%non daté%') non_datees
      from relais_social_qualifications where capte_at > now() - ${FENETRE}::interval or maj_at > now() - ${FENETRE}::interval group by classe`);
    if (rows) {
      const par = Object.fromEntries(rows.map((x) => [x.classe, n(x.n)]));
      const tot = rows.reduce((a, x) => a + x.n, 0), expl = rows.reduce((a, x) => a + x.expliquees, 0);
      const somme = (...k) => k.reduce((a, x) => a + (par[x] ?? 0), 0);
      Object.assign(F.social, { detectees: tot, qualifiees: somme('proposee', 'eligible'), ecartees: somme('non_pertinente', 'documentaire', 'dedupliquee'), par_classe: par,
        taux_qualification_explicable: tot ? Math.round((1000 * expl) / tot) / 1000 : null, non_datees: rows.length ? n(rows[0].non_datees) : null });
    }
  }
  // Réconciliation de CAPTATION, indépendante du relais (mandat du 10/12) : les affaires dont la chaîne éditoriale a APPROUVÉ une nouveauté dans la fenêtre
  // (Maintenance appliquée, mise à jour de fiche, publication, nouvelle affaire) doivent avoir une qualification sociale postérieure à cette approbation —
  // quelle qu'en soit la classe (même « non pertinente »). Sans elle, le relais ne les a jamais vues (défaut de Soyaux : acte du 08/12 appliqué, jamais capté).
  // Une seule lecture bornée par la fenêtre ; les approbations des 6 dernières heures attendent le passage suivant du relais (pas un défaut).
  if (dispo('relais_social_qualifications', 'state_proposals', 'new_case_proposals', 'cases', 'case_events')) {
    // Maille MATIÈRE : chaque approbation donne la clé d'événement que le relais doit qualifier, reconstruite des identifiants existants (statut proposé, événement
    // appliqué, empreinte de la version de fiche) ; la sous-requête rapporte les clés qualifiées de l'affaire depuis l'approbation (bornées par affaire et par date).
    const rows = await lire(trous, 'social : réconciliation de captation', () => sql`/* m:social_captation */ with attendues as (
        select p.case_id, 'maintenance' origine, p.decided_at, p.statut_avant::text avant, p.statut_propose::text apres, p.applied_event_id::text event_id,
               e.event_type::text type, e.libelle_public libelle, null::text hash, null::jsonb ajoutees
          from state_proposals p join cases c using (case_id) join case_events e on e.event_id = p.applied_event_id
         where p.decision = 'ACCEPT' and p.applied_event_id is not null and c.publication_status::text = 'publiée'
           and p.decided_at > now() - ${FENETRE}::interval and p.decided_at < now() - interval '6 hours'
        union all
        select p.payload->'page'->>'case_id', 'mise_a_jour_fiche', p.decided_at, null, null, null, null, null, p.payload->'page'->>'hash', p.payload->'page'->'mise_a_jour'->'ajoutees'
          from new_case_proposals p
         where p.dedup_key like 'fiche|%' and p.decision = 'ACCEPT' and (p.payload->'page'->'mise_a_jour') is not null
           and p.decided_at > now() - ${FENETRE}::interval and p.decided_at < now() - interval '6 hours'
        union all
        select split_part(p.dedup_key, '|', 2), 'publication', p.decided_at, null, null, null, null, null, null, null from new_case_proposals p
         where p.dedup_key like 'publication|%' and p.decision = 'ACCEPT' and p.applied_at is not null
           and p.decided_at > now() - ${FENETRE}::interval and p.decided_at < now() - interval '6 hours')
      select a.*, (select array_agg(q.event_key) from relais_social_qualifications q
                    where q.case_id = a.case_id and greatest(q.capte_at, coalesce(q.maj_at, q.capte_at)) >= a.decided_at) cles
        from attendues a`);
    if (rows) {
      const r = reconcilierCaptation(rows);
      Object.assign(F.social, r);
      if (!r.captation_attendues) trous.push('social.taux_capture : aucune matière approuvée attendue dans la fenêtre — non calculable (pas 1)');
    }
  }
  trous.push('social.taux_capture : unité = matière approuvée (clé d’événement reconstruite) ; « captée » = cette clé qualifiée après l’approbation, quelle qu’en soit la classe. Limites : un acte Maintenance absorbé par une étape de fiche du même type compte capté si une étape de fiche de l’affaire est qualifiée ; une mise à jour de fiche compte captée si une étape de SA version est qualifiée ; les témoignages ajoutés ne sont pas reconstruits (non attendus)');

  // ---- GO TELEGRAM ---------------------------------------------------------------------------------------------------------------------------------------
  if (dispo('telegram_journal')) {
    // clic_abandonne : la contrainte CHECK de 019 (kind) ne l'admet pas ; journaliser() avale l'erreur d'insertion. Sans contrainte élargie, 0 serait un faux zéro.
    const k = await lire(trous, 'GO : contrainte du journal', () => sql`/* m:contrainte_journal */ select pg_get_constraintdef(oid) d from pg_constraint where conname = 'telegram_journal_kind_check'`);
    const abandonJournalisable = k ? (k.length === 0 || k.some((x) => /clic_abandonne/.test(String(x.d)))) : null;
    if (abandonJournalisable === false) trous.push('go.abandonnes : la contrainte telegram_journal_kind_check (migration 019) n’admet pas « clic_abandonne » — ces traces sont rejetées à l’insertion (erreur avalée par journaliser) : non mesurable');
    const clics = await lire(trous, 'GO : journal des clics', () => sql`/* m:go_journal */ select kind, update_id, cle, case when kind = 'clic' then resultat end resultat, at
      from telegram_journal where at > now() - ${FENETRE}::interval and kind in ('clic', 'clic_echec', 'clic_abandonne') order by at`);
    if (clics) {
      const g = sortie.go;
      const recus = new Set(), reussis = new Set(), echoues = [], idsEch = [], devenir = [];
      let enreg = 0, obso = 0, autres = 0;
      for (const c of clics) {
        const u = c.update_id != null ? `u${c.update_id}` : null;
        if (u) recus.add(u);
        if (c.kind === 'clic') {
          if (u) reussis.add(u);
          const issue = String(c.resultat ?? '');
          if (issue === 'enregistree') enreg++;
          else if (issue === 'expiree') obso++;
          else if (RE_ISSUE_ECHOUEE.test(issue)) { echoues.push(u ?? 'clic'); idsEch.push(RE_ID8.test(c.cle ?? '') ? c.cle : u); devenir.push({ id: RE_ID8.test(c.cle ?? '') ? c.cle : u, issue: issue.replace(/[^a-z_ -]/gi, '').slice(0, 40), le: String(c.at ?? '').slice(0, 10) }); }
          else if (!ISSUES_NEUTRES.has(issue)) autres++;
        }
      }
      // Un clic_echec est NON ABOUTI tant qu'aucun traitement réussi du même update_id ne suit ; un clic_abandonne l'est toujours.
      const echecsNonRepris = new Set(clics.filter((c) => c.kind === 'clic_echec' && c.update_id != null && !reussis.has(`u${c.update_id}`)).map((c) => `u${c.update_id}`));
      const abandons = new Set(clics.filter((c) => c.kind === 'clic_abandonne').map((c) => (c.update_id != null ? `u${c.update_id}` : 'abandon')));
      if (clics.some((c) => c.kind !== 'clic' && c.update_id == null)) trous.push('GO : trace d’échec sans update_id — comptée, non identifiable');
      Object.assign(g, {
        recus: recus.size + clics.filter((c) => c.update_id == null).length,
        enregistres: enreg, obsoletes: obso, autres,
        echoues: echoues.length + echecsNonRepris.size + abandons.size,
        abandonnes: abandonJournalisable === false ? null : abandons.size,
        ids_echoues: idsSurs([...idsEch, ...echecsNonRepris, ...abandons], 20),
        // devenir de chaque échec : issue écrite au journal et date (un clic sans update_id reste compté, sans identifiant)
        echecs_detail: [...devenir, ...[...echecsNonRepris].map((id) => ({ id, issue: 'echec_non_repris', le: null })), ...clics.filter((c) => c.kind !== 'clic' && c.update_id == null).map((c) => ({ id: null, issue: String(c.kind), le: String(c.at ?? '').slice(0, 10) }))].slice(0, 20),
      });
    }
  }
  if (dispo('new_case_proposals', 'state_proposals')) {
    const [r] = (await lire(trous, 'GO : application des décisions', () => sql`/* m:go_application */ select
        (select count(*)::int from new_case_proposals where decided_at > now() - ${FENETRE}::interval and decided_by like '%Telegram%' and applied_at is not null) nc_appliques,
        (select count(*)::int from new_case_proposals where decided_by like '%Telegram%' and decision in ('ACCEPT', 'REJECT') and applied_at is null) nc_attente,
        (select count(*)::int from new_case_proposals where decided_by like '%Telegram%' and decision = 'REJECT' and applied_at is null) nc_attente_reject,
        (select count(*)::int from new_case_proposals where decided_by like '%Telegram%' and decision in ('ACCEPT', 'REJECT') and applied_at is null and decided_at <= now() - ${FENETRE}::interval) nc_attente_stock,
        (select count(*)::int from state_proposals where decision = 'ACCEPT' and applied_event_id is null and analysis_action = 'STATE_CHANGE' and decided_at <= now() - ${FENETRE}::interval) sp_attente_stock,
        (select extract(day from now() - min(decided_at))::int from (select decided_at from new_case_proposals where decided_by like '%Telegram%' and decision in ('ACCEPT', 'REJECT') and applied_at is null union all select decided_at from state_proposals where decision = 'ACCEPT' and applied_event_id is null and analysis_action = 'STATE_CHANGE') x) attente_age_max_j,
        (select (array_agg(left(proposal_id::text, 8) order by decided_at))[1:10] from new_case_proposals where decided_by like '%Telegram%' and decision in ('ACCEPT', 'REJECT') and applied_at is null) nc_ids,
        (select count(*)::int from state_proposals where decided_at > now() - ${FENETRE}::interval and decision = 'ACCEPT' and applied_event_id is not null) sp_appliques,
        -- appliquer-decisions.mjs : un ACCEPT d'ENRICHISSEMENT (paroles attribuées) n'écrit AUCUN événement par conception — sans applied_event_id pour toujours.
        -- Seul un changement d'état (STATE_CHANGE) accepté sans événement est une décision réellement non appliquée (ou retenue par un HOLD).
        (select count(*)::int from state_proposals where decision = 'ACCEPT' and applied_event_id is null and analysis_action = 'STATE_CHANGE') sp_attente,
        (select count(*)::int from state_proposals where decision = 'ACCEPT' and applied_event_id is null and analysis_action is distinct from 'STATE_CHANGE') sp_sans_evenement,
        (select (array_agg(left(proposal_id::text, 8) order by decided_at))[1:10] from state_proposals where decision = 'ACCEPT' and applied_event_id is null and analysis_action = 'STATE_CHANGE') sp_ids`)) ?? [];
    if (r) Object.assign(sortie.go, { appliques: n(r.nc_appliques) + n(r.sp_appliques), en_attente: n(r.nc_attente) + n(r.sp_attente),
      en_attente_detail: { affaires_accept: n(r.nc_attente) - n(r.nc_attente_reject), affaires_reject: n(r.nc_attente_reject), etats_accept: n(r.sp_attente), enrichissements_sans_evenement: n(r.sp_sans_evenement), anterieurs_7j: n(r.nc_attente_stock) + n(r.sp_attente_stock), age_max_jours: n(r.attente_age_max_j) }, ids_en_attente: idsSurs([...(r.nc_ids || []), ...(r.sp_ids || [])], 20) });
  }
  trous.push('go.en_attente compte TOUTES les décisions enregistrées non appliquées (flux + stock) ; go.non_verifies = diffusions sociales envoyées non vérifiées (les fiches et Hubs vérifiés en ligne ne sont pas tracés en base)');
  // Un identifiant de proposition seul n'est pas actionnable : affaire et nature de chaque GO échoué ou non appliqué listé (lecture seule).
  const courts = [...(sortie.go.ids_echoues || []), ...(sortie.go.ids_en_attente || [])].filter((x) => /^[0-9a-f]{8}$/.test(x));
  if (courts.length && dispo('new_case_proposals', 'state_proposals')) {
    const rows = await lire(trous, 'GO : affaires des identifiants', () => sql`/* m:go_affaires */
      select left(proposal_id::text, 8) id, split_part(dedup_key, '|', 2) affaire, split_part(dedup_key, '|', 1) nature from new_case_proposals where left(proposal_id::text, 8) = any(${courts})
      union all select left(proposal_id::text, 8), case_id, 'etat' from state_proposals where left(proposal_id::text, 8) = any(${courts})`);
    const soc = dispo('relais_social_propositions') ? await lire(trous, 'GO : propositions sociales des identifiants', () => sql`/* m:go_affaires_social */
      select left(proposal_id::text, 8) id, case_id affaire, 'social' nature from relais_social_propositions where left(proposal_id::text, 8) = any(${courts})`) : null;
    if (rows) sortie.go.affaires = Object.fromEntries([...rows, ...(soc || [])].map((r) => [r.id, `${idsSurs([r.affaire])[0] ?? '?'} (${String(r.nature || 'affaire').slice(0, 12)})`]));
  }

  // ---- MOTIFS (journal : details.trace.motifs, details.codes, details.qualification) --------------------------------------------------------------------
  if (dispo('telegram_journal')) {
    const rows = await lire(trous, 'motifs : journal', () => sql`/* m:motifs_journal */ select details->'trace'->'motifs' tm, details->'codes' codes, details->>'qualification' qualif
      from telegram_journal where kind = 'application' and at > now() - ${FENETRE}::interval and (details ? 'trace' or details ? 'codes' or details ? 'qualification')`);
    if (rows) {
      sortie.motifs.sources.push('telegram_journal.details');
      for (const r of rows) {
        const tm = Array.isArray(r.tm) ? r.tm : [], codes = Array.isArray(r.codes) ? r.codes : [];
        const lot = [...new Set([...tm, ...codes].filter(Boolean))];
        if (!lot.length && r.qualif) lot.push(r.qualif);
        for (const c of lot) ajouterMotif(sortie.motifs, c, 1);
      }
    }
  }
  sortie.motifs.sources.push('state_proposals.analysis_action', 'décisions REJECT/REFUS humaines', 'diffusions_sociales.etat=echec');

  // ---- QUALITÉ (controle-productions.mjs : kind 'application', cle 'controle:<empreinte>', resultat 'signale', details.regle) ----------------------------
  if (dispo('telegram_journal')) {
    const rows = await lire(trous, 'qualité : constats', () => sql`/* m:qualite */ select details->>'regle' regle, count(*)::int n, array_agg(distinct details->>'case_id') filter (where details ? 'case_id') ids from telegram_journal
      where kind = 'application' and cle like 'controle:%' and resultat = 'signale' and at > now() - ${FENETRE}::interval group by 1`);
    if (rows) {
      sortie.qualite.constats = rows.reduce((s, r) => s + n(r.n), 0);
      for (const r of rows) { const k = regleSure(r.regle); sortie.qualite.par_regle[k] = (sortie.qualite.par_regle[k] || 0) + n(r.n); }
      sortie.qualite.ids = idsSurs(rows.flatMap((r) => r.ids || []), 20);
    }
  }
  // ---- MUSE ET PISTES (audit du 23/12) : un passage sans état consigné est un TROU, jamais « aucun signal » ----------------------------------------------
  if (dispo('discovery_etat')) {
    const rows = await lire(trous, 'muse : état des passages', () => sql`/* m:muse_etat */ select cle, valeur from discovery_etat where cle like 'muse:etat:%' and cle >= ${'muse:etat:' + new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10)}`);
    if (rows) for (const r of rows.sort((a, b) => String(a.cle).localeCompare(String(b.cle)))) {
      const [etat, ...kv] = String(r.valeur).split(':'); const o = Object.fromEntries(kv.map((x) => x.split('=')).map(([k, v]) => [k, n(v)]));
      const e = /^[A-Z_]{3,40}$/.test(etat) ? etat : 'INCONNU';
      sortie.muse.jours.push({ jour: String(r.cle).slice(10, 20), etat: e, lus: o.lus ?? null, pistes: o.pistes ?? null, veilles: o.veilles ?? null });
      sortie.muse.par_etat[e] = (sortie.muse.par_etat[e] || 0) + 1;
    }
  }
  if (dispo('pistes_a_qualifier')) {
    const [r] = (await lire(trous, 'pistes : stock', () => sql`/* m:pistes */ select
        count(*) filter (where created_at > now() - ${FENETRE}::interval)::int ecrites,
        count(*) filter (where created_at > now() - ${FENETRE}::interval and emetteur like '%repéré par Muse%')::int muse,
        count(*) filter (where envoyee_le > now() - ${FENETRE}::interval)::int notifiees,
        count(*) filter (where envoyee_le is null)::int attente,
        coalesce(max(extract(day from now() - created_at)) filter (where envoyee_le is null), 0)::int attente_max
      from pistes_a_qualifier`)) ?? [];
    if (r) Object.assign(sortie.muse, { pistes_ecrites: n(r.ecrites), pistes_muse: n(r.muse), pistes_notifiees: n(r.notifiees), pistes_en_attente: n(r.attente), attente_max_jours: n(r.attente_max) });
    const motifs = await lire(trous, 'pistes : motifs', () => sql`/* m:pistes_motifs */ select motif, count(*)::int n from pistes_a_qualifier where created_at > now() - ${FENETRE}::interval group by 1`);
    if (motifs) for (const x of motifs) if (/^[A-Z_]{3,40}$/.test(String(x.motif))) sortie.muse.pistes_par_motif[x.motif] = n(x.n);
    // pistes OUVERTES : notifiées, pas encore tranchées dans data/pistes-decisions.json — visibles jusqu'à décision (aucune adresse, aucun contenu)
    const notifiees = await lire(trous, 'pistes : ouvertes', () => sql`/* m:pistes_ouvertes */ select piste_id, message_id, decouvert_le::text decouvert_le, motif, territoire, hub_id, envoyee_le from pistes_a_qualifier where envoyee_le is not null`);
    if (notifiees) {
      const decisions = chargerDecisionsPistes();
      let hubs = []; try { hubs = readdirSync('data/hub-matiere').filter((f) => /^[a-z0-9-]+\.json$/.test(f) && f !== 'isoles.json').map((f) => f.slice(0, -5)); } catch { hubs = []; }
      sortie.muse.ouvertes = pistesOuvertes(notifiees, decisions, { hubs });
      sortie.muse.decisions = decisions.size;
      // ÉTATS des contributions (lib/contributions.mjs) : « notifiée » n'est pas « traitée ». Codes, âges et références seulement.
      const toutes = await lire(trous, 'contributions : états', () => sql`/* m:contributions */ select piste_id, decouvert_le::text decouvert_le, envoyee_le from pistes_a_qualifier`);
      const memo = toutes && dispo('discovery_etat') ? await lire(trous, 'contributions : mémoire', () => chargerMemoire(sql)) : null;
      if (memo) {
        const { etats, ...chiffres } = indicateurs({ lignes: toutes, memoire: memo, redigees: chargerInstructions(), decisionsFichier: decisions, publiees: chargerMagasin(), aujourdhui: new Date().toISOString().slice(0, 10) }); const parEtat = {};
        for (const e of etats) { const x = (parEtat[e.etat] ??= { n: 0, age_max: 0, refs: [] }); x.n++; x.age_max = Math.max(x.age_max, e.age_jours); if (x.refs.length < 12) x.refs.push(e.ref); }
        sortie.muse.contributions = parEtat; sortie.muse.contributions_chiffres = { mode: activation(chargerActivation()).mode, ...chiffres };
        // Décisions prises par bouton : elles closent la piste comme une entrée du fichier versionné.
        const closes = new Set(etats.filter((e) => ['VALIDEE_A_INTEGRER', 'PUBLIEE', 'SANS_SUITE', 'TRAITEE'].includes(e.etat) && !decisions.has(e.ref)).map((e) => e.ref));
        sortie.muse.ouvertes = sortie.muse.ouvertes.filter((p) => !closes.has(p.ref)); sortie.muse.decisions += closes.size;
      }
    }
  }
  trous.push('pistes : la décision (traitée / rejetée) vit dans data/pistes-decisions.json, pas en base — une piste reste ouverte tant qu\'elle n\'y figure pas');
  trous.push('qualite.recidives : controle-productions ne journalise une clé qu’une fois (contrôle « deja » avant insertion) ; une récidive n’écrit rien — non mesurable depuis le journal');
  trous.push('qualite : seuls les défauts de SÛRETÉ visibles sur le site, dont l’alerte Telegram est partie, sont journalisés ; les constats édito et hors site ne vont qu’au résumé du job');

  return assainir(sortie);
}

/** Date (AAAA-MM-JJ) du dernier commit touchant la matière d'un dossier ; null sans historique git (n/m, jamais « aucune »). */
export function derniereRedaction(slug) {
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return null;
  try { return execFileSync('git', ['log', '-1', '--format=%cs', '--', `data/hub-matiere/${slug}.json`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null; } catch { return null; }
}

/** Fonction pure : par dossier, propositions de la semaine / totales / sans suite > 14 j, avec les affaires concernées. */
export function propositionsDossiers(rows, redaction, aujourdhui = new Date()) {
  const j7 = new Date(aujourdhui.getTime() - 7 * 864e5).toISOString().slice(0, 10);
  const j14 = new Date(aujourdhui.getTime() - 14 * 864e5).toISOString().slice(0, 10);
  const par = {};
  for (const r of rows) {
    const [, slug, id] = String(r.cle).split(':');
    if (!slug || !/^[a-z0-9-]{2,60}$/.test(slug)) continue;
    const d = (par[slug] ??= { semaine: 0, total: 0, sans_suite_14j: 0, derniere_redaction: redaction(slug), ids: [], ids_sans_suite: [] });
    d.total++; if (r.le >= j7) d.semaine++;
    if (id) d.ids.push(id);
    if (r.le < j14 && (d.derniere_redaction == null || d.derniere_redaction < r.le)) { d.sans_suite_14j++; if (id) d.ids_sans_suite.push(id); }
  }
  return par;
}

function ajouterMotif(m, code, nb) {
  const k = cleMotif(code);
  if (!k || k.length > 60) return;
  const classe = SYNTHETIQUES[k] ?? CLASSE_SORTIE[expliquer(k).classe] ?? 'a_qualifier';
  m.par_code[k] = (m.par_code[k] || 0) + Number(nb);
  m.par_classe[classe] = (m.par_classe[classe] || 0) + Number(nb);
}

/** Libellé de règle (liste fermée de controle-productions.mjs) : jamais d'URL ni de texte long. */
const regleSure = (r) => { const s = String(r ?? 'regle_inconnue').trim().slice(0, 80); return /https?:|www\./i.test(s) ? 'regle_masquee' : s || 'regle_inconnue'; };

/** Garde finale (dépôt public) : aucune chaîne avec URL ; les listes d'identifiants ne gardent que des identifiants sûrs. */
export function assainir(o) {
  if (Array.isArray(o)) return o.map(assainir);
  if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).map(([k, v]) => [/https?:/i.test(k) ? 'cle_masquee' : k, /^ids/.test(k) && Array.isArray(v) ? idsSurs(v, 20) : assainir(v)]));
  if (typeof o === 'string') return /https?:\/\/|www\./i.test(o) ? '[masqué]' : o;
  return o;
}
