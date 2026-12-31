// =====================================================================
// scripts/lib/enrichissement.mjs — composition PURE d'un enrichissement rédigé de fiche (testée sans base ni réseau).
//
//   composerEnrichissement({ approuve, patch }) → { ok, refus[], dossier?, ajouts?, base, apres? }
//
// La matière (data/fiches-enrichissements/<ID>.json) s'applique à UNE version approuvée précise (`base_hash`) : si le dossier approuvé a changé, REFUS
// (jamais d'écrasement d'une version approuvée par une matière rédigée sur une autre). Étapes et acteurs sont validés ; aucun modèle n'est appelé.
// CORRECTIONS CIBLÉES (`corrections`, RM-20261218-03, 18/12/2026) : un segment exact d'un passage textuel remplacé, sourcé et justifié
// (lib/corrections-ciblees.mjs). V1 : une matière de correction ne porte QUE des corrections (jamais mêlées à des ajouts) ; une seule invalide ⇒ refus total.
// =====================================================================
import { hashDossier, urlsDe } from './fiche-page.mjs';
import { situationContradictoire, alertesSituation } from './stade-judiciaire.mjs';
import { validerActeurs, compterPoints, CATEGORIE_DOCUMENT, fusionnerActeurs } from './acteurs-terrain.mjs';
import { analyserDate } from './chronologie.mjs';
import { validerCorrections, appliquerCorrections, dejaAppliquees } from './corrections-ciblees.mjs';
import { validerRevision, appliquerRevision, integriteRevision, appliquerSuite } from './revision-redigee.mjs';
import { OP_ANONYMISER, validerAnonymisations, appliquerAnonymisations, dejaAnonymisees } from './anonymisation-reactions.mjs';
import { lignesMesures, RE_LIGNE_MESURE } from './fiche-composer.mjs';

export const TYPES_ADMIS = Object.freeze(['rencontre', 'courrier']);
// Étapes de PRESSE rédigées (`deroule_presse`) : article lu, attribué (« Selon… »), daté par l'événement ou par l'article. Elles n'ont aucun effet sur l'état affiché.
export const TYPES_PRESSE = Object.freeze(['plainte', 'signalement', 'enquete', 'garde_a_vue', 'mise_en_examen', 'audience', 'decision', 'appel', 'renvoi', 'communication_parquet', 'mesure_etablissement', 'mesure_collectivite', 'mesure_etat', 'fait_rapporte', 'contexte']);

// Précision temporelle CONFORME À LA SOURCE (règle E3 ; décisions DAT-01 à DAT-04) — vocabulaire existant de scripts/lib/chronologie.mjs :
//   « evenement »     date des faits écrite par la source, à SA précision : jour « AAAA-MM-JJ », mois « AAAA-MM » ou année « AAAA » (rendu « 3 juillet 2026 »,
//                     « Novembre 2026 », « 2026 » — jamais de jour inventé) ;
//   « approximative » date des faits approchée par la source (mêmes formats ; rendu « Vers … ») ;
//   « article »       la source ne date pas les faits : la date affichée est celle de la SOURCE (« Information datée du … »), qui doit donc être sa date de
//                     publication (source.publie_le) — jamais présentée comme la date des faits (DAT-01).
// Refus : date absente ou mal formée (« 2026-13 », « 2026-02-30 », « nov. 2026 »), nature inconnue ou absente, date « article » qui n'est pas celle de la source.
export const DATE_NATURES_ADMISES = Object.freeze(['evenement', 'approximative', 'article']);
export function problemeDate(e) {
  if (!analyserDate(e?.date)) return `date absente ou mal formée (« ${e?.date ?? ''} ») : AAAA-MM-JJ, AAAA-MM ou AAAA, à la précision de la source`;
  if (!DATE_NATURES_ADMISES.includes(e?.date_nature)) return `date_nature « ${e?.date_nature ?? ''} » non admise (${DATE_NATURES_ADMISES.join(', ')})`;
  if (e.date_nature === 'article' && e.date !== e?.source?.publie_le) return `date « article » (${e.date}) différente de la date de publication de la source (${e?.source?.publie_le ?? 'absente'}) : une date de source est celle de la source`;
  return null;
}
// Une étape datée au JOUR est identifiée par date + type (rejeu sans doublon) ; à une précision plus large (mois, année, date de source), deux étapes
// distinctes peuvent partager la même date et le même type : le texte départage, pour ne jamais en écarter une en silence.
const cleEtape = (e) => (e.date_nature === 'evenement' && analyserDate(e.date)?.precision === 'jour' ? `${e.date}|${e.type}` : `${e.date}|${e.type}|${e.texte}`);

