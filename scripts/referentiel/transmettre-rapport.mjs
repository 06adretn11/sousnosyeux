#!/usr/bin/env node
// =====================================================================
// scripts/referentiel/transmettre-rapport.mjs — TRANSMISSION du rapport du lundi à Adrien, ou ALERTE de son échec (chantier C, 15/12/2026).
//
// Incident du 14/12 (docs/referentiel/INCIDENT_RAPPORT_14_12.md) : le rapport était produit dans le résumé du job GitHub et n'était transmis nulle part ;
// son absence ne pouvait donc alerter personne. Ce script n'écrit PAS un second rapport : il extrait du rapport DÉJÀ produit par le même passage
// (rapport-hebdo.mjs > rapport-hebdo.md) les lignes à lire en priorité, et les envoie en UN message Telegram (canal habituel de l'éditeur).
//
//   Rapport produit          → 1 message « 📋 Rapport du lundi » (G : HOLD et décisions · D · E · F · I), lien vers le rapport complet ;
//   Rapport non produit      → 1 message « ⚠️ Rapport du lundi NON produit », et le job échoue ;
//   Message non transmis     → le job échoue (GitHub prévient alors par courriel le propriétaire du workflow planifié) ;
//   Déjà transmis depuis le lundi de la semaine par un autre passage (cron GitHub + cœur de rythme du Worker, run rejoué) → rien n'est renvoyé.
//
// Aucune autre notification. Aucun secret affiché ; le message ne contient que des identifiants, comptes et codes (mêmes règles que le rapport).
//
//   node scripts/referentiel/transmettre-rapport.mjs --rapport rapport-hebdo.md [--etape-rapport success|failure|...] [--essai]
//   --essai : affiche le message sans rien envoyer ni interroger GitHub.
// =====================================================================
import { readFileSync, existsSync } from 'node:fs';
import { esc, prevenir } from '../lib/prevenir.mjs';

const ETAPE_TRANSMISSION = 'Transmettre le rapport à Adrien (ou alerter de son échec)';
const LIMITE = 3800; // l'API Telegram refuse au-delà de 4096 caractères
const MS_H = 36e5;

