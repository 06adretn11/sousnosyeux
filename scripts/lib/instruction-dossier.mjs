// =====================================================================
// scripts/lib/instruction-dossier.mjs — INSTRUCTION des informations validées candidates à un DOSSIER ÉDITORIAL publié. Fonctions PURES.
//
// Remplace le rappel brut unitaire (« Information validée à examiner pour le dossier », un message par fait : 36 rappels le 18/12/2026 à la bascule
// du dossier Paris en « publié », run sny-clics 50350133858). Une information validée pour une fiche ne vaut pas validation pour un dossier :
//   1. regroupement : une même prise de parole reprise par plusieurs médias le même jour = UNE position (sources conservées) ; un même libellé à des
//      dates ou sources différentes reste distinct (jamais fusionné sans preuve) ;
//   2. qualification : chaque groupe reçoit UN statut et UN motif (rapport consolidé) — seul « proposable » peut devenir une proposition ;
//   3. proposition : le passage EXACT (section, date, niveau, acteur, texte, sources) que VALIDATE ajoutera au dossier, et rien d'autre.
// Aucune écriture, aucun réseau : la relecture de la source est un port injecté (instruire-dossiers.mjs).
// =====================================================================
import { createHash } from 'node:crypto';
import { paroleProjetee } from './destinations.mjs';
import { RE_FONCTION_PUBLIQUE } from './paroles-attribuees.mjs';

export const VERSION_INSTRUCTION = 'instruction-dossier-1';
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const h = (s) => createHash('sha256').update(s).digest('hex');

/** Statuts du rapport. Seul PROPOSABLE produit une proposition ; les autres sont dits une fois, dans le rapport consolidé, jamais en rappel unitaire. */
export const STATUTS = Object.freeze({
  PROPOSABLE: 'apport nouveau, attribué, daté et sourcé : proposition de mise à jour du dossier',
  DEJA_DANS_LE_DOSSIER: 'déjà présent dans le dossier (même source, ou même objet déjà rédigé pour cet acteur)',
  FICHE_SEULEMENT: 'propre à l’affaire : reste sur sa fiche, sans reprise au dossier',
  ACTEURS_DE_TERRAIN: 'prise de position d’un acteur de terrain : relève de la section « Acteurs de terrain » de la fiche, pas du dossier',
  ATTRIBUTION_INSUFFISANTE: 'locuteur non identifiable ou fonction absente : aucune carte publiable',
  TEMPORALITE_A_VERIFIER: 'date ou période extraite postérieure à la publication de la source : à vérifier, aucune carte',
  TROP_GENERIQUE: 'formule générique sans objet ni date précis : ne suffit pas seule à une mise à jour',
  SOURCE_ILLISIBLE: 'source originale non relue (inaccessible) : aucune carte, nouvel essai au passage suivant',
  CITATION_NON_RETROUVEE: 'citation non retrouvée dans la source relue : aucune carte',
  DEJA_DECIDE: 'déjà proposé et décidé (VALIDATE, REVIEW ou REJECT conservés) : aucune relance sans apport nouveau',
});

// --- qualification du locuteur ----------------------------------------
const RE_DOCUMENT = /^(?:le|la|les|un|une)\s+(?:communiqu|plainte|jugement|conseil\b|decision|rapport|texte|lettre|courrier)/;
const RE_ANONYME = /\b(?:une personne|l un d entre|cet ancien|un temoin|une source)\b/;
const RE_ROLE_NU = /^(?:l |le |la |les )?(?:avocate?s?|inspectrices?|inspecteurs?|enqueteurs?|parents?|familles?|meres?|peres?)$/;
const RE_PRIVE = /\b(?:mere|pere|parent|famille|eleve|prenom d emprunt|grand mere|grand pere)\b/;
const RE_AVOCAT = /\b(?:me|maitre|avocate?s?|conseil)\b/;
const RE_COLLECTIF = /\b(?:collectif|association|metoo|fondation|federation de parents|fcpe)\b/;
/** Qualité exploitable : une fonction, pas un fragment de phrase (« la semaine dernière, a claqué la porte… »). */
const qualiteValide = (q) => !!q && q.length <= 120 && !/\b(?:a|ont|avait|est)\s+\p{L}+é\b/u.test(q) && !/^(?:la semaine|hier|aujourd|le jour|lors)/i.test(q);

