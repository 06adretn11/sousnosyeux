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
// Statut explicite, jamais de vert sans lecture réelle. Chaque échec affiche un code et la sortie est non nulle :
//   GSC_SECRET_ABSENT (2) · GSC_JSON_INVALIDE (3) · GSC_CHAMPS_MANQUANTS (3) · GSC_CLE_PRIVEE_ILLISIBLE (3)
//   GSC_AUTH_REFUSEE (4) · GSC_AUCUNE_PROPRIETE (5) · GSC_ERREUR_API (6, une section au moins a échoué)
// Propriété : GSC_PROPERTY si fournie ; sinon celle à laquelle le compte a accès (préférence sc-domain:, puis https://sousnosyeux.org/).
// =====================================================================
import { createSign, createPrivateKey } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { construireReferentiel, carteDemande, formaterCarte, ventilerPages, ventilerIntentions, formaterVentilation } from './lib/carte-demande.mjs';

const SITEMAP = 'https://sousnosyeux.org/sitemap.xml';
const CANDIDATES = ['sc-domain:sousnosyeux.org', 'https://sousnosyeux.org/'];
const lignes = [];
const dire = (s = '') => { lignes.push(s); console.log(s); };
const fin = (code) => { if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lignes.join('\n') + '\n'); process.exit(code); };
const echec = (code, statut, texte) => { dire(`**ÉCHEC ${statut}** : ${texte}`); console.log(`::error title=${statut}::${texte}`); fin(code); };

dire('## Mesure SEO SNY (Search Console, lecture seule)');

// 1. Secret : présence, puis format. Seules des CATÉGORIES sont affichées, jamais un fragment du contenu.
const initial = process.env.GSC_SERVICE_ACCOUNT_JSON ?? '';
// Enveloppes fréquentes d'un collage ou d'un pipe PowerShell : BOM, octets NUL (UTF-16), espaces.
const brut = initial.replace(/\u0000/g, '').replace(/^[\uFEFF\s]+/, '').trim();
if (!brut) echec(2, 'GSC_SECRET_ABSENT', 'variable GSC_SERVICE_ACCOUNT_JSON vide dans le job (secret de dépôt absent, mal nommé, ou run antérieur à sa création).');
// Catégorie du 1er caractère reçu (jamais sa valeur s'il est alphanumérique : il pourrait appartenir à la clé).
const c0 = initial.codePointAt(0) ?? 0;
const premier = c0 === 0x7b ? '« { »' : c0 === 0xfeff ? 'BOM U+FEFF' : c0 === 0xfffe || c0 === 0 ? 'UTF-16' : c0 === 0x22 ? 'guillemet « " »' : c0 === 0x27 ? 'apostrophe' : /\s/.test(String.fromCodePoint(c0)) ? 'espace' : /[A-Za-z0-9]/.test(String.fromCodePoint(c0)) ? 'alphanumérique (base64 ?)' : `ponctuation U+${c0.toString(16).toUpperCase().padStart(4, '0')}`;
let sa = null; let forme = 'json';
try { sa = JSON.parse(brut); } catch { /* essais suivants */ }
if (typeof sa === 'string') { forme = 'json-doublement-encodé'; try { sa = JSON.parse(sa); } catch { sa = null; } }
if (sa === null && /^[A-Za-z0-9+/=_\s-]+$/.test(brut)) { forme = 'base64'; try { sa = JSON.parse(Buffer.from(brut, 'base64').toString('utf8')); } catch { sa = null; } }
// Dernier recours : un objet JSON entouré d'autre chose (apostrophes, guillemets, texte collé avant ou après).
if ((!sa || typeof sa !== 'object') && brut.includes('{') && brut.lastIndexOf('}') > brut.indexOf('{')) {
  forme = 'json-entouré'; try { sa = JSON.parse(brut.slice(brut.indexOf('{'), brut.lastIndexOf('}') + 1)); } catch { sa = null; }
}
// Contenu collé SANS la première ligne « { » ni la dernière « } » (sélection des lignes intérieures du fichier).
if ((!sa || typeof sa !== 'object') && !brut.includes('{') && /^"type"\s*:/.test(brut)) {
  forme = 'json-sans-accolades'; try { sa = JSON.parse(`{${brut.replace(/,\s*$/, '')}}`); } catch { sa = null; }
}
if (!sa || typeof sa !== 'object') echec(3, 'GSC_JSON_INVALIDE', `contenu non lisible comme la clé JSON d'un compte de service (longueur ${initial.length}, 1er caractère : ${premier}, accolades : ${brut.includes("{") ? "présentes" : "absentes"}, champ "private_key" : ${brut.includes("\"private_key\"") ? "présent" : "absent"}). Recoller le fichier .json téléchargé tel quel.`);
const manquants = ['type', 'client_email', 'private_key'].filter((k) => !sa[k]);
if (manquants.length) echec(3, 'GSC_CHAMPS_MANQUANTS', `champs absents de la clé : ${manquants.join(', ')} (est-ce bien la clé d'un compte de service ?).`);
if (sa.type !== 'service_account') echec(3, 'GSC_CHAMPS_MANQUANTS', `type « ${sa.type} » au lieu de « service_account ».`);
const cle = String(sa.private_key).replace(/\\n/g, '\n');
try { createPrivateKey(cle); } catch { echec(3, 'GSC_CLE_PRIVEE_ILLISIBLE', 'private_key présente mais pas au format PEM (clé tronquée ou retours à la ligne perdus au collage).'); }
dire(`- Secret : lu (${forme}), champs attendus présents.`);
if (forme !== 'json') console.log(`::warning title=GSC_SECRET_A_RECOLLER::secret lu après réparation (${forme}) ; recoller le fichier .json complet pour supprimer cet avertissement.`);

