// =====================================================================
// scripts/lib/paroles-attribuees.mjs — les PAROLES ATTRIBUÉES d'une source déjà lue (23/11/2026, cas BFMTV Baudin–Titon)
//
// Jusqu'ici la lecture d'un article ne produisait que des mobilisations et des mesures (`extraireReactions` : « jamais de parole citée ») : les avocates, la porte-parole et les
// parents d'un article déjà connu n'étaient jamais proposés. Cette fonction PURE enrichit la MÊME lecture (le corps est déjà lu, aucun appel modèle, aucune requête) :
// elle repère une déclaration entre guillemets, son locuteur TEL QUE LE MÉDIA L'ÉCRIT (anonymat et qualité conservés : « Camille*, la maman de l'un des enfants… »), sa
// portée (cette affaire, l'établissement voisin, ou les deux = territoire) et rend un fait structuré, décidable par le circuit existant (proposition ENRICHMENT → clic →
// `state_proposals.facts` ACCEPT → matière validée → « Paroles et réactions »).
//
// Une parole documente CE QU'UNE PERSONNE EXPRIME : jamais une affirmation de SNY, jamais un changement de statut judiciaire (niveau POSITION_ATTRIBUEE). Aucune identité n'est
// recherchée ; le nom d'une personne mise en cause (« Paul X. ») n'est jamais repris : une qualité ou une citation qui en contient un est BLOQUÉE avec son motif.
// Le nombre exact d'enfants n'est jamais repris : la phrase qui le porte est écartée (les autres phrases de la déclaration restent, mot pour mot).
// =====================================================================
import { aplat, jetonsEtab } from './routage-veille.mjs';
import { dateEcrite } from './evenement-institutionnel.mjs';

