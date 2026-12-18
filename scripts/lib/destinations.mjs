// =====================================================================
// scripts/lib/destinations.mjs — où une information VALIDÉE est-elle utile, parmi les pages DÉJÀ PUBLIQUES ? Fonctions PURES.
//
// Une information = UN fait (mémoire : state_proposals.facts, lu par matiere-validee.mjs). Sa PORTÉE (de quoi parle-t-elle ?) vient de sa
// SOURCE ; ses DESTINATIONS (où est-elle utile ?) se CALCULENT ici, jamais par une simple correspondance départementale, jamais par page :
//   fiche   : la fiche APPROUVÉE de l'affaire dont l'article parle (rattachement explicite) — une seule, jamais « toutes les affaires du territoire » ;
//   Hub     : un Hub PUBLIÉ dont le périmètre contient la portée du fait, dans un bloc EXISTANT approprié — à défaut, dans un NOUVEAU bloc
//             préparé (nom dérivé de la nature du fait), annoncé dans la proposition AVANT le GO : le GO couvre sa création (règle F1, DST-05/DST-07) ;
//   rien    : aucune page publique concernée → l'information reste en mémoire (affaire sans fiche, territoire sans Hub), aucune page créée.
// Sécurité : une affaire non publique (candidate, REVIEW) n'apparaît JAMAIS, même via un Hub. Une affaire sous HOLD n'est jamais projetée NI dans sa
// fiche NI par ses faits propres. HOLD ≠ provenance : un fait de TERRITOIRE validé (une mobilisation à l'échelle d'une ville, documentée par SON article) n'est pas
// une mutation de l'affaire gelée ; il suit sa propre portée et sa propre preuve. La provenance (l'affaire par laquelle il a été découvert) reste dans la
// mémoire privée : elle n'est jamais exposée côté public quand l'affaire est gelée, et le fait n'est jamais rattaché à une autre affaire.
// L'absence d'un bloc dédié n'est JAMAIS une raison de rejet (DST-05) : c'est un travail de préparation fait avant le GO (nouveau bloc proposé, nommé,
// visible dans le message), jamais une insertion forcée dans un bloc d'un autre sens. Seule raison de rejet : l'absence de sens éditorial — décision humaine.
// =====================================================================
import { HUBS_PERIMETRES } from './diagnostic-territoire.mjs';
import { accueilleAutomatiquement, DOSSIERS_EDITORIAUX, cheminDossier } from './qualification-hubs.mjs';
import { designerLocuteur, RE_FONCTION_PUBLIQUE, RE_ROLE_AFFAIRE } from './paroles-attribuees.mjs';
import { neutraliserDecomptes } from './garde-publique.mjs';

/** Canal d'un fait qui est la PUBLICATION de son auteur (compte d'un acteur vérifié), non un propos rapporté par un média (lot Muse). */
export const CANAL_PUBLICATION = 'publication_acteur';

/**
 * Parole PUBLIÉE : même règle de désignation que l'extraction (04/12), appliquée aussi aux paroles validées avant elle (« l'édile à l'AFP », « -t-on », nom complet d'un
 * particulier). Contexte = la phrase de l'article conservée avec la parole ; le nom d'un particulier est retiré de la désignation ET des citations.
 */
