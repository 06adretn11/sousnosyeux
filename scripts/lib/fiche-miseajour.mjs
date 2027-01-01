// =====================================================================
// scripts/lib/fiche-miseajour.mjs — quels enrichissements de la Maintenance valent une MISE À JOUR de fiche ? Fonction PURE (aucun réseau, aucune base).
//
// Le maillon manquant : un événement judiciaire nouveau et étayé, SANS changement de statut, ne produisait qu'une information sans bouton ; la fiche
// publiée ne bougeait jamais. Ici on ne décide que de la SÉLECTION ; la génération (generer-fiche), l'aperçu, la proposition (proposer-fiche), le clic,
// la promotion et la vérification du site sont ceux qui existent déjà.
// =====================================================================
import { derniereDateEcrite } from './alertes-relecture.mjs';
import { urlsDe, hashDossier } from './fiche-page.mjs';
import { payantExclu } from './parametres.mjs';
import { INCONNUE_SUITE, INCONNUE_AUDIENCE_ANNONCEE, INCONNUE_ETAPE_NON_ETABLIE, inconnueIssueDe, RANG } from './fiche-composer.mjs';
import { estDecisionMachine } from './decision-machine.mjs';

/** Types d'événement de la PROCÉDURE judiciaire (une suspension, une mobilisation, une réaction publique ou une réponse d'institution n'en sont pas). */
export const TYPES_JUDICIAIRES = new Set(['plainte', 'enquête', 'garde_à_vue', 'mise_en_examen', 'audience', 'délibéré', 'décision', 'voie_de_recours', 'mesure_procédurale']);
/** Un fait de la proposition est un événement JUDICIAIRE étayé : citation littérale + type de procédure. */
export const faitJudiciaire = (f) => !!f && !f.mesure && Array.isArray(f.evidence) && f.evidence.length > 0 && TYPES_JUDICIAIRES.has(f.event_type);
/** Une mesure RÉALISÉE, étayée par une citation, alors que la fiche servie porte une mesure « annoncée, sans confirmation de sa réalisation » (lib/fiche-composer). */
export const realiseUneAnnonce = (facts, d) => (facts || []).some((f) => !!f?.mesure && f.realisation === 'réalisée' && Array.isArray(f.evidence) && f.evidence.length > 0)
  && (d?.deroule || []).some((e) => /^Mesure annoncée, sans confirmation/.test(String(e.texte || '')));

/**
 * @param {{lignes:{k:string, case_id:string, url:string|null, media:string|null, pd:string|null, rat:string|null, decision:string|null, facts:object[]}[],
 *          publie:Map<string,{d:object}>, approuvee:(id:string)=>boolean, holds:Set<string>, deja:Set<string>}} o
 * @returns {{groupes:{case_id:string, sources:{url:string,media:string|null,publication_date:string|null}[], ks:string[]}[], ecartees:{k:string, motif:string}[]}}
 */