export const PAROLES_VERSION = 'paroles-0.1.0';
const VERBES = '(?:r[ée]clame|esp[èe]re|craint|s’étonne|souhaite|redoute|interpelle|d[ée]nonce|d[ée]plore|t[ée]moigne|explique|estime|affirme|indique|souligne|regrette|confie|assure|raconte|lance|r[ée]agit|s’indigne|s\'indigne|prononce|ajoute|pr[ée]cise|insiste|conclut|martèle|fustige|accuse|juge|crie|alerte|s’inquiète|s\'inquiète|exprime|exige|demande|appelle|rappelle|d[ée]clare|poursuit|renchérit|se désole|se désolent)';
// [1] pronom collé au verbe (« prononce-t-elle ») · [2] le reste jusqu'au point : le locuteur (« …, dénoncent les avocates Me X et Y »)
const CUE = new RegExp(`^[\\s,;:–—-]*${VERBES}(?:nt)?(-t-(?:il|elle|ils|elles)|-(?:il|elle|ils|elles))?\\s*(?:de son c[ôo]t[ée]\\s+|à son tour\\s+|également\\s+|encore\\s+)?(.{0,320}?)(?:\\.(?=\\s|$)|$)`, 'i');
// Une personne mise en cause est désignée par un prénom et une initiale (« Paul X. ») : jamais reprise.
export const NOM_INITIALE = /\b[A-ZÉÈ][a-zéèëï-]+\s+[A-ZÉÈ]\.(?![a-zA-Z])/;   // exporté : le lot Muse applique la MÊME règle à la légende d'un compte
// La phrase d'une déclaration qui porte le NOMBRE D'ENFANTS (« ces neuf enfants », « 12 enfants ») : écartée de l'extrait.
// (« un enfant », générique, n'est pas un compte ; « ces neuf enfants », « 12 enfants », « trois des enfants » en sont un)
export const NOMBRE_ENFANTS = /\b(?:deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quinze|vingt|\d+)\s+(?:des\s+|d['’]entre\s+eux\s+)?(?:enfants|élèves|fillettes|garçons|petites|petits)\b/i;
const MOTS = (s) => (String(s).match(/[\p{L}\p{N}'’-]+/gu) || []).length;

// ---------------------------------------------------------------------
// DÉSIGNATION PUBLIQUE DU LOCUTEUR (04/12, retours d'Adrien sur Ustaritz et Saint-Stanislas) : « le quinquagénaire », « le Nantais », « celui qui est suivi… »,
// « le porte-parole » ne disent pas de QUI on parle ; « Thierry J… » (nom complet d'un particulier, victime potentielle) ne doit jamais sortir. Le locuteur public est :
//   · une fonction publique ou un rôle déjà relié à l'affaire → gardé (complété depuis l'article s'il est nu : « le porte-parole » → « le porte-parole des victimes de … ») ;
//   · le nom complet d'un particulier → retiré, remplacé par sa qualité ou un rôle tiré de l'article ;
//   · une désignation vague → remplacée par un rôle tiré de l'article (« un ancien élève de l'établissement », « une victime présumée », « un parent »…).
// Le nom retiré n'est conservé nulle part (ni proposition, ni base) : il est aussi remplacé dans la citation et la phrase de contexte.
// ---------------------------------------------------------------------
// Testées sur le texte APLATI (sans accents) : en JavaScript, \b ne voit pas « é » comme une lettre (« édile », « élève » jamais reconnus sinon).
const RE_FP = /(?:^|[^a-z])(?:me|m e|maitre|avocate?s?|procureure?s?|parquet|magistrate?|juges?|maire|edile|adjointe?|elue?s?|mairie|ville|municipalite|commune|rectorat|recteur|rectrice|academie|ministere|ministre|prefet|prefete|prefecture|directeur|directrice|direction|porte-parole|syndicat|syndicaliste|association|collectif|presidente?|inspect[a-z]*|gendarmerie|gendarmes?|police|policiers?|enqueteurs?|communique|conseil|deputee?|senat[a-z]*|diocese|eveque|unaape|fcpe|fsu|snuipp|cofondat[a-z]*|fondat[a-z]*|responsables?|delegue[a-z]*|secretaire|office|ofmin|brigade)(?![a-z])/;
const RE_RA = /(?:^|[^a-z])(?:meres?|peres?|parents?|parentes?|mamans?|papas?|victimes?|eleves?|collegien[a-z]*|lyceen[a-z]*|familles?|enseignante?s?|institut[a-z]*|professeure?s?|animat[a-z]*|atsem|membre|plaignant[a-z]*|temoins?|ancien(?:ne)?s?|camarade[a-z]*|habitant[a-z]*|voisin[a-z]*|riverain[a-z]*)(?![a-z])/;
export const RE_FONCTION_PUBLIQUE = { test: (s) => RE_FP.test(aplat(s)) };
export const RE_ROLE_AFFAIRE = { test: (s) => RE_RA.test(aplat(s)) };
const RE_NOM_COMPLET = /^(?:M\.|Mme)?\s*([A-ZÉÈÀÎ][\p{L}'’-]+(?:\s+(?:de\s+|du\s+|d['’])?[A-ZÉÈÀÎ][\p{L}'’-]+)+)(?:\s+([a-zà-ÿ].*))?$/u;
const RE_OBJET = /^(?:le|la|l['’]|un|une)\s*(?:courriel|mail|document|lettre|courrier|message|texte|rapport|communiqué|journal|plainte|note|tract|post|publication)\b/i;   // un document cité : sa désignation n'est pas une personne
const RE_VAGUE = /^(?:celui|celle|ceux|celles|l['’]un|l['’]une|-t-|ce dernier|cette derni[eè]re|l['’]int[ée]ress[ée]e?)\b|^(?:le|la|l['’]|un|une|cet|cette|ce)\s*[\p{L}'’-]+$/u;
const MOTS_ARRET = new Set(['qui', 'que', 'a', 'ont', 'est', 'sont', 'avait', 'avaient', 'était', 'se', 's', 'pour', 'lors', 'après', 'dans', 'en', 'et', 'ou', 'mais', 'avec', 'sur', 'selon']);

/** Retire du libellé du média ce qui n'est pas le locuteur : média (« à 20 Minutes », « auprès de franceinfo »), incise (« quant à elle », « dans un communiqué »), relative (« qui réclame… »). */
export function nettoyerLocuteur(brut) {
  let s = String(brut ?? '').replace(/\s+/g, ' ').trim().replace(/[,;:\s]+$/, '');
  for (let i = 0; i < 3; i++) {
    const avant = s;
    s = s.replace(/^(?:quant à (?:lui|elle|eux)|aujourd['’]hui|au mégaphone|de son côté|à son tour|encore|également|dans (?:un|son|leur) (?:communiqué|mail|courrier|message)|ra)\s+/i, '');
    // « à 20 Minutes le quinquagénaire », « auprès de l'AFP l'avocat X » : le média précède le locuteur, qui commence par un déterminant suivi d'un mot en minuscule ou par Me.
    const media = /^(?:à|auprès d(?:e|u|es)|au micro d(?:e|u)|au site d['’]investigation|sur)\s+(.*)$/i.exec(s);
    if (media) {
      const reste = media[1];
      const d = /(?:^|\s)((?:le|la|les|un|une|des|cet|cette|ce|sa|son|ses)\s+[a-zà-ÿ]|l['’][a-zà-ÿ]|celui\b|celle\b|M e\s|Me\s|Ma[iî]tre\s)/.exec(reste);
      if (d) s = reste.slice(d.index + (d[0].length - d[1].length));
      else { const nom = /([A-ZÉÈÀÎ][\p{L}'’-]+(?:\s+[A-ZÉÈÀÎ][\p{L}'’-]+)+)$/u.exec(reste); if (nom) s = nom[1]; }
    }
    if (s === avant) break;
  }
  // Relative coupée après un NOM ou une institution (« Me X qui réclame… », « la municipalité qui affirme ») ; gardée après un rôle, qu'elle relie à l'affaire (« la maman qui a porté plainte »).
  const rel = /\s+(?:qui|après|alors que|lors d['’]|lors de)(?:\s.*)?$/i.exec(s);
  if (rel && !/^(?:celui|celle|ceux|celles)\b/i.test(s)) {
    const tete = s.slice(0, rel.index);
    if (/[A-ZÉÈÀÎ][\p{L}'’-]*$/u.test(tete) || RE_FP.test(aplat(tete)) || !/\bqui\b/i.test(rel[0])) s = tete;
  }
  s = s.replace(/\s+dans (?:un|son|leur|une) (?:communiqué|mail|courrier|message|lettre)(?:\s.*)?$/i, '');
  s = s.replace(/\s+(?:au micro d(?:e|u)|auprès d(?:e|u|es)|sur|à|au)\s+(?:l['’]|nos\s)?[A-Z0-9].*$/u, '');
  return s.replace(/[,;:\s]+$/, '').trim();
}

/** « le porte-parole » nu : son complément tel que l'article l'écrit (« des victimes de Saint-Stanislas »), dernière occurrence avant la citation, sinon dans tout l'article. */
function completerFonction(nom, avant, tout) {
  const mot = nom.replace(/^(?:le|la|les|l['’])\s*/i, '').trim();
  if (!mot || /\s/.test(mot)) return null;
  const re = new RegExp(`\\b${mot.replace(/[-]/g, '\\-')}\\s+((?:d(?:e|u|es)\\s|d['’])[^,.;:«»"“”()\\n]{2,90})`, 'gi');
  const prendre = (txt) => { let m, der = null; while ((m = re.exec(txt))) der = m[1]; return der; };
  const brut = prendre(avant) ?? prendre(tout);
  if (!brut) return null;
  const mots = brut.trim().split(/\s+/); const garde = [];
  let propre = false;   // après un nom propre (« Saint-Stanislas »), un mot en minuscule qui n'est pas un article ou une préposition est le verbe : fin du complément
  for (const w of mots) {
    const b = w.toLowerCase().replace(/['’].*$/, '');
    if (garde.length && MOTS_ARRET.has(b)) break;
    if (propre && /^[a-zà-ÿ]/.test(w) && !['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'et'].includes(b)) break;
    garde.push(w); if (/^[A-ZÉÈÀÎ0-9]/.test(w)) propre = true;
    if (garde.length >= 9) break;
  }
  const comp = garde.join(' ').replace(/\s+(?:d(?:e|u|es)|d['’]|la|le|les|l['’])$/i, '');
  if (!comp || NOM_INITIALE.test(comp) || NOMBRE_ENFANTS.test(comp)) return null;
  return `${nom} ${comp}`;
}

/** Rôle relié à l'affaire tiré du paragraphe de la citation (puis du titre) : jamais d'invention, une désignation prudente à défaut. */
function roleDepuisArticle(paragraphe, titre) {
  for (const t of [paragraphe, titre]) {
    const n = aplat(t || '');
    if (/\banciens? eleves?\b|\banciens? (?:du|de|des|d')/.test(n)) return 'un ancien élève de l’établissement';
    if (/\bvictimes?\b/.test(n)) return 'une victime présumée';
    if (/\b(?:mere|maman)s?\b/.test(n)) return 'une mère';
    if (/\b(?:pere|papa)s?\b/.test(n)) return 'un père';
    if (/\bparents?\b/.test(n)) return 'un parent';
  }
  return 'une personne citée par l’article';
}

/** Le nom est-il celui d'une personne publique dans l'article (fonction écrite à moins de 60 signes) ? Renvoie la fonction trouvée. */
function fonctionDansArticle(nom, tout) {
  const i = tout.indexOf(nom);
  if (i < 0) return null;
  const autour = tout.slice(Math.max(0, i - 60), i + nom.length + 60);
  return RE_FONCTION_PUBLIQUE.test(autour) ? autour : null;
}

/**
 * @returns {{ acteur:string, qualite:string, retire:string|null, motif:string|null }}  `retire` : nom de particulier à ne jamais publier (à remplacer dans le contexte)
 */
export function designerLocuteur({ acteur, qualite = '', paragraphe = '', avant = '', tout = '', titre = '', verifie = false }) {
  const a = nettoyerLocuteur(acteur);
  let q = String(qualite ?? '').trim();
  // Acteur dont l'IDENTITÉ est vérifiée au registre (compte d'une organisation, lot Muse) : son nom est celui d'une organisation, pas d'un particulier cité par un média — jamais anonymisé.
  if (verifie) return { acteur: a, qualite: q, retire: null, motif: null };
  if (/\*|prénom d['’]emprunt|prénom modifié/i.test(`${a} ${q}`) || /^[A-ZÉÈÀÎ][\p{L}'’-]+\*?$/u.test(a)) return { acteur: a, qualite: q, retire: null, motif: null }; // prénom seul ou d'emprunt : anonymat du média
  // Nom complet d'un particulier dans la qualité (« un élève de terminale, Hugo X, secrétaire… ») : retiré.
  const nomQ = /^([A-ZÉÈÀÎ][\p{L}'’-]+(?:\s+[A-ZÉÈÀÎ][\p{L}'’-]+)+)(?:,\s*|\s+|$)/u.exec(q);
  let retire = null;
  if (nomQ && !RE_FONCTION_PUBLIQUE.test(a) && !fonctionDansArticle(nomQ[1], tout)) { retire = nomQ[1]; q = q.slice(nomQ[0].length).trim(); }
  const nc = /^(?:Me|M e|Ma[iî]tre|Dr|Docteur)\s/.test(a) ? null : RE_NOM_COMPLET.exec(a);   // « Me Cailliez » : un avocat, pas un particulier
  if (nc) {
    const nom = nc[1], role = (nc[2] ?? '').trim();
    if (RE_FONCTION_PUBLIQUE.test(`${role} ${q}`) || fonctionDansArticle(nom, tout)) return { acteur: a, qualite: q, retire, motif: null };
    const remplace = role || q || roleDepuisArticle(paragraphe, titre);
    return { acteur: remplace, qualite: role && q ? q : '', retire: nom, motif: 'nom complet d’un particulier retiré' };
  }
  if (RE_FONCTION_PUBLIQUE.test(a)) {
    const complete = /^(?:le|la|les|l['’])\s*[\p{L}-]+$/u.test(a) ? completerFonction(a, avant, tout) : null;
    return { acteur: complete ?? a, qualite: q, retire, motif: complete ? 'fonction complétée depuis l’article' : null };
  }
  if (RE_VAGUE.test(a) && !RE_ROLE_AFFAIRE.test(a) && !RE_OBJET.test(a)) {
    const r = RE_ROLE_AFFAIRE.test(q) ? q : roleDepuisArticle(paragraphe, titre);
    return { acteur: r, qualite: '', retire, motif: 'désignation vague remplacée par le rôle tiré de l’article' };
  }
  return { acteur: a, qualite: q, retire, motif: null };
}

/** Contrôle (routine) : une désignation publique déjà produite respecte-t-elle la règle ? [] = conforme. */
export function defautsLocuteur(acteur, qualite = '', { verifie = false } = {}) {
  const a = String(acteur ?? '').trim(), d = [];
  if (!a) return ['locuteur absent'];
  if (verifie) return [];   // identité vérifiée au registre des acteurs (organisation) : la règle « particulier » ne s'applique pas
  if (a !== nettoyerLocuteur(a)) d.push('média, incise ou relative dans la désignation');
  const nc = /^(?:Me|M e|Ma[iî]tre|Dr|Docteur)\s/.test(a) ? null : RE_NOM_COMPLET.exec(a);
  if (nc && !RE_FONCTION_PUBLIQUE.test(`${nc[2] ?? ''} ${qualite ?? ''}`)) d.push('nom complet sans fonction publique (particulier ?)');
  if (!nc && RE_VAGUE.test(a) && !RE_ROLE_AFFAIRE.test(a) && !RE_FONCTION_PUBLIQUE.test(a) && !RE_OBJET.test(a)) d.push('désignation vague, non reliée à l’affaire');
  return d;
}

/** Découpe un texte en phrases (la ponctuation reste attachée), sans toucher aux espaces internes. */
const phrases = (t) => String(t).split(/(?<=[.!?…])\s+(?=[A-ZÉÈÀ"«“(])/).map((s) => s.trim()).filter(Boolean);

/** Locuteur depuis « Nom, qualité, qui … » : le nom tel qu'écrit, la qualité jusqu'à la proposition relative. */
function lireLocuteur(brut) {
  let s = String(brut).replace(/\s+/g, ' ').trim().replace(/[.\s]+$/, '');
  // Tout ce qui suit un propos rapporté (« lors d'une prise de parole », « qui pointe… ») n'est pas la qualité du locuteur ; la circonstance est gardée à part.
  const circonstance = /\s+((?:lors d['’]|lors de |pendant |devant )[^,]*)$/i.exec(s)?.[1] ?? null;
  s = s.replace(/\s+(?:lors d['’]|lors de |pendant |devant )[^,]*$/i, '').replace(/,\s+(?:qui|dont|alors|selon lequel|pour qui)\b.*$/i, '');
  const i = s.indexOf(', ');
  const acteur = (i < 0 ? s : s.slice(0, i)).trim();
  let qualite = i < 0 ? '' : s.slice(i + 2).trim();
  qualite = qualite.replace(/\s+de la part d[eu'’][^,.;]*$/i, '').replace(/[\s,;]+$/, '').trim();   // « … violences sexuelles de la part de Paul X. » : on garde la qualité, pas la personne
  return { acteur, qualite, circonstance };
}

/** Choisit les phrases d'une déclaration qui peuvent être reprises ; renvoie les citations (runs contigus, littérales) ou un motif de blocage. */
function extrait(quote) {
  const ph = phrases(quote);
  const gardees = ph.filter((p) => !NOMBRE_ENFANTS.test(p));
  if (!gardees.length) return { bloque: 'toutes les phrases portent le nombre exact d’enfants (jamais repris)' };
  const runs = [];
  let cur = [];
  for (const p of ph) { if (NOMBRE_ENFANTS.test(p)) { if (cur.length) runs.push(cur.join(' ')); cur = []; } else cur.push(p); }
  if (cur.length) runs.push(cur.join(' '));
  // Longueur maximale d'un extrait public : on coupe à la frontière d'une phrase, jamais au milieu.
  let total = 0; const retenus = [];
  for (const r of runs) { if (total + r.length > 420 && retenus.length) break; retenus.push(r.length > 420 ? r.slice(0, r.lastIndexOf('.', 420) + 1) || r.slice(0, 420) : r); total += r.length; }
  return { citations: retenus, partiel: gardees.length < ph.length || retenus.join(' ') !== quote };
}

/**
 * @param {string} corps  corps de l'article (le titre en tête), paragraphes séparés par une ligne vide
 * @param {{ etablissement?:string, autres?:string[], commune?:string, caseId?:string, anneeRef?:string|null, registre?:{alias:string[], affaires_rattachees?:string[]}[] }} o
 * @returns {{ faits:object[], bloques:{motif:string, locuteur?:string}[] }}
 */
/**
 * BLOCS DE TITRES de la page (« à lire aussi », vidéos associées, fil d'actualité) : au moins 5 paragraphes CONSÉCUTIFS qui sont chacun un titre (court, sans point final).
 * Une citation qu'ils contiennent est le titre d'un AUTRE article, jamais un propos de celui-ci (constaté le 24/11/2026 : « Luis Enrique après l'hécatombe de blessures au PSG »,
 * « François Ruffin », « Jérémie Patrier-Leitus » proposés comme paroles d'affaires périscolaires). Un paragraphe de l'article, une liste de témoignages (phrases terminées par un point) ne sont jamais retirés.
 */
export function sansBlocsDeTitres(paras, { minParagraphes = 5, longueurMax = 170 } = {}) {
  const titre = (p) => { const t = String(p).trim(); return t.length >= 20 && t.length < longueurMax && !/[.:;]\s*$/.test(t); };
  const sortie = []; let i = 0;
  while (i < paras.length) {
    let j = i; while (j < paras.length && titre(paras[j])) j++;
    if (j - i >= minParagraphes) { i = j; continue; }
    sortie.push(paras[i]); i++;
  }
  return sortie;
}

export function extraireParoles(corps, { etablissement = '', autres = [], commune = '', caseId = null, anneeRef = null, registre = [] } = {}) {
  const propres = jetonsEtab(etablissement);
  const jetonsAutres = autres.flatMap((e) => jetonsEtab(e)).filter((t) => !propres.includes(t));
  const nomme = (txt, jetons) => { const n = ` ${aplat(txt).replace(/[^a-z0-9]+/g, ' ')} `; return jetons.some((t) => n.includes(` ${t} `)); };
  const paras = sansBlocsDeTitres(String(corps || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean));
  const faits = [], bloques = [];
  // « sujet courant » : le dernier paragraphe qui nomme UN SEUL côté (cette école / l'autre) ; un paragraphe qui nomme les deux, ou aucun, le laisse tel quel.
  let courant = null, dernierLocuteurNomme = null;
  paras.forEach((p, ip) => {
    const a = propres.length && nomme(p, propres), b = jetonsAutres.length && nomme(p, jetonsAutres);
    const ici = a && b ? 'both' : a ? 'own' : b ? 'other' : null;
    const sujet = ici ?? courant;
    // Locuteur nommé au début du paragraphe (« Noémie, maman d'une élève scolarisée… ») : repris pour une déclaration du paragraphe suivant (« prononce-t-elle »).
    const intro = /^([A-ZÉÈ][\p{L}'’-]+\*?),\s+((?:maman|mère|père|papa|parent|grand|avocat|porte)[^.]{3,160}?)(?:,\s+(?:se |s['’]|a |est ))|^([A-ZÉÈ][\p{L}'’-]+\*?),\s+((?:maman|mère|père|papa|parent)[^.]{3,160}?)\./u.exec(p);
    const introLoc = intro ? { acteur: intro[1] || intro[3], qualite: (intro[2] || intro[4] || '').trim() } : null;
    const re = /"([^"]{25,900}?)"|«\s?([^»]{25,900}?)\s?»|“([^”]{25,900}?)”/g;
    let m, precedent = null;
    const reste = (fin) => p.slice(fin);
    while ((m = re.exec(p))) {
      const quote = (m[1] ?? m[2] ?? m[3]).trim();
      if (MOTS(quote) < 6) continue;                                                 // guillemets d'ironie ou titre d'émission : pas une déclaration
      const apres = reste(m.index + m[0].length);
      // un second extrait SANS verbe, collé au précédent (« …erreur grave", dénoncent les avocates. "Un enfant ne simule pas… ») : même locuteur
      let loc = null;
      const c = CUE.exec(apres.split(/"|«|“/)[0]);
      let finCue = m.index + m[0].length;
      if (c) {
        finCue += c[0].length;
        // « prononce-t-elle » : le pronom renvoie au locuteur NOMMÉ en tête du paragraphe courant ou du précédent (jamais deviné autrement).
        const base = c[1] ? (introLoc ?? dernierLocuteurNomme) : null;
        loc = c[1] ? (base ? { ...base, circonstance: /((?:lors d['’]|lors de |pendant |devant )[^,.]*)/i.exec(c[2])?.[1] ?? null } : null) : lireLocuteur(c[2]);
      } else if (precedent && /^[\s.]*$/.test(p.slice(precedent.fin, m.index))) loc = precedent.loc;
      if (!loc || !loc.acteur) { bloques.push({ motif: 'locuteur non indiqué par l’article (déclaration sans attribution)', extrait: quote.slice(0, 60) }); continue; }
      precedent = { loc, fin: finCue };
      if (/^(?:le|la|l['’]|les)?\s*(?:journaliste|rédaction)/i.test(loc.acteur)) continue;
      if (NOM_INITIALE.test(`${loc.acteur} ${loc.qualite}`) || NOM_INITIALE.test(quote)) { bloques.push({ motif: 'le locuteur, sa qualité ou l’extrait nomme une personne mise en cause (jamais repris)', locuteur: loc.acteur }); continue; }
      // PORTÉE : le nom d'établissement du paragraphe, à défaut le sujet courant ; l'autre établissement → pas cette affaire ; les deux ou inconnu → territoire (sauf registre).
      let portee, raison;
      const registreQualite = registre.find((r) => r.qualite_registre && (r.alias || []).some((al) => aplat(loc.acteur).includes(aplat(al))))?.qualite_registre ?? null;
      const dansRegistre = caseId && registre.some((r) => (r.affaires_rattachees || []).includes(caseId) && (r.alias || []).some((al) => aplat(loc.acteur).includes(aplat(al))));
      const autreRegistre = caseId && registre.some((r) => (r.affaires_rattachees || []).length && !(r.affaires_rattachees || []).includes(caseId) && (r.alias || []).some((al) => aplat(loc.acteur).includes(aplat(al))));
      if (sujet === 'own') { portee = 'établissement'; raison = ici ? 'le paragraphe nomme l’établissement' : 'dernier établissement nommé avant la déclaration'; }
      else if (sujet === 'other') continue;
      else if (dansRegistre) { portee = 'établissement'; raison = 'locuteur rattaché à cette affaire par le registre des acteurs (preuve hors de cet article)'; }
      else if (autreRegistre) continue;
      else { portee = 'territoire'; raison = sujet === 'both' ? 'l’article parle des deux établissements : portée commune' : 'aucun établissement nommé : portée du territoire'; }
      const ex = extrait(quote);
      if (ex.bloque) { bloques.push({ motif: ex.bloque, locuteur: loc.acteur }); continue; }
      const date = dateEcrite(p, anneeRef);
      const dsg = designerLocuteur({ acteur: loc.acteur, qualite: loc.qualite, paragraphe: p, avant: paras.slice(0, ip + 1).join('\n\n'), tout: paras.join('\n\n'), titre: paras[0] });
      const acteur = dsg.acteur, qualite = dsg.qualite;
      const asterisque = /\*/.test(acteur);
      const sansNom = (t) => (dsg.retire ? String(t).split(dsg.retire).join(`[${acteur}]`) : t);
      ex.citations = ex.citations.map(sansNom);
      const citation = ex.citations.join(' […] ');
      // CONTEXTE (03/12, retours d'Adrien : « citation pertinente mais il manque un mot de contexte pour comprendre ») : la phrase du paragraphe LU qui porte la citation,
      // mot pour mot (aucune reformulation) — elle dit à propos de quoi la personne parle. Le nom d'une personne mise en cause y est vérifié comme ailleurs.
      let debut = Math.max(0, p.lastIndexOf('. ', m.index) + 1);
      // Citation EN TÊTE de phrase (« « … », explique Me X. ») : le contexte est dans la phrase précédente du paragraphe, reprise elle aussi.
      if (m.index - debut < 4 && debut > 1) debut = Math.max(0, p.lastIndexOf('. ', debut - 2) + 1);
      const finP = p.indexOf('.', m.index + m[0].length);
      const phraseBrute = sansNom(p.slice(debut, finP < 0 ? p.length : finP + 1).replace(/\s+/g, ' ').trim());
      const phrase = phraseBrute.length > 30 && !NOM_INITIALE.test(phraseBrute) ? (phraseBrute.length > 360 ? phraseBrute.slice(0, 359) + '…' : phraseBrute) : null;
      faits.push({
        event_type: 'parole', nature: 'parole', mesure: 'parole_attribuee', realisation: null, portee, acteur, acteur_nomme: acteur, ...(dsg.motif ? { designation: dsg.motif } : {}),
        event_date: date?.date ?? null, event_period: date?.date ? null : date?.periode ?? null,
        libelle_public: `Parole attribuée — ${acteur}${qualite ? `, ${qualite}` : ''} : « ${citation} »`,
        evidence: ex.citations.slice(0, 2),
        parole: { acteur, qualite: qualite || null, citations: ex.citations.map((t) => ({ texte: t })), extrait_partiel: ex.partiel, ...(phrase ? { phrase } : {}),
          contexte: `${asterisque ? 'Prénom suivi d’un astérisque dans l’article ; ' : ''}propos rapportés par le média, locuteur et qualité tels qu’écrits${loc.circonstance ? ` ; circonstance indiquée : ${loc.circonstance}` : ''}${registreQualite ? ` ; rattachement du locuteur (registre des acteurs) : ${registreQualite}` : ''}.`, rattachement: raison },
        ...(portee === 'territoire' ? { territoire: commune || null } : {}),
      });
    }
    if (ici) courant = ici === 'both' ? 'both' : ici;
    if (introLoc) dernierLocuteurNomme = introLoc;
  });
  // UN fait par (locuteur, extrait) dans l'article.
  const vus = new Set();
  // Un extrait contenu DANS un extrait plus long du même article est la même déclaration coupée autrement (Parmentier, 24/11/2026 : « Une vraie bombe dans notre vie » ⊂ « Ça a été une vraie bombe dans notre vie ») : on garde le plus complet.
  const texteDe = (f) => aplat(f.parole.citations[0].texte);
  const uniques = faits.filter((f, i) => !faits.some((g, j) => j !== i && texteDe(g).length > texteDe(f).length && texteDe(f).length >= 12 && texteDe(g).includes(texteDe(f))));
  return { faits: uniques.filter((f) => { const k = `${aplat(f.acteur)}|${aplat(f.parole.citations[0].texte)}`; if (vus.has(k)) return false; vus.add(k); return true; }), bloques };
}
