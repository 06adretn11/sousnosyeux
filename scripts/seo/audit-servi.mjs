#!/usr/bin/env node
// =====================================================================
// scripts/seo/audit-servi.mjs — audit SEO technique du site SERVI (lecture seule, aucune écriture, aucun secret).
//
//   node scripts/seo/audit-servi.mjs            résumé lisible + JSON (dernière ligne) des pages du sitemap servi
//   node scripts/seo/audit-servi.mjs --json     JSON seul
//
// Utilisé chaque lundi par la sous-routine Growth & SEO (docs/seo/PILOTAGE_SEO.md) pour comparer semaine à semaine.
// Réutilise la règle d'indexabilité du build (scripts/lib/sitemap.mjs → analyserPage) : une page servie qui la viole est un défaut.
// Mesure : statut HTTP, indexabilité, title/description (présence, longueur, doublons), H1, Open Graph, JSON-LD,
// liens internes entrants (pages du sitemap qui pointent vers la page), profondeur en clics depuis l'accueil, pages orphelines.
// =====================================================================
import { analyserPage, SITE, SITEMAP_URL } from '../lib/sitemap.mjs';

const JSON_SEUL = process.argv.includes('--json');
const UA = 'sny-audit-seo/1.0 (+https://sousnosyeux.org/le-projet/)';
const get = async (url) => {
  const r = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(20000) });
  return { status: r.status, location: r.headers.get('location'), html: r.status === 200 ? await r.text() : '' };
};
// Valeur d'attribut entre guillemets du même type (une apostrophe dans une valeur entre "…" ne la coupe pas).
const attr = (tag, nom) => (tag.match(new RegExp(`\\b${nom}\\s*=\\s*(["'])(.*?)\\1`, 'i')) || [])[2] ?? null;
const meta = (html, cle, val) => {
  for (const t of html.match(/<meta\b[^>]*>/gi) || []) if ((attr(t, cle) || '').toLowerCase() === val) return attr(t, 'content');
  return null;
};
const texte = (s) => s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const normaliser = (href, base) => {
  try {
    const u = new URL(href, base);
    if (u.origin !== SITE) return null;
    u.hash = ''; u.search = '';
    if (!/\.[a-z0-9]+$/i.test(u.pathname) && !u.pathname.endsWith('/')) u.pathname += '/';
    return u.href;
  } catch { return null; }
};

