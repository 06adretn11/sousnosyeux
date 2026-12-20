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

/** Corps d'un texte éditorial : ce qui suit l'en-tête YAML (l'en-tête n'est jamais servi ni lu par le public). */
export const corpsEditorial = (texte) => {
  const t = String(texte || '').replace(/\r\n/g, '\n');
  if (!t.startsWith('---\n')) return t;
  const fin = t.indexOf('\n---\n', 4);
  return fin < 0 ? t : t.slice(fin + 5);
};

/**
 * Textes suivis par sujet : brouillons de travail ET version PUBLIQUE servie de chaque article rattaché au sujet.
 * Rattachement : l'article publié (data/articles-publies.json) dont le champ `brouillon` commence par le `brouillon_prefixe` du sujet.
 * Seule la version servie (empreinte_go) est lue : les versions historisées ne sont plus en ligne. En-têtes YAML ignorés.
 * @param {object[]} sujets chargerSujets(...)
 * @param {{ brouillons: Map<string, {ref:string, texte:string}[]>, registre?: object[], lirePublie?: (slug:string, empreinte:string)=>string|undefined }} o
 * @returns {Map<string, {origine:string, ref:string, texte:string}[]>}
 */
export function textesSuivis(sujets, { brouillons, registre = [], lirePublie = () => undefined }) {
  const m = new Map();
  for (const s of sujets) {
    const liste = (brouillons.get(s.id) ?? []).map((b) => ({ origine: 'brouillon', ref: b.ref, texte: corpsEditorial(b.texte) }));
    for (const a of registre) {
      if (!String(a?.brouillon || '').startsWith(s.brouillon_prefixe)) continue;
      const texte = lirePublie(a.slug, a.empreinte_go);
      // Échec fermé : un article public rattaché dont la version servie est illisible n'est jamais présumé « sans échéance ».
      if (typeof texte !== 'string') throw new Error(`échéances : version publique ${a.slug}/${a.empreinte_go} illisible`);
      liste.push({ origine: 'public', ref: `/articles/${a.slug}/ (${a.empreinte_go})`, texte: corpsEditorial(texte) });
    }
    m.set(s.id, liste);
  }
  return m;
}

// Textes d'un sujet : une chaîne (ancien format : le brouillon courant) ou une liste [{ origine: 'brouillon'|'public', ref, texte }].
const textesDe = (v) => (typeof v === 'string' ? [{ origine: 'brouillon', ref: 'brouillon', texte: v }] : Array.isArray(v) ? v : []);

/**
 * Suivi complet. textes : Map(sujet → brouillon courant (chaîne) ou liste des textes du sujet : brouillons ET articles publics servis).
 * Une échéance passée non close dont une ancre figure dans un texte ⇒ texte à revoir.
 * DÉDOUBLONNAGE : un seul signal par échéance, quel que soit le nombre de textes qui la citent ; le signal liste ses origines
 * (brouillon, public). Un même texte (même origine et même ref) n'est compté qu'une fois ; un brouillon publié tel quel et sa copie
 * publique sont deux origines d'UN signal, pas deux signaux.
 */
export function suivre(echeances, aujourdhui, textes = new Map()) {
  if (!jourOk(aujourdhui)) throw new Error('date du jour invalide');
  const lignes = echeances.map((e) => {
    const c = classer(e, aujourdhui);
    const vus = new Set();
    const cites = [];
    for (const x of textesDe(textes.get(e.sujet))) {
      const cle = `${x.origine}|${x.ref}`;
      if (vus.has(cle)) continue;
      vus.add(cle);
      const ancres = e.ancres_brouillon.filter((a) => String(x.texte || '').includes(a));
      if (ancres.length) cites.push({ origine: x.origine, ref: x.ref, ancres });
    }
    const passee = c.etat === 'passee_a_verifier';
    const origines = [...new Set(cites.map((x) => x.origine))];
    return { id: e.id, sujet: e.sujet, intitule: e.intitule, du: e.du, au: e.au || null, certitude: e.certitude, source: e.source, ...c,
      a_revoir: passee && cites.length > 0,
      brouillon_a_revoir: passee && origines.includes('brouillon'),
      public_a_revoir: passee && origines.includes('public'),
      textes_a_revoir: passee ? cites : [],
      ancres_trouvees: [...new Set(cites.flatMap((x) => x.ancres))] };
  });
  const ordre = { passee_a_verifier: 0, en_cours: 1, a_venir: 2, close: 3 };
  lignes.sort((a, b) => ordre[a.etat] - ordre[b.etat] || a.du.localeCompare(b.du));
  return { aujourdhui, lignes, a_verifier: lignes.filter((l) => l.etat === 'passee_a_verifier').length,
    a_revoir: lignes.filter((l) => l.a_revoir).length, publics_a_revoir: lignes.filter((l) => l.public_a_revoir).length };
}

export function rapportEcheances(s) {
  const lib = { passee_a_verifier: 'PASSÉE — à vérifier', en_cours: 'en cours', a_venir: 'à venir', close: 'close' };
  const l = [`Échéances législatives au ${s.aujourdhui}`, ''];
  for (const x of s.lignes) {
    const quand = x.au ? `${x.du} → ${x.au}` : x.du;
    const extra = x.etat === 'a_venir' ? ` (J-${x.jours}${x.proche ? ', PROCHE' : ''})` : x.etat === 'passee_a_verifier' ? ` (depuis ${x.jours} j)` : '';
    l.push(`- [${lib[x.etat]}${extra}] ${quand} · ${x.certitude} · ${x.intitule}`);
    if (x.a_revoir) {
      const qui = x.textes_a_revoir.map((t) => `${t.origine === 'public' ? 'article PUBLIC' : 'brouillon'} ${t.ref} (${t.ancres.join(', ')})`).join(' ; ');
      l.push(`    ⚠️ « ${x.sujet} » la cite encore : ${qui} — texte à revoir${x.public_a_revoir ? ' ; la version publique ne change qu’après un nouveau GO sur sa propre empreinte' : ''}`);
    }
  }
  l.push('', `${s.a_verifier} échéance(s) passée(s) à vérifier · ${s.a_revoir} échéance(s) citée(s) par un texte à revoir, dont ${s.publics_a_revoir} par un article public (un signal par échéance). L'issue se renseigne à la main, avec sa source.`);
  return l.join('\n');
}
