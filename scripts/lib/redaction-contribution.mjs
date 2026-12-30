// =====================================================================
// scripts/lib/redaction-contribution.mjs — du relevé d'une publication sociale à un CONTENU publiable : pertinence, titre, catégorie, qualification, texte.
// Fonctions PURES, sans modèle de langage : le texte proposé ne contient que des phrases du relevé, attribuées ; rien n'est inventé ni complété.
//
// DOCTRINE. Une publication originale d'un acteur identifié est une source PRIMAIRE suffisante pour SES déclarations et annonces. L'absence de presse ne
// bloque pas. Restent hors du texte proposé : procédures et faits reprochés à des tiers, nombre d'enfants, personnes nommées dans un contexte judiciaire.
// Témoignages et accusations : jamais « prêts », toujours en revue renforcée.
// =====================================================================
import { plat, dimensions } from './referentiel-editorial.mjs';
import { STRUCTURES, MINEURS } from './capteurs.mjs';
import { neutraliserDecomptes } from './garde-publique.mjs';
import { defautsContenu } from './contributions-publiees.mjs';
import { decomposer } from './unites-information.mjs';

export const VERSION_REDACTION = 'redaction-contribution-0.1.0';
const mot = (liste) => new RegExp(`(?:^|[^a-z])(?:${liste.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})s?(?![a-z])`);
const ENFANCE = mot([...STRUCTURES, ...MINEURS, 'enfance', 'ecole', 'scolaire']);
const VIOLENCE = /\bviolen\w+|\bagress\w+|\babus\b|\bmaltrait\w+|\bviols?\b|\binceste\w*|\bpedocrimin\w+|\bpedophil\w+|\bharcel\w+|\battouche\w+|\bprotection de(?:s enfants| l'enfance)|\bparole de(?:s enfants| l'enfant)|\bsignalements?\b|\bmise en danger\b|\bvictimes?\b|\bligne d'ecoute\b|\bcellule d'ecoute\b|\bdroits? de l'enfant\b|\bsecurite des enfants\b|\bcrise du periscolaire\b|\bantecedents judiciaires\b|\bremis\w* en liberte\b|\bpresomption d'innocence\b/;
/** Ce que le relevé attribue au compte lui-même : « l'avocat annonce », « elle plaide », « il dit avoir écrit ». */
export const VOIX = /\b(?:recommande|presente|souligne|evoque|lance|met a disposition|s'interroge|annonce|appelle|demande|plaide|propose|estime|affirme|reclame|denonce|declare|indique|souhaite|dit|rappelle|participe|organise|rejoint|sera|se constitue|a participe|ont participe|a presente|cherche|veut|exige|interpelle|invite|regrette|salue)(?:nt)?\b/;
/** Lieu d'accueil, ou réponse publique : sans l'un des deux, une publication sur les violences (en famille, en ligne) sort du périmètre de SNY. */
const ACCUEIL = mot([...STRUCTURES, 'ecole', 'scolaire', 'periscolaire', 'animateur', 'animatrice', 'educateur', 'enseignant', 'centre de loisirs', 'lieu d\'accueil', 'structures qui les accueillent']);
const REPONSE = /\b(?:loi|parlement|senat|assemblee nationale|ministre|ministere|prefet|parquet\w*|mairie|maire|municipal\w*|ville de|conseil de paris|departement|observatoire|commission|judiciaires?|barreau|defenseure? des droits|ciivise|audition\w*)\b/;
/** Appels aux dons, conseils généraux, vie interne : utiles, mais sans action ni événement à documenter. */
const GENERAL = /\bdons?\b|\bsignes?\b[^.;]{0,30}\balerte|\bles signaux\b|\brecrut(?:e|ent) \b|\bfiction\b|\brecit fictif\b|\breflexes\b|\bgestes\b|\bfetes de fin d'annee\b|\bpendant les fetes\b|\bpoeme\b|\bmascotte\b/;
const CONCRET = /\brencontr\w+|\brecue?s? par\b|\breunion\b|\bun rassemblement\b|\b(?:se|sont) rassembl\w+|\bmanifest\w+|\bconvention\b|\bconstitu\w+ partie civile\b/;
/** Outil mis à disposition des familles ou des équipes, présenté d'emblée (jamais un « guide » cité au milieu d'une liste de mesures). */
const OUTIL = /\b(?:livrets?|guide|memo|court-metrage|documentaire|\w+ometre|outil (?:pedagogique|de prevention)|bande dessinee)\b/;
export const outilPresente = (texte) => OUTIL.test(plat(texte).replace(/\s*\([^)]*\)/g, '').slice(0, 170));
/** Carte, liste ou décompte d'enquêtes et de signalements : ni une parole, ni du bruit. Des établissements y sont nommés ⇒ lecture humaine, jamais un texte automatique. */
const RECENSEMENT = /\b(?:cartographi\w+|carte|recensement|recense\w*|base de donnees)\b[^.]{0,120}\b(?:enquetes?|signalements?|incidents?|suspensions?|plaintes?)\b/;
export const MOTIF_RECENSEMENT = 'recensement d’enquêtes ou de signalements dans des lieux d’accueil';
/** Action accomplie, racontée à la troisième personne : « ses interventions … ont sensibilisé », « l'association a animé ». */
const ACTION_FAITE = /\b(?:ses|leurs) (?:interventions?|ateliers?|equipes|actions?)\b[^.;]{0,220}\b(?:ont|a) (?:sensibilis|anim|form|accompagn|recu|men|soutenu|realis)\w*/;
/** Interpellation de candidats ou d'élus nationaux par un acteur de la protection de l'enfance. */
const INTERPELLATION = /\bcandidat\w* a l'(?:election )?presidentielle\b|\bpacte citoyen\b/;
const RELAIS = /\b(?:relaie|repartage|partage|reprend)(?:nt)?\b[^.;]{0,40}\b(?:article|reportage|enquete|interview|video de|dossier)\b/;
const THEMES_FORTS = new Set(['controle-encadrants', 'reforme-legislative', 'traitement-judiciaire', 'evaluation-publique']);