export function paroleProjetee(f) {
  const p = f.parole, ctx = p.phrase ?? '';
  const d = designerLocuteur({ acteur: p.acteur, qualite: p.qualite ?? '', paragraphe: ctx, avant: ctx, tout: ctx, verifie: Boolean(p.acteur_id) });
  const sansNom = (t) => (d.retire ? String(t).split(d.retire).join(`[${d.acteur}]`) : t);
  const citations = (p.citations || []).map((c) => ({ ...c, texte: neutraliserDecomptes(sansNom(c.texte), { citation: true }) }));   // phrase portant un décompte : « […] »
  const libelle = d.acteur === p.acteur && !d.retire ? f.libelle : `Parole attribuée — ${d.acteur}${d.qualite ? `, ${d.qualite}` : ''} : « ${citations.map((c) => c.texte).join(' […] ')} »`;
  return { libelle, acteur: d.acteur, parole: { acteur: d.acteur, qualite: d.qualite || null, citations, extrait_partiel: !!p.extrait_partiel, contexte: p.contexte, ...(p.acteur_id ? { acteur_id: p.acteur_id } : {}) } };
}

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Blocs EXISTANTS des Hubs (titres de `reponses`) : une mobilisation va aux familles/associations, une mesure de collectivité à son bloc.
const BLOC = { mobilisation: /familles|parents|associations|mobilisation/i, mesure: /ville|mairie|collectivit|municipal|rectorat|education/i };
const familleDe = (nature) => (nature === 'mobilisation' || nature === 'parole' ? 'mobilisation' : 'mesure');
const blocDe = (nature, groupes) => (groupes || []).find((g) => BLOC[familleDe(nature)].test(g)) ?? null;
/** Nom du NOUVEAU bloc préparé quand aucun bloc existant n'a ce sens. Il répond au même motif que blocDe : les informations suivantes de même nature y vont aussi. */
export const NOUVEAU_BLOC = Object.freeze({ mobilisation: 'Familles, parents et associations', mesure: 'Collectivités et institutions' });
export const nouveauBlocDe = (nature) => NOUVEAU_BLOC[familleDe(nature)];

/** La portée (territoire nommé par la SOURCE) est-elle contenue dans le périmètre d'un Hub ? Échec fermé si inconnu. */
export function territoireDansHub(territoire, zone, departementDeCommune) {
  const t = norm(territoire);
  if (!t || !zone) return false;
  if (zone.ville) {
    if (t.split(' ')[0] !== zone.ville) return false;                           // « Paris », « Paris 11e » ⊂ Paris
    // Un Hub d'ARRONDISSEMENT (Paris 11e) accueille une mesure de TOUTE la ville (« Paris » : elle vaut pour le 11e aussi) et un fait de SON arrondissement ; pas un fait
    // d'un AUTRE arrondissement (« Paris 7e ») : une mobilisation dans le 7e ne concerne pas le 11e sans preuve de ce lien.
    const arr = /\b(\d{1,2})\s*(?:er|e|eme)\b/.exec(t);
    return !(arr && zone.arrondissement && Number(arr[1]) !== zone.arrondissement);
  }
  if (zone.departement) return t === norm(zone.departement) || norm(departementDeCommune.get(t)) === norm(zone.departement);
  return false;
}

/** La commune de l'affaire est-elle DANS la portée nommée par la source ? (« Paris » ⊃ « Paris 10e » ; « Lyon » ⊅ « Cenon »). Lien démontré, pas une simple proximité. */
export function communeDansTerritoire(commune, territoire, departement = null) {
  const c = norm(commune), t = norm(territoire);
  if (!c || !t) return false;
  return c === t || (t.split(' ').length === 1 && c.split(' ')[0] === t) || (!!departement && t === norm(departement));
}

/**
 * @param {object} fait  { id, case_id, nature, portee, territoire }
 * @param {object} ctx   { publiques:Set<case_id>, holds:Set, approuvees:Set<case_id>, cases:Map<case_id,{commune,departement}>,
 *                         hubs:{[hub]:{publie:boolean, groupes:string[]}} }
 * @returns {{ fiche:string|null, hubs:{hub:string, groupe:string, nouveau_bloc?:true}[], bloques:string[] }}
 *   `nouveau_bloc: true` : aucun bloc existant du Hub n'a ce sens ; le bloc `groupe` est à créer (annoncé avant le GO, créé au rendu du Hub).
 *   `bloques` reste dans le contrat (toujours vide ici) : l'absence de bloc n'est plus un blocage.
 */
