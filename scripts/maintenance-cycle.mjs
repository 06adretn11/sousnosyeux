#!/usr/bin/env node
// =====================================================================
// scripts/maintenance-cycle.mjs
//
// Chaîne de maintenance : relie la veille existante à la qualification
// existante. Ne réinvente ni l'une ni l'autre.
//
//   watch-updates.mjs → [ CE SCRIPT ] → etat-affaire / DeepSeek → state_proposals
//                            │
//                            └──────────────────────────────────→ case_checks
//
// DEUX MODES.
//
//  ● par défaut — PAR CLAIM (MAINTENANCE LOOP #2)
//      résultats bruts
//        → routage prudent   (lib/routage-veille : titre = où regarder, jamais quoi croire)
//        → claims candidats  (regroupement sûr des redites)
//        → recherche de PREUVE par claim (lib/preuve-claim : établissement + commune +
//          acte, première source lisible qui nomme l'un et l'autre et énonce l'autre)
//        → compréhension (pipeline existant : contrat v2, gardes appel / finalité /
//          citation littérale, + garde de régression)
//        → propositions, sous validation humaine.
//      On ne cherche PLUS à résoudre l'URL Google News d'origine.
//
//  ● `--legacy` — l'ancien chemin (une URL à résoudre par fait, pont manuel
//      `data/maintenance-urls.json`). Conservé pour comparer AVANT/APRÈS sur
//      un même rapport de veille.
//
// Aucune écriture dans `cases`. `--dry-run` : entonnoir seul, 0 écriture en base
// (les pages et le modèle sont tout de même lus).
//
// Usage :
//   node scripts/maintenance-cycle.mjs --dry-run --moteur <modèle> --contrat v2
//   node scripts/maintenance-cycle.mjs --rapport <watch-report.json> --etat-du-rapport
//        └─ rejoue un rapport figé avec l'état judiciaire tel qu'il était DANS le rapport
//   --ignorer-connus   ne pas écarter les claims déjà couverts par `case_events`
//   --sans-memoire     rejeu : ignorer `case_checks.vus` (titres et claims mémorisés)
//   --sans-preuve      s'arrêter aux claims (aucune recherche, aucun modèle)
//   --legacy           ancien chemin
//   --case FR-2026-0029
//
// Sur poste Cdiscount : NODE_TLS_REJECT_UNAUTHORIZED=0.
// =====================================================================

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { connecter } from './lib/neon.mjs';
import { extraireCorps } from './lib/corps-article.mjs';
import { etatAffaire, fingerprint, empreinteStable, PRIMITIVE_VERSION, rattacher } from './lib/etat-affaire.mjs';
import { comprendre, evidenceLitterale, contratVersion } from './lib/comprendre-source.mjs';
import { assurerArticle, enregistrerProposition } from './lib/persist-etat-affaire.mjs';
import {
  ROUTAGE_VERSION, construireContexte, router, clusteriser, cleClaim, lireCleClaim,
  claimDejaEtabli, memoireFaitEcran, versionAuMoins, requetePreuve, actes, estRegression, STAGE_ACTE, jetonsEtab, racineCommune,
  suffisance, entreeCache, entreeDepuisBase, evenementDejaValide,
} from './lib/routage-veille.mjs';
import { issueIncompatible } from './lib/stade-judiciaire.mjs';
import { trouverSources, canonique, lirePage } from './lib/preuve-claim.mjs';
import { suivrePistes, estFaitDeTerritoireNomme, PISTES_PAR_SOURCE } from './lib/pistes.mjs';
import { extraireReactions, dateEcrite, separerParPortee } from './lib/evenement-institutionnel.mjs';
import { dejaConnu, dejaConnuChezVoisines } from './lib/nouveaute.mjs';
import { extraireParoles, PAROLES_VERSION } from './lib/paroles-attribuees.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const A = process.argv.slice(2);
const DRY = A.includes('--dry-run');
const LEGACY = A.includes('--legacy');
const SANS_PREUVE = A.includes('--sans-preuve');
const IGNORER_CONNUS = A.includes('--ignorer-connus');
const SANS_MEMOIRE = A.includes('--sans-memoire'); // rejeu : ni titres déjà vus, ni claims mémorisés
const ETAT_DU_RAPPORT = A.includes('--etat-du-rapport');
const val = (flag) => (A.includes(flag) ? A[A.indexOf(flag) + 1] : null);
const ONLY = val('--case');
const RAPPORT = val('--rapport');
// Publications publiques des organismes suivis (data/associations-watchlist.json). Désactivé par défaut : activé par sny-cycle après GO.
//   --memoire-sources <fichier.json>  mémoire ISOLÉE des essais (jamais la production) · --sources-fixtures <dossier>  documents réels figés
//   --apercu <fichier.json>           prévisualisation des documents, destinations et messages · --maintenant <ISO>  horloge des essais
const SOURCES_SUIVIES = A.includes('--sources-suivies');
const MEMOIRE_SOURCES = val('--memoire-sources');
const SOURCES_FIXTURES = val('--sources-fixtures');
// PILOTE Instagram (Business Discovery) : DÉSACTIVÉ par défaut, aucun workflow ne le passe. Nécessite `--sources-suivies`, META_GRAPH_TOKEN et `_meta.instagram` du registre.
const INSTAGRAM_PILOTE = A.includes('--instagram-pilote');
// LECTURE de l'archive Muse (dépôt privé sny-muse-inbox, lecture seule) : DÉSACTIVÉE par défaut, aucun workflow ne la passe (docs/industrialisation/MUSE_ENRICHISSEMENT_1.md).
//   --muse-inbox  active l'étape · --muse-fichier <fichier.md>  rejeu depuis un fichier local (nom AAAA-MM-JJ.md) · --muse-commit <sha>  commit dont il provient
//   --muse-originaux <fichier.json>  originaux des publications (rejeu : aucun appel Instagram) · --muse-budget <n>  appels Instagram de l'étape (défaut 6)
//   --muse-jours <n>  jours d'archive relus à chaque passage (défaut 2, borné à 31) : les permaliens déjà traités sont reconnus par la mémoire, jamais retraités
//                     (une fenêtre large rattrape un retard ou une panne sans rejeu manuel ; coût : un appel GitHub par jour lu)
//   --muse-depuis <AAAA-MM-JJ>  rattrapage UNIQUE : tant que discovery_etat ne porte pas « muse:rattrapage:<date> », la fenêtre
//                     est élargie jusqu'à cette date (31 jours max) ; la clé n'est consignée qu'après un passage sans
//                     DEFAUT_RACCORDEMENT, puis la fenêtre nominale (--muse-jours) reprend d'elle-même
const MUSE_INBOX = A.includes('--muse-inbox');
// `rules` = déterministe local. Toute autre valeur = modèle OpenRouter.
// Mesuré sur `docs/industrialisation/gold-set-v1.json` : rules 4/12,
// gpt-5-nano 9/12. Le défaut reste `rules` tant que la décision n'est pas
// prise par un humain — ce script ne bascule pas de moteur tout seul.
const MOTEUR = val('--moteur') || 'rules';

// Contrat de compréhension. `--contrat v2` charge celui qui a été FIGÉ
// et mesuré en SOURCE_UNDERSTANDING #2 — importé, jamais recopié, pour
// qu'il n'existe qu'un seul texte de prompt et une seule empreinte.
const CONTRAT_V2 = val('--contrat') === 'v2';
const CONTRAT = CONTRAT_V2
  ? await import('./lib/source-understanding-contract.mjs')
  : null;

const UA = 'sousnosyeux-observatoire/0.1 (experimentation; contact@sousnosyeux.org)';
const DELAI_SANS_PREUVE_JOURS = 7; // un claim sans preuve est réessayé au bout d'une semaine

// --- clés stables -----------------------------------------------------
// L'identifiant Google News change d'un run à l'autre pour un même
// article : il ne peut pas servir de clé de mémoire. Le couple
// (titre normalisé, domaine éditeur) est stable.
const norm = (s) => (s || '').toLowerCase().normalize('NFD')
  .replace(/[̀-ͯ]/g, '').replace(/\s+-\s+[^-]*$/, '')
  .replace(/[^a-z0-9]+/g, ' ').trim();
const domaine = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return '?'; } };
const cle = (a) => `${norm(a.title)}|${domaine(a.source_domain || a.url || '')}`;

// --- entrées ----------------------------------------------------------
// `--paroles-connues FR-…,POC-…` : REPRISE PONCTUELLE des sources déjà connues de ces affaires, jamais qualifiées pour leurs paroles (aucune veille, aucun rapport). Hors workflow : un appel humain, une fois.
const PAROLES_CONNUES = new Set((val('--paroles-connues') || '').split(',').map((x) => x.trim()).filter((x) => /^[A-Za-z0-9-]{3,30}$/.test(x)));
const rapport = PAROLES_CONNUES.size ? { results: [] } : JSON.parse(readFileSync(RAPPORT ? resolve(ROOT, RAPPORT) : resolve(ROOT, 'data/watch-report.json'), 'utf8'));
const pontPath = resolve(ROOT, 'data/maintenance-urls.json');
const pont = existsSync(pontPath) ? JSON.parse(readFileSync(pontPath, 'utf8')) : {};

const { sql } = connecter();

const fiches = await sql`
  select c.case_id, c.etablissement, c.commune, c.departement,
         c.type_structure::text as type_structure,
         c.role_mis_en_cause::text as role_mis_en_cause,
         c.type_affaire::text as type_affaire,
         c.statut_judiciaire::text as statut_judiciaire,
         c.enfants_concernes_public::text as enfants_concernes_public,
         (select json_agg(json_build_object('media', s.media, 'publication_date', s.publication_date, 'url', s.url))
            from sources s where s.case_id = c.case_id) as sources
  from cases c`;
const parId = new Map(fiches.map((f) => [f.case_id, f]));

// AFFAIRES SŒURS : même établissement, même commune, affaires distinctes (Aqueduc animateur /
// enseignant ; Saint-Dominique 7e). Mesuré au premier run réel : le verdict de l'animateur
// d'Aqueduc a produit trois propositions « condamnation » sur la fiche de l'ENSEIGNANT. Une
// source qui nomme l'établissement ne départage plus : le rôle doit être confirmé, et si les
// deux affaires ont le même rôle, plus rien ne peut trancher sans un humain (aucune fusion).
const cleEtab = (f) => `${jetonsEtab(f.etablissement, { saint: true }).join(' ')}|${racineCommune(f.commune)}`;
const parEtab = new Map();
for (const f of fiches) parEtab.set(cleEtab(f), [...(parEtab.get(cleEtab(f)) || []), f]);
const soeursDe = (f) => (parEtab.get(cleEtab(f)) || []).filter((x) => x.case_id !== f.case_id);

// Contexte de routage : tous les établissements connus (pour savoir qu'un titre
// parle d'ailleurs), les sources connues (chronologie), les événements validés.
const ctx = construireContexte({
  fiches,
  etablissements: await sql`select case_id, etablissement, commune from case_establishments`,
  derniereSource: new Map(fiches.map((f) => [f.case_id,
    (f.sources || []).map((s) => s.publication_date).filter(Boolean).map((d) => String(d).slice(0, 10)).sort().pop() || null])),
  // `--ignorer-connus` (rejeu d'un rapport figé) : les événements validés APRÈS le rapport ne
  // doivent pas dater l'état — ce serait utiliser l'avenir pour exclure du passé.
  evenements: IGNORER_CONNUS ? [] : await sql`select case_id, event_type::text as event_type, event_date::text as event_date,
                               statut_apres::text as statut_apres, libelle_public from case_events`,
});

// MÉMOIRE RÉVOCABLE. On ne retient que les examens conduits par la version
// COURANTE de la primitive. Un `vus` écrit par une version depuis corrigée
// ne doit plus faire écran : sinon réparer le moteur ne ferait jamais
// revenir les articles qu'il avait mal lus (cas `FR-2026-0029`, où le
// corps porte la condamnation et la primitive n'extrait rien).
// Le grain de révocation est (version de primitive, MOTEUR) : changer de
// moteur doit faire revenir les articles, sinon une mauvaise lecture
// resterait définitive. Mesuré : sans le filtre sur `engine`, les 12
// articles lus par `rules` ne repassaient jamais devant le modèle.
const checks = await sql`
  select case_id, vus, checked_at from case_checks
  where primitive_version is not distinct from ${PRIMITIVE_VERSION}
    and engine is not distinct from ${MOTEUR}`;
const dejaVus = new Map();
const claimsMemorises = new Map();
// RÉEXAMENS CIBLÉS après correction (data/reexamens-cibles.json) : affaire → version de routage exigée d'une mémoire SANS_PREUVE pour qu'elle fasse encore écran.
const REEXAMENS = new Map();
{
  const f = resolve(ROOT, 'data/reexamens-cibles.json');
  if (existsSync(f)) for (const x of JSON.parse(readFileSync(f, 'utf8')).reexamens || []) for (const id of x.cases || []) {
    if (!REEXAMENS.has(id) || versionAuMoins(x.depuis_version, REEXAMENS.get(id))) REEXAMENS.set(id, x.depuis_version);
  }
}
for (const c of SANS_MEMOIRE ? [] : checks) {
  if (!dejaVus.has(c.case_id)) dejaVus.set(c.case_id, new Set());
  for (const v of (c.vus || [])) {
    const cl = lireCleClaim(v);
    if (cl) {
      // « SANS_PREUVE » est réessayable : il expire. ETABLI / REJETE font écran.
      if ((cl.verdict === 'SANS_PREUVE' || cl.verdict === 'REVIEW_REQUIRED') && Date.now() - Date.parse(c.checked_at) > DELAI_SANS_PREUVE_JOURS * 864e5) continue;
      if (!claimsMemorises.has(cl.case_id)) claimsMemorises.set(cl.case_id, []);
      claimsMemorises.get(cl.case_id).push({ ...cl, vu_le: c.checked_at });
    } else dejaVus.get(c.case_id).add(v);
  }
}

// Analyses déjà produites, par (affaire, article, empreinte, moteur).
// On garde aussi les faits et le rattachement : une analyse RÉUTILISÉE doit passer le
// même test de suffisance qu'une analyse neuve (citation littérale + acte du claim),
// sinon un vieux « STATE_CHANGE » ferait preuve pour n'importe quel claim.
const analysesFaites = new Map(
  (await sql`select case_id, article_id, content_fingerprint, engine, analysis_action,
                    facts, statut_propose, event_date::text as event_date,
                    payload->>'rattachement' as rattachement, payload->>'_claim' as claim, payload->>'empreinte_stable' as stable,
                    payload->'_evidence' as ev, payload->>'_evidence_invalide' as evinv
             from state_proposals where analysis_action is not null
              -- les lignes « +reactions » portent les réponses publiques d'un article, pas son analyse judiciaire : jamais une mémoire d'analyse
              and primitive_version not like '%+reactions'`)
    // Une analyse est aussi retrouvée par son EMPREINTE STABLE (encarts tournants exclus, cf. empreinteStable) : même lecture, aucun nouvel appel au modèle.
    .flatMap((a) => [[`${a.case_id}|${a.article_id}|${a.content_fingerprint}|${a.engine}`, entreeDepuisBase(a)],
      ...(a.stable ? [[`${a.case_id}|${a.article_id}|s:${a.stable}|${a.engine}`, entreeDepuisBase(a)]] : [])]));

// Réponses publiques DÉJÀ consignées (libellé public d'un événement institutionnel) : une information déjà connue n'est pas reproposée.
const libellesConnus = new Map();
// MÉMOIRE DES FAITS d'une affaire = événements consignés (case_events) + faits structurés déjà VALIDÉS (state_proposals ACCEPT, y compris
// ceux de portée territoire qui n'ont pas de ligne case_events) : on compare des FAITS, jamais des articles.
const memoireFaits = new Map();
const noterFait = (case_id, f) => {
  if (!libellesConnus.has(case_id)) libellesConnus.set(case_id, new Set());
  if (f.libelle_public) libellesConnus.get(case_id).add(f.libelle_public);
  if (!memoireFaits.has(case_id)) memoireFaits.set(case_id, []);
  memoireFaits.get(case_id).push(f);
};
for (const e of await sql`select case_id, event_type::text event_type, event_date::text event_date, libelle_public from case_events`) noterFait(e.case_id, e);
for (const e of await sql`select p.case_id, f.fait->>'event_type' event_type, f.fait->>'event_date' event_date, f.fait->>'event_period' event_period, f.fait->>'libelle_public' libelle_public
                            from state_proposals p cross join lateral jsonb_array_elements(p.facts) f(fait) where p.decision = 'ACCEPT'`) noterFait(e.case_id, e);

