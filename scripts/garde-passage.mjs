// =====================================================================
// scripts/garde-passage.mjs — un passage de sécurité n'éveille Neon que s'il peut avoir quelque chose à faire (incident Neon du 10/12/2026).
//
// Le Worker relance sny-clics toutes les 30 min, nuit comprise, et sny-maj-fiches suit chaque sny-clics : ~100 réveils de Neon par jour, ~8 Mo
// relus à chaque fois, alors que la mémoire n'a pas bougé. Cette garde ne lit QUE GitHub (jamais Neon) : la mémoire ne change que par un workflow
// (clic, Maintenance, Discovery, correction, reprise…) ou par un commit sur main (règles, données, publication). Rien de tout cela depuis le dernier
// passage complet réussi, et ce passage a moins de PASSAGE_COMPLET_H heures : le passage est sauté. Dans le doute — API indisponible, historique
// incomplet, passage précédent en échec — le passage est COMPLET (comportement d'avant). Aucun état n'est écrit nulle part.
//
//   node scripts/garde-passage.mjs clics          → sny-clics : complet=true|false (GITHUB_OUTPUT) + motif
//   node scripts/garde-passage.mjs suite <run_id> → sny-maj-fiches : complet seulement si le sny-clics déclencheur a fait un passage complet
//   node scripts/garde-passage.mjs appliquer      → sny-telegram (job « tour ») : complet=false si un clic plus récent, enregistré, attend son tour
//   node scripts/garde-passage.mjs quotidien <sny-cycle.yml|sny-discovery.yml>
//                                                 → passage quotidien : complet=false seulement si le garde-fou quotidien (Neon) dirait
//                                                   « déjà passé » ou « hors fenêtre » ; il reste l'autorité, cette garde lui épargne les réveils.
//
// QUOTIDIEN (audit des runs du 13 au 22/12/2026). Le cycle et la discovery n'étaient relayés qu'après un sny-clics PLANIFIÉ (≈ 3 par jour), pas
// après ceux du cœur de rythme du Worker (toutes les 30 min, ajouté le 27/11). Le 13/12 (discovery) et le 15/12 (maintenance), la seule occasion du
// jour, mise en attente dans le groupe sny-telegram, a été remplacée par le sny-clics suivant (GitHub ne garde qu'un run en attente par groupe) :
// aucun passage productif ces jours-là. Relayer chaque fin de sny-clics multiplie les occasions ; cette garde évite que chacune réveille Neon.
// =====================================================================
import { appendFileSync } from 'node:fs';

export const PASSAGE_COMPLET_H = Number(process.env.SNY_PASSAGE_COMPLET_H || 3);
// Workflows qui n'écrivent pas une mémoire que sny-clics doit relire : lui-même, sa suite (ses propositions partent d'elles-mêmes ; un aperçu
// déposé sur main est vu comme un commit) et le check de PR (aucune base). Une sny-maj-fiches en échec ou annulée compte comme écrivain (propositions
// créées mais peut-être non envoyées).
export const SANS_EFFET = new Set(['sny-clics', 'sny-maj-fiches', 'sny-qa-pr']);
// Workflows planifiés dont la plupart des runs ne font RIEN (garde-fou quotidien : « déjà passé », « hors fenêtre ») : écrivains seulement si leur étape
// de travail (« A. … ») a tourné. Sans cette distinction, chaque créneau à vide rendrait complet le passage suivant.
export const A_ETAPE_DE_TRAVAIL = new Set(['sny-cycle', 'sny-discovery']);
// Étape finale de sny-clics : un passage réussi qui laisse du travail en plan (plafond d'envoi atteint, étape non bloquante en échec) la marque ;
// le passage suivant est alors complet, comme avant la garde (30 min et non 3 h).
export const MARQUEUR_RESTE = 'Travail resté en plan';

/**
 * Décision pure (rejouable, testée) : faut-il un passage complet ?
 * @param {{maintenant: Date, force: string|null, dernier: {debut:string, conclusion:string, head_sha:string, resteAFaire?:boolean}|null,
 *          headMain: string, runs: {id:number, name:string, status:string, conclusion:string|null, created_at:string, updated_at:string, sansTravail?:boolean}[],
 *          runsComplets: boolean, telegram?: {enAttente:boolean, motif:string}}} o
 * @returns {{complet: boolean, motif: string}}
 */
