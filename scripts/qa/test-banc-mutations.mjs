#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-banc-mutations.mjs — le banc de référence DÉTECTE-T-IL les régressions ? (mission 3 du 05/12/2026)
//
// Pour chaque famille de régression, une mutation minimale annule une décision dans le code (ou le paramètre commun), puis le banc
// (scripts/qa/test-banc-reference.mjs) est rejoué dans un processus séparé : il DOIT échouer et nommer les scénarios attendus. Le fichier muté est
// restauré à l'octet près (finally + vérification) ; une mutation qui ne s'applique plus (code déplacé) est un échec : le test ne vieillit pas en silence.
// =====================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const racine = (p) => new URL(`../../${p}`, import.meta.url);
export const MUTATIONS = [
  { famille: 'E3 · état de la carte non-veto (D4)', fichier: 'scripts/lib/fiche-composer.mjs', de: 'if (r1 > r2 && propositionEtat.preuve) {', vers: 'if (false && r1 > r2 && propositionEtat.preuve) {', attendus: ['B01'] },
  { famille: 'E2 · paramètre commun : veto payant réactivé (D2)', fichier: 'data/parametres-editoriaux.json', de: '"paywall_veto": false', vers: '"paywall_veto": true', attendus: ['B05'] },
  { famille: 'F5 · HOLD étendu à toutes les surfaces (D3)', fichier: 'scripts/lib/holds.mjs', de: 'return p && p.length && p.every((s) => SURFACES.includes(s)) ? p : [...SURFACES];', vers: 'return [...SURFACES];', attendus: ['B12'] },
  { famille: 'E1 · affaire anonyme jamais DOUTEUX (D1)', fichier: 'scripts/lib/etat-affaire.mjs', de: "rattachement = etabDouteux && communeOk && roleOk ? 'DOUTEUX' : 'NON_RATTACHABLE';", vers: "rattachement = 'NON_RATTACHABLE';", attendus: ['B09'] },
  { famille: 'E1 · re-score à chaque projection (D7)', fichier: 'scripts/lib/publication-gates.mjs', de: 'export const dejaAdmises = (artefact) =>', vers: 'export const dejaAdmises = (artefact) => [] || ', attendus: ['B13'] },
  { famille: 'E5 · protection des décomptes levée (D5, A1)', fichier: 'scripts/lib/garde-publique.mjs', de: 'export function decompte(texte) {', vers: 'export function decompte(texte) { return null;', attendus: ['B18'] },
  { famille: 'E5/S · rôle de nouveau bloquant en social (D8)', fichier: 'scripts/lib/social-editorial.mjs', de: 'if (RE_PRENOM_INITIALE.test(t)) bloquants.push', vers: "if (/animateur/.test(t)) bloquants.push('rôle'); if (RE_PRENOM_INITIALE.test(t)) bloquants.push", attendus: ['B21'] },
  { famille: 'F5 · GO antérieur au HOLD de nouveau bloqué (GO-07)', fichier: 'scripts/lib/promouvoir-fiche.mjs', de: 'if (gele && !holdsPoses?.has(id))', vers: 'if (gele)', attendus: ['B22'] },
  { famille: 'T3 · un échec social ferme la publication web (D10)', fichier: 'scripts/qa/run-all.mjs', de: 'const web = echecs(PORTEE.web), social = echecs(PORTEE.social);', vers: 'const web = echecs([...PORTEE.web, ...PORTEE.social]), social = echecs(PORTEE.social);', attendus: ['B19'] },
];

function banc() {
  try { return { code: 0, out: execFileSync(process.execPath, [new URL('./test-banc-reference.mjs', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }; }
  catch (e) { return { code: e.status ?? 1, out: String(e.stdout || '') + String(e.stderr || '') }; }
}
const detectes = (out) => (/RÉGRESSION sur ([^(]+)\(/.exec(out)?.[1] || '').split(',').map((s) => s.trim()).filter(Boolean);

const direct = /test-banc-mutations\.mjs$/.test(String(process.argv[1] || '').replace(/\\/g, '/'));
if (direct) {
  let ko = 0;
  const base = banc();
  if (base.code !== 0) { console.log(`  ✘ banc non conforme AVANT mutation : ${detectes(base.out).join(', ') || base.out.slice(-300)}`); process.exit(1); }
  console.log('  ✓ banc conforme sans mutation');
  for (const m of MUTATIONS) {
    const f = racine(m.fichier), original = readFileSync(f, 'utf8');
    if (!original.includes(m.de)) { ko++; console.log(`  ✘ ${m.famille} : mutation inapplicable (code déplacé dans ${m.fichier}) — mettre la mutation à jour`); continue; }
    let r;
    try { writeFileSync(f, original.replace(m.de, m.vers)); r = banc(); }
    finally { writeFileSync(f, original); }
    if (readFileSync(f, 'utf8') !== original) { console.log(`  ✘ RESTAURATION ÉCHOUÉE : ${m.fichier}`); process.exit(2); }
    const vus = detectes(r.out), manquants = m.attendus.filter((id) => !vus.includes(id));
    if (r.code === 0 || manquants.length) { ko++; console.log(`  ✘ ${m.famille} : NON détectée${manquants.length ? ` (manque ${manquants.join(', ')})` : ''}`); }
    else console.log(`  ✓ ${m.famille} : détectée (${vus.join(', ')})`);
  }
  console.log(`\n  ${MUTATIONS.length - ko}/${MUTATIONS.length} familles de régression détectées par le banc\n`);
  process.exit(ko ? 1 : 0);
}