// ARBITRAGES HUMAINS PERSISTÉS. Un rattachement (affaire, article) déjà accepté par un humain
// (`state_proposals.decision = ACCEPT`, décideur non machine) n'est jamais redemandé : il remplace
// l'avis du modèle sur le rattachement. Aucune exception codée en dur — c'est la décision rendue
// le 25/09/2026 (ex. FR-2026-0027, « rattachement accepté humainement pour CE cas ») qui parle.
// Ce sont des DÉCISIONS, pas de la mémoire de cycle : `--sans-memoire` ne les ignore pas.
const arbitresPar = new Map();
for (const d of await sql`select p.case_id, a.url from state_proposals p join articles a using (article_id)
                          where p.decision = 'ACCEPT' and p.decided_by not ilike '%agent%' and a.url is not null`) {
  if (!arbitresPar.has(d.case_id)) arbitresPar.set(d.case_id, new Set());
  arbitresPar.get(d.case_id).add(canonique(d.url));
}
// Sources DÉJÀ examinées et fermées (HTTP 4xx) : `source_resolutions` (migration 012) les
// mémorise, réessayables au bout de 14 jours. Aucune table nouvelle.
const DELAI_ECHEC_JOURS = 14;
const echecsConnus = new Map(
  (SANS_MEMOIRE ? [] : await sql`select publisher_url, fetch_status, checked_at from source_resolutions
                                 where resolution_method = 'RECHERCHE_PAR_CLAIM' and fetch_status like 'HTTP 4%'`)
    .filter((e) => Date.now() - Date.parse(e.checked_at) < DELAI_ECHEC_JOURS * 864e5)
    .map((e) => [e.publisher_url, e.fetch_status]));
async function noterEchec(url, motif, case_id) {
  if (DRY) return;
  // La mémoire ne doit jamais tuer le cycle : une écriture ratée se dit, elle n'arrête rien.
  try {
    await sql`
    insert into source_resolutions (doc_key, case_ids, publisher_domain, publisher_url, resolution_method,
                                    fetch_status, failure_reason, checked_at)
    values (${'url|' + url}, ${JSON.stringify([case_id])}, ${domaine(url)}, ${url}, 'RECHERCHE_PAR_CLAIM',
            ${motif}, ${motif}, now())
    on conflict (doc_key) do update set fetch_status = excluded.fetch_status,
      failure_reason = excluded.failure_reason, checked_at = now(),
      case_ids = (select jsonb_agg(distinct v) from jsonb_array_elements(source_resolutions.case_ids || excluded.case_ids) v)`;
  } catch (e) { console.error(`  ! mémoire source non écrite (${String(e.message).slice(0, 80)})`); }
}
const SORTIE_DE_ACTION = { NO_CHANGE: 'NO_CHANGE', ENRICHMENT: 'NEW_SOURCE_NO_STATE_CHANGE',
  STATE_CHANGE: 'STATE_CHANGE_CANDIDATE', AMBIGUOUS: 'AMBIGUOUS' };

/** Compréhension par modèle, au même contrat de sortie que la primitive. */
async function viaModele({ fiche, article, modele, F }) {
  const { reponse, cout } = await comprendre({ fiche, article, modele, contrat: CONTRAT });
  F.appels_llm++;
  F.input_tokens += cout.input_tokens || 0;
  F.output_tokens += cout.output_tokens || 0;
  F.cout_usd += cout.cout_usd || 0;
  if (!reponse) throw new Error('JSON illisible rendu par le modèle');

  const inventees = evidenceLitterale(reponse, article.body);
  if (inventees.length) F.evidence_inventee++;

  // ---------------------------------------------------------------
  // GARDES DÉTERMINISTES — posées avant que quoi que ce soit atteigne
  // l'humain. Elles ne corrigent pas le modèle, elles rabattent ses
  // sorties vers l'abstention.
  // ---------------------------------------------------------------
  const gardes = [];
  const verifiees = (reponse.evidence || []).filter((e) => !inventees.includes(e));

  // GARDE A — APPEL. Mesuré en SOURCE_UNDERSTANDING #2 : sur l'article
  // de Vic-la-Gardiole, le modèle lit « la COUR D'APPEL a ordonné la
  // remise en liberté » et en déduit qu'un appel a été interjeté. Il
  // confond la juridiction avec la voie de recours. `appeal: YES`
  // n'est donc retenu que si une citation littérale porte un acte
  // d'interjection, et non le seul nom de la juridiction.
  // Première version trop étroite : elle ne couvrait pas l'imparfait, et
  // a dégradé à tort un appel réellement établi (« le parquet a annoncé
  // qu'il FAISAIT appel de cette relaxe », POC-09, premier cycle réel).
  // Le radical `fai\w*` couvre fait / faisait / faisant / faire.
  // La négative écarte « faire appel À » — recourir à quelqu'un — qui
  // n'est pas une voie de recours.
  // Éprouvée sur 12 formulations réelles : experiments/maintenance-2/test-garde-appel.mjs
  const ACTE_APPEL = /\b(?:fai\S*|f(?:ont|era|eront))\s+(?:un\s+)?appel(?!\s+(?:à|aux|au)\s)|\binterjet\S*\s+(?:un\s+)?appel\b|\bappel\s+(?:a été|est|avait été)\s+interjeté\b|\bse\s+pourvoi\S*/i;
  if (reponse.appeal === 'YES' && !verifiees.some((e) => ACTE_APPEL.test(e))) {
    gardes.push('GARDE_A_APPEL — « appel » non adossé à un acte d\'interjection cité : ramené à UNKNOWN');
    reponse.appeal = 'UNKNOWN';
  }

  // GARDE B — FINALITÉ. Pour ce premier cycle, aucun caractère
  // définitif n'est accepté automatiquement : la finalité n'est pas une
  // information de presse (SOURCE_EVIDENCE #1). UNKNOWN est une sortie
  // correcte.
  if (reponse.finality === 'DEFINITIVE') {
    gardes.push('GARDE_B_FINALITE — caractère définitif proposé : jamais accepté automatiquement, ramené à UNKNOWN');
    reponse.finality = 'UNKNOWN';
  }

  // EVIDENCE_INVALID — une proposition sans une seule citation
  // retrouvée mot pour mot ne doit pas atteindre l'humain comme preuve.
  const evidenceInvalide = (reponse.evidence || []).length > 0 && verifiees.length === 0;
  if (evidenceInvalide) gardes.push('EVIDENCE_INVALID — aucune citation retrouvée littéralement dans la source');

  // GARDE C — RÉGRESSION. Un article récent qui RACONTE une enquête ancienne
  // ne rouvre pas l'état : une proposition dont l'état cible est plus en
  // arrière que l'état courant n'est jamais une proposition de changement,
  // c'est une ambiguïté. Une régression n'est admise que si l'événement et
  // sa chronologie sont établis — ce que ce garde ne peut pas juger : il
  // rabat donc vers l'humain.
  // Vaut aussi pour AMBIGUOUS : une proposition « ambiguë » qui porterait quand même un état cible
  // en arrière (mesuré : Aqueduc, « procès » → « enquête ») resterait lisible comme une régression.
  const regression = ['STATE_CHANGE', 'AMBIGUOUS'].includes(reponse.expected_action)
    && estRegression(fiche.statut_judiciaire, reponse.resulting_state);
  if (regression) gardes.push(`GARDE_C_REGRESSION — « ${fiche.statut_judiciaire} » → « ${reponse.resulting_state} » : régression non établie, ramenée à AMBIGUOUS`);

  // GARDE D — NATURE D'ISSUE (28/12/2026). Condamnation, relaxe et alternative aux poursuites sont des natures distinctes : une alternative exige une
  // clôture APRÈS EXÉCUTION citée (une mesure proposée ou en cours n'établit rien) ; une citation d'alternative n'établit ni relaxe ni condamnation.
  // Rabat vers la relecture humaine, comme la garde C.
  const natureKo = reponse.expected_action === 'STATE_CHANGE' ? issueIncompatible(reponse.resulting_state, verifiees) : null;
  if (natureKo) gardes.push(`GARDE_D_NATURE_ISSUE — « ${reponse.resulting_state} » : ${natureKo}, ramenée à AMBIGUOUS`);

  // Le modèle ne respecte pas toujours le schéma : observé `event_date`
  // à "UNKNOWN" au lieu de null, ce que Postgres refuse. On n'accepte
  // qu'une date ISO ; tout le reste devient null. Ne jamais faire
  // confiance à la forme de la réponse, seulement à son contenu.
  const dateISO = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : null);
  const etat = (v) => (v && v !== 'UNKNOWN' && v !== 'null' ? v : null);

  // Une evidence invalide bloque la proposition : on retombe sur une
  // demande de relecture, jamais sur un changement d'état.
  const change = !evidenceInvalide && !regression && !natureKo
    && (reponse.expected_action === 'STATE_CHANGE' || reponse.expected_action === 'AMBIGUOUS');
  return {
    case_id: fiche.case_id,
    article_id: article.article_id,
    content_fingerprint: article.content_fingerprint,
    empreinte_stable: article.empreinte_stable || null,
    version: CONTRAT_V2 ? CONTRAT.CONTRAT_VERSION : contratVersion(),
    _gardes: gardes,
    _evidence_invalide: evidenceInvalide,
    _claim: reponse.claim || null,
    _scope: reponse.scope || null,
    _evidence: verifiees,
    rattachement: reponse.relevant_to_case === false ? 'NON_RATTACHABLE'
      : (reponse.relevant_to_case === 'AMBIGU' ? 'DOUTEUX' : 'OK'),
    CURRENT_STATE: { statut_judiciaire: fiche.statut_judiciaire },
    PROPOSED_CHANGE: change && etat(reponse.resulting_state) ? { vers: reponse.resulting_state } : 'NO_CHANGE',
    statut_propose: change ? etat(reponse.resulting_state) : null,
    EVENT_DATE: dateISO(reponse.event_date),
    SOURCE_DATE: article.publication_date || null,
    transition: null,
    // Le contrat v2 rend DEFINITIVE / NON_DEFINITIVE / UNKNOWN ; la
    // colonne n'accepte que definitive / non_definitive / inconnue.
    // Traduction au seul point de contact avec la base — ni le contrat
    // figé ni le schéma ne sont touchés.
    finalite: { DEFINITIVE: 'definitive', NON_DEFINITIVE: 'non_definitive', UNKNOWN: 'inconnue' }[reponse.finality]
      ?? etat(reponse.finality),
    surveillance: reponse.appeal === 'YES' ? [{ code: 'APPEL_EN_COURS', motif: 'appel rapporté par la source' }] : [],
    inconnues: reponse.appeal === 'UNKNOWN' ? ['finalité de la décision inconnue'] : [],
    RATIONALE: `${reponse.expected_action} — ${modele} · ${(reponse.evidence || []).slice(0, 2).join(' | ') || 'sans citation'}`,
    REQUIRES_HUMAN_REVIEW: true,
    review_reasons: [...(inventees.length ? ['citation non littérale rendue par le modèle'] : []),
      ...gardes.filter((g) => g.startsWith('GARDE_C') || g.startsWith('EVIDENCE_INVALID'))],
    NEW_EVIDENCE: { events: dateISO(reponse.event_date) ? [{ event_type: reponse.event_type, event_date: dateISO(reponse.event_date) }] : [] },
    _action_modele: regression ? 'AMBIGUOUS' : reponse.expected_action,
    // Un « fait » adossé à une citation fabriquée n'est pas un fait. La
    // migration 009 documente `facts` comme portant des citations
    // littérales : le code doit l'appliquer, pas seulement le promettre.
    // On ne conserve que les citations retrouvées mot pour mot dans le
    // corps, et on n'écrit aucun fait s'il n'en reste aucune.
    _facts: (() => {
      if (!reponse.event_type) return [];
      const verifiees = (reponse.evidence || []).filter((e) => !inventees.includes(e));
      if (!verifiees.length) return [];
      return [{
        event_type: reponse.event_type, event_date: dateISO(reponse.event_date),
        // Fait rapporté sans jour (« en juin 2026 ») : la période est conservée telle qu'écrite, le jour n'est jamais inventé,
        // et la date de l'article n'est jamais prise pour celle du fait.
        event_period: dateISO(reponse.event_date) ? null : dateEcrite(verifiees.join(' '), String(article.publication_date || '').slice(0, 10) || null).periode,
        resulting_state: etat(reponse.resulting_state), finality: etat(reponse.finality),
        appeal: reponse.appeal, evidence: verifiees,
      }];
    })(),
  };
}

// --- entonnoir --------------------------------------------------------
const F = {
  affaires: 0, bruts: 0, deja_vus: 0, doublons: 0, non_pertinents: 0,
  candidats: 0, corroborants: 0, representants: 0,
  url_non_resolue: 0, fetch_echoue: 0, qualifies: 0,
  NO_CHANGE: 0, NEW_SOURCE_NO_STATE_CHANGE: 0, STATE_CHANGE_CANDIDATE: 0,
  AMBIGUOUS: 0, SOURCE_ACCESS_BLOCKED: 0, SOURCE_REVIEW_REQUIRED: 0,
  propositions_ecrites: 0, propositions_deja_presentes: 0, reactions_nouvelles: 0, propositions_reactions: 0, sources_connues_qualifiees: 0, sources_connues_inaccessibles: 0, pistes_suivies: 0, pistes_inaccessibles: 0, faits_deja_connus: 0,
  appels_llm: 0, fetches: 0, octets: 0,
  analyses_ecrites: 0, analyses_reutilisees: 0, evidence_inventee: 0,
  input_tokens: 0, output_tokens: 0, cout_usd: 0,
  // --- mode par claim ---
  routage_version: ROUTAGE_VERSION,
  POTENTIAL_UPDATE: 0, CONTEXT_ONLY: 0, WRONG_SCOPE_CERTAIN: 0,
  HISTORICAL_OR_ALREADY_KNOWN_CERTAIN: 0, UNCERTAIN: 0,
  continuent: 0, claims: 0, claims_deja_verifies: 0, claims_deja_etablis: 0, claims_a_prouver: 0,
  recherches_preuve: 0, claims_avec_candidat: 0, claims_preuve_suffisante: 0,
  claims_lus_sans_preuve: 0, claims_sans_source: 0, claims_stop_sans_preuve: 0,
  decisions_deja_prises: 0, claims_ambiguite_nouvelle: 0, claims_arbitre_preuve: 0,
  claims_changement_etat: 0, claims_depasses: 0, claims_meme_document: 0, pages_deja_inaccessibles: 0, garde_regression: 0, regression_evitee: 0, docs_lus_par_modele: 0,
};
const detail = [];
const t0 = Date.now();
const cacheDocs = new Map();       // url → page lue, partagé entre claims et affaires
const cacheAnalyses = new Map();   // (affaire|url) → sortie, un même document ne paie qu'une lecture
// Registre des acteurs suivis (data/associations-watchlist.json) : sert seulement à rattacher une parole dont l'article ne dit pas l'affaire (affaires_rattachees).
const REGISTRE_ACTEURS = (() => { try { return JSON.parse(readFileSync(resolve(ROOT, 'data/associations-watchlist.json'), 'utf8')).organismes || []; } catch { return []; } })();

/**
 * Qualifie UNE source pour UNE affaire. Le corps est déjà lu (`page`) ou
 * récupéré ici. Factorisé pour servir les deux modes sans dupliquer les gardes.
 * @returns {object} { sortie, suffisante, acte_etabli, ...détail }
 */
// Un document établit CE claim seulement si l'événement qu'il date tombe dans la fenêtre du
// claim (−30 j / +10 j : un article rappelle un fait récent, il n'annonce pas le passé
// lointain). Sans elle, une recherche par acte « établissait » le verdict d'un autre jour :
// l'audience du 26/06 par le verdict du 10/07, une plainte du 18/06 par la détention du 22/05.
// Sans date écrite, ou sans fenêtre, on ne peut pas juger : la condition tombe.
const JOUR_MS = 864e5;
const dateCoherente = (eventDate, fenetre) => {
  if (!eventDate || !fenetre?.debut) return true;
  const e = Date.parse(eventDate);
  return e >= Date.parse(fenetre.debut) - 30 * JOUR_MS && e <= Date.parse(fenetre.fin || fenetre.debut) + 10 * JOUR_MS;
};