export function destinationsDe(fait, ctx) {
  const vide = { fiche: null, hubs: [], bloques: [] };
  const c = ctx.cases.get(fait.case_id);
  if (!c || !ctx.publiques.has(fait.case_id)) return vide;                                      // jamais une affaire non publique
  const gelee = ctx.holds.has(fait.case_id);
  if (gelee && fait.portee !== 'territoire') return vide;                                       // un fait PROPRE à une affaire gelée n'est jamais projeté
  // Fiche : celle de l'affaire dont l'article parle (jamais une affaire gelée) ; une information TERRITORIALE n'y figure que si la commune de l'affaire est dans sa portée.
  const lienFiche = fait.portee !== 'territoire' || communeDansTerritoire(c.commune, fait.territoire, c.departement);
  const out = { fiche: !gelee && ctx.approuvees.has(fait.case_id) && lienFiche ? fait.case_id : null, hubs: [], bloques: [] };
  const departementDeCommune = new Map([...ctx.cases.values()].map((x) => [norm(x.commune), x.departement]));
  // Un acte procédural (garde à vue, appel, détention…) vit dans la CHRONOLOGIE de la fiche (case_events), jamais dans un Hub : aucun bloc de Hub n'a ce sens
  // (le bloc « mesures » est celui des collectivités) et matiere-validee.mjs ne le projette pas. Le message n'annonce donc aucun Hub.
  if (fait.nature === 'acte_procédural') return out;
  // Publication d'un acteur (lot Muse) : la FICHE seulement. Les Hubs la présentent comme un propos rapporté par un média (hub-matiere.ts) : faux pour ce canal — lot ultérieur.
  if (fait.canal === CANAL_PUBLICATION) return out;
  for (const [hub, p] of Object.entries(HUBS_PERIMETRES)) {
    if (!ctx.hubs[hub]?.publie) continue;
    // Statut éditorial (qualification-hubs.mjs) : une navigation territoriale ne reçoit rien d'elle-même ; un dossier éditorial ne reçoit qu'une information
    // de portée territoriale. Un fait propre à UNE affaire va sur SA fiche : il n'est jamais présenté comme commun aux affaires d'un regroupement.
    if (!accueilleAutomatiquement(hub, fait)) continue;
    // Dossier PUBLIÉ (ctx.dossiers) : plus aucune insertion automatique — une information pertinente y est PROPOSÉE (lignesDeFait), jamais ajoutée.
    if (ctx.dossiers?.[hub]) continue;
    const dedans = fait.portee === 'territoire'
      ? territoireDansHub(fait.territoire, p.zone, departementDeCommune)
      : p.test(c);                                                                              // fait d'affaire : l'affaire est dans le périmètre
    if (!dedans) continue;
    const groupe = blocDe(fait.nature, ctx.hubs[hub].groupes);
    // ULT-03 (05/12) l'emporte sur DST-05 (01/12) : depuis la PR 196, seul un DOSSIER éditorial reçoit automatiquement (une navigation territoriale ne reçoit rien) ;
    // pour un dossier, « bloc existant, sinon à examiner » — jamais de nouveau bloc créé d'office. nouveauBlocDe reste pour le rendu des blocs déjà annoncés.
    if (groupe) out.hubs.push({ hub, groupe });
    else out.bloques.push(`${hub} : aucun bloc existant ne peut accueillir cette information (${fait.nature}) sans modifier le sens de la page — revue ciblée`);
  }
  return out;
}

/**
 * Pages publiques qu'un fait mettrait à jour S'IL était validé — même calcul que la projection, dit AVANT la décision (proposition Telegram).
 * Un Hub rédigé n'est pas en mémoire : si son bloc porte déjà une réponse à la MÊME date d'événement, elle est citée (doublon probable, décision humaine).
 */
export function pagesSiValide(faits, ctx, site = 'https://sousnosyeux.org') {
  const out = new Set();
  for (const f of faits) for (const l of lignesDeFait(f, ctx, site)) out.add(l);
  return [...out];
}

