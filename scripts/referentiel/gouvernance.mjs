// =====================================================================
// scripts/referentiel/gouvernance.mjs — sections de GOUVERNANCE du rapport du lundi (chantier C, 15/12/2026). Fonctions PURES, entrées injectables.
//
//   HOLD actifs            : chaque entrée de data/publication-holds.json, avec ancienneté, motif, dernier état documenté, écart avec l'état public
//                            et la décision attendue d'Adrien (DECISIONS_ATTENDUES, champ `hold`). Un HOLD sans décision inscrite est signalé
//                            comme TROU DE GOUVERNANCE (cas de FR-2026-0004 jusqu'au 15/12 : 85 jours sans apparaître en section G).
//   Couverture documentaire : non détecté · détecté non qualifié · rejeté (motif) · en attente · validé non exécuté · publié — à partir des
//                            mêmes mesures que la section B (aucune nouvelle requête) et du registre des remontées.
//   Suivi des remontées    : chaque remontée ouverte avec son ÉTAPE (enregistrée, qualifiée, proposée, validée, publiée), jamais confondues.
//
// Aucun HOLD n'est levé ici : lecture seule. Dépôt PUBLIC : identifiants, comptes et codes seulement (CLAUDE.md §4).
// =====================================================================
import { TERMINAUX } from '../lib/remontees.mjs';

const nm = (x) => (x == null ? 'n/m' : String(x));
const JOUR_MS = 864e5;
export const ageJours = (depuis, jour) => (/^\d{4}-\d{2}-\d{2}$/.test(depuis ?? '') ? Math.round((Date.parse(jour) - Date.parse(depuis)) / JOUR_MS) : null);

/** Motif court d'un HOLD : le code en tête de `raison` (« CASE_GRANULARITY_REVIEW — … »). */
export const codeMotif = (raison) => (String(raison ?? '').match(/^([A-Z][A-Z0-9_]{3,})/)?.[1] ?? 'MOTIF_NON_CODE');

/** Dernier événement daté projeté pour une affaire (data/evenements.json → affaires[id]). */
export function dernierEvenement(evenements, id) {
  const l = (evenements?.affaires?.[id] || []).filter((e) => e?.date);
  return l.sort((a, b) => (a.date < b.date ? 1 : -1))[0] ?? null;
}

/**
 * HOLD actifs, enrichis. `cases` = data/cases.json (.cases), `attendus` = DECISIONS_ATTENDUES.
 * @returns {Array<{case_id, etablissement, code, raison, pose_le, age, perimetre, leve_par, public, documente, ecart, decision}>}
 */
export function holdsActifs({ doc, cases = [], evenements = null, attendus = [], jour }) {
  return (doc?.holds || []).map((h) => {
    const pub = cases.find((c) => c.case_id === h.case_id);
    const ev = dernierEvenement(evenements, h.case_id);
    const decision = attendus.find((d) => d.hold === h.case_id) ?? null;
    const documente = decision?.etat_documente ?? (ev ? `${ev.statut} (${ev.type}, ${ev.date}, ${ev.source?.media ?? 'source non citée'})` : null);
    const statutDoc = decision?.statut_documente ?? ev?.statut ?? null;
    const publicTxt = pub ? `sur la carte : « ${pub.statut_judiciaire} »${pub.etat?.date ? ` (${pub.etat.date})` : ''}` : 'absente de la carte';
    let ecart;
    if (!statutDoc) ecart = 'non établi (aucun état documenté projeté)';
    else if (!pub) ecart = statutDoc === 'retirée' ? 'aucun (retirée en base, absente de la carte)' : `l’état documenté (${statutDoc}) n’est pas sur la carte`;
    else ecart = pub.statut_judiciaire === statutDoc ? 'aucun' : `carte « ${pub.statut_judiciaire} » ≠ documenté « ${statutDoc} »${ev?.date ? ` depuis le ${ev.date}` : ''}`;
    return { case_id: h.case_id, etablissement: h.etablissement, code: codeMotif(h.raison), raison: h.raison, pose_le: h.pose_le, age: ageJours(h.pose_le, jour),
      perimetre: h.perimetre ?? null, leve_par: h.leve_par, public: publicTxt, documente, ecart, decision };
  }).sort((a, b) => (b.age ?? 0) - (a.age ?? 0));
}

