// =====================================================================
// scripts/lib/contributions.mjs — CONTRIBUTIONS (Muse, comptes suivis) : de la publication repérée à une proposition que l'éditeur peut trancher.
//
//   piste écrite ──► instruire (hors ligne : pertinence, unités, texte proposé, rattachements) ──► enquêter (Discovery) ──► UNE proposition par destination
//
// Une PROPOSITION = un contenu exact + une destination + une version ; sa clé (8 hexadécimaux) en est l'empreinte. Un clic ne vaut que pour elle :
// si le contenu change, la clé change, et l'ancien message répond « remplacé ».
//
// AUCUNE MIGRATION : tout vit dans discovery_etat (clé/valeur, migration 017, en service) ; pistes_a_qualifier est inchangée. AUCUN redéploiement du Worker.
// AUCUNE PUBLICATION : VALIDATE retient un contenu ; scripts/integrer-contributions.mjs le porte dans une PR, et la fusion publie.
// AUCUNE AFFAIRE créée : une piste judiciaire alimente la file de Discovery avec des TITRES DE PRESSE, qui passent tous ses contrôles.
// ACTIVATION : data/contributions-activation.json. Hors du mode « actif », ce module n'écrit rien et n'envoie rien.
// =====================================================================
import { createHash } from 'node:crypto';
import { decomposer, demarche } from './unites-information.mjs';
import { rattacher } from './rattachement-editorial.mjs';
import { plat, formesActeur, INSTITUTIONS } from './referentiel-editorial.mjs';
import { jetonsEtablissement } from './rapprochement-garde.mjs';
import { admissible } from './preuve-claim.mjs';
import { filtrer } from './capteurs.mjs';
import { cleSignal } from './discovery-file.mjs';
import { pertinence, rediger, outilPresente, dateLongue, MOTIF_RECENSEMENT } from './redaction-contribution.mjs';
import { comptesManquants } from './comptes-suivis.mjs';
import { citationsDe, origineCitation, renvoieAuVisuel } from './lecture-muse.mjs';
import { CATEGORIES, QUALIFICATIONS, TITRE_SECTION, defautsContenu } from './contributions-publiees.mjs';

export const VERSION_CONTRIBUTIONS = 'contributions-0.2.0';
export const DISCOVERY_JOURS_MAX = 21; // comme discovery-file.ATTENTE_JOURS : au-delà, l'éditeur est sollicité avec l'enquête documentée
export const ETATS = Object.freeze({
  NOUVELLE: 'nouvelle contribution',
  EN_ATTENTE_QUALIFICATION: 'en attente de qualification',
  DISCOVERY_EN_COURS: 'investigation Discovery en cours',
  EN_ATTENTE_DESTINATION: 'qualifiée, en attente de destination',
  EN_ATTENTE_IDENTITE: 'contenu conservé, compte à authentifier',
  PROPOSITION_PRETE: 'proposition prête à arbitrer',
  INTERVENTION_HUMAINE: 'nécessite une intervention humaine',
  A_CORRIGER: 'correction demandée par l’éditeur',
  VALIDEE_A_INTEGRER: 'validée, à intégrer au contenu',
  PUBLIEE: 'publiée',
  SANS_SUITE: 'écartée : hors sujet ou sans matière propre',
  TRAITEE: 'définitivement traitée (refus, doublon, déjà publiée)',
});
export const MODES = Object.freeze(['inactif', 'simulation', 'pilote', 'actif']);
export const PILOTE_MAX = 5;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;
/**
 * Activation lue dans le fichier versionné. Absente ou mal formée ⇒ inactif (échec fermé).
 * PILOTE : vrais messages et vrais boutons, pour les seules références nommées (« refs », 5 au plus) et jusqu'à « jusqu_au » inclus. Liste vide, mal formée,
 * trop longue ou date passée ⇒ simulation : le pilote s'éteint seul, sans rien perdre.
 */
export function activation(doc, jour = new Date().toISOString().slice(0, 10)) {
  const mode = MODES.includes(doc?.mode) ? doc.mode : 'inactif';
  const r = activationSansStock(doc, jour, mode); return JOUR.test(doc?.stock_depuis ?? '') ? { ...r, stock_depuis: doc.stock_depuis } : r;
}
function activationSansStock(doc, jour, mode) {
  const depuis = JOUR.test(doc?.depuis ?? '') ? doc.depuis : null;
  if (mode === 'pilote') {
    const refs = Array.isArray(doc.refs) ? [...new Set(doc.refs)] : [];
    const valide = refs.length > 0 && refs.length <= PILOTE_MAX && refs.every((r) => /^[0-9a-f]{8}$/.test(r)) && JOUR.test(doc.jusqu_au ?? '') && doc.jusqu_au >= jour;
    return valide ? { mode, depuis: null, stock_historique: false, refs, jusqu_au: doc.jusqu_au } : { mode: 'simulation', depuis: null, stock_historique: false };
  }
  if (mode === 'actif' && !depuis) return { mode: 'inactif', depuis: null, stock_historique: false };
  return { mode, depuis, stock_historique: doc?.stock_historique === true, ...(mode === 'actif' && JOUR.test(doc?.reprise_depuis ?? '') ? { reprise_depuis: doc.reprise_depuis } : {}) };
}
/** Mode vu par la COLLECTE (maintenance-cycle.mjs) : pendant un pilote, elle se comporte exactement comme en simulation. */
export const modeCollecte = (active) => (active.mode === 'pilote' ? 'simulation' : active.mode);
/** Une décision, un envoi, une écriture sont-ils ouverts pour cette référence ? */
export const ouvertePour = (active, ref) => active.mode === 'actif' || (active.mode === 'pilote' && active.refs.includes(ref));
export const refDe = (piste_id) => String(piste_id ?? '').slice(0, 8);
const CLE8 = /^[0-9a-f]{8}$/;
const h8 = (x) => createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 8);