export function selectionnerMisesAJour({ lignes, publie, approuvee, holds, deja, tousTypes = false }) {
  const ecartees = [], par = new Map();
  for (const l of lignes) {
    const ecarte = (motif) => ecartees.push({ k: l.k, case_id: l.case_id, motif });
    if (deja.has(l.k)) { ecarte('DEJA_TRAITEE'); continue; }
    // Une décision MACHINE (proposition remplacée, doublon consolidé) n'est pas le refus de l'éditeur : l'article reste écarté (la proposition qui la remplace
    // porte ses faits) mais le motif ne le présente jamais comme un désaccord éditorial.
    if (l.decision === 'REJECT') { ecarte(estDecisionMachine(l.decideur) ? 'INVALIDEE_PAR_DECISION_MACHINE' : 'REFUSEE_PAR_L_EDITEUR'); continue; }
    if (l.rat !== 'OK') { ecarte('RATTACHEMENT_INSUFFISANT'); continue; }
    if (holds.has(l.case_id)) { ecarte('HOLD'); continue; }
    const pub = publie.get(l.case_id);
    if (!pub) { ecarte('PAS_DE_FICHE_PUBLIQUE'); continue; }
    if (!approuvee(l.case_id)) { ecarte('VERSION_PUBLIQUE_NON_APPROUVEE'); continue; }
    // tousTypes : REPRISE après un « À revoir » de l'éditeur — toute analyse rattachée du lot (réaction, mobilisation, déclaration…) est TRANSMISE à la génération, dont les gardes (pertinence,
    // citation littérale, acteurs publiables) décident ce qui entre ; hors de ce cas, seul un événement de procédure déclenche une mise à jour.
    // Une matière ACCEPTÉE par l'éditeur (parole, réaction, mesure) n'a PAS besoin d'une nouvelle version de fiche : la projection (lib/matiere-validee → data/evenements.json,
    // `matiere`, destinations fiche et Hub) la sert telle quelle, sans nouvelle approbation. Vérifié le 29/11/2026 : 65 des 73 analyses acceptées retenues un temps par cette
    // sélection étaient DÉJÀ servies (POC-05 : 12 paroles sur la fiche et le Hub Paris 11e). Les régénérer aurait demandé des GO redondants (diagnostic du 28/11 retiré).
    // Exception documentaire (référentiel 05/12, E3/E4 ; cas Tarnos FR-2026-0115, remontée RM-20261123-01) : la RÉALISATION étayée d'une mesure institutionnelle que
    // la fiche servie présente encore comme « annoncée, sans confirmation » rend la fiche FAUSSE par le temps ; la matière seule ne la corrige pas (elle s'ajoute à côté
    // d'une phrase devenue inexacte). Elle déclenche donc une mise à jour, comme un événement de procédure.
    // Un fait NEUTRALISÉ (lib/matiere-validee) ne déclenche jamais une nouvelle version de fiche.
    const faits = (l.facts || []).filter((f) => !f?.neutralise);
    if (!tousTypes && !faits.some(faitJudiciaire) && !realiseUneAnnonce(faits, pub.d)) { ecarte('AUCUN_EVENEMENT_JUDICIAIRE'); continue; }
    if (!l.url) { ecarte('SOURCE_SANS_ADRESSE'); continue; }
    // D2 (05/12) : le média payant n'est plus un veto (paywall_veto = false) ; la lecture dira ce qui est accessible, rien au-delà.
    if (payantExclu(l.media)) { ecarte('SOURCE_PAYANTE'); continue; }
    if (urlsDe(pub.d).some((s) => s.url === l.url)) { ecarte('SOURCE_DEJA_DANS_LA_FICHE'); continue; }
    const g = par.get(l.case_id) || par.set(l.case_id, { case_id: l.case_id, sources: [], ks: [] }).get(l.case_id);
    g.ks.push(l.k);
    if (!g.sources.some((s) => s.url === l.url)) g.sources.push({ url: l.url, media: l.media, publication_date: l.pd });
  }
  return { groupes: [...par.values()], ecartees };
}

/**
 * ÉCART D'ÉTAT : un changement d'état ACCEPTÉ par l'éditeur et APPLIQUÉ (case_events.statut_apres, donc la carte) sur une affaire dont la fiche APPROUVÉE
 * affiche encore l'état antérieur. Ni `selectionnerMisesAJour` (analyses ENRICHMENT seulement) ni proposer-premieres-fiches (affaires SANS fiche) ne le voyaient :
 * FR-2026-0146 (Montpellier) — GO du 27/11 appliqué, carte « mise en examen », fiche « enquête » depuis le 13/11, source déjà listée (SOURCE_DEJA_DANS_LA_FICHE).
 * La source apportée à la génération est l'article de l'événement appliqué (même mécanisme que les premières fiches) ; aucun état n'est déduit ici.
 * Un essai bloqué n'est retenté qu'après `retenteH` heures (nouvelles sources, générateur corrigé) ; une proposition faite n'est jamais refaite pour le même événement.
 * @param {{cartes:Map<string,string>, publie:Map<string,{d:object}>, evenements:{event_id:string, case_id:string, statut_apres:string, url:string|null, media:string|null, pd:string|null}[],
 *          approuvee:(id:string)=>boolean, holds:Set<string>, essais:Map<string,{resultat:string, at:Date}>, now?:Date, retenteH?:number}} o
 */
