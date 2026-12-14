// =====================================================================
// scripts/lib/rapprocher-publier.mjs — « RAPPROCHER ET PUBLIER » : un seul clic pour une affaire CANDIDATE que de nouveaux articles rendent publiable.
//
// Décision d'Adrien (14/12/2026, cas Lamarck FR-2026-0153) : la candidate était bloquée « plainte seule » ; quatre articles nouveaux rapportent
// une enquête attribuée au parquet. Deux messages RAPPROCHER sont arrivés, aucun ne permettait de publier. Désormais, quand un rapprochement vise
// une affaire NON PUBLIQUE et que, sources réunies, elle passerait TOUS les garde-fous de publication existants, le message porte un bouton unique :
//   RAPPROCHER ET PUBLIER = rattacher les articles + (le cas échéant) faire passer l'état au stade CITÉ + GO de publication.
//
// Limites (règle) :
//   · jamais sur une affaire publiée, retirée, en réexamen ou sous HOLD ;
//   · un changement d'état n'est proposé que vers un stade PUBLIABLE, plus avancé que l'état en base, ÉTABLI par une citation des nouveaux articles
//     (stadeCite) — jamais par le seul résumé du modèle ; sans changement, l'état en base doit être publiable tel quel (y compris règle P :
//     plainte relayée par la presse de qualité, sources réunies) ;
//   · l'affaire doit porter une validation de création d'Adrien (sinon c'est « VALIDER ET PUBLIER » d'une création, autre circuit) ;
//   · les garde-fous (evaluerPublication) sont rejoués sur l'affaire telle qu'elle SERAIT après le clic ; publier-affaire.mjs les rejoue encore au moment du GO.
// Partie PURE (examinerPublicationApresRapprochement) testée sans base ; la lecture Neon est séparée (dossierRapprocherPublier).
// =====================================================================
import { evaluerPublication } from './publication-gates.mjs';
import { stadePubliable, stadeCite } from './stade-judiciaire.mjs';
import { localisationDe } from './proposition-publication.mjs';
import { canonique } from './preuve-claim.mjs';

const AUTORITE = /parquet|procureur|procureure|minist[èe]re public|juge d.instruction|gendarmerie|police judiciaire|brigade de protection/i;
export const RANG_ETAT =['à qualifier', 'plainte', 'enquête', 'mise en examen', 'procès', 'condamnation non définitive', 'condamnation définitive'];
/** Type d'événement (case_event_type) qui porte un état judiciaire — mêmes correspondances que lib/persist-etat-affaire. */
export const TYPE_EVENEMENT_ETAT = Object.freeze({
  plainte: 'plainte', 'enquête': 'enquête', 'mise en examen': 'mise_en_examen', 'procès': 'audience',
  'condamnation non définitive': 'décision', 'condamnation définitive': 'décision',
});

/**
 * @param {object} o
 * @param {object} o.cas        ligne `cases` complète de l'affaire visée
 * @param {object[]} o.revues   ses revues (ordre chronologique)
 * @param {object[]} o.sources  ses sources actuelles [{url, media}]
 * @param {object[]} o.autres   autres affaires (même commune suffit) pour la garde doublon
 * @param {Set<string>} o.holds
 * @param {boolean} o.reexamen  réexamen Maintenance planifié
 * @param {object} o.payload    payload du rapprochement (attach.nouvelles, evidence, stade_minimal)
 * @param {object|null} o.geo   géocodage de commune si l'affaire n'a pas de coordonnées
 * @returns {{ok:true, publier:object}|{ok:false, raisons:string[]}}
 */