// --- SOURCES DÉJÀ CONNUES, JAMAIS QUALIFIÉES POUR LEURS PAROLES -------------------------------------------------------------------------------------------------------
// La preuve par claim ne relit pas une page dont le claim est déjà vérifié (article de réaction sur une relaxe déjà établie) : ses paroles n'étaient donc jamais lues. Une fois par source et par
// affaire (marqueur `discovery_etat`, aucun nouveau stockage), le cycle qualifie pour leurs paroles — SEULEMENT — les sources connues d'une affaire qui a de l'activité aujourd'hui (un résultat
// dans le rapport de la veille), au plus PAROLES_PAR_AFFAIRE par affaire et par cycle ; la reprise ponctuelle (--paroles-connues) en traite davantage, sans veille. Aucun historique rescanné chaque jour :
// une source qualifiée (ou inaccessible depuis moins de 7 jours) n'est jamais relue.
const PAROLES_PAR_AFFAIRE = 3, PAROLES_PONCTUEL = 12;
const marquesParoles = new Map();
for (const m of await sql`select cle, valeur, maj::text maj from discovery_etat where cle like ${'paroles|' + PAROLES_VERSION + '|%'}`) marquesParoles.set(m.cle, { valeur: m.valeur, maj: m.maj });
const cleParoles = (case_id, article_id) => `paroles|${PAROLES_VERSION}|${case_id}|${article_id}`;
const aMarquerParoles = new Set();
const marquee = (case_id, article_id) => { const m = marquesParoles.get(cleParoles(case_id, article_id)); return !!m && (m.valeur !== 'inaccessible' || Date.now() - Date.parse(m.maj) < 7 * 864e5); };
async function marquerParoles(case_id, article_id, valeur = 'qualifiée') {
  marquesParoles.set(cleParoles(case_id, article_id), { valeur, maj: new Date().toISOString() });
  if (DRY) return;
  await sql`insert into discovery_etat (cle, valeur) values (${cleParoles(case_id, article_id)}, ${valeur}) on conflict (cle) do update set valeur = excluded.valeur, maj = now()`;
}
async function qualifierParolesConnues(fiche, { max }) {
  const connues = await sql`select distinct a.article_id, a.url, a.media, a.publication_date::text pd from state_proposals p join articles a on a.article_id = p.article_id
                            where p.case_id = ${fiche.case_id} and a.url is not null`;
  const sources = (fiche.sources || []).filter((x) => x?.url).map((x) => ({ article_id: 'ART-' + fingerprint(x.url).slice(0, 10), url: x.url, media: x.media, pd: x.publication_date ? String(x.publication_date).slice(0, 10) : null }));
  const vues = new Set(), liste = [];
  for (const x of [...connues, ...sources]) { if (!x.url || x.url.includes('news.google.com') || vues.has(x.url)) continue; vues.add(x.url); liste.push(x); }
  const aTraiter = liste.filter((x) => !marquee(fiche.case_id, x.article_id)).sort((a, b) => String(a.pd || '').localeCompare(String(b.pd || ''))).slice(0, max);
  for (const x of aTraiter) {
    const page = await lirePage(x.url, cacheDocs);
    F.fetches++; F.octets += page.octets || 0;
    if (!page.ok) { F.sources_connues_inaccessibles++; await marquerParoles(fiche.case_id, x.article_id, 'inaccessible'); continue; }
    F.sources_connues_qualifiees++;
    const att = rattacher(fiche, page.corps);
    if (att.rattachement !== 'OK') { await marquerParoles(fiche.case_id, x.article_id, 'non_rattachee'); continue; }   // une page qui ne nomme pas l'affaire n'a pas de parole à lui attribuer
    const article = { article_id: x.article_id, media: x.media || null, publication_date: x.pd || page.publie_le || null, url: x.url, body: page.corps, content_fingerprint: fingerprint(page.corps) };
    const rx = reactionsDe(fiche, article, page.corps, { seulementParoles: true }).filter((f) => f.nature === 'parole');
    if (rx.length && !DRY) {
      await assurerArticle(sql, article);
      await ecrireReactions({ case_id: fiche.case_id, article_id: article.article_id, content_fingerprint: article.content_fingerprint, version: PRIMITIVE_VERSION, rattachement: 'OK',
        CURRENT_STATE: { statut_judiciaire: fiche.statut_judiciaire }, SOURCE_DATE: article.publication_date, finalite: 'inconnue', REQUIRES_HUMAN_REVIEW: true, source_connue: true }, rx);
    }
    await marquerParoles(fiche.case_id, x.article_id, 'qualifiée');
  }
}

/** Réponses publiques NOUVELLES d'un article (absentes de la mémoire de l'affaire). Pas de modèle : vocabulaire et libellés fermés. */
function reactionsDe(fiche, article, corps, { viaPiste = false, seulementParoles = false } = {}) {
  const memoire = memoireFaits.get(fiche.case_id) || [];
  const pub = String(article.publication_date || '').slice(0, 10) || null;
  const autres = fiches.filter((f) => f.case_id !== fiche.case_id && f.commune === fiche.commune).map((f) => f.etablissement);
  // Article atteint par un lien associé et qui ne nomme pas l'établissement (un reportage sur un rassemblement à l'échelle d'une ville) : il ne peut
  // porter que des faits de TERRITOIRE dont la source nomme elle-même le territoire — jamais un fait de l'établissement, jamais un territoire déduit de la fiche.
  // Deux affaires au MÊME établissement (même commune) : un fait ne se rattache pas à « la procédure » de l'une plutôt que de l'autre.
  const cleEtab = (e) => String(e || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\b(?:ecole|maternelle|elementaire|primaire|college|lycee)\b/g, '').replace(/\s+/g, ' ').trim();
  const soeursMemeEtablissement = fiches.some((f) => f.case_id !== fiche.case_id && f.commune === fiche.commune && cleEtab(f.etablissement) && cleEtab(f.etablissement) === cleEtab(fiche.etablissement));
  // Mémoire des AUTRES affaires de la même commune : un fait de portée territoire déjà consigné pour l'une d'elles n'est pas reproposé pour sa voisine (dejaConnuChezVoisines).
  const voisines = fiches.filter((f) => f.case_id !== fiche.case_id && f.commune === fiche.commune).flatMap((f) => memoireFaits.get(f.case_id) || []);
  const r = seulementParoles ? [] : extraireReactions(corps, { etablissement: fiche.etablissement, anneeRef: pub, autres, titre: String(corps).split('\n\n')[0], lieAffaire: !viaPiste, commune: fiche.commune, soeursMemeEtablissement }) // le corps commence par le titre de la page
    .filter((x) => x.libelle_public && !dejaConnu(x, memoire, { pubDate: pub }) && !(x.portee === 'territoire' && dejaConnuChezVoisines(x, voisines)) && (!viaPiste || estFaitDeTerritoireNomme(x)));
  // PAROLES ATTRIBUÉES (même lecture, même corps, aucun appel supplémentaire) : déclarations entre guillemets d'un locuteur nommé ou anonymisé par le média. Jamais via une piste
  // (un article lié ne nomme pas l'établissement) ; la mémoire des affaires voisines ne compare que le libellé (locuteur + extrait), jamais type + jour.
  const paroles = viaPiste ? [] : extraireParoles(corps, { etablissement: fiche.etablissement, autres, commune: fiche.commune, caseId: fiche.case_id, anneeRef: pub, registre: REGISTRE_ACTEURS }).faits
    .filter((x) => !dejaConnu(x, memoire, { pubDate: pub }) && !(x.portee === 'territoire' && dejaConnuChezVoisines(x, voisines)));
  F.paroles_nouvelles = (F.paroles_nouvelles || 0) + paroles.length;
  if (!viaPiste && article.article_id) aMarquerParoles.add(`${fiche.case_id}|${article.article_id}`);   // cette source est qualifiée pour ses paroles : jamais relue pour cela
  F.reactions_nouvelles += r.length;
  return [...r, ...paroles];
}
/** Proposition ENRICHMENT SÉPARÉE (version « +reactions ») : décision et effets distincts du changement d'état ; idempotente. */
async function ecrireReactions(base, reactions) {
  if (DRY || !reactions.length) return;
  // Les PAROLES ont leur propre proposition (version `.p1+reactions`) : un article déjà qualifié pour ses mobilisations et mesures (clé d'idempotence identique) peut ainsi l'être, UNE fois, pour ses
  // paroles, sans rejouer les autres faits ; une seconde lecture de la même page retombe sur la même clé (`deja_presente`) — jamais de doublon.
  const paroles = reactions.filter((f) => f.nature === 'parole');
  if (paroles.length && paroles.length < reactions.length) { await ecrireReactions(base, reactions.filter((f) => f.nature !== 'parole')); return ecrireReactions(base, paroles); }
  // UNE PROPOSITION PAR PORTÉE (evenement-institutionnel.separerParPortee) : des faits de portées ou de territoires différents ne se décident pas ensemble (cas du
  // 12/11/2026 : une mobilisation à « Montreuil » et une mesure de « Paris » dans UNE proposition, annoncée sous le seul territoire du premier fait). Le premier groupe garde
  // la clé d'idempotence d'origine ; les suivants portent un suffixe d'empreinte (la clé unique est (affaire, article, empreinte, version)).
  // Une PAROLE = une décision : l'éditeur valide ou écarte chaque déclaration (locuteur + extrait) séparément, jamais cinq paroles d'un seul clic.
  const groupes = paroles.length ? reactions.map((f) => ({ cle: `parole|${norm(f.libelle_public).slice(0, 60)}`, faits: [f] })) : separerParPortee(reactions);
  for (const [i, g] of groupes.entries()) {
    const faits = g.faits.map((x) => ({ ...x, resulting_state: null, finality: null, appeal: 'UNKNOWN' }));
    const r2 = await enregistrerProposition(sql, {
    // `.q2` : qualification des réponses corrigée (lien à l'affaire ≠ étendue, mobilisation sur preuve directe, libellés non élargis). Les lignes « +reactions » d'avant
    // (REVIEW compris) sont conservées telles quelles ; seules les propositions corrigées naissent sous cette version, une fois (clé d'idempotence inchangée).
    // `.q3` (06/11/2026) : « mobilisation » n'est plus un « rassemblement » (libellé = preuve : « des parents se sont mobilisés »), « a manifesté » est un fait accompli, le territoire nommé par
    // « devant le tribunal de Paris » / « à travers Paris » est lu, et un fait rapporté à « cette procédure » est lié à l'affaire. Les lignes `.q2` (REVIEW compris) restent telles quelles ;
    // celles encore sans décision sont remplacées par scripts/reprendre-sans-perte.mjs (jamais approuvées à la place de leur version corrigée).
    ...base, version: paroles.length ? `${PAROLES_VERSION}+reactions` : `${base.version || PRIMITIVE_VERSION}.q3+reactions`,   // la version d'une parole ne dépend ni du moteur ni du contrat : même clé que l'analyse soit neuve ou réutilisée
    // Une parole porte l'empreinte de SON texte (et non son rang) : qu'une autre déclaration soit décidée entre deux passages ne la renumérote pas, donc ne la duplique pas.
    ...(base.content_fingerprint && (paroles.length || i > 0) ? { content_fingerprint: paroles.length ? `${base.content_fingerprint}~p${fingerprint(g.faits[0].libelle_public).slice(0, 8)}` : `${base.content_fingerprint}~${i + 1}` } : {}),
    engine: MOTEUR, analysis_action: 'ENRICHMENT', facts: faits, _facts: faits,
    PROPOSED_CHANGE: 'NO_CHANGE', statut_propose: null, EVENT_DATE: null, transition: null, _action_modele: 'ENRICHMENT',
    _evidence: faits.flatMap((x) => x.evidence), NEW_EVIDENCE: { events: [] }, surveillance: [], inconnues: [],
    RATIONALE: `${paroles.length ? 'ENRICHMENT paroles attribuées' : 'ENRICHMENT institutionnel'} — ${faits.map((x) => `${x.mesure} (${x.realisation ?? 'prise de parole'}, ${x.portee}${x.territoire ? ' · ' + x.territoire : ''})`).join(' ; ')}`,
    });
    if (!r2.deja_presente) F.propositions_reactions++;
  }
}

/**
 * PISTES. Un « À lire aussi » n'est jamais une preuve (extraireCorps le sort du corps) : c'est un lien vers un AUTRE article, qui peut documenter
 * ce que son titre annonce. On le suit UNE fois, avec les outils existants (lirePage → qualification) : l'article lié est lu en entier et, s'il porte
 * le fait, produit SA proposition — sa source, ses citations, sa date de publication, sa portée. Borné (lib/pistes) : même éditeur, ≤ 2 par source,
 * ≤ PISTES_PAR_RUN par cycle, profondeur 1. Inaccessible ou sans fait : rien n'est inventé, la piste est seulement consignée.
 */
const PISTES_PAR_RUN = 8;
const pistesDejaSuivies = new Set();
async function qualifierSource(args) {
  const trace = {};
  const q = await qualifierSourceBrut({ ...args, trace });
  if (args.profondeur || q.bloque || q.rattachement !== 'OK' || !trace.liens?.length || LEGACY) return q;
  const pistes = await suivrePistes({
    liens: trace.liens, url: args.url, deja: pistesDejaSuivies, max: Math.min(PISTES_PAR_SOURCE, PISTES_PAR_RUN - F.pistes_suivies),
    lire: (u) => lirePage(u, cacheDocs), compte: (k) => { F[k]++; },
    // L'article lié est qualifié comme n'importe quelle source (mêmes gardes), pour CETTE affaire ; sa date est celle de SA publication.
    qualifier: ({ page, piste }) => qualifierSourceBrut({ ...args, c: { ...args.c, cle: `${args.c.cle}|piste`, title: piste.titre, published: page.publie_le || null, corroborants: [] },
      url: page.url || piste.url, page, acte: null, fenetre: null, arbitre: false, profondeur: 1, decouvert_via: { url: args.url, titre: piste.titre }, trace: {} }),
  });
  if (pistes.length) q.pistes = pistes;
  return q;
}

