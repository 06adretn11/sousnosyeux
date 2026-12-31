// =====================================================================
// scripts/lib/relais-evenement.mjs — UN ÉVÉNEMENT, UNE FENÊTRE (doctrine d'Adrien du 30/12/2026, commune à X, Facebook et Instagram). Fonctions PURES.
//
//   · une proposition initiale par événement et par réseau ;
//   · après une expiration NOTIFIÉE sans GO : aucune relance pour un changement rédactionnel, graphique ou d'angle (correction de fiche, bascule d'horloge, visuel) ;
//   · reproposition seulement pour un APPORT DOCUMENTAIRE SUBSTANTIEL — un NOUVEL ÉLÉMENT APPROUVÉ de la matière (arbitrage du 31/12 : une source de plus n'en est
//     jamais un) — et seulement dans la fenêtre initiale, encore ouverte, de l'événement ;
//   · fenêtre FIGÉE à la première ouverture : une affaire qui était une actualité à sa première mise en ligne n'obtient pas de seconde fenêtre « ajoutée sur SNY » ;
//   · une évolution judiciaire ou institutionnelle significative a déjà sa propre clé (case_update|…) : c'est un nouvel événement, rien ici ne la touche.
//
// INACTIF PAR DÉFAUT : seul compo.unEvenement === true (variable SNY_SOCIAL_UN_EVENEMENT=1, lue par diffuser-social.mjs et posée dans AUCUN workflow) l'active.
// Drapeau absent ⇒ comportement antérieur, à l'identique. Aucune base, aucun réseau, aucune migration : tout se déduit des propositions et de la matière existantes.
// =====================================================================
import { FENETRE_SOURCE_JOURS } from './diffusion-sociale.mjs';
import { typeEtapeRelayee } from './social-editorial.mjs';

export const DRAPEAU_UN_EVENEMENT = 'SNY_SOCIAL_UN_EVENEMENT';
export const unEvenementActif = (compo) => compo?.unEvenement === true;
/** Accès qui font d'une source une source LUE par SNY (même liste que le contrôle de fraîcheur). */
export const ACCES_VALIDE = Object.freeze(['libre', 'événement validé', 'information validée']);
const JOUR = 864e5;
const FENETRE_MS = FENETRE_SOURCE_JOURS * JOUR;
const dateOuNull = (d) => { if (d == null || d === '') return null; const x = d instanceof Date ? d : new Date(d); return Number.isNaN(x.getTime()) ? null : x; };
/** Minuit UTC du jour d'une date (AAAA-MM-JJ…) — même convention que ageJours. NaN si illisible ou partielle. */
const jourMs = (iso) => { const m = /^(\d{4}-\d{2}-\d{2})/.exec(iso instanceof Date ? iso.toISOString() : String(iso ?? '')); return m ? Date.parse(`${m[1]}T00:00:00Z`) : NaN; };
const jourIso = (ms) => new Date(ms).toISOString().slice(0, 10);
const id8 = (p) => String(p?.proposal_id ?? '').slice(0, 8);

/** Expiration NOTIFIÉE sans GO : l'éditeur a reçu la proposition et n'a rien décidé. (L'expiration NON notifiée garde sa reprise existante : jamais vue, jamais un refus.) */
export const expireeNotifiee = (p) => p?.decision === 'EXPIREE' && /^expiree(?:$|: notification non confirm)/.test(String(p.resolution ?? ''));

/**
 * Qualification FIGÉE d'une nouvelle affaire à sa première mise en ligne : était-elle une actualité à cet instant ?
 * Repère = la source datée la plus récente rattachée à l'affaire et publiée au plus tard le jour de la mise en ligne ; actualité si elle avait < 7 j à cet instant.
 * @returns {{actualite:boolean, source:object|null}|null} null = mise en ligne non datée (l'attente existante s'applique)
 */
export function actualiteALaMiseEnLigne({ sources, depuis }) {
  const t = dateOuNull(depuis);
  if (!t) return null;
  let best = null;
  for (const s of sources || []) {
    const j = jourMs(s?.publie_le);
    if (Number.isFinite(j) && j <= t.getTime() && (!best || j > best.j)) best = { j, s };
  }
  return best ? { actualite: t.getTime() - best.j < FENETRE_MS, source: best.s } : { actualite: false, source: null };
}