// ---------------------------------------------------------------------
// 1. INSTRUCTION HORS LIGNE
// ---------------------------------------------------------------------
const OUTILS = new Set(['le', 'la', 'les', 'un', 'une', 'des', 'ce', 'cette', 'ces', 'nous', 'il', 'elle', 'ils', 'on', 'je', 'dans', 'pour', 'selon', 'apres', 'avant', 'lors', 'depuis', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']);
// Mots capitalisés qui ne désignent aucun lieu ni établissement précis : une recherche fondée sur eux ne ramène que du bruit (mesuré sur l'archive Muse).
const GENERIQUES = /^(?:etat|ordre|observatoire|inspection|conseil|republique|france|education nationale|maire|ministre|parlement|loi|justice|police|gendarmerie)$|^conseil (?:de|d')|^(?:maitre|me)\b/;
/** Noms propres du texte (hors auteur et institutions) : mots de RECHERCHE, jamais une identification. Un seul mot en tête de phrase n'est pas retenu. */
export function nomsPropres(texte, { organismes = [] } = {}) {
  const exclus = [...organismes.flatMap(formesActeur).map((x) => x.trim()), ...INSTITUTIONS.map((x) => plat(x.libelle))];
  const out = [];
  for (const m of String(texte ?? '').replace(/[@#]\S+/g, ' ').matchAll(/\p{Lu}[\p{L}'’]+(?:[- ](?:(?:de|du|des|la|le|en|sur|sous)[- ])*\p{Lu}[\p{L}'’]+)*/gu)) {
    const debut = !m.index || /[.!?»\n:]\s*$/.test(String(texte).slice(Math.max(0, m.index - 3), m.index));
    const mots = m[0].split(/[ ]/); while (mots.length && OUTILS.has(plat(mots[0]))) mots.shift();
    const n = mots.join(' '); if (n.length < 4 || (debut && mots.length === 1)) continue;
    const p = plat(n); if (GENERIQUES.test(p)) continue; if (exclus.some((x) => x.includes(p) || p.includes(x))) continue;
    if (!out.some((x) => plat(x) === p)) out.push(n);
  }
  return out.slice(0, 6);
}

const LIEU_ACCUEIL = '(?:ecole|creche|maternelle|elementaire|primaire|college|lycee|institut|institution|internat|centre|foyer|etablissement|micro creche|halte garderie)';
/** Affaires connues dont le nom (ou un alias) ou la commune sont écrits. CANDIDATES seulement : jamais un rattachement. */
export function chercherAffaires(texte, fiches) {
  const t = ` ${plat(texte).replace(/[^a-z0-9]+/g, ' ')} `; const a = (j) => t.includes(` ${j} `);
  const out = [];
  for (const f of fiches) {
    const noms = [f.etablissement, ...(f.etablissement_alias ?? [])].filter(Boolean);
    const commune = plat(f.commune).replace(/\s+\d+\s*(?:er|e)$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const lieu = commune.length > 3 && t.includes(` ${commune} `);
    // Un nom d'UN seul mot est souvent un mot courant (« Volontaires » dans « violences volontaires ») : il ne compte que précédé d'un type d'établissement.
    // « Établissement non précisé » ne désigne rien : sans cette exclusion, le mot « non » suffisait à rapprocher six affaires.
    const etab = noms.some((n) => {
      if (/\bnon (?:precise|communique|identifie|nomme)/.test(plat(n))) return false;
      const j = [...jetonsEtablissement(n)]; if (!j.length || !j.every(a)) return false;
      return j.length > 1 || new RegExp(` ${LIEU_ACCUEIL}(?: [a-z0-9]+){0,3} ${j[0]} `).test(t);
    });
    if (etab) out.push({ case_id: f.case_id, motif: lieu ? 'établissement et commune écrits' : 'établissement écrit, commune absente', force: lieu ? 2 : 1 });
  }
  return out.sort((x, y) => y.force - x.force).slice(0, 5).map(({ case_id, motif }) => ({ case_id, motif }));
}

/** Destination « fiche » : établissement ET commune écrits, affaire publique. Un nom seul reste une piste pour l'éditeur. */
function rattachementsFiches(affaires, fiches) {
  return affaires.filter((a) => /commune écrits/.test(a.motif)).map((a) => {
    const f = fiches.find((x) => x.case_id === a.case_id);
    return { objet: 'fiche:' + a.case_id, url: '/affaires/' + a.case_id.toLowerCase() + '/', titre: f.etablissement + ' (' + f.commune + ')', section: { id: 'actions-publiques', titre: TITRE_SECTION }, statut: 'VERIFIE',
      elements: [{ dimension: 'affaire', valeur: 'établissement et commune écrits', force: 'VERIFIABLE' }], limites: ['vérifier que la publication vise bien cette affaire'], deja_couvert: null, publiable: false,
      circuit: 'PR sur data/contributions-editoriales.json ; le dossier approuvé de la fiche n’est pas modifié' };
  });
}

const NATIONAL = /\b(?:senat|assemblee nationale|parlement\w*|conseil constitutionnel|ministre|ministere|elysee|gouvernement)\b/;
/** Commune connue de SNY ÉCRITE comme lieu (« à Paris », « Paris 13e »). Une institution nationale citée : le lieu n'est qu'une adresse, aucun territoire. */
export function territoireEcrit(texte, fiches) {
  const t = plat(texte); if (NATIONAL.test(t)) return null;
  const communes = [...new Set(fiches.map((f) => String(f.commune ?? '').replace(/\s+\d+\s*(?:er|e)$/, '')))].filter((c) => { const n = plat(c).replace(/[^a-z0-9' -]/g, '.'); return c.length > 3 && (new RegExp('\\b(?:a|de|d\'|en|ville de|mairie de) ?' + n + '(?![a-z-])').test(t) || new RegExp('\\b' + n + ' \\d{1,2}(?:er|e)\\b').test(t)); });
  return communes.length === 1 ? communes[0] : null; // plusieurs communes : on ne choisit pas
}
/** Un outil mis à disposition des familles a sa place dans la page de ressources : c'est sa nature, pas une ressemblance de sujet. */
function rattachementOutil(referentiel) {
  const o = referentiel.objets.find((x) => x.id === 'page:ressources-parents'); if (!o) return [];
  return [{ objet: o.id, url: o.url, titre: o.titre, section: { id: 'autres-outils', titre: 'Autres outils signalés' }, statut: 'VERIFIE', elements: [{ dimension: 'nature', valeur: 'outil de prévention mis à disposition', force: 'VERIFIABLE' }],
    limites: ['outil non évalué par SNY : le consulter avant de le relayer'], deja_couvert: null, publiable: false, circuit: 'PR sur data/contributions-editoriales.json' }];
}

/**
 * Instruction d'une contribution, sans réseau. Le texte source n'est PAS conservé : seul le contenu proposé l'est.
 * @param {{ piste_id:string, url:string, publie_le?:string|null, emetteur?:string, motif?:string, territoire?:string|null }} ligne
 * @param {{ texte:string, original?:string|null, original_lu?:boolean, identite_verifiee?:boolean, acteur_id?:string|null, nom_acteur?:string|null, lecture?:object|null, support?:string, extrait?:boolean }} matiere
 *   `texte` : relevé neutre (Muse) ; `original` : légende lue à la source, pour contrôle seulement.
 */
export function instruire(ligneBrute, matiere, { referentiel, fiches = [] }) {
  const ligne = { ...ligneBrute, publie_le: ligneBrute.publie_le ? String(ligneBrute.publie_le).slice(0, 10) : null, territoire: ligneBrute.territoire ?? territoireEcrit(matiere.texte, fiches) };
  const texte = String(matiere.texte ?? '');
  const compte = (/@([\w.]+)/.exec(ligne.emetteur ?? '') ?? [])[1] ?? null;
  const organisme = referentiel.organismes.find((o) => o.id === matiere.acteur_id);
  // Personne ou organisme déjà présenté dans une page publiée : son nom d'usage y est écrit. Sinon, le compte, tel quel.
  const connu = compte && referentiel.objets.flatMap((o) => o.sections).find((s) => s.niveau === 3 && plat(s.titre).replace(/[^a-z0-9]/g, '') === compte.toLowerCase().replace(/[^a-z0-9]/g, ''))?.titre;
  const auteur = organisme?.nom ?? (matiere.identite_verifiee ? matiere.nom_acteur : null) ?? connu ?? (compte ? '@' + compte : String(ligne.emetteur ?? 'auteur'));
  const institutionnel = Boolean(connu) && referentiel.objets.some((o) => o.sections.some((s) => s.titre === connu && s.parent === 'debats'));
  // Un pseudo qui ressemble au nom d'une personne présentée sur le site donne son NOM D'USAGE, jamais son identité : seule une décision humaine l'établit.
  const identite = Boolean(matiere.identite_verifiee);
  const unites = decomposer({ texte, publie_le: ligne.publie_le, auteur, identite_verifiee: identite, original_lu: matiere.original_lu, support: matiere.support, extrait: matiere.extrait });
  const affaires = chercherAffaires(texte, fiches);
  const p = pertinence(texte, { referentiel, unites, affaires, acteur_suivi: Boolean(organisme || matiere.identite_verifiee), affaire_possible: ligne.motif === 'AFFAIRE_POSSIBLE_HORS_CARTE' });
  const outil = p.pertinent && outilPresente(texte) ? rattachementOutil(referentiel) : [];
  const rattachements = [...rattachementsFiches(affaires, fiches), ...outil, ...rattacher({ texte, unites, url: ligne.url, publie_le: ligne.publie_le, acteur_id: matiere.acteur_id, auteur: ligne.emetteur, territoires: ligne.territoire ? [ligne.territoire] : [], sujet_etabli: p.pertinent }, referentiel)].filter((r, n, tous) => r.statut !== 'EXCLU' && tous.findIndex((x) => x.objet === r.objet) === n).slice(0, 6);
  const judiciaire = unites.some((u) => u.type === 'PISTE_JUDICIAIRE') || ligne.motif === 'AFFAIRE_POSSIBLE_HORS_CARTE';
  // Une recherche exige un nom DISTINCTIF : une commune connue seule (« Rouen ») ramène toute son actualité.
  const communes = new Set(fiches.map((f) => plat(f.commune).replace(/\s+\d+\s*(?:er|e)$/, ''))); const noms = judiciaire ? nomsPropres(texte, referentiel) : [];
  const lieuNomme = ligne.motif === 'AFFAIRE_POSSIBLE_HORS_CARTE' || noms.some((n) => new RegExp(LIEU_ACCUEIL + '[^.;,]{0,40}' + plat(n).replace(/[^a-z0-9 -]/g, '.')).test(plat(texte)));
  // Une personne ou un ordre professionnel cités dans une prise de position ne désignent pas une affaire : il faut un lieu d'accueil nommé.
  const enquetable = lieuNomme && noms.some((n) => !communes.has(plat(n))) && !affaires.length;
  const r = rediger({ synthese: texte, compte, nom: auteur, publie_le: ligne.publie_le, url: ligne.url, identite_verifiee: identite, original: matiere.original ?? null, institutionnel });
  if (p.motif === MOTIF_RECENSEMENT) r.refus.push('recensement d’établissements : aucun texte automatique'); // jamais de bouton VALIDATE
  // Ce qui n'a pas été lu est DIT, et retient la proposition : un carrousel lu à moitié ne donne pas un texte « prêt ». Couverture inconnue : avertissement existant.
  // INCONNUE (Muse n'a rien attesté) vaut INCOMPLÈTE : l'absence de déclaration ne donne jamais un texte « prêt ».
  const couverture = matiere.lecture?.couverture ?? 'INCONNUE';
  const manques = couverture === 'COMPLETE' || !/instagram\.com\//.test(ligne.url ?? '') ? [] : couverture === 'PARTIELLE' ? matiere.lecture.manques : ['Muse n’a pas attesté ce qu’il a lu (visuels, son)'];
  if (manques.length) { r.incertitudes.push('lecture incomplète de la publication : ' + manques.join(', ')); if (renvoieAuVisuel(texte)) r.refus.push('le texte repose sur une image ou un propos filmé qui n’a pas été lu en entier'); }
  // Guillemets : mots EXACTS retrouvés dans ce qui a été lu (légende, visuel, son), sinon aucun texte à valider.
  const lu = { textes: [...(matiere.lecture?.textes ?? []), ...(matiere.original ? [{ origine: 'légende', texte: matiere.original }] : [])] };
  const citations = [];
  for (const c of citationsDe([r.contenu?.titre, r.contenu?.texte].join(' '))) { const origine = origineCitation(c, lu); if (origine) citations.push({ origine, texte: c }); else r.refus.push('citation non retrouvée mot pour mot dans la publication : « ' + c.slice(0, 60) + ' »'); }
  const i = { version: VERSION_CONTRIBUTIONS, ref: refDe(ligne.piste_id), url: ligne.url, publie_le: ligne.publie_le ?? null, auteur, identite_verifiee: identite, original_lu: Boolean(matiere.original ?? matiere.original_lu),
    unites: unites.map(({ passage, ...u }) => u), pertinent: p.pertinent, pertinence: p.motif, contenu: r.contenu, refus: r.refus, sensible: r.sensible, incertitudes: r.incertitudes, ...(manques.length ? { lecture_incomplete: true } : {}), ...(citations.length ? { citations } : {}), rattachements, demarche: demarche(texte), dates: [...new Set(unites.flatMap((u) => u.dates_evenement))].sort(),
    discovery: judiciaire && p.pertinent ? { requise: enquetable, affaires, noms, enquete: null, ...(enquetable ? {} : { motif: affaires.length ? 'affaire déjà connue' : 'aucun lieu d’accueil distinctif dans le texte : recherche de presse impossible' }) } : null };
  return { ...i, ...conclure(i) };
}

/** Destinations proposées : la meilleure, plus celles qu'un élément propre désigne (affaire nommée, texte de loi). Les autres restent accessibles par REVIEW. */
export function destinationsDe(i) {
  const v = (i.rattachements ?? []).filter((r) => r.statut === 'VERIFIE' && !r.deja_couvert);
  return v.filter((r, n) => n === 0 || r.elements.some((e) => e.force === 'VERIFIABLE' && e.dimension === 'affaire')).slice(0, 3);
}
/** État d'une contribution d'après ce qui est réellement établi. L'absence de presse n'est jamais, à elle seule, un motif de blocage. */
export function conclure(i) {
  const couvert = i.rattachements?.[0]?.deja_couvert;
  if (couvert?.motif?.startsWith('cette publication est déjà') || (couvert && couvert.entree)) return { etat: 'TRAITEE', motif: 'déjà publiée : ' + couvert.motif + ' (' + i.rattachements[0].url + ')' };
  if (i.pertinent === false) return { etat: 'SANS_SUITE', motif: i.pertinence };
  if (i.pertinence === MOTIF_RECENSEMENT) return { etat: 'INTERVENTION_HUMAINE', motif: 'recensement d’établissements : ouvrir l’original ; aucun établissement n’est repris sans source propre, chaque cas inconnu relève de Discovery' };
  const dest = destinationsDe(i), pret = i.contenu && !i.refus?.length;
  if (i.discovery?.requise && !i.discovery.close && !(pret && dest.length)) return { etat: 'DISCOVERY_EN_COURS', motif: i.discovery.enquete ? 'titres de presse transmis à Discovery, ou recherche à reprendre' : 'recherche de presse à faire' };
  if (i.discovery?.close) return { etat: 'INTERVENTION_HUMAINE', motif: 'recherche de presse sans décision dans le délai : piste conservée, enquête documentée' };
  if (!i.contenu && !i.discovery?.requise && !i.discovery?.affaires?.length && !i.rattachements?.some((r) => r.statut === 'VERIFIE')) return { etat: 'SANS_SUITE', motif: 'procédure sans lieu d’accueil nommé : elle relève de la veille presse' };
  if (!pret) return { etat: 'INTERVENTION_HUMAINE', motif: 'texte non rédigeable automatiquement : ' + (i.refus?.join(' ; ') || 'aucun contenu') };
  const social = i.contenu.sources?.some((s) => s.nature !== 'independante' && /instagram\.com\//.test(s.url));
  if (i.sensible && (i.identite_verifiee || !social)) return { etat: 'INTERVENTION_HUMAINE', motif: i.sensible };
  if (!dest.length) return { etat: 'EN_ATTENTE_DESTINATION', motif: 'contenu qualifié et prêt ; aucun contenu publié ne lui correspond par un élément vérifiable' + (i.identite_verifiee ? '' : ' ; compte à confirmer') };
  // Un clic ne vaut jamais authentification : la décision d'identité passe par data/comptes-suivis.json, avec sa preuve. Le contenu, lui, est conservé.
  if (social && !i.identite_verifiee) return { etat: 'EN_ATTENTE_IDENTITE', motif: 'contenu conservé ; compte à authentifier dans le référentiel des comptes suivis' };
  if (!i.identite_verifiee) return { etat: 'INTERVENTION_HUMAINE', motif: 'contenu prêt ; émetteur à confirmer avant de décider' };
  if (i.lecture_incomplete) return { etat: 'INTERVENTION_HUMAINE', motif: 'lecture incomplète : ouvrir l’original avant de décider' };
  return { etat: 'PROPOSITION_PRETE', motif: 'contenu attribué à un acteur identifié, destination vérifiable (' + i.pertinence + ')' };
}

// ---------------------------------------------------------------------
// 2. ENQUÊTE DISCOVERY (réseau injecté)
// ---------------------------------------------------------------------
/** Recherche de presse par les noms propres. Chaque requête, chaque échec sont consignés : « rien trouvé » ≠ « recherche en panne ». */
export async function enqueter(i, { rechercher, maintenant = new Date().toISOString(), max = 2 }) {
  if (!i.discovery?.requise) return i;
  const noms = i.discovery.noms ?? [];
  const requetes = noms.length ? [`${noms.slice(0, 2).join(' ')} enfants procès`, `${noms.slice(0, 2).join(' ')} violences enquête`].slice(0, max) : [];
  const trouves = new Map(), echecs = [];
  const jetons = noms.flatMap((n) => plat(n).split(/[^a-z0-9]+/)).filter((x) => x.length > 4);
  for (const q of requetes) {
    try {
      for (const x of await rechercher(q)) {
        const t = plat(`${x.titre} ${x.extrait ?? ''}`);
        if (!admissible(x.url) || !jetons.some((j) => t.includes(j)) || filtrer({ title: x.titre, excerpt: x.extrait ?? '' }).decision !== 'CANDIDATE') continue;
        if (!trouves.has(x.url)) trouves.set(x.url, { titre: String(x.titre).slice(0, 200), media: x.media || null, published: x.published ?? null, url: x.url });
      }
    } catch (e) { echecs.push({ requete: q, motif: String(e?.message ?? e).slice(0, 60) }); }
  }
  const debut = i.discovery.enquete?.debut ?? maintenant.slice(0, 10);
  const enquete = { debut, dernier_essai: maintenant.slice(0, 10), requetes, echecs, presse: [...trouves.values()].slice(0, 6), affaires_connues: i.discovery.affaires?.length ?? 0 };
  const close = (Date.parse(maintenant) - Date.parse(debut)) / 864e5 >= DISCOVERY_JOURS_MAX;
  const n = { ...i, discovery: { ...i.discovery, enquete, close } };
  return { ...n, ...conclure(n) };
}
/** Titres de presse → file de Discovery (« attente »), qui les relit et applique TOUS ses critères. Jamais une affaire, jamais le texte de la contribution. */
export async function alimenterDiscovery(sql, i) {
  let n = 0;
  for (const p of i.discovery?.enquete?.presse ?? []) {
    const r = await sql`insert into discovery_signaux (cle, titre, media, published, statut, motif, urls)
      values (${cleSignal(p.titre)}, ${p.titre}, ${p.media}, ${p.published}, 'attente', ${`contribution sociale ${i.ref} : article retrouvé, à qualifier`}, ${JSON.stringify([{ url: p.url, media: p.media, published: p.published }])}::jsonb)
      on conflict (cle) do nothing returning cle`;
    n += r.length;
  }
  return n;
}

// ---------------------------------------------------------------------
// 3. CYCLE DE VIE : même événement, corroboration, évolution
// ---------------------------------------------------------------------
const NATURES = ['rassemblement', 'manifestation', 'marche', 'reunion', 'conference', 'webinaire', 'greve', 'debat', 'colloque', 'proces', 'audience', 'operation'];
/** Clé d'un ÉVÉNEMENT : date écrite + nature + lieu ou destination. Null sans date écrite : deux annonces sans date ne sont jamais fusionnées. */
export function cleEvenement(i) {
  const c = i.contenu; if (c?.categorie === 'PROJET') return 'projet|' + plat(c.acteur.nom) + '|' + plat(c.titre); // le même projet, redit par le même acteur
  if (/^Appel à saisir/.test(c?.titre ?? '')) return 'saisine|' + (destinationsDe(i)[0]?.objet ?? '-'); // une campagne, plusieurs publications : une seule entrée
  if (!c?.evenement_le || !['MOBILISATION', 'PREVENTION'].includes(c.categorie)) return null;
  const n = NATURES.find((x) => plat(c.titre + ' ' + c.texte).includes(x)); if (!n) return null;
  // « rassemblement », « opération », « manifestation » désignent la même action dans la rue, d'un relais à l'autre.
  return c.evenement_le + '|' + (['rassemblement', 'manifestation', 'marche', 'operation'].includes(n) ? 'rue' : n) + '|' + (destinationsDe(i)[0]?.objet ?? '-');
}
/** Plusieurs relais du même événement : UNE contribution, plusieurs sources. La première identifiée porte le texte ; les autres deviennent ses sources. */
export function regrouper(liste, deja = new Set()) {
  const groupes = new Map(), sortie = [];
  for (const i of liste) { const k = ['PROPOSITION_PRETE', 'INTERVENTION_HUMAINE', 'EN_ATTENTE_DESTINATION', 'EN_ATTENTE_IDENTITE'].includes(i.etat) ? cleEvenement(i) : null; if (!k) { sortie.push(i); continue; } if (!groupes.has(k)) groupes.set(k, []); groupes.get(k).push(i); }
  for (const g of groupes.values()) {
    if (g.length === 1) { sortie.push(g[0]); continue; }
    // Celle qui a déjà été proposée garde la main : un relais plus récent, même mieux identifié, ne relance pas l'éditeur.
    g.sort((a, b) => Number(deja.has(b.ref)) - Number(deja.has(a.ref)) || Number(b.identite_verifiee) - Number(a.identite_verifiee) || Number(/\brelaie\b/.test(a.contenu.texte)) - Number(/\brelaie\b/.test(b.contenu.texte)) || String(a.publie_le).localeCompare(String(b.publie_le)) || a.ref.localeCompare(b.ref));
    const [tete, ...reste] = g;
    const src = [...tete.contenu.sources]; for (const x of reste) for (const s of x.contenu.sources) if (!src.some((y) => y.url === s.url)) src.push(s);
    sortie.push({ ...tete, contenu: { ...tete.contenu, sources: src }, doublons: [...new Set([...(tete.doublons ?? []), ...reste.map((x) => x.ref)])] });
    for (const x of reste) sortie.push({ ...x, etat: 'TRAITEE', motif: 'même événement que ' + tete.ref + ' : ajoutée comme source, une seule décision', regroupee_avec: tete.ref });
  }
  return sortie;
}
/** Événement annoncé puis rapporté par une source indépendante LUE : même entrée, qualification relevée, source ajoutée. Nouvelle version, donc nouvel arbitrage. */
export function confirmer(contenu, source) {
  return { ...contenu, qualification: 'CONFIRME', sources: [...contenu.sources.filter((s) => s.url !== source.url), { ...source, nature: 'independante' }],
    precisions: [...new Set([...(contenu.precisions ?? []), 'La tenue de l’événement est rapportée par ' + source.media + '.'])] };
}

/** Ce qui fait une VERSION : le texte affiché et ses sources indépendantes. Un relais de plus du même appel n'en est pas une : aucun nouveau message. */
const substance = (c) => ({ ...c, sources: c.sources.filter((s, n) => n === 0 || s.nature === 'independante').map((s) => s.url) });
/** Clé d'une proposition : contenu exact + destination. Même contenu, même destination ⇒ même clé (rejeu sans effet). */
export const cleProposition = (contenu, dest) => h8([substance(contenu), dest.objet, dest.section?.id ?? null]);
/** Une proposition par destination. Sans destination : une seule, « à placer », pour les cas qui exigent l'éditeur. */
export function propositionsDe(i) {
  if (!['PROPOSITION_PRETE', 'INTERVENTION_HUMAINE'].includes(i.etat) || i.regroupee_avec) return [];
  const base = { ref: i.ref, url: i.url, etat: i.etat, motif: i.motif, incertitudes: i.incertitudes ?? [], auteur: i.auteur };
  const dests = i.contenu && !i.refus?.length ? destinationsDe(i) : [];
  if (!dests.length) return [{ ...base, contenu: i.contenu ?? null, destination: null, cle: h8([i.ref, i.motif, i.contenu ?? null]) }];
  return dests.map((d) => ({ ...base, contenu: i.contenu, destination: alleger(d), cle: cleProposition(i.contenu, d) }));
}
const alleger = (d) => ({ objet: d.objet, url: d.url, titre: d.titre, section: d.section ?? null, elements: d.elements ?? [], limites: d.limites ?? [], circuit: d.circuit ?? null });

/**
 * Instruction RÉDIGÉE à la main : mêmes exigences que l'automatique. Son champ « identite_verifiee » n'est jamais cru : le référentiel des comptes fait foi, au jour du passage.
 * Lecture incomplète : admise seulement si l'instruction écrit que le contenu manquant n'est pas nécessaire, et pourquoi. Citation : avec son origine.
 */
export function controlerRedigee(i, comptes) {
  if (!i?.contenu || !['PROPOSITION_PRETE', 'INTERVENTION_HUMAINE'].includes(i.etat)) return i;
  const manquants = comptesManquants(i.contenu, comptes), n = { ...i, identite_verifiee: !manquants.length };
  if (manquants.length) return { ...n, etat: 'EN_ATTENTE_IDENTITE', motif: 'contenu conservé ; à authentifier : ' + manquants.join(', ') };
  const sansOrigine = citationsDe([i.contenu.titre, i.contenu.texte, ...(i.contenu.precisions ?? [])].join(' ')).filter((c) => !origineCitation(c, { textes: (i.citations ?? []).filter((x) => x?.origine && x.texte) }));
  if (sansOrigine.length) return { ...n, etat: 'INTERVENTION_HUMAINE', motif: 'citation sans origine vérifiée', refus: [...(i.refus ?? []), 'citation sans origine : « ' + sansOrigine[0].slice(0, 60) + ' »'] };
  const social = i.contenu.sources.some((s) => s.nature !== 'independante' && /instagram\.com\//.test(s.url)), l = i.lecture;
  if (social && l?.couverture !== 'COMPLETE' && !(l?.necessaire === false && String(l.motif ?? '').trim())) return { ...n, etat: 'INTERVENTION_HUMAINE', motif: 'lecture de l’original non attestée', refus: [...(i.refus ?? []), 'lecture de l’original non attestée'] };
  return n;
}
/** Instruction RÉDIGÉE en attente de Discovery : au-delà du délai, elle revient à l'éditeur au lieu de rester « en cours » indéfiniment. */
export function aJour(i, jour) {
  if (i?.etat !== 'DISCOVERY_EN_COURS' || !i.instruite_le || (Date.parse(jour) - Date.parse(i.instruite_le)) / 864e5 < DISCOVERY_JOURS_MAX) return i;
  return { ...i, etat: 'INTERVENTION_HUMAINE', motif: 'transmise à Discovery depuis ' + DISCOVERY_JOURS_MAX + ' jours sans décision : vérifier ce qu’est devenue la proposition d’affaire' };
}

// ---------------------------------------------------------------------
// 4. ÉTAT D'UNE CONTRIBUTION — sert au rapport
// ---------------------------------------------------------------------
/** @param {{ ligne:object, instruction?:object|null, decision?:object|null, propositions?:object[], decisions?:Map, publiees?:Set<string>, aujourdhui?:string }} p `decision` : ancien fichier de décisions, par référence. */
export function etatContribution({ ligne, instruction = null, decision = null, propositions = [], decisions = new Map(), publiees = new Set(), aujourdhui = new Date().toISOString().slice(0, 10) }) {
  const ref = refDe(ligne.piste_id);
  const age = Math.max(0, Math.round((Date.parse(aujourdhui) - Date.parse(String(ligne.decouvert_le).slice(0, 10))) / 864e5));
  const e = (etat, motif) => ({ ref, etat, motif, age_jours: age });
  if (publiees.has(ref)) return e('PUBLIEE', 'servie sur le site');
  if (['TRAITEE', 'REJETEE'].includes(decision?.decision)) return e('TRAITEE', decision.motif ?? 'décision consignée');
  const actives = propositions.filter((p) => p.ref === ref && !p.remplacee_par), d = actives.map((p) => decisions.get(p.cle)?.decision ?? null);
  if (d.includes('A_CORRIGER')) return e('A_CORRIGER', 'correction libre demandée : à reprendre dans data/contributions-instruites.json');
  if (d.includes('VALIDEE') && !d.includes(null)) return e('VALIDEE_A_INTEGRER', 'à intégrer par scripts/integrer-contributions.mjs');
  if (d.length && d.every((x) => x === 'REJETEE')) return e('TRAITEE', 'refusée par l’éditeur');
  if (instruction) { const i = aJour(instruction, aujourdhui); return e(i.etat, i.motif); }
  if (ligne.envoyee_le) return e('EN_ATTENTE_QUALIFICATION', 'notifiée par l’ancien circuit, jamais instruite : à relire à la source');
  return age <= 1 ? e('NOUVELLE', 'pas encore instruite') : e('EN_ATTENTE_QUALIFICATION', 'pas encore instruite');
}

// ---------------------------------------------------------------------
// 5. MESSAGE D'ARBITRAGE — le contenu exact, rien d'autre à aller chercher
// ---------------------------------------------------------------------
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const couper = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1) + '…' : String(s));
const jf = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : 'date inconnue');
const SITE = 'https://sousnosyeux.org';
const ANCRES = { 'actions-publiques': '', ville: 'ville', tableau: 'tableau', collectifs: 'collectifs', debats: 'debats', suivi: 'suivi' };
const TYPE_DEST = { fiche: 'Fiche affaire', hub: 'Hub', page: 'Page', dossier: 'Dossier', article: 'Article' };
export const lienDestination = (d) => { const s = d.section?.id?.split('/')[0]; const a = d.objet.startsWith('page:') ? ANCRES[s] : null; return SITE + d.url + (a ? '#' + a : ''); };
/** Ce qui sera affiché, ligne pour ligne. `avant` : l'entrée déjà publiée que celle-ci remplace. */
function apercu(p, avant) {
  const c = p.contenu, q = QUALIFICATIONS[c.qualification];
  const rendu = (x) => [(x.evenement_le ? dateLongue(x.evenement_le) : 'Publié le ' + dateLongue(x.publie_le)) + ' · ' + CATEGORIES[x.categorie] + ' · ' + QUALIFICATIONS[x.qualification].libelle, x.titre, x.texte, ...(x.precisions ?? []), 'Source : ' + x.sources.map((s) => s.media).join(' · ')].join('\n');
  return { avant: avant ? rendu(avant) : null, apres: rendu(c), aide: q.aide };
}
/** @param {object} p proposition ; `avant` : contenu déjà publié pour cette destination ; `rang` : « 1/2 » si plusieurs destinations. */
export function messageArbitrage(p, { avant = null, rang = null } = {}) {
  const c = p.contenu, d = p.destination;
  const L = ['🧭 <b>MAINTENANCE — ' + (avant ? 'MISE À JOUR D’UNE CONTRIBUTION' : p.etat === 'PROPOSITION_PRETE' ? 'ENRICHISSEMENT PROPOSÉ' : 'À VÉRIFIER AVANT DÉCISION') + '</b> · <code>' + esc(p.ref) + '</code>' + (rang ? ' · destination ' + rang : '')];
  if (d) L.push('📍 <b>' + esc(TYPE_DEST[d.objet.split(':')[0]] ?? 'Page') + '</b> : <a href="' + esc(lienDestination(d)) + '">' + esc(couper(d.titre, 100)) + '</a>' + (d.section ? ' › ' + esc(d.section.titre) : ' (rubrique à choisir)'));
  else L.push('📍 <b>Destination</b> : aucune pour l’instant');
  if (c) {
    const a = apercu(p, avant);
    L.push('👤 <b>Acteur</b> : ' + esc(c.acteur.nom) + ' · ' + esc(CATEGORIES[c.categorie]), '🔎 <b>Qualification</b> : ' + esc(QUALIFICATIONS[c.qualification].libelle) + ' (' + esc(a.aide) + ')', '');
    if (a.avant) L.push('<b>Aujourd’hui sur le site</b>', '<blockquote>' + esc(couper(a.avant, 700)) + '</blockquote>');
    L.push('<b>' + (a.avant ? 'Deviendrait' : 'Serait ajouté au site') + '</b>', '<blockquote>' + esc(couper(a.apres, 1500)) + '</blockquote>');
    L.push('🔗 Source : ' + c.sources.slice(0, 5).map((s) => '<a href="' + esc(s.url) + '">' + esc(s.media) + '</a>' + (s.publie_le ? ' (' + jf(s.publie_le) + ')' : '')).join(' · '));
  } else L.push('👤 <b>Acteur</b> : ' + esc(p.auteur ?? 'inconnu'), '', 'Aucun texte proposé.', '🔗 Source : <a href="' + esc(p.url) + '">voir l’original</a>');
  const doutes = [...new Set([...(p.etat !== 'PROPOSITION_PRETE' ? [p.motif] : []), ...(p.incertitudes ?? []), ...(d?.limites ?? [])])];
  if (doutes.length) L.push('', '<b>À savoir</b>', ...doutes.slice(0, 6).map((x) => '• ' + esc(couper(x, 220))));
  if (d?.elements?.length) L.push('', '<i>Pourquoi ici : ' + esc(d.elements.slice(0, 4).map((e) => e.dimension + ' « ' + e.valeur + ' »').join(' ; ')) + '</i>');
  L.push('', c && d ? 'VALIDATE retient ce texte exact. Il sera publié à la fusion de la PR d’intégration, pas par ce clic.' : 'Aucune publication possible en l’état.');
  while (L.join('\n').length > 4000 && L.length > 10) L.splice(L.length - 3, 1); // jamais couper au milieu d'une balise : des lignes entières
  return L.join('\n');
}
export function boutonsArbitrage(p) {
  const b = (text, a) => ({ text, callback_data: 'sny:NC:' + a + ':' + p.cle });
  return { inline_keyboard: [[...(p.contenu && p.destination ? [b('✅ VALIDATE', 'VALIDATE')] : []), b('🟡 REVIEW', 'REVIEW'), b('⛔ REJECT', 'REJECT')]] };
}

// ---------------------------------------------------------------------
// 6. REVIEW — des corrections applicables d'un clic, chacune produit une NOUVELLE proposition
// ---------------------------------------------------------------------
/** Corrections possibles d'une proposition. Chaque option a sa clé : un clic l'applique. */
export function optionsRevue(p, i) {
  const o = []; const c = p.contenu; const ajouter = (libelle, effet) => o.push({ cle: h8([p.cle, effet]), libelle, effet });
  if (c) {
    for (const r of (i?.rattachements ?? []).filter((x) => x.objet !== p.destination?.objet && !x.deja_couvert && x.objet.split(':')[0] in TYPE_DEST).slice(0, 3)) ajouter('📍 ' + couper(r.titre, 38) + (r.statut === 'SUGGERE' ? ' (proche)' : ''), { type: 'destination', objet: r.objet });
    for (const q of Object.keys(QUALIFICATIONS).filter((x) => x !== c.qualification && x !== 'CONFIRME')) ajouter('🔎 ' + QUALIFICATIONS[q].libelle, { type: 'qualification', valeur: q });
    const phrases = c.texte.split(/(?<=[.!?])\s+(?=\p{Lu})/u); if (phrases.length > 1) ajouter('✂️ Garder la 1re phrase seule', { type: 'abreger' });
    if (p.destination) ajouter('🗂 Pas de destination : garder en attente', { type: 'sans_destination' });
  }
  ajouter('✍️ Autre correction (à rédiger)', { type: 'libre' });
  return o;
}
export function messageRevue(p, options) {
  return { texte: '🟡 <b>REVIEW</b> · <code>' + esc(p.ref) + '</code>\nQue faut-il corriger dans « ' + esc(p.contenu?.titre ?? p.auteur ?? 'cette contribution') + ' » ?\nChaque choix t’envoie une proposition corrigée ; l’ancienne ne sera plus valable.',
    boutons: { inline_keyboard: options.map((o) => [{ text: o.libelle, callback_data: 'sny:NC:VALIDATE:' + o.cle }]) } };
}
/** Applique une option. @returns nouvelle proposition, ou null si l'option n'en produit pas. */
export function appliquerOption(p, i, effet) {
  if (effet.type === 'libre' || effet.type === 'sans_destination') return null;
  let contenu = p.contenu, destination = p.destination;
  if (effet.type === 'destination') { const r = i?.rattachements?.find((x) => x.objet === effet.objet); if (!r) return null; destination = alleger(r); }
  if (effet.type === 'qualification') contenu = { ...contenu, qualification: effet.valeur };
  if (effet.type === 'abreger') contenu = { ...contenu, texte: contenu.texte.split(/(?<=[.!?])\s+(?=\p{Lu})/u)[0] };
  if (defautsContenu(contenu).length) return null;
  return { ...p, contenu, destination, etat: p.etat, cle: destination ? cleProposition(contenu, destination) : h8([p.ref, contenu]), corrige: p.cle };
}

// ---------------------------------------------------------------------
// 7. MÉMOIRE (discovery_etat) — sql injecté ; écritures atomiques
// ---------------------------------------------------------------------
const K = { i: (r) => 'contribution:instruction:' + r, p: (c) => 'contribution:proposition:' + c, d: (c) => 'contribution:decision:' + c, e: (c) => 'contribution:envoi:' + c, o: (c) => 'contribution:option:' + c };
const lireJson = (v) => { try { return JSON.parse(v); } catch { return null; } };
const ecrire = (sql, cle, v) => sql`insert into discovery_etat (cle, valeur) values (${cle}, ${JSON.stringify(v)}) on conflict (cle) do update set valeur = excluded.valeur, maj = now()`;
const siAbsent = async (sql, cle, v) => (await sql`insert into discovery_etat (cle, valeur) values (${cle}, ${JSON.stringify(v)}) on conflict (cle) do nothing returning cle`).length > 0;
/** Décision : la première l'emporte ; seule une revue en cours peut encore être suivie d'une décision finale. Deux clics simultanés ⇒ un seul gagne. */
const decider = async (sql, cle, v) => (await sql`insert into discovery_etat (cle, valeur) values (${K.d(cle)}, ${JSON.stringify(v)}) on conflict (cle) do update set valeur = excluded.valeur, maj = now() where discovery_etat.valeur like '%"decision":"A_REVOIR"%' returning cle`).length > 0;
export const memoriserInstruction = (sql, i) => ecrire(sql, K.i(i.ref), i);
/** À la collecte : une instruction déjà en mémoire (corrigée, mise en attente, enquêtée) n'est jamais écrasée par une relecture. */
export const memoriserSiAbsente = (sql, i) => siAbsent(sql, K.i(i.ref), i);
/** @returns {{ instructions:Map, propositions:Map, decisions:Map, envois:Map, options:Map }} */
export async function chargerMemoire(sql) {
  const m = { instructions: new Map(), propositions: new Map(), decisions: new Map(), envois: new Map(), options: new Map() };
  const GENRE = { instruction: 'instructions', proposition: 'propositions', decision: 'decisions', envoi: 'envois', option: 'options' };
  for (const r of await sql`select cle, valeur from discovery_etat where cle like 'contribution:%'`) {
    const [, genre, cle] = String(r.cle).split(':'); const v = lireJson(r.valeur); if (CLE8.test(cle ?? '') && v && GENRE[genre]) m[GENRE[genre]].set(cle, v);
  }
  return m;
}
/** Réserve un envoi : un seul passage l'obtient. Une réservation d'un jour antérieur sans message est celle d'un passage interrompu : elle est reprise. */
async function reserver(sql, cle, jour, envois) {
  if (await siAbsent(sql, K.e(cle), { etat: 'reserve', le: jour })) return true;
  const e = envois.get(cle); if (e?.etat !== 'reserve' || e.le >= jour) return false;
  return (await sql`update discovery_etat set valeur = ${JSON.stringify({ etat: 'reserve', le: jour })}, maj = now() where cle = ${K.e(cle)} and valeur = ${JSON.stringify(e)} returning cle`).length > 0;
}
/** Client de SIMULATION : lit, et refuse toute écriture. */
export const lectureSeule = (sql) => (s, ...v) => { if (!/^\s*select\b/i.test(s[0])) throw new Error('simulation : écriture refusée'); return sql(s, ...v); };

/** Contenu publié pour (publication ou référence, destination) : sert à présenter une évolution, et à ne jamais publier deux fois la même entrée. */
const publieePour = (publiees, p) => (publiees?.contributions ?? []).find((c) => p.destination && c.sources.some((s) => s.url === p.url) && c.destinations.some((x) => x.objet === p.destination.objet && x.statut === 'publie')) ?? null;
const meme = (a, b) => a && b && ['titre', 'texte', 'qualification', 'categorie', 'evenement_le'].every((k) => (a[k] ?? null) === (b[k] ?? null)) && JSON.stringify(substance(a).sources) === JSON.stringify(substance(b).sources);

/**
 * Un passage. Hors du mode « actif », renvoie le même bilan sans rien écrire, envoyer ni chercher.
 * Au plus `max` messages ; propositions prêtes d'abord ; jamais de rappel. Une instruction rédigée l'emporte sur l'automatique.
 */
export async function traiterContributions({ sql: brut, envoyer, rechercher, referentiel, fiches, redigees = [], decisionsFichier = new Map(), publiees = null, comptes = null, active = { mode: 'inactif' }, max = 4, maxEnquetes = 4, maintenant = new Date().toISOString() }) {
  // Pilote : mêmes écritures, mêmes envois que le mode actif, mais pour les seules références nommées ET rédigées ; aucune recherche, rien vers Discovery.
  const pilote = active.mode === 'pilote', actif = active.mode === 'actif' || pilote; const sql = actif ? brut : lectureSeule(brut); const jour = maintenant.slice(0, 10);
  const toutes = await sql`select piste_id, emetteur, url, publie_le::text publie_le, motif, territoire, extrait, decouvert_le::text decouvert_le, envoyee_le, message_id from pistes_a_qualifier order by decouvert_le, created_at`;
  const m = await chargerMemoire(sql); const main = new Map(redigees.map((x) => [x.ref, x]));
  const rows = pilote ? toutes.filter((l) => active.refs.includes(refDe(l.piste_id)) && main.has(refDe(l.piste_id))) : toutes;
  const bilan = { mode: active.mode, recues: toutes.length, ...(pilote ? { hors_pilote: toutes.length - rows.length, refs_introuvables: active.refs.filter((r) => !rows.some((l) => refDe(l.piste_id) === r)) } : {}), examinees: 0, hors_activation: 0, enquetes: 0, transmis_discovery: 0, envoyees: 0, restantes: 0, propositions: [], par_etat: {} };
  const compter = (e) => { bilan.par_etat[e] = (bilan.par_etat[e] ?? 0) + 1; };
  const servies = new Set((publiees?.contributions ?? []).filter((c) => c.destinations.some((d) => d.statut === 'publie')).flatMap((c) => [c.ref ?? c.id, ...(c.doublons ?? [])]));
  let lot = [];
  for (const l of rows) {
    const ref = refDe(l.piste_id), fichier = decisionsFichier.get(ref); if (fichier) { compter('TRAITEE'); continue; }
    // Stock antérieur à l'activation : visible au rapport, jamais traité en silence, sauf instruction rédigée, reprise explicite, ou piste RELUE par la reprise
    // (« reprise_depuis » : son instruction est alors en mémoire — en dehors du mode actif, aucune n'est jamais mémorisée).
    if (actif && !main.has(ref) && !(active.reprise_depuis && m.instructions.has(ref)) && !active.stock_historique && String(l.decouvert_le).slice(0, 10) < active.depuis) { bilan.hors_activation++; compter(etatContribution({ ligne: l, aujourdhui: jour }).etat); continue; }
    let i = main.get(ref) ? { ...controlerRedigee(aJour(main.get(ref), jour), comptes), url: l.url, publie_le: l.publie_le } : m.instructions.get(ref) ?? null;
    const compte = (/@([\w.]+)/.exec(l.emetteur ?? '') ?? [])[1]?.toLowerCase(), a = compte ? comptes?.get(compte) : null, verifie = Boolean(a?.identite_verifiee);
    const identite = { identite_verifiee: verifie, ...(verifie ? { acteur_id: a.acteur_id, nom_acteur: a.organisme.nom } : {}) };
    // Compte authentifié depuis : reprise sur l'extrait conservé (nom d'usage compris) ; sans extrait, sur le texte retenu. Compte révoqué depuis : le contenu attend de nouveau.
    // Ce qui avait été attesté à la première lecture (couverture, citations retrouvées) suit le contenu.
    const lue = i ? { couverture: i.lecture_incomplete ? 'INCONNUE' : 'COMPLETE', manques: [], textes: i.citations ?? [] } : null;
    if (i?.etat === 'EN_ATTENTE_IDENTITE' && !main.has(ref) && verifie && l.extrait) i = null;
    if (!i && l.extrait) i = instruire(l, { texte: l.extrait, lecture: lue, ...identite }, { referentiel, fiches });
    else if (i?.contenu && !main.has(ref) && compte && i.identite_verifiee !== verifie && ['EN_ATTENTE_IDENTITE', 'PROPOSITION_PRETE', 'INTERVENTION_HUMAINE'].includes(i.etat)) { i = { ...i, identite_verifiee: verifie }; i = { ...i, ...conclure(i) }; }
    if (!i) { compter(etatContribution({ ligne: l, publiees: servies, aujourdhui: jour }).etat); continue; }
    bilan.examinees++;
    // En attente de destination : le patrimoine a pu grandir depuis. Le rattachement est recalculé sur le texte retenu, sans relire la source.
    if (i.etat === 'EN_ATTENTE_DESTINATION' && i.contenu && !main.has(ref)) {
      const rattachements = rattacher({ texte: i.contenu.titre + '. ' + i.contenu.texte, unites: i.unites, url: i.url, publie_le: i.publie_le, auteur: l.emetteur, territoires: l.territoire ? [l.territoire] : [], sujet_etabli: true }, referentiel).filter((r) => r.statut !== 'EXCLU').slice(0, 6);
      i = { ...i, rattachements }; i = { ...i, ...conclure(i) };
    }
    if (actif && !pilote && i.discovery?.requise && !i.discovery.close && !main.has(ref) && i.discovery?.enquete?.dernier_essai !== jour && bilan.enquetes < maxEnquetes) {
      bilan.enquetes++; i = await enqueter(i, { rechercher, maintenant }); bilan.transmis_discovery += await alimenterDiscovery(sql, i);
    }
    if (actif && !pilote && main.has(ref) && i.etat === 'DISCOVERY_EN_COURS' && i.discovery?.enquete?.presse?.length) bilan.transmis_discovery += await alimenterDiscovery(sql, i);
    lot.push({ l, i });
  }
  if (pilote) bilan.refs_bloquees = lot.filter((x) => !['PROPOSITION_PRETE'].includes(x.i.etat)).map((x) => x.i.ref + ' ' + x.i.etat);
  const lignes = new Map(lot.map((x) => [x.i.ref, x.l])); const couverts = new Set(redigees.flatMap((x) => x.doublons ?? []));
  const instruites = regrouper(lot.map((x) => x.i), new Set([...m.propositions.values()].map((p) => p.ref)));
  const file = [];
  for (const i of instruites) {
    const l = lignes.get(i.ref);
    if (actif && !main.has(i.ref)) await memoriserInstruction(sql, i);
    if (actif && l.extrait && !['EN_ATTENTE_QUALIFICATION', 'NOUVELLE', 'EN_ATTENTE_IDENTITE'].includes(i.etat)) await sql`update pistes_a_qualifier set extrait = null where piste_id = ${l.piste_id}`;
    const connues = [...m.propositions.values()].filter((p) => p.url === i.url || p.ref === i.ref);
    compter(etatContribution({ ligne: l, instruction: i, propositions: connues, decisions: m.decisions, publiees: servies, aujourdhui: jour }).etat);
    if (couverts.has(i.ref) || i.etat === 'TRAITEE') continue;
    // Une proposition corrigée par REVIEW fait foi : l'automatique ne la remplace pas. Une instruction rédigée plus récente, si.
    const revue = connues.filter((p) => m.decisions.get(p.cle)?.decision === 'A_REVOIR' || m.decisions.get(p.cle)?.decision === 'A_CORRIGER' || p.corrige);
    if (revue.length && !(main.get(i.ref)?.instruite_le > (revue.map((p) => m.decisions.get(p.cle)?.le ?? p.cree_le).sort().at(-1) ?? ''))) continue;
    const props = propositionsDe(i);
    for (const [n, p] of props.entries()) {
      const anciennes = connues.filter((x) => x.cle !== p.cle && !x.remplacee_par && (x.destination?.objet ?? null) === (p.destination?.objet ?? null));
      // Refusée : jamais reproposée par la machine. Seule une nouvelle instruction rédigée rouvre la question.
      if (anciennes.some((x) => m.decisions.get(x.cle)?.decision === 'REJETEE') && !main.has(i.ref)) continue;
      const servie = publieePour(publiees, p); if (servie && meme(servie, p.contenu)) continue;
      bilan.propositions.push({ cle: p.cle, ref: p.ref, objet: p.destination?.objet ?? null, etat: p.etat });
      if (m.decisions.has(p.cle) || m.envois.get(p.cle)?.message_id) continue;
      file.push({ l, p: { ...p, cree_le: jour }, anciennes, avant: servie, rang: props.length > 1 ? (n + 1) + '/' + props.length : null });
    }
  }
  // Correction (REVIEW) enregistrée mais dont le message n'est jamais parti (interruption) : renvoyée, sinon elle serait perdue.
  for (const p of m.propositions.values()) if (p.corrige && !p.remplacee_par && !m.decisions.has(p.cle) && !m.envois.get(p.cle)?.message_id && !file.some((x) => x.p.cle === p.cle)) {
    const l = rows.find((x) => refDe(x.piste_id) === p.ref); if (l) file.push({ l, p, anciennes: [], avant: publieePour(publiees, p), rang: null });
  }
  file.sort((a, b) => (a.p.etat === 'PROPOSITION_PRETE' ? 0 : 1) - (b.p.etat === 'PROPOSITION_PRETE' ? 0 : 1));
  if (!actif) { bilan.a_envoyer = file.length; bilan.messages = file.map((x) => ({ texte: messageArbitrage(x.p, { avant: x.avant, rang: x.rang }), boutons: boutonsArbitrage(x.p) })); return bilan; }
  for (const x of file) {
    if (bilan.envoyees >= max) { bilan.restantes++; continue; }
    if (!(await reserver(sql, x.p.cle, jour, m.envois))) continue; // un autre passage l'envoie
    await ecrire(sql, K.p(x.p.cle), x.p);
    let mid;
    try { mid = await envoyer(messageArbitrage(x.p, { avant: x.avant, rang: x.rang }), boutonsArbitrage(x.p)); }
    catch (e) { await sql`delete from discovery_etat where cle = ${K.e(x.p.cle)}`; throw e; } // rien n'est marqué : repris au passage suivant
    await ecrire(sql, K.e(x.p.cle), { etat: 'envoye', le: jour, message_id: mid ?? 0 });
    for (const a of x.anciennes) await ecrire(sql, K.p(a.cle), { ...a, remplacee_par: x.p.cle });
    await sql`update pistes_a_qualifier set envoyee_le = coalesce(envoyee_le, now()), message_id = ${mid}, extrait = null where piste_id = ${x.l.piste_id}`;
    bilan.envoyees++;
  }
  return bilan;
}

/**
 * Clic de l'éditeur sur une proposition ou sur une option de revue.
 * @returns {{ issue:'introuvable'|'enregistree'|'double_clic'|'obsolete'|'revue'|'corrigee', texte?:string, message?:{texte:string,boutons:object}, apres?:(mid:number)=>Promise<void> }}
 *   `apres` : à appeler une fois le message suivant réellement envoyé.
 */
export async function enregistrerDecisionContribution({ sql, action, cle, redigees = [], comptes = null, active = { mode: 'inactif' }, maintenant = new Date().toISOString() }) {
  if (!['actif', 'pilote'].includes(active.mode) || !CLE8.test(cle) || !['VALIDATE', 'REVIEW', 'REJECT'].includes(action)) return { issue: 'introuvable' };
  const m = await chargerMemoire(sql), le = maintenant.slice(0, 10); const instruction = (ref) => redigees.find((x) => x.ref === ref) ?? m.instructions.get(ref) ?? null;
  const o = m.options.get(cle);
  if (o) {
    if (action !== 'VALIDATE') return { issue: 'introuvable' };
    const p = m.propositions.get(o.proposition); if (!p || !ouvertePour(active, p.ref)) return { issue: 'introuvable' };
    if (p.remplacee_par) return { issue: 'obsolete', texte: 'Une correction a déjà été appliquée à cette proposition.' };
    if (o.effet.type === 'libre') { await ecrire(sql, K.d(p.cle), { decision: 'A_CORRIGER', le }); return { issue: 'enregistree', texte: 'CORRECTION À RÉDIGER : la contribution est inscrite au rapport du lundi jusqu’à sa reprise. Le bot ne lit pas les messages écrits : donne ta correction en session.' }; }
    if (o.effet.type === 'sans_destination') { const i = instruction(p.ref); await ecrire(sql, K.i(p.ref), { ...i, rattachements: (i?.rattachements ?? []).map((r) => ({ ...r, statut: 'SUGGERE' })), etat: 'EN_ATTENTE_DESTINATION', motif: 'destination écartée par l’éditeur : contenu conservé' }); await ecrire(sql, K.p(p.cle), { ...p, remplacee_par: 'en-attente' }); return { issue: 'enregistree', texte: 'EN ATTENTE DE DESTINATION : le contenu qualifié est conservé, rien ne sera publié.' }; }
    const n = appliquerOption(p, instruction(p.ref), o.effet); if (!n) return { issue: 'obsolete', texte: 'Cette correction ne s’applique plus à la version actuelle.' };
    if (!(await siAbsent(sql, K.p(n.cle), { ...n, cree_le: le }))) return { issue: 'double_clic', texte: 'Cette correction a déjà été appliquée.' };
    await ecrire(sql, K.p(p.cle), { ...p, remplacee_par: n.cle });
    return { issue: 'corrigee', message: { texte: messageArbitrage(n), boutons: boutonsArbitrage(n) }, apres: (mid) => ecrire(sql, K.e(n.cle), { etat: 'envoye', le, message_id: mid ?? 0 }) };
  }
  const p = m.propositions.get(cle); if (!p || !ouvertePour(active, p.ref)) return { issue: 'introuvable' };
  if (p.remplacee_par) return { issue: 'obsolete', texte: 'Cette proposition a été remplacée par une version plus récente. Aucune décision enregistrée.' };
  if (action === 'VALIDATE' && (!p.contenu || !p.destination)) return { issue: 'introuvable' };
  // Identité relue AU CLIC : un compte révoqué ou arrivé à échéance depuis l'envoi ne peut plus être validé.
  const manquants = action === 'VALIDATE' ? comptesManquants(p.contenu, comptes) : []; if (manquants.length) return { issue: 'obsolete', texte: 'Compte non authentifié (' + manquants.join(', ') + '). Aucune décision enregistrée.' };
  const decision = { VALIDATE: 'VALIDEE', REVIEW: 'A_REVOIR', REJECT: 'REJETEE' }[action];
  if (action === 'REVIEW' && m.decisions.get(cle)?.decision === 'A_REVOIR') { const op = optionsRevue(p, instruction(p.ref)); return { issue: 'revue', message: messageRevue(p, op) }; }
  if (!(await decider(sql, cle, { decision, le, ref: p.ref, objet: p.destination?.objet ?? null }))) return { issue: 'double_clic', texte: 'Déjà enregistrée (' + (m.decisions.get(cle)?.decision ?? 'à l’instant') + ').' };
  if (action === 'REVIEW') { const op = optionsRevue(p, instruction(p.ref)); for (const x of op) await ecrire(sql, K.o(x.cle), { proposition: cle, effet: x.effet }); return { issue: 'revue', message: messageRevue(p, op) }; }
  return { issue: 'enregistree', texte: action === 'VALIDATE' ? 'TEXTE RETENU pour ' + p.destination.titre + '. Rien n’est encore publié : il part dans la prochaine PR d’intégration.' : 'REFUSÉE : elle ne sera pas reproposée.' };
}
/** Indicateurs du rapport (fonction pure). Chaque ligne reçue figure dans exactement un état ; les compteurs de décisions portent sur les propositions. */
export function indicateurs({ lignes, memoire, redigees = [], decisionsFichier = new Map(), publiees = null, aujourdhui }) {
  const R = new Map(redigees.map((x) => [x.ref, x])), servies = new Set((publiees?.contributions ?? []).filter((c) => c.destinations.some((d) => d.statut === 'publie')).flatMap((c) => [c.ref ?? c.id, ...(c.doublons ?? [])]));
  const props = [...memoire.propositions.values()], doublons = new Set([...memoire.instructions.values(), ...redigees].flatMap((i) => i.doublons ?? []));
  const etats = lignes.map((ligne) => { const ref = refDe(ligne.piste_id); return etatContribution({ ligne, instruction: R.get(ref) ?? memoire.instructions.get(ref) ?? null, decision: decisionsFichier.get(ref) ?? null, propositions: props, decisions: memoire.decisions, publiees: servies, aujourdhui }); });
  const n = (...e) => etats.filter((x) => e.includes(x.etat)).length; const dec = (d) => [...memoire.decisions.values()].filter((x) => x.decision === d).length;
  const reste = etats.filter((x) => !['PUBLIEE', 'SANS_SUITE', 'TRAITEE'].includes(x.etat));
  return { etats, recues: lignes.length, qualifiees: etats.filter((x) => { const i = R.get(x.ref) ?? memoire.instructions.get(x.ref); return Boolean(i?.contenu) && !i.refus?.length; }).length, attente_destination: n('EN_ATTENTE_DESTINATION'), discovery: n('DISCOVERY_EN_COURS'), doublons: doublons.size,
    propositions: props.length, envoyees: [...memoire.envois.values()].filter((x) => x.message_id).length, validees: dec('VALIDEE'), refusees: dec('REJETEE'), revues: dec('A_REVOIR') + dec('A_CORRIGER'), publiees: servies.size, ecartees: n('SANS_SUITE'), restant: reste.length, restant_age_max: Math.max(0, ...reste.map((x) => x.age_jours)) };
}
/** Publication que le tri de Muse laissait de côté (« position générale ») : à retenir comme piste ? Seulement si elle est pertinente ET rattachable ou rédigeable. */
export const meriteUnePiste = (i) => ['PROPOSITION_PRETE', 'EN_ATTENTE_DESTINATION', 'EN_ATTENTE_IDENTITE'].includes(i.etat) || (i.etat === 'INTERVENTION_HUMAINE' && destinationsDe(i).length > 0);
/** Propositions validées, à porter dans une PR (lecture seule). */
export async function aIntegrer(sql) {
  const m = await chargerMemoire(sql);
  return [...m.propositions.values()].filter((p) => !p.remplacee_par && m.decisions.get(p.cle)?.decision === 'VALIDEE').map((p) => ({ ...p, valide_le: m.decisions.get(p.cle).le, doublons: m.instructions.get(p.ref)?.doublons ?? [] }));
}
