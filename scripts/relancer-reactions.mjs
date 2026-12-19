#!/usr/bin/env node
// =====================================================================
// scripts/relancer-reactions.mjs — nouvelle recherche des RÉACTIONS d'un sujet éditorial après GO rédaction (NO GO du 19/12/2026).
//
//   node scripts/relancer-reactions.mjs --sujet lois-protection-enfants-2026            # rapport texte, n'écrit rien
//   node scripts/relancer-reactions.mjs --sujet <id> --json                              # rapport JSON sur la sortie standard
//   node scripts/relancer-reactions.mjs --sujet <id> --sans-recherche                    # flux des organismes seulement (pas de Bing)
//
// Lit : data/sujets-suivis.json, data/associations-watchlist.json, le brouillon courant du sujet (pour exclure les URL déjà citées).
// Réseau : flux RSS publics des organismes + Bing Actualités RSS. Aucune base, aucun jeton, aucune écriture, aucune publication.
// À lancer après chaque GO rédaction ET juste avant la relecture finale.
// =====================================================================
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { chargerSujets, relancerSujet, rapportRelance } from './lib/veille-sujets.mjs';
import { chargerRegistre, lireFlux } from './lib/sources-suivies.mjs';
import { rechercherBing } from './lib/preuve-claim.mjs';

const A = process.argv.slice(2);
const val = (k) => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; };
const ROOT = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

const sujets = chargerSujets(readFileSync(resolve(ROOT, 'data/sujets-suivis.json'), 'utf8'));
const id = val('--sujet');
const sujet = sujets.find((s) => s.id === id);
if (!sujet) {
  console.error(`Sujet inconnu. Sujets suivis : ${sujets.map((s) => s.id).join(', ')}`);
  process.exit(2);
}

// Brouillon courant : le fichier du préfixe, s'il existe (le préfixe est validé : pas de traversée de chemin).
const dossier = resolve(ROOT, dirname(sujet.brouillon_prefixe));
const prefixe = basename(sujet.brouillon_prefixe);
const fichiers = readdirSync(dossier).filter((f) => f.startsWith(prefixe) && f.endsWith('.md'));
if (fichiers.length > 1) console.error(`⚠️ ${fichiers.length} brouillons pour ce sujet : URL citées réunies.`);
const brouillonTexte = fichiers.map((f) => readFileSync(resolve(dossier, f), 'utf8')).join('\n');
if (!fichiers.length) console.error('⚠️ Aucun brouillon trouvé : aucune URL exclue.');

const registre = chargerRegistre(resolve(ROOT, 'data/associations-watchlist.json'));
const rechercher = A.includes('--sans-recherche') ? async () => [] : (q) => rechercherBing(q);
const res = await relancerSujet({ sujet, brouillonTexte, registre, rechercher, lireRss: (u) => lireFlux(u) });
console.log(A.includes('--json') ? JSON.stringify(res, null, 1) : rapportRelance(res));
