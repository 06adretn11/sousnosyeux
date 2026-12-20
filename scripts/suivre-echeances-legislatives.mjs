#!/usr/bin/env node
// =====================================================================
// scripts/suivre-echeances-legislatives.mjs — état des échéances législatives et brouillons à revoir (NO GO du 19/12/2026).
//
//   node scripts/suivre-echeances-legislatives.mjs                 # au jour courant (heure de Paris)
//   node scripts/suivre-echeances-legislatives.mjs --le 2027-01-25 # simulation à une date
//   node scripts/suivre-echeances-legislatives.mjs --json
//
// Lecture seule : data/echeances-legislatives.json, data/sujets-suivis.json, docs/editorial/brouillons/, et — pour les articles
// PUBLICS — data/articles-publies.json + la version servie docs/editorial/publies/<slug>/<empreinte_go>.md. Un signal par échéance,
// avec ses origines (brouillon, public). Aucun réseau, aucune écriture.
// Code de sortie 0 toujours : c'est un rapport, pas un garde-fou de CI.
// =====================================================================
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { chargerEcheances, suivre, rapportEcheances, textesSuivis } from './lib/echeances-legislatives.mjs';
import { chargerSujets } from './lib/veille-sujets.mjs';

const A = process.argv.slice(2);
const val = (k) => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; };
const ROOT = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const aujourdhui = val('--le') || new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());

const echeances = chargerEcheances(readFileSync(resolve(ROOT, 'data/echeances-legislatives.json'), 'utf8'));
const sujets = chargerSujets(readFileSync(resolve(ROOT, 'data/sujets-suivis.json'), 'utf8'));
const brouillons = new Map();
for (const s of sujets) {
  const dossier = resolve(ROOT, dirname(s.brouillon_prefixe));
  const fichiers = readdirSync(dossier).filter((f) => f.startsWith(basename(s.brouillon_prefixe)) && f.endsWith('.md'));
  brouillons.set(s.id, fichiers.map((f) => ({ ref: `${dirname(s.brouillon_prefixe)}/${f}`, texte: readFileSync(resolve(dossier, f), 'utf8') })));
}
// Articles publics : version servie (copie figée docs/editorial/publies/<slug>/<empreinte_go>.md) — mêmes échéances, signal dédoublonné.
const fichierRegistre = resolve(ROOT, 'data/articles-publies.json');
const registre = existsSync(fichierRegistre) ? JSON.parse(readFileSync(fichierRegistre, 'utf8')) : [];
const lirePublie = (slug, empreinte) => {
  if (!/^[a-z0-9][a-z0-9-]{2,99}$/.test(String(slug)) || !/^[0-9a-f]{16}$/.test(String(empreinte))) return undefined;
  const f = resolve(ROOT, 'docs/editorial/publies', slug, `${empreinte}.md`);
  return existsSync(f) ? readFileSync(f, 'utf8') : undefined;
};
const etat = suivre(echeances, aujourdhui, textesSuivis(sujets, { brouillons, registre, lirePublie }));
console.log(A.includes('--json') ? JSON.stringify(etat, null, 1) : rapportEcheances(etat));