/** Pages qu'UN fait mettrait à jour s'il était validé (même calcul que la projection). Vide si aucune. */
function lignesDeFait(f, ctx, site) {
  const out = [];
  const d = destinationsDe(f, ctx);
  for (const h of d.hubs) {
    if (h.nouveau_bloc) { out.push(`Hub ${HUBS_PERIMETRES[h.hub]?.titre ?? h.hub}, nouveau bloc « ${h.groupe} » à créer sur le Hub (aucun bloc existant n’a ce sens ; votre GO couvre sa création avec cette information) — ${site}/territoires/${h.hub}/`); continue; }
    const meme = f.date ? (ctx.hubs[h.hub]?.items?.[h.groupe] ?? []).find((i) => i.date === f.date) : null;
    out.push(`Hub ${HUBS_PERIMETRES[h.hub]?.titre ?? h.hub}, bloc « ${h.groupe} » — ${site}/territoires/${h.hub}/${meme ? ` — déjà dans ce bloc à cette date : « ${String(meme.texte).slice(0, 90)}… »` : ''}`);
  }
  if (d.fiche) out.push(`fiche ${d.fiche} — ${site}/affaires/${d.fiche.toLowerCase()}/`);
  for (const b of d.bloques) out.push(`non intégrable : ${b}`);
  for (const x of dossiersAExaminer(f, ctx)) out.push(`proposition de mise à jour du dossier « ${x.titre} » (${site}${cheminDossier(x.slug)}) : ${x.motif} — à qualifier et rédiger dans sa section après validation ; rien n’est ajouté automatiquement`);
  return out;
}

// Témoignage individuel : parole d'une personne de l'affaire (parent, élève, famille…) qui ne parle ni pour une institution ni pour une organisation (avocat, collectif…).
const temoignage = (f) => { const qui = `${f.parole?.acteur ?? f.acteur ?? ''} ${f.parole?.qualite ?? ''}`; return f.nature === 'parole' && RE_ROLE_AFFAIRE.test(qui) && !RE_FONCTION_PUBLIQUE.test(qui); };

/**
 * Dossiers éditoriaux PUBLIÉS (ctx.dossiers : { slug: { titre, ids } }) pour lesquels une information validée est à EXAMINER — jamais insérée. Critère : la pertinence
 * possible pour le lien transversal, que seule la qualification humaine tranche : (1) une information sur une affaire RATTACHÉE au dossier (acte de procédure, mesure
 * d'une école, mobilisation d'un collectif, parole d'un avocat ou d'une institution…), sauf le témoignage individuel, qui reste à la fiche ; (2) une information de
 * portée territoriale contenue dans la zone du dossier (mesure de la Ville…).
 * @returns {{slug:string, titre:string, motif:string}[]}
 */
export function dossiersAExaminer(f, ctx) {
  const out = [];
  const c = ctx.cases.get(f.case_id);
  const rattachable = f.portee !== 'territoire' && c && ctx.publiques.has(f.case_id) && !ctx.holds.has(f.case_id) && !temoignage(f) && f.canal !== CANAL_PUBLICATION;
  for (const [slug, x] of Object.entries(ctx.dossiers ?? {})) {
    const q = DOSSIERS_EDITORIAUX[slug] ?? {};
    const territorial = f.portee === 'territoire' && q.zone && territoireDansHub(f.territoire, q.zone, new Map());
    const rattachee = rattachable && (x.ids ?? []).includes(f.case_id);
    if (territorial || rattachee) out.push({ slug, titre: x.titre, motif: territorial ? `information de portée « ${f.territoire} »` : `information sur une affaire rattachée (${c.etablissement ?? f.case_id})` });
  }
  return out;
}

