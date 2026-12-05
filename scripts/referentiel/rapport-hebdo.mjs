#!/usr/bin/env node
// =====================================================================
// scripts/referentiel/rapport-hebdo.mjs — RAPPORT HEBDOMADAIRE UNIQUE de l'exécution éditoriale (Mission 8, 05/12/2026).
//
// Exécuté le lundi dans le job `controle` de sny-controle.yml (même passage que la mesure SEO lue par la routine de pilotage du lundi) :
// pas de nouveau digest, pas de message Telegram (les alertes urgentes et les GO restent dans leurs circuits).
// Données RÉELLES seulement : registre des règles, banc de référence, registre des remontées, journal telegram_journal (7 jours) si Neon est joignable.
// Dépôt PUBLIC : comptes, codes et identifiants d'affaires uniquement — jamais d'extrait, de nom ni de donnée personnelle.
//
//   node scripts/referentiel/rapport-hebdo.mjs                     Markdown sur la sortie (CI : >> $GITHUB_STEP_SUMMARY)
//   node scripts/referentiel/rapport-hebdo.mjs --html .cache/x.html   vue de pilotage INTERNE, poste de l'éditeur ; refusée hors d'un dossier ignoré par git
// =====================================================================
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { verifier, vue } from './registre.mjs';
import { VERSION_DOCTRINE } from './trace.mjs';
import { SCENARIOS } from '../qa/test-banc-reference.mjs';
import { lireBlocs, etat } from '../lib/remontees.mjs';

const RACINE = new URL('../../', import.meta.url);
const jour = new Date().toISOString().slice(0, 10);

/** Échecs de GO : clics en échec ou abandonnés, clics dont l'issue dit une erreur. Restent visibles (jamais filtrés). */
export const RE_GO_ECHOUE = /erreur|[ée]chec|inapplicable|p[ée]rim|introuvable|refus/i;

export function banc() {
  const ko = [];
  for (const s of SCENARIOS) { try { s.f(); } catch { ko.push(s); } }
  return { total: SCENARIOS.length, ko };
}

/** Journal 7 jours → comptes. `lignes` : [{kind, cle, resultat, trace}] (trace = details.trace, null avant cette version). */
export function synthJournal(lignes) {
  const n = (f) => lignes.filter(f).length;
  const par = (f) => lignes.reduce((m, l) => { for (const k of [].concat(f(l) ?? [])) m.set(k, (m.get(k) || 0) + 1); return m; }, new Map());
  const echecsGo = lignes.filter((l) => ['clic_echec', 'clic_abandonne'].includes(l.kind) || (l.kind === 'clic' && RE_GO_ECHOUE.test(l.resultat ?? '')));
  return {
    clics: n((l) => l.kind === 'clic'), echecsGo: echecsGo.length,
    fiches: par((l) => (/^(?:premiere|maj)-fiche:/.test(l.cle ?? '') ? l.resultat : null)),
    motifs: par((l) => l.trace?.motifs ?? null), regles: par((l) => l.trace?.regles ?? null),
    traces: n((l) => l.trace), versions: [...new Set(lignes.map((l) => l.trace?.version_doctrine).filter(Boolean))],
  };
}

async function journal() {
  if (!process.env.NEON_DATABASE_URL) return null;
  const { connecter } = await import('../lib/neon.mjs');
  const sql = connecter();
  try {
    return await sql`select kind, cle, resultat, details->'trace' as trace from telegram_journal where at > now() - interval '7 days' and kind in ('clic', 'clic_echec', 'clic_abandonne', 'application')`;
  } catch { return null; } finally { await sql.end?.(); }
}

const liste = (m, max = 8) => [...m].sort((a, b) => b[1] - a[1]).slice(0, max).map(([k, v]) => `${k} ${v}`).join(' · ') || '—';