export function selectionnerEcartsEtat({ cartes, publie, evenements, approuvee, holds, essais, now = new Date(), retenteH = 24 }) {
  const groupes = [], ecartees = [];
  for (const [id, pub] of publie) {
    const carte = cartes.get(id), fiche = pub.d?.statut_affiche;
    if (!carte || !fiche || carte === fiche) continue;
    const ecarte = (motif) => ecartees.push({ k: `etat:${id}`, case_id: id, motif });
    // SENS (07/12/2026, FR-2026-0144) : seule une carte EN AVANCE fait régénérer la fiche. Une fiche en avance (décision citée, D4) relève du pont
    // fiche → carte (lib/pont-etat.mjs) : la régénérer « vers la carte » effacerait la décision approuvée.
    if ((RANG[fiche] ?? 0) > (RANG[carte] ?? 0)) { ecarte('FICHE_EN_AVANCE_SUR_LA_CARTE'); continue; }
    if (holds.has(id)) { ecarte('HOLD'); continue; }
    if (!approuvee(id)) { ecarte('VERSION_PUBLIQUE_NON_APPROUVEE'); continue; }
    const evs = evenements.filter((e) => e.case_id === id && e.statut_apres === carte);
    if (!evs.length) { ecarte('ECART_ETAT_SANS_EVENEMENT_APPLIQUE'); continue; }
    const k = `etat:${evs.map((e) => e.event_id).sort().join('+')}`;
    const essai = essais.get(k);
    if (essai && (!['bloquee', 'erreur', 'delai'].includes(essai.resultat) || now - new Date(essai.at) < retenteH * 3600e3)) { ecarte('DEJA_TRAITEE'); continue; }
    const sources = [];
    for (const e of evs) if (e.url && !payantExclu(e.media) && !sources.some((s) => s.url === e.url)) sources.push({ url: e.url, media: e.media, publication_date: e.pd });
    if (!sources.length) { ecarte('ECART_ETAT_SANS_SOURCE_LISIBLE'); continue; }
    groupes.push({ case_id: id, sources, ks: [k], ecart: { fiche, carte } });
  }
  return { groupes, ecartees };
}

/**
 * VERSIONS APPROUVÉES PERDUES. Deux candidates partent de la MÊME base, l'éditeur approuve les deux ; la promotion ne sert que « la dernière approbation » et l'autre
 * n'est plus qu'une ligne de journal (« supplantée »). Audit du 28/11/2026 : FR-2026-0144 (1e785e7f, inconnues rectifiées) et FR-2026-0046 (40d68f41, 6 étapes) perdues
 * sans aucun signal. Une version est PERDUE si elle est approuvée, n'est pas servie, n'est pas un ancêtre de la version servie, et part de la même lignée (sa base est
 * la base de la version servie ou un de ses ancêtres). Une version sans base connue (première fiche, consolidation « sans acquis ») n'est jamais déclarée perdue : échec fermé.
 * @param {{servi:string|null, approuvees:{hash:string, id8:string, precedent:string|null}[]}} o
 */
export function versionsApprouveesPerdues({ servi, approuvees }) {
  if (!servi) return [];
  const par = new Map(approuvees.map((a) => [a.hash, a]));
  const ancetres = new Set();
  for (let h = par.get(servi)?.precedent; h && !ancetres.has(h); h = par.get(h)?.precedent) ancetres.add(h);
  const baseServie = par.get(servi)?.precedent;
  return approuvees.filter((a) => a.hash !== servi && !ancetres.has(a.hash) && a.precedent && (a.precedent === baseServie || ancetres.has(a.precedent)));
}

/**
 * Apports d'une version approuvée perdue qu'une candidate ne reprend pas (texte identique ou très proche : jaccard ≥ 0,6) — étapes, inconnues, positions.
 * La réconciliation les affiche : rien d'approuvé ne disparaît sans être nommé.
 */
export function apportsNonRepris(perdue, candidate, proche) {
  const textes = (d) => [...(d?.deroule || []).map((e) => e.texte), ...(d?.inconnues || []), ...(d?.reactions || []).map((r) => r.texte || r.libelle || '')].filter(Boolean);
  const dans = textes(candidate);
  return textes(perdue).filter((t) => !dans.some((x) => x === t || proche(x, t) >= 0.6));
}

/**
 * Réconciliations À FAIRE parmi les versions perdues : « jamais refaite » vaut pour la VERSION perdue (journal `concurrente:<hash>`), pas pour l'affaire.
 * Une réconciliation proposée, refusée ou sans apport n'est jamais refaite pour ce hash ; un essai bloqué / en erreur / en délai est retenté après `retenteH` heures ;
 * une NOUVELLE version perdue (nouveau conflit, même sur une affaire déjà réconciliée) a une clé neuve, donc elle est traitée.
 * @param {{perdues:{hash:string}[], essais:Map<string,{resultat:string, at:string|Date}>, now?:number, retenteH?:number}} o
 */