/** Bloc Markdown « HOLD actifs » (tête de la section G). */
export function sectionHolds(holds) {
  const L = [`**HOLD actifs : ${holds.length}**${holds.length ? ` (plus ancien ${nm(holds[0].age)} j) — aucun n’est levé automatiquement ; la levée est une décision d’Adrien (entrée \`levees\` de data/publication-holds.json).` : ''}`, ''];
  for (const h of holds) {
    L.push(`- **${h.case_id}** (${h.etablissement ?? '—'}) · HOLD **${nm(h.age)} j** (posé le ${h.pose_le ?? 'n/m'}) · motif \`${h.code}\` · périmètre ${(h.perimetre || ['toutes surfaces']).join(', ')}`,
      `  - Dernier état documenté : ${h.documente ?? 'n/m'} · État public : ${h.public} · **Écart** : ${h.ecart}`);
    const d = h.decision;
    if (!d) { L.push(`  - **TROU DE GOUVERNANCE** : aucune décision inscrite à DECISIONS_ATTENDUES pour ce HOLD. Critère de levée écrit : ${h.leve_par ?? '—'}`); continue; }
    L.push(`  - Décision attendue (${d.id}) : ${d.question}`);
    if (d.go_bloques?.length) L.push(`  - Décisions déjà VALIDÉES mais non exécutées à cause du HOLD : ${d.go_bloques.join(', ')}`);
    for (const o of d.options || []) L.push(`  - Option **${o.code}**${o.recommandee ? ' (recommandée sous réserve)' : ''} — ${o.libelle} · *Carte* : ${o.carte} · *Fiche* : ${o.fiche} · *Statut judiciaire affiché* : ${o.statut}`);
    if (d.recommandation) L.push(`  - *Recommandation* : ${d.recommandation}`);
  }
  return L;
}

/** Étape d'une remontée dans la chaîne enregistrement → qualification → proposition → validation → publication. */
export const ETAPE_REMONTEE = Object.freeze({
  recue: 'enregistrée', qualifiee: 'qualifiée', attente_arbitrage: 'qualifiée — arbitrage d’Adrien attendu', en_correction: 'proposée (correction préparée)',
  attente_go: 'proposée — GO attendu', verifiee: 'publiée et vérifiée', deja_integree: 'déjà publiée', non_retenue: 'écartée', doublon: 'écartée (doublon)',
});
const etapeCourte = (s) => ({ recue: 'enregistrée', qualifiee: 'qualifiée', attente_arbitrage: 'qualifiée', en_correction: 'proposée', attente_go: 'proposée', verifiee: 'publiée', deja_integree: 'publiée', non_retenue: 'écartée', doublon: 'écartée' })[s] ?? 'inconnue';

/** Suivi par remontée (ouvertes d'abord ; `prefixe` pour un lot, ex. RM-20261215). */
export function suiviRemontees(blocs = [], { prefixe = null, max = 30 } = {}) {
  const l = blocs.filter((b) => b.id && (!prefixe || b.id.startsWith(prefixe)));
  const parEtape = l.reduce((m, b) => m.set(etapeCourte(b.champs.statut), (m.get(etapeCourte(b.champs.statut)) || 0) + 1), new Map());
  const ordre = ['enregistrée', 'qualifiée', 'proposée', 'validée', 'publiée', 'écartée'];
  const L = [`- Par étape${prefixe ? ` (${prefixe}-*)` : ''} : ${ordre.map((e) => `${e} ${parEtape.get(e) || 0}`).join(' · ')} — « validée » n’existe pas comme statut du registre : un GO se lit en section D, puis la remontée passe à « publiée et vérifiée ».`];
  const ouvertes = l.filter((b) => !TERMINAUX.includes(b.champs.statut));
  for (const b of ouvertes.slice(0, max)) L.push(`  - ${b.id} · ${b.champs.objet} · ${b.champs.type} · **${ETAPE_REMONTEE[b.champs.statut] ?? b.champs.statut}** (depuis le ${b.champs.mis_a_jour_le ?? b.champs.recu_le})`);
  if (ouvertes.length > max) L.push(`  - … +${ouvertes.length - max} ouvertes`);
  return L;
}

const somme = (xs) => (xs.some((x) => x == null) ? null : xs.reduce((a, c) => a + c, 0));

/**
 * Section « Couverture documentaire » (intégration progressive). `m` = mesures de production (section B), `rm` = registre des remontées, `holds` = holdsActifs.
 * Chaque ligne dit sa source ; une valeur non mesurable reste « n/m ».
 */