const plan = await get(SITEMAP_URL);
if (plan.status !== 200) { console.error(`sitemap servi : HTTP ${plan.status}`); process.exit(1); }
const urls = [...(await (await fetch(SITEMAP_URL, { headers: { 'user-agent': UA } })).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

const pages = new Map();
for (const url of urls) {
  const r = await get(url);
  const h = r.html;
  const title = (h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim() ?? null;
  const liens = new Set();
  for (const m of h.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["']/gi)) { const n = normaliser(m[1], url); if (n && n !== url) liens.add(n); }
  pages.set(url, {
    url, status: r.status, location: r.location,
    indexable: r.status === 200 ? analyserPage(new URL(url).pathname, h) : { inclus: false, raison: `http-${r.status}` },
    title, titleLen: title?.length ?? 0,
    description: meta(h, 'name', 'description'),
    h1: (h.match(/<h1\b/gi) || []).length,
    ogTitle: !!meta(h, 'property', 'og:title'), ogImage: !!meta(h, 'property', 'og:image'),
    jsonld: (h.match(/<script[^>]*application\/ld\+json/gi) || []).length,
    mots: h ? texte((h.match(/<body[\s\S]*<\/body>/i) || [h])[0]).split(' ').length : 0,
    liens,
  });
}

// Liens entrants et profondeur (BFS depuis l'accueil, sur le graphe des pages du sitemap).
const entrants = new Map(urls.map((u) => [u, 0]));
for (const p of pages.values()) for (const l of p.liens) if (entrants.has(l)) entrants.set(l, entrants.get(l) + 1);
const prof = new Map([[`${SITE}/`, 0]]); const file = [`${SITE}/`];
while (file.length) { const u = file.shift(); for (const l of pages.get(u)?.liens ?? []) if (pages.has(l) && !prof.has(l)) { prof.set(l, prof.get(u) + 1); file.push(l); } }
const horsSitemap = [...new Set([...pages.values()].flatMap((p) => [...p.liens]).filter((l) => !pages.has(l) && !/\.[a-z0-9]+$/i.test(new URL(l).pathname)))];

const doublons = (cle) => { const c = new Map(); for (const p of pages.values()) if (p[cle]) c.set(p[cle], (c.get(p[cle]) || 0) + 1); return [...c.values()].filter((n) => n > 1).reduce((a, n) => a + n, 0); };
const type = (u) => { const p = new URL(u).pathname; return p === '/' ? 'accueil' : p.startsWith('/affaires/') ? 'fiche' : p.startsWith('/territoires/') ? 'hub' : 'page'; };
const L = [...pages.values()].map((p) => ({ ...p, type: type(p.url), entrants: entrants.get(p.url), profondeur: prof.get(p.url) ?? null, liens: p.liens.size }));
const parType = {};
for (const p of L) { const t = (parType[p.type] ||= { n: 0, sansEntrant: 0, profondeurMax: 0, motsMedian: [] }); t.n++; if (!p.entrants) t.sansEntrant++; t.profondeurMax = Math.max(t.profondeurMax, p.profondeur ?? 99); t.motsMedian.push(p.mots); }
for (const t of Object.values(parType)) { const m = t.motsMedian.sort((a, b) => a - b); t.motsMedian = m[Math.floor(m.length / 2)]; }

const resume = {
  date: new Date().toISOString(), site: SITE, urlsSitemap: urls.length,
  http200: L.filter((p) => p.status === 200).length,
  nonIndexables: L.filter((p) => !p.indexable.inclus).map((p) => ({ url: p.url, raison: p.indexable.raison })),
  titleAbsent: L.filter((p) => !p.title).length, titleTropLong: L.filter((p) => p.titleLen > 65).length, titleDoublons: doublons('title'),
  descriptionAbsente: L.filter((p) => !p.description).length, descriptionDoublons: doublons('description'),
  h1Different1: L.filter((p) => p.h1 !== 1).map((p) => p.url),
  sansOgTitle: L.filter((p) => !p.ogTitle).length, sansOgImage: L.filter((p) => !p.ogImage).length, sansJsonLd: L.filter((p) => !p.jsonld).length,
  orphelines: L.filter((p) => !p.entrants && p.type !== 'accueil').map((p) => p.url),
  injoignablesDepuisAccueil: L.filter((p) => p.profondeur === null).map((p) => p.url),
  liensInternesHorsSitemap: horsSitemap,
  parType,
  pages: L.map(({ url, status, type: t, titleLen, description, entrants: e, profondeur, liens, mots, jsonld, ogImage }) => ({ url, status, type: t, titleLen, descriptionLen: description?.length ?? 0, entrants: e, profondeur, liensSortants: liens, mots, jsonld, ogImage })),
};

if (!JSON_SEUL) {
  console.log(`Audit SEO servi — ${resume.date}`);
  console.log(`sitemap : ${resume.urlsSitemap} URL · HTTP 200 : ${resume.http200} · non indexables servies : ${resume.nonIndexables.length}`);
  console.log(`title absent/trop long/doublons : ${resume.titleAbsent}/${resume.titleTropLong}/${resume.titleDoublons} · description absente/doublons : ${resume.descriptionAbsente}/${resume.descriptionDoublons}`);
  console.log(`H1 ≠ 1 : ${resume.h1Different1.length} · sans og:title/og:image/JSON-LD : ${resume.sansOgTitle}/${resume.sansOgImage}/${resume.sansJsonLd}`);
  console.log(`orphelines (0 lien entrant depuis le sitemap) : ${resume.orphelines.length} · injoignables depuis l'accueil : ${resume.injoignablesDepuisAccueil.length} · liens internes hors sitemap : ${horsSitemap.length}`);
  for (const [t, v] of Object.entries(parType)) console.log(`  ${t} : ${v.n} · sans lien entrant ${v.sansEntrant} · profondeur max ${v.profondeurMax} · mots médian ${v.motsMedian}`);
}
console.log(JSON.stringify(resume));
