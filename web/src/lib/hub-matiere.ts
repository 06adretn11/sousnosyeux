// =====================================================================
// web/src/lib/hub-matiere.ts — matière éditoriale d'un hub.
//
// Deux emplacements, une seule forme :
//   data/hub-matiere/<hub>.json  → matière PUBLIABLE (affaires publiques) ;
//   data/hub-prive/<hub>.json    → matière sur affaires VALIDÉES MAIS NON
//                                  PUBLIÉES. Ignoré par Git (dépôt public !).
//                                  Ne peut exister que sur ce poste.
//
// Un hub rendu avec de la matière privée est un rendu LOCAL : la page
// l'affiche en toutes lettres et refuse de le masquer. `noindex` n'est
// pas un mécanisme de confidentialité.
//
// Forme d'une « entrée » (chronologie, réponse) :
//   { date, date_nature, type, acteur?, texte, source:{media,url,publie_le,acces} }
// date_nature : 'evenement' | 'approximative' | 'article' | 'inconnue'
//   — seule 'evenement' autorise à afficher la date comme celle de l'événement.
// =====================================================================

import { repere, appliquerRelectures } from '../../../scripts/lib/chronologie.mjs';
import { neutraliserObjet } from '../../../scripts/lib/garde-publique.mjs';
import evenementsDoc from '../../../data/evenements.json';
import reperesDoc from '../../../data/chronologie-reperes.json';

const publics = import.meta.glob('../../../data/hub-matiere/*.json', { eager: true });
const prives = import.meta.glob('../../../data/hub-prive/*.json', { eager: true });
// Dernière version APPROUVÉE d'un Hub composé (écrite par project-evenements au moment du GO « PUBLIER LE HUB ») : c'est elle qui est servie, pas le brouillon.
const approuves = import.meta.glob('../../../data/hub-approuve/*.json', { eager: true });

const parId = (mods: Record<string, any>) =>
  Object.fromEntries(Object.entries(mods).map(([p, m]) => [p.split('/').pop()!.replace('.json', ''), m.default ?? m]));
const P = parId(publics);
const V = parId(prives);
const A = parId(approuves);

// MATIÈRE VALIDÉE (data/evenements.json → `matiere`, projetée depuis Neon) : une information validée UNE fois, dont les destinations ont été
// calculées à la projection. Ici, aucune décision : l'ajout dans le bloc désigné (`groupe`) — un bloc EXISTANT, ou un NOUVEAU bloc quand la destination
// porte `nouveau_bloc` (préparé et annoncé avant le GO) ; l'angle et l'introduction du Hub ne sont jamais réécrits.
const MATIERE: any[] = (evenementsDoc as any).matiere ?? [];
export const matiereHub = (id: string): any[] => MATIERE.filter((m) => (m.destinations?.hubs ?? []).some((h: any) => h.hub === id));
const periodeOuDate = (m: any) => ({ date: m.date ?? m.periode ?? null, date_nature: m.date || m.periode ? 'evenement' : 'inconnue' });
const acteurLisible = (m: any): string => {
  if (m.nature === 'mobilisation') {
    const t = String(m.acteur ?? '').split(', ').filter(Boolean).sort().reverse().join(' et ');
    return t ? t[0].toUpperCase() + t.slice(1) : 'Collectif';
  }
  // Les acteurs de la projection sont normalisés (sans accent) : on les rend lisibles sans rien inventer.
  const LISIBLE: Record<string, string> = { municipalite: 'Municipalité', mairie: 'Mairie', maire: 'Maire', academie: 'Académie', prefecture: 'Préfecture', prefet: 'Préfet', 'education nationale': 'Éducation nationale', rectorat: 'Rectorat', 'conseil municipal': 'Conseil municipal' };
  return m.acteur && !/^(la ville|collectivite|la commune)$/i.test(m.acteur) ? (LISIBLE[m.acteur] ?? m.acteur) : 'Collectivité';
};
/** Carte du bloc « réponses » d'un Hub (contrat Reponses). */
export const carteReponse = (m: any) => m.nature === 'parole' && m.parole ? ({
  // PAROLE attribuée (validée par l'éditeur) : locuteur et qualité tels que le média les écrit, extrait mot pour mot, attribué ; jamais une affirmation de SNY.
  ...periodeOuDate(m), acteur: m.parole.acteur,
  texte: `${m.parole.qualite ? `${m.parole.qualite} : ` : ''}« ${m.parole.citations.map((c: any) => c.texte).join(' […] ')} » — propos rapportés par le média, position de leur auteur.${m.portee === 'territoire' ? ` Portée : ${m.territoire ?? 'territoire'}.` : ''}`,
  source: m.source ? { ...m.source, acces: 'libre' } : null,
}) : ({
  ...periodeOuDate(m), acteur: acteurLisible(m),
  texte: m.portee === 'territoire' ? `${m.libelle} Portée : ${m.territoire ?? 'territoire'}, non propre à une école.` : `${m.libelle}${m.etablissement ? ` (${m.etablissement})` : ''}${m.territoire ? ` Étendue de la mesure : ${m.territoire}, non limitée à cet établissement.` : ''}`,
  source: m.source ? { ...m.source, acces: 'libre' } : null,
});
/** Carte de la rubrique « Paroles et réactions » d'une fiche (contrat Paroles compact) : jamais de citation inventée, position attribuée au média. */
export const carteReaction = (m: any) => m.nature === 'parole' && m.parole ? ({
  // PAROLE attribuée (contrat Paroles compact) : acteur et qualité conservés, citations exactes, niveau « position attribuée » — elle n'établit ni les faits ni le contenu d'une décision.
  ...periodeOuDate(m), acteur: m.parole.acteur, qualite: m.parole.qualite ?? '', acte: 'declaration', attribution: 'POSITION_ATTRIBUEE', portee: 'affaire', rappel_territorial: m.portee === 'territoire',
  citations: m.parole.citations, contexte: m.parole.contexte, precision: m.canal === 'publication_acteur' ? 'Position publiée par son auteur sur son propre compte : elle n’établit ni les faits ni le contenu de la décision.' : 'Position de son auteur, rapportée par le média : elle n’établit ni les faits ni le contenu de la décision.',
  source: m.source ? { ...m.source, acces: 'libre' } : null,
}) : ({
  ...periodeOuDate(m), acteur: acteurLisible(m), qualite: m.nature === 'mobilisation' ? 'Mobilisation' : 'Mesure annoncée ou conduite',
  attribution: 'POSITION_ATTRIBUEE', portee: 'affaire', rappel_territorial: m.portee === 'territoire',
  ...(m.portee === 'territoire' ? { a_propos: `Mesure à portée territoriale (${m.territoire ?? 'territoire'}), non propre à cet établissement` }
    : m.territoire ? { a_propos: `Réponse liée à cette affaire ; étendue de la mesure : ${m.territoire}, non limitée à cet établissement` } : {}),
  paraphrase: m.libelle, source: m.source ? { ...m.source, acces: 'libre' } : null,
});