// 2. Authentification.
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const maintenant = Math.floor(Date.now() / 1000);
const corps = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/webmasters.readonly', aud: 'https://oauth2.googleapis.com/token', iat: maintenant, exp: maintenant + 3600 })}`;
const jwt = `${corps}.${createSign('RSA-SHA256').update(corps).sign(cle, 'base64url')}`;
const rt = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
const rj = await rt.json().catch(() => ({}));
const jeton = rj.access_token;
if (!jeton) echec(4, 'GSC_AUTH_REFUSEE', `Google refuse le jeton (HTTP ${rt.status}, ${rj.error || 'sans code'}). invalid_grant = clé révoquée ou supprimée, ou horloge ; unauthorized_client = compte désactivé.`);
dire('- Authentification : jeton obtenu (portée webmasters.readonly).');

const api = async (url, body) => {
  const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${jeton}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`HTTP ${r.status} ${j.error?.status || ''} ${(j.error?.message || '').slice(0, 160)}`.trim());
  return j;
};

// 3. Propriété : celles réellement accessibles au compte (URL publiques du site, sans donnée personnelle).
let accessibles;
try { accessibles = (await api('https://www.googleapis.com/webmasters/v3/sites')).siteEntry || []; }
catch (e) { echec(6, 'GSC_ERREUR_API', `liste des propriétés illisible : ${e.message} (API Search Console activée dans le projet du compte ?).`); }
dire(`- Propriétés accessibles au compte : ${accessibles.length ? accessibles.map((s) => `${s.siteUrl} (${s.permissionLevel})`).join(' ; ') : 'aucune'}`);
const lisibles = accessibles.filter((s) => s.permissionLevel !== 'siteUnverifiedUser').map((s) => s.siteUrl);
const PROPRIETE = process.env.GSC_PROPERTY || CANDIDATES.find((c) => lisibles.includes(c)) || lisibles.find((u) => u.includes('sousnosyeux.org'));
if (!PROPRIETE || !lisibles.includes(PROPRIETE)) echec(5, 'GSC_AUCUNE_PROPRIETE', `le compte de service n'a accès à aucune propriété sousnosyeux.org vérifiée${process.env.GSC_PROPERTY ? ` (GSC_PROPERTY=${process.env.GSC_PROPERTY} non accessible)` : ''}. L'ajouter dans GSC > Paramètres > Utilisateurs.`);
dire(`- Propriété lue : ${PROPRIETE}`);
let erreurs = 0;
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
} catch (e) { erreurs++; dire(`- **Performances en erreur (GSC_ERREUR_API)** : ${e.message}`); }

