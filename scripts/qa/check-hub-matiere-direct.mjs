#!/usr/bin/env node
// =====================================================================
// scripts/qa/check-hub-matiere-direct.mjs — §3 quater (GO d'Adrien du 07/12) : contrôle BLOQUANT en PR (sny-qa-pr).
//
// Une modification du dossier d'une fiche APPROUVÉE faite hors du circuit (fiches-generees → APPROUVER → promouvoir-fiche) retire la fiche
// publique : la projection échoue fermé et ne le dit que dans son journal. Ce contrôle le dit AVANT la fusion.
//   · compare chaque dossier de data/hub-matiere/*.json entre la base de la PR (défaut HEAD^1 : premier parent du commit de fusion de la PR)
//     et la tête ; seules comptent les affaires de evenements.json.fiches_approuvees (fiches servies) ;
//   · un dossier approuvé modifié ou retiré par la PR = ÉCHEC explicite, qui cite la fiche et le circuit à utiliser.
//   · SEULE exception (GO d'Adrien du 01/01/2027) : le RETRAIT du dossier d'un doublon consolidé. Il faut, dans la même PR, que l'affaire quitte
//     data/cases.json ET reçoive un alias (data/redirections-affaires.json) vers une affaire publique avant comme après. Une modification reste refusée.
// Les promotions légitimes (promouvoir-fiche) sont écrites par la CI directement sur main : elles ne passent pas par une PR.
//   node scripts/qa/check-hub-matiere-direct.mjs [--base <ref>]      ·      SNY_QA_HUB_MATIERE_BASE=<ref>
// =====================================================================
import { execFileSync } from 'node:child_process';
import { hashDossier } from '../lib/fiche-page.mjs';

const RE_REF = /^[A-Za-z0-9_./^~-]{1,100}$/;

/** Dossiers { id → empreinte } de toutes les matières de Hub d'un arbre ; null si la référence est illisible. */
function dossiersA(ref) {
  const git = (args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  let fichiers;
  try { fichiers = git(['ls-tree', '--name-only', `${ref}:data/hub-matiere/`]).split(/\r?\n/).filter((f) => f.endsWith('.json')); } catch { return null; }
  const out = {};
  for (const f of fichiers) {
    const m = JSON.parse(git(['show', `${ref}:data/hub-matiere/${f}`]));
    for (const [id, d] of Object.entries(m.dossiers ?? {})) out[id] = { hash: hashDossier(d), fichier: f };
  }
  return out;
}

/** Affaires publiques et alias d'un arbre, pour reconnaître un doublon consolidé. Une lecture impossible lève : le contrôle échoue, il n'autorise rien. */
function publicA(ref) {
  const lire = (p) => JSON.parse(execFileSync('git', ['show', `${ref}:${p}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
  return { cases: lire('data/cases.json').cases.map((c) => c.case_id), redirections: lire('data/redirections-affaires.json').redirections ?? {} };
}

/** Fonction pure : affaire conservée si `id` est un doublon consolidé PAR cette PR ; null sinon (testée). */
export function consolideVers(id, avant, apres) {
  if (!avant || !apres) return null;
  const cle = id.toLowerCase();
  if (!avant.cases.includes(id) || apres.cases.includes(id)) return null;                              // doit quitter la carte dans cette PR
  if (Object.hasOwn(avant.redirections, cle) || !Object.hasOwn(apres.redirections, cle)) return null;  // alias ajouté dans cette PR
  const garde = String(apres.redirections[cle]).toUpperCase();
  return avant.cases.includes(garde) && apres.cases.includes(garde) ? garde : null;                    // conservée publique avant ET après
}

/** Fonction pure : écarts sur les fiches approuvées entre deux états (testée). */
export function ecarts({ avant, apres, approuvees, publicAvant = null, publicApres = null }) {
  const out = [];
  for (const id of Object.keys(approuvees ?? {}).sort()) {
    const a = avant[id]; const b = apres[id];
    if (!a) continue;                                           // dossier absent à la base : rien de public à protéger ici
    if (!b) { if (!consolideVers(id, publicAvant, publicApres)) out.push({ id, nature: 'retiré', fichier: a.fichier }); }
    else if (a.hash !== b.hash) out.push({ id, nature: 'modifié', fichier: b.fichier });
  }
  return out;
}

// Exécuté seulement en PR (sny-qa-pr), jamais dans run-all : sur main, HEAD^1 précède les promotions légitimes de la CI.
if (String(process.argv[1] ?? '').endsWith('check-hub-matiere-direct.mjs')) {
  const i = process.argv.indexOf('--base');
  const base = (i >= 0 ? process.argv[i + 1] : process.env.SNY_QA_HUB_MATIERE_BASE) || 'HEAD^1';
  if (!RE_REF.test(base)) { console.error('référence de base invalide'); process.exit(2); }
  const avant = dossiersA(base);
  if (!avant) { console.log(`hub-matiere : base « ${base} » indisponible (historique court ou premier commit) — contrôle non applicable`); process.exit(0); }
  const apres = dossiersA('HEAD');
  const ev = JSON.parse(execFileSync('git', ['show', `${base}:data/evenements.json`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
  const approuvees = ev.fiches_approuvees ?? {};
  const publicAvant = publicA(base); const publicApres = publicA('HEAD');
  const e = ecarts({ avant, apres, approuvees, publicAvant, publicApres });
  for (const id of Object.keys(approuvees)) {
    const garde = avant[id] && !apres[id] ? consolideVers(id, publicAvant, publicApres) : null;
    if (garde) console.log(`hub-matiere : ${id} retirée comme doublon consolidé de ${garde} (hors carte, alias présent) — retrait admis`);
  }
  if (!e.length) { console.log(`hub-matiere : ${Object.keys(approuvees).length} fiche(s) approuvée(s), aucune modifiée hors circuit par cette PR`); process.exit(0); }
  for (const x of e) console.error(`✗ ${x.id} : dossier de fiche APPROUVÉE ${x.nature} directement (data/hub-matiere/${x.fichier}) — la fiche cesserait d'être publique.`);
  console.error('  Circuit à utiliser : régénérer la fiche (sny-maj-fiches, case=<id>, regenerer=true) → message Telegram → APPROUVER → promouvoir-fiche (écrit par la CI).');
  process.exit(1);
}
