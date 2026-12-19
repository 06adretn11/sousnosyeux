// scripts/lib/veille-sujets.mjs — RELANCE DES RÉACTIONS d'un sujet éditorial après GO rédaction (NO GO du 19/12/2026).
//
// Pourquoi : les réactions CNAPE/UNICEF/GEPSo (18/12) et UNICEF (9/12) à la loi « protection des enfants » n'ont pas été vues :
//   (1) aucune recherche n'était relancée entre le GO rédaction et la relecture ;
//   (2) les sites des organisations n'étaient pas lus (seuls les médias et Instagram l'étaient).
// Ce module PROPOSE des documents à lire. Il n'écrit jamais dans un brouillon, ne publie rien, n'appelle aucune base.
// Toutes les lectures réseau sont injectées (rechercher, lireRss) : testable sans réseau.

export const VEILLE_SUJETS_VERSION = 'veille-sujets-0.1.0';

/** minuscules, sans accents, apostrophes unifiées. */
export const normaliser = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[\u2019\u2018`]/g, "'").toLowerCase();

export const MEDIAS_EXCLUS = /(^|\.)(mediapart\.fr|liberation\.fr)$/i;
const ISO_JOUR =/^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z0-9][a-z0-9-]{2,79}$/;

/** Valide le fichier des sujets. Échoue FERMÉ : toute entrée invalide lève une erreur (rien n'est relancé à moitié). */
export function chargerSujets(texte) {
  let brut;
  try { brut = JSON.parse(texte); } catch { throw new Error('sujets-suivis : JSON illisible'); }
  if (!brut || !Array.isArray(brut.sujets)) throw new Error('sujets-suivis : tableau « sujets » absent');
  const vus = new Set();
  return brut.sujets.map((s, i) => {
    const ou = `sujets[${i}]`;
    if (!s || typeof s !== 'object') throw new Error(`${ou} : entrée invalide`);
    if (!ID.test(String(s.id || ''))) throw new Error(`${ou} : id invalide`);
    if (vus.has(s.id)) throw new Error(`${ou} : id en double (${s.id})`);
    vus.add(s.id);
    if (!ISO_JOUR.test(String(s.depuis || '')) || Number.isNaN(Date.parse(s.depuis))) throw new Error(`${ou} : « depuis » doit être AAAA-MM-JJ`);
    const liste = (k, max, long) => {
      const v = s[k];
      if (!Array.isArray(v) || v.length === 0 || v.length > max) throw new Error(`${ou} : « ${k} » doit être une liste de 1 à ${max} éléments`);
      for (const x of v) if (typeof x !== 'string' || !x.trim() || x.length > long) throw new Error(`${ou} : « ${k} » contient un élément invalide`);
      return v.map((x) => x.trim());
    };
    const requetes = liste('requetes', 12, 120);
    if (requetes.some((q) => /["«»]/.test(q))) throw new Error(`${ou} : requêtes sans guillemets (Bing Actualités les rend trop étroites)`);
    if (typeof s.brouillon_prefixe !== 'string' || !/^docs\/editorial\/brouillons\/[a-z0-9-]+$/.test(s.brouillon_prefixe)) {
      throw new Error(`${ou} : « brouillon_prefixe » doit désigner docs/editorial/brouillons/<nom>-`);
    }
    return { id: s.id, intitule: String(s.intitule || s.id), depuis: s.depuis, brouillon_prefixe: s.brouillon_prefixe,
      motifs: liste('motifs', 30, 80).map(normaliser), requetes, organismes: liste('organismes', 40, 80) };
  });
}

/** URL comparable : sans fragment, sans paramètres de pistage, sans barre finale, hôte sans www. */
export function canon(u) {
  try {
    const x = new URL(String(u).trim());
    if (!/^https?:$/.test(x.protocol)) return null;
    x.hash = '';
    for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid|xtor|at_)/i.test(k)) x.searchParams.delete(k);
    x.hostname = x.hostname.replace(/^www\./, '').toLowerCase();
    x.protocol = 'https:';
    return x.toString().replace(/\/$/, '');
  } catch { return null; }
}

/** Toutes les URL citées par un brouillon (corps et en-tête), canonisées. */
export function urlsCitees(texte) {
  const out = new Set();
  for (const m of String(texte || '').matchAll(/https?:\/\/[^\s)<>\]"'`]+/g)) {
    const c = canon(m[0].replace(/[.,;:!?»]+$/, ''));
    if (c) out.add(c);
  }
  return out;
}

/** Un document trouvé est-il une proposition ? Retourne { retenu, motif } — motif explique toujours l'écart. */
export function examiner(doc, sujet, cites) {
  const c = canon(doc?.url);
  if (!c || !c.startsWith('https://')) return { retenu: false, motif: 'URL_INVALIDE' };
  if (cites.has(c)) return { retenu: false, motif: 'DEJA_CITE' };
  // Principe éditorial : articles payants jamais cités (Mediapart, Libération).
  if (MEDIAS_EXCLUS.test(new URL(c).hostname)) return { retenu: false, motif: 'MEDIA_EXCLU' };
  const d = doc.publie_le ? String(doc.publie_le).slice(0, 10) : null;
  if (!d || !ISO_JOUR.test(d)) return { retenu: false, motif: 'DATE_INCONNUE' };
  if (d < sujet.depuis) return { retenu: false, motif: 'HORS_FENETRE' };
  const texte = normaliser(`${doc.titre || ''} ${doc.extrait || ''}`);
  const motif = sujet.motifs.find((m) => texte.includes(m));
  if (!motif) return { retenu: false, motif: 'HORS_SUJET' };
  return { retenu: true, motif: `MOTIF:${motif}` };
}