/** Types d'étape du déroulé qui ne sont pas un fait de l'affaire (rappel de cadre) : jamais un apport. */
export const TYPES_HORS_APPORT = Object.freeze(['contexte']);
/**
 * Évolutions judiciaires qui ont LEUR PROPRE clé d'événement (changement de statut, acte relayé : décision, mise en examen, appel, audience, renvoi, détention,
 * remise en liberté — même reconnaissance que relais-social-db.repartirEtats) : NOUVEL ÉVÉNEMENT, jamais un apport pour un autre (sinon deux sollicitations pour un même fait).
 */
export const TYPES_EVENEMENT_PROPRE = Object.freeze(['decision', 'décision', 'mise_en_examen', 'appel', 'voie_de_recours', 'audience', 'renvoi']);
/** Parole d'un parent d'enfant concerné : relayée sous sa propre clé (« parole-… », relais-social-db, fiche_temoignage) — nouvel événement, jamais un apport. */
export const RE_PAROLE_PARENT = /d[’']enfant concerné/;
export const evenementPropre = (e) => TYPES_EVENEMENT_PROPRE.includes(e?.type) || RE_PAROLE_PARENT.test(e?.acteur ?? '') || (e?.nature !== 'parole' && !!typeEtapeRelayee({ type: e?.type, texte: e?.libelle }));
const plat = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const citation0 = (r) => plat((r?.citations || [])[0]?.texte ?? (r?.parole?.citations || [])[0]?.texte ?? r?.paraphrase ?? r?.resume ?? r?.libelle ?? '').slice(0, 60);
/**
 * TYPE COMMUN aux trois natures (étape de fiche, événement validé, information validée), pour reconnaître le même fait redit sous une autre nature : accents et
 * séparateurs ignorés ; toutes les mesures et réponses institutionnelles forment une seule famille (prudence : deux mesures du même jour ne font qu'un apport au plus).
 */
const MESURES = new Set(['mesure etablissement', 'mesure collectivite', 'mesure etat', 'suspension', 'reponse institutionnelle', 'mesure']);
export const typeCommun = (t) => { const p = plat(t); return MESURES.has(p) ? 'mesure' : p === 'voie de recours' ? 'appel' : p; };
const jourFait = (d) => (typeof d === 'string' && /^\d{4}(-\d{2}){0,2}/.test(d) ? d.slice(0, 10) : null);
/** Deux dates de fait compatibles : égales, ou l'une précise l'autre (« 2026-11 » et « 2026-11-12 »). */
const datesCompatibles = (a, b) => !!a && !!b && (a.startsWith(b) || b.startsWith(a));
/**
 * REPRISE d'un élément connu (contre-recette du 31/12 : « même date, même type, autre texte ») — quelle que soit la nature, le texte ou le média :
 *   · parole : même locuteur, même date (ou, sans date, même citation) ;
 *   · autre élément : même type commun et date compatible ; sans date, un type commun déjà documenté.
 */
export function estReprise(e, connus) {
  if (e.nature === 'parole' || e.type === 'parole') {
    const a = plat(e.acteur ?? e.libelle);
    return connus.some((k) => (k.nature === 'parole' || k.type === 'parole') && plat(k.acteur ?? k.libelle) === a && (e.date ? datesCompatibles(jourFait(e.date), jourFait(k.date)) : k.famille === e.famille));
  }
  const t = typeCommun(e.type), d = jourFait(e.date);
  return connus.some((k) => k.nature !== 'parole' && k.type !== 'parole' && typeCommun(k.type) === t && (d ? datesCompatibles(d, jourFait(k.date)) : true));
}

/**
 * ÉLÉMENTS DATÉS ET APPROUVÉS de la matière d'une affaire (mêmes données que la fiche et la proposition — aucune nouvelle source de vérité) :
 *   · étapes du déroulé de la fiche APPROUVÉE (type, date du fait, source propre) — les `sources_complementaires` d'une étape sont des REPRISES, jamais des éléments ;
 *   · réactions / paroles attribuées de la fiche approuvée ;
 *   · événements validés (evenements.json → affaires) ;
 *   · informations validées (evenements.json → matiere : paroles, mesures, mobilisations).
 * `famille` : ce qui fait d'un élément le MÊME fait qu'un autre (une réécriture ou une reprise garde la famille ; seule une information nouvelle en crée une).
 */
export function elementsMatiere(M) {
  const out = [];
  const acces = (s, defaut) => M?.sources?.get?.(s?.url)?.acces ?? s?.acces ?? defaut;
  for (const e of M?.d?.deroule || []) out.push({ nature: 'étape', type: e.type, date: e.date ?? null, famille: `étape|${e.type}|${e.date ?? '∅'}`, source: e.source ?? null, acces: acces(e.source, null), libelle: e.texte ?? null });
  for (const r of [...(M?.d?.reactions || []), ...(M?.d?.paroles || [])]) out.push({ nature: 'parole', type: 'parole', date: r.date ?? null, famille: `parole|${plat(r.acteur)}|${citation0(r)}`, source: r.source ?? null, acces: acces(r.source, null), libelle: r.acteur ?? null, acteur: r.acteur ?? null });
  for (const e of M?.evenements || []) out.push({ nature: 'événement validé', type: e.type, date: e.date ?? null, famille: `événement|${e.type}|${e.date ?? '∅'}|${e.statut ?? ''}`, source: e.source ?? null, acces: 'événement validé', libelle: e.libelle ?? null });
  for (const x of M?.matiere || []) out.push({ nature: 'information validée', type: x.nature ?? null, date: x.date ?? null, famille: `information|${x.nature ?? ''}|${plat(x.acteur ?? x.parole?.acteur)}|${citation0(x)}`, source: x.source ?? null, acces: 'information validée', libelle: x.libelle ?? null, acteur: x.acteur ?? x.parole?.acteur ?? null });
  return out;
}

/**
 * APPORT DOCUMENTAIRE SUBSTANTIEL (arbitrage d'Adrien, 31/12/2026) : un NOUVEL ÉLÉMENT APPROUVÉ de la matière de l'affaire — étape datée, parole attribuée,
 * mesure, réponse institutionnelle, mobilisation, évolution — dont la source PROPRE, lue par SNY, est publiée STRICTEMENT après le jour de création de la proposition
 * expirée, et qui n'est la reprise d'aucun élément déjà connu ce jour-là (estReprise : même locuteur et même date ; même type et même date ; sans date, type déjà
 * documenté — quelle que soit la nature, le texte ou le média).
 * Ne sont JAMAIS un apport : une source de plus sur des faits connus (reprise de dépêche, autre média, nouvelle URL, nouveau titre — dans la fiche, une source
 * complémentaire d'une étape existante), une correction ou réécriture de fiche, un changement de visuel, de gabarit ou d'angle, une étape de contexte.
 * Une évolution judiciaire qui a sa propre clé (evenementPropre) n'est pas un apport : c'est un nouvel événement.
 * Une source seule, même lue et publiée après l'expiration, ne suffit pas.
 * @returns {{nature,type,date,libelle,media,url,publie_le}|null} le plus récent
 */
export function apportSubstantiel({ M, apres }) {
  const ja = jourMs(dateOuNull(apres) ?? '');
  if (!Number.isFinite(ja)) return null;                     // proposition sans date de création : apport non démontrable (échec fermé)
  const els = elementsMatiere(M);
  const nouveau = (e) => { const j = jourMs(e.source?.publie_le); return Number.isFinite(j) && j > ja; };
  // Connu au jour de la proposition : tout élément dont la source propre n'est pas postérieure (ou n'est pas datée : prudence, il est réputé connu).
  const connus = els.filter((e) => !nouveau(e));
  const familles = new Set(connus.map((e) => e.famille));
  let best = null;
  for (const e of els) {
    if (!nouveau(e) || !ACCES_VALIDE.includes(e.acces) || TYPES_HORS_APPORT.includes(e.type) || evenementPropre(e)) continue;
    if (familles.has(e.famille) || estReprise(e, connus)) continue;                 // même fait déjà connu, quel que soit le texte, le média ou la nature : reprise
    const j = jourMs(e.source.publie_le);
    if (!best || j > best.j) best = { j, e };
  }
  if (!best) return null;
  const { e } = best;
  return { nature: e.nature, type: e.type, date: e.date, libelle: e.libelle, media: e.source.media, url: e.source.url, publie_le: e.source.publie_le };
}
/** Libellé court d'un apport, pour le message Telegram. */
export const libelleApport = (a) => (a ? `${a.nature}${a.type && a.type !== 'parole' ? ` « ${a.type} »` : ''}${a.date ? ` du ${String(a.date).slice(0, 10)}` : ''} (${a.media ?? '?'}, ${String(a.publie_le ?? '?').slice(0, 10)})` : '');

/**
 * Fin de la fenêtre de l'événement, FIGÉE à sa première ouverture :
 *   · nouvelle affaire ancienne à sa mise en ligne (comp.ajout) : mise en ligne + 7 j ;
 *   · sinon : jour de la source la plus récente citée par la PREMIÈRE proposition de l'événement + 7 j (une source arrivée ensuite ne la prolonge pas) ;
 *   · échéance annoncée encore à venir : ouverte jusqu'au lendemain de la date annoncée.
 * @returns {Date|null} null = fenêtre non démontrable (échec fermé)
 */
export function finFenetre({ comp, premiere }) {
  if (comp?.ajout) { const d = dateOuNull(comp.ajout.depuis); return d ? new Date(d.getTime() + FENETRE_MS) : null; }
  const cites = Object.values(premiere?.identite?.canaux ?? {}).map((k) => jourMs(k?.source?.publie_le)).filter(Number.isFinite);
  let fin = cites.length ? Math.max(...cites) + FENETRE_MS : NaN;
  if (comp?.annonce && /^\d{4}-\d{2}-\d{2}/.test(String(comp.dateFait ?? ''))) { const a = jourMs(comp.dateFait) + JOUR; fin = Number.isFinite(fin) ? Math.max(fin, a) : a; }
  return Number.isFinite(fin) ? new Date(fin) : null;
}

/**
 * Après une expiration NOTIFIÉE : reproposer ou non, avec le motif. Même décision pour X / Facebook et pour Instagram.
 * @param {{expiree:object, premiere:object|null, comp:object, now:Date}} a
 * @returns {{ok:true, apport:object, fin:Date|null, reprend:string}|{ok:false, motif:string}}
 */
export function decisionApresExpiration({ expiree, premiere, comp, now }) {
  const apport = apportSubstantiel({ M: comp?.M ?? null, apres: expiree?.created_at });
  if (!apport) return { ok: false, motif: `événement déjà proposé (${id8(expiree)}, expirée sans GO) : aucun apport documentaire substantiel depuis (aucun nouvel élément approuvé dans la matière) — une source de plus sur les mêmes faits, un changement rédactionnel, graphique ou d’angle ne vaut pas nouvelle sollicitation` };
  if (comp?.exceptionFraicheur) return { ok: true, apport, fin: null, reprend: id8(expiree) };   // exception nominative de l'éditeur (F5) : la règle des 7 jours est levée par lui
  const fin = finFenetre({ comp, premiere });
  if (!fin || now.getTime() >= fin.getTime()) return { ok: false, motif: `apport documentaire (${libelleApport(apport)}) hors de la fenêtre de l’événement${fin ? ` (close le ${jourIso(fin.getTime())})` : ' (fenêtre non datée)'} : information non récente, silence` };
  return { ok: true, apport, fin, reprend: id8(expiree) };
}

/** Motif ajouté quand la fenêtre « ajoutée sur SNY » est refusée parce que l'affaire était une actualité à sa première mise en ligne. */
export const motifFenetreFigee = (q) => `affaire d’actualité à sa première mise en ligne (source du ${String(q?.source?.publie_le ?? '?').slice(0, 10)}) : fenêtre de l’événement figée à sa première ouverture, pas de seconde fenêtre « ajoutée sur SNY »`;