/** Pourquoi un fait n'a AUCUNE page : dit en clair (territoire non établi, hors des Hubs publiés, affaire sans fiche…), jamais « rien » sans raison. */
function raisonSansPage(f, ctx) {
  if (f.portee === 'territoire') {
    if (!f.territoire && f.territoires?.length > 1) return `la phrase nomme plusieurs territoires (${f.territoires.join(', ')}) : aucun n’est retenu seul, donc aucune page n’est déduite — le fait reste proposé à votre décision`;
    if (!f.territoire) return 'territoire non établi par la source : aucune page ne peut être déduite';
    return `aucun Hub publié ne couvre « ${f.territoire} », et la commune de l’affaire d’où l’article est parti n’est pas dans ce territoire (la provenance ne tient pas lieu de portée)`;
  }
  const c = ctx.cases.get(f.case_id);
  if (!c || !ctx.publiques.has(f.case_id)) return 'l’affaire n’est pas publique';
  if (ctx.holds.has(f.case_id)) return 'l’affaire est sous HOLD : aucun fait propre n’est projeté';
  return 'ni fiche approuvée, ni Hub publié couvrant cette affaire';
}

/**
 * Pour CHAQUE fait, dans l'ordre : les pages qu'il mettrait à jour si la proposition était validée, ou la raison pour laquelle il n'en a aucune.
 * Le message de décision l'affiche fait par fait : une page n'est jamais annoncée « pour la proposition » en bloc (des faits de portées différentes n'ont pas les
 * mêmes destinations — cas du 12/11/2026 : un Hub et une fiche annoncés pour une mobilisation à Montreuil qui n'avait aucune destination).
 * @returns {{pages:string[], aucune:string|null}[]}
 */
export function pagesParFait(faits, ctx, site = 'https://sousnosyeux.org') {
  return faits.map((f) => { const pages = lignesDeFait(f, ctx, site); return { pages, aucune: pages.length ? null : raisonSansPage(f, ctx) }; });
}

/** Projection publique : SEULES les informations qui ont au moins une destination ; le reste ne quitte jamais Neon. Pas de citation (preuve ≠ publication). */
export function construireMatiere(faits, ctx) {
  const matiere = [], bloques = [], conservees = [], aExaminer = [];
  for (const f of faits) {
    const d = destinationsDe(f, ctx);
    // Un fait de territoire n'est pas « de » l'établissement par lequel il a été découvert : ni son nom ni son identifiant ne servent à le présenter.
    const terr = f.portee === 'territoire';
    const id_ = { id: f.id, case_id: terr ? null : f.case_id, etablissement: terr ? null : f.etablissement ?? null, portee: f.portee, territoire: f.territoire ?? null, libelle: f.libelle };
    for (const x of dossiersAExaminer(f, ctx)) aExaminer.push({ ...id_, ...x });   // rappel durable (project-evenements) : la mise à jour du dossier reste à rédiger
    for (const b of d.bloques) bloques.push({ ...id_, raison: b });
    if (!d.fiche && !d.hubs.length) { if (!d.bloques.length) conservees.push(id_); continue; }
    const pp = f.nature === 'parole' && f.parole ? paroleProjetee(f) : null;
    matiere.push({
      id: f.id, nature: f.nature, libelle: pp?.libelle ?? f.libelle, realisation: f.realisation, portee: f.portee, acteur: pp?.acteur ?? f.acteur, territoire: f.territoire ?? null,
      date: f.date ?? null, periode: f.periode ?? null, source: f.source, ...(f.canal ? { canal: f.canal } : {}), ...(pp ? { parole: pp.parole } : {}), ...(f.ajustements?.length ? { ajustements: f.ajustements } : {}), ...(f.portee === 'territoire' ? {} : { etablissement: ctx.cases.get(f.case_id)?.etablissement ?? null }), case_id: terr && ctx.holds.has(f.case_id) ? null : f.case_id, event_id: f.event_id ?? null, destinations: { fiche: d.fiche, hubs: d.hubs },
    });
  }
  matiere.sort((a, b) => a.id.localeCompare(b.id));
  return { matiere, bloques, conservees, aExaminer };
}