async function qualifierSourceBrut({ r, fiche, c, url, mediaLu, page = null, acte = null, fenetre = null, arbitre = false, trace = {}, decouvert_via = null }) {
  let corps = '', publieLe = null;
  if (page?.ok) { corps = page.corps; publieLe = page.publie_le || null; trace.liens = page.liens; }
  else {
    try {
      F.fetches++;
      const res = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(25000) });
      const html = await res.text();
      F.octets += Buffer.byteLength(html);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const lu = extraireCorps(html, url);
      ({ corps } = lu); publieLe = lu.publie_le; trace.liens = lu.liens_associes;
      if (!corps) throw new Error('structure de page non reconnue');
    } catch (e) {
      F.fetch_echoue++; F.SOURCE_ACCESS_BLOCKED++;
      return { cle: c.cle, titre: c.title, url, sortie: 'SOURCE_ACCESS_BLOCKED', motif: String(e.message), bloque: true };
    }
  }

  const article = {
    article_id: 'ART-' + fingerprint(url).slice(0, 10),
    media: mediaLu || c.media || domaine(c.source_domain || ''),
    // Date de PUBLICATION de cet article (jamais celle du fait qu'il rapporte) : celle de la découverte, à défaut celle de la page elle-même.
    publication_date: c.published || publieLe || null,
    url,
    body: corps,
    content_fingerprint: fingerprint(corps),
    empreinte_stable: empreinteStable(corps, fiche),
  };

  // MÉMOIRE D'ANALYSE. Une analyse est identifiée par
  // (affaire, article, empreinte de contenu, moteur). Si elle existe
  // déjà, on ne la repaie pas — c'est tout l'objet du second cycle.
  // Si l'empreinte change, l'article a été modifié : réanalyse.
  const cleExacte = `${r.case_id}|${article.article_id}|${article.content_fingerprint}|${MOTEUR}`;
  const cleAnalyse = analysesFaites.has(cleExacte) ? cleExacte : `${r.case_id}|${article.article_id}|s:${article.empreinte_stable}|${MOTEUR}`;
  if (analysesFaites.has(cleAnalyse)) {
    F.analyses_reutilisees++;
    const prev = analysesFaites.get(cleAnalyse);
    const s = SORTIE_DE_ACTION[prev.analysis_action] || 'AMBIGUOUS';
    F[s]++;
    // Un article analysé avant que les réponses publiques soient extraites : aucun appel modèle, le corps est déjà lu.
    if (prev.rattachement === 'OK' || decouvert_via) {
      const rx = reactionsDe(fiche, article, corps, { viaPiste: prev.rattachement !== 'OK' });
      if (rx.length && !DRY) {
        await assurerArticle(sql, article);
        await ecrireReactions({ case_id: fiche.case_id, article_id: article.article_id, content_fingerprint: article.content_fingerprint,
          version: CONTRAT_V2 ? CONTRAT.CONTRAT_VERSION : contratVersion(), rattachement: 'OK', CURRENT_STATE: { statut_judiciaire: fiche.statut_judiciaire },
          SOURCE_DATE: article.publication_date || null, finalite: 'inconnue', REQUIRES_HUMAN_REVIEW: true, ...(decouvert_via ? { decouvert_via } : {}) }, rx);
      }
    }
    const { acteEtabli, suffisante } = suffisance({
      moteur: MOTEUR, rattachement: prev.rattachement, evidence: prev.evidence, evidenceInvalide: prev.evidence_invalide,
      acte, dateOk: dateCoherente(prev.event_date, fenetre), arbitre,
    });
    return {
      cle: c.cle, titre: c.title, url, media: article.media, published: c.published, sortie: s, reutilisee: true,
      rattachement: prev.rattachement, statut_propose: prev.statut_propose, event_date: prev.event_date,
      claim_modele: prev.claim, evidence: prev.evidence, acte_etabli: acteEtabli, suffisante, arbitre,
    };
  }

  // Un document lent ou un modèle qui ne répond pas ne doit pas tuer
  // le cycle : constaté sur ce premier run réel, un seul TimeoutError
  // non capturé a emporté les 56 affaires après 6 min. Le candidat
  // sort en SOURCE_REVIEW_REQUIRED et le cycle continue.
  let out;
  try {
    out = MOTEUR === 'rules'
      ? await etatAffaire({ fiche, article, engine: 'rules' })
      : await viaModele({ fiche, article, modele: MOTEUR, F });
  } catch (e) {
    F.SOURCE_REVIEW_REQUIRED++;
    return {
      cle: c.cle, titre: c.title, media: c.media, domaine: domaine(c.source_domain || c.url || ''),
      published: c.published, url, sortie: 'SOURCE_REVIEW_REQUIRED',
      motif: e.name === 'TimeoutError' ? 'MODELE_TIMEOUT' : `ERREUR:${String(e.message).slice(0, 60)}`,
    };
  }
  // Provenance : article atteint par un lien associé. Le fait, sa citation et sa date restent ceux de CET article ; la source d'origine n'est que la piste.
  if (decouvert_via) out.decouvert_via = decouvert_via;
  // Une sœur de même rôle : rien ne départage les deux fiches. La proposition d'état est retirée,
  // l'analyse reste (AMBIGUOUS) avec sa raison — c'est l'humain qui rattache (invariant Faidherbe).
  const memeRole = soeursDe(fiche).filter((x) => x.role_mis_en_cause === fiche.role_mis_en_cause);
  if (memeRole.length && out.statut_propose) {
    out.review_reasons = [...(out.review_reasons || []), `AFFAIRE_SOEUR — même établissement, même commune, même rôle que ${memeRole.map((x) => x.case_id).join(', ')} : rattachement à trancher par un humain`];
    out.statut_propose = null; out.PROPOSED_CHANGE = 'NO_CHANGE'; out._action_modele = 'AMBIGUOUS';
  }
  // Un fait DÉJÀ validé par un humain (`case_events`) n'est pas redemandé : même état cible, même date
  // écrite. Mesuré au run réel : 3 propositions « condamnation du 15/09 » sur FR-2026-0004, fait validé
  // le 25/09 (fiche sous HOLD, donc l'état global n'a pas bougé).
  const dejaTranche = evenementDejaValide(ctx.evenements, fiche.case_id, out.statut_propose, out.EVENT_DATE, article.publication_date);
  if (dejaTranche) {
    out.review_reasons = [...(out.review_reasons || []), `DECISION_HUMAINE_EXISTANTE — ${dejaTranche.event_type} du ${String(dejaTranche.event_date).slice(0, 10)} déjà validé`
      + (dejaTranche.rapproche_par_publication ? ' (date du fait non écrite : rapproché par la date de publication)' : '')];
    out.statut_propose = null; out.PROPOSED_CHANGE = 'NO_CHANGE'; out._action_modele = 'ENRICHMENT';
    F.decisions_deja_prises++;
  }
  // ÉTAT IDENTIQUE : « relaxe → relaxe » n'est pas un changement d'état (cas Baudin, 16/10/2026 : un article qui rappelle l'appel déjà connu
  // proposait un STATE_CHANGE sans effet). Et un fait judiciaire DÉJÀ dans la mémoire (même type, même date ou rappel récent) n'est pas
  // une information nouvelle : aucune proposition, donc aucun clic. Nouvelle SOURCE ≠ nouveau FAIT.
  const f0 = (out._facts || [])[0];
  const connuDeLaMemoire = !!f0 && dejaConnu({ ...f0, event_date: f0.event_date }, memoireFaits.get(fiche.case_id) || [], { pubDate: article.publication_date });
  if (out.statut_propose && out.statut_propose === fiche.statut_judiciaire) {
    out.review_reasons = [...(out.review_reasons || []), 'ETAT_IDENTIQUE — l’état proposé est déjà l’état enregistré : jamais un changement d’état'];
    out.statut_propose = null; out.PROPOSED_CHANGE = 'NO_CHANGE'; out._action_modele = 'ENRICHMENT';
  }
  if (connuDeLaMemoire && !out.statut_propose && ['ENRICHMENT', 'STATE_CHANGE', 'AMBIGUOUS'].includes(out._action_modele)) {
    out.review_reasons = [...(out.review_reasons || []), `FAIT_DEJA_CONNU — ${f0.event_type} déjà consigné : aucune nouvelle décision`];
    out._action_modele = 'NO_CHANGE'; F.faits_deja_connus++;
  }
  F.qualifies++;
  F.docs_lus_par_modele += MOTEUR === 'rules' ? 0 : 1;
  // `viaModele` compte ses propres appels ; la primitive expose les siens.
  F.appels_llm += out.instrumentation?.llm_calls || 0;
  if (out._gardes?.some((g) => g.startsWith('GARDE_C'))) F.garde_regression++;

  // La catégorie B n'était pas atteignable : aucune branche ne la
  // produisait, si bien que son 0 était tautologique. Elle l'est
  // désormais — un article qui ne change pas l'état mais pose une
  // surveillance, une inconnue ou un événement daté a une valeur
  // documentaire propre (échéance, recours, réponse institutionnelle).
  const aGarder = (out.surveillance || []).length
    || (out.inconnues || []).length
    || (out.NEW_EVIDENCE?.events || []).some((e) => e.event_date);

  let sortie;
  if (out._action_modele) {
    // Le modèle rend directement la catégorie métier ; on la traduit
    // sans la réinterpréter, sauf pour le vocabulaire de l'entonnoir.
    sortie = { NO_CHANGE: 'NO_CHANGE', ENRICHMENT: 'NEW_SOURCE_NO_STATE_CHANGE',
      STATE_CHANGE: 'STATE_CHANGE_CANDIDATE', AMBIGUOUS: 'AMBIGUOUS' }[out._action_modele] || 'AMBIGUOUS';
  } else if (out.rattachement === 'NON_RATTACHABLE') sortie = 'NO_CHANGE';
  else if (out.PROPOSED_CHANGE === 'NO_CHANGE') {
    sortie = aGarder ? 'NEW_SOURCE_NO_STATE_CHANGE' : 'NO_CHANGE';
  } else if (out.rattachement === 'DOUTEUX') sortie = 'AMBIGUOUS';
  else sortie = 'STATE_CHANGE_CANDIDATE';
  F[sortie]++;

  // INFORMATIONS DISTINCTES DU FAIT JUDICIAIRE. Un article peut rappeler un fait connu (ou ancien) ET rapporter des réponses
  // publiques nouvelles (cas Villeurbanne, 15/10/2026 : le seul fait retenu était un rappel judiciaire, l'audit, la commission et le
  // plan de formation de la Ville étaient perdus). Elles forment une proposition ENRICHMENT SÉPARÉE (version « +reactions ») :
  // décision et effets distincts de ceux du changement d'état. Aucun appel modèle : vocabulaire fermé, libellés publics fermés.
  const viaPiste = !!decouvert_via && out.rattachement !== 'OK';
  const reactionsNouvelles = out.rattachement === 'OK' || viaPiste ? reactionsDe(fiche, article, corps, { viaPiste }) : [];

  // --- garde-fou de fiabilité ---------------------------------------
  // Le moteur `rules` a été validé sur des corps d'articles RECONSTITUÉS
  // (`fixtures/articles/README.md`), pas sur de la prose de presse
  // réelle. Premier passage sur corps réels, le 24/09/2026 : 5
  // qualifications justes sur 12 — faux négatif sur Chauny (le corps
  // porte « jugé ce mardi 3 mars 2026 » et « 24 mois de prison », la
  // primitive conclut NO_CHANGE), transition régressive erronée sur Gap,
  // relaxe lue comme « procès » sur Baudin.
  //
  // Tant que cette fiabilité n'est pas rétablie, AUCUNE proposition ne
  // sort d'ici sans revue humaine, quel que soit l'avis de la primitive.
  if (out.REQUIRES_HUMAN_REVIEW !== true) {
    out.REQUIRES_HUMAN_REVIEW = true;
    out.review_reasons = [...(out.review_reasons || []),
      'moteur `rules` non validé sur corps de presse réels (5/12 justes au cycle du 24/09/2026) — revue obligatoire'];
  }

  // `state_proposals` porte des propositions de CHANGEMENT D'ÉTAT. Un
  // enrichissement sans changement d'état n'en est pas une : l'y écrire
  // avec un `statut_propose` nul détournerait son contrat. Il reste dans
  // l'artefact expérimental tant qu'aucune structure existante ne
  // convient — et aucune ne convient aujourd'hui.
  // TOUTE analyse est persistée, y compris NO_CHANGE : « cet article a
  // été lu et ne change rien » est un fait à mémoriser, pas une absence
  // de ligne. C'est ce qui évite de le repayer au cycle suivant.
  const ACTION = { NO_CHANGE: 'NO_CHANGE', NEW_SOURCE_NO_STATE_CHANGE: 'ENRICHMENT',
    STATE_CHANGE_CANDIDATE: 'STATE_CHANGE', AMBIGUOUS: 'AMBIGUOUS' }[sortie];
  // MÉMOIRE DANS LE RUN. Deux claims d'une même affaire qui aboutissent au même document ne
  // paient qu'une lecture. Mesuré au premier run réel : 105 appels modèle, dont 40 relisaient un
  // document déjà analysé quelques minutes plus tôt (l'insertion tombait sur « déjà présente »).
  analysesFaites.set(cleExacte, entreeCache(out, ACTION)).set(`${r.case_id}|${article.article_id}|s:${article.empreinte_stable}|${MOTEUR}`, entreeCache(out, ACTION));
  if (!DRY) {
    await assurerArticle(sql, article);
    const p = await enregistrerProposition(sql, {
      ...out, article_id: article.article_id,
      version: out.version || PRIMITIVE_VERSION,
      engine: MOTEUR, analysis_action: ACTION, facts: out._facts || [],
    });
    if (p.deja_presente) F.propositions_deja_presentes++;
    else if (ACTION === 'STATE_CHANGE' || ACTION === 'AMBIGUOUS') F.propositions_ecrites++;
    else F.analyses_ecrites++;
    // Fait de territoire lu dans un article lié (rattaché à l'affaire par la SOURCE qui y renvoie, `decouvert_via`) : proposition « +reactions » seulement.
    await ecrireReactions({ ...out, ...(viaPiste ? { rattachement: 'OK' } : {}), article_id: article.article_id }, reactionsNouvelles);
  }

  // SUFFISANCE (doctrine SOURCE_EVIDENCE) : la source est rattachée par le
  // modèle, au moins une citation est retrouvée MOT POUR MOT, et cette
  // citation énonce l'acte du claim. Décidé sur la citation, jamais sur le titre.
  const evidence = out._evidence || [];
  const { acteEtabli, suffisante } = suffisance({
    moteur: MOTEUR, rattachement: out.rattachement, evidence, evidenceInvalide: out._evidence_invalide,
    acte, dateOk: dateCoherente(out.EVENT_DATE, fenetre), arbitre,
  });

  return {
    cle: c.cle, titre: c.title, url, media: article.media, published: c.published,
    sortie, rattachement: out.rattachement, corroborants: c.corroborants || [],
    statut_avant: out.CURRENT_STATE?.statut_judiciaire || null,
    statut_propose: out.statut_propose, event_date: out.EVENT_DATE,
    finalite: out.finalite, transition: out.transition,
    claim_modele: out._claim || null, evidence,
    gardes: out._gardes || [],
    requires_human_review: out.REQUIRES_HUMAN_REVIEW,
    review_reasons: out.review_reasons, rationale: out.RATIONALE,
    suffisante, acte_etabli: acteEtabli,
  };
}

// =====================================================================
// SOURCES SUIVIES (publications publiques d'organismes) — `--sources-suivies`, désactivé par défaut.
// Registre : data/associations-watchlist.json. Lecture, mémoire et classement : lib/sources-suivies.mjs (aucun modèle).
//   AFFAIRE               → proposition « déclaration d'organisme » (attribuée, sans état judiciaire, information sans bouton)
//                           + le titre rejoint la veille de l'affaire : un indice judiciaire n'y est établi que par une preuve de presse
//   RATTACHEMENT_SUSPENDU → consigné, aucun lien forcé
//   RESSOURCE / POSITION_GENERALE / SIGNAL_AFFAIRE_POSSIBLE / HORS_PERIMETRE → mémoire documentaire (aucune notification)
// =====================================================================
// Une panne de cette étape n'emporte JAMAIS la Maintenance des affaires : elle est dite (sans adresse : journaux CI publics) et le cycle continue.
if (INSTAGRAM_PILOTE && !SOURCES_SUIVIES) console.error('  ! --instagram-pilote ignoré : il exige --sources-suivies (aucune lecture Instagram)');
if (SOURCES_SUIVIES) {
  try { await etapeSourcesSuivies(); }
  catch (e) { F.sources_suivies = { erreur: String(e?.message || e).slice(0, 120) }; console.error(`  ! sources suivies : étape interrompue (${e?.name || 'erreur'}) — maintenance des affaires poursuivie`); }
}

// ARCHIVE MUSE : même règle — la panne de cette étape (fichier absent, en retard, invalide, dépôt inaccessible, original illisible) est DITE par un motif et le cycle continue.
let finMuse = null;   // mémoire Muse + clôture du rattrapage : appelée après la boucle par affaire (voir etapeMuseInbox)
if (MUSE_INBOX) {
  try { await etapeMuseInbox(); }
  catch (e) { F.muse_inbox = { erreur: String(e?.name || 'Error').slice(0, 40) }; console.error(`  ! archive Muse : étape interrompue (${e?.name || 'erreur'}) — maintenance des affaires poursuivie`); }
}