/**
 * Inconnues rendues obsolètes par une information VALIDÉE (data/evenements.json → matiere[].ajustements, projetées depuis Neon après ACCEPT).
 * Remplacement EXACT d'une phrase par sa version ajustée : si la phrase actuelle n'est plus celle attendue (dossier réécrit depuis), RIEN ne change.
 * Les autres inconnues, l'état affiché, le déroulé et le reste du dossier ne sont jamais touchés. Sans information validée : aucun effet.
 */
function ajusterInconnues(m: any, id: string): any {
  const aj = MATIERE.filter((x) => x.ajustements?.length).flatMap((x) => x.ajustements
    // Ajustement TRANSVERSAL : lien explicite, désigné à la validation (a.hub). Depuis la doctrine « dossier éditorial », l'information d'une affaire ne
    // s'insère plus dans les blocs d'un regroupement : il suffit qu'elle soit projetée sur une page publique (sa fiche) pour que l'inconnue qu'elle rend
    // obsolète soit ajustée — sinon une inconnue déjà levée réapparaîtrait.
    .filter((a: any) => a.hub === id && (a.cible === 'transversale' ? ((x.destinations?.hubs ?? []).some((h: any) => h.hub === id) || !!x.destinations?.fiche)
      : (x.destinations?.fiche === a.case_id || (x.destinations?.hubs ?? []).some((h: any) => h.hub === id))))
    .map((a: any) => a));
  if (!aj.length || !m) return m;
  const remplacer = (liste: string[] | undefined, a: any) => { const i = (liste ?? []).indexOf(a.avant); if (i < 0) return liste; const c = [...(liste as string[])]; c[i] = a.apres; return c; };
  let out = m;
  for (const a of aj) {
    if (a.cible === 'transversale') out = { ...out, inconnues_transversales: remplacer(out.inconnues_transversales, a) };
    else if (out.dossiers?.[a.case_id]) out = { ...out, dossiers: { ...out.dossiers, [a.case_id]: { ...out.dossiers[a.case_id], inconnues: remplacer(out.dossiers[a.case_id].inconnues, a) } } };
  }
  return out;
}

