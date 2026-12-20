#!/usr/bin/env node
// Aperçu HTML LOCAL d'un brouillon d'article, pour la relecture humaine.
//
//   node scripts/apercu-brouillon.mjs docs/editorial/brouillons/<fichier>.md
//
// Écrit .apercus/<fichier>.html (ignoré par git). Rien n'est servi, publié ni envoyé :
// le fichier ne quitte pas le poste. Le bandeau rappelle le statut, l'empreinte calculée
// et le résultat des contrôles, pour que le relecteur sache exactement quel texte il lit.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, relative, basename, sep } from 'node:path';
import { lireBrouillon, controlerBrouillon } from './lib/brouillon-article.mjs';

const RACINE = resolve(import.meta.dirname, '..');
const DOSSIER = resolve(RACINE, 'docs/editorial/brouillons');
const arg = process.argv[2];
if (!arg) { console.error('Usage : node scripts/apercu-brouillon.mjs docs/editorial/brouillons/<fichier>.md'); process.exit(2); }
const chemin = resolve(RACINE, arg);
if (!chemin.startsWith(DOSSIER + sep) || !chemin.endsWith('.md')) { console.error('Refusé : seuls les brouillons de docs/editorial/brouillons/ sont prévisualisables.'); process.exit(2); }

const texte = readFileSync(chemin, 'utf8');
const b = lireBrouillon(texte);
const lireFichier = (p) => { try { return readFileSync(resolve(RACINE, p), 'utf8'); } catch { return null; } };
const anomalies = controlerBrouillon(texte, { lireFichier });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Liens internes : affichés vers le site public pour pouvoir les vérifier ; liens externes : nouvel onglet.
const lien = (href) => (href.startsWith('/') ? `https://sousnosyeux.org${href}` : href);
function enLigne(s) {
  let h = esc(s);
  h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `<a href="${esc(lien(u.replace(/&amp;/g, '&')))}" target="_blank" rel="noopener">${t}</a>`);
  h = h.replace(/(^|[\s(])(https:\/\/[^\s<)]+)/g, (m, a, u) => `${a}<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
  h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  h = h.replace(/`([^`]+)`/g, '<code>$1</code>');
  return h;
}
function versHtml(md) {
  const l = md.split('\n');
  const out = [];
  let i = 0;
  while (i < l.length) {
    const x = l[i];
    if (!x.trim()) { i++; continue; }
    const t = /^(#{1,4}) (.+)$/.exec(x);
    if (t) { out.push(`<h${t[1].length}>${enLigne(t[2])}</h${t[1].length}>`); i++; continue; }
    if (/^\|/.test(x)) {
      const rangs = [];
      while (i < l.length && /^\|/.test(l[i])) { rangs.push(l[i]); i++; }
      const cel = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const tete = cel(rangs[0]);
      const corps = rangs.slice(2).map(cel);
      out.push(`<table><thead><tr>${tete.map((c) => `<th>${enLigne(c)}</th>`).join('')}</tr></thead><tbody>${corps.map((r) => `<tr>${r.map((c) => `<td>${enLigne(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }
    if (/^\s*- /.test(x)) {
      let html = '';
      let prof = -1;
      while (i < l.length && /^\s*- /.test(l[i])) {
        const n = Math.floor(l[i].match(/^\s*/)[0].length / 2);
        if (n > prof) html += '<ul>'.repeat(n - prof);
        else { html += '</li>'; if (n < prof) html += '</ul></li>'.repeat(prof - n); }
        prof = n;
        html += `<li>${enLigne(l[i].replace(/^\s*- /, ''))}`;
        i++;
      }
      html += '</li>' + '</ul></li>'.repeat(prof) + '</ul>';
      out.push(html.replace(/<\/ul><\/li><\/ul>$/, '</ul></ul>'));
      continue;
    }
    const p = [];
    while (i < l.length && l[i].trim() && !/^(#{1,4} |\||\s*- )/.test(l[i])) { p.push(l[i]); i++; }
    out.push(`<p>${enLigne(p.join(' '))}</p>`);
  }
  return out.join('\n');
}

const ok = anomalies.length === 0 && b.empreinteDeclaree === b.empreinteCalculee;
const nbMots = b.corps.split(/\s+/).filter(Boolean).length;
const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>APERÇU NON PUBLIÉ — ${esc(basename(chemin))}</title>
<style>
body{font:17px/1.6 Georgia,'Times New Roman',serif;color:#1d1d1f;background:#faf9f7;margin:0}
.bandeau{position:sticky;top:0;background:${ok ? '#1f3d2b' : '#7a1d1d'};color:#fff;font:13px/1.5 system-ui,sans-serif;padding:10px 20px}
.bandeau code{background:rgba(255,255,255,.15);padding:1px 5px;border-radius:3px}
main{max-width:720px;margin:0 auto;padding:24px 20px 80px}
h1{font-size:30px;line-height:1.25;margin:.6em 0}h2{font-size:23px;margin-top:2em;border-top:3px solid #E63946;padding-top:.5em}h3{font-size:18px;margin-top:1.5em}
table{border-collapse:collapse;width:100%;font-size:15px;margin:1em 0}th,td{border:1px solid #d8d4cc;padding:8px;vertical-align:top;text-align:left}th{background:#efece6}
a{color:#2b5d80}li{margin:.3em 0}code{font-size:.9em}
</style></head><body>
<div class="bandeau"><strong>BROUILLON NON PUBLIÉ — aperçu local de relecture.</strong>
Fichier <code>${esc(relative(RACINE, chemin).split(sep).join('/'))}</code> · version ${esc(b.entete.version ?? '?')} · ${nbMots} mots<br>
Empreinte calculée sur tout le texte : <code>${esc(b.empreinteCalculee)}</code> · déclarée : <code>${esc(b.empreinteDeclaree ?? 'aucune')}</code> ·
contrôles : ${anomalies.length ? esc(anomalies.map((a) => a.code).join(', ')) : 'conformes'}. Le GO vaut pour cette empreinte seulement.</div>
<main>
${versHtml(b.corps)}
</main></body></html>
`;
const dest = resolve(RACINE, '.apercus', basename(chemin).replace(/\.md$/, '.html'));
mkdirSync(resolve(RACINE, '.apercus'), { recursive: true });
writeFileSync(dest, html);
console.log(`Aperçu écrit : ${dest}`);
console.log(`Empreinte calculée : ${b.empreinteCalculee} · contrôles : ${anomalies.length ? anomalies.map((a) => a.code).join(', ') : 'conformes'}`);