/**
 * Qualités ÉTABLIES par une source (revue humaine), datées : une personne nommée dont l'extraction n'a pas retenu la fonction. La qualité ne vaut que pour une
 * déclaration publiée dans la fenêtre [du, au] (une fonction change : candidate avant l'élection, autre chose après). La preuve est la source citée.
 */
export const QUALITES_ETABLIES = [
  { acteur: /^rachida dati$/, du: '2025-09-01', au: '2026-03-22', qualite: 'candidate LR et MoDem à la mairie de Paris',
    preuve: { media: 'CNEWS (dépêche AFP)', url: 'https://www.cnews.fr/france/2026-02-16/paris-neuf-animateurs-dune-ecole-maternelle-suspendus-pour-violences-physiques-et', publie_le: '2026-02-16',
      extrait: 'La candidate LR et MoDem à la mairie de Paris Rachida Dati et une dizaine d’élus de son camp…' } },
];
/** Désignation nettoyée des débris d'extraction : « auprès de l'AFP l'avocat X » → « l'avocat X » ; « Rachida Dati qui » → « Rachida Dati ». */
const nettoyer = (a) => String(a ?? '').trim().replace(/^aupr[eè]s de (?:l['’]\s?)?[A-Z]{2,}\s+/u, '').replace(/\s+qui(?:\s.*)?$/u, '').trim();

/** Qui parle, et en quelle qualité ? → { acteur, qualite, famille: 'institution'|'avocat'|'collectif'|'prive'|'media', insuffisant: motif|null } */
export function locuteur(f) {
  if (f.nature !== 'parole' || !f.parole) return { acteur: f.acteur ?? null, qualite: null, famille: 'institution', insuffisant: null };
  const p = paroleProjetee(f).parole;
  const acteur = nettoyer(p.acteur);
  const etablie = QUALITES_ETABLIES.find((q) => q.acteur.test(norm(acteur)) && String(f.source?.publie_le ?? '') >= q.du && String(f.source?.publie_le ?? '') <= q.au);
  const qualite = qualiteValide(p.qualite) ? p.qualite.trim() : etablie?.qualite ?? null;
  const a = norm(acteur), tout = `${a} ${norm(qualite)}`;
  if (f.source?.media && a === norm(f.source.media)) return { acteur, qualite, famille: 'media', insuffisant: 'le média est présenté comme locuteur (motivation judiciaire rapportée) : relève de la chronologie de la fiche' };
  if (!a || RE_DOCUMENT.test(a)) return { acteur, qualite, famille: null, insuffisant: 'un document (communiqué, plainte…) est présenté comme locuteur : auteur exact à identifier' };
  if (RE_ANONYME.test(a) || RE_ROLE_NU.test(a)) return { acteur, qualite, famille: null, insuffisant: 'locuteur non identifiable (désignation générique)' };
  if (RE_PRIVE.test(tout)) return { acteur, qualite, famille: 'prive', insuffisant: null };
  if (RE_AVOCAT.test(a)) return { acteur, qualite, famille: 'avocat', insuffisant: null };
  if (RE_COLLECTIF.test(tout)) return { acteur, qualite, famille: 'collectif', insuffisant: null };
  if (RE_FONCTION_PUBLIQUE.test(`${acteur} ${qualite ?? ''}`) || /\b(?:parquet|maire|ville|mairie|prefet|ministre|senat|syndicat|rectorat|inspection|candidate?|elue?s?|depute|senateur|conseill)\w*/.test(tout)) return { acteur, qualite, famille: 'institution', insuffisant: null };
  // Nom propre sans fonction : la désignation existe, la qualité manque (relecture de la source pour la compléter avant toute proposition).
  if (/^\p{Lu}\p{Ll}+(?:[ -]\p{Lu}\p{Ll}+)+$/u.test(acteur) && !qualite) return { acteur, qualite, famille: null, insuffisant: 'personne nommée sans fonction établie : qualité à compléter avant toute proposition' };
  if (/^\p{Lu}\p{Ll}+(?: \(.*\))?$/u.test(acteur)) return { acteur, qualite, famille: 'prive', insuffisant: null };   // prénom seul : un particulier
  return { acteur, qualite, famille: null, insuffisant: 'qualité du locuteur non établie' };
}

/** Désignation publique du locuteur : « Emmanuel Grégoire, le maire de Paris » (le nom suit la qualité quand l'extraction les a inversés). */
export function designation({ acteur, qualite }) {
  if (!qualite) return acteur;
  const nomEnQualite = /^\p{Lu}\p{Ll}+(?:[ -]\p{Lu}\p{Ll}+)+$/u.test(qualite) && !/^\p{Lu}/u.test(acteur);
  return nomEnQualite ? `${qualite}, ${acteur}` : `${acteur}, ${qualite}`;
}

// --- regroupement --------------------------------------------------------
const citation1 = (f) => norm((f.parole?.citations ?? [])[0]?.texte ?? f.citation ?? '').slice(0, 80);
/** Clé de regroupement : même locuteur + même citation + même jour de publication (repris par plusieurs médias) ; sinon même libellé + même date/source. */
export function cleGroupe(f) {
  if (f.nature === 'parole' && f.parole) return `p|${norm(paroleProjetee(f).parole.acteur)}|${citation1(f)}|${f.source?.publie_le ?? f.date ?? ''}`;
  return `f|${norm(f.libelle)}|${f.date ?? f.periode ?? ''}|${f.source?.url ?? ''}`;
}
export function regrouper(faits) {
  const g = new Map();
  for (const f of faits) { const k = cleGroupe(f); if (!g.has(k)) g.set(k, []); g.get(k).push(f); }
  return [...g.values()].map((fs) => fs.sort((a, b) => String(a.source?.publie_le ?? '').localeCompare(String(b.source?.publie_le ?? '')) || a.id.localeCompare(b.id)));
}

// --- comparaison au dossier ----------------------------------------------
export const textesDossier = (de) => JSON.stringify(de ?? {});
export function urlsDossier(de) { return new Set([...textesDossier(de).matchAll(/https?:\/\/[^"\s]+/g)].map((m) => m[0].replace(/[?#].*$/, '').replace(/\/$/, ''))); }
// Objets des mesures (libellés fermés de l'extraction) → mots qui, présents dans un passage de la VILLE, prouvent que l'objet est déjà rédigé.
const OBJETS = [[/formation/, /formation/], [/information/, /information des familles|informer les familles/], [/accompagnement/, /cellule d.ecoute|accompagnement/], [/controle/, /controle/], [/suspension/, /suspen/]];
/** L'objet de cette mesure est-il déjà rédigé dans le dossier (même acteur institutionnel) ? */
function objetDejaRedige(f, de) {
  if (f.nature !== 'mesure') return false;
  const lib = norm(f.libelle);
  const passages = (de?.reponses ?? []).flatMap((g) => g.items ?? []).filter((i) => /ville|paris|conseil de paris|mairie/i.test(norm(i.acteur))).map((i) => norm(i.texte));
  return OBJETS.some(([o, preuve]) => o.test(lib) && passages.some((t) => preuve.test(t)));
}
/** Formule close de l'extraction sans objet précis (« des mesures de renforcement de… ») ni date : insuffisante seule. */
const generique = (f) => f.nature !== 'parole' && !f.date && /^selon la presse (?:la collectivite a mis en|des mesures)/.test(norm(f.libelle));
/** Propre à UNE affaire (« cet animateur », « l'enfant », « à l'encontre d'un… ») : la parole reste sur la fiche, même d'une institution. */
/** La parole porte sur la RÉPONSE PUBLIQUE ou le SYSTÈME (objet d'un dossier transversal), et pas seulement sur une affaire. */
const RE_TRANSVERSAL = /\b(?:municipalite|ville de paris|la ville|mairie|perisco\w*|signalements?|institutions?|pouvoirs publics|education nationale|ministere|rectorat|recrutement|controles?|antecedents|deni|opacite|services d enquete|ampleur)\b/;
const RE_SPECIFIQUE = /\b(?:cet animateur|cette ecole|cet etablissement|l enfant\b|a l encontre d un|son enfant|ce dossier|cette affaire|cet homme)\b/;

/** Temporalité : une date/période extraite POSTÉRIEURE à la publication de la source est impossible (fait mal lu). */
function temporaliteFausse(f) {
  const pub = f.source?.publie_le; const d = f.date ?? f.periode;
  return !!(pub && d && String(d).slice(0, Math.min(String(d).length, 10)) > String(pub).slice(0, String(d).length));
}

// --- section et passage --------------------------------------------------
export const SECTION_MOBILISATIONS = 'Mobilisations des familles et des collectifs';
/** Section du dossier qui reçoit le passage (bloc EXISTANT par son sens ; à défaut, une section NOUVELLE annoncée dans la proposition, jamais créée sans GO). */
export function sectionDe(f, loc, de) {
  const titres = (de?.reponses ?? []).map((g) => g.titre);
  const t = `${norm(f.libelle)} ${norm(loc.acteur)} ${citation1(f)}`;
  const trouve = (re) => titres.find((x) => re.test(norm(x)));
  if (f.nature === 'mobilisation') return { titre: trouve(/mobilis|familles|collectif/) ?? SECTION_MOBILISATIONS, nouvelle: !trouve(/mobilis|familles|collectif/) };
  if (/suspen|conservatoire/.test(t) && trouve(/suspen/)) return { titre: trouve(/suspen/), nouvelle: false };
  if (/senat|ministre|national|loi\b|gouvernement/.test(t) && trouve(/national/)) return { titre: trouve(/national/), nouvelle: false };
  if (/ville|maire|mairie|paris|collectivite/.test(t) && trouve(/ville/)) return { titre: trouve(/ville/), nouvelle: false };
  return { titre: 'Autres prises de position publiques', nouvelle: true };
}
const NIVEAU_DE = (f) => (f.nature === 'parole' ? 'position' : f.nature === 'mobilisation' ? 'mobilisation' : f.realisation === 'réalisée' ? 'mise_en_oeuvre' : 'annonce');
const jourFr = (d) => { const [y, m, j] = String(d).split('-'); const M = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']; return j ? `${Number(j) === 1 ? '1er' : Number(j)} ${M[Number(m) - 1]} ${y}` : m ? `${M[Number(m) - 1]} ${y}` : y; };

/** Le passage EXACT ajouté par VALIDATE. Toujours attribué (« selon <média> ») ; une parole est citée mot pour mot, jamais reformulée en fait établi. */
export function passage(groupe, loc) {
  const f = groupe[0];
  const sources = groupe.map((x) => x.source).filter(Boolean).filter((s, i, a) => a.findIndex((y) => y.url === s.url) === i).map((s) => ({ media: s.media, publie_le: s.publie_le, url: s.url }));
  const medias = [...new Set(sources.map((s) => s.media))].join(' et ');
  const date = f.date && f.date.length === 10 ? f.date : f.source?.publie_le;
  let texte;
  if (f.nature === 'parole') {
    const cit = paroleProjetee(f).parole.citations.map((c) => c.texte).join(' […] ');
    // Contexte : la parole est rapportée dans un article consacré à une affaire précise — elle est située, jamais généralisée.
    const ctx = f.portee !== 'territoire' && f.etablissement ? `, dans un article consacré à l’affaire de l’${f.etablissement.charAt(0).toLowerCase()}${f.etablissement.slice(1)}` : '';
    texte = `Selon ${medias} (${jourFr(f.source.publie_le)})${ctx} : « ${cit} ». Position attribuée, rapportée par la presse ; elle n’établit pas un fait.`;
  } else {
    texte = `${f.libelle.replace(/^Selon la presse, /, `Selon ${medias}, `).replace(/\.$/, '')}${f.territoire ? ` (${f.territoire})` : ''}${f.date ? `, le ${jourFr(f.date)}` : ''}.`;
  }
  return { date, niveau: NIVEAU_DE(f), acteur: f.nature === 'parole' ? designation(loc) : (f.acteur || (f.nature === 'mobilisation' ? 'Familles et collectifs' : 'Ville de Paris')), texte, sources };
}
export const empreintePassage = (slug, section, item) => h(JSON.stringify([slug, section, item.date, item.niveau, item.acteur, item.texte, item.sources.map((s) => s.url)])).slice(0, 16);

/**
 * Instruit les candidats d'UN dossier.
 * @param {object[]} candidats faits validés (matiere-validee) proposés par destinations.dossiersAExaminer, avec `decided_at`
 * @param {{slug:string, titre:string, de:object, depuis:string|null, decidees:Map<string,string>}} ctx
 *   de : dossier_editorial actuel · depuis : instant de mise en service de l'instruction (avant = stock) · decidees : id de fait → décision d'une proposition antérieure
 * @returns {{groupes:{ids:string[], statut:string, motif:string, stock:boolean, section?:object, item?:object, hash?:string, relire?:object}[]}}
 */
export function instruire(candidats, { slug, de, depuis = null, decidees = new Map() }) {
  const urls = urlsDossier(de);
  const out = [];
  for (const g of regrouper(candidats)) {
    const f = g[0], ids = g.map((x) => x.id);
    const stock = !!depuis && g.every((x) => x.decided_at && x.decided_at < depuis);
    const r = (statut, motif = STATUTS[statut], extra = {}) => out.push({ ids, statut, motif, stock, case_ids: [...new Set(g.map((x) => x.case_id))], libelle: f.libelle, ...extra });
    const deja = ids.map((i) => decidees.get(i)).find(Boolean);
    if (deja) { r('DEJA_DECIDE', `${STATUTS.DEJA_DECIDE} — ${deja}`); continue; }
    if (g.some((x) => x.source?.url && urls.has(x.source.url.replace(/[?#].*$/, '').replace(/\/$/, '')))) { r('DEJA_DANS_LE_DOSSIER', `${STATUTS.DEJA_DANS_LE_DOSSIER} (source déjà citée)`); continue; }
    if (objetDejaRedige(f, de)) { r('DEJA_DANS_LE_DOSSIER', `${STATUTS.DEJA_DANS_LE_DOSSIER} (objet déjà rédigé pour la Ville)`); continue; }
    if (temporaliteFausse(f)) { r('TEMPORALITE_A_VERIFIER', `${STATUTS.TEMPORALITE_A_VERIFIER} (${f.date ?? f.periode} > ${f.source?.publie_le})`); continue; }
    const loc = locuteur(f);
    if (f.canal === 'publication_acteur' || (f.nature !== 'parole' && f.source?.media && norm(f.libelle).includes(norm(f.source.media)) && f.portee !== 'territoire')) { r('ACTEURS_DE_TERRAIN'); continue; }
    if (loc.famille === 'media') { r('FICHE_SEULEMENT', `${STATUTS.FICHE_SEULEMENT} — ${loc.insuffisant}`); continue; }
    if (loc.insuffisant) { r('ATTRIBUTION_INSUFFISANTE', `${STATUTS.ATTRIBUTION_INSUFFISANTE} — ${loc.insuffisant}`); continue; }
    // Aucune exclusion par CATÉGORIE de locuteur (GO 19/12) : élu, candidat, avocat, collectif ou parent, la même règle de PERTINENCE s'applique.
    // Une parole hors institution n'entre au dossier que si elle porte sur la réponse publique ou le système (pas seulement sur cette affaire).
    if (f.portee !== 'territoire' && f.nature !== 'parole') { r('FICHE_SEULEMENT', `${STATUTS.FICHE_SEULEMENT} — ${f.nature} propre à l’établissement`); continue; }
    const cit = norm((f.parole?.citations ?? []).map((c) => c.texte).join(' '));
    if (f.nature === 'parole' && RE_SPECIFIQUE.test(cit)) { r(loc.famille === 'collectif' ? 'ACTEURS_DE_TERRAIN' : 'FICHE_SEULEMENT', `${loc.famille === 'collectif' ? STATUTS.ACTEURS_DE_TERRAIN : STATUTS.FICHE_SEULEMENT} — la parole vise cette affaire seulement`); continue; }
    if (f.nature === 'parole' && loc.famille !== 'institution' && !RE_TRANSVERSAL.test(cit)) {
      r(loc.famille === 'collectif' ? 'ACTEURS_DE_TERRAIN' : 'FICHE_SEULEMENT', `${loc.famille === 'collectif' ? STATUTS.ACTEURS_DE_TERRAIN : STATUTS.FICHE_SEULEMENT} — la parole ne porte pas sur la réponse publique ni sur le système`); continue;
    }
    if (generique(f)) { r('TROP_GENERIQUE'); continue; }
    const section = sectionDe(f, loc, de);
    const item = passage(g, loc);
    r('PROPOSABLE', STATUTS.PROPOSABLE, { section, item, hash: empreintePassage(slug, section.titre, item),
      relire: { url: f.source?.url, urls: [...new Set(g.map((x) => x.source?.url).filter(Boolean))], attendu: f.nature === 'parole' ? (f.parole.citations ?? []).map((c) => c.texte) : [] } });
  }
  return { groupes: out };
}

/** Le passage est-il déjà dans le dossier ? (rejeu, double application) — même date, même acteur, même texte. */
export function passagePresent(de, item) {
  return (de?.reponses ?? []).some((g) => (g.items ?? []).some((i) => i.date === item.date && i.acteur === item.acteur && i.texte === item.texte));
}

/**
 * Applique UN passage validé : ajoute l'item à sa section (créée si la proposition l'annonçait « nouvelle »), tri chronologique. Pur : rend une COPIE.
 * Refus (null + motif) : section existante attendue mais absente (le dossier a été restructuré depuis la proposition : nouvelle proposition, pas d'écriture forcée).
 */
export function appliquerPassage(de, { section, item }) {
  if (passagePresent(de, item)) return { de, deja: true };
  const copie = structuredClone(de);
  copie.reponses ??= [];
  let g = copie.reponses.find((x) => x.titre === section.titre);
  if (!g) {
    if (!section.nouvelle) return { de: null, motif: `section « ${section.titre} » absente du dossier actuel` };
    g = { titre: section.titre, items: [] }; copie.reponses.push(g);
  }
  g.items = [...(g.items ?? []), item].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return { de: copie, deja: false };
}

/** Rapport consolidé (un message, jamais un par fait) : compteurs par statut, stock séparé des nouveautés, motifs. */
export function rapportConsolide({ slug, titre, groupes }) {
  const n = (st, stock) => groupes.filter((g) => g.statut === st && (stock === undefined || g.stock === stock)).reduce((s, g) => s + g.ids.length, 0);
  const lignes = Object.keys(STATUTS).filter((st) => n(st)).map((st) => `• ${n(st)} — ${STATUTS[st]}`);
  const faits = groupes.reduce((s, g) => s + g.ids.length, 0);
  return { slug, titre, faits, groupes: groupes.length, stock: groupes.filter((g) => g.stock).reduce((s, g) => s + g.ids.length, 0), proposables: groupes.filter((g) => g.statut === 'PROPOSABLE').length, lignes };
}