// `etat` : la fiche REJOINT l'état déjà inscrit pour la carte (`statutCarte`, appliqué par une correction de données versionnée avec GO) — jamais l'inverse.
// Un état de fiche différent de celui de la carte est refusé : l'enrichissement ne décide jamais d'un état.
// Cohérence statut affiché ↔ décision actuelle (30/12/2026) sur le dossier PRODUIT : contradiction CERTAINE (bloc de nature opposée) ⇒ refus (échec fermé,
// la QA web la bloquerait après approbation) ; contradiction PROBABLE ⇒ `attention` (point majeur du message d'approbation, scripts/enrichir-fiche.mjs).
function finir(r, statutCarte) {
  const certaines = situationContradictoire(r.dossier, { statut: statutCarte }).filter((x) => x.niveau === 'certaine');
  if (certaines.length) return { ok: false, base: r.base, refus: certaines.map((x) => x.texte) };
  return { ...r, attention: alertesSituation(r.dossier, { statut: statutCarte }) };
}

export function composerEnrichissement({ approuve, patch, statutCarte = null, sourcesAffaire = [] }) {
  const refus = [];
  if (!approuve?.d) return { ok: false, refus: ['aucun dossier approuvé pour cette affaire'] };
  if (!patch || typeof patch !== 'object') return { ok: false, refus: ['aucune matière d’enrichissement'] };
  const base = hashDossier(approuve.d);
  if (patch.corrections !== undefined) {
    // Rejeu après approbation : la version approuvée porte déjà toutes les corrections ⇒ rien à proposer (idempotence), jamais une seconde application.
    if (dejaAppliquees(approuve.d, patch.corrections)) return { ok: true, refus: [], dossier: approuve.d, ajouts: [], corrections: [], base, apres: base };
  }
  // ANONYMISATION D'ACTEUR (30/12/2026, lib/anonymisation-reactions.mjs) : rejeu sur une version qui la porte déjà ⇒ rien à proposer (idempotence).
  const anonymiser = patch.revision?.[OP_ANONYMISER];
  if (anonymiser !== undefined && dejaAnonymisees(approuve.d, anonymiser)) return { ok: true, refus: [], dossier: approuve.d, ajouts: [], anonymisations: [], base, apres: base };
  if (patch.base_hash !== base) return { ok: false, base, refus: [`la matière a été rédigée pour la version ${patch.base_hash ?? '?'}, la version approuvée est ${base} : à refaire à partir de la version approuvée`] };
  if (anonymiser !== undefined) {
    const autres = [...['deroule_ajouts', 'deroule_presse', 'inconnues', 'etat', 'acteurs_de_terrain', 'corrections'].filter((k) => patch[k] !== undefined),
      ...Object.keys(patch.revision).filter((k) => k !== OP_ANONYMISER)];
    if (autres.length) return { ok: false, base, refus: [`une matière d'anonymisation ne porte que ${OP_ANONYMISER} (V1) : retirer ${autres.join(', ')} ou les proposer séparément`] };
    const r = validerAnonymisations(approuve.d, anonymiser, patch);
    if (r.length) return { ok: false, base, refus: r };
    const { dossier, detail, integre, residus } = appliquerAnonymisations(approuve.d, anonymiser);
    if (!integre) return { ok: false, base, refus: ['intégrité : un contenu hors des acteurs visés a changé — refus (échec fermé)'] };
    if (residus) return { ok: false, base, refus: [`le nom retiré figure encore ${residus} fois ailleurs dans le dossier : anonymisation incomplète, hors périmètre de cette opération (autre mécanisme)`] };
    return { ok: true, refus: [], dossier, ajouts: [], anonymisations: detail, base, apres: hashDossier(dossier) };
  }
  if (patch.corrections !== undefined) {
    const autres = ['deroule_ajouts', 'deroule_presse', 'inconnues', 'etat', 'acteurs_de_terrain'].filter((k) => patch[k] !== undefined);
    if (autres.length) return { ok: false, base, refus: [`une matière de correction ciblée ne porte que des corrections (V1) : retirer ${autres.join(', ')} ou les proposer séparément`] };
    const sourcesFiche = [...new Set([...urlsDe(approuve.d).map((s) => s.url), ...sourcesAffaire])];
    const r = validerCorrections(approuve.d, patch.corrections, { sourcesFiche });
    if (r.length) return { ok: false, base, refus: r };
    const { dossier, detail, integre } = appliquerCorrections(approuve.d, patch.corrections);
    if (!integre) return { ok: false, base, refus: ['intégrité : un contenu hors des segments corrigés a changé — refus (échec fermé)'] };
    return finir({ ok: true, refus: [], dossier, ajouts: [], corrections: detail, base, apres: hashDossier(dossier) }, statutCarte);
  }

  for (const [i, e] of (patch.deroule_ajouts || []).entries()) {
    const n = `étape ${i + 1}`;
    if (!TYPES_ADMIS.includes(e?.type)) refus.push(`${n} : type « ${e?.type} » non admis pour un enrichissement rédigé (${TYPES_ADMIS.join(', ')})`);
    const pb = problemeDate(e);
    if (pb) refus.push(`${n} : ${pb}`);
    if (!String(e?.texte ?? '').trim() || String(e.texte).length > 700) refus.push(`${n} : texte vide ou de plus de 700 caractères`);
    if (!/^Selon |^Le collectif /.test(e?.texte ?? '')) refus.push(`${n} : le texte doit être attribué (« Selon… » ou « Le collectif… »)`);
    if (!/^https:\/\/\S+$/.test(e?.source?.url ?? '') || !e?.source?.media) refus.push(`${n} : source https avec média exigée`);
    if (e?.source?.categorie !== CATEGORIE_DOCUMENT) refus.push(`${n} : la source d'une étape de ce type est un document d'acteur (categorie « ${CATEGORIE_DOCUMENT} »)`);
  }
  for (const [i, e] of (patch.deroule_presse || []).entries()) {
    const n = `étape de presse ${i + 1}`;
    if (!TYPES_PRESSE.includes(e?.type)) refus.push(`${n} : type « ${e?.type} » non admis (${TYPES_PRESSE.join(', ')})`);
    const jour = /^\d{4}-\d{2}-\d{2}$/;
    if (!((jour.test(e?.date ?? '') && e?.date_nature === 'evenement') || (e?.date == null && e?.date_nature === 'article' && jour.test(e?.source?.publie_le ?? '')))) refus.push(`${n} : date d'événement complète, ou date de l'article (date null, date_nature « article », source.publie_le) exigée`);
    if (!String(e?.texte ?? '').trim() || String(e.texte).length > 700) refus.push(`${n} : texte vide ou de plus de 700 caractères`);
    if (!/^Selon /.test(e?.texte ?? '')) refus.push(`${n} : le texte doit être attribué (« Selon… »)`);
    if (!/^https:\/\/\S+$/.test(e?.source?.url ?? '') || !e?.source?.media || e?.source?.categorie === CATEGORIE_DOCUMENT) refus.push(`${n} : source de presse https avec média exigée`);
  }
  if (patch.inconnues !== undefined && (!Array.isArray(patch.inconnues) || !patch.inconnues.length || patch.inconnues.some((x) => typeof x !== 'string' || !x.trim() || x.length > 600))) refus.push('inconnues : liste non vide de phrases de 600 caractères au plus');
  if (patch.etat !== undefined) {
    const x = patch.etat;
    if (!x?.statut_affiche || x.statut_affiche !== statutCarte) refus.push(`état : « ${x?.statut_affiche ?? '?'} » ≠ état de la carte « ${statutCarte ?? '?'} » — appliquer d'abord la correction de données (GO), la fiche ne fait que la rejoindre`);
    if (!/^Selon /.test(x?.texte ?? '') || String(x.texte).length > 700 || !x?.titre || !x?.meta) refus.push('état : titre, meta et texte attribué (« Selon… », 700 caractères au plus) exigés');
  }
  refus.push(...validerActeurs(patch.acteurs_de_terrain));
  // RÉVISION RÉDIGÉE (19/12/2026, lib/revision-redigee.mjs) : retraits et remplacements d'étapes justifiés, source non admissible retirée, `faits` réattribué.
  if (patch.revision !== undefined) {
    const sourcesFiche = [...new Set([...urlsDe(approuve.d).map((s) => s.url), ...sourcesAffaire])];
    refus.push(...validerRevision(approuve.d, patch.revision, { sourcesFiche, problemeDate, typesAdmis: TYPES_PRESSE }));
  }
  if (!(patch.deroule_ajouts || []).length && !(patch.deroule_presse || []).length && !patch.inconnues && !patch.etat && !compterPoints(patch.acteurs_de_terrain) && patch.revision === undefined) refus.push('matière vide');
  if (refus.length) return { ok: false, base, refus };

  let dossier = structuredClone(approuve.d);
  let revision = null;
  if (patch.revision !== undefined) {
    const r = appliquerRevision(approuve.d, patch.revision);
    if (!integriteRevision(approuve.d, r.dossier, patch.revision)) return { ok: false, base, refus: ['intégrité : la révision a modifié un contenu non visé — refus (échec fermé)'] };
    dossier = r.dossier;
    revision = { retirees: r.retirees, sources_retirees: r.sources_retirees, remplacees: (patch.revision.remplacer_etapes || []).length };
  }
  const deja = new Set((dossier.deroule || []).map(cleEtape));
  const ajouts = [...(patch.deroule_ajouts || []), ...(patch.deroule_presse || [])].filter((e) => !deja.has(cleEtape(e)));
  dossier.deroule = [...(dossier.deroule || []), ...ajouts];
  if (patch.inconnues) dossier.inconnues = patch.inconnues;
  if (patch.etat) {
    const { statut_affiche, titre, meta, texte, cat } = patch.etat;
    dossier.statut_affiche = statut_affiche;
    dossier.etat_actuel = [texte];
    dossier.faits = texte;
    dossier.synthese = { ...(dossier.synthese || {}), decision: texte };
    dossier.situation = { ...(dossier.situation || {}), decision: { label: 'Situation judiciaire', titre, meta, cat: cat ?? 'blue', texte } };
    // Procédure close sans jugement : le bloc Suite générique « Issue de la procédure à documenter » ne vaut plus (ses lignes sont conservées).
    if (statut_affiche === 'alternative aux poursuites' && dossier.situation.suite?.titre === 'Issue de la procédure à documenter')
      dossier.situation.suite = { ...dossier.situation.suite, titre: 'Procédure close sans jugement', meta: 'dans les sources consultées', cat: 'slate' };
  }
  // Fusion (18/12/2026) : une matière nouvelle AJOUTE au bloc approuvé ; elle ne remplace jamais un acteur ni un point déjà approuvés.
  if (patch.acteurs_de_terrain) dossier.acteurs_de_terrain = fusionnerActeurs(dossier.acteurs_de_terrain, patch.acteurs_de_terrain);
  if (patch.revision?.faits) dossier.faits = patch.revision.faits.texte;   // après `etat`, qui réécrit `faits`
  if (patch.revision?.suite) revision.retirees.push(...appliquerSuite(dossier, patch.revision.suite));   // après `etat` ; les lignes « mesure » sont recalculées ci-dessous
  // Après une révision, les lignes « mesure » du bloc Suite sont recalculées depuis le déroulé révisé (même règle que le composeur) :
  // une étape retirée ou remplacée ne doit plus y survivre. Les autres lignes (présomption d'innocence, évolutions) sont conservées.
  if (patch.revision !== undefined && Array.isArray(dossier.situation?.suite?.lignes)) {
    dossier.situation.suite.lignes = [...dossier.situation.suite.lignes.filter((l) => !RE_LIGNE_MESURE.test(l)), ...lignesMesures(dossier.deroule)];
  }
  return finir({ ok: true, refus: [], dossier, ajouts, base, apres: hashDossier(dossier), ...(revision ? { revision } : {}) }, statutCarte);
}
