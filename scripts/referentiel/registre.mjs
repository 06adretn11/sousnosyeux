#!/usr/bin/env node
// =====================================================================
// scripts/referentiel/registre.mjs — registre EXÉCUTABLE des règles : empreintes de décision, analyse d'impact, vues générées.
//
//   node scripts/referentiel/registre.mjs verifier            contrôle (aussi exécuté par scripts/qa/test-registre-regles.mjs)
//   node scripts/referentiel/registre.mjs ecrire              régénère docs/referentiel/registre-regles.json et REGISTRE_REGLES.md
//   node scripts/referentiel/registre.mjs empreintes          affiche l'empreinte courante de chaque décision (pour consigner une réévaluation)
//
// Garde de réévaluation : chaque entrée consigne l'empreinte de la décision (et des paramètres communs qu'elle lit) au moment où ses composants,
// instructions et tests ont été RÉÉVALUÉS (`evalue`). Modifier le texte d'une décision ou un paramètre sans réévaluer = écart signalé avec la
// liste exacte de ce qu'il faut revoir. On ne « répare » pas l'écart en recopiant l'empreinte : on revoit d'abord les éléments listés.
// =====================================================================
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { REGLES, MODES, CYCLE, NATURES } from './registre-source.mjs';
import { EVALUATIONS } from './evaluations.mjs';

const RACINE = new URL('../../', import.meta.url);
const chemin = (p) => new URL(p, RACINE);
const h = (s) => createHash('sha256').update(String(s).normalize('NFC').replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 12);
const PARAMS = () => JSON.parse(readFileSync(chemin('data/parametres-editoriaux.json'), 'utf8'));

/** Empreinte courante d'une entrée : texte de décision + bloc de paramètres communs qu'elle lit. */
export function empreinte(r, params = PARAMS()) {
  const { decision: _d, ...p } = r.parametres ? params[r.parametres] ?? {} : {};
  // Les hypothèses d'implémentation à effet éditorial sont empreintées avec la décision : en changer une sans réévaluer est détecté comme une décision.
  const hyp = (r.hypotheses || []).map((x) => `${x.quoi}=${x.valeur}`).join(';');
  return h(`${r.decision.ref}|${r.decision.texte}${r.parametres ? `|${JSON.stringify(p)}` : ''}${hyp ? `|${hyp}` : ''}`);
}

/** Contrôles du registre. @returns {{ecarts:string[], impacts:{id:string, revoir:string[]}[]}} */
export function verifier({ regles = REGLES, evaluations = EVALUATIONS, params = PARAMS(), banc = null, etapes = null } = {}) {
  const ecarts = [], impacts = [];
  const ids = new Set();
  for (const r of regles) {
    if (ids.has(r.id)) ecarts.push(`${r.id} : identifiant en double`); ids.add(r.id);
    if (!/^(E[1-5]|F[1-6]|T[1-4])$/.test(r.regle)) ecarts.push(`${r.id} : règle « ${r.regle} » hors du cadre E1–E5 / F1–F6 / T1–T4`);
    if (!(r.mode in MODES)) ecarts.push(`${r.id} : mode « ${r.mode} » inconnu`);
    if (!CYCLE.includes(r.cycle)) ecarts.push(`${r.id} : cycle « ${r.cycle} » inconnu`);
    // Une décision n'est « déployée » ou « vérifiée » qu'avec une preuve de production nommée ; « vérifiée » exige un contrôle du contenu servi.
    const rang = CYCLE.indexOf(r.cycle);
    if (rang >= CYCLE.indexOf('testee_ci') && !r.preuve_ci) ecarts.push(`${r.id} : « ${r.cycle} » sans preuve CI (un test local n’est pas un test CI)`);
    if (rang >= CYCLE.indexOf('deployee') && !r.preuve_deploiement) ecarts.push(`${r.id} : « ${r.cycle} » sans preuve de déploiement`);
    const pp = r.preuve_production;
    if (r.cycle === 'verifiee' && !(pp && pp.objet && /^\d{4}-\d{2}-\d{2}$/.test(pp.le ?? '') && pp.constat)) ecarts.push(`${r.id} : « verifiee » sans preuve de production (occasion réelle { objet, le, constat }) — un déploiement n’est pas une vérification`);
    for (const x of r.hypotheses || []) if (!x.quoi || !x.valeur || !x.effet || !(x.nature in NATURES)) ecarts.push(`${r.id} : hypothèse incomplète (quoi, valeur, effet, nature)`);
    if (r.mode !== 'semantique' && r.mode !== 'arbitrage' && CYCLE.indexOf(r.cycle) >= CYCLE.indexOf('testee_local') && !(r.tests?.scripts?.length || r.tests?.banc?.length)) ecarts.push(`${r.id} : déclarée testée sans aucun test`);
    for (const f of [...(r.composants || []), ...(r.tests?.scripts || []), ...(r.instructions || []).map((i) => i.split(' ')[0])]) if (!existsSync(chemin(f))) ecarts.push(`${r.id} : fichier introuvable ${f}`);
    if (banc) for (const b of r.tests?.banc || []) if (!banc.has(b)) ecarts.push(`${r.id} : scénario de banc ${b} absent du banc`);
    if (etapes) for (const s of r.tests?.scripts || []) if (!etapes.has(s)) ecarts.push(`${r.id} : ${s} n'est pas exécuté par la QA (run-all)`);
    const ev = evaluations[r.id];
    const courante = empreinte(r, params);
    if (!ev) { ecarts.push(`${r.id} : jamais évaluée (aucune entrée dans scripts/referentiel/evaluations.mjs)`); continue; }
    if (ev.empreinte !== courante) {
      const revoir = [...(r.composants || []).map((c) => `composant ${c}`), ...(r.instructions || []).map((i) => `instruction ${i}`), ...(r.tests?.scripts || []).map((t) => `test ${t}`), ...(r.tests?.banc || []).map((b) => `scénario ${b}`)];
      impacts.push({ id: r.id, revoir });
      ecarts.push(`${r.id} : DÉCISION MODIFIÉE SANS RÉÉVALUATION (évaluée ${ev.empreinte} le ${ev.le}, courante ${courante}) — à revoir : ${revoir.join(' ; ')}`);
    }
  }
  for (const id of Object.keys(evaluations)) if (!ids.has(id)) ecarts.push(`${id} : évaluation orpheline (règle retirée du registre ?)`);
  return { ecarts, impacts };
}