export function examinerPublicationApresRapprochement({ cas, revues = [], sources = [], autres = [], holds = new Set(), reexamen = false, payload, geo = null }) {
  const non = (r) => ({ ok: false, raisons: Array.isArray(r) ? r : [r] });
  if (!cas || cas.publication_status !== 'candidate') return non('affaire non candidate');
  if (reexamen) return non('affaire en réexamen planifié');
  const nouvelles = payload?.attach?.nouvelles || [];
  if (!nouvelles.length) return non('aucun article nouveau');
  // État : les nouveaux articles le font AVANCER (stade publiable, plus avancé qu'en base, ÉTABLI par une citation de ces articles) → changement proposé.
  // Sinon l'état reste celui de la base, et ce sont les garde-fous (dont la règle P : plainte relayée par la presse de qualité) qui disent s'il est publiable.
  let changement = null;
  const vers = payload.stade_minimal || payload.fiche?.statut_judiciaire;
  if (stadePubliable(vers) && RANG_ETAT.indexOf(vers) > RANG_ETAT.indexOf(cas.statut_judiciaire)) {
    const urlsNouvelles = new Set(nouvelles.map((n) => canonique(n.url)));
    // Parmi les citations qui établissent le stade, celle qui NOMME l'autorité (parquet, procureur…) est préférée : c'est elle que le message montre.
    const cands = (payload.evidence || []).filter((x) => urlsNouvelles.has(canonique(x.url)) && stadeCite([x.quote]) === vers);
    const e = cands.find((x) => AUTORITE.test(x.quote || '')) || cands[0];
    if (e) changement = { de: cas.statut_judiciaire, vers, citation: { quote: e.quote, url: e.url, media: e.media || null, published: e.published || null } };
  }
  const apres = { ...cas, ...(changement ? { statut_judiciaire: changement.vers, crit_statut_clair: true } : {}) };
  const vus = new Set();
  const toutes = [...sources, ...nouvelles].filter((s) => s.url && !vus.has(canonique(s.url)) && vus.add(canonique(s.url)));
  const g = evaluerPublication(apres, { revues, sources: toutes, holds, autres });
  if (g.etat !== 'READY') return non(g.raisons.length ? g.raisons : [g.etat]);
  const localisation = localisationDe(cas, geo);
  if (!localisation) return non('aucune localisation fiable');
  return { ok: true, publier: {
    ...(changement ? { etat: changement } : {}),
    localisation,
    reserves: localisation.type === 'approximative' ? ['localisation approximative : centre de commune'] : [],
  } };
}

/** Lecture Neon + examen. @returns {Promise<object|null>} bloc `attach.publier`, ou null (avec la raison dans `attach.publication_non`). */
export async function dossierRapprocherPublier({ sql, case_id, payload, geocoder, holds }) {
  const [cas] = await sql`select case_id, etablissement, commune, departement, type_structure::text type_structure, role_mis_en_cause::text role_mis_en_cause,
                                 statut_judiciaire::text statut_judiciaire, enfants_concernes_public::text enfants_concernes_public, publication_status::text publication_status,
                                 fiabilite_info_10, crit_statut_clair, crit_etablissement_nomme, lat, lng, geocode_source
                            from cases where case_id = ${case_id}`;
  if (!cas || cas.publication_status !== 'candidate') return { publier: null, non: ['affaire non candidate'] };
  const revues = await sql`select reviewed_by, decision::text decision, comment, reviewed_at, next_review_at from reviews where case_id = ${case_id} order by reviewed_at`;
  const sources = await sql`select url, media from sources where case_id = ${case_id}`;
  const autres = await sql`select case_id, etablissement, commune, type_structure::text type_structure, role_mis_en_cause::text role_mis_en_cause, crit_etablissement_nomme
                             from cases where commune = ${cas.commune} and case_id <> ${case_id} and publication_status in ('candidate', 'publiée')`;
  const reexamen = revues.some((r) => r.next_review_at && r.decision !== 'retirer');
  let geo = null;
  if ((cas.lat === null || cas.lng === null) && geocoder) { try { geo = await geocoder(cas.commune, cas.departement); } catch { geo = null; } }
  const ex = examinerPublicationApresRapprochement({ cas, revues, sources, autres, holds, reexamen, payload, geo });
  return ex.ok ? { publier: ex.publier, non: null } : { publier: null, non: ex.raisons };
}

/**
 * Pose (ou retire) `attach.publier` sur un payload de rapprochement. Quand la publication est proposée, l'écart d'état n'est plus un « contre » :
 * c'est le fait nouveau que le clic consigne (il passe dans « pour », avec la citation qui l'établit).
 */
export function poserPublier(payload, { publier, non }) {
  const out = JSON.parse(JSON.stringify(payload));
  const a = out.attach;
  delete a.publier; delete a.publication_non;
  if (!publier) { if (non?.length) a.publication_non = non.slice(0, 4); return out; }
  a.publier = publier;
  if (publier.etat) {
    a.contre = (a.contre || []).filter((x) => !/^état : « /.test(x));
    a.divergence = a.contre.join(' · ') || null;
    const t = `stade plus avancé établi par citation : « ${publier.etat.vers} » (${publier.etat.citation.media || 'média'})`;
    if (!(a.pourquoi || []).includes(t)) a.pourquoi = [...(a.pourquoi || []), t];
  }
  return out;
}
