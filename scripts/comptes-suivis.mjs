// =====================================================================
// scripts/comptes-suivis.mjs — lire et décider l'identité des comptes suivis (data/comptes-suivis.json). Aucun réseau, aucune base, aucune publication.
//
//   node scripts/comptes-suivis.mjs                                                    # état et décisions attendues
//   node scripts/comptes-suivis.mjs --valider colosseauxpiedsdargile --par "Prénom Nom" [--revoir 2027-12-30] --ecrire
//   node scripts/comptes-suivis.mjs --refuser <compte> --par "…" --motif "…" --ecrire
//   node scripts/comptes-suivis.mjs --revoquer <compte> --par "…" --motif "compte renommé" --ecrire
//   … --preuve <type> --url https://page-lue --lien https://www.instagram.com/<compte>/ [--note "…"]   ajoute une preuve à la décision ; `lien` = l'adresse exacte relevée sur la page
//
// La décision prend effet à la FUSION de la PR qui la porte.
// =====================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { decider, defauts, etatCompte, aTraiter } from './lib/comptes-suivis.mjs';

const F = fileURLToPath(new URL('../data/comptes-suivis.json', import.meta.url)); const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const jour = new Date().toISOString().slice(0, 10); let doc = JSON.parse(readFileSync(F, 'utf8'));
const [k, decision] = [['--valider', 'AUTHENTIFIE'], ['--refuser', 'REFUSE'], ['--revoquer', 'REVOQUE'], ['--rouvrir', 'A_CONFIRMER']].find(([x]) => arg(x)) ?? [];
if (decision) {
  try {
    for (const compte of arg(k).split(',')) doc = decider(doc, { compte, decision, par: arg('--par'), jour, motif: arg('--motif'), revoir_le: arg('--revoir'), preuve: arg('--preuve') ? { type: arg('--preuve'), url: arg('--url'), lien: arg('--lien'), note: arg('--note'), lu_le: jour } : null });
  } catch (e) { console.error('REFUSÉ :', e.message); process.exit(1); }
  if (process.argv.includes('--ecrire')) writeFileSync(F, JSON.stringify(doc, null, 2) + '\n');
  console.log(process.argv.includes('--ecrire') ? 'écrit : prend effet à la fusion' : 'à blanc : rien écrit (ajouter --ecrire)');
}
const d = defauts(doc); if (d.length) { console.error(d.join('\n')); process.exit(1); }
for (const c of doc.comptes) console.log([c.compte.padEnd(32), etatCompte(c, jour).etat.padEnd(12), c.nom].join(' '));
const a = aTraiter(doc, jour); console.log('\nÀ traiter : ' + (a.map((x) => `${x.compte} (${x.quoi}${x.prouve ? '' : ', sans preuve suffisante'})`).join(' ; ') || 'rien'));
