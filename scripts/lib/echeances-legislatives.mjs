// scripts/lib/echeances-legislatives.mjs — SUIVI DES ÉCHÉANCES LÉGISLATIVES citées par un texte éditorial (NO GO du 19/12/2026).
// Fonctions PURES : aucune lecture réseau, aucune écriture. Une échéance passée n'a jamais d'issue déduite : elle est « à vérifier ».

export const ECHEANCES_VERSION = 'echeances-legislatives-0.1.0';
export const PROCHE_JOURS = 14;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;
const CERTITUDES = new Set(['officielle', 'annoncee', 'a_verifier']);
const jourOk = (d) => JOUR.test(String(d || '')) && !Number.isNaN(Date.parse(d));
const ecart = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);

/** Valide le fichier. Échoue FERMÉ. */
export function chargerEcheances(texte) {
  let brut;
  try { brut = JSON.parse(texte); } catch { throw new Error('echeances-legislatives : JSON illisible'); }
  if (!Array.isArray(brut?.echeances)) throw new Error('echeances-legislatives : tableau « echeances » absent');
  const vus = new Set();
  return brut.echeances.map((e, i) => {
    const ou = `echeances[${i}]`;
    if (!/^[a-z0-9][a-z0-9-]{2,79}$/.test(String(e?.id || ''))) throw new Error(`${ou} : id invalide`);
    if (vus.has(e.id)) throw new Error(`${ou} : id en double`);
    vus.add(e.id);
    if (!jourOk(e.du)) throw new Error(`${ou} : « du » doit être AAAA-MM-JJ`);
    if (e.au != null && (!jourOk(e.au) || e.au < e.du)) throw new Error(`${ou} : « au » invalide ou antérieur à « du »`);
    if (e.ouverte && e.au != null) throw new Error(`${ou} : une échéance ouverte n'a pas de « au »`);
    if (!CERTITUDES.has(e.certitude)) throw new Error(`${ou} : certitude ∈ officielle | annoncee | a_verifier`);
    if (!/^https:\/\//.test(String(e.source || ''))) throw new Error(`${ou} : source https obligatoire`);
    if (e.issue != null && (typeof e.issue !== 'object' || !e.issue.texte || !/^https:\/\//.test(String(e.issue.source || '')) || !jourOk(e.issue.constatee_le))) {
      throw new Error(`${ou} : issue = { texte, source https, constatee_le AAAA-MM-JJ } ou null`);
    }
    return { ...e, ancres_brouillon: Array.isArray(e.ancres_brouillon) ? e.ancres_brouillon.filter((a) => typeof a === 'string' && a) : [] };
  });
}

/** État d'une échéance au jour donné : close | a_venir | en_cours | passee_a_verifier (+ proche, jours). */
export function classer(e, aujourdhui) {
  if (e.issue) return { etat: 'close', jours: null, proche: false };
  if (aujourdhui < e.du) { const j = ecart(aujourdhui, e.du); return { etat: 'a_venir', jours: j, proche: j <= PROCHE_JOURS }; }
  if (e.ouverte) return { etat: 'en_cours', jours: ecart(e.du, aujourdhui), proche: false };
  const fin = e.au || e.du;
  if (aujourdhui <= fin) return { etat: 'en_cours', jours: ecart(aujourdhui, fin), proche: true };
  return { etat: 'passee_a_verifier', jours: ecart(fin, aujourdhui), proche: false };
}

/**
 * Suivi complet. brouillons : Map(sujet → texte du brouillon courant) — sert à signaler un texte qui cite au futur une échéance passée.
 * Une échéance passée non close dont une ancre figure dans le brouillon ⇒ « brouillon à revoir ».
 */
export function suivre(echeances, aujourdhui, brouillons = new Map()) {
  if (!jourOk(aujourdhui)) throw new Error('date du jour invalide');
  const lignes = echeances.map((e) => {
    const c = classer(e, aujourdhui);
    const texte = brouillons.get(e.sujet) || '';
    const ancres = e.ancres_brouillon.filter((a) => texte.includes(a));
    return { id: e.id, sujet: e.sujet, intitule: e.intitule, du: e.du, au: e.au || null, certitude: e.certitude, source: e.source, ...c,
      brouillon_a_revoir: c.etat === 'passee_a_verifier' && ancres.length > 0, ancres_trouvees: ancres };
  });
  const ordre = { passee_a_verifier: 0, en_cours: 1, a_venir: 2, close: 3 };
  lignes.sort((a, b) => ordre[a.etat] - ordre[b.etat] || a.du.localeCompare(b.du));
  return { aujourdhui, lignes, a_verifier: lignes.filter((l) => l.etat === 'passee_a_verifier').length, a_revoir: lignes.filter((l) => l.brouillon_a_revoir).length };
}

export function rapportEcheances(s) {
  const lib = { passee_a_verifier: 'PASSÉE — à vérifier', en_cours: 'en cours', a_venir: 'à venir', close: 'close' };
  const l = [`Échéances législatives au ${s.aujourdhui}`, ''];
  for (const x of s.lignes) {
    const quand = x.au ? `${x.du} → ${x.au}` : x.du;
    const extra = x.etat === 'a_venir' ? ` (J-${x.jours}${x.proche ? ', PROCHE' : ''})` : x.etat === 'passee_a_verifier' ? ` (depuis ${x.jours} j)` : '';
    l.push(`- [${lib[x.etat]}${extra}] ${quand} · ${x.certitude} · ${x.intitule}`);
    if (x.brouillon_a_revoir) l.push(`    ⚠️ le brouillon « ${x.sujet} » la cite encore (${x.ancres_trouvees.join(', ')}) : texte à revoir`);
  }
  l.push('', `${s.a_verifier} échéance(s) passée(s) à vérifier · ${s.a_revoir} brouillon(s) à revoir. L'issue se renseigne à la main, avec sa source.`);
  return l.join('\n');
}
