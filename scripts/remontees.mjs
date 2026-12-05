#!/usr/bin/env node
// =====================================================================
// scripts/remontees.mjs — registre des remontées (docs/referentiel/REMONTEES.md) : valider, ajouter une transmission de Dot, faire le point.
//
//   node scripts/remontees.mjs valider                       # registre conforme ? (code 1 sinon) — exécuté par la QA
//   node scripts/remontees.mjs ajouter <transmission.md>     # PLAN : blocs « ### REMONTEE » validés, dédoublonnés, identifiants attribués ; rien n'est écrit
//   node scripts/remontees.mjs ajouter <transmission.md> --ecrire   # ajoute les blocs valides et nouveaux à la fin du registre (statut « recue »)
//   node scripts/remontees.mjs etat [--date AAAA-MM-JJ]      # compteurs par statut, type et règle ; remontées ouvertes par ancienneté
//
// Aucune base, aucun réseau, aucune notification : la qualification et la correction passent par les circuits existants (voir le registre).
// Une transmission invalide est refusée EN ENTIER avec ses raisons (fermé par défaut) ; un doublon n'est jamais ajouté.
// =====================================================================
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { lireBlocs, validerBloc, validerRegistre, cleDedup, cleSource, prochainId, ecrireBloc, etat, STATUTS } from './lib/remontees.mjs';

const racine = (f) => new URL(`../${f}`, import.meta.url);
export const REGISTRE = 'docs/referentiel/REMONTEES.md';
const [cmd, arg] = process.argv.slice(2);
const ECRIRE = process.argv.includes('--ecrire');
const val = (f) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : null);

const connus = {
  cases: new Set(JSON.parse(readFileSync(racine('data/cases.json'), 'utf8')).cases.map((c) => c.case_id)),
  hubs: new Set(readdirSync(racine('data/hub-matiere')).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''))),
};
const texteRegistre = readFileSync(racine(REGISTRE), 'utf8');
const registre = lireBlocs(texteRegistre).filter((b) => b.id);

if (cmd === 'valider') {
  const { erreurs, doublons } = validerRegistre(registre, { connus });
  for (const e of erreurs) console.log(`  ✘ ${e.id} : ${e.raisons.join(' ; ')}`);
  for (const [a, b] of doublons) console.log(`  ✘ ${b} : doublon de ${a} (même objet, mêmes preuves) — passer en statut « doublon »`);
  console.log(`${registre.length} remontée(s) ; ${erreurs.length + doublons.length} défaut(s)`);
  process.exit(erreurs.length + doublons.length ? 1 : 0);
}

if (cmd === 'ajouter') {
  if (!arg || arg.startsWith('--')) { console.error('usage : remontees.mjs ajouter <transmission.md> [--ecrire]'); process.exit(2); }
  const entrants = lireBlocs(readFileSync(arg, 'utf8')).filter((b) => !b.id);
  if (!entrants.length) { console.error('aucun bloc « ### REMONTEE » dans la transmission'); process.exit(2); }
  const refus = entrants.map((b) => ({ b, r: validerBloc(b, { connus, transmission: true }) })).filter((x) => x.r.length);
  if (refus.length) {
    for (const { b, r } of refus) console.log(`  ✘ bloc ligne ${b.ligne}${b.titre ? ` (${b.titre})` : ''} : ${r.join(' ; ')}`);
    console.log('Transmission REFUSÉE en entier : rien n’est ajouté. Corriger les blocs (docs/referentiel/FORMAT_TRANSMISSION_DOT.md).');
    process.exit(1);
  }
  const vus = new Map(registre.map((b) => [cleDedup(b), b.id]));
  const memeSource = new Map(registre.map((b) => [cleSource(b), b.id]));
  const ajouts = [];
  for (const b of entrants) {
    const k = cleDedup(b);
    if (vus.has(k)) { console.log(`  = « ${b.titre || b.champs.objet} » : déjà au registre (${vus.get(k)}) — non ajoutée`); continue; }
    if (memeSource.has(cleSource(b))) console.log(`  ~ « ${b.titre || b.champs.objet} » : même source que ${memeSource.get(cleSource(b))}, autre élément ou mise à jour — ajoutée, à rapprocher à la qualification`);
    b.id = prochainId([...registre, ...ajouts], b.champs.recu_le);
    vus.set(k, b.id); ajouts.push(b);
    console.log(`  + ${b.id} · ${b.champs.objet} · ${b.champs.type} · ${b.champs.regle}`);
  }
  if (ECRIRE && ajouts.length) writeFileSync(racine(REGISTRE), `${texteRegistre.replace(/\s*$/, '')}\n\n${ajouts.map(ecrireBloc).join('\n\n')}\n`);
  console.log(`${ajouts.length} nouvelle(s), ${entrants.length - ajouts.length} déjà connue(s) — ${ECRIRE ? 'écrit dans ' + REGISTRE : 'PLAN, rien écrit (--ecrire pour ajouter)'}`);
  process.exit(0);
}

if (cmd === 'etat') {
  const e = etat(registre, val('--date') || new Date().toISOString().slice(0, 10));
  const liste = (m) => [...m].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(' · ');
  console.log(`${e.total} remontée(s)\n  statut : ${liste(e.parStatut)}\n  type   : ${liste(e.parType)}\n  règle  : ${liste(e.parRegle)}`);
  console.log(`  ouvertes (${e.ouvertes.length}) :`);
  for (const o of e.ouvertes) console.log(`    ${o.id} · ${o.objet} · ${o.regle} · ${STATUTS[o.statut] ?? o.statut} · ${o.age} j`);
  process.exit(0);
}

console.error('usage : remontees.mjs valider | ajouter <transmission.md> [--ecrire] | etat [--date AAAA-MM-JJ]');
process.exit(2);
