#!/usr/bin/env node
// =====================================================================
// scripts/seo/gsc-hebdo.mjs — mesure Search Console hebdomadaire de SNY (LECTURE SEULE, portée webmasters.readonly).
//
//   GSC_SERVICE_ACCOUNT_JSON=… node scripts/seo/gsc-hebdo.mjs     (en CI : job `mesure-seo` de sny-controle.yml)
//
// Compte de service PROPRE à SNY (jamais celui d'un autre projet), ajouté en utilisateur « restreint » de la propriété.
// Rend : clics, impressions, CTR, position — 7 j vs 7 j précédents et 28 j vs 28 j précédents ; pages d'entrée ;
// sitemaps ; couverture d'indexation des URL du sitemap servi (inspection d'URL).
// DÉPÔT PUBLIC → le résumé du job est public : AUCUNE requête de recherche en clair (elles peuvent contenir des noms
// de personnes) ; seulement leur nombre. Les pages sont publiques. Le secret n'est jamais affiché.
// Sans secret : « mesure indisponible », code 0 (un accès manquant n'est pas une panne du contrôle).
// =====================================================================
import { createSign } from 'node:crypto';
import { appendFileSync } from 'node:fs';

const PROPRIETE = process.env.GSC_PROPERTY || 'sc-domain:sousnosyeux.org';
const SITEMAP = 'https://sousnosyeux.org/sitemap.xml';
const lignes = [];
const dire = (s = '') => { lignes.push(s); console.log(s); };
const fin = (code) => { if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lignes.join('\n') + '\n'); process.exit(code); };

dire('## Mesure SEO SNY (Search Console, lecture seule)');
let sa;
try { sa = JSON.parse(process.env.GSC_SERVICE_ACCOUNT_JSON || ''); } catch { sa = null; }
if (!sa?.client_email || !sa?.private_key) { dire('Mesure indisponible : secret GSC_SERVICE_ACCOUNT_JSON absent ou illisible.'); fin(0); }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const maintenant = Math.floor(Date.now() / 1000);
const corps = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/webmasters.readonly', aud: 'https://oauth2.googleapis.com/token', iat: maintenant, exp: maintenant + 3600 })}`;
const jwt = `${corps}.${createSign('RSA-SHA256').update(corps).sign(sa.private_key, 'base64url')}`;
const rt = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
const jeton = (await rt.json().catch(() => ({}))).access_token;
if (!jeton) { dire(`Mesure indisponible : jeton refusé (HTTP ${rt.status}).`); fin(0); }

const api = async (url, body) => {
  const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${jeton}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`HTTP ${r.status} ${j.error?.status || ''}`.trim());
  return j;
};
const site = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(PROPRIETE)}`;
const jour = (d) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
const FIN = 3; // les données GSC arrivent avec ~2-3 jours de retard
const periode = async (debut, n, dimensions = []) => (await api(`${site}/searchAnalytics/query`, { startDate: jour(debut + n - 1), endDate: jour(debut), dimensions, rowLimit: 1000 })).rows || [];
const total = (rows) => { const c = rows.reduce((a, r) => a + r.clicks, 0), i = rows.reduce((a, r) => a + r.impressions, 0); return { c, i, ctr: i ? c / i : 0, pos: i ? rows.reduce((a, r) => a + r.position * r.impressions, 0) / i : null }; };
const fmt = (t) => `${t.c} clics · ${t.i} impressions · CTR ${(t.ctr * 100).toFixed(1)} % · position ${t.pos == null ? '—' : t.pos.toFixed(1)}`;

try {
  for (const n of [7, 28]) {
    const a = total(await periode(FIN, n)), b = total(await periode(FIN + n, n));
    dire(`- **${n} j** (${jour(FIN + n - 1)} → ${jour(FIN)}) : ${fmt(a)}`);
    dire(`- ${n} j précédents : ${fmt(b)}`);
  }
  const pages = (await periode(FIN, 28, ['page'])).sort((x, y) => y.impressions - x.impressions);
  const requetes = await periode(FIN, 28, ['query']);
  const nouvelles = new Set((await periode(FIN, 7, ['query'])).map((r) => r.keys[0]));
  for (const r of await periode(FIN + 7, 21, ['query'])) nouvelles.delete(r.keys[0]);
  dire(`- Requêtes distinctes (28 j) : ${requetes.length} · nouvelles cette semaine : ${nouvelles.size} (non affichées : dépôt public)`);
  dire(`- Pages avec impressions (28 j) : ${pages.length}`);
  for (const p of pages.slice(0, 10)) dire(`  - ${p.keys[0].replace('https://sousnosyeux.org', '')} — ${p.impressions} imp. · ${p.clicks} clics · pos. ${p.position.toFixed(1)}`);
} catch (e) { dire(`- Performances indisponibles : ${e.message}`); }

try {
  const sm = (await api(`${site}/sitemaps`)).sitemap || [];
  dire(`- Sitemaps déclarés : ${sm.length ? sm.map((s) => `${s.path} (dernier téléchargement ${s.lastDownloaded?.slice(0, 10) || 'jamais'}, erreurs ${s.errors ?? 0})`).join(' ; ') : 'aucun'}`);
} catch (e) { dire(`- Sitemaps indisponibles : ${e.message}`); }

try {
  const urls = [...(await (await fetch(SITEMAP)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  const etats = {}; const nonIndexees = [];
  for (const u of urls) {
    const r = await api('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { inspectionUrl: u, siteUrl: PROPRIETE });
    const s = r.inspectionResult?.indexStatusResult || {};
    const etat = s.coverageState || 'inconnu';
    etats[etat] = (etats[etat] || 0) + 1;
    if (s.verdict !== 'PASS') nonIndexees.push(`${u.replace('https://sousnosyeux.org', '')} (${etat})`);
  }
  const indexees = urls.length - nonIndexees.length;
  dire(`- **Indexation** : ${indexees}/${urls.length} URL du sitemap indexées (${urls.length ? Math.round((100 * indexees) / urls.length) : 0} %)`);
  for (const [k, v] of Object.entries(etats)) dire(`  - ${k} : ${v}`);
  if (nonIndexees.length) dire(`- Non indexées (20 premières) : ${nonIndexees.slice(0, 20).join(' ; ')}`);
} catch (e) { dire(`- Inspection d'URL indisponible : ${e.message}`); }
fin(0);
