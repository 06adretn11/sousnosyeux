#!/usr/bin/env node
// scripts/referentiel-editorial.mjs — affiche le référentiel du patrimoine éditorial (lecture seule, aucun réseau, aucune base).
//   node scripts/referentiel-editorial.mjs          tableau lisible
//   node scripts/referentiel-editorial.mjs --json   objets complets
import { chargerReferentiel } from './lib/contributions-disque.mjs';

const { objets, version } = chargerReferentiel();
if (process.argv.includes('--json')) console.log(JSON.stringify({ version, objets: objets.map(({ entrees, ...o }) => ({ ...o, entrees: entrees.length })) }, null, 1));
else {
  console.log(`${version} — ${objets.length} contenus enrichissables`);
  for (const o of objets) {
    console.log(`\n${o.url}  [${o.type}] ${o.titre}`);
    console.log(`  version ${o.version.date ?? 'n/d'}${o.version.empreinte ? ` (${o.version.empreinte})` : ''} · ${o.sections.length} section(s) · ${o.sources.length} source(s) · ${o.affaires.length} affaire(s)`);
    for (const k of ['territoires', 'thematiques', 'textes', 'institutions', 'acteurs', 'relations']) if (o[k].length) console.log(`  ${k} : ${o[k].slice(0, 14).join(', ')}${o[k].length > 14 ? '…' : ''}`);
  }
}
