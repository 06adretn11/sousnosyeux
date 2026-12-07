// =====================================================================
// scripts/referentiel/cockpit.mjs — COCKPIT de gouvernance et d'exécution (HTML statique LOCAL, aucun serveur, aucune infrastructure).
// Appelé par : node scripts/referentiel/rapport-hebdo.mjs --html .cache/cockpit.html [--mesures .cache/mesures.json]
//
// Données : registre exécutable, couverture des décisions, banc, remontées, décisions attendues, rapport A–G et mesures de production (si fournies).
// Accès : écrit UNIQUEMENT dans un dossier ignoré par git, jamais en CI (dépôt et site publics). Transmettre une décision : chaque règle porte un bloc
// « ### REMONTEE » pré-rempli à copier puis envoyer (Telegram, Dot ou session) — il entre au registre par `node scripts/remontees.mjs ajouter`,
// et la garde d'empreinte du registre impose la réévaluation de tout ce qui dépend de la règle. Aucune édition de code par l'éditeur.
// =====================================================================
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { vue } from './registre.mjs';
import { REGLES, DECISIONS_ATTENDUES, MODES } from './registre-source.mjs';
import { SCENARIOS } from '../qa/test-banc-reference.mjs';
import { expliquer } from '../lib/motifs.mjs';

const RACINE = new URL('../../', import.meta.url);

export function donneesCockpit({ md, m = null, cov = null, rm = null, ech = null }) {
  const banc = new Map(SCENARIOS.map((s) => [s.id, { id: s.id, cas: s.cas, attente: s.attente, composant: s.composant }]));
  const volumes = (regle) => {
    if (!m) return null;
    const o = {};
    for (const [code, n] of Object.entries(m.motifs?.par_code || {})) if (String(expliquer(code).regle).startsWith(regle)) o[code] = n;
    return o;
  };
  const brut = new Map(REGLES.map((r) => [r.id, r]));
  const regles = vue().map((r) => {
    const src = brut.get(r.id);
    return {
      id: r.id, regle: r.regle, profils: r.profils, mode: r.mode, modeTexte: MODES[r.mode], surfaces: r.surfaces, cycle: r.cycle, divergence: r.divergence ?? null, arbitrage: r.arbitrage ?? null,
      decision: r.decision, attendu: r.attendu, hypotheses: src.hypotheses || [], residuel: src.residuel ?? null,
      preuves: { ci: src.preuve_ci ?? null, deploiement: src.preuve_deploiement ?? null, production: src.preuve_production ?? null, occasions: src.occasions ?? null },
      impact: { composants: r.composants, instructions: r.instructions, tests: r.tests.scripts, banc: r.tests.banc },
      exemples: r.tests.banc.map((b) => banc.get(b)).filter(Boolean),
      decisions: (cov?.decisions || []).filter((d) => d.registre.includes(r.id)).map((d) => d.id),
      volumes: volumes(r.regle), empreinte: r.empreinte,
    };
  });
  return {
    genere_le: new Date().toISOString(), md, mesures: m ? { mesure_le: m.mesure_le, go: m.go, flux: m.flux, trous: m.trous } : null,
    regles, decisions: cov?.decisions || [], attendus: DECISIONS_ATTENDUES,
    remontees: (rm?.blocs || []).map((b) => ({ id: b.id, titre: b.titre, objet: b.champs.objet, type: b.champs.type, regle: b.champs.regle, statut: b.champs.statut, action: b.champs.action })),
    echantillon: ech,
  };
}