export function sectionCouverture({ m = null, rm = null, holds = [], jour }) {
  const L = ['### I. Couverture documentaire (suivi progressif)', '', 'Chaîne : **enregistrement → qualification → proposition → validation → publication**. Une information n’avance d’une étape que sur preuve ; « n/m » = non mesuré, jamais zéro.', ''];
  const blocs = rm?.blocs || [];
  const ouvertes = blocs.filter((b) => b.id && !TERMINAUX.includes(b.champs.statut));
  const exterieures = ouvertes.filter((b) => ['apport_documentaire', 'fiche_perimee', 'a_qualifier'].includes(b.champs.type));
  L.push(`1. **Informations non détectées par la veille** : non mesurable par construction (seule une source extérieure les révèle). Indicateur de substitution : **${exterieures.length}** remontée(s) ouverte(s) apportant une information absente des pages (apport, fiche périmée, à qualifier)${exterieures.length ? ` — ${exterieures.slice(0, 8).map((b) => `${b.id} (${b.champs.objet})`).join(', ')}` : ''}.`);
  const flux = Object.entries(m?.flux || {});
  // Différence valable seulement si les étapes sont disjointes : une différence négative (maintenance : une proposition peut être à la fois qualifiée et
  // marquée « écartée ») prouve le recouvrement → « n/m », jamais 0.
  const nonQual = flux.map(([k, f]) => { const d = (f.detectees == null || f.qualifiees == null || f.ecartees == null) ? null : f.detectees - f.qualifiees - f.ecartees; return [k, d == null || d < 0 ? null : d]; });
  const recues = ouvertes.filter((b) => b.champs.statut === 'recue');
  L.push(`2. **Détectées mais non qualifiées** : ${m ? nonQual.map(([k, v]) => `${k} ${nm(v)}`).join(' · ') : 'n/m (mesures non lues)'} (détectées − qualifiées − écartées, semaine) · remontées seulement enregistrées : **${recues.length}**${recues.length ? ` (${recues.map((b) => b.id).join(', ')})` : ''}.`);
  const ecartees = m ? somme(flux.map(([, f]) => f.ecartees)) : null;
  const nonRet = blocs.filter((b) => ['non_retenue', 'doublon'].includes(b.champs.statut) && (b.champs.mis_a_jour_le || '') >= new Date(Date.parse(jour) - 7 * JOUR_MS).toISOString().slice(0, 10));
  L.push(`3. **Propositions rejetées, avec motif** : ${m ? `motifs tracés ${Object.entries(m.motifs?.par_code || {}).map(([k, v]) => `${k} ${v}`).join(' · ') || 'aucun'} ; propositions d’état refusées par Adrien ${nm(m.flux?.maintenance?.refusees)} ; écartées avant proposition (signaux, analyses, matières) ${nm(ecartees)}` : 'n/m'} · remontées écartées (7 j) : ${nonRet.length ? nonRet.map((b) => `${b.id} (${b.champs.statut})`).join(', ') : 'aucune'}.`);
  const stock = m ? flux.filter(([, f]) => f.stock_ouvert).map(([k, f]) => `${k} ${f.stock_ouvert}`).join(' · ') || 'aucune' : 'n/m';
  const prop = ouvertes.filter((b) => ['attente_go', 'en_correction'].includes(b.champs.statut));
  L.push(`4. **Propositions en attente** (stock ouvert) : ${stock} · remontées proposées en attente : **${prop.length}**${prop.length ? ` (${prop.map((b) => b.id).join(', ')})` : ''}.`);
  const bloques = holds.flatMap((h) => (h.decision?.go_bloques || []).map((g) => `${g} (${h.case_id}, HOLD)`));
  L.push(`5. **Décisions validées mais non exécutées** : GO enregistrés non appliqués ${m ? nm(m.go?.en_attente) : 'n/m'}${m?.go?.ids_en_attente?.length ? ` (${m.go.ids_en_attente.slice(0, 5).map((id) => (m.go.affaires?.[id] ? `${id} → ${m.go.affaires[id]}` : id)).join(', ')})` : ''} · validées mais gelées par un HOLD : **${bloques.length}**${bloques.length ? ` — ${bloques.join(', ')}` : ''}.`);
  const pub = m ? flux.map(([k, f]) => `${k} ${nm(f.publiees)}${f.verifiees != null ? ` (vérifiées ${f.verifiees})` : ''}`).join(' · ') : 'n/m';
  const pubRm = blocs.filter((b) => ['verifiee', 'deja_integree'].includes(b.champs.statut) && (b.champs.mis_a_jour_le || '') >= new Date(Date.parse(jour) - 7 * JOUR_MS).toISOString().slice(0, 10));
  L.push(`6. **Informations publiées** (semaine) : ${pub} · remontées publiées et vérifiées (7 j) : ${pubRm.length}.`, '');
  return L;
}