async function etapeMuseInbox() {
  let museRattrapage = null, museReprise = null, repriseSuite = null, joursReprise = [];
  const M = await import('./lib/muse-inbox.mjs');
  const S = await import('./lib/sources-suivies.mjs');
  const V = await import('./lib/veille-instagram.mjs');
  const { dossierFiche } = await import('./lib/fiche-page.mjs');
  const { holdsPour } = await import('./lib/holds.mjs');
  const registreChemin = resolve(ROOT, val('--registre') || 'data/associations-watchlist.json');
  const registre = S.chargerRegistre(registreChemin);
  const memoire = MEMOIRE_SOURCES ? S.memoireFichier(resolve(ROOT, MEMOIRE_SOURCES)) : await S.memoireNeon(sql, { dry: DRY });
  const maintenant = val('--maintenant') || new Date().toISOString();
  // Alias propres d'établissement : réservés à l'étape « sources suivies » (contrat testé) ; ici les fiches sont prises telles quelles.
  const fichesMuse = fiches;
  const publiques = new Set(JSON.parse(readFileSync(resolve(ROOT, 'data/cases.json'), 'utf8')).cases.map((c) => c.case_id));
  // Lecture du fichier : rejeu local (aucun accès au dépôt) ou dépôt privé, accès DÉDIÉ en lecture seule (SNY_MUSE_INBOX_TOKEN : jamais le jeton d'écriture, jamais journalisé).
  const local = val('--muse-fichier');
  let jours, lire;
  if (local) {
    const jourLocal = /(\d{4}-\d{2}-\d{2})\.md$/.exec(local)?.[1];
    if (!jourLocal) throw new Error('--muse-fichier : nom AAAA-MM-JJ.md attendu');
    jours = [jourLocal];
    lire = async (j) => M.lireFichierLocal(readFileSync(resolve(ROOT, local), 'utf8'), `instagram/${j}.md`, val('--muse-commit'));
  } else {
    const nominal = Math.min(Math.max(Number(val('--muse-jours')) || 2, 1), 31);
    let n = nominal;
    // RATTRAPAGE UNIQUE (--muse-depuis AAAA-MM-JJ, audit du 26/12) : tant qu'il n'est pas consigné (discovery_etat « muse:rattrapage:<date> »), la fenêtre remonte
    // jusqu'à cette date (31 jours au plus) ; ensuite, fenêtre nominale. La mémoire par permalien garantit qu'aucune publication n'est traitée deux fois.
    const depuis = /^\d{4}-\d{2}-\d{2}$/.test(String(val('--muse-depuis') || '')) ? val('--muse-depuis') : null;
    if (depuis) {
      let fait = false;
      try { fait = (await sql`select 1 from discovery_etat where cle = ${`muse:rattrapage:${depuis}`}`).length > 0; } catch { fait = false; }
      if (!fait) {
        const ecart = Math.floor((Date.parse(maintenant) - Date.parse(`${depuis}T00:00:00Z`)) / 864e5) + 1;
        n = Math.max(nominal, Math.min(31, ecart));
        museRattrapage = depuis;
        console.log(`  Archive Muse : rattrapage depuis le ${depuis} (${n} jours lus)${ecart > 31 ? ` — ATTENTION : ${ecart - 31} jour(s) au-delà de la borne de 31 jours ne sont pas relus` : ''}`);
      }
    }
    // REPRISE des contributions (discovery_etat « muse:reprise:<date> » = premier jour non relu, puis « termine ») : seulement en mode actif et si « reprise_depuis » est posée.
    // Par tranches de quelques jours d'archive et par passage : aucune borne d'ancienneté, aucun retraitement massif.
    const { activation } = await import('./lib/contributions.mjs'); const { chargerActivation } = await import('./lib/contributions-disque.mjs');
    const act = activation(chargerActivation()), rd = act.reprise_depuis;
    if (rd && !DRY && !ONLY) {
      const [c] = await sql`select valeur from discovery_etat where cle = ${`muse:reprise:${rd}`}`;
      const t = M.trancheReprise({ depuis: rd, curseur: c?.valeur ?? null, jusqua: act.depuis });
      if (t) { museReprise = rd; repriseSuite = t.suite; joursReprise = t.jours; console.log(`  Contributions : reprise du ${t.jours[0]} au ${t.jours.at(-1)} (${t.jours.length} jour(s) d’archive) ; suite : ${t.suite}`); }
    }
    jours = [...new Set([...M.joursALire(maintenant, n), ...joursReprise])];
    // STOCK : l'archive privée conserve tout ; ici, on vérifie seulement qu'aucun jour n'y manque. Quel que soit le mode, rien n'est traité.
    if (act.stock_depuis && !DRY) {
      const noms = await M.listerArchive({ jeton: process.env.SNY_MUSE_INBOX_TOKEN }); const s = noms && M.etatStock({ depuis: act.stock_depuis, jusqua: new Date(Date.parse(maintenant) - 864e5).toISOString().slice(0, 10), fichiers: noms });
      console.log(s ? `  Stock Muse depuis le ${act.stock_depuis} : ${s.presents}/${s.jours} jour(s) conservé(s)${s.manquants.length ? ` — MANQUANT(S) : ${s.manquants.slice(0, 5).join(', ')}` : ''}` : '  Stock Muse : non vérifié (archive non listée)');
    }
    lire = (j) => M.lireDepotMuse({ jour: j, jeton: process.env.SNY_MUSE_INBOX_TOKEN });
  }
  const enregs = await M.lireFichiersMuse({ jours, lire, maintenant });
  // Original d'un post : rejeu (fichier d'originaux, aucun appel) ou Business Discovery (budget propre à l'étape).
  let lireOriginal;
  if (val('--muse-originaux')) {
    const orig = JSON.parse(readFileSync(resolve(ROOT, val('--muse-originaux')), 'utf8'));
    lireOriginal = async ({ permalien }) => (orig[permalien] ? { ok: true, post: orig[permalien] } : { ok: false, motif: 'ORIGINAL_INTROUVABLE' });
  } else {
    let cfg = null; try { cfg = V.chargerConfigInstagram(registreChemin); } catch { cfg = null; }
    lireOriginal = M.lecteurOriginalInstagram({ jeton: process.env.META_GRAPH_TOKEN, cfg, budget: Math.min(Number(val('--muse-budget') || 6), V.BUDGET_CYCLE_MAX), V });
  }
  // Signaux de RECHERCHE (jamais des preuves) : mêmes briques que l'étape « sources suivies ».
  //   piste → table pistes_a_qualifier (notification groupée telegram-v0) ; dry-run : rien écrit ;
  //   acte judiciaire énoncé pour une affaire → veille de l'affaire (chaîne par claim : preuve de presse exigée avant toute proposition).
  const P = await import('./lib/pistes-a-qualifier.mjs');
  // Une piste écrite est INSTRUITE aussitôt (unités, contenus concernés), sur l'original quand le compte est vérifié et lisible, sinon sur le résumé (repérage).
  // Sans effet sur la piste : une instruction impossible est reprise à la notification, depuis l'extrait.
  const ecrirePiste = async (p) => {
    if (DRY) return 'a_blanc';
    const issue = await P.ecrirePiste(sql, p);
    if (issue === 'ecrite' && p.matiere) await instruirePiste(p, async () => {
      const lu = p.matiere.identite_verifiee ? await lireOriginal({ permalien: p.matiere.permalien, compte: p.matiere.compte }) : null;
      const V = lu?.ok ? await import('./lib/veille-instagram.mjs') : null; const doc = V ? V.postVersDocument({ ...lu.post, url: p.matiere.permalien }) : null;
      if (doc?.ecarte) return null; // témoignage sensible : texte ni lu ni conservé
      const original = doc && String(lu.post.auteur ?? p.matiere.compte).toLowerCase() === p.matiere.compte && doc.corps;
      return { texte: p.matiere.synthese, original: original || null, identite_verifiee: p.matiere.identite_verifiee, acteur_id: p.matiere.acteur_id, nom_acteur: p.matiere.nom_acteur, lecture: p.matiere.lecture };
    });
    return issue;
  };
  const signalerVeille = async ({ case_id, titre, publie_le, url }) => {
    let res = rapport.results.find((x) => x.case_id === case_id);
    if (!res) rapport.results.push(res = { case_id, query: 'archive Muse', new_articles: [] });
    res.new_articles = [...(res.new_articles || []), { title: titre, published: publie_le || null, source_domain: 'instagram.com', url, media: 'Instagram (repéré par Muse)', via: 'muse' }];
    return 'injecte';
  };
  // Positions laissées de côté par le tri : examinées par le moteur éditorial. En simulation, seulement comptées (la piste n'est pas écrite).
  let rattrapables = 0; const mode = await modeContributions();
  const examinerContribution = mode === 'inactif' ? undefined : async (p, matiere) => {
    try { const C = await import('./lib/contributions.mjs'); const oui = C.meriteUnePiste(C.instruire(p, { texte: matiere.synthese, identite_verifiee: matiere.identite_verifiee, acteur_id: matiere.acteur_id, nom_acteur: matiere.nom_acteur, lecture: matiere.lecture }, await contexteInstruction())); if (oui) rattrapables++; return oui && mode === 'actif'; }
    catch { return false; }
  };
  let ports = M.portsNeon({ sql, publiques, holds: holdsPour('enrichissement'), fiches: fichesMuse, dossierDe: (id) => dossierFiche(id)?.d ?? null, memoire, lireOriginal, assurerArticle, enregistrerProposition, maintenant, ecrirePiste, signalerVeille, examinerContribution });
  if (museReprise) ports = M.portsReprise(ports, memoire, new Set(enregs.filter((e) => joursReprise.includes(e.jour)).flatMap((e) => e.fichier?.publications ?? []).map((p) => p.permalien)));
  const ctx = { fiches: fichesMuse, parId: new Map(fichesMuse.map((f) => [f.case_id, f])), comptes: M.indexComptes(registre, (await import('./lib/contributions-disque.mjs')).chargerIdentites(), maintenant.slice(0, 10)), dry: DRY, vusCycle: new Map(), maintenant };
  const signaux = await M.traiterFichiers({ enregs, ctx, ports });
  const R = M.rapportMuse({ enregs, signaux, dry: DRY });
  if (mode !== 'inactif') console.log(`  Contributions (${mode}) : ${rattrapables} position(s) générale(s) ${mode === 'actif' ? 'retenue(s) comme pistes' : 'seraient retenues comme pistes (rien écrit)'}`);
  if (museReprise) console.log(`  Contributions : ${ports.relus.size} publication(s) relue(s) par la reprise`);
  // État du passage consigné une fois par jour (clé/valeur existante discovery_etat, Neon déjà réveillé par l'étape) : lu par le rapport du lundi.
  if (!DRY) {
    const jourEtat = new Date().toISOString().slice(0, 10);
    try { await sql`insert into discovery_etat (cle, valeur) values (${`muse:etat:${jourEtat}`}, ${`${R.etat}:lus=${R.signaux.length}:pistes=${R.pistes}:veilles=${R.veilles}`}) on conflict (cle) do update set valeur = excluded.valeur`; }
    catch { console.error('  ! archive Muse : état du passage non consigné'); }
  }
  // DURABILITÉ (contre-expertise du 27/12) : les signaux remis à la veille ne sont instruits que par la BOUCLE PAR AFFAIRE, plus bas. La mémoire des
  // permaliens et la clôture du rattrapage sont donc écrites APRÈS cette boucle (finMuse) : un cycle interrompu entre-temps n'a rien mémorisé, et tout est
  // relu au passage suivant (pistes : on conflict do nothing ; propositions : déjà présentes ; veille : réinjectée) — jamais « vu » sans avoir été instruit.
  finMuse = async () => {
    // --case : la boucle n'instruit qu'UNE affaire ; les signaux remis aux autres ne seraient jamais instruits — rien n'est mémorisé.
    if (DRY || ONLY) return;
    try { R.memoire_ecriture = await memoire.ecrire(); }
    catch { console.error('  ! archive Muse : mémoire non écrite (publications relues au passage suivant)'); return; }
    if (museReprise && M.rattrapageConsignable(R.etat)) {
      try { await sql`insert into discovery_etat (cle, valeur) values (${`muse:reprise:${museReprise}`}, ${repriseSuite}) on conflict (cle) do update set valeur = excluded.valeur`; }
      catch { console.error('  ! contributions : reprise non consignée (relue au passage suivant)'); }
    }
    // Rattrapage consigné seulement sans INCIDENT TECHNIQUE (M.rattrapageConsignable) : un fichier en panne, une exception ou une piste non écrite le laisse ouvert.
    if (museRattrapage && M.rattrapageConsignable(R.etat)) {
      try { await sql`insert into discovery_etat (cle, valeur) values (${`muse:rattrapage:${museRattrapage}`}, ${new Date().toISOString().slice(0, 10)}) on conflict (cle) do nothing`; console.log(`  Archive Muse : rattrapage depuis le ${museRattrapage} consigné — fenêtre nominale dès le prochain passage`); }
      catch { console.error('  ! archive Muse : rattrapage non consigné (relu au passage suivant)'); }
    }
  };
  F.muse_inbox = { version: R.version, fichiers: R.fichiers.map((f) => ({ chemin: f.chemin, commit: f.commit, sha256: f.sha256, resultat: f.resultat, motif: f.motif, statut_collecte: f.statut_collecte, comptes_inaccessibles: f.comptes_inaccessibles, corrections: f.corrections })), signaux: R.signaux.length, par_destination: R.par_destination,
    corrections_a_reexaminer: R.corrections_a_reexaminer, propositions_nouvelles: R.propositions_nouvelles, propositions_deja_presentes: R.propositions_deja_presentes, propositions_a_ecrire: R.propositions_a_ecrire, etat: R.etat, pistes: R.pistes, veilles: R.veilles };
  detail.push({ muse_inbox: R });
  if (val('--apercu-muse')) writeFileSync(resolve(ROOT, val('--apercu-muse')), JSON.stringify({ genere_le: new Date().toISOString(), ...R }, null, 1));
  // Dépôt public ⇒ journaux CI publics : chemin, commit court, résultat et compteurs — jamais un résumé, une légende, un compte ni un motif par publication.
  console.log(`\n  Archive Muse : ${R.fichiers.map((f) => `${f.chemin} @ ${String(f.commit ?? '—').slice(0, 8)} → ${f.resultat}${f.statut_collecte === 'partiel' ? ' [collecte partielle]' : ''}${f.motif ? ` (${f.motif.split(':')[0]})` : ''}`).join(' · ') || 'aucun fichier'} · ${R.signaux.length} signal(aux) · ${R.corrections_a_reexaminer} correction(s) à réexaminer · ${R.propositions_nouvelles} proposition(s) nouvelle(s)${DRY ? ` (${R.propositions_a_ecrire} à écrire : dry-run)` : ''} · état ${R.etat} · ${R.pistes} piste(s), ${R.veilles} veille(s) d’affaire · ${JSON.stringify(R.par_destination)}`);
}

let ctxInstruction = null;
async function contexteInstruction() { const D = await import('./lib/contributions-disque.mjs'); return (ctxInstruction ??= { referentiel: D.chargerReferentiel(), fiches: D.chargerFiches() }); }
/** Mode de la filière « contributions » (data/contributions-activation.json). Hors du mode « actif », ce cycle n'écrit rien de nouveau. */
async function modeContributions() { const C = await import('./lib/contributions.mjs'); const D = await import('./lib/contributions-disque.mjs'); return C.modeCollecte(C.activation(D.chargerActivation())); }
/** Instruction hors ligne d'une piste (lib/contributions.mjs), mémorisée dans discovery_etat. Ne fait jamais échouer le cycle. */
async function instruirePiste(p, matiereDe) {
  try {
    if (await modeContributions() !== 'actif') return;
    const C = await import('./lib/contributions.mjs'); const matiere = await matiereDe(); if (!matiere?.texte) return;
    await C.memoriserSiAbsente(sql, C.instruire(p, matiere, await contexteInstruction()));
  } catch { console.error('  ! contribution : instruction impossible (reprise à la notification)'); }
}