/** Lien avec l'objet de SNY (violences faites aux enfants dans les lieux d'accueil, et réponses à ces violences). @returns {{ pertinent:boolean, motif:string }} */
export function pertinence(texte, { referentiel, unites = [], affaires = [], acteur_suivi = false, affaire_possible = false }) {
  const t = plat(texte).replace(/\bvacances scolaires\b/g, 'vacances'), d = dimensions(texte, referentiel); // une période de l'année n'est pas un lieu d'accueil
  const lien = affaires.some((a) => a.force === 2 || /commune écrits/.test(a.motif ?? '')) ? 'affaire suivie nommée'
    : d.textes.length ? 'texte de loi suivi' : ENFANCE.test(t) && VIOLENCE.test(t) ? 'violences ou protection, et enfance'
    : ENFANCE.test(t) && d.thematiques.some((x) => THEMES_FORTS.has(x)) ? 'réponse publique concernant l’accueil des enfants'
    : acteur_suivi && ENFANCE.test(t) && outilPresente(texte) ? 'outil d’un acteur suivi, destiné aux enfants' : acteur_suivi && INTERPELLATION.test(t) ? 'interpellation publique par un acteur suivi'
    : acteur_suivi && ENFANCE.test(t) && CONCRET.test(t) ? 'action d’un acteur suivi en faveur des enfants' : acteur_suivi && ACCUEIL.test(t) && /\bmobilis\w+/.test(t) ? 'mobilisation d’un acteur suivi' : null;
  if (affaire_possible) return { pertinent: true, motif: 'affaire possible : lieu d’accueil et acte judiciaire cités' };
  if (RECENSEMENT.test(t) && ACCUEIL.test(t)) return { pertinent: true, motif: MOTIF_RECENSEMENT };
  if (!lien) return { pertinent: false, motif: 'lien non établi avec les violences faites aux enfants ou avec les réponses qui leur sont apportées' };
  const nomme = lien === 'affaire suivie nommée' || d.textes.length > 0, outil = outilPresente(texte);
  if (!nomme && !outil && !ACCUEIL.test(t) && !REPONSE.test(t) && !INTERPELLATION.test(t)) return { pertinent: false, motif: 'violences évoquées sans lieu d’accueil ni réponse publique : hors du périmètre de SNY' };
  if (!nomme && !outil && GENERAL.test(t) && !CONCRET.test(t)) return { pertinent: false, motif: 'appel aux dons, conseil général ou vie interne : aucune action ni événement à documenter' };
  if (outil && ENFANCE.test(t)) return { pertinent: true, motif: 'outil de prévention mis à disposition' };
  // La voix est cherchée dans le TEXTE, qu'il ait donné des unités ou non : sans cela, « l'association s'interroge sur les moyens » passait pour muet.
  const propre = unites.some((u) => ['ACTION_AUTEUR', 'ANNONCE_EVENEMENT', 'DECLARATION'].includes(u.type)) || VOIX.test(t.replace(RELAIS, ' ')) || ACTION_FAITE.test(t) || INTERPELLATION.test(t);
  if (RELAIS.test(t) && !unites.some((u) => ['ACTION_AUTEUR', 'ANNONCE_EVENEMENT', 'DECLARATION'].includes(u.type))) return { pertinent: false, motif: 'simple relais d’un article : il relève de la veille presse' };
  if (!propre && !unites.some((u) => ['PISTE_JUDICIAIRE', 'INFORMATION_INSTITUTION'].includes(u.type))) return { pertinent: false, motif: d.textes.length ? 'rapporte une étape de la loi, sans parole propre : elle relève du suivi législatif' : 'ni action, ni annonce, ni prise de position identifiable' };
  return { pertinent: true, motif: lien };
}

