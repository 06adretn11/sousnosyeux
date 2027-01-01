#!/usr/bin/env node
// scripts/qa/mesurer-peremption-resume.mjs — l'alerte « Situation / Suite » (perimesResume, EN SIMULATION) est-elle pertinente sur des cas INDÉPENDANTS ?
//   node scripts/qa/mesurer-peremption-resume.mjs [--depuis <ISO>]
// Lecture seule de l'historique Git : pour chaque version servie corrigée depuis la conception des règles, l'ancienne version était-elle signalée la veille ?
//   JUSTE         signalée, puis Situation ou Suite corrigée
//   NON SIGNALÉE  corrigée sans alerte : à lire (fait nouveau = normal ; blocs restés périmés = raté)
//   OUVERTE       signalée, pas encore corrigée : à lire (ni juste ni fausse tant que personne n'a relu)
// Les 24 fiches ayant servi à écrire les règles sont EXCLUES, sauf si leur Situation ou Suite a changé depuis (nouvelle version = nouveau cas).
// Identifiants, codes et dates seulement : aucun texte de fiche.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { perimesResume } from '../lib/fiche-miseajour.mjs';

export const CONCEPTION = { le: '2026-12-31T11:00:00+01:00', fiches: ['POC-02', 'POC-03', 'POC-05', 'POC-07', 'POC-10', ...'0005 0012 0025 0030 0045 0055 0061 0115 0117 0133 0137 0139 0145 0146 0148 0149 0151 0154 0157'.split(' ').map((n) => `FR-2026-${n}`)] };
// Champs lus un à un : l'ordre des clés change à chaque approbation (aller-retour par la base) sans qu'aucun texte change.
const blocs = (d) => JSON.stringify([...['titre', 'meta', 'texte'].map((k) => d?.situation?.decision?.[k] ?? null),(d?.situation?.suite?.lignes ?? []).filter((l) => !/^Mesure /.test(l)), d?.situation?.suite?.titre ?? null]);
const codes = (d, jour) => [...new Set(perimesResume(d, jour).map((c) => c.code).filter((c) => c !== 'COMPLEMENT_DOCUMENTAIRE'))];

/** Pur. `versions` : [{ le, id, avant, apres }] dans l'ordre ; `servies` : { id: dossier } ; rend les cas indépendants classés. */
export function mesurer({ versions, servies, aujourdhui, conception = CONCEPTION }) {
  const exclues = new Set(conception.fiches), r = { justes: [], non_signalees: [], ouvertes: [] };
  for (const v of versions) {
    if (!v.avant || !v.apres || blocs(v.avant) === blocs(v.apres)) continue;
    const c = codes(v.avant, v.le.slice(0, 10));
    if (!exclues.has(v.id)) (c.length ? r.justes : r.non_signalees).push({ id: v.id, le: v.le.slice(0, 10), codes: c });
    exclues.delete(v.id);
  }
  for (const [id, d] of Object.entries(servies)) { const c = codes(d, aujourdhui); if (c.length && !exclues.has(id)) r.ouvertes.push({ id, codes: c }); }
  return r;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const RACINE = fileURLToPath(new URL('../..', import.meta.url)), DIR = 'data/hub-matiere';
  const git = (...a) => execFileSync('git', a, { cwd: RACINE, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  const i = process.argv.indexOf('--depuis'), depuis = i > 0 ? process.argv[i + 1] : CONCEPTION.le;
  // Clone superficiel admis s'il remonte AVANT la période mesurée ; sinon des corrections manqueraient sans qu'on le voie.
  const dates = git('log', '--first-parent', '--format=%cI').trim().split('\n').map(Date.parse);
  if (git('rev-parse', '--is-shallow-repository').trim() === 'true' && !(Math.min(...dates) < Date.parse(depuis))) { console.error(`historique Git trop court pour mesurer depuis ${depuis}`); process.exit(2); }
  const a = (rev, f) => { try { return JSON.parse(git('show', `${rev}:${f}`)).dossiers ?? {}; } catch { return {}; } };
  const versions = git('log', '--first-parent', '--reverse', `--since=${depuis}`, '--format=%H %cI', '--', DIR).trim().split('\n').filter(Boolean).flatMap((l) => {
    const [h, le] = l.split(' ');
    return git('diff', '--name-only', `${h}^1`, h, '--', DIR).trim().split('\n').filter((f) => f.endsWith('.json')).flatMap((f) => { const x = a(`${h}^1`, f), y = a(h, f); return Object.keys(y).map((id) => ({ le, id, avant: x[id], apres: y[id] })); });
  });
  const publiees = new Set(Object.keys(JSON.parse(readFileSync(`${RACINE}/data/evenements.json`, 'utf8')).fiches_approuvees ?? {})), servies = {};
  for (const f of readdirSync(`${RACINE}/${DIR}`).filter((x) => x.endsWith('.json'))) for (const [id, d] of Object.entries(JSON.parse(readFileSync(`${RACINE}/${DIR}/${f}`, 'utf8')).dossiers ?? {})) if (publiees.has(id)) servies[id] = d;
  const r = mesurer({ versions, servies, aujourdhui: new Date().toISOString().slice(0, 10) });
  const n = r.justes.length + r.non_signalees.length + r.ouvertes.length;
  console.log(`MESURE de l'alerte Situation/Suite sur cas indépendants depuis ${depuis} : ${n} cas — ${r.justes.length} juste(s) · ${r.non_signalees.length} correction(s) non signalée(s), à lire · ${r.ouvertes.length} alerte(s) ouverte(s), à lire`);
  for (const [k, l] of Object.entries(r)) for (const x of l) console.log(`  ${k} ${x.id} ${x.codes.join(', ') || '—'}${x.le ? ` (${x.le})` : ''}`);
  if (n < 10) console.log('  Échantillon insuffisant (moins de 10 cas) : aucune conclusion sur la pertinence.');
}