async function etapeSourcesSuivies() {
  const S = await import('./lib/sources-suivies.mjs');
  const { chargerAlias, enrichirFiches } = await import('./lib/alias-etablissements.mjs');
  const P = await import('./lib/pistes-a-qualifier.mjs');
  const { readdirSync } = await import('node:fs');
  // Alias PROPRES d'établissement (data/alias-etablissements.json) : appliqués à cette étape seulement ; les autres étapes gardent les fiches telles quelles.
  const fichesSuivies = enrichirFiches(fiches, chargerAlias(resolve(ROOT, val('--alias-etablissements') || 'data/alias-etablissements.json')));
  const t1 = Date.now();
  const registre = S.chargerRegistre(resolve(ROOT, val('--registre') || 'data/associations-watchlist.json'));
  const memoire = MEMOIRE_SOURCES ? S.memoireFichier(resolve(ROOT, MEMOIRE_SOURCES)) : await S.memoireNeon(sql, { dry: DRY });
  const maintenant = val('--maintenant') || new Date().toISOString();
  const lire = SOURCES_FIXTURES ? fixturesLecteur(SOURCES_FIXTURES, S) : S.lireDocument;
  const lireRss = SOURCES_FIXTURES ? async () => ({ ok: false, motif: 'FIXTURES', items: [] }) : S.lireFlux;
  // Pilote Instagram : sans l'option, les comptes du registre ne sont jamais lus (état « non activé »). Avec l'option, un jeton ou une configuration manquants
  // sont une PANNE consignée (ECHEC par compte), jamais « aucune nouveauté ». Budget d'appels par cycle : _meta.instagram.budget_appels_par_cycle (défaut 4).
  let lireInstagram = null;
  if (INSTAGRAM_PILOTE) {
    const V = await import('./lib/veille-instagram.mjs');
    let cfg = null; let cfgInvalide = false;
    try { cfg = V.chargerConfigInstagram(resolve(ROOT, val('--registre') || 'data/associations-watchlist.json')); } catch { cfgInvalide = true; }
    const jeton = process.env.META_GRAPH_TOKEN;
    const panne = (motif) => V.lecteurEnPanne(motif, cfg?.budget || 0);
    if (cfgInvalide) lireInstagram = panne('CONFIG_INVALIDE');
    else if (!cfg) lireInstagram = panne('CONFIG_ABSENTE');
    else if (!jeton) lireInstagram = panne('JETON_ABSENT');
    else if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') lireInstagram = panne('TLS_NON_VALIDE');
    else {
      try { const appeler = V.appelerReel({ igUserId: cfg.ig_user_id, jeton, version: cfg.version, limite: cfg.taille_page }); lireInstagram = ({ comptes, connu, maintenant: m }) => V.lireComptes({ comptes, connu, appeler, budget: cfg.budget, collecteLe: m }); }
      catch { lireInstagram = panne('JETON_INVALIDE'); }
    }
  }
  const { pages, docs, requetes, instagram } = await S.parcourirSources({ registre, memoire, fiches: fichesSuivies, lire, lireRss, maintenant, lireInstagram,
    // Dépôt public ⇒ journaux CI publics : en CI, aucune adresse ni motif par document, seulement les compteurs de fin d'étape.
    maxParIndex: Number(val('--max-par-index') || 20), journal: (m) => { if (!process.env.CI) process.stderr.write(m + '\n'); } });
  const dirHubs = resolve(ROOT, 'data/hub-matiere');
  const faitsConnus = S.chargerFaitsConnus(readdirSync(dirHubs).filter((f) => f.endsWith('.json')).map((f) => resolve(dirHubs, f)));
  const alias = S.aliasOrganismes(registre.organismes);
  const contexteHub = S.chargerContexteHub(readdirSync(dirHubs).filter((f) => f.endsWith('.json')).map((f) => resolve(dirHubs, f)), resolve(ROOT, 'data/evenements.json'));
  const X = { version: S.SOURCES_SUIVIES_VERSION, memoire: memoire.type, urls_lues: requetes, pages: pages.length, documents: docs.length,
    propositions_nouvelles: 0, propositions_deja_presentes: 0, preuves_complementaires: 0, rattrapages: 0, injectes_veille: 0, par_destination: {}, par_issue: {} };
  const lignes = [];
  const parCase = new Map(fichesSuivies.map((f) => [f.case_id, f]));
  const jour = maintenant.slice(0, 10);

  const vusUrl = new Set();
  for (const d of [...pages, ...docs]) {
    if (vusUrl.has(d.url)) continue; vusUrl.add(d.url);
    X.par_issue[d.issue] = (X.par_issue[d.issue] || 0) + 1;
    if (d.destination && d.destination !== 'INDEX') X.par_destination[d.destination] = (X.par_destination[d.destination] || 0) + 1;
    const k = S.cleDocument(d.url);
    const ligne = { url: d.url, organismes: d.organismes || [d.organisme?.id], type: d.type || 'document', issue: d.issue, incident: d.issue === 'ECHEC' ? d.motif : null,
      dernier_succes: d.dernier_succes || null, nature: d.nature || null, emetteur: d.emetteur || null, origine_presse: d.origine_presse || null,
      destination: d.destination || null, motif: d.issue === 'ECHEC' ? null : d.motif || null, case_ids: d.case_ids || [], suspendus: d.suspendus || [],
      publie_le: d.publie_le || null, extraction: d.extraction || d.doc?.extraction || null, caracteres: d.doc?.corps?.length || d.caracteres || null,
      empreinte: d.empreinte || null, empreinte_precedente: d.empreinte_precedente || null, contacts: d.contacts, rss: d.rss, liens: d.liens, couverture: d.couverture, piste: d.piste ? { motif_code: d.piste.motif_code, destination: d.piste.destination, hub_id: d.piste.hub_id } : undefined,
      titre: d.doc?.titre || d.titre_index || null, indices_disperses: d.indices_disperses || null, propositions: [] };
    if (['ECHEC', 'NON_DUE', 'CONNU_RECENT', 'SUSPENDU', 'LIEN_MORT'].includes(d.issue)) { lignes.push(ligne); continue; }
    // Inchangé : rien à examiner, sauf un document rattaché à une affaire — sa proposition doit rester décidable (continuité, jamais de doublon).
    if (d.issue === 'INCHANGE' && d.destination !== 'AFFAIRE') { memoire.toucher(k, maintenant); lignes.push(ligne); continue; }
    // NOUVEAU / MODIFIE : examen. La mémoire n'est notée qu'APRÈS l'examen (une écriture ratée laisse le document à réexaminer).
    // Rattachement suspendu (≤ 3 candidates) : AUCUNE proposition ; on dit seulement, pour l'arbitrage, si le document porterait un fait déjà publié.
    if (d.destination === 'RATTACHEMENT_SUSPENDU' && d.suspendus.length <= 3) {
      ligne.si_rattache = d.suspendus.map((id) => {
        const ig = d.doc?.extraction === 'instagram-business-discovery';
        const ps = S.passages(S.zonePertinente(d.doc, d.organisme), parCase.get(id), { alias: ig ? [] : alias, sansTitre: ig });
        const comp = ps.length ? S.complementDe({ url: d.url, passagesTexte: ps.map((p) => p.texte).join(' '), faits: faitsConnus.get(id) || [], alias: ig ? [] : alias, urlSeulement: ig }) : null;
        return { case_id: id, passages: ps, complement: comp ? { type: comp.type, organismes: comp.organismes, media: comp.ref.media, publie_le: comp.ref.publie_le, url: comp.ref.url, texte: comp.ref.texte.slice(0, 300) } : null };
      });
    }
    if (d.destination === 'AFFAIRE' || d.destination === 'AFFAIRE_A_CONFIRMER') {
      // AFFAIRE_A_CONFIRMER (publication d'un compte nommant la structure par son alias propre, rôle non précisé) : même circuit d'information sans bouton, rattachement dit « à confirmer ».
      const aConfirmer = d.destination === 'AFFAIRE_A_CONFIRMER';
      for (const id of (aConfirmer ? d.suspendus : d.case_ids)) {
        const fiche = parCase.get(id);
        const ig = d.doc?.extraction === 'instagram-business-discovery'; // publication d'un compte : se signe de son nom, ne vaut preuve complémentaire que par la MÊME adresse
        const ps = S.passages(d.zone || d.doc.corps, fiche, { alias: ig ? [] : alias, sansTitre: ig });
        if (!ps.length) { ligne.propositions.push({ case_id: id, issue: 'SANS_PASSAGE_NOMMANT_L_AFFAIRE' }); continue; }
        const comp = S.complementDe({ url: d.url, passagesTexte: ps.map((p) => p.texte).join(' '), faits: faitsConnus.get(id) || [], alias: ig ? [] : alias, urlSeulement: ig });
        const ancien = !!d.publie_le && (Date.parse(jour) - Date.parse(d.publie_le)) / 864e5 > 30;
        const article0 = 'ART-' + fingerprint(d.url).slice(0, 10);
        // Proposition existante de ce document (même affaire, même article, même empreinte, même moteur) : lue AVANT le libellé, pour que la
        // première détection (et non le jour de la reprise) soit celle que le message affiche.
        const [exist] = await sql`select proposal_id::text pid, decision::text dec, facts, payload->'declaration'->>'decouvert_le' decouvert_le, created_at::date::text cree_le from state_proposals
                                   where case_id = ${id} and article_id = ${article0} and engine = 'sources-suivies' and content_fingerprint = ${d.empreinte}
                                   order by created_at limit 1`;
        const premiere = S.jourDecouverte({ existante: exist, jour });
        const portee = d.organisme?.portee || null;
        const presse = d.nature === 'ARTICLE_PRESSE_REFERENCE';
        const emetteur = presse ? d.origine_presse : (d.emetteur || d.organisme?.nom);
        const limite = [
          presse ? `Article de presse (${d.origine_presse}) référencé par ${d.organisme?.nom}${d.publie_le ? `, publié le ${d.publie_le}` : ''}.`
            : `Publication de ${emetteur}${d.publie_le ? ` du ${d.publie_le}` : ' (date de publication non indiquée)'} : elle documente ce que son auteur déclare ; elle n'établit ni les faits dénoncés ni une étape judiciaire.`,
          d.nature === 'REPRISE_PRESSE' ? `Reprise d'un article de ${d.origine_presse} : une seule origine, aucune corroboration indépendante.` : null,
          comp ? `${comp.type === 'DEJA_SOURCE' ? 'Source déjà rattachée' : 'Preuve complémentaire'} d'un fait déjà rapporté${comp.ref.media ? ` (${comp.ref.media}${comp.ref.publie_le ? `, ${comp.ref.publie_le}` : ''})` : ''} : pas un nouvel événement.` : null,
          !comp && ancien ? `Rattrapage documentaire : publication du ${d.publie_le}, découverte par SNY le ${premiere} ; à confronter aux sources plus récentes.` : null,
          d.issue === 'MODIFIE' ? 'Document déjà connu dont le texte a changé : réexamen.' : null,
          aConfirmer ? 'RATTACHEMENT À CONFIRMER : la publication nomme la structure de cette affaire par son alias propre ; le rôle de la personne mise en cause n\'est pas précisé, aucun lien n\'est établi par le texte seul. Aucun statut ne change.' : null,
        ].filter(Boolean).join(' ');
        const article = { article_id: 'ART-' + fingerprint(d.url).slice(0, 10), media: emetteur, publication_date: d.publie_le || null, url: d.url, body: d.doc.corps, content_fingerprint: d.empreinte };
        const fait = { event_type: 'declaration_organisme', nature: d.nature, emetteur, organisme: d.organisme?.id, origine_presse: d.origine_presse || null, portee,
          evidence: ps.map((p) => p.texte), emplacements: ps.map((p) => p.emplacement), publication_date: d.publie_le || null, event_date: null,
          complement_de: comp ? { type: comp.type, media: comp.ref.media, url: comp.ref.url, publie_le: comp.ref.publie_le } : null };
        // Information DÉCIDABLE : fait structuré du circuit « enrichissement » existant (libellé public fermé, attribué, sans date de démarche inventée).
        // Une preuve complémentaire d'un fait déjà rapporté n'est pas une information nouvelle : elle reste une information sans bouton.
        const declares = (comp || ig) ? [] : S.faitsDeclares({ passages: ps, organisme: d.organisme, emetteur, nature: d.nature, publie_le: d.publie_le, fiche, contexte: contexteHub });
        const facts = declares.length ? declares : [fait];
        const declaration = { emetteur, organisme: d.organisme?.id, nature: d.nature, origine_presse: d.origine_presse || null, portee, publie_le: d.publie_le || null,
          decouvert_le: premiere, issue: d.issue, complement: fait.complement_de, rattrapage: !comp && ancien,
          decidable: declares.length > 0, ...(aConfirmer ? { rattachement_a_confirmer: true } : {}),
          ...(declares[0]?.ajustements_inconnues ? { ajustements: declares[0].ajustements_inconnues } : {}),
          rattachement_motif: declares.length ? `${d.motif} — rattachement par le texte (établissement, commune et rôle) ; repère chronologique : ${declares[0].repere_chronologique} ; la publication ne précise ni la procédure ni son étape.` : undefined };
        const prop = {
          case_id: id, article_id: article.article_id, content_fingerprint: d.empreinte, version: S.SOURCES_SUIVIES_VERSION,
          CURRENT_STATE: { statut_judiciaire: fiche.statut_judiciaire }, statut_propose: null, PROPOSED_CHANGE: 'NO_CHANGE', EVENT_DATE: null,
          SOURCE_DATE: d.publie_le || null, transition: null, finalite: null, surveillance: [], inconnues: d.publie_le ? [] : ['date de publication non indiquée par la source'],
          RATIONALE: `SOURCE_SUIVIE ${d.nature} — ${emetteur} · ${ps.map((p) => p.emplacement).join(', ')}`, REQUIRES_HUMAN_REVIEW: true, review_reasons: [],
          rattachement: aConfirmer ? 'DOUTEUX' : 'OK', note_limite: limite, declaration, engine: 'sources-suivies', analysis_action: 'ENRICHMENT', facts,
        };
        // CONTINUITÉ : la proposition existante de ce document (même affaire, même article, même empreinte, même moteur) garde son identité ;
        // tant qu'elle n'a reçu AUCUNE décision et n'était qu'une information, elle devient décidable sur place (mêmes proposal_id et historique).
        let r = { deja_presente: false }, reprise = false;
        const suite = S.actionContinuite({ existante: exist ? { decision: exist.dec, facts: exist.facts } : null, decidable: declares.length > 0 });
        if (exist) {
          r = { deja_presente: true, proposal_id: exist.pid };
          if (suite === 'REPRENDRE') {
            reprise = true;
            if (!DRY) await sql`update state_proposals
                                   set facts = ${JSON.stringify(facts)}::jsonb,
                                       payload = payload || ${JSON.stringify({ facts, declaration: { ...declaration, issue: 'NOUVEAU' }, rattachement: 'OK', note_limite: limite, suite_de_information: true })}::jsonb
                                 where proposal_id = ${exist.pid}::uuid and decision is null`;
          }
        } else if (!DRY) { await assurerArticle(sql, article); r = await enregistrerProposition(sql, prop); }
        if (reprise) X.propositions_reprises = (X.propositions_reprises || 0) + 1;
        else if (r.deja_presente) X.propositions_deja_presentes++;
        else if (d.issue !== 'INCHANGE') X.propositions_nouvelles++;
        if (d.issue !== 'INCHANGE') { if (comp) X.preuves_complementaires++; else if (ancien) X.rattrapages++; }
        ligne.propositions.push({ case_id: id, decidable: declares.length > 0, faits_proposes: declares.map((f) => ({ mesure: f.mesure, libelle_public: f.libelle_public, acteur: f.acteur, evidence: f.evidence, emplacements: f.emplacements })), issue: reprise ? 'REPRISE_SUR_PLACE (decidable)' : r.deja_presente ? 'DEJA_PRESENTE' : (DRY ? 'A_ECRIRE (dry-run)' : 'ECRITE'), passages: ps, complement: fait.complement_de, rattrapage: declaration.rattrapage,
          apercu_telegram: S.apercuInformation({ etablissement: fiche.etablissement, commune: fiche.commune, media: emetteur, publication_date: d.publie_le, url: d.url,
            avant: fiche.statut_judiciaire, citation: ps[0].texte, limite, emetteur, aConfirmer }) });
        // Un titre qui ÉNONCE un acte judiciaire rejoint la veille de l'affaire (chaîne par claim) : l'acte n'y devient une proposition
        // d'état que prouvé par une source de presse (recherche Bing, gardes habituelles). Sans acte : aucun claim, aucun coût de modèle.
        const titre = d.doc.titre || d.titre_index;
        if (titre && actes(titre).length && d.issue !== 'INCHANGE') {
          let res = rapport.results.find((x) => x.case_id === id);
          if (!res) rapport.results.push(res = { case_id: id, query: 'source suivie', new_articles: [] });
          res.new_articles = [...(res.new_articles || []), { title: titre, published: d.publie_le || null, source_domain: d.url, url: d.url, media: emetteur, via: 'source_suivie' }];
          X.injectes_veille++;
        }
      }
    }
    // PISTE À QUALIFIER : ligne SANS case_id (table pistes_a_qualifier, migration 028) ; notification groupée par telegram-v0. Ni proposition, ni fiche, ni statut.
    if (d.destination === 'PISTE_A_QUALIFIER' && d.piste) {
      X.pistes_a_qualifier = (X.pistes_a_qualifier || 0) + 1;
      if (!DRY) {
        const r = await P.ecrirePiste(sql, { piste_id: P.pisteId(d.url, d.empreinte), doc_key: k, emetteur: d.emetteur || d.organisme?.nom, compte_url: d.page?.url || null,
          url: d.url, publie_le: d.publie_le || null, motif: d.piste.motif_code, destination: d.piste.destination, territoire: d.piste.territoire, hub_id: d.piste.hub_id, classement: d.piste.classement, extrait: d.piste.passage });
        if (r !== 'ecrite') {
          // NON mémorisé : sinon le document serait « inchangé » au cycle suivant et la piste perdue pour toujours. Il reste à réexaminer.
          X.pistes_erreur = r === 'table_absente' ? 'table absente (migration 028 non appliquée) : piste non écrite, document laissé à réexaminer' : 'écriture impossible : piste non écrite, document laissé à réexaminer';
          ligne.incident = X.pistes_erreur; lignes.push(ligne); continue;
        }
        await instruirePiste({ piste_id: P.pisteId(d.url, d.empreinte), emetteur: d.emetteur || d.organisme?.nom, url: d.url, publie_le: d.publie_le || null, motif: d.piste.motif_code, territoire: d.piste.territoire },
          async () => ({ texte: d.doc?.corps, original_lu: true, identite_verifiee: Boolean(d.organisme?.verifie_le) && d.organisme?.role !== 'identite_a_confirmer', acteur_id: d.organisme?.id ?? null }));
      }
    }
    memoire.noterSucces({ doc_key: k, case_ids: d.case_ids || [], titre: String(d.doc?.titre || d.titre_index || '').slice(0, 300), publisher_domain: (() => { try { return new URL(d.url).hostname; } catch { return null; } })(),
      raw_url: d.url, publisher_url: d.doc?.url_finale || d.url, resolution_method: `${S.METHODE}/${d.destination || 'INDEX'}`, content_fingerprint: d.empreinte, maintenant });
    lignes.push(ligne);
  }
  // Révision documentaire des ressources : contacts divergents entre pages d'un même organisme (signalés, jamais écrasés).
  X.divergences_contact = S.divergencesContact(pages);
  if (instagram) X.instagram = instagram; // appels réellement faits, budget, couverture et historique non couvert par compte
  X.memoire_ecriture = await memoire.ecrire();
  X.duree_ms = Date.now() - t1;
  F.sources_suivies = X;
  detail.push({ sources_suivies: lignes });
  if (val('--apercu')) writeFileSync(resolve(ROOT, val('--apercu')), JSON.stringify({ genere_le: new Date().toISOString(), dry_run: DRY, memoire: memoire.type, maintenant, compteurs: X, documents: lignes }, null, 1));
  console.log(`\n  Sources suivies : ${X.urls_lues} requêtes · ${lignes.length} documents/pages · ${X.propositions_nouvelles} proposition(s) nouvelle(s)${DRY ? ' (non écrites : dry-run)' : ''}`
    + ` · ${X.preuves_complementaires} preuve(s) complémentaire(s) · issues ${JSON.stringify(X.par_issue)}`);
  if (instagram) {
    const pannes = instagram.comptes.filter((c) => !c.ok).length; const nonCouverts = instagram.comptes.filter((c) => c.historique_non_couvert).length; const incidents = instagram.comptes.filter((c) => c.incident_suite).length;
    const ecartes = instagram.comptes.reduce((s, c) => s + (c.ecartes || 0), 0);
    if (process.env.CI) console.log(`  Instagram (pilote) : ${instagram.appels}/${instagram.budget} appel(s)${instagram.arret ? ` · arrêt ${instagram.arret}` : ''} · comptes ${instagram.comptes.length} (en panne ${pannes}, historique non couvert ${nonCouverts}, incident en cours de lecture ${incidents}) · écartés ${ecartes}`);
    else console.log(`  Instagram (pilote) : ${instagram.appels}/${instagram.budget} appel(s)${instagram.arret ? ` · arrêt ${instagram.arret}` : ''} · ${instagram.comptes.map((c) => `${c.compte}: ${c.ok ? `${c.publications_lues} publication(s), ${c.ecartes || 0} écartée(s)${c.historique_non_couvert ? `, HISTORIQUE NON COUVERT avant le ${c.plus_ancien_lu}` : ''}${c.incident_suite ? `, incident ${c.incident_suite}` : ''}` : `PANNE ${c.motif}`}`).join(' · ')}`);
    if (pannes || incidents) console.log(`::warning::Pilote Instagram : ${pannes} compte(s) en panne, ${incidents} incident(s) en cours de lecture — ce n'est pas « aucune nouveauté »`);
  }
}

