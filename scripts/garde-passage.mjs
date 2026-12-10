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
        r.sansTravail = r.conclusion === 'success' && travail.length > 0 && travail.every((s) => s.conclusion === 'skipped');
      }
      res = decider({ maintenant, force, dernier, headMain, runs, runsComplets, telegram });
    } else {
      res = { complet: true, motif: 'usage : garde-passage.mjs clics | suite <run_id> — passage complet par prudence' };
    }
  } catch (e) {
    res = { complet: true, motif: `garde indisponible (${e.message}) — passage complet par prudence` };
  }
  console.log(`${res.complet ? 'PASSAGE COMPLET' : 'PASSAGE SAUTÉ (Neon non sollicité)'} — ${res.motif}`);
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `complet=${res.complet}\n`);
  return res;
}

if (process.argv[1]?.endsWith('garde-passage.mjs')) await principal();
