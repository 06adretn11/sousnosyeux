// =====================================================================
// scripts/lib/revision-redigee.mjs — RÉVISION RÉDIGÉE d'une fiche APPROUVÉE (GO d'Adrien du 19/12/2026, recette Paris : fiches Vandrezanne et Lamarck).
// Extension de la correction ciblée (lib/corrections-ciblees.mjs, V1) pour ce que la V1 exclut : étapes en double ou mal datées, attribution,
// source non admissible, étape d'enquête ADMINISTRATIVE prise pour l'état judiciaire. Même fichier de matière (data/fiches-enrichissements/<ID>.json,
// clé `revision`), même script (enrichir-fiche.mjs), même dispatch (sny-maj-fiches « enrichir »), même proposition « MISE À JOUR » sur Telegram,
// même clic de l'éditeur. Aucun modèle, aucun nouveau workflow, aucune publication.
//
//   "revision": {
//     "retirer_source":   [{ "url": "https://…", "justification": "…" }],                     // retirée des références secondaires ; refus si une étape
//                                                                                            // ou une position CONSERVÉE en dépend comme source principale
//     "retirer_etapes":   [{ "index": 7, "texte_avant": "<texte exact>", "justification": "…" }],
//     "remplacer_etapes": [{ "index": 4, "texte_avant": "<texte exact>", "etape": { date, date_nature, type, acteur, texte, source, sources_complementaires? },
//                            "justification": "…" }],
//     "retirer_reactions":[{ "index": 0, "acteur": "<acteur exact>", "justification": "…" }],
//     "faits":            { "texte": "Selon …", "justification": "…" }                        // appliqué APRÈS `etat` (qui réécrit `faits`)
//     "suite":            { "titre": "…", "meta": "…", "lignes": ["…"], "justification": "…" } // bloc « Suite », lignes hors mesures (celles-ci viennent du déroulé)
//   }
//
// Garde-fous (échec fermé, jamais d'application partielle) : chaque opération vise un élément par son INDEX dans la version approuvée ET son texte exact
// (une matière rédigée pour une autre version est refusée) ; chaque opération est justifiée ; une étape nouvelle est attribuée (« Selon … »), datée selon
// les règles E3 (problemeDate), typée, et ne cite que des sources DÉJÀ rattachées à l'affaire ou au dossier (jamais une source retirée) ; aucun nom de
// personne ni nombre d'enfants introduit. Intégrité : hors des éléments visés, tout reste identique octet pour octet (sauf la référence retirée).
// =====================================================================
import { CIVILITE_NOM, NOMBRE_ENFANTS } from './acteurs-terrain.mjs';
import { neutraliserDecomptes } from './garde-publique.mjs';
import { RE_LIGNE_MESURE } from './fiche-composer.mjs';

