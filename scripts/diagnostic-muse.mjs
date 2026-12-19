#!/usr/bin/env node
// =====================================================================
// scripts/diagnostic-muse.mjs — pourquoi Muse ne remonte-t-il rien ? (NO GO du 19/12/2026)
//
//   node scripts/diagnostic-muse.mjs            # workflows + registre + présence du jeton ; lit les 2 derniers jours SI le jeton est présent
//   node scripts/diagnostic-muse.mjs --json
//
// Le jeton n'est JAMAIS affiché : seule sa présence (oui/non) est rapportée. Lecture seule (GET du dépôt privé Muse, via lireDepotMuse).
// Ne raccorde rien : brancher le jeton dans un workflow reste un GO humain.
// =====================================================================
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chargerRegistre } from './lib/sources-suivies.mjs';
import * as M from './lib/muse-inbox.mjs';
import { diagnostiquerMuse, rapportMuseDiagnostic, NOM_SECRET } from './lib/diagnostic-muse.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const dossierWf = resolve(ROOT, '.github/workflows');
const workflows = readdirSync(dossierWf).filter((f) => /\.ya?ml$/.test(f)).map((f) => ({ nom: f, texte: readFileSync(resolve(dossierWf, f), 'utf8') }));
const registre = chargerRegistre(resolve(ROOT, 'data/associations-watchlist.json'));
const jetonPresent = Boolean(process.env[NOM_SECRET]);
const lectures = jetonPresent
  ? await M.lireFichiersMuse({ jours: M.joursALire(), lire: (j) => M.lireDepotMuse({ jour: j, jeton: process.env[NOM_SECRET] }) })
  : null;
const d = diagnostiquerMuse({ jetonPresent, workflows, registre, lectures });
console.log(process.argv.includes('--json') ? JSON.stringify(d, null, 1) : rapportMuseDiagnostic(d));
