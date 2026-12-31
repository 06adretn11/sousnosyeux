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

// COHÉRENCE STATUT AFFICHÉ ↔ DÉCISION ACTUELLE (arbitrage d'Adrien, 30/12/2026 : ni règle absolue, ni exception propre à une affaire).
// Une fiche peut légitimement parler d'une autre personne, d'une autre procédure ou d'une décision antérieure : le texte ne décide donc
// jamais seul. Deux niveaux :
//   - « certaine » : incohérence STRUCTURELLE — la couleur du bloc Situation affirme une issue de nature opposée au statut affiché
//     (ex. statut « alternative aux poursuites » / « relaxe » et bloc rouge ; statut « condamnation » et bloc vert). Bloquante en QA.
//     Un bloc neutre (bleu/orange) sur une issue n'est pas opposé (FR-2026-0024 : classement rapporté au conditionnel, bloc bleu voulu).
//   - « probable » : la décision ACTUELLE rédigée (titre, texte du bloc, première phrase d'état) ou « Ce que l'on ne sait pas » affirme une
//     issue d'une autre nature. Négations (« ni une condamnation ni une relaxe », « n'a pas été condamné »), réquisitions, plaidoiries et
//     hypothèses ne comptent pas ; décisions successives : la DERNIÈRE affirmée prime ; mention d'une autre personne ou procédure : alerte
//     marquée « à vérifier », jamais blocage. Alerte majeure avant approbation humaine ; avertissement listé en QA, jamais bloquant.
//     Lignes d'état 2+ et lignes « suite » (31/12/2026) : alerte seulement pour une issue affirmée SANS réserve (ni autre personne, ni décision
//     antérieure, ni jugement partiel) ; peines requises / encourues et décisions demandées ne comptent jamais.
// La chronologie (deroule) n'est pas lue : une condamnation passée n'y contredit rien.
const FAMILLE = (s) => (/^condamnation/.test(s || '') ? 'condamnation' : /^relaxe/.test(s || '') ? 'relaxe' : /^alternative/.test(s || '') ? 'alternative'
  : ['plainte', 'enquête', 'mise en examen', 'procès'].includes(s) ? 'en cours' : null);