const PAGE = (json) => `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>SNY — cockpit éditorial (interne)</title>
<style>
body{font:14px/1.45 system-ui,sans-serif;margin:0;color:#1d1d1f;background:#fafafa}header{background:#1d1d1f;color:#fff;padding:12px 24px}header b{color:#E63946}
nav{display:flex;gap:4px;padding:8px 24px;background:#fff;border-bottom:1px solid #ddd;position:sticky;top:0}nav button{border:0;background:none;padding:6px 10px;cursor:pointer;border-radius:4px}nav button.on{background:#457B9D;color:#fff}
main{max-width:1150px;margin:16px auto;padding:0 24px}section{display:none}section.on{display:block}table{border-collapse:collapse;width:100%;background:#fff}td,th{border-bottom:1px solid #e5e5e5;padding:5px 8px;text-align:left;vertical-align:top}
.carte{background:#fff;border:1px solid #ddd;border-radius:6px;padding:12px 16px;margin:10px 0}.pastille{display:inline-block;padding:1px 7px;border-radius:9px;font-size:12px;background:#eee;margin-right:4px}
.ouverte{background:#fde2e4}.ok{background:#d8f3dc}.hyp{background:#fff3cd}textarea{width:100%;height:150px;font:12px monospace}pre{white-space:pre-wrap;background:#fff;border:1px solid #ddd;padding:12px}
small{color:#666}select,input{padding:4px}</style>
<header><b>SNY</b> · cockpit de gouvernance et d’exécution — <small style="color:#bbb">interne, généré localement, jamais publié</small></header>
<nav id="nav"></nav><main id="main"></main>
<script id="d" type="application/json">${json}</script>
<script>
const D = JSON.parse(document.getElementById('d').textContent);
const e = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nm = (x) => (x == null ? '<span class="pastille">n/m</span>' : e(x));
const S = {};
// Rendu minimal du rapport (titres, listes, tableaux, gras) : le markdown brut rendait l'entonnoir illisible. Le bloc JSON des mesures n'est pas affiché.
const gras = (s) => e(s).split('**').map((x, i) => (i % 2 ? '<b>' + x + '</b>' : x.split('*').join(''))).join('');
const tableau = (rows) => '<table>' + rows.map((r, i) => '<tr>' + r.map((c) => (i ? '<td>' : '<th>') + gras(c.trim()) + (i ? '</td>' : '</th>')).join('') + '</tr>').join('') + '</table>';
const rendu = (t) => { const out = []; let tab = null, saute = false;
  for (const l of String(t).split(String.fromCharCode(10))) {
    if (l.startsWith('<details')) { saute = true; continue; } if (saute) { if (l.startsWith('</details')) saute = false; continue; }
    if (l.startsWith('|')) { if (!l.startsWith('|---')) (tab ??= []).push(l.split('|').slice(1, -1)); continue; }
    if (tab) { out.push(tableau(tab)); tab = null; }
    if (l.startsWith('### ')) out.push('<h3>' + gras(l.slice(4)) + '</h3>'); else if (l.startsWith('## ')) out.push('<h2>' + gras(l.slice(3)) + '</h2>');
    else if (l.startsWith('- ')) out.push('<li>' + gras(l.slice(2)) + '</li>'); else if (/[0-9]/.test(l[0] ?? '') && l.includes('. **')) out.push('<p class="carte">' + gras(l) + '</p>'); else if (l.trim()) out.push('<p>' + gras(l) + '</p>');
  }
  if (tab) out.push(tableau(tab)); return out.join(''); };
const MODE = '<div class="carte" style="border-left:4px solid #E63946"><b>Mode d’emploi — revue du lundi (15 à 20 min)</b><ol>'
  + '<li><b>G (en bas de ce rapport)</b> : les décisions qui vous attendent, chacune avec recommandation et conséquences — c’est la seule partie qui exige une réponse.</li>'
  + '<li><b>D</b> : GO échoués et décisions non appliquées (affaire indiquée) — ouvrir le message Telegram correspondant.</li>'
  + '<li><b>E</b> : relire les 5 fiches de l’échantillon sur le site (sens, attribution) ; <b>C</b> : regarder les « faux rejets possibles ».</li>'
  + '<li><b>A</b> : une ligne <b>RÉGRESSION</b> ou un écart du registre = à signaler, rien d’autre à faire.</li></ol>'
  + 'Répondre : écrire la décision (ex. « G3 : confirmé ») dans la conversation de travail ou sur Telegram. Corriger une règle : onglet <b>Règles</b> → « Transmettre une décision » → Copier → coller dans la conversation. « n/m » = non mesurable, jamais zéro.</div>';
S['Rapport du lundi'] = () => MODE + rendu(D.md);
S['Couverture'] = () => {
  const st = [...new Set(D.decisions.map((d) => d.statut))];
  const n = (s) => D.decisions.filter((d) => d.statut === s).length;
  return '<p>' + D.decisions.length + ' décisions (96 du 01/12 + ultérieures). ' + st.map((s) => '<span class="pastille">' + e(s) + ' ' + n(s) + '</span>').join('') + '</p>'
    + '<p>Filtrer : <select id="f"><option value="">tous</option>' + st.map((s) => '<option>' + e(s) + '</option>').join('') + '</select> <input id="q" placeholder="recherche (ID, note…)"></p><table id="t"><tr><th>ID</th><th>Décision</th><th>Règle</th><th>Surfaces</th><th>Mode</th><th>Statut</th><th>Registre</th><th>Note</th></tr>'
    + D.decisions.map((d) => '<tr data-s="' + e(d.statut) + '"><td>' + e(d.id) + '</td><td>' + e(d.decision) + '</td><td>' + e(d.regle) + '/' + e(d.profils.join(',')) + '</td><td>' + e(d.surfaces.join(', ')) + '</td><td>' + e(d.mode) + '</td><td>' + e(d.statut) + '</td><td>' + e(d.registre.join(', ')) + '</td><td><small>' + e(d.note) + '</small></td></tr>').join('') + '</table>';
};
const bloc = (r) => ['### REMONTEE · Décision de doctrine — ' + r.id, '- emetteur : Adrien (cockpit)', '- recu_le : ' + new Date().toISOString().slice(0, 10), '- objet : composant:scripts/referentiel/registre-source.mjs',
  '- observation : Règle ' + r.id + ' (' + r.decision.ref + ') — décision proposée : <écrire ici la décision ou la correction, et un exemple>', '- preuves : docs/referentiel/REGISTRE_REGLES.md', '- type : regle_restrictive_ou_ambigue', '- regle : ' + r.regle, '- action : réévaluer l’entrée ' + r.id + ' (composants, instructions, tests, banc)', '- statut : recue'].join('\\n');
S['Règles'] = () => D.regles.map((r) => '<div class="carte"><h3>' + e(r.id) + ' <span class="pastille">' + e(r.regle) + '/' + e(r.profils.join(',')) + '</span><span class="pastille ' + (r.cycle === 'verifiee' ? 'ok' : 'ouverte') + '">' + e(r.cycle) + '</span>' + (r.arbitrage ? '<span class="pastille hyp">arbitrage ' + e(r.arbitrage) + '</span>' : '') + '</h3>'
  + '<p><b>Décision</b> (' + e(r.decision.ref) + ', ' + e(r.decision.le) + ') : ' + e(r.decision.texte) + '</p><p><b>Comportement attendu</b> : ' + e(r.attendu) + '</p><p><b>Mode</b> : ' + e(r.mode) + ' — <small>' + e(r.modeTexte) + '</small> · <b>Surfaces</b> : ' + e(r.surfaces.join(', ')) + '</p>'
  + (r.hypotheses.length ? '<p><b>Hypothèses d’implémentation / paramètres</b> :</p><ul>' + r.hypotheses.map((h) => '<li><span class="pastille ' + (h.nature === 'hypothese' ? 'hyp' : '') + '">' + e(h.nature) + '</span>' + e(h.quoi) + ' = <b>' + e(h.valeur) + '</b> — <small>' + e(h.effet) + '</small></li>').join('') + '</ul>' : '')
  + (r.exemples.length ? '<p><b>Exemples (banc, cas réels)</b> :</p><ul>' + r.exemples.map((x) => '<li>' + e(x.id) + ' · ' + e(x.cas) + ' — ' + e(x.attente) + '</li>').join('') + '</ul>' : '')
  + (r.residuel ? '<p><b>Résiduel</b> : ' + e(r.residuel) + '</p>' : '')
  + '<p><b>Preuves</b> : CI ' + nm(r.preuves.ci) + ' · déploiement ' + nm(r.preuves.deploiement) + ' · production ' + (r.preuves.production ? e(JSON.stringify(r.preuves.production)) : '<span class="pastille ouverte">aucune occasion réelle contrôlée</span>') + (r.preuves.occasions ? ' · <small>' + e(r.preuves.occasions) + '</small>' : '') + '</p>'
  + '<p><b>Volumes (motifs de la règle ' + e(r.regle) + ', 7 j)</b> : ' + (r.volumes == null ? nm(null) : Object.keys(r.volumes).length ? Object.entries(r.volumes).map(([k, v]) => e(k) + ' ' + e(v)).join(' · ') : 'aucun motif émis') + '</p>'
  + '<details><summary><b>Si cette décision change</b> : ce qu’il faut revoir</summary><ul>' + [...r.impact.composants.map((x) => 'composant ' + x), ...r.impact.instructions.map((x) => 'instruction ' + x), ...r.impact.tests.map((x) => 'test ' + x), ...r.impact.banc.map((x) => 'scénario ' + x), ...r.decisions.map((x) => 'décision liée ' + x)].map((x) => '<li>' + e(x) + '</li>').join('') + '</ul></details>'
  + '<details><summary><b>Transmettre une décision ou une correction</b></summary><textarea>' + e(bloc(r)) + '</textarea><button onclick="navigator.clipboard.writeText(this.previousElementSibling.value)">Copier</button> <small>à envoyer ; entrée par <code>node scripts/remontees.mjs ajouter</code> ; la garde d’empreinte impose la réévaluation</small></details></div>').join('');
S['Décisions attendues'] = () => [...D.attendus].sort((a, b) => a.priorite - b.priorite).map((d) => '<div class="carte"><h3>' + e(d.priorite) + '. ' + e(d.question) + '</h3><p><b>Recommandation</b> : ' + e(d.recommandation) + '</p><p><b>Conséquences</b> : ' + e(d.consequences) + '</p>' + (d.exemples.length ? '<p><b>Exemples</b> : ' + e(d.exemples.join(', ')) + '</p>' : '') + '</div>').join('');
S['Remontées'] = () => '<table><tr><th>ID</th><th>Objet</th><th>Type</th><th>Règle</th><th>Statut</th><th>Action</th></tr>' + D.remontees.map((r) => '<tr><td>' + e(r.id) + '<br><small>' + e(r.titre) + '</small></td><td>' + e(r.objet) + '</td><td>' + e(r.type) + '</td><td>' + e(r.regle) + '</td><td>' + e(r.statut) + '</td><td><small>' + e(r.action) + '</small></td></tr>').join('') + '</table>';
const nav = document.getElementById('nav'), main = document.getElementById('main');
Object.keys(S).forEach((k, i) => { const b = document.createElement('button'); b.textContent = k; b.onclick = () => montrer(k); nav.appendChild(b); const s = document.createElement('section'); s.id = 's' + i; s.innerHTML = S[k](); main.appendChild(s); });
function montrer(k) { [...nav.children].forEach((b, i) => { b.classList.toggle('on', b.textContent === k); main.children[i].classList.toggle('on', b.textContent === k); }); }
montrer('Rapport du lundi');
const f = document.getElementById('f'), q = document.getElementById('q');
const filtre = () => [...document.querySelectorAll('#t tr[data-s]')].forEach((tr) => { tr.style.display = (!f.value || tr.dataset.s === f.value) && (!q.value || tr.textContent.toLowerCase().includes(q.value.toLowerCase())) ? '' : 'none'; });
f.onchange = filtre; q.oninput = filtre;
</script></html>`;

/** Écrit le cockpit. Refusé en CI et hors d'un dossier `.cache/` ignoré par git (données internes). */
export function ecrireCockpit(cible, donnees) {
  if (process.env.CI || !/^\.cache\/[\w.-]+\.html$/.test(cible)) throw new Error('cockpit : chemin .cache/<nom>.html sur le poste de l’éditeur uniquement (jamais en CI)');
  try { execFileSync('git', ['check-ignore', '-q', cible], { cwd: fileURLToPath(RACINE) }); } catch { throw new Error('cockpit refusé : chemin non ignoré par git'); }
  const url = new URL(cible, RACINE);
  mkdirSync(dirname(fileURLToPath(url)), { recursive: true });
  const json = JSON.stringify(donneesCockpit(donnees)).replace(/</g, '\\u003c');
  writeFileSync(url, PAGE(json));
  return `cockpit écrit : ${cible} (ignoré par git, jamais publié) — ouvrir dans un navigateur`;
}