/** Lecteur des essais : documents RÉELS figés (fixtures) — `--sources-fixtures <dossier>` ; une URL absente rend un échec réseau. */
function fixturesLecteur(dossier, S) {
  const idx = JSON.parse(readFileSync(resolve(ROOT, dossier, 'index.json'), 'utf8'));
  return async (url, { index = null } = {}) => {
    const e = idx[url];
    if (!e) return { ok: false, url, motif: 'RESEAU:FIXTURE_ABSENTE' };
    if (e.echec) return { ok: false, url, statut_http: e.statut_http || null, motif: e.echec };
    if (e.texte) {
      const corps = readFileSync(resolve(ROOT, dossier, e.texte), 'utf8');
      return { ok: corps.length >= 200, url, url_finale: url, nature_fichier: 'pdf', titre: e.titre || corps.split('\n').find((l) => l.length > 8 && !/^\[p\./.test(l)) || '',
        corps, publie_le: e.publie_le || null, date_entete: S.dateEntete(corps.replace(/^\[p\. \d+\]\n/gm, '')), liens: [], extraction: 'pdf' };
    }
    const html = readFileSync(resolve(ROOT, dossier, e.html), 'utf8');
    const fetchImpl = async () => new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });
    return S.lireDocument(url, { fetchImpl, index });
  };
}

// =====================================================================
// BOUCLE PAR AFFAIRE
// =====================================================================
// REPRISE PONCTUELLE (--paroles-connues) : les sources connues de ces affaires, sans veille ni rapport.
for (const id of PAROLES_CONNUES) { const base = parId.get(id); if (base && (!ONLY || ONLY === id)) await qualifierParolesConnues(base, { max: PAROLES_PONCTUEL }); }
for (const r of rapport.results) {
  if (ONLY && r.case_id !== ONLY) continue;
  const base = parId.get(r.case_id);
  if (!base) { detail.push({ case_id: r.case_id, note: 'absente de Neon' }); continue; }
  // Rejeu d'un rapport figé : l'état est celui que la veille avait vu.
  const fiche = ETAT_DU_RAPPORT && r.statut_judiciaire ? { ...base, statut_judiciaire: r.statut_judiciaire } : base;

  F.affaires++;
  // RECHERCHE EN ERREUR (audit du 21/11/2026). Une recherche qui a échoué n'est jamais « rien de nouveau » : la ligne `case_checks` porte NON_EXAMINE (valeur
  // existante : « rien n'a été lu ») et le marqueur [RECHERCHE_EN_ERREUR] dans `strategy` ; ni mémoire, ni routage, ni preuve ne sont touchés.
  // DÉGRADATION SUSPECTÉE (rafale de flux vides) : même valeur NON_EXAMINE (rien n'a été retenu, à reprendre), marqueur DISTINCT — le flux a répondu, aucune panne n'est établie.
  if (r.etat_recherche === 'ERREUR' || r.etat_recherche === 'DEGRADATION_SUSPECTEE' || (r.error && r.etat_recherche === undefined)) {
    const marqueur = r.etat_recherche === 'DEGRADATION_SUSPECTEE' ? '[DEGRADATION_SUSPECTEE]' : '[RECHERCHE_EN_ERREUR]';
    if (r.etat_recherche === 'DEGRADATION_SUSPECTEE') F.degradations_suspectees = (F.degradations_suspectees || 0) + 1;
    else F.recherches_en_erreur = (F.recherches_en_erreur || 0) + 1;
    if (!DRY) {
      await sql`insert into case_checks (case_id, strategy, primitive_version, engine, n_resultats, n_deja_vus, n_doublons, n_non_pertinents, n_candidats, n_bloques, resultat, vus)
                values (${r.case_id}, ${`${marqueur} ${[r.query, r.query_open].filter(Boolean).join(' | ')}`.slice(0, 900)}, ${PRIMITIVE_VERSION}, ${MOTEUR}, 0, 0, 0, 0, 0, 0, 'NON_EXAMINE', '[]')`;
    }
    continue;
  }
  // Affaire avec de l'ACTIVITÉ aujourd'hui : ses sources connues, jamais qualifiées pour leurs paroles, le sont maintenant (bornées, une fois).
  if (!LEGACY && (r.new_articles || []).length) await qualifierParolesConnues(fiche, { max: PAROLES_PAR_AFFAIRE });
  const bruts = r.new_articles || [];
  F.bruts += bruts.length;

  const vus = dejaVus.get(r.case_id) || new Set();
  const dansCeRun = new Set();
  const datesSources = (fiche.sources || []).map((s) => s.publication_date).filter(Boolean).sort();
  const plusAncienne = datesSources[0] ? String(datesSources[0]).slice(0, 10) : null;

  const candidats = [];

  // MÉMOIRE ET RECALL. Un contenu n'entre dans `vus` que s'il a réellement
  // été EXAMINÉ : qualifié par la primitive (ou couvert par un claim établi).
  // Un candidat resté sans preuve n'a rien reçu du tout — le mémoriser le
  // ferait disparaître silencieusement au cycle suivant. Les exclusions de
  // ROUTAGE ne sont jamais mémorisées : elles se recalculent, gratuitement.
  const vusCeRun = [];
  let nDejaVus = 0, nDoublons = 0, nNonPertinents = 0, nBloques = 0;

  for (const a of bruts) {
    const k = cle(a);

    if (vus.has(k)) { F.deja_vus++; nDejaVus++; vusCeRun.push(k); continue; }
    if (dansCeRun.has(k)) { F.doublons++; nDoublons++; vusCeRun.push(k); continue; }
    dansCeRun.add(k);

    // Ancienne exclusion : antérieur à la toute première source connue ET
    // sans terme d'évolution. Elle jugeait sur la DATE seule — une date de
    // publication n'est pas une date d'événement (page datée du 26/06 mise à
    // jour avec le verdict du 10/07). Remplacée, en mode par claim, par le
    // routage (acte + stade + chronologie).
    if (LEGACY && plusAncienne && a.published && a.published < plusAncienne && !a.evolution) {
      F.non_pertinents++; nNonPertinents++; vusCeRun.push(k); continue;
    }
    candidats.push({ ...a, cle: k });
  }
  F.candidats += candidats.length;

  const sorties = [];

  if (LEGACY) {
    // --- regroupement des redites (ancien chemin) ----------------------
    // Regroupe par (transition suggérée, semaine calée sur 1970). Deux
    // défauts connus : la semaine scinde une redite à cheval sur deux
    // semaines, et le représentant est choisi par date, pas par valeur
    // probante. Conservé tel quel pour la comparaison.
    const semaine = (d) => (d ? Math.floor(Date.parse(d) / 6048e5) : 'nd');
    const groupes = new Map();
    for (const c of candidats) {
      const g = c.evolution ? `${c.evolution.suggests}|${semaine(c.published)}` : `__solo__|${c.cle}`;
      if (!groupes.has(g)) groupes.set(g, []);
      groupes.get(g).push(c);
    }
    const representants = [];
    for (const [, membres] of groupes) {
      membres.sort((x, y) => String(x.published || '').localeCompare(String(y.published || '')));
      const [tete, ...reste] = membres;
      tete.corroborants = reste.map((m) => ({ media: m.media, published: m.published, titre: m.title, cle: m.cle }));
      F.corroborants += reste.length;
      representants.push(tete);
    }
    F.representants += representants.length;

    for (const c of representants) {
      // Le pont accepte une URL nue, ou { url, media } quand la source
      // réellement récupérable n'est pas le média que Google News a mis en
      // tête du groupe. C'est le média RÉELLEMENT lu qui est consigné.
      const p = pont[c.cle] || null;
      const url = typeof p === 'string' ? p : (p && p.url) || null;
      const mediaLu = (p && typeof p === 'object' && p.media) || null;
      if (!url) {
        F.url_non_resolue++; F.SOURCE_ACCESS_BLOCKED++; nBloques++;
        sorties.push({ cle: c.cle, titre: c.title, media: c.media, domaine: domaine(c.source_domain || ''),
          published: c.published, evolution: c.evolution || null, corroborants: c.corroborants || [],
          sortie: 'SOURCE_ACCESS_BLOCKED', motif: 'URL_NON_RESOLUE' });
        continue;
      }
      const s = await qualifierSource({ r, fiche, c, url, mediaLu });
      if (s.bloque) nBloques++;
      else vusCeRun.push(c.cle);
      sorties.push(s);
    }
  } else {
    // -----------------------------------------------------------------
    // 1. ROUTAGE — le titre décide où regarder, jamais ce qui est vrai
    // -----------------------------------------------------------------
    const continuent = [];
    const ecartes = [];
    for (const c of candidats) {
      const x = router({ titre: c.title, published: c.published, fiche, ctx });
      F[x.route]++;
      const item = { ...c, titre: c.title, route: x.route, regle: x.regle, actes: x.actes, primaire: x.primaire, raisons: x.raisons };
      if (x.route === 'POTENTIAL_UPDATE' || x.route === 'UNCERTAIN') { continuent.push(item); F.continuent++; }
      else { ecartes.push(item); nNonPertinents++; }
    }

    // -----------------------------------------------------------------
    // 2. CLAIMS — regroupement sûr, puis mémoire et événements validés
    // -----------------------------------------------------------------
    const claims = clusteriser(continuent);
    F.claims += claims.length;
    const memo = claimsMemorises.get(r.case_id) || [];
    const trois = 3 * 864e5;
    const aProuver = [];
    for (const cl of claims) {
      const dejaVerifie = memo.find((m) => m.acte === cl.acte && m.debut !== 'nd' && cl.debut
        && Date.parse(cl.debut) <= Date.parse(m.fin) + trois && Date.parse(cl.fin) >= Date.parse(m.debut) - trois
        && memoireFaitEcran(m, cl, { exigeVersion: REEXAMENS.get(r.case_id) || null }));
      if (dejaVerifie) { F.claims_deja_verifies++; cl.statut = `DEJA_VERIFIE_${dejaVerifie.verdict}`; continue; }
      // Traçabilité du réexamen ciblé : un claim qu'une mémoire ANTÉRIEURE à la correction aurait masqué est compté et marqué.
      if (REEXAMENS.has(r.case_id) && memo.some((m) => m.acte === cl.acte && m.verdict === 'SANS_PREUVE' && !versionAuMoins(m.version, REEXAMENS.get(r.case_id)))) { F.claims_reexamen_cible = (F.claims_reexamen_cible || 0) + 1; cl.statut = 'REEXAMEN_CIBLE_APRES_CORRECTION'; }
      const connu = IGNORER_CONNUS ? null : claimDejaEtabli({ case_id: r.case_id, claim: cl, evenements: ctx.evenements });
      if (connu) { F.claims_deja_etablis++; cl.statut = 'DEJA_ETABLI'; cl.evenement_connu = `${connu.event_type} ${connu.event_date || 'sans date'}`; continue; }
      aProuver.push(cl);
    }
    F.claims_a_prouver += aProuver.length;

    // -----------------------------------------------------------------
    // 3. PREUVE PAR CLAIM — première source suffisante, puis on s'arrête
    // -----------------------------------------------------------------
    const clesParClaim = new Map();
    for (const cl of claims) {
      const s = { acte: cl.acte, debut: cl.debut, fin: cl.fin, redites: cl.items.length,
        titres: cl.items.map((i) => `${i.published} ${i.title}`).slice(0, 4), statut: cl.statut || null,
        evenement_connu: cl.evenement_connu || null };
      clesParClaim.set(s, cl.items.map((i) => i.cle));
      if (!aProuver.includes(cl)) { sorties.push({ claim: s }); continue; }
      if (SANS_PREUVE) { sorties.push({ claim: s, sortie: 'CLAIM_NON_PROUVE_PAR_CHOIX' }); continue; }

      const tete = cl.items[0];
      const requetes = requetePreuve({ fiche, claim: cl });
      let essai = null;

      // Un pont manuel reste prioritaire : il a été fourni par un humain.
      const p = cl.items.map((i) => pont[i.cle]).find(Boolean) || null;
      let cands = [];
      {
        // Le pont manuel n'est plus un court-circuit : ses adresses sont CONTRÔLÉES comme toutes les autres.
        const imposes = p ? [{ url: typeof p === 'string' ? p : p.url, media: (typeof p === 'object' && p.media) || tete.media }] : null;
        essai = await trouverSources({ fiche, claim: cl, requetes, cache: cacheDocs, F, echecsConnus, noterEchec,
          exigerRole: soeursDe(fiche).length > 0, imposes, arbitres: arbitresPar.get(r.case_id) });
        cands = essai.candidats;
        s.via = p ? 'PONT_MANUEL_CONTROLE' : 'RECHERCHE_PAR_CLAIM';
        s.requetes = essai.requetes; s.resultats_vus = essai.vus; s.pages_ouvertes = essai.ouvertes;
        s.rejets = essai.rejets.map((x) => `${x.motif} ${x.url.slice(0, 70)}`);
        if (essai.erreurs.length) s.erreurs = essai.erreurs;
      }
      // Une page qui NOMME l'établissement mais dont le rôle n'est pas confirmé (affaire sœur) n'est pas
      // « sans source » : c'est une ambiguïté jamais arbitrée, à rendre à un humain (REVIEW_REQUIRED).
      const ambigueSoeur = (essai?.rejets || []).some((x) => x.motif === 'AFFAIRE_SOEUR_ROLE_NON_CONFIRME');
      if (!cands.length) {
        nBloques++;
        if (ambigueSoeur) {
          F.claims_ambiguite_nouvelle++;
          s.sortie = 'REVIEW_REQUIRED'; s.motif = 'AFFAIRE_SOEUR_JAMAIS_ARBITREE'; s.verdict = 'REVIEW_REQUIRED';
        } else {
          F.claims_sans_source++;
          s.sortie = 'SOURCE_REVIEW_REQUIRED'; s.motif = 'AUCUNE_SOURCE_LISIBLE_NOMMANT_ETABLISSEMENT_ET_COMMUNE';
          s.verdict = 'SANS_PREUVE';
        }
        sorties.push({ claim: s });
        continue;
      }
      F.claims_avec_candidat++;

      // On essaie les candidats dans l'ordre ; on s'arrête à la première
      // source SUFFISANTE. Une source rejetée par le modèle (autre affaire,
      // acte absent de ses citations) est mémorisée comme analyse et l'on
      // passe à la suivante — sans jamais en exiger deux par principe.
      let retenue = null;
      const essais = [];
      for (const cd of cands.slice(0, 3)) {
        const c = { ...tete, cle: tete.cle, title: tete.title, media: cd.media, published: cd.published || tete.published, corroborants: cl.items.slice(1).map((m) => ({ media: m.media, published: m.published, titre: m.title })) };
        const q = await qualifierSource({ r, fiche, c, url: cd.url, mediaLu: cd.media, page: cd.page, acte: cl.acte, fenetre: { debut: cl.debut, fin: cl.fin }, arbitre: cd.arbitre === true });
        essais.push({ url: cd.url, media: cd.media, sortie: q.sortie, rattachement: q.rattachement, suffisante: !!q.suffisante, acte_etabli: q.acte_etabli, motif: q.motif || null });
        if (q.suffisante) { retenue = q; break; }
      }
      s.essais = essais;
      if (retenue) {
        F.claims_preuve_suffisante++;
        if (retenue.arbitre) F.claims_arbitre_preuve++;
        if (retenue.sortie === 'STATE_CHANGE_CANDIDATE' || retenue.sortie === 'AMBIGUOUS') F.claims_changement_etat++;
        s.sortie = retenue.sortie; s.preuve = retenue; s.verdict = 'ETABLI';
        for (const i of cl.items) vusCeRun.push(i.cle);
      } else if (ambigueSoeur || essais.some((e) => e.rattachement === 'DOUTEUX')) {
        // Source lue, rattachement douteux et jamais arbitré : on ne tranche pas, on rend à l'humain.
        F.claims_ambiguite_nouvelle++; nBloques++;
        s.sortie = 'REVIEW_REQUIRED'; s.motif = 'RATTACHEMENT_DOUTEUX_JAMAIS_ARBITRE'; s.verdict = 'REVIEW_REQUIRED';
      } else {
        F.claims_lus_sans_preuve++; nBloques++;
        s.sortie = 'SOURCE_REVIEW_REQUIRED'; s.motif = 'SOURCES_LUES_NON_SUFFISANTES';
        s.verdict = 'SANS_PREUVE';
      }
      sorties.push({ claim: s });
      process.stderr.write(`  · ${r.case_id} ${cl.acte} (${cl.items.length}) → ${s.verdict || s.sortie}\n`);
    }

    // CONVERGENCE PAR LA PREUVE. Une source lue pour un claim peut énoncer, dans ses citations
    // littérales, l'acte d'un AUTRE claim de la même affaire (l'article de l'appel qui rappelle la
    // relaxe, et inversement). Ce claim n'a alors pas besoin d'une recherche de plus : la même
    // citation l'établit. Même conditions que pour une preuve propre — rattachement, citation
    // retrouvée mot pour mot, acte énoncé dans la citation, date cohérente avec la fenêtre.
    const preuves = sorties.filter((x) => x.claim?.preuve).map((x) => x.claim.preuve);
    for (const x of sorties) {
      const c = x.claim;
      if (!c || c.verdict !== 'SANS_PREUVE' || c.acte === 'NON_QUALIFIE') continue;
      const p = preuves.find((e) => e.rattachement === 'OK' && (e.evidence || []).length > 0
        && actes(e.evidence.join(' ')).includes(c.acte) && dateCoherente(e.event_date, { debut: c.debut, fin: c.fin }));
      if (!p) continue;
      if (c.motif === 'AUCUNE_SOURCE_LISIBLE_NOMMANT_ETABLISSEMENT_ET_COMMUNE') F.claims_sans_source--; else F.claims_lus_sans_preuve--;
      c.verdict = 'ETABLI'; c.via = 'MEME_DOCUMENT'; c.preuve = p; c.sortie = p.sortie; c.motif = null;
      F.claims_preuve_suffisante++; F.claims_meme_document++; nBloques--;
      if (p.sortie === 'STATE_CHANGE_CANDIDATE' || p.sortie === 'AMBIGUOUS') F.claims_changement_etat++;
      for (const k of clesParClaim.get(c) || []) vusCeRun.push(k);
    }

    // CLAIMS DÉPASSÉS. Un claim d'un stade procédural inférieur, sans preuve propre, dont un
    // claim ÉTABLI de stade supérieur pour la même affaire date de la même période ou d'après
    // (l'audience et la peine d'un procès que son verdict établit) n'est plus une question
    // ouverte : il n'est pas prouvé, il est dépassé. Il ne compte pas comme « sans preuve »
    // et ne valide rien — il cesse simplement d'être à chercher. Le stade est celui de l'acte.
    const etablis = sorties.filter((x) => x.claim?.verdict === 'ETABLI').map((x) => x.claim);
    for (const x of sorties) {
      const c = x.claim;
      if (!c || c.verdict !== 'SANS_PREUVE' || STAGE_ACTE[c.acte] == null) continue;
      const depasse = etablis.find((e) => STAGE_ACTE[e.acte] != null && STAGE_ACTE[e.acte] > STAGE_ACTE[c.acte]
        && c.fin && e.fin && Date.parse(e.fin) >= Date.parse(c.fin) - 864e5);
      if (depasse) {
        c.verdict = 'DEPASSE'; c.depasse_par = `${depasse.acte} ${depasse.debut}`;
        F.claims_depasses++; nBloques--;
        if (c.motif === 'AUCUNE_SOURCE_LISIBLE_NOMMANT_ETABLISSEMENT_ET_COMMUNE') F.claims_sans_source--;
        else F.claims_lus_sans_preuve--;
      }
    }

    // Mémoire de claim : établi (fait écran), sans preuve (expire au bout de 7 jours).
    for (const x of sorties) {
      if (x.claim?.verdict) vusCeRun.push(`${cleClaim(r.case_id, { acte: x.claim.acte, debut: x.claim.debut, fin: x.claim.fin })}|${x.claim.verdict}|${ROUTAGE_VERSION}`);
    }
    if (ecartes.length) sorties.push({ ecartes: ecartes.map((e) => ({ route: e.route, regle: e.regle, published: e.published, titre: e.title, raisons: e.raisons })) });
  }

  // Un résultat qui ne ment pas. Une affaire dont rien n'a été lu n'a PAS
  // été examinée : l'écrire NOUVEAUTE_DETECTEE ou NO_NEW_INFORMATION serait faux.
  const lus = LEGACY
    ? sorties.filter((s) => s.sortie !== 'SOURCE_ACCESS_BLOCKED')
    : sorties.filter((s) => s.claim?.preuve).map((s) => ({ sortie: s.claim.sortie }));
  const attenduLire = LEGACY ? candidats.length : sorties.filter((s) => s.claim && (s.claim.via || s.claim.sortie)).length;
  const resultat = lus.length === 0
    ? (attenduLire ? 'NON_EXAMINE' : 'NO_NEW_INFORMATION')
    : (lus.some((s) => s.sortie !== 'NO_CHANGE') ? 'NOUVEAUTE_DETECTEE' : 'NO_NEW_INFORMATION');
  // Tentative RÉUSSIE sans rien ramener = [FLUX_VIDE] (distinct d'une erreur) ; [REPLI] : la requête de repli sans guillemets a été utilisée.
  const strategie = `${r.etat_recherche === 'FLUX_VIDE' ? '[FLUX_VIDE] ' : ''}${r.repli ? '[REPLI] ' : ''}${[r.query, r.query_open].filter(Boolean).join(' | ') || '(requête non consignée par la veille)'}`;

  if (!DRY) {
    await sql`
      insert into case_checks (
        case_id, strategy, primitive_version, engine, n_resultats,
        n_deja_vus, n_doublons, n_non_pertinents, n_candidats, n_bloques,
        resultat, vus)
      values (
        ${r.case_id}, ${strategie}, ${PRIMITIVE_VERSION}, ${MOTEUR}, ${bruts.length},
        ${nDejaVus}, ${nDoublons}, ${nNonPertinents}, ${candidats.length}, ${nBloques},
        ${resultat}, ${JSON.stringify(vusCeRun)})`;
  }

  if (bruts.length || candidats.length) {
    detail.push({ case_id: r.case_id, etablissement: fiche.etablissement,
      statut: fiche.statut_judiciaire, bruts: bruts.length,
      candidats: candidats.length, sorties });
  }
}

