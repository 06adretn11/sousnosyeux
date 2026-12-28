// =====================================================================
// scripts/lib/stade-judiciaire.mjs — le stade judiciaire est-il ÉTABLI par ce que la presse cite ? Fonctions PURES.
//
// DOCTRINE (15/10/2026). Une suspension (même « à titre conservatoire ») ou une enquête ADMINISTRATIVE ne prouve aucune procédure policière
// ou judiciaire ; une plainte seule ne prouve pas l'ouverture d'une enquête. Une affaire n'est publiable qu'avec une procédure policière ou
// judiciaire DOCUMENTÉE. Le nombre d'articles ne compense jamais l'absence de preuve du stade : seules comptent les citations.
// EXCEPTION (règle P, 14/12/2026, décision d'Adrien) : une PLAINTE relayée par la presse de qualité (≥ 2 éditeurs dont un titre de référence)
// est publiable — elle reste affichée comme plainte, jamais promue. Évaluée avec les sources : lib/recoupement-reprise.stadePubliableSelonSources.
// `stadePubliable` ci-dessous reste le test SANS sources (procédure établie), utilisé pour juger une progression d'état.
//
//   plainte < enquête < mise en examen < procès < condamnation                (relaxe : issue distincte, exige son marqueur)
//   enquête établie = un acte concret (garde à vue, interpellation, perquisition, information judiciaire, saisine d'un juge d'instruction)
//                     OU le mot « enquête » ATTRIBUÉ à une autorité (parquet, procureur, police, gendarmerie, brigade, justice).
//                     « Une enquête judiciaire est en cours » sans autorité nommée n'établit pas l'enquête.
// =====================================================================

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’`]/g, "'").replace(/&[a-z]+;/g, ' ');
// L'enquête administrative / interne n'est PAS une procédure judiciaire : elle est retirée avant toute recherche de marqueur.
const ADMINISTRATIVE = /enquetes?\s+(?:administrative|interne|disciplinaire)s?|audit\s+interne|suspendu\w*|suspension\w*|conservatoire/g;
const ACTE = /garde a vue|gardee? a vue|interpell\w+|perquisition\w*|information judiciaire|juge d'instruction|deferre\w*|ecroue\w*|incarcere\w*|detention provisoire|controle judiciaire/;
const AUTORITE = /parquet|procureur|procureure|police|gendarmerie|brigade|commissariat|justice|magistrat|saisi/;

const RANG = { 'plainte': 1, 'enquête': 2, 'mise en examen': 3, 'procès': 4, 'condamnation non définitive': 5, 'condamnation définitive': 5, 'relaxe / non-lieu / classement': 5, 'alternative aux poursuites': 5 };
/** Stades publiables : une procédure policière ou judiciaire existe (plainte seule : non). */
export const STADES_PUBLIABLES = new Set(['enquête', 'mise en examen', 'procès', 'condamnation non définitive', 'condamnation définitive', 'relaxe / non-lieu / classement', 'alternative aux poursuites']);
export const stadePubliable = (statut) => STADES_PUBLIABLES.has(statut);

// ISSUES (28/12/2026). Une issue n'est pas un « rang » : condamnation, relaxe/classement et alternative aux poursuites sont des NATURES
// distinctes et incompatibles. Le rang ne compare que les stades ≤ procès ; une issue annoncée exige le marqueur de SA nature.
// Alternative aux poursuites : établie seulement si la MÊME proposition (sans « ; » ni « . ») LIE la clôture de la procédure à
// l'exécution d'une mesure alternative nommée : « clôturée / close / classée sans suite … après le paiement / l'exécution … d'une
// <mesure> », ou « après avoir payé / exécuté … <mesure>, … clôturée ». Une clôture seule ou une exécution seule ne suffit pas.
// Négation, restriction (« mais », « malgré », « sans ») ou autre procédure citée ⇒ non établie ⇒ relecture humaine, jamais
// AUTO_APPLICABLE. Reconnaissance volontairement conservatrice (contre-expertise du 28/12) : une formulation non reconnue part en relecture.
// Le nom d'une mesure ne prouve jamais la clôture (proposée / envisagée / en cours d'exécution → non établie).
// Dans une citation qui nomme une mesure alternative, « classée sans suite » ou « condamné » ne valent ni relaxe ni condamnation.
export const MESURE_ALT = /alternatives? aux poursuites|composition penale|contribution citoyenne|rappel a la loi|avertissement penal probatoire|classement sous condition|classe\w* sous condition|mediation penale|stage de (?:citoyennete|sensibilisation|responsabilisation)/;
const CLOT = "(?:\\bclos(?:e|es)?\\b|clotur\\w*|classe\\w* sans suite|eteint\\w*|extinction de l'action publique)";
const EXEC = "(?:apres|suite au?|a la suite (?:du|de la|de l'|de)) ?(?:avoir )?(?:le |la |l'|un |une |ce |cette )?(?:paiement|paye\\w*|versement|verse\\w*|execution|execute\\w*|accomplissement|accompli\\w*|effectu\\w*)";
export const CLOTURE_EXEC = new RegExp(`${CLOT}[^;.]{0,60}${EXEC}[^;.]{0,40}(?:${MESURE_ALT.source})|${EXEC}[^;.]{0,40}(?:${MESURE_ALT.source})[^;.]{0,60}${CLOT}`);
export const RESTRICTION = /\bn'|\bne\b|\bpas\b|\bnon\b|\bsans\b|\bmalgre\b|\bmais\b|\bautres? (?:procedures?|dossiers?|affaires?|enquetes?)\b/;
export const NON_ACQUIS = /\bpropos(?:e|ee|es|ees|er|ition|itions)\b|envisag\w*|pourrai\w*|devra\w*|devrai\w*|en cours d'execution|en cours\b|\bsera\b|\bseront\b|sous reserve|en attente|si (?:il|elle) (?:s'acquitte|paie|execute|effectue)|a defaut/;
const ISSUES = new Set(['condamnation non définitive', 'condamnation définitive', 'relaxe / non-lieu / classement', 'alternative aux poursuites']);
const NATURE = (s) => (/^condamnation/.test(s) ? 'condamnation' : /^relaxe/.test(s) ? 'relaxe' : /^alternative/.test(s) ? 'alternative' : null);

/** Lecture d'une citation : issues établies (natures) + stade non-issue le plus avancé. Pure. */
function lire(citations = []) {
  const natures = new Set(); let avant = null; const ordre = [];
  const noteAvant = (s) => { if (!avant || RANG[s] > RANG[avant]) avant = s; };
  const noteIssue = (s) => { if (!natures.has(NATURE(s))) { natures.add(NATURE(s)); ordre.push(s); } };
  for (const brut of citations) {
    const t = norm(brut);
    const sans = t.replace(ADMINISTRATIVE, ' ');
    const mesure = MESURE_ALT.test(sans);
    // Jugé proposition par proposition (« . » / « ; ») : la mesure, l'exécution et la clôture doivent être liées DANS la même, sans restriction
    // (« sans suite » n'en est pas une). L'inachèvement (NON_ACQUIS) reste jugé sur toute la citation.
    const altClose = !NON_ACQUIS.test(sans) && sans.split(/[.;]/).some((p) => MESURE_ALT.test(p) && CLOTURE_EXEC.test(p) && !RESTRICTION.test(p.replace(/classe\w* sans suite/g, ' ')));
    if (altClose) noteIssue('alternative aux poursuites');
    if (!mesure && /relax\w+|non-lieu|classe\w* sans suite/.test(sans)) noteIssue('relaxe / non-lieu / classement');
    if (!mesure && /condamn\w+/.test(sans)) noteIssue('condamnation non définitive');
    if (/renvoye\w* devant|proces\b|comparu\w*|comparait|audience|tribunal correctionnel|cour d'assises|juge\w* (?:pour|le)/.test(sans)) noteAvant('procès');
    if (/mis(?:e|es)? en examen|mise en examen/.test(sans)) noteAvant('mise en examen');
    if (ACTE.test(sans) || (/enquete/.test(sans) && AUTORITE.test(sans))) noteAvant('enquête');
    if (/plainte/.test(sans)) noteAvant('plainte');
  }
  return { natures, premiereIssue: ordre[0] || null, avant };
}

/** Stade le plus avancé QUE LES CITATIONS ÉTABLISSENT (une citation = une phrase de presse). null si aucune procédure n'est citée.
 *  Plusieurs issues citées : la première rencontrée (comportement historique) — stadeEtabli juge la nature, pas ce raccourci. */
export function stadeCite(citations = []) {
  const { premiereIssue, avant } = lire(citations);
  return premiereIssue || avant;
}

/**
 * Le stade annoncé est-il établi ? Sinon : le stade que les citations établissent réellement (jamais plus haut).
 * Issue annoncée : exige une citation de la MÊME nature ; une autre issue est « incompatible », jamais une preuve.
 * @returns {{ok:boolean, stade:string, raison:string|null}}
 */
export function stadeEtabli(annonce, citations) {
  if (annonce === 'à qualifier' || !RANG[annonce]) return { ok: true, stade: annonce, raison: null };
  const { natures, premiereIssue, avant } = lire(citations);
  if (ISSUES.has(annonce)) {
    if (natures.has(NATURE(annonce))) return { ok: true, stade: annonce, raison: null };
    const autres = [...natures];
    const raison = autres.length
      ? `issue « ${annonce} » non établie : issue incompatible citée (${autres.join(', ')})${avant ? ` ; stade établi « ${avant} »` : ''}`
      : `stade « ${annonce} » non établi par les citations (${avant ? `elles établissent « ${avant} »` : 'aucune procédure policière ou judiciaire citée'})`;
    return { ok: false, stade: avant || 'à qualifier', raison };
  }
  const cite = premiereIssue || avant;
  if (cite && RANG[cite] >= RANG[annonce]) return { ok: true, stade: annonce, raison: null };
  return { ok: false, stade: cite || 'à qualifier', raison: `stade « ${annonce} » non établi par les citations (${cite ? `elles établissent « ${cite} »` : 'aucune procédure policière ou judiciaire citée'})` };
}

/**
 * Garde de NATURE d'issue pour un changement d'état proposé (maintenance, contrat AUTO_APPLICABLE). Ne durcit pas la preuve des condamnations
 * et relaxes existantes (formulations sans le mot, « écope de… ») : elle refuse seulement (1) une alternative sans clôture après exécution citée,
 * (2) une relaxe ou une condamnation dont les citations établissent en fait une alternative aux poursuites.
 * @returns {string|null} motif de refus, ou null
 */
export function issueIncompatible(statut, citations = []) {
  if (statut === 'alternative aux poursuites') return stadeEtabli(statut, citations).ok ? null : 'clôture après exécution d’une mesure alternative non citée';
  if (/^(?:relaxe|condamnation)/.test(statut || '') && stadeEtabli('alternative aux poursuites', citations).ok && !stadeEtabli(statut, citations).ok)
    return `alternative aux poursuites citée, pas « ${statut} »`;
  return null;
}
