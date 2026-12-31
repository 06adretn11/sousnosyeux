// =====================================================================
// scripts/lib/discovery-messages.mjs — les messages Telegram du run Discovery (HTML Telegram).
//
// Deux formats :
//   AFFAIRE POTENTIELLE        [VALIDATE]              [REVIEW] [REJECT]
//   RAPPROCHEMENT (comparatif) [RAPPROCHER] [CRÉER]    [REVIEW] [REJECT]   (NOUVEAU SIGNAL · AFFAIRE EXISTANTE · ANALYSE · DÉCISION)
// Règles : liens éditeur DIRECTS obligatoires, 1 à 3 articles, pas de longue citation, aucun détail technique.
// Les liens sont écrits en clair (aperçu désactivé à l'envoi) : un lien non cliquable reste copiable.
// =====================================================================
import { porteeRelais } from './diffusion-sociale.mjs';
import { preuvesDe, SEUIL_PUBLICATION } from './preuves.mjs';
import { moisFr } from './evenement-institutionnel.mjs';
import { stadeCite, alertesSituation } from './stade-judiciaire.mjs';
import { comparerEtablissements } from './rapprochement-garde.mjs';
import { diffCourt } from './hub-maj.mjs';
import { parImportance, estCritique, POINTS_CRITIQUES } from './fiche-page.mjs';
import { pointNomsDossier } from './contexte-noms.mjs';
import { CODE_NOM_POSSIBLE } from './detecteur-noms.mjs';
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
/** Coupe à une limite de MOTS (jamais « … le 9 novemb ») : pour les réserves et avertissements, dont la fin porte souvent ce qui est contesté. */
const cutMot = (s, n) => {
  if (s.length <= n) return s;
  const brut = s.slice(0, n - 1), i = brut.lastIndexOf(' ');
  return `${(i > n * 0.6 ? brut.slice(0, i) : brut).replace(/[\s,;:(]+$/, '')}…`;
};
// Les acteurs de l'extraction sont normalisés (sans accent) : rendus lisibles, rien n'est inventé.
const LISIBLES = { municipalite: 'Municipalité', mairie: 'Mairie', maire: 'Maire', academie: 'Académie', prefecture: 'Préfecture', prefet: 'Préfet', rectorat: 'Rectorat', 'education nationale': 'Éducation nationale', 'conseil municipal': 'Conseil municipal' };
const acteurLisible = (a) => (a ? (LISIBLES[a] ?? a) : 'acteur non précisé');
const jj = (d) => (d ? (d instanceof Date ? d.toISOString() : String(d)).slice(0, 10).split('-').reverse().join('/') : 'date inconnue'); // un objet Date (colonne SQL) ne devient jamais « Thu Oct 15 »
const lien = (a) => `📰 ${esc(a.media || 'média')} → ${esc(a.url)}`;

/** Réaction ou mesure d'une institution (hors état judiciaire) : fait structuré, libellé public tiré d'une table fermée, avec sa source et sa date. */
const blocInstitutionnel = (p) => (p.institutionnel
  ? ['🏛 <b>ÉVÉNEMENT INSTITUTIONNEL</b> (sans effet sur l’état judiciaire)',
    `${esc(p.institutionnel.libelle_public)} — mesure ${esc(p.institutionnel.realisation)}${p.institutionnel.media ? ` (${esc(p.institutionnel.media)}${p.institutionnel.published ? ', paru le ' + jj(p.institutionnel.published) : ''})` : ''}.`, '']
  : []);