export function decider({ maintenant, force = null, dernier, headMain, runs, runsComplets = true, telegram = { enAttente: false } }) {
  if (force) return { complet: true, motif: force };
  if (telegram.enAttente) return { complet: true, motif: telegram.motif };
  if (!dernier) return { complet: true, motif: 'aucun passage complet retrouvé' };
  if (dernier.conclusion !== 'success') return { complet: true, motif: `dernier passage complet en ${dernier.conclusion}` };
  if (dernier.resteAFaire) return { complet: true, motif: 'le dernier passage complet a laissé du travail en plan' };
  const depuis = new Date(dernier.debut);
  const heures = (maintenant - depuis) / 3.6e6;
  if (!(heures < PASSAGE_COMPLET_H)) return { complet: true, motif: `dernier passage complet il y a ${heures.toFixed(1)} h (≥ ${PASSAGE_COMPLET_H} h)` };
  if (headMain !== dernier.head_sha) return { complet: true, motif: `main a avancé (${String(dernier.head_sha).slice(0, 7)} → ${String(headMain).slice(0, 7)})` };
  const ecrivains = runs.filter((r) => !(SANS_EFFET.has(r.name) && (r.name !== 'sny-maj-fiches' || r.conclusion === 'success')) && r.status === 'completed' && r.conclusion !== 'skipped' && r.sansTravail !== true && new Date(r.updated_at) > depuis);
  if (ecrivains.length) return { complet: true, motif: `${ecrivains.length} workflow(s) terminé(s) depuis : ${[...new Set(ecrivains.map((r) => r.name))].join(', ')}` };
  if (!runsComplets) return { complet: true, motif: 'historique des workflows incomplet depuis le dernier passage complet' };
  return { complet: false, motif: `rien de nouveau depuis le passage complet du ${dernier.debut} (main ${String(headMain).slice(0, 7)})` };
}

/**
 * Décision pure du mode « quotidien » : sautée seulement quand le garde-fou quotidien (Neon) sauterait à coup sûr.
 * @param {{maintenant: Date, fenetre: {debut:number, fin:number}, passes: {id:number, etapes:{name:string, conclusion:string|null}[]}[]|null}} o
 *   passes : runs réussis du workflow créés aujourd'hui (UTC) depuis l'ouverture de la fenêtre ; null = historique illisible ou incomplet.
 * @returns {{complet: boolean, motif: string}}
 */
export function deciderQuotidien({ maintenant, fenetre, passes }) {
  const h = maintenant.getUTCHours();
  if (!(h >= fenetre.debut && h < fenetre.fin)) return { complet: false, motif: `hors fenêtre de travail (${fenetre.debut}h–${fenetre.fin}h UTC)` };
  if (!Array.isArray(passes)) return { complet: true, motif: 'historique du jour illisible ou incomplet — le garde-fou quotidien décide' };
  // « Z. consigner le passage du jour » réussi = clé Neon posée à la date du jour : le garde-fou quotidien dirait « déjà passé ».
  const fait = passes.find((p) => (p.etapes || []).some((s) => /^Z\. /.test(s.name) && s.conclusion === 'success'));
  if (fait) return { complet: false, motif: `passage du ${maintenant.toISOString().slice(0, 10)} déjà consigné (run ${fait.id})` };
  return { complet: true, motif: 'aucun passage consigné aujourd’hui — le garde-fou quotidien décide' };
}

/**
 * Décision pure du mode « appliquer » (sny-telegram, file native du 29/12/2026) : quand vient son tour dans le groupe, ce clic peut laisser
 * l'application à un clic PLUS RÉCENT dont l'enregistrement a réussi et qui n'a pas encore tourné — celui-ci appliquera toutes les décisions en base.
 * Regroupe une rafale (13 clics mesurés) en une application, comme le remplacement d'avant, sans annuler les autres workflows du groupe.
 * @param {{plusRecents: {id:number, status:string, enregistrer:string|null}[]|null}} o  null = historique illisible
 * @returns {{complet: boolean, motif: string}}
 */