export function reconciliationsATraiter({ perdues, essais, now = Date.now(), retenteH = 24 }) {
  return perdues.filter((p) => {
    const e = essais.get(`concurrente:${p.hash}`);
    return !e || (['bloquee', 'erreur', 'delai'].includes(e.resultat) && now - new Date(e.at) >= retenteH * 3600e3);
  });
}

/**
 * ÉCHÉANCES PASSÉES SANS MATIÈRE NOUVELLE. Les phrases « ce que l'on ne sait pas » DÉRIVÉES du déroulé (audience annoncée / étape non établie / suite inconnue) dépendent de
 * la date du jour : une audience annoncée au 7/12, sans article nouveau, restait « annoncée » sur la fiche servie le 8/12 — aucun autre déclencheur (enrichissement, écart
 * d'état, version perdue) ne s'allume (contrôle du 29/11/2026). La phrase servie est comparée à celle que donne AUJOURD'HUI le déroulé SERVI (même calcul que la relecture :
 * lib/fiche-composer inconnueIssueDe). Écart => relecture de la fiche approuvée (generer-fiche, sans source nouvelle ; lib/fiche-acquis recalcule la phrase) => MISE À JOUR
 * proposée, jamais publiée sans GO. Le passage du temps ne prouve ni la tenue de l'audience ni une décision : « étape non établie », état et carte inchangés.
 * Une sollicitation par version servie : clé `echeance:<hash servi>` (proposée, refusée, sans apport => jamais refaite ; blocage/erreur/délai retenté après 24 h).
 */
