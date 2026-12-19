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
import { lireBlocs, validerBloc, validerRegistre, cleDedup, cleSource, prochainId, ecrireBloc, etat, STATUTS, qualifierAuto } from './lib/remontees.mjs';
import { urlsDe } from './lib/fiche-page.mjs';

const racine = (f) => new URL(`../${f}`, import.meta.url);
export const REGISTRE = 'docs/referentiel/REMONTEES.md';
const [cmd, arg] = process.argv.slice(2);
const ECRIRE = process.argv.includes('--ecrire');
const val = (f) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : null);

const connus = {
  cases: new Set(JSON.parse(readFileSync(racine('data/cases.json'), 'utf8')).cases.map((c) => c.case_id)),
  hubs: new Set(readdirSync(racine('data/hub-matiere')).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''))),
  pages: new Set(readdirSync(racine('data/pages-editoriales')).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''))),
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

/** Contexte de qualification : affaires publiées et URLs déjà citées par chaque fiche SERVIE (isolée ou dans un Hub). */
function contexteQualif() {
  const fichesServies = new Map();
  for (const f of readdirSync(racine('data/hub-matiere')).filter((x) => x.endsWith('.json'))) {
    let m; try { m = JSON.parse(readFileSync(racine(`data/hub-matiere/${f}`), 'utf8')); } catch { continue; }
    for (const [id, d] of Object.entries(m?.dossiers || {})) fichesServies.set(id, new Set([...(fichesServies.get(id) || []), ...urlsDe(d).map((u) => u.url)]));
  }
  return { publiees: connus.cases, fichesServies };
}

// Rejeu des remontées HISTORIQUES (entrées au registre avant la qualification automatique) : la qualification automatique retrouve-t-elle
// le circuit choisi par la relecture humaine ? Mesure, pas une transmission : rien n'est écrit.
if (cmd === 'rejouer') {
  const ctx = contexteQualif();
  const mot = (s) => (/[Aa]rbitrage/.test(s) ? 'arbitrage' : /preparer-hub|\bHub\b/.test(s) ? 'hub' : /fiches-enrichissements|enrichir|Acteur de terrain/.test(s) ? 'enrichissement' : /fiches-sources-extra|regenerer|sny-maj-fiches|[Rr]eprise ciblée de la fiche/.test(s) ? 'fiche' : /\bPR\b|banc/.test(s) ? 'code' : 'relecture de preuve (E2)');
  // Issue humaine CLOSE sans circuit (déjà intégrée, non retenue) : la qualification automatique ne peut pas la deviner (jugement de fond) — comptée à part.
  const close = (b) => ['deja_integree', 'non_retenue'].includes(b.champs.statut);
  let accord = 0, n = 0, closes = 0;
  for (const b of registre.filter((x) => /^Dot\b/.test(x.champs.emetteur ?? ''))) {
    const q = qualifierAuto({ champs: { ...b.champs, statut: 'recue', regle: '?' } }, ctx);
    if (close(b)) { closes++; console.log(`  · ${b.id} · ${b.champs.objet} · humain : ${b.champs.statut} (jugement de fond) · auto : ${mot(q.circuit ?? '')} — la relecture SNY reste nécessaire`); continue; }
    const h = mot(b.champs.action ?? ''), a = mot(q.circuit ?? '');
    n++; if (h === a) accord++;
    console.log(`  ${h === a ? '✓' : '≠'} ${b.id} · ${b.champs.objet} · humain : ${h} · auto : ${a} · règle auto ${q.regle} (humaine ${b.champs.regle})${q.diagnostic.length ? ` · ${q.diagnostic.join(' ; ')}` : ''}`);
  }
  console.log(`${accord}/${n} remontées historiques de Dot (ouvertes ou en correction) orientées vers le même circuit que la relecture humaine ; ${closes} close(s) par jugement de fond hors mesure — cas historiques, pas des transmissions effectives`);
  process.exit(0);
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
    // Qualification automatique (rattachement, diagnostic déterministe, circuit existant) ; jamais de clôture : le jugement de fond reste à SNY.
    const q = qualifierAuto(b, contexteQualif());
    const jour = new Date().toISOString().slice(0, 10);
    b.champs.regle = q.regle; b.champs.statut = q.statut; b.champs.mis_a_jour_le = jour;
    b.champs.action = `[qualification automatique ${jour}] ${q.circuit ?? 'circuit à déterminer'} · ${q.diagnostic.join(' ; ') || '—'} · suggestion de l’émetteur : ${b.champs.action}`.slice(0, 600);
    vus.set(k, b.id); ajouts.push(b);
    console.log(`  + ${b.id} · ${b.champs.objet} · ${b.champs.type} · ${q.regle} · ${q.statut}\n      → ${q.circuit ?? 'circuit à déterminer'}${q.diagnostic.length ? `\n      · ${q.diagnostic.join('\n      · ')}` : ''}`);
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
