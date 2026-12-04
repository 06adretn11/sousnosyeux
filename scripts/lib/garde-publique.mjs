// =====================================================================
// scripts/lib/garde-publique.mjs — CORRECTION AU RENDU des décomptes d'enfants ou de victimes (04/12/2026, routine « observe et corrige »)
//
// Règle non négociable : jamais le nombre exact d'enfants (ni un décompte de plaintes ou de victimes). Une fiche approuvée ne se réécrit pas (son empreinte d'approbation
// serait cassée) : la correction est appliquée AU RENDU, comme les relectures — le texte approuvé reste intact en base et dans le dépôt.
//   · dans une CITATION (« … ») : la phrase qui porte le décompte est retirée, remplacée par « […] » (une parole n'est jamais reformulée) ;
//   · dans un texte rédigé : le nombre est retiré (« aux deux plaignantes » → « aux plaignantes ») ou remplacé par « plusieurs ».
// Exception : la composition d'une famille dite par un parent (« J'ai trois filles ») n'est pas un décompte de victimes.
// =====================================================================
import { RE_NOMBRE_ENFANTS } from './fiche-extraction.mjs';

const DATES = /\b\d{1,2}(?:er)?\s+(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\b|\b(?:19|20)\d{2}\b/gi;
const FAMILLE = /(?:j['’]ai|nous avons|on a|il a|elle a)\s+$/i;

/** Premier décompte réel du texte (dates et composition familiale exclues). @returns {{index:number, texte:string}|null} */
export function decompte(texte) {
  const t = String(texte ?? '');
  const masque = t.replace(DATES, (m) => ' '.repeat(m.length));
  let decal = 0;
  while (decal < masque.length) {
    const m = RE_NOMBRE_ENFANTS.exec(masque.slice(decal));
    if (!m) return null;
    const i = decal + m.index;
    if (!FAMILLE.test(t.slice(Math.max(0, i - 20), i))) return { index: i, texte: t.slice(i, i + m[0].length) };
    decal = i + m[0].length;
  }
  return null;
}

const dansCitation = (t, i) => { const o = t.lastIndexOf('«', i), f = t.lastIndexOf('»', i); return o > f; };

/** Texte public sans décompte. Idempotent ; un texte sans décompte est rendu tel quel. */
export function neutraliserDecomptes(texte, { citation = false } = {}) {
  if (typeof texte !== 'string') return texte;
  let t = texte;
  for (let n = 0; n < 5; n++) {
    const d = decompte(t);
    if (!d) return t;
    if (citation || dansCitation(t, d.index)) {
      const debut = Math.max(t.lastIndexOf('. ', d.index) + 1, t.lastIndexOf('«', d.index) + 1, 0);   // phrase entière, jamais un mot isolé
      const finP = [t.indexOf('. ', d.index), t.indexOf('»', d.index)].filter((x) => x >= 0);
      const fin = finP.length ? Math.min(...finP) + (t[Math.min(...finP)] === '.' ? 1 : 0) : t.length;
      t = `${t.slice(0, debut)} […] ${t.slice(fin)}`.replace(/\s+/g, ' ').replace(/« \[…\] »/g, '« […] »').trim();
      continue;
    }
    // Texte rédigé : « les/aux/des/ces/ses deux X » → « les/aux… X » ; sinon le nombre devient « plusieurs ».
    const num = /^(?:une? (?:dizaine|quinzaine|vingtaine|trentaine|quarantaine|cinquantaine)|\d+|[\p{L}]+)\s+(?:de\s+|d['’])?/iu.exec(d.texte)?.[0] ?? '';
    const avant = t.slice(0, d.index);
    const plusieurs = /(?:^|[.!?]\s+)$/.test(avant) ? 'Plusieurs' : 'plusieurs';
    t = /\b(?:les|aux|des|ces|ses|leurs|nos|vos)\s+$/i.test(avant) ? avant + t.slice(d.index + num.length) : `${avant}${plusieurs} ${t.slice(d.index + num.length)}`;
  }
  return t;
}

/** Applique la correction à toutes les chaînes d'un objet (dossier de fiche, parole), sauf adresses et identifiants. */
export function neutraliserObjet(o, cle = '', citation = false) {
  if (typeof o === 'string') return /^(?:url|href|lien|case_id|id|hash|source_url)$/i.test(cle) || /^https?:/.test(o) ? o : neutraliserDecomptes(o, { citation });
  if (Array.isArray(o)) return o.map((x) => neutraliserObjet(x, cle, citation));
  if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, neutraliserObjet(v, k, citation || /^citations?$/i.test(k))]));
  return o;
}
