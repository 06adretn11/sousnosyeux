// scripts/lib/suites-semaine.mjs — « Les suites de la semaine » (/articles/#cette-semaine). Module PUR.
// Rédaction : data/suites-semaine.json. Circuit : 'a_valider' → visible en revue seulement ; 'publie' + go_le → servie.
// Quatre dates distinctes, jamais confondues : fait_le (le fait) · sources[].publie_le (la source) · revue_le (la relecture) · change_le (le changement publié).
// Une correction typographique n'est pas une suite : seule la nature « substantiel » est admise.
import { PAYANT } from './pages-editoriales.mjs';

export const MAX_ITEMS = 3;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;
const jour = (d) => JOUR.test(d ?? '') && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

/** Défauts bloquants d'une édition ; [] si conforme. */
export function defautsEdition(e) {
  const d = [];
  if (!['a_valider', 'publie'].includes(e?.statut)) d.push(`statut inconnu : ${e?.statut}`);
  if (!jour(e?.revue_le)) d.push('revue_le absent ou invalide');
  if (e?.statut === 'publie' && !jour(e.go_le)) d.push('édition publiée sans go_le');
  const items = Array.isArray(e?.items) ? e.items : [];
  if (e?.statut === 'publie' && items.some((x) => x.change_le_provisoire)) d.push('change_le encore provisoire : poser la date de mise en ligne sur la page liée');
  if (!items.length || items.length > MAX_ITEMS) d.push(`${items.length} changement(s) : 1 à ${MAX_ITEMS} attendus`);
  for (const [i, x] of items.entries()) {
    const n = `item ${i + 1}`;
    if (x.nature !== 'substantiel') d.push(`${n} : seule la nature « substantiel » est admise`);
    if (!x.texte?.trim()) d.push(`${n} : texte absent`);
    if (!jour(x.fait_le) || !jour(x.change_le)) d.push(`${n} : fait_le ou change_le invalide`);
    else {
      if (x.change_le < x.fait_le) d.push(`${n} : changement publié avant le fait`);
      if (jour(e?.revue_le) && x.change_le > e.revue_le) d.push(`${n} : changement postérieur à la revue`);
    }
    if (!/^\/(?!\/|brouillons)[^\s]*$/.test(x.lien?.href ?? '') || !x.lien?.libelle) d.push(`${n} : lien interne absent ou invalide`);
    if (!x.sources?.length) d.push(`${n} : aucune source`);
    for (const s of x.sources ?? []) {
      if (!/^https:\/\/\S+$/.test(s.url ?? '') || !s.media || !jour(s.publie_le) || !jour(s.lu_le)) d.push(`${n} : source incomplète (media, url https, publie_le, lu_le)`);
      if (PAYANT.test(s.url ?? '') && s.acces !== 'libre') d.push(`${n} : source d’un titre payant sans accès libre établi`);
    }
  }
  return d;
}

/** Édition à afficher : la plus récente publiée (ou, en revue, la plus récente tout court), changements du plus récent au plus ancien. null si aucune. */
export function editionServie(doc, { brouillon = false } = {}) {
  const e = (doc?.editions ?? []).filter((x) => x.statut === 'publie' || brouillon).sort((a, b) => String(b.revue_le).localeCompare(String(a.revue_le)))[0];
  if (!e) return null;
  const d = defautsEdition(e);
  if (d.length) throw new Error(`[suites-semaine] édition du ${e.revue_le} non conforme : ${d.join(' ; ')}`);
  return { ...e, items: [...e.items].sort((a, b) => b.change_le.localeCompare(a.change_le)) };
}