const OPS = ['retirer_source', 'retirer_etapes', 'remplacer_etapes', 'retirer_reactions', 'faits', 'suite'];
const compte = (re, t) => (String(t ?? '').match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')) || []).length;
const justifiee = (o) => String(o?.justification ?? '').trim().length >= 10 && String(o.justification).length <= 500;

// Une ligne du bloc « Suite » est attribuée, ou dit la présomption d'innocence, ou l'absence d'information dans les sources lues.
const LIGNE_SUITE = /^(?:Évolution rapportée : )?Selon |présumé|^Aucune? |^Les sources lues ne /;

/** Retire `urls` des références secondaires d'une étape ou d'une position (copie) ; supprime la clé si la liste devient vide. */
function sansUrls(x, urls) {
  if (!x?.sources_complementaires) return x;
  const y = { ...x, sources_complementaires: x.sources_complementaires.filter((s) => !urls.has(s?.url)) };
  if (!y.sources_complementaires.length) delete y.sources_complementaires;
  return y;
}

/**
 * Valide la révision contre la version approuvée `d`. `problemeDate`, `typesAdmis` : règles de date et types d'étape de presse (lib/enrichissement.mjs).
 * `sourcesFiche` : URLs déjà rattachées (affaire + dossier). Rend la liste des refus (vide ⇒ valide).
 */
export function validerRevision(d, rev, { sourcesFiche = [], problemeDate, typesAdmis = [] } = {}) {
  const refus = [];
  if (!rev || typeof rev !== 'object' || Array.isArray(rev)) return ['révision : objet attendu'];
  const inconnues = Object.keys(rev).filter((k) => !OPS.includes(k));
  if (inconnues.length) refus.push(`révision : opération(s) inconnue(s) ${inconnues.join(', ')} (admises : ${OPS.join(', ')})`);
  if (!OPS.some((k) => rev[k] !== undefined && (!Array.isArray(rev[k]) || rev[k].length))) refus.push('révision vide');
  const deroule = d?.deroule || [], reactions = d?.reactions || [];
  const retirees = new Set((rev.retirer_source || []).map((s) => s?.url));
  const connues = new Set(sourcesFiche.filter((u) => !retirees.has(u)));
  const vus = new Set();
  for (const [i, s] of (rev.retirer_source || []).entries()) {
    if (!/^https:\/\/\S+$/.test(s?.url ?? '')) refus.push(`retirer_source ${i + 1} : url https exigée`);
    if (!justifiee(s)) refus.push(`retirer_source ${i + 1} : justification exigée (10 à 500 caractères)`);
  }
  for (const [k, liste] of [['retirer_etapes', rev.retirer_etapes], ['remplacer_etapes', rev.remplacer_etapes]]) {
    for (const [i, o] of (liste || []).entries()) {
      const n = `${k} ${i + 1} (étape ${o?.index})`;
      const e = Number.isInteger(o?.index) ? deroule[o.index] : undefined;
      if (!e) { refus.push(`${n} : cette étape n'existe pas dans la version approuvée`); continue; }
      if (e.texte !== o.texte_avant) refus.push(`${n} : « texte_avant » différent du texte approuvé (matière rédigée pour une autre version)`);
      if (vus.has(o.index)) refus.push(`${n} : une seule opération par étape`);
      vus.add(o.index);
      if (!justifiee(o)) refus.push(`${n} : justification exigée (10 à 500 caractères)`);
      if (k === 'remplacer_etapes') {
        const x = o.etape;
        if (!typesAdmis.includes(x?.type)) refus.push(`${n} : type « ${x?.type} » non admis (${typesAdmis.join(', ')})`);
        if (x?.date === null && x?.date_nature === 'article') { if (!/^\d{4}-\d{2}-\d{2}$/.test(x?.source?.publie_le ?? '')) refus.push(`${n} : date de l'article (source.publie_le) exigée`); }
        else { const pb = problemeDate?.(x); if (pb) refus.push(`${n} : ${pb}`); }
        if (!/^Selon /.test(x?.texte ?? '') || String(x.texte).length > 700) refus.push(`${n} : texte attribué (« Selon … », 700 caractères au plus) exigé`);
        for (const s of [x?.source, ...(x?.sources_complementaires || [])]) {
          if (!/^https:\/\/\S+$/.test(s?.url ?? '') || !String(s?.media ?? '').trim()) refus.push(`${n} : source https avec média exigée`);
          else if (!connues.has(s.url)) refus.push(`${n} : source ${s.media} non rattachée à l'affaire ou retirée par cette révision`);
        }
        if (compte(CIVILITE_NOM, x?.texte) > compte(CIVILITE_NOM, e.texte)) refus.push(`${n} : nom de personne introduit`);
        if (compte(NOMBRE_ENFANTS, x?.texte) > compte(NOMBRE_ENFANTS, e.texte) || neutraliserDecomptes(x?.texte ?? '') !== (x?.texte ?? '')) refus.push(`${n} : nombre exact d'enfants`);
      }
    }
  }
  const visRea = new Set();
  for (const [i, o] of (rev.retirer_reactions || []).entries()) {
    const r = Number.isInteger(o?.index) ? reactions[o.index] : undefined;
    if (!r || r.acteur !== o.acteur) refus.push(`retirer_reactions ${i + 1} : position introuvable à cet index avec cet acteur`);
    if (visRea.has(o?.index)) refus.push(`retirer_reactions ${i + 1} : doublon`);
    visRea.add(o?.index);
    if (!justifiee(o)) refus.push(`retirer_reactions ${i + 1} : justification exigée (10 à 500 caractères)`);
  }
  if (rev.faits !== undefined) {
    const t = rev.faits?.texte;
    if (!/^Selon /.test(t ?? '') || String(t).length > 700) refus.push('faits : texte attribué (« Selon … », 700 caractères au plus) exigé');
    if (!justifiee(rev.faits)) refus.push('faits : justification exigée (10 à 500 caractères)');
    if (compte(CIVILITE_NOM, t) > compte(CIVILITE_NOM, d?.faits) || neutraliserDecomptes(t ?? '') !== (t ?? '')) refus.push('faits : nom de personne ou nombre d’enfants introduit');
  }
  if (rev.suite !== undefined) {
    const s = rev.suite, lignes = Array.isArray(s?.lignes) ? s.lignes : [], approuvees = (d?.situation?.suite?.lignes || []).join(' ');
    if (!d?.situation?.suite) refus.push('suite : la version approuvée n’a pas de bloc « Suite »');
    if (!lignes.length || lignes.length > 6) refus.push('suite : 1 à 6 lignes exigées');
    for (const [i, l] of lignes.entries()) {
      if (typeof l !== 'string' || l.length > 700 || !LIGNE_SUITE.test(l)) refus.push(`suite, ligne ${i + 1} : texte attribué (« Selon … »), présomption d’innocence ou absence d’information exigé (700 caractères au plus)`);
      else if (RE_LIGNE_MESURE.test(l)) refus.push(`suite, ligne ${i + 1} : les lignes de mesure viennent du déroulé, elles ne se rédigent pas ici`);
    }
    const t = [s?.titre, s?.meta, ...lignes].filter(Boolean).join(' ');
    if (/présumé/.test(approuvees) && !/présumé/.test(t)) refus.push('suite : la présomption d’innocence ne peut pas être retirée');
    for (const k of ['titre', 'meta']) if (s?.[k] !== undefined && (typeof s[k] !== 'string' || !s[k].trim() || s[k].length > 120)) refus.push(`suite : ${k} de 1 à 120 caractères`);
    if (!justifiee(s)) refus.push('suite : justification exigée (10 à 500 caractères)');
    if (compte(CIVILITE_NOM, t) > compte(CIVILITE_NOM, approuvees) || compte(NOMBRE_ENFANTS, t) > compte(NOMBRE_ENFANTS, approuvees) || neutraliserDecomptes(t) !== t) refus.push('suite : nom de personne ou nombre d’enfants introduit');
  }
  // Une source retirée ne peut plus porter une étape ou une position CONSERVÉE (sinon : la retirer aussi, ou la remplacer par une source admissible).
  const touchees = new Set([...(rev.retirer_etapes || []), ...(rev.remplacer_etapes || [])].map((o) => o?.index));
  const reaRetirees = new Set((rev.retirer_reactions || []).map((o) => o?.index));
  deroule.forEach((e, i) => { if (!touchees.has(i) && retirees.has(e?.source?.url)) refus.push(`étape ${i} conservée mais portée par une source retirée (${e.source.media}) : la retirer ou la remplacer`); });
  reactions.forEach((r, i) => { if (!reaRetirees.has(i) && retirees.has(r?.source?.url)) refus.push(`position ${i} (${r.acteur}) conservée mais portée par une source retirée : la retirer`); });
  return refus;
}

/** Applique (après validation) : rend le dossier révisé et le détail des retraits motivés, lisible dans la proposition (`acquis.retirees`). */
export function appliquerRevision(d, rev) {
  const urls = new Set((rev.retirer_source || []).map((s) => s.url));
  const retire = new Map((rev.retirer_etapes || []).map((o) => [o.index, o]));
  const remplace = new Map((rev.remplacer_etapes || []).map((o) => [o.index, o]));
  const reaRetire = new Map((rev.retirer_reactions || []).map((o) => [o.index, o]));
  const dossier = structuredClone(d);
  const retirees = [];
  dossier.deroule = (d.deroule || []).flatMap((e, i) => {
    if (retire.has(i)) { retirees.push({ texte: e.texte, media: e.source?.media ?? null, motif: retire.get(i).justification }); return []; }
    if (remplace.has(i)) { retirees.push({ texte: e.texte, media: e.source?.media ?? null, motif: `Remplacée : ${remplace.get(i).justification}` }); return [structuredClone(remplace.get(i).etape)]; }
    return [sansUrls(structuredClone(e), urls)];
  });
  if (d.reactions) dossier.reactions = d.reactions.flatMap((r, i) => {
    if (reaRetire.has(i)) { retirees.push({ texte: (r.citations?.[0]?.texte ?? r.a_propos ?? r.acteur), media: r.source?.media ?? null, motif: reaRetire.get(i).justification }); return []; }
    return [sansUrls(structuredClone(r), urls)];
  });
  const sources_retirees = (rev.retirer_source || []).map((s) => ({ url: s.url, motif: s.justification }));
  return { dossier, retirees, sources_retirees };
}

/**
 * Bloc « Suite » rédigé (31/12/2026), appliqué après `etat` : remplace titre, meta et lignes hors mesures. La synthèse et la phrase d'état suivent, pour qu'aucune
 * ligne remplacée n'y survive. Rend les lignes remplacées, motivées : l'éditeur les voit comme tout autre retrait.
 */
export function appliquerSuite(dossier, suite) {
  const bloc = dossier.situation.suite, mesure = (l) => RE_LIGNE_MESURE.test(l);
  const avant = (bloc.lignes || []).filter((l) => !mesure(l));
  dossier.situation.suite = { ...bloc, ...(suite.titre ? { titre: suite.titre } : {}), ...(suite.meta ? { meta: suite.meta } : {}), lignes: [...suite.lignes, ...(bloc.lignes || []).filter(mesure)] };
  dossier.etat_actuel = [...(dossier.etat_actuel || []).slice(0, 1), ...suite.lignes];
  dossier.synthese = { ...(dossier.synthese || {}), ouvert: suite.lignes.join(' ') };
  return avant.filter((l) => !suite.lignes.includes(l)).map((l) => ({ texte: l, media: null, motif: `Bloc « Suite » réécrit : ${suite.justification}` }));
}

/** Intégrité : hors `deroule`, `reactions` (et des champs que l'enrichissement réécrit ensuite), rien ne change ; les étapes conservées sont identiques à la référence retirée près. */
export function integriteRevision(d, revise, rev) {
  const urls = new Set((rev.retirer_source || []).map((s) => s.url));
  const hors = (x) => { const { deroule, reactions, ...reste } = x; return JSON.stringify(reste); };
  if (hors(d) !== hors(revise)) return false;
  const touchees = new Set([...(rev.retirer_etapes || []), ...(rev.remplacer_etapes || [])].map((o) => o.index));
  const conservees = (d.deroule || []).filter((_, i) => !touchees.has(i)).map((e) => JSON.stringify(sansUrls(e, urls)));
  const remplacantes = new Set((rev.remplacer_etapes || []).map((o) => JSON.stringify(o.etape)));
  const apres = (revise.deroule || []).map((e) => JSON.stringify(e)).filter((s) => !remplacantes.has(s));
  return JSON.stringify(conservees) === JSON.stringify(apres);
}
