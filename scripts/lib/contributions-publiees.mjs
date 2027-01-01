// =====================================================================
// scripts/lib/contributions-publiees.mjs — MAGASIN COMMUN des « Actions et prises de parole publiques » (data/contributions-editoriales.json).
//
// UNE contribution, PLUSIEURS rattachements : la même entrée alimente une fiche, un hub et la page Paris sans être recopiée. Lu par le site au build,
// écrit par scripts/integrer-contributions.mjs après VALIDATE, publié par la fusion de la PR qui le porte. Fonctions PURES (aucun accès disque).
//
// Une entrée n'est servie que pour une destination au statut `publie`. `a_valider` et `retire` ne sont jamais rendus (échec fermé : tout autre statut aussi).
// La section des fiches vit HORS du dossier approuvé : elle ne change ni son empreinte, ni son approbation, ni un état judiciaire.
// =====================================================================
import { decompte } from './garde-publique.mjs';

export const TITRE_SECTION = 'Actions et prises de parole publiques';
export const AVERTISSEMENT_SECTION = 'Mobilisations, démarches et déclarations publiques liées à cette affaire. Chaque propos est attribué à son auteur : il n’établit ni les faits, ni une responsabilité.';
export const CATEGORIES = Object.freeze({
  MOBILISATION: 'Mobilisation', DEMARCHE: 'Démarche associative', PRISE_DE_PAROLE: 'Prise de parole', PREVENTION: 'Prévention et protection',
  PROJET: 'Projet annoncé', REPONSE_INSTITUTIONNELLE: 'Réponse institutionnelle',
});
/** Ce que la source ÉTABLIT, distinct de ce qu'elle affirme. Le libellé est affiché tel quel sur le site et dans Telegram. */
export const QUALIFICATIONS = Object.freeze({
  ANNONCE: { libelle: 'Annoncé', aide: 'annoncé par l’acteur ; la suite donnée n’est pas établie par cette source' },
  DECLARE: { libelle: 'Déclaré par l’acteur', aide: 'l’acteur dit l’avoir fait ; sa déclaration est la source' },
  POSITION: { libelle: 'Position de l’acteur', aide: 'demande ou opinion attribuée, pas un fait établi' },
  CONFIRME: { libelle: 'Confirmé par une autre source', aide: 'l’événement est rapporté par une source indépendante de l’acteur' },
});
export const STATUTS_DESTINATION = Object.freeze(['a_valider', 'publie', 'retire']);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const OBJET = /^(?:fiche:[A-Z0-9-]{5,20}|hub:[a-z0-9-]+|page:[a-z0-9-]+|dossier:[a-z0-9-]+)$/;
// Frontière de mot par lettres Unicode : \b coupe après un « é » et refusait toute « délibération » municipale.
const EXCLUS = /mediapart|(?<!\p{L})lib[ée]ration(?!\p{L})/iu;
const CIVILITE_NOM = /\b(?:Mme|Mlle|M\.|Mr|Madame|Monsieur)\s+[A-ZÉÈÀ][\p{L}'’-]{2,}/u;
const NOM_INITIALE = /\b[A-ZÉÈ][a-zéèëï-]+\s+[A-ZÉÈ]\.(?![a-zA-Z])/;

/** Défauts d'un CONTENU (titre, texte, qualification, sources). [] = publiable. Même garde pour la proposition, l'intégration et le build. */
export function defautsContenu(c) {
  const d = []; const t = `${c?.titre ?? ''} ${c?.texte ?? ''} ${(c?.precisions ?? []).join(' ')}`;
  if (!String(c?.titre ?? '').trim() || String(c.titre).length > 140) d.push('titre absent ou trop long');
  if (String(c?.texte ?? '').trim().length < 40 || String(c.texte).length > 900) d.push('texte absent, trop court ou trop long');
  if (!CATEGORIES[c?.categorie]) d.push('catégorie inconnue');
  if (!QUALIFICATIONS[c?.qualification]) d.push('qualification inconnue');
  if (!String(c?.acteur?.nom ?? '').trim()) d.push('acteur absent');
  if (c?.evenement_le != null && !DATE.test(c.evenement_le)) d.push('date d’événement invalide');
  if (!DATE.test(c?.publie_le ?? '')) d.push('date de publication absente');
  if (!c?.sources?.length || c.sources.some((s) => !/^https:\/\/\S+$/.test(s?.url ?? '') || !s.media)) d.push('source absente ou sans adresse https');
  if (c?.qualification === 'CONFIRME' && !c.sources?.some((s) => s.nature === 'independante')) d.push('« confirmé » sans source indépendante');
  if (decompte(t)) d.push('nombre d’enfants ou de victimes');
  if (EXCLUS.test(`${t} ${(c?.sources ?? []).map((s) => s.media).join(' ')}`)) d.push('média exclu');
  if (CIVILITE_NOM.test(t) || NOM_INITIALE.test(t)) d.push('personne nommée à relire');
  return d;
}
/** Défauts du fichier entier. [] = conforme. */
export function defautsMagasin(doc) {
  const d = [], ids = new Set();
  if (!Array.isArray(doc?.contributions)) return ['liste « contributions » absente'];
  for (const c of doc.contributions) {
    if (!/^[0-9a-f]{8}$/.test(c?.id ?? '') || ids.has(c.id)) d.push(`identifiant absent ou en double : ${c?.id}`); ids.add(c?.id);
    for (const x of defautsContenu(c)) d.push(`${c.id} : ${x}`);
    if (!c.destinations?.length) d.push(`${c.id} : aucune destination`);
    const vus = new Set();
    for (const x of c.destinations ?? []) {
      if (!OBJET.test(x?.objet ?? '') || vus.has(x.objet)) d.push(`${c.id} : destination inconnue ou en double (${x?.objet})`); vus.add(x?.objet);
      if (!STATUTS_DESTINATION.includes(x?.statut)) d.push(`${c.id} : statut inconnu`);
      if (x?.statut === 'publie' && !DATE.test(x.valide_le ?? '')) d.push(`${c.id} : publiée sans date de validation`);
      if (x?.statut === 'retire' && !x.motif) d.push(`${c.id} : retrait sans motif`);
    }
  }
  return d;
}

/** Entrées servies pour une destination, plus récentes d'abord. `apercu` : ajoute les « à valider » (aperçus de revue seulement). */
export function pourDestination(doc, objet, { apercu = false } = {}) {
  const ok = apercu ? ['publie', 'a_valider'] : ['publie'];
  return (doc?.contributions ?? []).flatMap((c) => { const x = (c.destinations ?? []).find((y) => y.objet === objet && ok.includes(y.statut)); return x && !defautsContenu(c).length ? [{ ...c, destination: x }] : []; })
    .sort((a, b) => String(b.evenement_le ?? b.publie_le).localeCompare(String(a.evenement_le ?? a.publie_le)) || a.id.localeCompare(b.id));
}

const cle = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const NATURE_DEBAT = { ANNONCE: 'declaration', DECLARE: 'declaration', POSITION: 'declaration', CONFIRME: 'declaration' };
/**
 * Page éditoriale : les contributions ENRICHISSENT les rubriques existantes, jamais une rubrique de plus.
 *   · acteur qui a déjà son portrait  → ses « actions documentées » ;
 *   · élu ou institution déjà présent → ses interventions ;
 *   · sinon                           → `collectifs.autres_actions` (liste courte sous les portraits).
 * Une entrée déjà écrite dans la page (même source) n'est pas ajoutée deux fois.
 */
export function enrichirPage(page, entrees) {
  if (!entrees.length) return page;
  const p = structuredClone(page); const texte = JSON.stringify(page);
  for (const c of [...entrees].reverse()) {
    if (c.sources.every((s) => texte.includes(s.url))) continue;
    const e = { date: c.evenement_le ?? c.publie_le, texte: [c.texte, ...(c.precisions ?? [])].join(' '), ...(c.destination?.statut === 'a_valider' ? { apercu: true } : {}), sources: c.sources.map(({ media, url, publie_le }) => ({ media, url, ...(publie_le ? { publie_le } : {}) })), contribution: c.id };
    const n = cle(c.acteur.nom);
    const a = p.collectifs?.acteurs?.find((x) => cle(x.nom) === n && !x.a_verifier), d = p.debats?.personnes?.find((x) => cle(x.nom) === n);
    if (d) (d.interventions ??= []).unshift({ ...e, nature: c.categorie === 'PROJET' || c.nature_debat === 'proposition' ? 'proposition' : NATURE_DEBAT[c.qualification] });
    else if (a) { (a.actions ??= []).unshift(e); a.actions.sort((x, y) => String(y.date).localeCompare(String(x.date))); }
    else if (p.collectifs) (p.collectifs.autres_actions ??= []).unshift({ ...e, acteur: c.acteur.nom, titre: c.titre, qualification: c.qualification });
  }
  return p;
}

const dernier = (c) => c.evenement_le ?? c.publie_le;
/** Hub ou dossier : l'entrée rejoint le groupe EXISTANT des « Réponses publiques rapportées » (familles et associations, ou institutions). */
export function enrichirGroupes(groupes, entrees) {
  if (!entrees.length) return groupes;
  const g = structuredClone(groupes ?? []); const connues = JSON.stringify(g);
  for (const c of entrees) {
    if (c.sources.every((s) => connues.includes(s.url))) continue;
    const inst = c.categorie === 'REPONSE_INSTITUTIONNELLE';
    // Une position d'élu n'est ni un plan d'action de la Ville, ni une mobilisation de familles : groupe « prises de position » s'il existe.
    let x = (inst && c.qualification === 'POSITION' && g.find((y) => /prises? de position/i.test(y.titre))) || g.find((y) => (inst ? /institution|collectivit|ville/i : /famille|association|collectif/i).test(y.titre));
    if (!x) g.push(x = { titre: inst ? 'Collectivités et institutions' : 'Familles et associations', items: [] });
    const [s] = c.sources; const source = { media: s.media, url: s.url, publie_le: s.publie_le ?? null };
    x.items.push({ date: dernier(c), date_nature: 'evenement', acteur: c.acteur.nom, texte: [c.texte, ...(c.precisions ?? [])].join(' '), source, sources: c.sources, niveau: c.qualification === 'POSITION' ? 'position' : c.categorie === 'MOBILISATION' ? 'mobilisation' : 'annonce', contribution: c.id, ...(c.destination?.statut === 'a_valider' ? { apercu: true } : {}) });
  }
  return g;
}
/** Page de ressources : une carte de plus dans la rubrique EXISTANTE des ressources complémentaires. */
export function enrichirRessources(page, entrees) {
  if (!entrees.length || !page.complementaires) return page;
  const p = structuredClone(page), connues = JSON.stringify(page);
  for (const c of entrees) if (!c.sources.every((s) => connues.includes(s.url))) p.complementaires.items.push({ type: CATEGORIES[c.categorie], nom: c.titre, texte: [c.texte, ...(c.precisions ?? [])].join(' '), liens: c.sources.map((s) => ({ libelle: s.media, url: s.url })), contribution: c.id, ...(c.destination?.statut === 'a_valider' ? { apercu: true } : {}) });
  return p;
}

const MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const longue = (d) => { const [a, m, j] = d.split('-').map(Number); return `${j === 1 ? '1er' : j} ${MOIS_L[m - 1]} ${a}`; };
/** Article : ajoute UNE puce à la section désignée, la source et la ligne d'historique. Le reste du texte est intact. Échec si la section n'existe pas. */
export function insererDansArticle(texte, { section, contenu, jour }) {
  const L = String(texte).replace(/\r\n/g, '\n').split('\n'); const c = contenu;
  if (c.sources.some((s) => texte.includes(s.url))) throw new Error('source déjà citée par l’article');
  const fin = (i) => { const n = /^#+/.exec(L[i])[0].length; let j = i + 1; while (j < L.length && !(/^#+ /.test(L[j]) && /^#+/.exec(L[j])[0].length <= n)) j++; while (j > i + 1 && !L[j - 1].trim()) j--; return j; };
  const trouver = (t) => L.findIndex((x) => /^#+ /.test(x) && x.replace(/^#+ /, '').trim() === t);
  const i = trouver(section); if (i < 0) throw new Error('section introuvable : ' + section);
  const histo = trouver('Historique des mises à jour'), sources = trouver('Sources'); if (histo < 0 || sources < 0) throw new Error('historique ou sources introuvables');
  // De bas en haut : les positions relevées restent justes.
  const ajouts = [[fin(sources), c.sources.map((s) => `- ${s.media}${s.publie_le ? `, ${longue(s.publie_le)}` : ''} : ${s.url}`)],
    [histo + 2, [`- **${longue(jour)}** : ${c.titre.charAt(0).toLowerCase()}${c.titre.slice(1)} (${c.acteur.nom}) ajouté à la section « ${section} ».`]],
    [fin(i), [`- **${c.acteur.nom}**, publication du ${longue(c.publie_le)}. ${[c.texte, ...(c.precisions ?? [])].join(' ')} ${c.sources.map((s) => `[${s.media}](${s.url})`).join(' ')}`]]].sort((a, b) => b[0] - a[0]);
  for (const [k, lignes] of ajouts) L.splice(k, 0, ...lignes);
  return L.join('\n');
}

/** En-tête d'une nouvelle version tirée de la version SERVIE : brouillon non publié, version suivante, filiation. L'empreinte est recalculée ensuite (sceller). */
export function versionSuivante(texte, { jour, servie }) {
  const T = String(texte).replace(/\r\n/g, '\n'), fin = T.indexOf('\n---\n', 4); let e = T.slice(0, fin); const corps = T.slice(fin);
  const v = Number(/^version: (\d+)$/m.exec(e)?.[1] ?? 1) + 1;
  const poser = (k, x) => { const r = new RegExp(`^${k}: .*$`, 'm'); e = r.test(e) ? e.replace(r, () => `${k}: ${x}`) : `${e}\n${k}: ${x}`; };
  const ancien = /^remplace: (.*)$/m.exec(e)?.[1];
  poser('statut', `brouillon — NON PUBLIÉ ; la version servie reste ${servie} tant que celle-ci n’a pas de GO`); poser('version', v); poser('redige_le', jour); poser('remplace', servie + (ancien ? `, ${ancien}` : ''));
  return e + corps.replace(/^(\*Article mis à jour le )\d{1,2}(?:er)? \p{L}+ \d{4}/mu, (_, x) => x + longue(jour));
}

/** Ajoute (ou met à jour) une destination dans le magasin. Même contribution vers un autre contenu : une seule entrée, une destination de plus. */
export function ajouterAuMagasin(doc, { cle, ref, contenu, objet, valide_le, statut = 'publie', doublons = [] }) {
  const d = structuredClone(doc); const url = contenu.sources[0].url; const defauts = defautsContenu(contenu); if (defauts.length) throw new Error('contenu refusé : ' + defauts.join(' ; '));
  let c = d.contributions.find((x) => x.sources[0].url === url); const dest = { objet, statut, ...(statut === 'publie' ? { valide_le } : {}), version: cle };
  if (!c) { d.contributions.push(c = { id: ref, ref, ...contenu, ...(doublons.length ? { doublons } : {}), destinations: [dest], historique: [{ le: valide_le, quoi: 'première version' }] }); return d; }
  const ancien = c.destinations.find((x) => x.objet === objet);
  // Un texte validé pour UNE destination ne change pas ce qui a été validé pour une autre : les versions divergentes sont refusées, à arbitrer.
  const change = ['titre', 'texte', 'qualification'].some((k) => c[k] !== contenu[k]); const autres = c.destinations.filter((x) => x.objet !== objet && x.statut === 'publie');
  if (change && autres.length) throw new Error(`texte différent de celui publié sur ${autres.map((x) => x.objet).join(', ')} : valider la même version pour chaque destination`);
  if (change) { Object.assign(c, contenu); c.historique.push({ le: valide_le, quoi: 'texte ou qualification mis à jour' }); }
  if (ancien) Object.assign(ancien, dest); else { c.destinations.push(dest); c.historique.push({ le: valide_le, quoi: `rattachée à ${objet}` }); }
  return d;
}
/** Retrait (source supprimée, correction, demande) : l'entrée disparaît du site, sa trace reste. */
export function retirerDuMagasin(doc, { id, motif, le, objet = null }) {
  if (!String(motif ?? '').trim()) throw new Error('motif obligatoire'); const d = structuredClone(doc), c = d.contributions.find((x) => x.id === id); if (!c) throw new Error('contribution inconnue : ' + id);
  for (const x of c.destinations) if (!objet || x.objet === objet) { x.statut = 'retire'; x.motif = motif; delete x.valide_le; } c.historique.push({ le, quoi: 'retirée : ' + motif }); return d;
}