// Archive Muse : mémoire des permaliens et clôture du rattrapage, une fois les signaux remis à la veille instruits par la boucle ci-dessus.
if (finMuse) await finMuse();

// --- sortie -----------------------------------------------------------
const duree = Date.now() - t0;
const ligne = (k, v) => console.log(`  ${String(k).padEnd(38)} ${v}`);
const tiret = () => console.log(`  ${'─'.repeat(64)}`);
console.log(`\n  Cycle de maintenance ${LEGACY ? '— LEGACY ' : '— PAR CLAIM '}${DRY ? '— DRY RUN (aucune écriture)' : ''}`);
tiret();
ligne('affaires challengées', F.affaires);
ligne('RESULTATS_BRUTS', F.bruts);
ligne('  − DEJA_VUS', F.deja_vus);
ligne('  − DOUBLONS', F.doublons);
if (LEGACY) {
  ligne('  − NON_PERTINENTS_CERTAINS (date seule)', F.non_pertinents);
  ligne('= CANDIDATS_A_QUALIFIER', F.candidats);
  ligne('  − CORROBORANTS (même fait)', F.corroborants);
  ligne('= FAITS_A_QUALIFIER', F.representants);
  ligne('    dont URL non résolue', F.url_non_resolue);
  ligne('    dont récupération échouée', F.fetch_echoue);
  ligne('    qualifiés par la primitive', F.qualifies);
} else {
  ligne('= A ROUTER', F.candidats);
  ligne('  · WRONG_SCOPE_CERTAIN', F.WRONG_SCOPE_CERTAIN);
  ligne('  · CONTEXT_ONLY', F.CONTEXT_ONLY);
  ligne('  · HISTORICAL_OR_ALREADY_KNOWN_CERTAIN', F.HISTORICAL_OR_ALREADY_KNOWN_CERTAIN);
  ligne('  · POTENTIAL_UPDATE', F.POTENTIAL_UPDATE);
  ligne('  · UNCERTAIN (continue)', F.UNCERTAIN);
  ligne('= CONTINUENT (POTENTIAL + UNCERTAIN)', F.continuent);
  ligne('→ CLAIMS DISTINCTS', F.claims);
  ligne('  − déjà vérifiés (mémoire)', F.claims_deja_verifies);
  ligne('  réexamens ciblés après correction (à prouver)', F.claims_reexamen_cible || 0);
  ligne('  − déjà établis (case_events validés)', F.claims_deja_etablis);
  ligne('= CLAIMS À PROUVER', F.claims_a_prouver);
  ligne('    recherches de preuve (requêtes)', F.recherches_preuve);
  ligne('    sans source lisible qui nomme l\'affaire', F.claims_sans_source);
  ligne('    avec ≥1 source candidate', F.claims_avec_candidat);
  ligne('    lus par le modèle, aucune source suffisante', F.claims_lus_sans_preuve);
  ligne('    établis par la citation d’un autre claim', F.claims_meme_document);
  ligne('    dépassés par un claim établi ultérieur', F.claims_depasses);
  ligne('    ► PREUVE SUFFISANTE', F.claims_preuve_suffisante);
  ligne('        dont rattachement arbitré par un humain', F.claims_arbitre_preuve);
  tiret();
  ligne('PREUVE TROUVÉE', F.claims_preuve_suffisante - F.claims_arbitre_preuve);
  ligne('AMBIGUÏTÉ DÉJÀ ARBITRÉE', F.claims_deja_etablis + F.claims_arbitre_preuve);
  ligne('AMBIGUÏTÉ NOUVELLE (REVIEW_REQUIRED)', F.claims_ambiguite_nouvelle);
  ligne('SANS PREUVE', F.claims_sans_source + F.claims_lus_sans_preuve);
  ligne('(dépassés par un claim établi)', F.claims_depasses);
  ligne('        dont changement d\'état proposé', F.claims_changement_etat);
  ligne('    régressions rabattues (garde C)', F.garde_regression);
}
tiret();
for (const k of ['NO_CHANGE', 'NEW_SOURCE_NO_STATE_CHANGE', 'STATE_CHANGE_CANDIDATE', 'AMBIGUOUS', 'SOURCE_ACCESS_BLOCKED', 'SOURCE_REVIEW_REQUIRED']) ligne(k, F[k]);
tiret();
ligne('propositions écrites', F.propositions_ecrites);
ligne('propositions déjà présentes', F.propositions_deja_presentes);
ligne('moteur', MOTEUR);
ligne('appels LLM', F.appels_llm);
ligne('documents lus par le modèle', F.docs_lus_par_modele);
ligne('propositions écartées : fait déjà validé', F.decisions_deja_prises);
for (const k of aMarquerParoles) { const [c, a] = k.split('|'); if (!marquee(c, a)) await marquerParoles(c, a); }
ligne('analyses réutilisées', F.analyses_reutilisees);
ligne('sources connues qualifiées (paroles)', F.sources_connues_qualifiees);
ligne('paroles nouvelles proposées', F.paroles_nouvelles || 0);
ligne('analyses NO_CHANGE écrites', F.analyses_ecrites);
ligne('citations non littérales', F.evidence_inventee);
ligne('tokens in/out', F.input_tokens + ' / ' + F.output_tokens);
ligne('coût réel', `$${F.cout_usd.toFixed(6)}`);
ligne('pages récupérées', `${F.fetches} (${Math.round(F.octets / 1024)} Kio)`);
ligne('pages connues inaccessibles (non rouvertes)', F.pages_deja_inaccessibles);
ligne('durée', `${duree} ms`);
console.log('');

// Le funnel était écrasé à chaque cycle : les chiffres du cycle 1
// n'étaient plus relisibles après le cycle 2. Une copie horodatée est
// conservée pour que la comparaison entre cycles reste vérifiable.
const corps = JSON.stringify(
  { genere_le: new Date().toISOString(), mode: LEGACY ? 'legacy' : 'claim', dry_run: DRY, etat_du_rapport: ETAT_DU_RAPPORT,
    rapport: RAPPORT || 'data/watch-report.json', primitive_version: PRIMITIVE_VERSION, moteur: MOTEUR,
    entonnoir: F, duree_ms: duree, detail },
  null, 1);
const horodatage = new Date().toISOString().replace(/[:.]/g, '-');
const archive = `data/maintenance-archive/funnel-${LEGACY ? 'legacy' : 'claim'}-${horodatage}.json`;
if (!DRY) writeFileSync(resolve(ROOT, 'data/maintenance-funnel.json'), corps);
mkdirSync(dirname(resolve(ROOT, archive)), { recursive: true });
writeFileSync(resolve(ROOT, archive), corps);
console.log(`  → ${DRY ? '' : 'data/maintenance-funnel.json  ·  '}archive : ${archive}\n`);