export function deciderAppliquer({ plusRecents }) {
  if (!Array.isArray(plusRecents)) return { complet: true, motif: 'historique sny-telegram illisible — application par prudence' };
  const relais = plusRecents.find((r) => r.status !== 'completed' && r.enregistrer === 'success');
  if (relais) return { complet: false, motif: `le clic plus récent (run ${relais.id}) est enregistré et attend son tour : il appliquera toutes les décisions en base` };
  return { complet: true, motif: plusRecents.length ? 'clic(s) plus récent(s) pas encore enregistré(s) ou déjà terminé(s) — application' : 'aucun clic plus récent — application' };
}

/** Collecte (GitHub + getWebhookInfo) puis décision. Injectable pour les tests : argv, env, fetch, horloge. */
export async function principal(argv = process.argv.slice(2), env = process.env, fetch = globalThis.fetch, maintenant = new Date()) {
  const [mode, runId] = argv;
  const REPO = env.GITHUB_REPOSITORY, MOI = Number(env.GITHUB_RUN_ID || 0);
  const entetes = { Authorization: `Bearer ${env.GH_TOKEN || env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  const api = async (chemin) => {
    const r = await fetch(`https://api.github.com/repos/${REPO}/${chemin}`, { headers: entetes, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`GitHub ${r.status}`);
    return r.json();
  };
  const jobDe = async (id, nom) => (await api(`actions/runs/${id}/jobs?filter=latest`)).jobs.find((j) => j.name === nom) || null;

  let res;
  try {
    if (mode === 'suite') {
      if (!/^\d+$/.test(String(runId || ''))) res = { complet: true, motif: 'déclenchement direct (planifié ou manuel)' };
      else {
        // Sauté seulement si SA garde a réussi et a dit « sauté » : une garde en panne n'éteint jamais la suite.
        const jobs = (await api(`actions/runs/${runId}/jobs?filter=latest`)).jobs;
        const clics = jobs.find((j) => j.name === 'clics'), garde = jobs.find((j) => j.name === 'garde');
        res = clics?.conclusion === 'skipped' && garde?.conclusion === 'success' ? { complet: false, motif: `le passage sny-clics ${runId} a été sauté par sa garde : mémoire inchangée` } : { complet: true, motif: `passage sny-clics ${runId} complet (${clics?.conclusion ?? 'job introuvable'})` };
      }
    } else if (mode === 'clics') {
      const ev = env.GITHUB_EVENT_NAME, reprise = env.REPRISE || '0', demande = env.COMPLET === 'true';
      const force = ev === 'workflow_dispatch' && demande ? 'passage complet demandé' : reprise !== '0' ? `reprise automatique ${reprise}` : null;
      let dernier = null, telegram = { enAttente: false };
      if (!force) {
        // Clics que seul sny-clics lirait (webhook retiré : retour au polling getUpdates) ou pas encore livrés par Telegram : jamais sautés.
        const tg = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getWebhookInfo`, { signal: AbortSignal.timeout(15000) }).then((r) => r.json()).catch(() => null);
        if (!tg?.ok) telegram = { enAttente: true, motif: 'état du webhook Telegram illisible' };
        else if (!tg.result?.url) telegram = { enAttente: true, motif: 'webhook Telegram absent : les clics sont lus par ce passage' };
        else if ((tg.result.pending_update_count || 0) > 0) telegram = { enAttente: true, motif: `${tg.result.pending_update_count} clic(s) Telegram en attente de livraison` };
        for (const r of (await api('actions/workflows/sny-clics.yml/runs?per_page=30&status=completed')).workflow_runs) {
          if (r.id === MOI) continue;
          const j = await jobDe(r.id, 'clics');
          if (j && j.conclusion !== 'skipped') {
            const resteAFaire = (j.steps || []).some((s) => s.name.startsWith(MARQUEUR_RESTE) && s.conclusion === 'success');
            dernier = { debut: j.started_at, conclusion: j.conclusion, head_sha: r.head_sha, resteAFaire };
            break;
          }
        }
      }
      const headMain = force ? null : (await api('commits/main')).sha;
      const page = force || !dernier ? [] : (await api('actions/runs?per_page=100')).workflow_runs;
      const plusAncien = page.length ? page.reduce((m, r) => (r.created_at < m ? r.created_at : m), page[0].created_at) : null;
      const runsComplets = page.length < 100 || (dernier && plusAncien < dernier.debut);
      const runs = page.filter((r) => r.id !== MOI);
      for (const r of runs) {
        if (!A_ETAPE_DE_TRAVAIL.has(r.name) || r.status !== 'completed' || r.conclusion === 'skipped' || !dernier || new Date(r.updated_at) <= new Date(dernier.debut)) continue;
        const etapes = ((await api(`actions/runs/${r.id}/jobs?filter=latest`)).jobs || []).flatMap((j) => j.steps || []);
        const travail = etapes.filter((s) => /^A\. /.test(s.name));
        // Run réussi dont l'étape de travail n'a pas tourné : sautée par le garde-fou quotidien, OU job entier sauté par la garde « quotidien » (aucune étape A).
        r.sansTravail = r.conclusion === 'success' && travail.every((s) => s.conclusion === 'skipped');
      }
      res = decider({ maintenant, force, dernier, headMain, runs, runsComplets, telegram });
    } else if (mode === 'appliquer') {
      const moi = await api(`actions/runs/${MOI}`);
      const page = (await api('actions/workflows/sny-telegram.yml/runs?per_page=50')).workflow_runs || [];
      // Page pleine sans remonter jusqu'à ce run : on ne sait pas tout ⇒ application.
      const vus = page.some((r) => r.id === MOI);
      const recents = page.filter((r) => r.id !== MOI && r.created_at > moi.created_at);
      let plusRecents = vus ? [] : null;
      if (vus) for (const r of recents.sort((x, y) => y.created_at.localeCompare(x.created_at))) {
        const j = r.status === 'completed' ? null : await jobDe(r.id, 'enregistrer');
        plusRecents.push({ id: r.id, status: r.status, enregistrer: j?.conclusion ?? null });
        if (j?.conclusion === 'success') break;
      }
      res = deciderAppliquer({ plusRecents });
    } else if (mode === 'quotidien') {
      if (!/^sny-[a-z-]{2,30}\.yml$/.test(String(runId || ''))) throw new Error('workflow attendu (sny-….yml)');
      // Import local : la garde de sny-clics n'extrait que ce fichier (sparse-checkout).
      const { FENETRE_UTC: fenetre } = await import('./lib/reprise-bornee.mjs');
      const h = maintenant.getUTCHours();
      let passes = [];
      if (h >= fenetre.debut && h < fenetre.fin) {
        const ouverture = `${maintenant.toISOString().slice(0, 10)}T${String(fenetre.debut).padStart(2, '0')}:00:00Z`;
        const page = await api(`actions/workflows/${runId}/runs?per_page=100&created=${encodeURIComponent(`${ouverture}..${maintenant.toISOString().slice(0, 19)}Z`)}`);
        const liste = page.workflow_runs || [];
        if (liste.length >= 100 || (page.total_count ?? 0) > liste.length) passes = null;
        else {
          // Du plus ancien au plus récent : le passage productif est d'ordinaire l'un des premiers de la fenêtre ; arrêt au premier consigné.
          for (const r of liste.filter((x) => x.id !== MOI && x.status === 'completed' && x.conclusion === 'success').sort((x, y) => x.created_at.localeCompare(y.created_at))) {
            const etapes = ((await api(`actions/runs/${r.id}/jobs?filter=latest`)).jobs || []).flatMap((j) => j.steps || []);
            passes.push({ id: r.id, etapes });
            if (deciderQuotidien({ maintenant, fenetre, passes: [passes.at(-1)] }).complet === false) break;
          }
        }
      }
      res = deciderQuotidien({ maintenant, fenetre, passes });
    } else {
      res = { complet: true, motif: 'usage : garde-passage.mjs clics | suite <run_id> | appliquer | quotidien <workflow.yml> — passage complet par prudence' };
    }
  } catch (e) {
    res = { complet: true, motif: `garde indisponible (${e.message}) — passage complet par prudence` };
  }
  console.log(`${res.complet ? 'PASSAGE COMPLET' : 'PASSAGE SAUTÉ (Neon non sollicité)'} — ${res.motif}`);
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `complet=${res.complet}\n`);
  return res;
}

if (process.argv[1]?.endsWith('garde-passage.mjs')) await principal();