// Carte de la demande (décision du 14/12/2026) : segments et décomptes seulement, jamais une requête (lib/carte-demande.mjs).
// Informative : son échec n'invalide pas la lecture GSC (avertissement, pas d'erreur bloquante).
try {
  const cases = JSON.parse(readFileSync(new URL('../../data/cases.json', import.meta.url), 'utf8')).cases;
  const ref = construireReferentiel(cases);
  for (const ligne of formaterCarte(carteDemande(await periode(FIN, 28, ['query', 'page']), ref))) dire(ligne);
  const [pages, avant, requetes] = [await periode(FIN, 28, ['page']), await periode(FIN + 28, 28, ['page']), await periode(FIN, 28, ['query'])];
  for (const ligne of formaterVentilation(ventilerPages(pages, avant), ventilerIntentions(requetes, ref))) dire(ligne);
} catch (e) { dire(`- Carte de la demande indisponible : ${String(e.message).slice(0, 120)}`); console.log('::warning title=CARTE_DEMANDE::carte de la demande non calculée'); }

try {
  const sm = (await api(`${site}/sitemaps`)).sitemap || [];
  dire(`- Sitemaps déclarés : ${sm.length ? sm.map((s) => `${s.path} (dernier téléchargement ${s.lastDownloaded?.slice(0, 10) || 'jamais'}, erreurs ${s.errors ?? 0})`).join(' ; ') : 'aucun'}`);
} catch (e) { erreurs++; dire(`- **Sitemaps en erreur (GSC_ERREUR_API)** : ${e.message}`); }

try {
  const urls = [...(await (await fetch(SITEMAP)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  const etats = {}; const nonIndexees = [];
  // 22/12/2026 : l'inspection séquentielle (~6 s par URL) dépassait le délai du job à 92 URL
  // (9 min 12 s le 16/12, 9 min 28 s le 17/12, annulée à 10 min le 21/12). 4 inspections en parallèle,
  // bien sous le quota de l'API (600 par minute, 2 000 par jour et par propriété) ; ordre du sitemap conservé.
  const resultats = new Array(urls.length);
  let prochain = 0;
  const ouvrier = async () => {
    while (prochain < urls.length) {
      const i = prochain++;
      const r = await api('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', { inspectionUrl: urls[i], siteUrl: PROPRIETE });
      resultats[i] = r.inspectionResult?.indexStatusResult || {};
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, urls.length) }, ouvrier));
  urls.forEach((u, i) => {
    const s = resultats[i];
    const etat = s.coverageState || 'inconnu';
    etats[etat] = (etats[etat] || 0) + 1;
    if (s.verdict !== 'PASS') nonIndexees.push(`${u.replace('https://sousnosyeux.org', '')} (${etat})`);
  });
  const indexees = urls.length - nonIndexees.length;
  dire(`- **Indexation** : ${indexees}/${urls.length} URL du sitemap indexées (${urls.length ? Math.round((100 * indexees) / urls.length) : 0} %)`);
  for (const [k, v] of Object.entries(etats)) dire(`  - ${k} : ${v}`);
  if (nonIndexees.length) dire(`- Non indexées (20 premières) : ${nonIndexees.slice(0, 20).join(' ; ')}`);
} catch (e) { erreurs++; dire(`- **Inspection d'URL en erreur (GSC_ERREUR_API)** : ${e.message}`); }
if (erreurs) echec(6, "GSC_ERREUR_API", `${erreurs} section(s) sur 3 en erreur ; voir ci-dessus.`);
dire("**SUCCÈS GSC_LECTURE_OK** : performances, sitemaps et indexation lus.");
fin(0);