export function selectionnerEcheancesPassees({ publie, approuvee, holds, essais, aujourdhui, now = new Date(), retenteH = 24 }) {
  const DERIVEES = [INCONNUE_SUITE, INCONNUE_AUDIENCE_ANNONCEE, INCONNUE_ETAPE_NON_ETABLIE];
  const groupes = [], ecartees = [];
  for (const [id, pub] of publie) {
    const d = pub?.d;
    const servie = (d?.inconnues || []).find((l) => DERIVEES.includes(l)) ?? null;
    // Une étape encore présentée « À venir : » alors que sa date est passée (même relecture : lib/fiche-acquis retire la présentation, jamais l'annonce).
    const aVenirPasse = (d?.deroule || []).some((e) => e.date && String(e.date).slice(0, 10) <= aujourdhui && /^À venir : /.test(e.texte || ''));
    const juste = servie ? inconnueIssueDe(d.deroule || [], aujourdhui) : null;
    if (juste === servie && !aVenirPasse) continue;
    const k = `echeance:${hashDossier(d)}`;
    const ecarte = (motif) => ecartees.push({ k, case_id: id, motif });
    if (holds.has(id)) { ecarte('HOLD'); continue; }
    if (!approuvee(id)) { ecarte('VERSION_PUBLIQUE_NON_APPROUVEE'); continue; }
    const essai = essais.get(k);
    if (essai && (!['bloquee', 'erreur', 'delai'].includes(essai.resultat) || now - new Date(essai.at) < retenteH * 3600e3)) { ecarte('DEJA_TRAITEE'); continue; }
    groupes.push({ case_id: id, sources: [], ks: [k], echeance: { servie, juste, a_venir_passe: aVenirPasse } });
  }
  return { groupes, ecartees };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// PÉREMPTION TEXTUELLE D'UNE FICHE SERVIE (audit du 23/12, mandat Maintenance §5). `selectionnerEcheancesPassees` ne voit que le
// préfixe « À venir : » et les phrases dérivées : 0 échéance détectée sur 78 dossiers servis, alors que Soyaux (« audience annoncée
// pour le 8 décembre », deux fois, sans issue) et Saint-Genès (« toujours en détention provisoire » avant un procès déjà tenu)
// étaient en ligne. Détecteur PUR, sans modèle : il signale, il ne corrige rien (une échéance passée n'est PAS la preuve de sa réalisation).
//   ANNONCE_ECHUE_SANS_SUITE  annonce datée (jour + mois) passée, aucune entrée datée du jour même ou après
//   MESURE_ANNONCEE_ECHUE     idem pour une mesure ou un engagement (« Mesure annoncée… »)
//   ANNONCE_EN_DOUBLE         la même échéance annoncée par plusieurs entrées
//   ETAT_AU_PRESENT_PERIME    « toujours / reste / demeure » en détention dans une entrée suivie d'entrées plus récentes
// ---------------------------------------------------------------------------------------------------------------------------------
const MOIS_FR = { janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12 };
const sansAccent = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Formes TOURNÉES VERS L'AVENIR seulement : « le parquet a annoncé le 22 septembre » date l'annonce, il n'annonce pas une échéance.
const ANNONCE_DATEE = /\b(annoncee?s? pour|prevue?s? (?:le|pour|jusqu)|programmee?s?|fixee?s? (?:au|le|pour)|doit (?:se tenir|etre|avoir lieu)|doivent|devra|devront|sera (?:juge|examine|rendu|defere|presente|entendu|statue)|seront|aura lieu|auront lieu|se tiendra)\b[^.;]{0,70}?\b(\d{1,2})(?:er)? (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?: (20\d\d))?/;
const PRESENT_DETENTION = /\b(toujours|reste|restent|demeure|demeurent|actuellement|est en detention)\b[^.;]{0,40}\b(detention|incarcer|ecrou|juge)/;
const ISSUE_TENUE = /\b(condamne|relaxe|acquitte|proces s'est ouvert|s'est ouvert|remis en liberte|non-lieu|classement sans suite|a ete juge)/;
const META = /^(divergence entre sources|date exacte)/;

export function perimesTextuels(d, aujourdhui) {
  const entrees = (d?.deroule || []).map((e, i) => ({ i, date: e?.date ? String(e.date).slice(0, 10) : null, t: typeof e?.texte === 'string' ? e.texte : '' }));
  const constats = [], annonces = [];
  for (const e of entrees) {
    const t = sansAccent(e.t);
    if (!t || META.test(t)) continue;
    const m = t.match(ANNONCE_DATEE);
    if (m) {
      let an = Number(m[4] || (e.date || aujourdhui).slice(0, 4));
      let iso = `${an}-${String(MOIS_FR[m[3]]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
      if (!m[4] && e.date && iso < e.date && (new Date(e.date) - new Date(iso)) > 60 * 864e5) iso = `${++an}${iso.slice(4)}`; // « le 8 janvier » annoncé en décembre
      if (iso < aujourdhui) {
        const mesure = /^mesure annoncee/.test(t);
        annonces.push({ ...e, iso, mesure });
        const suite = entrees.some((x) => x.i !== e.i && x.date && x.date >= iso && !ANNONCE_DATEE.test(sansAccent(x.t)));
        if (!suite) constats.push({ code: mesure ? 'MESURE_ANNONCEE_ECHUE' : 'ANNONCE_ECHUE_SANS_SUITE', echeance: iso, entree: e.i });
      }
    }
    // Présent périmé : une entrée plus récente existe (datée), ou, entrée non datée, le dossier rapporte une issue tenue (procès ouvert, condamnation, remise en liberté…).
    if (PRESENT_DETENTION.test(t) && (e.date ? entrees.some((x) => x.date && x.date > e.date && ISSUE_TENUE.test(sansAccent(x.t))) : entrees.some((x) => x.i !== e.i && x.date && ISSUE_TENUE.test(sansAccent(x.t))))) constats.push({ code: 'ETAT_AU_PRESENT_PERIME', echeance: null, entree: e.i });
  }
  const parDate = new Map();
  for (const a of annonces) if (!a.mesure) parDate.set(a.iso, [...(parDate.get(a.iso) || []), a.i]);
  for (const [iso, is] of parDate) if (is.length > 1) constats.push({ code: 'ANNONCE_EN_DOUBLE', echeance: iso, entree: is[1], entrees: is });
  return constats;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// PÉREMPTION DU RÉSUMÉ (GO du 31/12/2026, EN SIMULATION) : `perimesTextuels` ne lit que le déroulé ; ici, les blocs « Situation » et « Suite » sont comparés au
// déroulé de la MÊME fiche. Complète `situationContradictoire` (lib/stade-judiciaire.mjs), qui compare le statut à l'issue et ne voit pas une détention dépassée
// quand le statut « mise en examen » reste exact. Détecteur PUR : il classe, il ne corrige rien et ne déduit aucun résultat judiciaire.
//   CONTRADICTION_JUDICIAIRE   détention dite dans la Situation ; remise en liberté rapportée ensuite par le déroulé, absente de la Situation et de la Suite
//   SYNTHESE_DEPASSEE          échéance passée encore au futur, ou détention NON DATÉE dans la Situation alors que la Suite rapporte la remise en liberté
//   DATE_INSUFFISANTE          mesure différente (contrôle judiciaire) sans date établie : l'ordre des deux mesures ne se déduit pas
//   IDENTITE_INCERTAINE        le déroulé rapporte la mise en examen de plusieurs personnes, la Situation parle d'une seule sans dire laquelle
//   COMPLEMENT_DOCUMENTAIRE    étape plus récente que la Situation, sans changement de situation : information, jamais une alerte
// ---------------------------------------------------------------------------------------------------------------------------------
const DETENTION = /\b(?:place|maintenu|mis|laisse|est|reste)e?s? (?:\w+ )?en detention|\becrou|\bincarcer/;
const LIBERATION = /\b(?:a|ont|ete|est|sont|puis|finalement) (?:remis|laisse)e?s?(?: [\w']+){0,6} en liberte|\ba (?:ete )?liberee?\b|\bbracelet electronique|\bassign\w+ a residence|\bsurveillance electronique|\b(?:ordonn|confirm|accord|obten)\w*[^.;]{0,90}remise en liberte|\bquitte la (?:detention|prison)/;
const CONTROLE = /\b(?:place|mis|plac)\w*(?: [\w']+){0,3} sous (?:un )?controle judiciaire/;
// Demande, réquisition, refus, peine : aucune remise en liberté effective.
const NON_EFFECTIVE = /\b(?:demand|sollicit|requ|reclam|refus|rejet)\w*[^.;]{0,90}(?:remise en liberte|controle judiciaire|bracelet)|\bmaintenue?s? en detention|\bprison dont\b|\brequier/;
const RELATIVE = /\b(?:dans|d'ici) (?:les|quelques) (?:tout )?(?:prochain\w* )?(?:heures|jours|semaines)(?: (?:qui viennent|a venir))?|\bla semaine prochaine\b|\bprochainement\b/;
const FUTUR = /\b(?:se prononcera|statuera|rendra|sera|seront|aura lieu|doit|doivent|devra|se tiendra|est (?:prevu|annonce|attendu)\w*)\b/;
const NON_SUIVIE = /\b(?:n'est|ne sont|n'a|non)(?: pas)?(?: ete)? (?:rapporte|documente|connu|etabli)|\betai(?:en)?t (?:annonce|prevu|attendu)|\bdevait\b|\baucune (?:decision|source)|\bni sa tenue/;
const NOMS_PERSONNE = '(?:animateurs?|animatrices?|enseignants?|enseignantes?|agents?|surveillants?|educateurs?|personnes?|hommes?|femmes?|professeurs?|adultes?)';
const PLUSIEURS_MIS = new RegExp(`\\b(?:deux|trois|quatre|cinq|plusieurs) ${NOMS_PERSONNE}\\b[^.;]{0,170}\\b(?:ont ete|sont|avaient ete) mis(?:es)? en examen`);
const PLURIEL_OU_RANG = new RegExp(`\\b(?:deux|trois|quatre|cinq|plusieurs|les) ${NOMS_PERSONNE}|\\b(?:premier|premiere|second|seconde|deuxieme|l'autre|l'un)\\b`);
const DELAI_RELATIF_JOURS = 15;
const jourDe = (e) => (/^\d{4}-\d{2}-\d{2}/.test(e?.date ?? '') ? e.date.slice(0, 10) : null);

export function perimesResume(d, aujourdhui) {
  const norme = (s) => sansAccent(s).replaceAll('’', "'");
  const dec = d?.situation?.decision ?? {}, decision = norme([dec.titre, dec.texte ?? d?.synthese?.decision ?? d?.etat_actuel?.[0]].filter(Boolean).join('. '));
  if (!decision) return [];
  const suite = (d?.situation?.suite?.lignes ?? [d?.synthese?.ouvert].filter(Boolean)).map(norme).filter((l) => !/^mesure /.test(l)); // les mesures viennent du déroulé, déjà contrôlé
  const etapes = (d?.deroule ?? []).map((e, i) => ({ i, t: norme(e?.texte), jour: jourDe(e), paru: e?.source?.publie_le ?? null, type: e?.type })), constats = [];
  const libere = (t) => LIBERATION.test(t) && !NON_EFFECTIVE.test(t);

  if (DETENTION.test(decision) && !libere(decision)) {
    // Repère : l'étape de détention la plus ancienne. Une libération compte si elle est datée après, ou si son article est paru après celui de la détention.
    const det = etapes.filter((e) => DETENTION.test(e.t) && !libere(e.t)).sort((a, b) => String(a.jour ?? a.paru ?? '').localeCompare(String(b.jour ?? b.paru ?? '')))[0];
    const apres = (e) => !det || (e.jour && det.jour ? e.jour > det.jour : (e.jour ?? e.paru ?? '') > (det.jour ?? det.paru ?? ''));
    const lib = etapes.find((e) => libere(e.t) && apres(e));
    if (lib && !suite.some(libere)) constats.push({ code: 'CONTRADICTION_JUDICIAIRE', echeance: lib.jour, entree: lib.i });
    else if (lib && !/\b(?:19|20)\d\d\b/.test(`${decision} ${norme(dec.meta)}`)) constats.push({ code: 'SYNTHESE_DEPASSEE', echeance: lib.jour, entree: lib.i });
    else if (!lib) { const ctl = etapes.find((e) => !e.jour && CONTROLE.test(e.t) && !NON_EFFECTIVE.test(e.t) && apres(e)); if (ctl) constats.push({ code: 'DATE_INSUFFISANTE', echeance: null, entree: ctl.i }); }
  }
  for (const l of [decision, ...suite]) {
    if (NON_SUIVIE.test(l)) continue;
    const m = l.match(ANNONCE_DATEE);
    if (m) {
      const ecrit = m[4] ?? l.match(/\b20\d\d\b/)?.[0], dateEn = (a) => `${a}-${String(MOIS_FR[m[3]]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
      // Année non écrite : la plus proche d'aujourd'hui. « Le 8 décembre » lu en janvier est celui du mois dernier, pas dans onze mois (01/01/2027, alerte perdue).
      const an = ecrit ?? String(Number(aujourdhui.slice(0, 4)) - ((new Date(dateEn(aujourdhui.slice(0, 4))) - new Date(aujourdhui)) > 183 * 864e5 ? 1 : 0)), iso = dateEn(an);
      // La même ligne rapporte déjà la suite (« programmé du 16 au 18 novembre… requis le 18 novembre, délibéré au 5 janvier ») : rien à signaler.
      const dejaSuivie = [...l.slice(m.index + m[0].length).matchAll(/\b(\d{1,2})(?:er)? (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?: (20\d\d))?/g)].some((x) => `${x[3] ?? an}-${String(MOIS_FR[x[2]]).padStart(2, '0')}-${x[1].padStart(2, '0')}` >= iso);
      if (!dejaSuivie && iso < aujourdhui && !(!m[4] && (new Date(aujourdhui) - new Date(iso)) > 300 * 864e5)) constats.push({ code: 'SYNTHESE_DEPASSEE', echeance: iso, entree: null });
    } else if (RELATIVE.test(l) && FUTUR.test(l)) {
      // « Dans les prochains jours » n'a de sens qu'à la date de son article : celle de l'étape qui porte la même expression.
      const paru = etapes.filter((e) => e.t.includes(l.match(RELATIVE)[0])).map((e) => e.paru).filter(Boolean).sort().pop();
      if (!paru) constats.push({ code: 'DATE_INSUFFISANTE', echeance: null, entree: null });
      else if ((new Date(aujourdhui) - new Date(paru)) > DELAI_RELATIF_JOURS * 864e5) constats.push({ code: 'SYNTHESE_DEPASSEE', echeance: paru, entree: null });
    }
  }
  const plusieurs = etapes.find((e) => PLUSIEURS_MIS.test(e.t));
  if (plusieurs && /\bmise? en examen/.test(decision) && !PLURIEL_OU_RANG.test(decision)) constats.push({ code: 'IDENTITE_INCERTAINE', echeance: null, entree: plusieurs.i });

  if (!constats.length) {
    const ecrite = derniereDateEcrite(`${dec.meta ?? ''} ${dec.texte ?? ''}`), recente = ecrite && etapes.find((e) => (e.jour ?? e.paru ?? '') > ecrite);
    if (recente) constats.push({ code: 'COMPLEMENT_DOCUMENTAIRE', echeance: recente.jour ?? recente.paru, entree: recente.i });
  }
  return constats;
}
