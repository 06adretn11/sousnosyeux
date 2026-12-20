#!/usr/bin/env node
// =====================================================================
// scripts/sceller-brouillon.mjs — après rédaction humaine d'un brouillon d'article : contrôle, puis inscription de l'empreinte calculée sur TOUT le texte.
//
//   node scripts/sceller-brouillon.mjs docs/editorial/brouillons/<fichier>.md            # contrôle seulement, n'écrit rien
//   node scripts/sceller-brouillon.mjs docs/editorial/brouillons/<fichier>.md --ecrire   # inscrit l'empreinte si (et seulement si) aucune autre anomalie
//
// Rien n'est publié. L'empreinte inscrite est celle que le GO humain devra citer (lib/brouillon-article.mjs#autoriserPublication).
// =====================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { sceller, controlerBrouillon } from './lib/brouillon-article.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const cible = process.argv[2];
if (!cible) { console.error('usage : node scripts/sceller-brouillon.mjs <brouillon.md> [--ecrire]'); process.exit(2); }
const chemin = resolve(ROOT, cible);
if (relative(resolve(ROOT, 'docs/editorial/brouillons'), chemin).startsWith('..')) { console.error('refus : seuls les fichiers de docs/editorial/brouillons/ sont scellés'); process.exit(2); }
const lireFichier = (p) => { const f = resolve(ROOT, p); if (relative(ROOT, f).startsWith('..')) return null; try { return readFileSync(f, 'utf8'); } catch { return null; } };

const s = sceller(readFileSync(chemin, 'utf8'));
const anomalies = controlerBrouillon(s.texte, { lireFichier });
for (const a of anomalies) console.log(`  ✗ ${a.code} — ${a.detail}`);
if (anomalies.length) { console.log(`NON SCELLÉ : ${anomalies.length} anomalie(s).`); process.exit(1); }
if (process.argv.includes('--ecrire')) writeFileSync(chemin, s.texte, 'utf8');
console.log(`${process.argv.includes('--ecrire') ? 'Scellé' : 'Scellable (à blanc)'} — empreinte ${s.empreinte}`);