/** Vue publique du registre (doctrine et état d'exécution ; aucune donnée interne). */
export function vue(regles = REGLES) {
  return regles.map((r) => ({ ...r, empreinte: empreinte(r), evalue: EVALUATIONS[r.id] ?? null, ouverte: r.cycle !== 'verifiee' }));
}

function markdown(v) {
  const L = ['# Registre exécutable des règles', '', '> Généré par `node scripts/referentiel/registre.mjs ecrire` depuis `scripts/referentiel/registre-source.mjs`. Ne pas éditer à la main.',
    '> Une décision reste **ouverte** tant qu’elle n’est pas « vérifiée » (contenu servi ou diffusé contrôlé). « Testée » = tests locaux et CI ; aucune n’est déclarée en production sans preuve.', '',
    '| Règle | Entrée | Divergence | Mode | Surfaces | Cycle | Tests (banc) | Preuve de production |', '|---|---|---|---|---|---|---|---|'];
  for (const r of v) L.push(`| ${r.regle}/${r.profils.join(',')} | ${r.id} | ${r.divergence ?? '—'}${r.arbitrage ? ` · arbitrage ${r.arbitrage}` : ''} | ${r.mode} | ${r.surfaces.join(', ')} | ${r.cycle} | ${r.tests.scripts.length} script(s)${r.tests.banc.length ? ` · ${r.tests.banc.join(', ')}` : ''} | ${r.preuve_production ?? '—'} |`);
  L.push('', '## Détail', '');
  for (const r of v) {
    L.push(`### ${r.id} (${r.regle})`, '', `- **Décision** (${r.decision.ref}, ${r.decision.le}) : ${r.decision.texte}`, `- **Comportement attendu** : ${r.attendu}`,
      `- **Mode** : ${r.mode} — ${MODES[r.mode]}`, `- **Composants** : ${r.composants.map((c) => `\`${c}\``).join(', ')}`, `- **Contrôles** : ${r.controles.join(' ; ') || '—'}`,
      `- **Instructions agent/LLM** : ${r.instructions.join(' ; ') || 'aucune concernée'}`, `- **Tests** : ${[...r.tests.scripts.map((s) => `\`${s}\``), ...r.tests.banc].join(', ') || '—'}`,
      `- **Cycle** : ${r.cycle}${r.preuve_production ? ` — preuve : ${r.preuve_production}` : ''} · empreinte ${r.empreinte}${r.evalue ? ` (évaluée le ${r.evalue.le})` : ' (jamais évaluée)'}`,
      ...(r.residuel ? [`- **Résiduel** : ${r.residuel}`] : []), '');
  }
  return L.join('\n');
}

const cmd = process.argv[2];
if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/').replace(/^\//, '')}` || process.argv[1]?.endsWith('registre.mjs')) {
  if (cmd === 'empreintes') for (const r of REGLES) console.log(`${r.id.padEnd(38)} ${empreinte(r)}`);
  else if (cmd === 'ecrire') {
    const v = vue();
    writeFileSync(chemin('docs/referentiel/registre-regles.json'), JSON.stringify({ _meta: { genere_par: 'scripts/referentiel/registre.mjs', modes: MODES, cycle: CYCLE }, regles: v }, null, 1) + '\n');
    writeFileSync(chemin('docs/referentiel/REGISTRE_REGLES.md'), markdown(v) + '\n');
    console.log(`registre écrit : ${v.length} entrées, ${v.filter((r) => r.ouverte).length} ouvertes`);
  } else if (cmd === 'verifier') {
    const { ecarts } = verifier();
    for (const e of ecarts) console.log(`  ✘ ${e}`);
    console.log(ecarts.length ? `registre : ${ecarts.length} écart(s)` : `registre : ${REGLES.length} entrées conformes`);
    process.exit(ecarts.length ? 1 : 0);
  }
}
