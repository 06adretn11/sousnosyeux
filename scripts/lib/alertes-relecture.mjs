// scripts/lib/alertes-relecture.mjs — faits validés plus récents que la synthèse d'une fiche. Module PUR, ne corrige rien.
// Date de la synthèse = date la plus récente ÉCRITE dans ses propres phrases (« rapporté le 11 octobre 2026 »). Aucune date écrite → « inconnue », dit tel quel.
// Quatre dates séparées : fait · source · dernière relecture (dossier.verifie_le) · dernier changement substantiel. Une date absente reste null (ND) ;
// ni la date du build ni celle du commit ne remplace une relecture.
import { estParisIntraMuros } from './pages-editoriales.mjs';

const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** Dernière date complète (jour, mois, année) écrite en français dans un texte ; null si aucune. */
export function derniereDateEcrite(texte) {
  const t = String(texte ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const ds = [...t.matchAll(/\b(\d{1,2})(?:er)?\s+([a-z]+)\s+(\d{4})\b/g)]
    .filter((m) => MOIS.includes(m[2])).map((m) => `${m[3]}-${String(MOIS.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`);
  return ds.sort().pop() ?? null;
}

const ACTES = new Set(['decision', 'appel', 'renvoi', 'mise_en_examen', 'audience', 'requisitions']);

/**
 * @param {{ c: object, dossier: object|null, evenements?: object[], dossiersLies?: string[], hub?: string|null, change_le?: string|null }} o
 * @returns {null | object} null si aucun fait validé n'est postérieur à la synthèse
 */
export function alerteRelecture({ c, dossier, evenements = [], dossiersLies = [], hub = null, change_le = null }) {
  if (!dossier) return null;
  const synthese = derniereDateEcrite(JSON.stringify([dossier.situation ?? null, dossier.synthese ?? null, dossier.etat_actuel ?? null]));
  const faits = [
    ...evenements.map((e) => ({ libelle: e.libelle, type: e.type, fait_le: e.date ?? null, source: e.source ?? null })),
    // Le déroulé porte déjà certains actes que la synthèse, rédigée avant, ne reprend pas.
    ...(dossier.deroule ?? []).filter((e) => ACTES.has(e.type)).map((e) => ({ libelle: e.texte, type: e.type, fait_le: e.date_nature === 'evenement' && JOUR.test(e.date ?? '') ? e.date : null, source: e.source ?? null })),
  ].map((f) => ({ ...f, source_le: f.source?.publie_le ?? null, media: f.source?.media ?? null, url: f.source?.url ?? null }));
  // Sans date de synthèse, seuls les événements validés comptent : on signale l'impossibilité de comparer, on n'invente pas d'écart.
  const recents = synthese ? faits.filter((f) => (f.fait_le ?? f.source_le ?? '') > synthese) : [];
  if (synthese ? !recents.length : !evenements.length) return null;
  const vus = new Set();
  const liste = (synthese ? recents : faits.slice(0, evenements.length))
    .filter((f) => { const k = `${f.fait_le ?? f.source_le}|${f.url}|${f.libelle}`; return vus.has(k) ? false : vus.add(k); })
    .sort((a, b) => String(b.fait_le ?? b.source_le ?? '').localeCompare(String(a.fait_le ?? a.source_le ?? '')))
    .map(({ libelle, type, fait_le, source_le, media, url }) => ({ libelle, type, fait_le, source_le, media, url }));
  const id = c.case_id.toLowerCase();
  return {
    case_id: c.case_id, etablissement: c.etablissement, motif: synthese ? 'FAIT_POSTERIEUR_A_LA_SYNTHESE' : 'SYNTHESE_SANS_DATE',
    synthese_le: synthese, relu_le: dossier.verifie_le ?? null, change_le,
    faits: liste,
    pages: [`/affaires/${id}/`, `/#affaire-${id}`, ...(hub ? [hub] : []), ...dossiersLies, ...(estParisIntraMuros(c) ? ['/territoires/paris/'] : [])],
  };
}