/** « de » + nom, avec élision et contraction : « d'Emmanuel Grégoire », « du Collectif … », « de @compte ». */
export const deNom = (n) => (/^(?:Collectif|Mouvement|Centre|Conseil|Comité)\b/.test(n) ? 'du ' + n : /^(?:Association|Union|[AEÉIOUHaeéiouh])/.test(n) ? 'd’' + n : 'de ' + n);
const avecArticle = (n) => (/^(?:Collectif|Mouvement|Centre|Conseil|Comité)\b/.test(n) ? 'le ' + n : n.startsWith('@') ? 'le compte ' + n : n);
const majuscule = (s) => s.charAt(0).toLocaleUpperCase('fr') + s.slice(1);
const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const dateLongue = (d) => { const [a, m, j] = d.split('-').map(Number); return `${j === 1 ? '1er' : j} ${MOIS[m - 1]} ${a}`; };
const EVENEMENTS = [['rassemblement', 'un rassemblement'], ['manifestation', 'une manifestation'], ['marche', 'une marche'], ['reunion', 'une réunion'], ['conference', 'une conférence'], ['webinaire', 'un webinaire'], ['operation', 'une opération'], ['debat', 'un débat'], ['greve', 'une grève'], ['colloque', 'un colloque'], ['petition', 'une pétition']];
const TEMOIGNAGE = /\btemoign(?:e|ent|age|ages)\b|\b(?:mon|ma|sa|son) (?:fils|fille)\b|\bmere d'une? victime\b|\bsurvivante?s?\b|\brecit d(?:e|'une?)\b/;
const ACCUSATION = /\baccus(?:e|ent|ant)\b|\bmet(?:tent)? en cause\b|\bcomplici\w+|\bcouvert(?:s|es)? (?:par|des)\b|\bomerta\b/;
const JUDICIAIRE = /\bdevr\w+ repondre\b|\bpoursuivi\w*\b|\bmis(?:e|es)? en examen\b|\bcondamn\w+|\b(?:etre|sera|seront|ete|est|sont) juge(?:e|es|s)?\b|\bremis\w* en liberte\b|\bplaintes? pour\b/;
const ORPHELIN = /\b(?:cette (?:decision|affaire|procedure)|ces (?:faits|decisions)|ce (?:proces|dossier|combat)|ces (?:moyens|demarches))\b/;
const PROJET = /\b(?:projets?|creer|creation|lancer|lancement|mettre en place|souhaite\w*|veut|veulent|voudrai\w+|entend(?:ent)?|envisage\w*)\b/;
const OBJETS_PROJET = [['observatoire', 'd’observatoire'], ['association', 'd’association'], ['commission', 'de commission'], ['plateforme', 'de plateforme'], ['livre', 'de livre'], ['guide', 'de guide'], ['formation', 'de formation'], ['fonds', 'de fonds']];