/** Au plus `n` articles, un par média, dans l'ordre. */
function trois(articles, n = 3) {
  const vus = new Set();
  return (articles || []).filter((a) => /^https?:\/\//.test(a.url || '') && !vus.has(a.media) && vus.add(a.media)).slice(0, n);
}

/**
 * Les articles d'un dossier CONSOLIDÉ. Un par média tant que les médias diffèrent (comportement historique) ; dès que plusieurs articles d'un MÊME
 * média sont réunis (deux articles d'une même affaire), chaque article est montré, avec ce qu'il apporte, car le dédoublonnage par média les cacherait.
 */
function lesArticles(p, n = 4) {
  const arts = (p.articles || []).filter((a) => /^https?:\/\//.test(a.url || ''));
  const medias = arts.map((a) => a.media);
  if (new Set(medias).size === medias.length) return trois(p.articles, 3).map(lien);
  const vu = new Set();
  const lignes = [];
  for (const a of arts.filter((x) => !vu.has(x.url) && vu.add(x.url)).slice(0, n)) {
    const q = (p.evidence || []).find((e) => e.url === a.url)?.quote;
    lignes.push(lien(a), ...(q ? [`   ↳ apport : « ${esc(cut(q, 150))} »`] : []));
  }
  return lignes;
}

/** Une affaire connue de la commune, dite pour ce qu'elle est : « autre établissement » seulement si les deux noms sont écrits et distincts. */
function etablissementDe(p, v) {
  const c = comparerEtablissements({ nom: p.etablissement, nomme: p.etablissement_nomme ?? p.fiche?.crit_etablissement_nomme }, { nom: v.etablissement });
  return c.etat === 'contradiction' ? 'autre établissement' : c.etat === 'concordance' ? 'même établissement, rôle ou procédure à comparer' : 'établissement non comparable';
}

/** Procédure établie par une citation (stade retenu) : ce qui est établi, par qui, quand. null si aucun stade établi. */
function blocProcedure(p) {
  const stade = p.stade_minimal || p.fiche?.statut_judiciaire;
  if (!stade || stade === 'à qualifier') return [];
  const e = (p.evidence || []).find((x) => stadeCite([x.quote]) === stade);
  // `published` est la date de PARUTION de l'article, pas celle de l'acte : elle est dite comme telle.
  return [`⚖ <b>Procédure</b> : ${esc(stade)}${e ? ` — « ${esc(cut(e.quote, 170))} » (${esc(e.media || 'média')}${e.published ? ', paru le ' + jj(e.published) : ''})` : ''}`];
}

/** Combien d'articles, d'éditeurs, de sources indépendantes : jamais deux articles présentés comme deux confirmations s'ils viennent du même éditeur. */
const ligneSources = (p) => {
  const n = (p.articles || []).length;
  if (!n) return '';
  // Autant d'éditeurs n'est pas autant d'origines : un média qui reprend une dépêche ou en relaie un autre n'ajoute pas une origine indépendante.
  const reprises = p.medias != null && p.independantes != null && p.independantes < p.medias;
  const regle = p.recoupement_reprise ? `\n⚖ Recoupement RECONNU par la règle de reprise (ce ne sont pas deux origines indépendantes) : ${esc(p.recoupement_reprise)}.` : '';
  // Recherche complémentaire (par établissement et commune, sans fenêtre de dates) : ce qui a été cherché est dit, trouvé ou non.
  const rc = p.recherche_complementaire;
  const complement = !rc ? '' : rc.adoptee
    ? `\n🔎 Recherche complémentaire (par établissement et commune, sans fenêtre de dates) : ${rc.pages_retenues} page(s) d’éditeurs de plus relue(s) et jointe(s) au dossier.`
    : rc.pages_retenues
      ? `\n🔎 Recherche complémentaire : ${rc.pages_retenues} page(s) trouvée(s) mais non jointes — ${esc(cut(rc.motif || 'la reprise ne décrit pas la même affaire', 140))}.`
      : `\n🔎 Recherche complémentaire effectuée (${rc.requetes} requête(s) par établissement et commune) : aucune autre page ne nomme l’établissement et parle de faits.`;
  return `📚 ${n} article(s) · ${p.medias ?? '?'} éditeur(s) · ${p.independantes ?? '?'} source(s) indépendante(s)${reprises ? ' — les autres éditeurs reprennent ou relaient : ils ne comptent pas comme des origines de plus' : ''}${regle}${complement}`;
};

/**
 * BLOC QUALITÉ — ce qui sépare un doute de FOND (véracité : recoupement, statut, source, ancienneté) d'un doute d'IDENTIFICATION (établissement non nommé :
 * le point sera au centre de la commune, la véracité n'est pas touchée). Montré à CHAQUE proposition de création : l'éditeur clique en connaissance de cause.
 */
/**
 * Rattachement DOUTEUX : l'analyse n'a pas pu établir que la phrase citée vient de la page dont l'adresse est affichée (cas Rots, 23/11/2026 : adresse d'un article sur un cabaret, titre « Soupçons de violences
 * sexuelles… », rattachement DOUTEUX, aucune citation vérifiée dans la page). Le message le DIT au lieu de présenter l'adresse comme la source de la phrase.
 */
export const avertissementSource = (rattachement) => (rattachement === 'DOUTEUX'
  ? '⚠️ Rattachement DOUTEUX : l’adresse ouverte et la phrase citée peuvent ne pas venir du même article (aucune citation vérifiée dans la page). Ne pas lire ce lien comme la source de cette phrase.' : '');

export function blocQualite(p) {
  const f = p?.fiche;
  if (!f || f.crit_recoupement === undefined) return [];
  const pv = preuvesDe(p);
  const ok = (b) => (b ? '✓' : '✗');
  const fond = [];
  if (f.crit_recoupement === false) fond.push(p.medias != null && p.medias < 2 ? 'recoupement : un seul éditeur' : 'recoupement : une seule origine (les éditeurs reprennent la même dépêche)');
  if (f.crit_statut_clair === false) fond.push('statut judiciaire à qualifier');
  if (f.crit_source_fiable === false) fond.push('source jugée insuffisamment fiable');
  if (f.crit_article_recent === false) fond.push('article ancien');
  const ident = f.crit_etablissement_nomme === false ? 'établissement non nommé : la véracité n’est pas touchée, le point de carte sera le centre de la commune' : null;
  return [
    '',
    `📊 Qualité ${pv.fiabilite}/10 (publiable dès ${SEUIL_PUBLICATION}) : ${ok(f.crit_source_fiable)} source fiable · ${ok(f.crit_article_recent)} article récent · ${ok(f.crit_statut_clair)} statut clair · ${ok(f.crit_recoupement)} recoupement · ${ok(f.crit_etablissement_nomme)} établissement nommé`,
    ...(fond.length ? [`⚠ Doute de FOND : ${fond.join(' ; ')}.`] : []),
    ...(ident ? [`ℹ Doute d’IDENTIFICATION : ${ident}.`] : []),
    ...(!fond.length && !ident ? ['Aucun doute sur les cinq critères.'] : []),
  ];
}
const ligneRemplace = (p) => (p.remplace ? `↻ Version consolidée : elle remplace la proposition ${esc(p.remplace.pid8)} (son bouton est inerte) — ${esc(cut(p.remplace.motif || '', 160))}` : '');

/**
 * ENRICHISSEMENT PROPOSÉ (Maintenance) — information NOUVELLE qui ne change pas l'état judiciaire : mobilisation, déclaration, mesure.
 * Une décision : VALIDATE conserve en mémoire (aucune mise à jour publique immédiate n'est promise) · REVIEW · REJECT.
 * @param {{etablissement, commune, courant, media, publication_date, url}} p   affaire + article source
 * @param {object[]} neufs  faits NOUVEAUX (libellé fermé, acteur, date/période, portée, citation)
 * @param {boolean} territorial  aucune information de portée affaire / établissement
 * @param {string[]|null} pages  pages publiques mises à jour si VALIDATE (destinations calculées) ; null = non calculées
 */
/**
 * Étiquette de réalisation d'un fait : « (annoncée) » / « (réalisée) » pour une mesure rapportée par la presse. Pour une DÉCLARATION d'organisme
 * (fait issu de sa propre publication), « réalisée » dirait que la démarche est établie : on dit que c'est une déclaration attribuée, non constatée ailleurs.
 */
export function etiquetteRealisation(f) {
  if (f.organisme) return ` (déclaration de ${esc(f.acteur_nomme || f.acteur || 'l’organisme')} : la démarche n’est pas constatée par une source indépendante)`;
  return f.realisation ? ` (${esc(f.realisation)})` : '';
}
/** Proposition issue d'une publication d'acteur (lot Muse, `p.muse`) : ce que le post apporte, ce que la presse documente déjà, le compte et son identité. Vide sinon. */
export function blocMuse(p) {
  const m = p?.muse;
  if (!m) return [];
  return ['', '<b>Ce que le post apporte</b>', esc(cut(m.apport || '', 480)), '', '<b>Ce que la presse documente</b>', esc(cut(m.presse || '', 480)),
    '', `<b>Compte</b> : @${esc(m.compte)} · identité vérifiée au registre des acteurs${m.acteur_id ? ` (${esc(m.acteur_id)})` : ''} · post original lu (légende seule)`];
}
export function messageEnrichissement(p, neufs, territorial, pages = null, parFait = null) {
  // Faits de PORTÉES ou de TERRITOIRES différents dans une même proposition (anciennes propositions : les nouvelles sont séparées par portée) : un seul en-tête de
  // territoire et une seule liste de pages seraient faux pour l'un d'eux. Chaque fait est alors dit avec SA portée, SON territoire, SON acteur, SA date et SES pages.
  const portees = new Set(neufs.map((f) => (f.portee === 'territoire' ? `territoire|${f.territoire || ''}` : 'affaire')));
  if (portees.size > 1) return messageEnrichissementParFait(p, neufs, parFait);
  const f1 = neufs[0];
  const quand = (f) => (f.event_date ? jj(f.event_date) : f.event_period ? `${moisFr(f.event_period)} (jour non établi)` : `date non établie (la phrase n’en donne pas ; article du ${jj(p.publication_date)})`);
  // Pourquoi ce fait est (ou n'est pas) rattaché à l'affaire : dit en clair, jamais sous-entendu.
  const lienTexte = (f) => (f.lien === 'procédure' ? 'la phrase se rapporte à « cette procédure » (celle de l’affaire) : fait lié à l’affaire'
    : f.lien === 'origine' ? 'la phrase relie l’ORIGINE du mouvement à cette affaire ; elle ne dit pas qu’il est propre à cet établissement' : null);
  // Le territoire est celui que NOMME la source probante ; à défaut il n'est pas établi — jamais la commune de l'affaire d'où l'on est parti.
  const lienArticle = /^https?:\/\//.test(p.url || '') ? `\n${esc(p.url)}` : '';
  // Un fait de TERRITOIRE se présente par sa portée : l'affaire par laquelle il a été découvert n'est qu'une provenance, il n'est pas « un enrichissement de cette affaire ».
  const tete = territorial
    ? [`🔄 <b>MAINTENANCE</b> · 🗺 INFORMATION TERRITORIALE PROPOSÉE`,
      `<b>Territoire : ${f1.territoire ? esc(f1.territoire) : f1.territoires?.length > 1 ? `plusieurs territoires nommés (${esc(f1.territoires.join(' · '))}) — aucun n’est retenu seul` : 'non établi par la source'}</b>`,
      `Provenance seulement : découverte via un article lié à ${esc(p.etablissement)} — ce fait n’est pas propre à cette affaire, dont l’état judiciaire n’est pas concerné.`]
    : [`🔄 <b>MAINTENANCE</b> · 📌 ENRICHISSEMENT PROPOSÉ`,
      `<b>${esc(p.etablissement)}</b> — ${esc(p.commune)} · état judiciaire inchangé (${esc(p.courant)})`];
  return [
    ...tete,
    '',
    '<b>Ce qui est nouveau</b>',
    // Chaque fait avec SON passage probant : une PHRASE du corps (finit par une ponctuation) ; le titre de la page (« … - RFI ») n'est qu'un repère, jamais présenté comme preuve s'il existe mieux.
    ...neufs.slice(0, 2).flatMap((f) => [`• ${esc(f.libelle_public)}${etiquetteRealisation(f)}`,
      `  « ${esc(cut(f.evidence.find((e) => /[.!?]["»”]?\s*$/.test(String(e))) ?? f.evidence[0], 420))} »`]),
    neufs.length > 2 ? `(+${neufs.length - 2} autre(s) information(s))` : '',
    '',
    '<b>Qui / quand</b>',
    ...neufs.slice(0, 2).map((f) => `${esc(acteurLisible(f.acteur_nomme || f.acteur))} · ${esc(quand(f))}`),
    // CORRECTION D'UNE DATE DÉJÀ PUBLIÉE : l'avant, l'après et l'extrait qui justifie, dits avant la décision.
    ...neufs.filter((f) => f.correction).slice(0, 1).flatMap((f) => ['', `🔧 <b>CORRECTION DE DATE</b> d’une information déjà publiée : avant « ${esc(jj(f.correction.avant))} » → après « ${esc(jj(f.correction.apres))} »`,
      `  Justification : « ${esc(cut(f.correction.extrait, 300))} »`, `  ${esc(f.correction.suite || '')}`].filter((l) => l.trim() || l === '')),
    '',
    '<b>Source</b>',
    `${esc(p.media || 'source inconnue')} · ${jj(p.publication_date)}${lienArticle}`,
    ...blocMuse(p),
    '',
    `<b>Portée</b> : ${territorial ? `territoire${f1.territoire ? ` « ${esc(f1.territoire)} »` : ''} (non propre à un établissement ni à une affaire)` : f1.lien === 'procédure' ? `affaire — fait lié à la procédure de cette affaire${f1.territoire ? ` · lieu : ${esc(f1.territoire)}` : ''}` : `établissement — réponse liée à cette affaire${f1.territoire ? ` · étendue de la mesure : ${esc(f1.territoire)} (non limitée à cet établissement)` : ''}`}`,
    ...(lienTexte(f1) ? [`<b>Lien avec l’affaire</b> : ${esc(lienTexte(f1))}`] : []),
    ...(Array.isArray(pages)
      ? ['<b>Pages concernées si VALIDATE</b> (calcul de la projection : Hub publié, fiche approuvée, contrôles — le clic lui-même ne publie rien)', ...(pages.length ? pages.map((x) => `• ${esc(x)}`) : ['aucune page publique : l’information resterait en mémoire'])]
      : [`<b>Utilisation possible</b> : ${territorial ? 'un Hub PUBLIÉ dont le périmètre contient ce territoire, avec sa portée écrite (contexte) ; jamais la fiche d’une affaire par défaut' : 'fiche individuelle (détail) et Hub du territoire (synthèse)'}`]),
    '',
    '<b>Décision</b>',
    'VALIDATE : conserver en mémoire (aucune mise à jour publique immédiate n’est promise ; reprise automatique si la fiche ou le Hub existent) · REVIEW · REJECT',
  ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
}

/** Message d'enrichissement pour des faits de portées / territoires différents : chaque fait porte sa portée, son acteur, sa date, sa preuve et ses pages. */
function messageEnrichissementParFait(p, neufs, parFait) {
  const quand = (f) => (f.event_date ? jj(f.event_date) : f.event_period ? `${moisFr(f.event_period)} (jour non établi)` : `date non établie (article du ${jj(p.publication_date)})`);
  const portee = (f) => (f.portee === 'territoire' ? `territoire${f.territoire ? ` « ${esc(f.territoire)} »` : f.territoires?.length > 1 ? `s nommés (${esc(f.territoires.join(' · '))}) — aucun retenu seul` : ' non établi par la source'} (non propre à une affaire)` : `affaire / établissement${f.territoire ? ` · étendue : ${esc(f.territoire)}` : ''}`);
  const blocs = neufs.slice(0, 3).flatMap((f, i) => {
    const pf = parFait?.[i];
    return [
      `<b>${i + 1}. ${esc(f.libelle_public)}</b>${etiquetteRealisation(f)}`,
      `  « ${esc(cut(f.evidence.find((e) => /[.!?]["»”]?\s*$/.test(String(e))) ?? f.evidence[0], 320))} »`,
      `  Portée : ${portee(f)} · ${esc(acteurLisible(f.acteur_nomme || f.acteur))} · ${esc(quand(f))}`,
      ...(pf ? [pf.pages.length ? '  Pages si VALIDATE :' : `  Aucune page publique : ${esc(pf.aucune)} — l’information resterait en mémoire.`, ...pf.pages.map((x) => `   • ${esc(x)}`)] : []),
      '',
    ];
  });
  return [
    '🔄 <b>MAINTENANCE</b> · 📌 INFORMATIONS DE PORTÉES DIFFÉRENTES',
    `Provenance seulement : découvertes via un article lié à <b>${esc(p.etablissement)}</b> (${esc(p.commune)}) — la provenance n’est ni la portée ni la destination de chaque fait ; l’état judiciaire de l’affaire n’est pas concerné.`,
    '',
    ...blocs,
    neufs.length > 3 ? `(+${neufs.length - 3} autre(s) information(s))` : '',
    '<b>Source</b>',
    `${esc(p.media || 'source inconnue')} · ${jj(p.publication_date)}${/^https?:\/\//.test(p.url || '') ? `\n${esc(p.url)}` : ''}`,
    '',
    '<b>Décision</b>',
    '⚠ Cette proposition réunit des faits de portées différentes : VALIDATE les concerne tous ; REVIEW pour les examiner séparément. VALIDATE conserve en mémoire (aucune mise à jour publique immédiate n’est promise) · REVIEW · REJECT',
  ].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
}

/** PROPOSITION DE PUBLICATION d'une candidate examinée : synthèse (établissement, commune, état, preuves, sources, localisation). */
export function messagePublication(p) {
  const x = p.publication;
  const c = x.criteres || {};
  const ok = (b) => (b ? '✓' : '✗');
  const loc = x.localisation;
  const ligneLoc = !loc ? '📍 ⚠ Aucune localisation fiable : publication impossible tant qu’un point documenté n’est pas fourni.'
    : loc.type === 'approximative' ? '📍 Localisation APPROXIMATIVE : centre de la commune (API Adresse). La carte affichera « Localisation approximative » ; ce n’est pas l’adresse de l’établissement.'
      : '📍 Localisation documentée (coordonnées déjà enregistrées pour cette fiche).';
  return [
    x.validation_creation ? `📢 <b>CRÉATION ET PUBLICATION</b> · PROPOSITION · ${esc(x.case_id)}` : `📢 <b>PUBLICATION</b> · PROPOSITION · ${esc(x.case_id)}`,
    ...(x.validation_creation ? ['Affaire connue mais jamais validée à la création (import, puis rattachements de sources) : elle satisfait désormais les critères de publication. GO = valider la création ET publier le point sur la carte ; la fiche individuelle suivra par sa propre proposition.'] : []),
    ...((x.voisines || []).length ? [`⚠️ Autre(s) affaire(s) dans la même commune — vérifier qu’il ne s’agit pas d’un doublon : ${x.voisines.map((v) => `${esc(v.case_id)} (${esc(v.etablissement || 'non nommé')}, ${esc(v.statut)}${v.type ? ` ; ${esc(v.type)}${v.meme_type ? ' = même type' : ''}` : ''}${v.role ? ` ; ${esc(v.role)}${v.meme_role ? ' = même rôle' : ''}` : ''})`).join(' · ')} — information seulement, aucune création n’est bloquée sur la seule commune`] : []),
    '',
    `<b>${esc(p.etablissement || 'Structure non nommée')}</b> · ${esc(p.commune)}`,
    `État judiciaire : « ${esc(x.statut_judiciaire)} » · fiabilité ${esc(x.fiabilite)}/10 · ${x.nb_sources ?? (x.sources || []).length} source(s)${(x.nb_sources ?? (x.sources || []).length) > Math.min(3, (x.sources || []).length) ? ` (${Math.min(3, (x.sources || []).length)} affichées ci-dessous${x.validation_creation ? ', les plus récentes ; liste complète dans la proposition' : ''})` : ''}`,
    p.resume ? '\n' + esc(cut(p.resume, 300)) : '',
    '',
    `Preuves : source fiable ${ok(c.source_fiable)} · article récent ${ok(c.article_recent)} · établissement nommé ${ok(c.etablissement_nomme)} · statut clair ${ok(c.statut_clair)} · recoupement ${ok(c.recoupement)}`,
    ...trois(x.sources).map(lien),
    ligneLoc,
    x.bloque ? `\n⛔ Non publiable : ${esc(cut(x.bloque, 200))}` : '\nContrôles passés : HOLD, retrait, fiabilité, sources, doublon.',
    '',
    x.publiable
      ? '📢 PUBLIER = GO éditorial explicite, enregistré : publication, projection, QA, déploiement, puis vérification du site. « Publié et vérifié » n’est annoncé qu’après lecture du site servi.'
      : 'PUBLIER indisponible : REVIEW ou REJECT seulement.',
    (x.publiable && porteeRelais('new_case')) || '',
    '🟡 REVIEW : rien publié, mis de côté · ⛔ REJECT : refus de publier, l’affaire est conservée (candidate).',
  ].join('\n').replace(/\n{3,}/g, '\n\n');
}

// COHÉRENCE STATUT ↔ DÉCISION (contre-recette PR 289) : le point est RECALCULÉ ici sur le dossier soumis (payload.page.dossier), quel que soit le producteur
// (generer-fiche, enrichir-fiche, script ponctuel, fichier retouché), et réuni à ceux de la génération. Il est listé EN PREMIER et n'est jamais retiré par
// la réduction de longueur : c'est le seul signal d'une contradiction qui n'est plus bloquante.
// Même traitement pour TOUT point critique de la génération (liste POINTS_CRITIQUES de lib/fiche-page : SITUATION_CONTRADICTOIRE, puis NOM_POSSIBLE avec la PR 295).
// PR 295 : NOM_POSSIBLE est lui aussi RECALCULÉ au rendu sur le dossier soumis (producteur qui ne l'aurait pas calculé, ou avec une version antérieure du détecteur) ;
// le recalcul remplace alors celui de la génération (un seul point de noms, jamais deux).
const EST_NOM = (a) => a?.code === CODE_NOM_POSSIBLE || POINTS_CRITIQUES.NOM_POSSIBLE.test(a?.texte || '');
function pointsCritiques(x) {
  const recalc = x.dossier ? [...alertesSituation(x.dossier, { statut: x.statut_judiciaire }), ...[pointNomsDossier(x.dossier)].filter(Boolean)] : [];
  const deGeneration = (x.generation?.attention || []).filter(estCritique).filter((a) => !recalc.some((r) => r.texte.slice(0, 300) === String(a.texte).slice(0, 300)))
    .filter((a) => !(EST_NOM(a) && recalc.some(EST_NOM)));
  return [...recalc, ...deGeneration];
}

/** FICHE INDIVIDUELLE À APPROUVER : une page (pas l'affaire) ; APPROUVER = GO éditorial de la PAGE uniquement. */
export function messageFiche(p) {
  const x = p.page;
  if (x.mise_a_jour) return messageFicheMiseAJour(p);
  const situ = pointsCritiques(x), autres = (x.generation?.attention || []).filter((a) => !estCritique(a));
  return [
    `📄 <b>FICHE INDIVIDUELLE À APPROUVER</b> · ${esc(x.case_id)}`,
    '',
    `<b>${esc(p.etablissement)}</b> · ${esc(p.commune)}`,
    `État judiciaire : « ${esc(x.statut_judiciaire)} » (l’affaire est déjà publique)`,
    ...(x.generation ? [`🧪 Fiche PRODUITE AUTOMATIQUEMENT · qualification ${esc(x.generation.qualification)} · ${x.generation.sources_lues} source(s) lue(s) sur ${x.generation.sources_total} · chaque ligne reliée à un extrait de la source`] : []),
    ...(x.resume || []).map((l) => '\n' + esc(cut(l, 280))),
    '',
    '<b>Éléments nouveaux</b> : ' + (x.nouveautes || []).map(esc).join(' · '),
    ...trois(x.sources_directes, 4).map(lien),
    x.sources_a_rattacher?.length ? `🔗 ${x.sources_a_rattacher.length} source(s) lue(s) pour la fiche seront rattachées à l’affaire dans la mémoire (APPROUVER vaut aussi cet accord).` : '',
    '<b>Inconnues</b> : ' + (x.inconnues || []).map((i) => esc(cut(i, 120))).join(' · '),
    ...(situ.length || autres.length ? ['', '<b>⚠ Points d’attention</b>', ...situ.map((a) => `• ⚠ À trancher : ${esc(cut(a.texte, 420))}`), ...autres.map((a) => `• ${esc(cut(a.texte, 200))}`)] : []),
    '',
    x.preview_url ? `👁 Aperçu : ${esc(x.preview_url)}` : '👁 Aperçu : captures de la page jointes à ce message (desktop et mobile)',
    '<b>Diff de publication</b> :',
    ...(x.diff_public || []).map((l) => '• ' + esc(l)),
    '',
    '✅ APPROUVER = GO éditorial de la PAGE (enregistré, puis projection, QA, déploiement, vérification du site servi). Ce n’est pas la publication de l’affaire.',
    '🟡 REVIEW : rien publié · ⛔ REJECT : page écartée, l’affaire reste publique.',
  ].join('\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * MISE À JOUR d'une fiche DÉJÀ publiée : seulement ce qui change depuis la dernière version approuvée (pas « + page », pas « Fiche → »).
 * Ordre = ordre d'importance, pour que la troncature ne cache jamais l'essentiel : (1) ce qui est retiré ou à trancher, (2) ce qui est ajouté,
 * (3) ce qui est reformulé / regroupé / conservé sans relecture, (4) l'effet concret de l'approbation, (5) l'aperçu de CETTE version.
 * Un retrait n'apparaît que s'il est réel et motivé ; une source devenue secondaire n'est jamais annoncée comme supprimée.
 */
function messageFicheMiseAJour(p) {
  const x = p.page, m = x.mise_a_jour;
  const quand = (e) => (e.date ? e.date : e.publie_le ? `date non écrite · paru le ${e.publie_le}` : 'date non établie');
  const plus = (l, n) => (l.length > n ? [`   (+ ${l.length - n} autre(s) : voir l’aperçu complet)`] : []);
  const retirees = m.retirees || [], situ = pointsCritiques(x), aTrancher = (x.generation?.attention || []).filter((a) => a.niveau === 'majeur' && !estCritique(a));
  const nonRelues = m.non_relues || [], refs = m.references_ajoutees || [], seco = m.devenues_secondaires || [];
  const effet = m.effet || {};
  // L'ESSENTIEL D'ABORD : la situation judiciaire de la version proposée (et ce qu'elle était), puis les ajouts classés par importance (décision, appel, audience… avant le contexte).
  const ajoutees = [...(m.ajoutees || [])].sort(parImportance), total = m.ajoutees_total ?? ajoutees.length;
  const etatApres = (m.etat_apres || x.resume || []).slice(0, 3), etatAvant = m.etat_avant || [];
  const etatChange = !!m.etat_change && JSON.stringify(etatAvant) !== JSON.stringify(etatApres);
  // Telegram refuse un message de plus de 4096 caractères : on réduit le détail des AJOUTS et des mentions secondaires, jamais les retraits ni les points à trancher.
  // Correction ciblée : justification et source COMMUNES à tous les passages (cas usuel : la même date corrigée à deux endroits) → dites une seule fois.
  const corr = m.corrections || [];
  const motifDe = (k) => `${k.justification}\u0000${k.source?.url || ''}\u0000${k.source?.publie_le || ''}`;
  const motifCommun = corr.length > 1 && new Set(corr.map(motifDe)).size === 1;
  const lignesMotif = (k, pre) => [`${pre}Justification${motifCommun ? ` (commune aux ${corr.length} passages)` : ''} : ${esc(k.justification)}`,
    `${pre}Source : ${esc(k.source?.media || '')}${k.source?.publie_le ? ' (' + esc(k.source.publie_le) + ')' : ''} → ${esc(k.source?.url || '')}`];
  const construire = ({ na, ca, att, ct, cp, cm = Infinity, ci = 330, resume = true }) => [
    `🔄 <b>MISE À JOUR DE FICHE À APPROUVER</b> · ${esc(x.case_id)}`,
    '',
    `<b>${esc(p.etablissement)}</b> · ${esc(p.commune)}`,
    `La page existe déjà : la version publique actuelle (empreinte <code>${esc(m.precedent_hash)}</code>) reste EN LIGNE tant que vous n’approuvez pas celle-ci (<code>${esc(x.hash)}</code>).`,
    ...(x.generation ? [x.generation.contrat === 'enrichissement-redige-1' ? `✍️ Version RÉDIGÉE (sans modèle) à partir de la version approuvée · qualification ${esc(x.generation.qualification)}` : `🧪 Version PRODUITE AUTOMATIQUEMENT à partir de la version approuvée · qualification ${esc(x.generation.qualification)}`] : []),
    '',
    // UN SEUL GO pour un ENSEMBLE : ce que ce clic autorise, dit ligne à ligne (rien d'implicite) ; porté par payload.page.ensemble = { lignes[], effets[] }.
    ...(x.ensemble?.lignes?.length ? ['<b>Ce GO autorise précisément (ensemble)</b>', ...x.ensemble.lignes.slice(0, 8).map((l) => `• ${esc(cut(l, 250))}`), ''] : []),
    '<b>Situation judiciaire de cette version</b>' + (etatChange ? ' (modifiée)' : ' (inchangée)'),
    ...etatApres.map((l) => `• ${esc(cut(l, Math.max(120, ct + 60)))}`),
    ...(etatChange ? etatAvant.slice(0, 1).map((l) => `  Avant : ${esc(cut(l, 110))}`) : []),
    '',
    // CORRECTION CIBLÉE (RM-20261218-03) : chaque passage corrigé, tel quel avant et après, avec sa justification et sa source — jamais tronqué en silence.
    // Seuls les PASSAGES se raccourcissent avec le palier (« … » visible) ; la modification exacte, la justification et la source restent entières.
    ...(corr.length ? ['<b>✏️ Correction ciblée</b> (seuls ces passages changent ; tout le reste de la fiche est identique à la version publique)',
      ...corr.flatMap((k) => [`• Champ : <code>${esc(k.champ)}</code>`, `  Avant : « ${esc(cut(k.passage_avant, cp))} »`, `  Après : « ${esc(cut(k.passage_apres, cp))} »`,
        `  Modification : « ${esc(k.avant)} » → « ${esc(k.apres)} »`, ...(motifCommun ? [] : lignesMotif(k, '  '))]),
      ...(motifCommun ? lignesMotif(corr[0], '') : []), ''] : []),
    '<b>Retiré ou à trancher</b>',
    ...(retirees.length ? retirees.slice(0, 4).map((e) => `➖ Retirée : ${esc(cut(e.texte, 130))}\n   Motif : ${esc(e.motif ? cut(e.motif, cm) : 'AUCUN MOTIF ÉTABLI — à refuser')}`) : ['Aucune étape, source ni position de la version approuvée n’est retirée.']),
    // Jamais de retrait passé sous silence (20/12/2026) : au-delà des 4 détaillés, le nombre est dit et renvoie à l'aperçu complet.
    ...(Math.max(retirees.length, m.retirees_total ?? 0) > 4 ? [`➖ + ${Math.max(retirees.length, m.retirees_total ?? 0) - 4} autre(s) retrait(s) ou remplacement(s), chacun avec son motif : voir l’aperçu complet`] : []),
    ...(m.sources_retirees || []).slice(0, 2).map((s) => `➖ Source retirée : ${esc(s.media || '')} → ${esc(s.url)}`),
    // Contradiction statut ↔ décision : TOUJOURS listée, à longueur fixe, quel que soit le palier (jamais retirée pour tenir sous 4096 caractères).
    ...situ.map((a) => `⚠ À trancher : ${esc(cut(a.texte, 420))}`),
    ...aTrancher.slice(0, att).map((a) => `⚠ À trancher : ${esc(cut(a.texte, ct + 160))}`),
    ...(aTrancher.length > att ? [`⚠ + ${aTrancher.length - att} autre(s) point(s) à trancher : voir l’aperçu complet`] : []),
    '',
    '<b>Ajouté</b>',
    ...ajoutees.slice(0, na).map((e) => `➕ ${esc(cut(e.texte, ca))}\n   (${esc(quand(e))}${e.media ? ' · ' + esc(e.media) : ''})`),
    ...(total ? plus({ length: total }, na) : ['Aucune étape nouvelle.']),
    ...(m.reactions_ajoutees ? [`💬 ${m.reactions_ajoutees} position(s) attribuée(s) ajoutée(s)`] : []),
    ...(m.acteurs_changes ? [`🧑‍🤝‍🧑 Bloc « Acteur de terrain » : ${m.acteurs_points > 0 ? `${m.acteurs_points} point(s) ajouté(s)` : m.acteurs_points < 0 ? `${-m.acteurs_points} point(s) retiré(s)` : 'reformulé'} — propos du collectif attribués à ses documents, jamais présentés comme des faits`] : []),
    ...(m.sources_nouvelles || []).slice(0, 2).map((s) => `📰 Nouvelle source : ${esc(s.media || '')} → ${esc(s.url)}`),
    ...(refs.length ? [`🔗 ${refs.length} référence(s) ajoutée(s) à des étapes existantes : ${refs.slice(0, 3).map((r) => esc(r.media || '')).join(', ')}`] : []),
    '',
    '<b>Conservé · reformulé</b>',
    m.conservees ? `🔒 ${m.conservees} étape(s) approuvée(s) non reproduite(s) par la relecture : conservée(s) telles quelles` : '',
    nonRelues.length ? `🔒 Sources conservées, non relues à ce passage (aucune relecture n’est prétendue) : ${nonRelues.slice(0, 3).map((s) => `${esc(s.media || '')} (${esc(s.motif || 'non relue')})`).join(', ')}` : '',
    seco.length ? `🔁 Devenue référence secondaire (non retirée) : ${seco.slice(0, 3).map((s) => esc(s.media || '')).join(', ')}` : '',
    m.reformulees ? `✏️ ${m.reformulees} étape(s) reformulée(s) ou regroupée(s), même fait, sans perte de fond` : '',
    ...((m.inconnues_modifiees?.avant || []).length || (m.inconnues_modifiees?.apres || []).length ? [
      '<b>Inconnues modifiées</b> (page : « Ce que l’on ne sait pas »)',
      ...(m.inconnues_modifiees.avant || []).map((i) => `➖ ${esc(cut(i, Math.min(230, ci)))}`),
      ...(m.inconnues_modifiees.apres || []).map((i) => `➕ ${esc(cut(i, ci))}`)] : []),
    resume ? '<b>Inconnues</b> : ' + (x.inconnues || []).slice(0, 2).map((i) => esc(cut(i, 110))).join(' · ') : '',
    '',
    '<b>Effet de l’approbation</b>',
    ...(effet.pages || [`page /affaires/${esc(String(x.case_id).toLowerCase())}/ : version remplacée`]).map((l) => `• ${esc(l)}`),
    ...(x.ensemble?.effets || []).slice(0, 6).map((l) => `• ${esc(cut(l, 250))}`),
    ...(effet.precision ? [esc(effet.precision)] : []),
    '',
    x.preview_url ? `👁 Aperçu complet de CETTE version (empreinte ${esc(x.hash)}) : ${esc(x.preview_url)}` : '👁 Aperçu : captures de la page jointes à ce message',
    '',
    '✅ APPROUVER = GO éditorial de CETTE VERSION (empreinte ci-dessus, et aucune autre). L’affaire et la carte ne changent pas.',
    '🟡 REVIEW : rien publié, la version actuelle reste en ligne · ⛔ REJECT : cette mise à jour est écartée, la version actuelle reste en ligne.',
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n').replace(/\n{3,}/g, '\n\n');
  let msg = '';
  for (const niveau of [{ na: 4, ca: 220, att: 4, ct: 200, cp: 420 }, { na: 3, ca: 160, att: 3, ct: 160, cp: 320 }, { na: 2, ca: 120, att: 3, ct: 130, cp: 240 }, { na: 1, ca: 90, att: 3, ct: 110, cp: 180 }, { na: 0, ca: 60, att: 3, ct: 90, cp: 140 },
    // Paliers ultimes (20/12/2026 : FR-2026-0153 refusée par Telegram, révision sans ajout aux motifs et inconnues longs) : motifs et inconnues modifiées
    // raccourcis avec « … » visible, résumé des inconnues omis (redondant) ; chaque retrait et chaque point à trancher restent listés, l'aperçu complet est lié.
    { na: 0, ca: 60, att: 3, ct: 90, cp: 140, cm: 170, ci: 170, resume: false }, { na: 0, ca: 60, att: 3, ct: 90, cp: 140, cm: 110, ci: 110, resume: false }, { na: 0, ca: 60, att: 3, ct: 50, cp: 120, cm: 80, ci: 90, resume: false }]) {
    msg = construire(niveau);
    if (msg.length <= 3900) break;
  }
  // Derniers recours (PR 289, 31/12/2026), seulement si le message serait REFUSÉ par Telegram (> 4096 : ni lu ni approuvable) : les points à trancher
  // NON critiques sont comptés (« + N autre(s) point(s) à trancher : voir l'aperçu complet ») ; les points critiques restent entiers et en tête.
  for (const att of [1, 0]) if (msg.length > 4096) msg = construire({ na: 0, ca: 60, att, ct: 50, cp: 120, cm: 80, ci: 90, resume: false });
  return msg;
}

/** NOUVEAU HUB PROPOSÉ (diagnostic territorial) : PRÉPARER LE HUB = préparer un BROUILLON consultable, jamais publier. */
export function messageHub(p) {
  const h = p.hub;
  return [
    `🗺 <b>TERRITOIRE · NOUVEAU HUB PROPOSÉ</b> · ${esc(h.territoire)}`,
    '',
    '<b>Pourquoi maintenant</b> : ' + (h.pourquoi || []).map(esc).join(' ; '),
    `<b>Affaires publiques</b> : ${h.publiques.length} (aucun Hub) · <b>Matière</b> : ${h.evenements} événement(s) validé(s), ${h.reactions} réaction(s)/mobilisation(s), ${h.sources} source(s)`,
    '',
    '<b>Ce que fait le bouton</b>',
    '🗺 PRÉPARER LE HUB : SNY prépare un BROUILLON de Hub (affaires, chronologie du territoire, réponses publiques, sources, ce qui reste à établir) et t’envoie le lien du dossier de revue. Aucune page n’est créée ni publiée ; publier un Hub exigera ton GO distinct.',
    '🟡 REVIEW : rien préparé · ⛔ REJECT : pas de Hub pour ce territoire.',
  ].join('\n');
}

/** HUB À PUBLIER : l'aperçu a été préparé ; PUBLIER LE HUB = GO éditorial de CETTE matière (empreinte) puis chaîne autonome jusqu'au front vérifié. */
export function messageHubPublication(p) {
  const h = p.hub_publication;
  if (h.mise_a_jour) return messageHubMiseAJour(h);
  return [
    `🗺 <b>HUB À PUBLIER</b> · ${esc(h.titre)}`,
    '',
    `<b>Aperçu consultable</b> : ${esc(h.apercu)}`,
    `${h.publiques.length} affaire(s) publique(s) · empreinte de la page <code>${esc(h.hash)}</code>`,
    'La page est composée sans rédaction depuis les fiches publiques et les événements validés ; ce qui manque est dit dans l’aperçu et dans la page.',
    '',
    '<b>Ce que fait le bouton</b>',
    `🗺 PUBLIER LE HUB : GO éditorial de CETTE page (empreinte ci-dessus). Ensuite, sans autre intervention : projection, contrôles, déploiement, vérification du site servi, puis confirmation avec le lien public (${esc(h.page)}). Si la page change avant, elle ne sera pas publiée sans nouveau GO.`,
    '🟡 REVIEW : rien publié · ⛔ REJECT : ce Hub n’est pas publié.',
  ].join('\n');
}

/**
 * MISE À JOUR d'un Hub DÉJÀ publié : la proposition concrète derrière une demande « ENRICHIR_HUB ». Affaire et source nouvelles, information étayée,
 * ce que cela change dans le dossier territorial (avant → après), aperçu consultable, et ce que fait chaque bouton. Le Hub en ligne ne change pas avant le GO.
 */
export function messageHubMiseAJour(h) {
  const m = h.mise_a_jour;
  const affaires = (m.affaires || []).length ? m.affaires.map((a) => `${esc(a.case_id)}${a.etablissement ? ` — ${esc(a.etablissement)}` : ''}${a.commune ? ` (${esc(a.commune)})` : ''}`).join(' ; ') : 'aucune affaire nouvelle : le dossier territorial se met à jour d’après des fiches déjà publiées';
  const construire = ({ nc, ns }) => [
    `🗺 <b>MISE À JOUR DU HUB · ${esc(h.titre)}</b> (Hub déjà publié)`,
    'Fait suite à la demande « ENRICHIR_HUB » : voici le changement proposé, pas seulement des compteurs.',
    '',
    `<b>Affaire concernée</b> : ${affaires}`,
    ...((m.sources || []).length ? ['<b>Source nouvelle</b> :', ...m.sources.slice(0, ns).map((s) => `• ${esc(s.media)}${s.publie_le ? `, ${esc(s.publie_le)}` : ''} (${esc(s.case_id)}) → ${esc(s.url)}`)] : []),
    ...((m.informations || []).length ? ['<b>Information nouvelle étayée</b> :', ...m.informations.slice(0, 3).map((i) => `• ${esc(cut(i, 220))}`)] : []),
    '',
    '<b>Ce que cela change dans le dossier territorial</b> (version en ligne → version proposée)',
    ...m.changements.slice(0, nc).map((c) => `• <b>${esc(c.rubrique)}</b> : ${esc(diffCourt(c.avant, c.apres))}`),
    ...(m.changements.length > nc ? [`• … et ${m.changements.length - nc} autre(s) rubrique(s) (voir l’aperçu)`] : []),
    '',
    `<b>Empreinte proposée</b> <code>${esc(h.hash)}</code> · version en ligne <code>${esc(m.hash_publie)}</code> · ${h.publiques.length} affaire(s) publique(s)`,
    `👁 <b>Voir la proposition</b> (dossier de revue complet) : ${esc(h.apercu)}`,
    '',
    '<b>Ce que fait chaque bouton</b>',
    '✅ Approuver cette version : GO éditorial de CETTE version (empreinte ci-dessus, et aucune autre) ; ensuite, sans autre intervention : projection, contrôles, déploiement, vérification du contenu servi, puis confirmation avec le lien public.',
    '🟡 À revoir : rien publié, le Hub en ligne ne change pas. · ⛔ Écarter la proposition : cette version n’est pas publiée ; le Hub et les affaires ne sont pas supprimés.',
  ].join('\n');
  let msg = '';
  for (const niveau of [{ nc: 6, ns: 3 }, { nc: 4, ns: 2 }, { nc: 3, ns: 1 }, { nc: 2, ns: 1 }]) { msg = construire(niveau); if (msg.length <= 3900) break; }
  return msg;
}

const NIVEAU_DOSSIER = { annonce: 'Annoncé', decision: 'Décidé', mise_en_oeuvre: 'Mis en œuvre', resultat: 'Résultat rapporté', recommandation: 'Recommandation', position: 'Position attribuée', mobilisation: 'Mobilisation' };
const jjIso = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : 'date non établie');
/**
 * Proposition de MISE À JOUR d'un dossier éditorial publié (instruction-dossier.mjs) : le passage EXACT, sa section, sa page, ses sources et la portée de chaque bouton.
 * Rien d'autre n'est modifié par VALIDATE (ni fiche, ni Hub, ni réseau social).
 */
export function messageDossierMaj(p) {
  const x = p.dossier_maj, i = x.item, url = `https://sousnosyeux.org${x.chemin}`;
  return [
    `🗂 <b>DOSSIER · PROPOSITION DE MISE À JOUR</b>${x.stock ? ' · stock antérieur' : ''}`,
    `« ${esc(x.titre)} »`,
    '',
    `<b>Destination unique</b> : section « ${esc(x.section.titre)} »${x.section.nouvelle ? ' — <b>nouvelle section</b>, créée par ce GO avec ce seul passage' : ''}`,
    url,
    '',
    '<b>Passage exact ajouté</b> :',
    `${jjIso(i.date)} · ${esc(NIVEAU_DOSSIER[i.niveau] ?? i.niveau)} · <b>${esc(i.acteur)}</b> — ${esc(cut(i.texte, 900))}`,
    `Sources : ${i.sources.map((s) => `${esc(s.media)} (${jjIso(s.publie_le)}) ${esc(s.url)}`).join(' · ')}`,
    `Relecture : source originale relue${x.relecture?.citation_retrouvee ? ', citation retrouvée mot pour mot' : ''}${x.relecture?.acces === 'partiel' ? ' (accès partiel)' : ''}.`,
    x.faits.length > 1 ? `Regroupe ${x.faits.length} reprises de la même prise de parole (une seule position, sources conservées).` : '',
    '',
    `✅ VALIDATE : ajoute ce passage, et lui seul, à cette section (empreinte ${esc(x.hash)}). Puis QA, déploiement et lecture de la page servie ; « Publié et vérifié » suit. Fiches, Hubs et réseaux sociaux inchangés.`,
    '🟡 REVIEW : rien n’est publié ; la proposition est retravaillée, jamais renvoyée à l’identique. · ⛔ REJECT : rien n’est publié ; pas de relance sans fait nouveau.',
  ].filter((l, k, a) => l !== '' || a[k - 1] !== '').join('\n');
}

/** Opportunité de CRÉATION éditoriale (opportunites.mjs) : sujet, acteurs distincts, ce qu'ils disent, sources lues, angle. VALIDATE = un brouillon, jamais une publication. */
export function messageOpportunite(p) {
  const o = p.opportunite;
  const construire = (n) => [
    '💡 <b>OPPORTUNITÉ ÉDITORIALE</b> · proposition de sujet',
    `<b>${esc(o.sujet)}</b>`,
    '',
    `<b>Angle proposé</b> : ${esc(cut(o.angle, 800))}`,
    '',
    ...(o.officielles?.length ? [`<b>${o.type === 'actualite_institutionnelle' ? 'Actualité institutionnelle — sources officielles relues' : 'Sources officielles relues'}</b> :`, ...o.officielles.map((x) => `• ${esc(x.libelle)} — ${esc(x.url)}`), ''] : []),
    o.acteurs.length ? `<b>${o.acteurs.length} acteur(s) distinct(s)</b> (${o.publications} publication(s) ; repartages et comptes d’un même organisme ne comptent pas comme des voix supplémentaires) :` : '<b>Réactions d’acteurs</b> : aucune prouvée à ce jour (identité vérifiée et original lu).',
    ...o.acteurs.slice(0, n).map((a) => `• <b>${esc(a.acteur)}</b> (${jjIso(a.publie_le)}) — ${esc(cut(a.dit, 260))}\n  ${esc(a.permalien)}`),
    o.acteurs.length > n ? `… et ${o.acteurs.length - n} autre(s), dans le brouillon.` : '',
    o.limites?.length ? `\n<b>Limites</b> : ${o.limites.map(esc).join(' ; ')}` : '',
    '',
    `✅ VALIDATE : lance la rédaction d’un article sourcé en BROUILLON versionné (empreinte ${esc(o.hash)}). Aucune page, aucun post, aucun sitemap : la publication exigera ton GO sur le texte final.`,
    '🟡 REVIEW : la proposition est retravaillée, rien n’est rédigé. · ⛔ REJECT : sujet abandonné, pas de relance sans prise de parole nouvelle.',
  ].filter(Boolean).join('\n');
  let msg = '';
  for (const n of [8, 6, 4, 3]) { msg = construire(n); if (msg.length <= 3900) break; }
  return msg;
}

export function messageDecision(p, recommendation) {
  if (p.dossier_maj) return messageDossierMaj(p);
  if (p.opportunite) return messageOpportunite(p);
  if (p.hub_publication) return messageHubPublication(p);
  if (p.hub) return messageHub(p);
  if (p.page) return messageFiche(p);
  if (p.publication) return messagePublication(p);
  // Un candidat de rattachement (payload.attach) → message COMPARATIF, quelle que soit la recommandation : c'est l'humain qui tranche.
  if (p.attach || recommendation === 'ATTACH_EXISTING') return messageRapprochement(p, recommendation);
  const nomme = p.etablissement_nomme !== false && p.etablissement;
  const matches = p.possible_matches_sny || [];
  const sny = recommendation === 'NEW_CASE_CANDIDATE'
    ? 'SNY : aucune correspondance dans la base au moment de l’envoi.' + (matches.length ? `\n(${matches.length} affaire(s) SNY dans la commune : ${matches.map((v) => `${v.case_id} — ${etablissementDe(p, v)}`).join(' ; ')}.)` : '')
      + (p.rapprochement_ecarte ? `\nℹ Rapprochement avec ${esc(p.rapprochement_ecarte.case_id)} écarté : ${esc(cut(p.rapprochement_ecarte.raison, 140))}.` : '')
    : `SNY : correspondance à vérifier${matches.length ? ' — ' + [...new Set(matches.map((v) => v.case_id))].join(', ') : ''}.`;
  // La ligne de recommandation dit EXACTEMENT ce que le bouton proposé fera (modeCreation) : jamais « VALIDATE » sous un bouton « preuves à compléter ».
  const pending = modeCreation(recommendation, p) === 'PENDING';
  const dp = pending ? null : p.publication_directe; // jamais un bouton « publier » sous une création « preuves à compléter »
  const reco = dp
    // Contrat du bouton unique : confirmer l'affaire + autoriser la publication + accepter la localisation et les réserves.
    ? `→ VALIDER ET PUBLIER : je confirme cette affaire, j’autorise sa publication sur SNY (pas son relais social : il fait l’objet d’une proposition distincte), j’accepte la localisation (approximative, centre de commune) et les réserves ci-dessous. Stade judiciaire retenu : « ${p.stade_minimal || p.fiche?.statut_judiciaire} ».\nRéserves : ${(dp.reserves || []).join(' ; ') || 'aucune'}.\n🟡 REVIEW : mettre de côté, rien n’est créé · ⛔ REJECT : écarter.`
    : !pending
    ? `→ VALIDATE${p.non_publiable?.length ? ' (validation documentaire, SANS publication)' : ''} : ${p.independantes || p.medias} sources indépendantes recoupent les faits${preuvesDe(p).manques.length ? ` (réserve : ${preuvesDe(p).manques.join(' ; ')})` : ''}.`
    : `→ CRÉER EN ATTENTE DE PREUVES : signal crédible, mais ${preuvesDe(p, recommendation).manques.join(' ; ') || 'matière à confirmer'}. La candidate ne sera pas publiable tant que ces preuves manquent (réexamen dans 7 jours). REVIEW : mettre de côté sans rien créer — à choisir si un doute de fond subsiste ; ta lecture sert alors à ajuster la règle.`;
  return [
    `🆕 <b>DISCOVERY</b> · AFFAIRE POTENTIELLE · ${esc(p.commune)}`,
    ligneRemplace(p),
    '',
    `<b>${esc(nomme ? p.etablissement : 'Structure non nommée')}</b>${p.structure && p.structure !== 'autre' ? ' · ' + esc(p.structure) : ''}`,
    '',
    esc(cut(p.resume, 420)),
    '',
    `Dernier événement : ${jj(p.dernier_evenement)}`,
    ...blocProcedure(p),
    '',
    ...lesArticles(p),
    ligneSources(p),
    '',
    ...blocInstitutionnel(p),
    esc(sny),
    p.avertissement ? `\n⚠ ${esc(cutMot(p.avertissement, 360))}` : '',
    p.resume_neutralise?.length ? `ℹ Résumé volontairement neutre : les articles divergent sur ${esc(p.resume_neutralise.join(', '))}, ce n’est donc pas présenté comme établi.` : '',
    ...blocQualite(p),
    !dp && p.non_publiable?.length ? `\n🚫 Publication non proposée : ${esc(cut(p.non_publiable.join(' ; '), 260))}.` : '',
    '',
    esc(reco),
  ].join('\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * RAPPROCHEMENT — message comparatif. Quatre blocs : NOUVEAU SIGNAL · AFFAIRE EXISTANTE · ANALYSE · DÉCISION.
 * Seules les sources historiques VÉRIFIÉES (relues, cohérentes avec l'affaire) sont montrées comme liens ; les autres sont
 * comptées, jamais présentées comme preuves. Un message ancien (sans drapeau `verifiee`) est affiché tel quel.
 */
export function messageRapprochement(p, recommendation) {
  const a = p.attach;
  const fort = recommendation === 'ATTACH_EXISTING';
  const sources = a.sources || [];
  const montrees = sources.filter((s) => s.verifiee !== false);
  const masquees = sources.length - montrees.length;
  const pour = (a.pourquoi || []).map((x) => `• ${esc(cut(x, 160))}`);
  const contre = a.contre?.length ? a.contre : (a.divergence ? [a.divergence] : []);
  const pub = a.publier;
  // RAPPROCHER ET PUBLIER (lib/rapprocher-publier) : le contrat du bouton est écrit en entier — ce qui est rattaché, l'état qui change et la
  // citation qui l'établit, la publication autorisée (pas le relais social), la localisation acceptée et les réserves.
  const lignePublier = pub ? [
    `🔗📢 RAPPROCHER ET PUBLIER : j’ajoute ces ${(a.nouvelles || []).length} article(s) aux sources de ${esc(a.case_id)}`
      + (pub.etat ? `, son état passe de « ${esc(pub.etat.de)} » à « ${esc(pub.etat.vers)} » (« ${esc(cut(pub.etat.citation.quote, 150))} », ${esc(pub.etat.citation.media || 'média')})` : ', son état judiciaire est inchangé')
      + `${p.institutionnel ? ', l’événement institutionnel est consigné' : ''}, et j’autorise la publication de l’affaire sur SNY (pas son relais social : proposition distincte), localisation ${pub.localisation?.type === 'documentee' ? 'documentée' : 'approximative (centre de commune)'} acceptée.`,
    `Réserves : ${esc((pub.reserves || []).join(' ; ') || 'aucune')}. Les contrôles de publication sont rejoués au clic : si l’un bloque, rien n’est publié et tu reçois le motif.`,
  ] : [];
  return [
    `🆕 <b>DISCOVERY</b> · 🔗 ${pub ? 'RAPPROCHEMENT ET PUBLICATION PROPOSÉS' : fort ? 'RAPPROCHEMENT PROPOSÉ' : 'RAPPROCHEMENT À ARBITRER'}`,
    ligneRemplace(p),
    '',
    '<b>NOUVEAU SIGNAL</b>',
    esc(cut(p.resume, 360)),
    `📍 ${esc(p.commune)}${p.etablissement ? ' · ' + esc(p.etablissement) : ''} · dernier événement ${jj(p.dernier_evenement)}`,
    ...blocProcedure(p),
    ...lesArticles({ ...p, articles: (a.nouvelles || []).length ? a.nouvelles : p.articles }),
    ligneSources(p),
    '',
    ...blocInstitutionnel(p),
    '<b>AFFAIRE EXISTANTE</b>',
    `${esc(a.case_id)} · ${esc(a.etablissement)} · ${esc(a.commune)}${a.role ? ' · ' + esc(a.role) : ''} · état « ${esc(a.statut)} »`,
    a.resume ? esc(cut(a.resume, 260)) : '',
    ...trois(montrees).map(lien),
    masquees ? `(${masquees} source(s) historique(s) non vérifiable(s) — lien indisponible ou sans rapport : non retenue(s) comme preuve)` : '',
    '',
    '<b>ANALYSE</b>',
    pour.length ? 'Pour :' : 'Pour : aucun indice établi.',
    ...pour,
    contre.length ? '\nContre / manquant :' : '',
    ...contre.map((x) => `• ${esc(cut(x, 200))}`),
    `\nIncertitude : ${a.incertitude || (fort ? 'modérée' : 'élevée')}`,
    '',
    '<b>DÉCISION</b>',
    ...(pub ? lignePublier : [`🔗 RAPPROCHER : ajouter ces articles aux sources de l’affaire existante (son état judiciaire n’est pas modifié)${p.institutionnel ? ' et consigner l’événement institutionnel signalé' : ''}.`]),
    !pub && a.publication_non?.length ? `🚫 Publication non proposée avec ce rapprochement : ${esc(cut(a.publication_non.join(' ; '), 220))}.` : '',
    modeCreation(recommendation, p) === 'PENDING'
      ? `⏳ CRÉER (preuves à compléter) : nouvelle affaire distincte, candidate NON publiable — manque : ${preuvesDe(p, recommendation).manques.join(' ; ') || 'à confirmer'}.`
      : '🆕 CRÉER : nouvelle affaire distincte (candidate, non publiée).',
    '🟡 REVIEW : mettre de côté, sans rien créer ni rattacher · ⛔ REJECT : écarter cette proposition.',
  ].join('\n').replace(/\n{3,}/g, '\n\n');
}

/** Bouton de création proposé : CRÉER si l'affaire est suffisamment documentée, sinon CRÉER (preuves à compléter). */
export function modeCreation(recommendation, payload) {
  return recommendation === 'REVIEW' || !preuvesDe(payload).suffisantes ? 'PENDING' : 'CREATE';
}

/**
 * Boutons CONTEXTUELS (`NC` = nouvelle-affaire, new_case_proposals). Callbacks : sny:NC:<ACTION>:<clé>.
 *   candidat de rattachement   RAPPROCHER + (CRÉER | CRÉER-EN-ATTENTE-DE-PREUVES)  / REVIEW · REJECT
 *   sinon, bien documentée     VALIDATE                                             / REVIEW · REJECT
 *   sinon, preuves à compléter CRÉER (preuves à compléter)                          / REVIEW · REJECT
 * REVIEW = HOLD : n'écrit rien. Jamais toutes les actions à la fois.
 */
export function boutons(recommendation, cle, payload = null) {
  // Dossier / opportunité : mêmes callbacks VALIDATE / REVIEW / REJECT (Worker inchangé), libellés qui disent la portée.
  if (payload?.dossier_maj) return { inline_keyboard: [[{ text: '✅ VALIDATE (ajouter au dossier)', callback_data: `sny:NC:VALIDATE:${cle}` }, { text: '🟡 REVIEW', callback_data: `sny:NC:REVIEW:${cle}` }, { text: '⛔ REJECT', callback_data: `sny:NC:REJECT:${cle}` }]] };
  if (payload?.opportunite) return { inline_keyboard: [[{ text: '✅ VALIDATE (rédiger le brouillon)', callback_data: `sny:NC:VALIDATE:${cle}` }, { text: '🟡 REVIEW', callback_data: `sny:NC:REVIEW:${cle}` }, { text: '⛔ REJECT', callback_data: `sny:NC:REJECT:${cle}` }]] };
  // Mise à jour d'un Hub DÉJÀ publié : voir (lien), approuver CETTE version, à revoir, écarter — mêmes callbacks (VALIDATE / REVIEW / REJECT), libellés explicites.
  if (payload?.hub_publication?.mise_a_jour) return { inline_keyboard: [
    [{ text: '👁 Voir la proposition', url: payload.hub_publication.apercu }],
    [{ text: '✅ Approuver cette version', callback_data: `sny:NC:VALIDATE:${cle}` }, { text: '🟡 À revoir', callback_data: `sny:NC:REVIEW:${cle}` }, { text: '⛔ Écarter la proposition', callback_data: `sny:NC:REJECT:${cle}` }]] };
  if (payload?.hub_publication) return { inline_keyboard: [[{ text: '🗺 PUBLIER LE HUB', callback_data: `sny:NC:VALIDATE:${cle}` }, { text: '🟡 REVIEW', callback_data: `sny:NC:REVIEW:${cle}` }, { text: '⛔ REJECT', callback_data: `sny:NC:REJECT:${cle}` }]] };
  if (payload?.hub) return { inline_keyboard: [[{ text: '🗺 PRÉPARER LE HUB', callback_data: `sny:NC:VALIDATE:${cle}` }, { text: '🟡 REVIEW', callback_data: `sny:NC:REVIEW:${cle}` }, { text: '⛔ REJECT', callback_data: `sny:NC:REJECT:${cle}` }]] };
  if (payload?.page) return { inline_keyboard: [[{ text: payload.page.mise_a_jour ? '✅ APPROUVER LA MISE À JOUR' : '✅ APPROUVER LA FICHE', callback_data: `sny:NC:VALIDATE:${cle}` }, { text: '🟡 REVIEW', callback_data: `sny:NC:REVIEW:${cle}` }, { text: '⛔ REJECT', callback_data: `sny:NC:REJECT:${cle}` }]] };
  const r2 = [
    { text: '🟡 REVIEW', callback_data: `sny:NC:REVIEW:${cle}` },
    { text: '⛔ REJECT', callback_data: `sny:NC:REJECT:${cle}` },
  ];
  // Proposition de PUBLICATION : PUBLIER (callback VALIDATE : le Worker n'est pas modifié) seulement si examinée ET localisée.
  if (payload?.publication) {
    const publier = { text: payload.publication.validation_creation ? '📢 VALIDER ET PUBLIER' : '📢 PUBLIER', callback_data: `sny:NC:VALIDATE:${cle}` };
    return { inline_keyboard: [payload.publication.publiable ? [publier, ...r2] : r2] };
  }
  const creer = modeCreation(recommendation, payload || {}) === 'PENDING'
    ? { text: '⏳ CRÉER (preuves à compléter)', callback_data: `sny:NC:PENDING:${cle}` }
    : { text: payload?.attach ? '🆕 CRÉER' : payload?.publication_directe ? '📢 VALIDER ET PUBLIER' : '✅ VALIDATE', callback_data: `sny:NC:VALIDATE:${cle}` };
  if (payload ? !!payload.attach : recommendation === 'ATTACH_EXISTING') {
    // RAPPROCHER ET PUBLIER : même callback ATTACH (le Worker n'est pas modifié) ; c'est le payload (`attach.publier`) qui porte le GO, relu à l'application.
    return { inline_keyboard: [[{ text: payload?.attach?.publier ? '🔗📢 RAPPROCHER ET PUBLIER' : '🔗 RAPPROCHER', callback_data: `sny:NC:ATTACH:${cle}` }, creer], r2] };
  }
  return { inline_keyboard: [[creer, ...r2]] };
}