/** Matière d'un Hub pour l'affichage : la version approuvée (sinon publique), puis les inconnues ajustées par une information validée,
 *  puis les relectures de datation documentées (data/chronologie-reperes.json) — à l'affichage seulement : `chargerHubBrut` (empreinte approuvée) n'est pas touché. */
export function chargerHub(id: string): { matiere: any; prive: any | null } {
  const r = chargerHubBrut(id);
  const m = ajusterInconnues(r.matiere, id);
  // Décompte d'enfants ou de victimes retiré AU RENDU (garde-publique.mjs) : le dossier approuvé reste intact, son empreinte d'approbation aussi.
  const dossiers = m?.dossiers ? Object.fromEntries(Object.entries(m.dossiers).map(([cid, d]) => [cid, neutraliserObjet(appliquerRelectures(cid, d, reperesDoc))])) : undefined;
  return { ...r, matiere: dossiers ? { ...m, dossiers } : m };
}
export function chargerHubBrut(id: string): { matiere: any; prive: any | null } {
  const m = A[id] ?? P[id];
  if (!m) throw new Error(`[hub-matiere] data/hub-matiere/${id}.json introuvable`);
  const ajouts = matiereHub(id);
  if (!ajouts.length) return { matiere: m, prive: V[id] ?? null };
  const existants: any[] = m.reponses ?? [];
  const reponses = existants.map((g: any) => ({ ...g, items: inserer(g.items, ajouts.filter((x) => x.destinations.hubs.some((h: any) => h.hub === id && h.groupe === g.titre) && !g.items.some((i: any) => String(i.texte).startsWith(x.libelle))).map(carteReponse)) }));
  // NOUVEAU BLOC (règle F1 : l'absence de bloc n'est pas un veto) : une information validée dont la destination porte `nouveau_bloc` — bloc nommé et annoncé dans
  // la proposition AVANT le GO (destinations.mjs) — crée ce bloc, à la suite des blocs écrits, qui restent intacts. Un bloc du même nom déjà écrit l'accueille (ci-dessus).
  const titres = new Set(existants.map((g: any) => g.titre));
  const nouveaux = [...new Set(ajouts.flatMap((x) => x.destinations.hubs.filter((h: any) => h.hub === id && h.nouveau_bloc && !titres.has(h.groupe)).map((h: any) => h.groupe)))];
  for (const titre of nouveaux) reponses.push({ titre, nouveau_bloc: true, items: inserer([], ajouts.filter((x) => x.destinations.hubs.some((h: any) => h.hub === id && h.nouveau_bloc && h.groupe === titre)).map(carteReponse)) });
  return { matiere: { ...m, reponses }, prive: V[id] ?? null };
}

// Une information validée prend sa place chronologique dans le bloc (date d'événement, sinon date de parution) ; l'ordre écrit du bloc n'est jamais modifié.
const cleChrono = (i: any): string => i.date ?? i.source?.publie_le ?? '';
function inserer(items: any[], cartes: any[]): any[] {
  const out = [...items];
  for (const x of [...cartes].sort((a, b) => cleChrono(a).localeCompare(cleChrono(b)))) {
    const k = cleChrono(x);
    const i = k ? out.findIndex((y) => cleChrono(y) > k) : -1;
    out.splice(i < 0 ? out.length : i, 0, x);
  }
  return out;
}

/** Date d'ÉVÉNEMENT seule (« 16 juin 2026 » · « juin 2026 » · « 2026 » · approx → « Vers … ») ; sans date d'événement : « Date non établie ».
 *  Pour un élément portant une source (déroulé, paroles), utiliser `repere` (scripts/lib/chronologie.mjs) : il replie sur la date de publication. */
export function libelleDate(date: string | null | undefined, nature: string | null | undefined): string {
  return repere({ date, date_nature: nature }).libelle;
}

export const TYPE_LABELS: Record<string, string> = {
  fait_rapporte: 'Faits rapportés', signalement: 'Signalement', plainte: 'Plainte', enquete: 'Enquête',
  garde_a_vue: 'Garde à vue', mise_en_examen: 'Mise en examen', renvoi: 'Renvoi', audience: 'Audience',
  decision: 'Décision', appel: 'Appel', mesure_etablissement: 'Mesure de l’établissement',
  mesure_collectivite: 'Mesure de la collectivité', mesure_etat: 'Mesure de l’État',
  communication_parquet: 'Parquet', prise_de_parole: 'Prise de parole', mobilisation: 'Mobilisation',
  contexte: 'Contexte', contradiction: 'Contradiction',
  rencontre: 'Rencontre', courrier: 'Courrier',
};