const LIBELLE = { condamnation: 'une condamnation', relaxe: 'une relaxe, un non-lieu ou un classement', alternative: 'une alternative aux poursuites', 'en cours': 'une procédure en cours' };
// Couleurs du bloc de NATURE OPPOSÉE au statut (mêmes couleurs que statutCat du site : red = condamnation, green = relaxe/classement, slate = alternative).
const CAT_OPPOSEE = { condamnation: ['green', 'slate'], relaxe: ['red', 'slate'], alternative: ['red', 'green'], 'en cours': ['red', 'green', 'slate'] };
// Peine PRONONCÉE sans le mot « condamné » (« 24 mois de prison avec sursis », FR-2026-0042) : vaut condamnation si elle est affirmée — une peine
// requise, encourue, prévue par la loi ou demandée ne l'est pas (NON_AFFIRME avant, APRES_NON_AFFIRME après).
const NOMBRE = "(?:\\d+|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|quinze|dix-huit|vingt|trente)";
const PEINE = `\\b${NOMBRE} (?:ans?|mois) (?:de prison|d'emprisonnement|de reclusion)`;
const MENTIONS = [
  ['condamnation', new RegExp(`\\bcondamn\\w*|\\b(?:reconnue?s?|declare\\w*|juge\\w*) coupables?|\\b(?:a|ont|avait|vient d'|viennent d') ?ecope\\w*|${PEINE}`, 'g')],
  // « déclaré / reconnu / jugé non coupable » = relaxe ; « n'a pas été déclaré coupable » reste une négation (rien n'est affirmé).
  ['relaxe', /\brelax\w*|\bacquitt\w*|\bnon-lieu\b|\bclasse\w* sans suite|\bclassement sans suite|\b(?:reconnue?s?|declare\w*|juge\w*) non coupables?/g],
  ['alternative', new RegExp(MESURE_ALT.source, 'g')],
];
const NEGATION = /^(?:ni|aucun|aucune|sans|pas|jamais|non|ne|nullement|n'\w*)$/;
// Énumération de possibles inconnus (« issue non documentée (mise en examen, non-lieu, renvoi) ») : rien n'est affirmé.
const NON_ETABLI = /non document\w*|inconnu\w*|non etabli\w*|non precise\w*|non confirme\w*|ignore\w*/;
const NON_AFFIRME = /^(?:requis\w*|requiert|requisitions?|plaid\w*|demand\w*|sollicit\w*|encour\w*|risqu\w*|pourrai\w*|pourra|passible|envisag\w*|propos\w*|sera|seront|si|attend\w*|eventuel\w*|reclam\w*|crai\w*|craign\w*|redout\w*|esper\w*|puni\w*|prevo\w*|maximale?|jusqu'a)$/;
const APRES_NON_AFFIRME = /^(?:requis\w*|demande\w*|plaide\w*|envisage\w*|reclame\w*|encouru\w*)$/;
const AUTRE = /\bautres? (?:procedure|plainte|enquete|affaire|dossier|personne|animat|enseign|agent|salari|homme|femme|mis en cause|ecole|creche|etablissement)|\bdistinct\w*|\bco-?prevenu|\bcomplice|premiere plainte|premier signalement|\banterieur\w*|\bprecedent\w*|\bdeuxieme\b|\bun(?:e)? collegue|\bdeja\b/;
// Personne différente nommée par sa place (« le second animateur ») : lu sur la LIGNE entière des surfaces secondaires (la personne est souvent
// dans une autre proposition que l'issue : « Le second animateur … : selon le parquet, la procédure le concernant a été classée »).
const PERSONNE = '(?:animat|enseign|agent|salari|homme|femme|personne|mis en cause|prevenu|educat|surveill|direct|atsem|auxiliaire|employe|professeur|instituteur)';
const AUTRE_LIGNE = new RegExp(`${AUTRE.source}|\\b(?:seco(?:nd|nde)s?|l'autre) ${PERSONNE}`);
// Décision ANTÉRIEURE (« en première instance », plus-que-parfait, « a été suivi de la reprise… ») et jugement PARTIEL (« en revanche », « pour les
// autres faits ») : jugés sur le SEGMENT (entre virgules / parenthèses) qui porte l'issue — « Relaxé en première instance, il a été condamné en appel »
// garde la condamnation comme décision actuelle.
const HISTORIQUE = /en premiere instance|initialement|dans un premier temps|auparavant|precedemment|\bavai(?:t|ent) ete\b|n'est pas l'issue|a ete suivie? d|\bavant d'etre\b/;
const PARTIEL = /en revanche|(?:pour|des|de) (?:les |l')?autres? (?:faits|chefs|infractions|victimes)|pour le reste|partiellement|pour une partie|une partie des faits/;

/** Issues AFFIRMÉES dans un texte, dans l'ordre de lecture : [{ famille, autre, historique, partiel, extrait }]. Pure. */
export function issuesAffirmees(texte) {
  const out = [];
  for (const prop of norm(texte).split(/[.;:!?]|\bpuis\b|\bmais\b|\bavant d'/)) {
    const alt = MESURE_ALT.test(prop) && !NON_ACQUIS.test(prop);
    const bornes = [0, ...[...prop.matchAll(/[,()]/g)].map((m) => m.index), prop.length];
    const segment = (i) => { let k = 0; while (bornes[k + 1] <= i) k++; return prop.slice(bornes[k], bornes[k + 1]); };
    const trouvees = [];
    for (const [famille, re] of MENTIONS) for (const m of prop.matchAll(re)) trouvees.push({ famille, i: m.index, mot: m[0] });
    for (const t of trouvees.sort((a, b) => a.i - b.i)) {
      // Dans une proposition qui nomme une mesure alternative, « classée sans suite » ou « condamné » ne valent ni relaxe ni condamnation (même règle que lire()).
      if (t.famille !== 'alternative' && MESURE_ALT.test(prop)) continue;
      if (t.famille === 'alternative' && !alt) continue;
      const avant = prop.slice(0, t.i).trim().split(/\s+/).filter(Boolean);
      const apres = prop.slice(t.i + t.mot.length).trim().split(/\s+/).slice(0, 5);
      if (avant.slice(-4).some((w) => NEGATION.test(w)) || NON_ETABLI.test(prop.slice(0, t.i))) continue;
      if (avant.slice(-7).some((w) => NON_AFFIRME.test(w)) || apres.some((w) => APRES_NON_AFFIRME.test(w))) continue;
      const seg = segment(t.i);
      out.push({ famille: t.famille, autre: AUTRE.test(prop), historique: HISTORIQUE.test(seg), partiel: PARTIEL.test(seg), extrait: prop.trim().slice(0, 140) });
    }
  }
  return out;
}
const propre = (y) => !y.autre && !y.historique && !y.partiel;
const RESERVE = (y) => (y.autre ? ' — peut concerner une autre personne ou une autre procédure, à vérifier'
  : y.historique ? ' — peut être une décision antérieure, à vérifier' : y.partiel ? ' — peut ne viser qu’une partie des faits, à vérifier' : '');
const MOTIF_RESERVE = (y) => (y.autre ? 'AUTRE_PERSONNE_OU_PROCEDURE_POSSIBLE' : y.historique ? 'DECISION_ANTERIEURE_POSSIBLE' : y.partiel ? 'JUGEMENT_PARTIEL_POSSIBLE' : null);

/**
 * Contradictions entre le statut affiché d'une fiche et ce qu'elle affirme de la décision actuelle. Pure.
 * @param {object} dossier  fiche (statut_affiche, situation.decision, etat_actuel, synthese, inconnues)
 * @param {{statut?:string}} [o]  statut de repli si la fiche n'en porte pas (carte)
 * @returns {{niveau:'certaine'|'probable', motif:string, texte:string}[]}
 */
export function situationContradictoire(dossier, { statut = null } = {}) {
  const s = dossier?.statut_affiche ?? statut, fam = FAMILLE(s);
  if (!fam) return [];
  const r = [];
  const dec = dossier.situation?.decision;
  if (dec?.cat && CAT_OPPOSEE[fam].includes(dec.cat))
    r.push({ niveau: 'certaine', motif: 'CATEGORIE_OPPOSEE', texte: `Statut affiché « ${s} » ; le bloc Situation est de couleur « ${dec.cat} » (nature opposée) : incohérence de structure, à corriger avant toute publication.` });
  const enConflit = (f) => f !== fam && !(fam === 'en cours' && f === 'en cours');
  // Décision actuelle : la dernière issue affirmée prime (« relaxé en première instance, puis condamné en appel ») ; une issue qui concerne
  // peut-être une autre personne ou procédure ne l'emporte que s'il n'y en a pas d'autre.
  // Chaque surface affichée est jugée SÉPARÉMENT (titre et texte du bloc, phrase d'état, synthèse) : une surface juste ne couvre pas une surface fausse.
  for (const courant of new Set([dec?.titre, dec?.texte, dossier.etat_actuel?.[0], dossier.synthese?.decision].filter(Boolean))) {
    const aff = issuesAffirmees(courant);
    // Une mention sans réserve l'emporte ; à défaut une mention réservée (antérieure, partielle, autre personne) reste signalée « à vérifier ».
    const inv = [...aff].reverse();
    const retenue = inv.find(propre) ?? inv.find((y) => !y.autre) ?? inv[0];
    const texte = retenue && `Statut affiché « ${s} » ; la décision actuelle rédigée affirme ${LIBELLE[retenue.famille]} (« ${retenue.extrait} »)${RESERVE(retenue)} : contradiction probable, à trancher avant approbation.`;
    if (retenue && enConflit(retenue.famille) && !r.some((y) => y.texte === texte)) r.push({ niveau: 'probable', motif: MOTIF_RESERVE(retenue) ?? 'DECISION_ACTUELLE', texte });
  }
  // SURFACES SECONDAIRES (lignes d'état 2+ et lignes « suite », PR 289 §3.1) : souvent l'historique, une autre personne, un jugement partiel.
  // Une alerte n'y est levée que si la ligne AFFIRME, sans réserve, une issue incompatible : pas d'autre personne ou procédure sur la ligne,
  // pas de décision antérieure ni partielle dans le segment, ni négation, réquisition, peine encourue ou décision seulement demandée.
  const primaires = new Set([dec?.titre, dec?.texte, dossier.etat_actuel?.[0], dossier.synthese?.decision].filter(Boolean));
  for (const ligne of new Set([...(dossier.etat_actuel || []).slice(1), ...(dossier.situation?.suite?.lignes || [])])) {
    if (primaires.has(ligne) || AUTRE_LIGNE.test(norm(ligne))) continue;
    const x = [...issuesAffirmees(ligne)].reverse().find((y) => propre(y) && enConflit(y.famille));
    if (x) r.push({ niveau: 'probable', motif: 'LIGNE_SECONDAIRE', texte: `Statut affiché « ${s} » ; une ligne de l’état actuel ou de la suite affirme ${LIBELLE[x.famille]} (« ${x.extrait} ») : contradiction probable, à trancher avant approbation.` });
  }
  for (const inc of dossier.inconnues || []) {
    const x = issuesAffirmees(inc).find((y) => enConflit(y.famille));
    if (x) r.push({ niveau: 'probable', motif: MOTIF_RESERVE(x) ?? 'INCONNUES', texte: `Statut affiché « ${s} » ; « Ce que l’on ne sait pas » affirme ${LIBELLE[x.famille]} (« ${x.extrait} »)${RESERVE(x)} : contradiction probable, à trancher avant approbation.` });
  }
  if (fam !== 'en cours' && ['blue', 'orange'].includes(dec?.cat))
    r.push({ niveau: 'probable', motif: 'BLOC_NEUTRE_SUR_UNE_ISSUE', texte: `Statut affiché « ${s} » ; le bloc Situation est neutre (« ${dec.cat} ») : légitime si l’issue n’est que rapportée au conditionnel, sinon à aligner.` });
  return r;
}

/** Points d'attention (niveau majeur, code SITUATION_CONTRADICTOIRE) pour le message d'approbation : toutes les contradictions, certaines et probables. */
export const alertesSituation = (dossier, o) => situationContradictoire(dossier, o).map((x) => ({ niveau: 'majeur', code: 'SITUATION_CONTRADICTOIRE', texte: x.texte }));