/**
 * Relance un sujet. Ports injectés :
 *   rechercher(q)  → [{ titre, url, extrait, media, published }]   (ex. rechercherBing de preuve-claim.mjs)
 *   lireRss(url)   → { ok, items:[{ url, titre, publie_le }], motif? } (ex. lireFlux de sources-suivies.mjs)
 * registre : { organismes:[{ id, nom, suivi:{ pages:[{ url, rss? }] } }] }
 */
export async function relancerSujet({ sujet, brouillonTexte, registre, rechercher, lireRss }) {
  const cites = urlsCitees(brouillonTexte);
  const parId = new Map((registre?.organismes || []).map((o) => [o.id, o]));
  const res = { sujet: sujet.id, depuis: sujet.depuis, propositions: [], ecartes: {}, incidents: [], a_lire_a_la_main: [], inconnus: [] };
  const vus = new Set();
  const verser = (doc, origine) => {
    const c = canon(doc?.url);
    if (c && vus.has(c)) return;
    if (c) vus.add(c);
    const e = examiner(doc, sujet, cites);
    if (!e.retenu) { res.ecartes[e.motif] = (res.ecartes[e.motif] || 0) + 1; return; }
    res.propositions.push({ url: c, titre: String(doc.titre || '').slice(0, 200), media: doc.media || null,
      publie_le: String(doc.publie_le).slice(0, 10), origine, retenu_par: e.motif });
  };

  for (const id of sujet.organismes) {
    const o = parId.get(id);
    if (!o) { res.inconnus.push(id); continue; }
    const flux = (o.suivi?.pages || []).map((p) => p.rss).filter(Boolean);
    // Sans flux : la page d'index du registre (sinon le site) est à lire à la main — les liens d'index ne portent pas de date fiable.
    if (!flux.length) { res.a_lire_a_la_main.push({ id, nom: o.nom, url: (o.suivi?.pages || []).find((p) => p.type === 'index')?.url || o.url_site || null }); continue; }
    for (const f of flux) {
      let r;
      try { r = await lireRss(f); } catch (e) { r = { ok: false, motif: String(e?.message || e).slice(0, 80) }; }
      if (!r?.ok) { res.incidents.push({ origine: `flux:${id}`, motif: r?.motif || 'ILLISIBLE' }); continue; }
      // Un flux lisible mais PÉRIMÉ (aucune entrée dans la fenêtre) ne prouve rien : cas réel du flux CNCDH (dernière entrée 2025,
      // avis du 10/11/2026 absent). Incident, jamais « aucune réaction ».
      const recente = (r.items || []).map((it) => String(it.publie_le || '').slice(0, 10)).filter((d) => ISO_JOUR.test(d)).sort().pop();
      if (!recente || recente < sujet.depuis) res.incidents.push({ origine: `flux:${id}`, motif: `FLUX_PERIME (dernière entrée ${recente || 'non datée'})` });
      for (const it of r.items || []) verser({ ...it, media: o.nom }, `flux:${id}`);
    }
  }
  for (const q of sujet.requetes) {
    let items;
    try { items = await rechercher(q); } catch (e) { res.incidents.push({ origine: `recherche:${q}`, motif: String(e?.message || e).slice(0, 80) }); continue; }
    for (const it of items || []) verser({ url: it.url, titre: it.titre, extrait: it.extrait, media: it.media, publie_le: it.published }, `recherche:${q}`);
  }
  res.propositions.sort((a, b) => b.publie_le.localeCompare(a.publie_le) || a.url.localeCompare(b.url));
  return res;
}

/** Rapport lisible. Ne dit jamais « aucune réaction » s'il y a eu un incident ou une source à lire à la main. */
export function rapportRelance(r) {
  const l = [`Relance des réactions — sujet ${r.sujet} (depuis le ${r.depuis})`, ''];
  if (r.propositions.length) {
    l.push(`${r.propositions.length} document(s) à LIRE avant toute mention (rien n'est ajouté au brouillon) :`);
    for (const p of r.propositions) l.push(`  - ${p.publie_le} · ${p.media || 'média ?'} · ${p.titre}\n    ${p.url}  [${p.origine}]`);
  } else l.push('Aucun document nouveau retenu par les motifs.');
  const ec = Object.entries(r.ecartes).map(([k, v]) => `${k} ${v}`).join(' · ');
  if (ec) l.push('', `Écartés : ${ec}`);
  if (r.a_lire_a_la_main.length) l.push('', 'Sans flux lisible — à lire à la main :', ...r.a_lire_a_la_main.map((o) => `  - ${o.nom}${o.url ? ` (${o.url})` : ''}`));
  if (r.incidents.length) l.push('', 'Incidents (ce n\'est PAS « aucune réaction ») :', ...r.incidents.map((i) => `  - ${i.origine} : ${i.motif}`));
  if (r.inconnus.length) l.push('', `Organismes absents du registre : ${r.inconnus.join(', ')}`);
  const complet = !r.incidents.length && !r.a_lire_a_la_main.length && !r.inconnus.length;
  l.push('', complet ? 'Couverture : complète.' : 'Couverture : PARTIELLE — conclure « pas de réaction » est interdit.');
  return l.join('\n');
}