/** Lieux et objets d'un titre : seulement des mots présents dans le texte. */
function titreEtCategorie(t, { types, evenement_le, nom, institutionnel, nomme, outil }) {
  const ev = EVENEMENTS.find(([m]) => new RegExp(`\\b${m}s?\\b`).test(t)); const quand = evenement_le ? ` du ${dateLongue(evenement_le)}` : '';
  if (institutionnel) return { titre: `${/\bplaid\w+|\bpropos\w+/.test(t) ? 'Proposition' : /\bdemand\w+/.test(t) ? 'Demande' : 'Déclaration'} ${deNom(nom)}`, categorie: 'REPONSE_INSTITUTIONNELLE' };
  if (outil) return { titre: `Outil de prévention présenté par ${nom}`, categorie: 'PREVENTION' };
  if (/\bsaisi\w*\b[^.]{0,60}\bconseil constitutionnel\b/.test(t)) return { titre: 'Appel à saisir le Conseil constitutionnel', categorie: 'MOBILISATION' };
  if (types.has('ANNONCE_EVENEMENT') && ev) {
    const appel = /\bappel\w*|\brejoi\w+|\bmobilis\w+/.test(t);
    return { titre: appel && nomme ? `Appel à rejoindre l’${nomme}${quand}` : `${appel ? 'Appel à ' : 'Annonce d’'}${ev[1]}${quand}`, categorie: ['reunion', 'conference', 'webinaire', 'debat', 'colloque'].includes(ev[0]) ? 'PREVENTION' : 'MOBILISATION' };
  }
  if (/\b(?:(?:se|s'est|s'etait) constitue\w*|sera|est) partie civile\b|\b(?:depos\w+|porte|rejoi\w+)\b[^.;]{0,50}\bplainte\b/.test(t) && !/\bpreparation au depot\b/.test(t)) return { titre: `Constitution de partie civile ou plainte annoncée par ${nom}`, categorie: 'DEMARCHE' };
  const p = PROJET.test(t) && OBJETS_PROJET.find(([m]) => new RegExp(`\\b(?:creer|creation|lancer|lancement|projets?|mettre en place|porter)\\b[^.;]{0,80}\\b${m}`).test(t));
  if (p) return { titre: `Projet ${p[1]} annoncé par ${nom}`, categorie: 'PROJET' };
  if (/\bparticip\w+/.test(t) && types.has('ACTION_AUTEUR') && !/\batelier|\bformation du\b/.test(t)) { const q = ['observatoire', 'reunion', 'conference', 'debat', 'audition'].find((m) => t.includes(m)); return { titre: `Participation déclarée ${deNom(nom)}${q ? ' à ' + { observatoire: 'un observatoire', reunion: 'une réunion', conference: 'une conférence', debat: 'un débat', audition: 'une audition' }[q] : ''}`, categorie: 'DEMARCHE' }; }
  if (/\bpetition\b/.test(t)) return { titre: `Pétition relayée par ${nom}`, categorie: 'MOBILISATION' };
  if (types.has('ACTION_AUTEUR') && /\bprevention\b|\bguide\b|\bformation\b|\bsensibilis\w+|\batelier/.test(types.has('ACTION_AUTEUR') ? t : '')) return { titre: `Action de prévention ${deNom(nom)}`, categorie: 'PREVENTION' };
  if (/\bmobilisations?\b|\bse mobilis\w+|\bcollectifs\b[^.;]{0,40}\bmobilises\b|\bun rassemblement\b/.test(t)) return { titre: `Mobilisation ${deNom(nom)}`, categorie: 'MOBILISATION' };
  if (types.has('ACTION_AUTEUR')) return { titre: `Démarche ${deNom(nom)}`, categorie: 'DEMARCHE' };
  return { titre: `Prise de position ${deNom(nom)}`, categorie: 'PRISE_DE_PAROLE' };
}