export function rapport({ reg = vue(), ecarts = verifier({}).ecarts, b = banc(), rm = null, j = null }) {
  const cycles = reg.reduce((m, r) => m.set(r.cycle, (m.get(r.cycle) || 0) + 1), new Map());
  const L = [`## Exécution éditoriale — semaine du ${jour}`, '', `Doctrine ${VERSION_DOCTRINE} · ${reg.length} règles au registre · ${reg.filter((r) => r.ouverte).length} ouvertes (non vérifiées en production)`, '',
    `- **Cycle** : ${liste(cycles)}`,
    `- **Registre** : ${ecarts.length ? `${ecarts.length} écart(s) — ${ecarts.slice(0, 3).join(' | ')}` : 'conforme, aucune décision modifiée sans réévaluation'}`,
    `- **Banc de référence** : ${b.total - b.ko.length}/${b.total}${b.ko.length ? ` — RÉGRESSION ${b.ko.map((s) => `${s.id} (${s.composant})`).join(', ')}` : ''}`];
  if (rm) L.push(`- **Remontées** : ${rm.total} · ouvertes ${rm.ouvertes.length} (plus ancienne ${rm.ouvertes[0]?.age ?? 0} j) · ${liste(rm.parStatut)}`);
  if (!j) L.push('- **Production (journal 7 j)** : non lu (Neon absent de cet environnement) — aucun chiffre de production n’est affiché sans lecture réelle');
  else L.push(`- **GO (7 j)** : ${j.clics} clic(s), **${j.echecsGo} non abouti(s)**`, `- **Fiches (7 j)** : ${liste(j.fiches)}`,
    `- **Motifs tracés** : ${liste(j.motifs)} · règles ${liste(j.regles)} · ${j.traces} décision(s) tracée(s)${j.versions.length > 1 ? ` · ⚠️ ${j.versions.length} versions de doctrine dans la semaine` : ''}`);
  const arb = reg.filter((r) => r.arbitrage).map((r) => `${r.id} (${r.arbitrage})`);
  if (arb.length) L.push(`- **Arbitrages en attente** : ${arb.join(', ')}`);
  return L.join('\n');
}

const direct = /rapport-hebdo\.mjs$/.test(String(process.argv[1] || '').replace(/\\/g, '/'));
if (direct) {
  const rm = etat(lireBlocs(readFileSync(new URL('docs/referentiel/REMONTEES.md', RACINE), 'utf8')).filter((b) => b.id), jour);
  const lignes = await journal();
  const md = rapport({ rm, j: lignes ? synthJournal(lignes) : null });
  const i = process.argv.indexOf('--html');
  if (i > 0) {
    const cible = process.argv[i + 1] || '';
    if (process.env.CI || !/^\.cache\//.test(cible)) { console.error('vue interne : chemin .cache/… sur le poste de l’éditeur uniquement'); process.exit(2); }
    try { execFileSync('git', ['check-ignore', '-q', cible], { cwd: RACINE }); } catch { console.error('vue interne refusée : chemin non ignoré par git'); process.exit(2); }
    const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const corps = esc(md).replace(/^## (.*)$/m, '<h1>$1</h1>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^- (.*)$/gm, '<li>$1</li>');
    const regles = vue().map((r) => `<tr><td>${esc(r.id)}</td><td>${esc(r.mode)}</td><td>${esc(r.cycle)}</td><td>${esc(r.surfaces.join(', '))}</td><td>${esc(r.decision.ref)}</td></tr>`).join('');
    mkdirSync(dirname(new URL(cible, RACINE).pathname.replace(/^\/([A-Za-z]:)/, '$1')), { recursive: true });
    writeFileSync(new URL(cible, RACINE), `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>SNY — pilotage interne</title><style>body{font:14px system-ui;max-width:1000px;margin:2em auto}td,th{border-bottom:1px solid #ddd;padding:4px 8px;text-align:left}</style>${corps}<h2>Règles</h2><table><tr><th>Entrée</th><th>Mode</th><th>Cycle</th><th>Surfaces</th><th>Décision</th></tr>${regles}</table>`);
    console.log(`vue interne écrite : ${cible} (ignorée par git, jamais publiée)`);
  } else console.log(md);
}
