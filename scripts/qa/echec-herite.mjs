#!/usr/bin/env node
// =====================================================================
// scripts/qa/echec-herite.mjs — check de PR (sny-qa-pr), SEULEMENT quand une étape a échoué : la même QA est rejouée sur la base de la PR
// (HEAD^1 de la ref de fusion = main, disponible grâce à fetch-depth: 2) pour dire si chaque échec est HÉRITÉ de main ou INTRODUIT par la PR.
// RM-20261218-01 (18/12/2026) : la CI de la PR 218 était rouge sur un échec venu de main, découvert à la main.
//
//   node scripts/qa/echec-herite.mjs <journal QA web de la PR> <journal QA sociale de la PR>
//
// Informatif : écrit au résumé du check (GITHUB_STEP_SUMMARY) et sort TOUJOURS 0 — le check reste rouge par ses propres étapes ; rien n'est
// désactivé, aucune porte n'est assouplie. Aucun secret, aucune base, aucune écriture hors du dossier temporaire .qa-base (jamais commité).
// =====================================================================
import { appendFileSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { lireRecap, comparerEchecs, resumerComparaison } from '../lib/regressions-qa.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
// Sous la racine (et non dans un dossier temporaire extérieur) : les scripts de la base résolvent ainsi node_modules de la racine.
const BASE = join(ROOT, '.qa-base');
const lire = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
const fusion = (...rs) => ({ lisible: rs.some((r) => r.lisible), echecs: [...new Set(rs.flatMap((r) => r.echecs))], constats: [...new Set(rs.flatMap((r) => r.constats))] });

const [journalWeb = '', journalSocial = ''] = process.argv.slice(2);
const pr = fusion(lireRecap(lire(journalWeb)), lireRecap(lire(journalSocial)));

let resume;
const git = (args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
rmSync(BASE, { recursive: true, force: true });
if (git(['worktree', 'add', '--detach', BASE, 'HEAD^1']).status !== 0) {
  resume = resumerComparaison(null, { baseLisible: false });
} else {
  const rejouer = (args) => { const r = spawnSync(process.execPath, [join(BASE, 'scripts/qa/run-all.mjs'), ...args], { cwd: BASE, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, GITHUB_OUTPUT: '' } }); return lireRecap(`${r.stdout ?? ''}\n${r.stderr ?? ''}`); };
  // Sans --composant, run-all exécute TOUTES les étapes (web, social, commun) : un seul rejeu couvre les deux journaux de la PR.
  const base = fusion(rejouer([]));
  resume = base.lisible ? resumerComparaison(comparerEchecs(pr, base)) : resumerComparaison(null, { baseLisible: false });
  git(['worktree', 'remove', '--force', BASE]);
}

console.log(resume);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n${resume}\n`);
process.exit(0);