/** Lignes d'une section « ### X. » du rapport Markdown (sans le titre). */
export function section(md, lettre) {
  const l = md.split('\n'); const i = l.findIndex((x) => x.startsWith(`### ${lettre}.`));
  if (i < 0) return null;
  const j = l.findIndex((x, k) => k > i && x.startsWith('### '));
  return l.slice(i + 1, j < 0 ? undefined : j).filter((x) => x.trim());
}
const nu = (s) => String(s).replace(/\*\*|`|\*/g, '').replace(/^\s*[-\d]+\.?\s*/, '').trim();
const court = (s, n = 230) => { const t = nu(s); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

/** Retard d'un passage sur le créneau prévu (lundi 06:17 UTC de la même semaine), en heures entières. */
export function retardHeures(maintenant = new Date()) {
  const lundi = new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate() - ((maintenant.getUTCDay() + 6) % 7), 6, 17));
  return Math.floor((maintenant - lundi) / MS_H);
}

/** Message de transmission (HTML Telegram). Rapport absent ou illisible → null. */
/** Heure de Paris lisible (« lundi 21/12 à 07:19 »), changement d'heure compris. */
export const heureParis = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(d).replace(/(\d{2}\/\d{2}) (\d{2}:\d{2})$/, '$1 à $2');

export function messageRapport(md, { url = null, maintenant = new Date(), planifie = true } = {}) {
  if (!md || !/^## Rapport éditorial — semaine du (\d{4}-\d{2}-\d{2})/m.test(md)) return null;
  const semaine = md.match(/^## Rapport éditorial — semaine du (\d{4}-\d{2}-\d{2})/m)[1];
  const tete = md.split('\n').find((x) => x.startsWith('Doctrine ')) ?? '';
  const G = section(md, 'G') || [], D = section(md, 'D') || [], E = section(md, 'E') || [], F = section(md, 'F') || [], I = section(md, 'I') || [];
  const r = retardHeures(maintenant);
  const L = [`📋 <b>Rapport SNY du lundi — semaine du ${esc(semaine)}</b>`,
    `Produit le ${esc(heureParis(maintenant))} (heure de Paris)${planifie ? (r >= 3 ? ` — ⚠️ <b>${r} h de retard</b> sur le créneau du lundi 07:17 (06:17 UTC)` : '') : ' — passage déclenché à la demande'}. ${esc(court(tete, 160))}`, ''];
  const holds = G.filter((x) => /^- \*\*(FR|POC|PARIS)-/.test(x));
  const ecarts = G.filter((x) => /Écart\*\* :/.test(x));
  const trous = G.filter((x) => /TROU DE GOUVERNANCE/.test(x));
  L.push(`<b>HOLD actifs (${holds.length})</b> — aucune levée automatique`);
  holds.forEach((h, k) => L.push(`• ${esc(court(h, 150))}${ecarts[k] ? `\n  ${esc(court(ecarts[k].replace(/^.*\*\*Écart\*\* :/, 'écart :'), 150))}` : ''}`));
  if (trous.length) L.push(`⚠️ ${trous.length} HOLD sans décision inscrite (trou de gouvernance)`);
  const decisions = G.filter((x) => /^(\d+)\. \*\*/.test(x) || /^\s+- Décision attendue/.test(x));
  L.push('', `<b>Décisions attendues (${decisions.length})</b>`);
  for (const d of decisions) L.push(`• ${esc(court(d.replace(/ — \*Recommandation\*.*$/, '').replace(/^\s+- Décision attendue \([^)]*\) : /, 'HOLD — '), 200))}`);
  const go = D.find((x) => /NON appliquées/.test(x)); const ctl = E.find((x) => /Contrôle du jour/.test(x)); const rm = F[0];
  L.push('', `<b>GO (D)</b> : ${esc(court(go ?? 'n/m', 200))}`, `<b>Contrôle (E)</b> : ${esc(court((ctl ?? 'n/m').replace(/^.*?\) :/, ''), 160))}`, `<b>Remontées (F)</b> : ${esc(court(rm ?? 'n/m', 160))}`);
  const cov = I.filter((x) => /^\d\. \*\*/.test(x));
  if (cov.length) { L.push('', '<b>Couverture (I)</b>'); for (const c of cov) L.push(`• ${esc(court(c, 170))}`); }
  if (url) L.push('', `Rapport complet (A–I) : ${esc(url)}`);
  let t = L.join('\n');
  if (t.length > LIMITE) t = `${t.slice(0, LIMITE - (url ? url.length + 40 : 20))}…${url ? `\nRapport complet : ${esc(url)}` : ''}`;
  return t;
}

export function messageEchec({ url = null, etape = null, maintenant = new Date() } = {}) {
  return `⚠️ <b>Rapport SNY du lundi NON produit</b> (${esc(heureParis(maintenant))}, heure de Paris)\nÉtape du rapport : ${esc(etape ?? 'inconnue')}. Aucun rapport n’est disponible cette semaine tant que le passage n’a pas été relancé (Actions → sny-controle → Run workflow, transmettre coché).${url ? `\nPassage : ${esc(url)}` : ''}`;
}

/** Lundi 00:00 UTC de la semaine de `maintenant` (AAAA-MM-JJ). */
export const lundiDe = (maintenant = new Date()) => new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate() - ((maintenant.getUTCDay() + 6) % 7))).toISOString().slice(0, 10);

/** Un autre passage de sny-controle a-t-il déjà transmis le rapport depuis le lundi de cette semaine ? (GitHub API, jeton du job, lecture seule).
 *  Fenêtre = semaine civile (pas « 5 jours glissants ») : un essai fait en semaine ne supprime jamais le rapport du lundi suivant. Erreur → false : mieux vaut un doublon qu'un silence. */
export async function dejaTransmis({ repo, runId, token, fetchImpl = fetch, maintenant = new Date() }) {
  if (!repo || !token) return false;
  const h = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  try {
    const depuis = lundiDe(maintenant);
    const runs = (await (await fetchImpl(`https://api.github.com/repos/${repo}/actions/workflows/sny-controle.yml/runs?created=%3E%3D${depuis}&per_page=30`, { headers: h })).json()).workflow_runs || [];
    for (const r of runs.filter((x) => String(x.id) !== String(runId) && x.status === 'completed')) {
      const jobs = (await (await fetchImpl(`https://api.github.com/repos/${repo}/actions/runs/${r.id}/jobs`, { headers: h })).json()).jobs || [];
      if (jobs.some((j) => (j.steps || []).some((s) => s.name === ETAPE_TRANSMISSION && s.conclusion === 'success'))) return r.id;
    }
  } catch { return false; }
  return false;
}

const direct = /transmettre-rapport\.mjs$/.test(String(process.argv[1] || '').replace(/\\/g, '/'));
if (direct) {
  const arg = (f) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : null);
  const essai = process.argv.includes('--essai');
  const fichier = arg('--rapport') || 'rapport-hebdo.md';
  const etape = arg('--etape-rapport');
  const { GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: runId, GITHUB_SERVER_URL: srv = 'https://github.com', GITHUB_TOKEN: token } = process.env;
  const url = repo && runId ? `${srv}/${repo}/actions/runs/${runId}` : null;
  const md = existsSync(fichier) ? readFileSync(fichier, 'utf8') : '';
  // Retard mesuré seulement pour le cron GitHub (un passage à la demande — Worker ou essai — n'est pas « en retard »).
  const msg = etape && etape !== 'success' ? null : messageRapport(md, { url, planifie: process.env.GITHUB_EVENT_NAME === 'schedule' });
  const texte = msg ?? messageEchec({ url, etape: etape ?? (md ? 'rapport illisible' : 'rapport absent') });
  if (essai) { console.log(texte); process.exit(msg ? 0 : 1); }
  if (msg) {
    const avant = await dejaTransmis({ repo, runId, token });
    if (avant) { console.log(`rapport déjà transmis cette semaine par le passage ${avant} : aucun renvoi`); process.exit(0); }
  }
  const ok = await prevenir(texte);
  if (!ok) { console.error('TRANSMISSION_ECHOUEE : le message Telegram n’est pas parti (secrets absents ou API refusée) — le job échoue pour que GitHub alerte.'); process.exit(1); }
  console.log(msg ? 'rapport transmis à Adrien (1 message Telegram)' : 'alerte « rapport non produit » transmise à Adrien');
  process.exit(msg ? 0 : 1);
}