/**
 * @param {{ synthese:string, compte?:string|null, nom:string, publie_le:string, url:string, identite_verifiee?:boolean, original?:string|null, institutionnel?:boolean }} p
 *   `synthese` : relevé neutre à la troisième personne (Muse). `original` : texte lu à la source ; les dates du relevé y sont recherchées.
 * @returns {{ contenu:object|null, refus:string[], sensible:string|null, incertitudes:string[] }}
 */
export function rediger(q) {
  const p = { ...q, publie_le: String(q.publie_le ?? '').slice(0, 10) }; // une date avec heure reste une date
  const incertitudes = []; let sensible = null;
  let s = String(p.synthese ?? '').replace(/\s*\((?:[^()]*\b(?:légende|image|vidéo|visuel|transcription|audio)\b[^()]*)\)/giu, '').replace(/\s+/g, ' ').trim();
  // Une note de collecte (« ajout demandé par… ») n'est pas une parole de l'acteur : elle ne sort jamais du relevé.
  s = s.split(/(?<=[.!?])\s+(?=[\p{Lu}@«])/u).filter((x) => !/^(?:ajout\w*|note|releve|collecte|complement)\b/.test(plat(x)) || (p.compte && x.includes('@' + p.compte))).join(' ').trim();
  if (!s) return { contenu: null, refus: ['aucun texte exploitable'], sensible, incertitudes };
  if (p.compte) s = s.replace(new RegExp(`@${echapper(p.compte)}\\b`, 'gi'), avecArticle(p.nom));
  // Légende brute (première personne) : la publier « selon X » lui ferait dire « nous ». Seul un relevé à la troisième personne est repris.
  if (/\b(?:nous|notre|nos|je|j'|mon|ma|mes)\b/.test(plat(s.replace(/«[^»]*»/g, ' ')))) return { contenu: null, refus: ['légende brute, à la première personne : texte à rédiger'], sensible, incertitudes };
  // Clause par clause : ce qui relève de la justice et des tiers sort du texte ; ce que l'acteur dit de lui-même reste.
  const gardees = [], types = new Set(); let retirees = 0;
  for (const brute of s.split(/(?<=[.!?])\s+(?=[\p{Lu}@«])|\s*;\s+/u)) {
    // « … réclame des cloisons, en citant une quinzaine de plaintes » : l'incise judiciaire tombe, la demande reste.
    const coupee = brute.replace(/,\s+(?:en (?:citant|évoquant|rappelant|mentionnant)|après|à la suite)\s[^.;]*$/u, ''); const c = coupee !== brute && JUDICIAIRE.test(plat(brute)) && !JUDICIAIRE.test(plat(coupee)) ? (retirees++, coupee) : brute;
    const u = decomposer({ texte: c, publie_le: p.publie_le, auteur: p.nom, original_lu: true, identite_verifiee: true }); const ty = new Set(u.map((x) => x.type));
    const t = plat(c);
    const propre = ty.has('ACTION_AUTEUR') || (/\b(?:il|elle|ils|elles|l'association|le collectif|le mouvement|l'avocate?|le compte|la mobilisation)\b/.test(t) && VOIX.test(t));
    if (ty.has('PISTE_JUDICIAIRE') && !propre) { retirees++; continue; }
    if (JUDICIAIRE.test(t)) { retirees++; continue; }
    if (TEMOIGNAGE.test(t)) sensible ??= 'témoignage : revue humaine renforcée';
    if (ACCUSATION.test(t)) sensible ??= 'mise en cause d’un tiers : revue humaine renforcée';
    for (const x of ty) types.add(x); gardees.push(c.trim().replace(/[.;]$/, ''));
  }
  if (retirees) incertitudes.push('un passage sur une procédure ou des faits reprochés a été retiré : il relève de la presse et de Discovery');
  if (!gardees.length) return { contenu: null, refus: ['seule une procédure est évoquée : elle relève de la presse et de Discovery'], sensible, incertitudes };
  let texte = gardees.map(majuscule).join('. ') + '.';
  if (!plat(texte.slice(0, 160)).includes(plat(p.nom))) texte = /^(?:Il|Elle|L['’](?:association|avocate?)|Le (?:collectif|mouvement|compte))\s/.test(texte) ? majuscule(avecArticle(p.nom)) + texte.replace(/^(?:Il|Elle|L['’]\S+|Le \S+)/, '') : `Selon ${avecArticle(p.nom)}, ${texte.charAt(0).toLocaleLowerCase('fr')}${texte.slice(1)}`;
  const neutre = neutraliserDecomptes(texte).replace(/\bplus de (?=plusieurs\b)/g, '').replace(/\b(?:plusieurs\s+){2,}/g, 'plusieurs '); if (neutre !== texte) incertitudes.push('un nombre d’enfants a été retiré'); texte = neutre;
  const unites = decomposer({ texte, publie_le: p.publie_le, auteur: p.nom, original_lu: true, identite_verifiee: true });
  const ev = unites.filter((u) => ['ANNONCE_EVENEMENT', 'ACTION_AUTEUR'].includes(u.type)).flatMap((u) => u.dates_evenement);
  // Plusieurs dates : la dernière est l'événement annoncé si elle suit la publication ; sinon la plus proche avant elle.
  const evenement_le = ev.filter((d) => d >= p.publie_le).sort()[0] ?? ev.sort().at(-1) ?? null;
  const t = plat(texte); const { titre, categorie } = titreEtCategorie(t, { types, evenement_le, nom: p.nom, institutionnel: p.institutionnel, outil: outilPresente(p.synthese), nomme: (/«\s*Op[ée]ration[^»]{2,40}»/u.exec(texte) ?? [])[0] });
  const annonce = types.has('ANNONCE_EVENEMENT') || categorie === 'PROJET' || /^Appel|^Constitution/.test(titre);
  const qualification = annonce && !(evenement_le && evenement_le < p.publie_le) ? 'ANNONCE' : types.has('ACTION_AUTEUR') ? 'DECLARE' : 'POSITION';
  const contenu = { titre, categorie, qualification, acteur: { nom: p.nom }, evenement_le, publie_le: p.publie_le, texte, precisions: [], sources: [{ media: `Instagram — ${p.nom}`, url: p.url, publie_le: p.publie_le, nature: 'acteur', ...(p.compte ? { compte: p.compte.toLowerCase() } : {}) }],
    ...(p.institutionnel && /^Proposition/.test(titre) ? { nature_debat: 'proposition' } : {}) };
  if (types.has('INFORMATION_INSTITUTION') && !p.institutionnel) incertitudes.push('ce que l’acteur dit d’une institution n’établit ni sa décision, ni sa mise en œuvre');
  if (p.original) {
    const o = plat(p.original); const absentes = unites.flatMap((u) => u.dates_evenement).filter((d) => { const [, m, j] = d.split('-').map(Number); return !new RegExp(`\\b${j}(?:er)?\\s*(?:${plat(MOIS[m - 1])}|[/.-]\\s*0?${m}\\b)`).test(o); });
    if (absentes.length) incertitudes.push(`date non retrouvée dans la légende d’origine : ${[...new Set(absentes)].map(dateLongue).join(', ')} (peut figurer sur l’image)`);
  } else incertitudes.push('texte établi d’après le relevé de Muse : ouvrir l’original avant de valider');
  if (!p.identite_verifiee) incertitudes.unshift('identité du compte non vérifiée au registre des acteurs');
  return { contenu, refus: [...defautsContenu(contenu), ...(retirees && ORPHELIN.test(t) ? ['le texte renvoie à un passage retiré (« cette décision », « cette affaire »)'] : [])], sensible, incertitudes };
}
