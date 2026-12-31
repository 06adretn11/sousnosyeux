#!/usr/bin/env node
// =====================================================================
// scripts/muse-rejeu.mjs — REJEU À BLANC de la lecture de l'archive Muse, de bout en bout, sans Neon, sans réseau, sans Telegram.
//
//   node scripts/muse-rejeu.mjs --fichier <AAAA-MM-JJ.md> [--commit <sha40>] [--cas-test <json>] [--originaux <json>]
//                               [--memoire <json>] [--sortie <json>] [--maintenant <ISO>] [--rejouer] [--avant-apres]
//
//   --fichier     fichier Markdown v1 local (copie d'instagram/AAAA-MM-JJ.md du dépôt privé sny-muse-inbox ; ne jamais le committer ici)
//   --cas-test    { fiche, sources, dossier, registre } : affaire et registre SYNTHÉTIQUES (sinon : fiches publiées de data/cases.json + registre réel)
//   --originaux   { permalien → post } : originaux lus (sinon aucun : « original inaccessible » — aucun appel Instagram n'est jamais fait ici)
//   --memoire     mémoire documentaire isolée (fichier) : un rejeu avec elle reconnaît les permalinks déjà traités
//   --rejouer     second passage dans le MÊME processus, mémoire vide, mêmes propositions : prouve qu'une perte de mémoire ne crée pas de doublon
//   --avant-apres rendu de la fiche avant la proposition, message Telegram, rendu après un GO SIMULÉ (aucune décision réelle)
//   --sortie      rapport JSON complet (peut contenir des permalinks et motifs ; jamais le texte du résumé de Muse)
//
// Les journaux de ce script restent LOCAUX (rejeu) ; la sortie console d'un fichier réel n'imprime ni résumé ni légende.
// =====================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from './lib/muse-inbox.mjs';
import { chargerRegistre, memoireFichier } from './lib/sources-suivies.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const A = process.argv.slice(2);
const val = (f) => (A.includes(f) ? A[A.indexOf(f) + 1] : null);
const lireJson = (p) => JSON.parse(readFileSync(resolve(p), 'utf8'));
const sansHtml = (s) => String(s).replace(/<\/?b>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

const chemin = val('--fichier');
if (!chemin) { console.error('usage : node scripts/muse-rejeu.mjs --fichier <AAAA-MM-JJ.md> [options]'); process.exit(2); }
const jour = /(\d{4}-\d{2}-\d{2})\.md$/.exec(chemin)?.[1];
if (!jour) { console.error('nom de fichier attendu : AAAA-MM-JJ.md'); process.exit(2); }
const maintenant = val('--maintenant') || `${jour}T23:00:00Z`;

// --- affaires, sources, dossiers, registre -----------------------------
let fiches, sources = {}, dossiers = {}, registre;
if (val('--cas-test')) {
  const c = lireJson(val('--cas-test'));
  fiches = [c.fiche]; sources = { [c.fiche.case_id]: c.fiche.sources || [] }; dossiers = { [c.fiche.case_id]: c.dossier || null }; registre = c.registre;
} else {
  fiches = lireJson(resolve(ROOT, 'data/cases.json')).cases;
  registre = chargerRegistre(resolve(ROOT, 'data/associations-watchlist.json'));
  sources = Object.fromEntries(fiches.map((f) => [f.case_id, (f.sources || []).map((s) => ({ media: s.media, publication_date: s.publication_date ?? s.date, url: s.url }))]));
}
const publiques = new Set(fiches.map((f) => f.case_id));
const originaux = val('--originaux') ? lireJson(val('--originaux')) : {};

// --- lecture ----------------------------------------------------------
const brut = readFileSync(resolve(chemin), 'utf8');
const lecture = async () => M.lireFichiersMuse({ jours: [jour], maintenant, lire: async (j) => M.lireFichierLocal(brut, `instagram/${j}.md`, val('--commit')) });
const memoireChemin = val('--memoire') ? resolve(val('--memoire')) : null;

async function passage(titre, { memoire, proposals }) {
  const enregs = await lecture();
  // `magasin` : propositions PARTAGÉES entre passages (simule la base : même clé d'idempotence qu'en production).
  const portsAvecMagasin = M.portsMemoire({ publiques, holds: new Set(), sources, dossiers, originaux, memoire, maintenant, magasin: proposals });
  const ctx = { fiches, parId: new Map(fiches.map((f) => [f.case_id, f])), comptes: M.indexComptes(registre, val('--registre') ? null : (await import('./lib/contributions-disque.mjs')).chargerIdentites()), dry: false, vusCycle: new Map(), maintenant };
  const signaux = await M.traiterFichiers({ enregs, ctx, ports: portsAvecMagasin });
  const R = M.rapportMuse({ enregs, signaux, dry: false });
  console.log(`\n=== ${titre} ===`);
  for (const f of R.fichiers) console.log(`fichier ${f.chemin} · commit ${f.commit} · blob ${String(f.blob).slice(0, 12)} · sha256 ${String(f.sha256).slice(0, 12)} · ${f.resultat}${f.motif ? ` (${f.motif})` : ''} · ${f.publications} publication(s), ${f.rejetees.length} rejetée(s)${f.rejetees.map((r) => ` [#${r.rang} ${r.motif}]`).join('')}`);
  for (const s of R.signaux) console.log(`  · ${s.permalien.replace('https://www.instagram.com/', '')} @${s.compte} [${s.identite_compte}] → ${s.destination} — ${s.motif}${s.proposition?.issue ? ` · proposition ${s.proposition.issue}` : ''}`);
  console.log(`  bilan : ${JSON.stringify(R.par_destination)} · propositions nouvelles ${R.propositions_nouvelles}, déjà présentes ${R.propositions_deja_presentes}`);
  return { R, signaux, enregs, ports: portsAvecMagasin, memoire };
}

const magasin = new Map();
// Mémoire documentaire : fichier isolé si --memoire (conservé d'un rejeu à l'autre), sinon mémoire du processus seulement (rien n'est écrit).
const memoire1 = memoireFichier(memoireChemin ?? 'sans-memoire.json', { lectureSeule: !memoireChemin });
const r1 = await passage('PASSAGE 1', { memoire: memoire1, proposals: magasin });

let r2 = null;
if (A.includes('--rejouer')) {
  // Rejeu A : MÊME mémoire → tout est reconnu par permalien, aucune relecture de l'original.
  const rA = await passage('REJEU A — même mémoire documentaire', { memoire: memoire1, proposals: magasin });
  // Rejeu B : mémoire PERDUE, magasin de propositions conservé → l'idempotence de la proposition empêche le doublon.
  const vide = memoireFichier('sans-memoire.json', { lectureSeule: true });
  r2 = await passage('REJEU B — mémoire perdue, propositions conservées', { memoire: vide, proposals: magasin });
  const memeContenu = r1.R.fichiers.every((f, i) => f.sha256 === rA.R.fichiers[i].sha256 && f.blob === rA.R.fichiers[i].blob && f.commit === rA.R.fichiers[i].commit);
  console.log(`\nREJEU : même contenu relu (commit, blob, sha256) : ${memeContenu ? 'OUI' : 'NON'} · propositions en magasin : ${magasin.size} · créées au rejeu A : ${rA.R.propositions_nouvelles} · au rejeu B : ${r2.R.propositions_nouvelles}`);
}

if (memoireChemin) await memoire1.ecrire();

if (A.includes('--avant-apres')) {
  for (const s of r1.signaux.filter((x) => x.destination === 'PROPOSITION_ENRICHISSEMENT')) {
    const fiche = fiches.find((f) => f.case_id === s.rattachement.case_id);
    const ctxDest = { publiques: new Set([fiche.case_id]), holds: new Set(), approuvees: new Set([fiche.case_id]), cases: new Map([[fiche.case_id, { commune: fiche.commune, departement: fiche.departement, etablissement: fiche.etablissement }]]), hubs: {}, dossiers: {} };
    console.log(`\n--- AVANT — fiche ${fiche.case_id}, « Paroles et réactions » ---`);
    console.log((await M.projeter({ fiche, valides: [], ctxDest }).then(M.rendreParoles)).join('\n'));
    console.log('\n--- MESSAGE DE DÉCISION (Telegram, tel qu\'envoyé) ---');
    console.log(sansHtml(M.messageDecision({ signal: s, fiche, ctxDest })));
    console.log(`\n--- APRÈS un GO SIMULÉ (ACCEPT) — statut judiciaire inchangé : ${fiche.statut_judiciaire} ---`);
    console.log((await M.projeter({ fiche, valides: [{ fait: s.proposition_objet.facts[0], article: s.article }], ctxDest }).then(M.rendreParoles)).join('\n'));
  }
}

if (val('--sortie')) {
  const R = (r) => r?.R;
  writeFileSync(resolve(val('--sortie')), JSON.stringify({ genere_le: new Date().toISOString(), passage_1: R(r1), rejeu: r2 ? R(r2) : null }, null, 1));
  console.log(`\nrapport écrit : ${val('--sortie')}`);
}
