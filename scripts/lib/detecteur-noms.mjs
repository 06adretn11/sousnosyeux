// =====================================================================
// scripts/lib/detecteur-noms.mjs — DÉTECTEUR DE NOMS DE PERSONNES (30/12/2026, décision d'Adrien : « GO pour préparer une PR séparée »).
//
// Heuristique STRUCTURELLE, PURE, sans aucune liste de noms de personnes : majuscules, civilités, initiales, particules ; exclusions construites à partir
// des données du dépôt (médias, communes, établissements, organismes, locuteurs à fonction publique) et de dénominations génériques (école X, rue X, loi X…).
// Issu de l'expérience hors production du 30/12 (sny-scratch-mse/noms, v2), avec la doctrine du même jour :
//   « La qualité de porte-parole ne constitue plus, à elle seule, une justification suffisante pour conserver une identité. »
//   → porte-parole, responsable, président·e, fondateur·rice d'un collectif ou d'une association : classe ASSOCIATIF, ALERTE (plus d'exclusion d'office).
//   → restent exclus : fonctions publiques élues ou nommées, avocats, magistrats, procureurs, journalistes (et les experts nommés Dr / Pr).
//
// Deux niveaux :
//   forte  : civilité + nom ; prénom + initiale ; Prénom Nom associé à un rôle de particulier (mis en cause, personnel, parent, victime, enfant, témoin…).
//   revue  : autre Prénom Nom non exclu (sans rôle, ou rôle associatif).
// Ce détecteur N'EST PAS une garantie d'anonymisation : un nom de famille seul, un prénom seul, un prénom + initiale sans point, une adresse d'article
// ne sont pas vus. Il signale ; l'humain décide.
//
// Confidentialité : les résultats publics ne portent JAMAIS la valeur détectée — seulement sa position, sa classe, son niveau et un motif masqué (« P*** N*** »).
// =====================================================================

export const DETECTEUR_NOMS_VERSION = 'noms-1.1.0';
export const CODE_NOM_POSSIBLE = 'NOM_POSSIBLE';

export const plat = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
/** Masque : chaque mot à majuscule → initiale + *** ; le reste (particules, civilité) est conservé. */
export const masquer = (s) => String(s).replace(/\p{Lu}[\p{L}'’]*/gu, (m) => m[0] + '***');

// --- jetons -----------------------------------------------------------
const L = "\\p{Ll}'’";
const MOT_CAP = `\\p{Lu}\\p{Ll}[${L}]*`;
const LIAISONS = "(?:de|du|des|la|le|les|sur|sous|en|lès|lez|et|aux|au|d['’]\\p{Lu}[" + L + "]+|l['’]\\p{Lu}[" + L + "]+)";
const TOKEN = `(?:${MOT_CAP}(?:-(?:${MOT_CAP}|${LIAISONS}))*|\\p{Lu}{3,})`;
// (31/12) Particules multiples (« de la », « van der », « de l' ») et « D' » majuscule : sans cela « M. de la X » ou « Prénom van der X » n'étaient pas vus.
const PARTICULE = "(?:(?:de|du|des|van|von|der|den|ter|ten|ben|bin|ibn|el|al|di|da|dos|das|del|della|y)[ \\t\\u00a0]+(?:(?:la|le|der|den|los|las)[ \\t\\u00a0]+)?(?:[dl]['’])?|[dD]['’])";
const CIVILITE = "(?:M\\.|MM\\.|Mme|Mmes|Mlle|Monsieur|Madame|Mademoiselle)";
const AVOCAT = "(?:Me|Maître|Maitre|Mes)";
const EXPERT = "(?:Dr|Docteur|Pr|Professeur)\\.?";
const INITIALE = "\\p{Lu}\\.(?:-\\p{Lu}\\.)?";
const SP = '[ \\t\\u00a0]+';   // jamais de saut de ligne : les segments X sont séparés par des \n (« Jugement \n Selon Média » n'est pas un nom)

// Formes (ordre = priorité) ; groupe 1 = préfixe éventuel, groupe 2 = le nom
const FORMES = [
  ['avocat', new RegExp(`(?<![\\p{L}])(${AVOCAT})${SP}((?:${PARTICULE})?${TOKEN}(?:${SP}(?:${PARTICULE})?${TOKEN})*)`, 'gu')],
  ['expert', new RegExp(`(?<![\\p{L}])(${EXPERT})${SP}((?:${PARTICULE})?${TOKEN}(?:${SP}(?:${PARTICULE})?${TOKEN})*)`, 'gu')],
  ['civilite', new RegExp(`(?<![\\p{L}])(${CIVILITE})${SP}((?:${PARTICULE})?${TOKEN}(?:${SP}(?:${PARTICULE})?${TOKEN})*)`, 'gu')],
  ['prenom_initiale', new RegExp(`(?<![\\p{L}])()(${TOKEN}${SP}\\p{Lu}(?:\\.|…)(?:[ \\t\\u00a0]*-?\\p{Lu}\\.)?)(?![\\p{L}])`, 'gu')],
  ['initiale_nom', new RegExp(`(?<![\\p{L}.])()(${INITIALE}${SP}(?:${PARTICULE})?${TOKEN})`, 'gu')],
  ['prenom_nom', new RegExp(`(?<![\\p{L}])()(${TOKEN}(?:${SP}(?:${PARTICULE})?${TOKEN}){1,3})`, 'gu')],
];

// --- lexiques génériques (aucun nom de personne) -------------------------
const INSTITUTIONNEL = new Set(plat(`École Ecole Collège Lycée Crèche Maternelle Élémentaire Primaire Groupe Scolaire Institution Institut Centre Foyer Résidence
  Rue Avenue Boulevard Bd Place Quai Allée Impasse Chemin Square Parc Cours Route Faubourg Passage Villa Cité Rond-Point Pont Porte Gare Stade Gymnase Salle Hôtel Palais Maison Halle Marché
  Tribunal Cour Conseil Ministère Ministre Préfecture Préfet Rectorat Académie Parquet Police Gendarmerie Brigade Office Département Région Mairie Ville Commune Métropole Agglomération Communauté
  Assemblée Sénat Gouvernement État Etat République Nation Nationale National Général Générale Départemental Départementale Municipal Municipale Régional Régionale Constitutionnel Constitution Défenseur Défenseure Droits Enfance Enfant Enfants Protection Justice Éducation Education Santé Solidarités Famille Familles
  Diocèse Conseils Conseiller Conseillère Conseillers Député Députée Sénateur Sénatrice Maire Adjoint Adjointe Président Présidente Œuvre Oeuvre Ligue Secours Aide Accueil Société Parents Élèves Eleves Émission Programme Dispositif Brigades Recherches Inspection Direction Délégation Fédération Union Association Collectif Syndicat Fondation Comité Commission Observatoire Haut Haute Hauts Hautes Commissaire Commissariat Haut-Commissariat
  Loi Code Pénal Civil Décret Circulaire Plan Charte Rapport Pacte Grenelle Assises Projet Proposition
  Saint Sainte Saints St Ste Notre-Dame Notre Dame Nord Sud Est Ouest Île Ile Val Mont Lac Bois Côte Côtes Basse Bas Grand Grande Petit Petite Vieux Nouvelle Nouveau Pays Bassin Vallée Plaine
  Janvier Février Mars Avril Mai Juin Juillet Août Septembre Octobre Novembre Décembre Lundi Mardi Mercredi Jeudi Vendredi Samedi Dimanche Toussaint Noël Pâques
  France Français Française Européenne Europe Internet Facebook Instagram Twitter X Telegram TikTok YouTube Google Bing Snapchat WhatsApp
  Agence Presse Radio Télévision Télévisions Info Actu Selon Pour Dans Après Avant Depuis Lors Mais Le La Les Un Une Des Ce Cette Ces Son Sa Ses Leur Leurs Il Elle Ils Elles On Nous Vous Je Tu Aucun Aucune Toute Tout Tous Chaque Plusieurs Entre Sur Sous Par Avec Sans Contre Vers Chez Ni Et Ou Si Quand Alors Ainsi Enfin Puis Aussi Encore Déjà Comme Où Dont Qui Que Quoi Pourquoi Comment Combien
  Fiche Carte Source Sources Média Médias Journal Presse Communiqué Information Informations Paroles Réactions Déroulé Repères Situation Mise Mises Mis Audience Procès Jugement Appel Décision Enquête Plainte Garde Vue Classement Relaxe Condamnation Condamné Prévenu
  Sous Yeux Sousnosyeux Ours Service Services Local Locale Judiciaire Judiciaires Procureur Procureure Procureurs Substitut Juge Juges Avocat Avocate Bâtonnier`).split(' ').filter(Boolean));
const TETE_DENOMINATION = /(?:^|[^\p{L}])(?:[ée]cole|coll[èe]ge|lyc[ée]e|cr[èe]che|maternelle|[ée]l[ée]mentaire|groupe scolaire|institution|institut|centre|foyer|r[ée]sidence|internat|accueil de loisirs|centre de loisirs|rue|avenue|boulevard|place|quai|all[ée]e|impasse|chemin|square|parc|cours|route|esplanade|promenade|stade|gymnase|salle|h[ôo]pital|clinique|piscine|m[ée]diath[èe]que|biblioth[èe]que|loi|lois|amendement|d[ée]cret|circulaire|rapport|plan|prix|fondation|association|collectif|club|[ée]glise|paroisse|cath[ée]drale|campus|universit[ée]|lyc[ée]e professionnel|ehpad|ime|itep|mecs|pouponni[èe]re|cit[ée] scolaire|ensemble scolaire|p[ôo]le|tribunal|cour|juridiction|maison|[ée]mission|soci[ée]t[ée]|radio|cha[iî]ne|magazine|programme|dispositif|op[ée]ration|label|campagne|brigade|cat[ée]gorie|commission|ligue|f[ée]d[ée]ration|union|syndicat|carte)s?\s+(?:(?:de|du|des|d['’]|la|le|les|l['’])\s*)?(?:(?:priv[ée]e?|publique?|maternelle|[ée]l[ée]mentaire|primaire|municipale?|catholique|sous contrat|hors contrat|national(?:e)?|d[ée]partementale?)\s+)*$/iu;

// Indices de rôle, testés sur le texte aplati (sans accents). PUBLIC = fonctions publiques élues ou nommées, justice, presse, experts.
// (30/12) Retirés de PUBLIC : porte-parole, responsable, fondateur, militant, délégué, syndicaliste, secrétaire général — désormais ASSOCIATIF (alerte).
const PUBLIC = /(?:^|[^a-z])(zpublicz|avocate?s?|batonnier|procureure?s?|substitute?|juges?|magistrate?s?|presidente?s?|maire|maires|adjointe?s?|edile|elue?s?|conseill(?:er|ere)s?|deputee?s?|senat(?:eur|rice)s?|ministres?|secretaire d'etat|prefete?s?|recteur|rectrice|dasen|directeur academique|directrice academique|inspect(?:eur|rice)s? d'academie|directeur de cabinet|directrice de cabinet|directeur general|directrice generale|journalistes?|reporters?|correspondante?s?|chroniqueu(?:r|se)s?|redact(?:eur|rice)s?|editorialistes?|presentat(?:eur|rice)s?|ecrivaine?s?|auteure?s? (?:du|de|d')|essayiste|chercheu(?:r|se)s?|sociologues?|historien(?:ne)?s?|psychiatres?|pedopsychiatres?|psychologues?|expert(?:e)?s?|defenseure?s? des (?:droits|enfants)|haut-commissaire|commissaire|colonel|commandant|capitaine|lieutenant|candidate?s?|presidee? par|chef d.etablissement|chef de l.etablissement|proviseure?s?|principale?s? du college|invitee? de|eveque|vicaires?(?: generale?)?|chanoine|aumonier|cure|pretre|premier ministre|premiere ministre|vice-presidente?)(?![a-z])/;
const PRIVE = /(?:^|[^a-z])(animat(?:eur|rice)s?|enseignante?s?|institut(?:eur|rice)s?|professeure? des ecoles|atsem|aesh|auxiliaire|puericultrice|assistante? maternelle|nounou|educat(?:eur|rice)s?|surveillante?s?|directeur d'ecole|directrice d'ecole|directeur de (?:la|l')? ?(?:creche|ecole|centre|structure)|directrice de (?:la|l')? ?(?:creche|ecole|centre|structure)|mise? en cause|prevenue?s?|accusee?s?|suspecte?s?|mise? en examen|condamnee?s?|agresseur|victimes?|mere|meres|pere|peres|parents?|maman|papa|fils|fille|fillette|garcon|enfant|eleve|grand-mere|grand-pere|oncle|tante|frere|soeur|cousine?|temoins?|voisine?s?|plaignante?s?|famille|beau-pere|belle-mere|compagnon|compagne|epouse?|mari|conjointe?|salariee?|employee?|stagiaire|benevole|cuisini(?:er|ere)|agent d'entretien|chauffeur|moniteur|monitrice|entraineu(?:r|se)|coach|pretre accuse)(?![a-z])/;
const ASSOC = /(?:^|[^a-z])(zassocz)(?![a-z])/;
// Rôle associatif (porte-parole, présidente du collectif…) → jeton neutre « zassocz » AVANT les tests PUBLIC / PRIVE.
const ROLE_ASSOC = "(?:co-?)?(?:vice-)?(?:presidente?|fondat(?:eur|rice)|responsable|militante?|benevole|membre|secretaire(?: generale?)?|tresoriere?|deleguee?|representante?|animat(?:eur|rice)|coordinat(?:eur|rice)|porte-parole)s?";
const OBJET_ASSOC = "(?:association|asso|collectif|amicale|federation|syndicat|comite|ligue|fcpe|peep|fondation|ong|reseau|groupe|parents d'eleves)";
const RE_ASSOC_PHRASE = new RegExp(`(^|[^a-z])${ROLE_ASSOC}\\s+(?:(?:de|du|des|d')\\s*(?:l'|la |le |les )?)?(?:[a-z'-]+\\s+){0,2}?${OBJET_ASSOC}(?![a-z])`, 'g');
const INSTIT_PP = "(?:gouvernement|ministere|ministre|parquet|procureur|prefecture|prefet|mairie|maire|ville|police|gendarmerie|rectorat|academie|diocese|eveque|eglise|elysee|departement|region|tribunal|cour|education|conference des eveques)";
const RE_PORTE_PAROLE_NU = new RegExp(`(^|[^a-z])porte-parole(?!\\s+(?:de |du |des |d')?\\s*(?:l'|la |le |les )?${INSTIT_PP})`, 'g');
const RE_SYNDICALISTE = /(^|[^a-z])syndicalistes?(?![a-z])/g;
const assocNorm = (s) => s.replace(RE_ASSOC_PHRASE, '$1 zassocz ').replace(RE_PORTE_PAROLE_NU, '$1 zassocz ').replace(RE_SYNDICALISTE, '$1 zassocz ').replace(/(^|[^a-z])porte-parole(?![a-z])/g, '$1 zpublicz ');   // porte-parole d'une institution (ville, parquet, gouvernement…) : fonction publique
const FONCTION_APRES = /^\s*(?:,|\(|–|—)\s*(?:(?:le|la|l'|un|une|son|sa|leur|notre)\s*)?(?:nouvel(?:le)?\s+|ancien(?:ne)?\s+|ex-)?((?:[a-z0-9'-]+\s+){0,6}?[a-z0-9'-]+)\s*(?:,|\)|\.|;|–|—|$)/;

/** Une désignation (acteur + qualité) est-elle une fonction publique exclue ? (sert au registre des locuteurs publics du dépôt) */
export function qualitePublique(texte) {
  const p = assocNorm(plat(texte));
  return /(?:^|[^a-z])(?:me|maitre)\s/.test(p) || (PUBLIC.test(p) && !ASSOC.test(p));
}

export const CLASSES_ALERTE = Object.freeze(['SENSIBLE', 'INDETERMINE', 'ASSOCIATIF']);
const niveauDe = (classe, forme) => (!CLASSES_ALERTE.includes(classe) ? null : classe === 'SENSIBLE' || forme === 'civilite' || forme === 'prenom_initiale' ? 'forte' : 'revue');

// ---------------------------------------------------------------------
// CONTEXTE : registres construits à partir des données du dépôt (PURE : reçoit les objets déjà lus).
// ---------------------------------------------------------------------
const CAPSEQ = /\p{Lu}[\p{L}'’-]+(?:\s+(?:(?:de|du|des|van|von|ben|el|le|la)\s+|d['’])?\p{Lu}[\p{L}'’-]+)+/gu;
const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/**
 * @param {{documents?:object[], cases?:object[], organismes?:object[], alias?:object}} donnees
 *   documents : JSON publics (fiches, hubs, pages éditoriales, événements) ; cases : data/cases.json → cases ; organismes : associations-watchlist → organismes.
 */
export function construireContexte({ documents = [], cases = [], organismes: orgs = [], alias = null } = {}) {
  const medias = new Set(), lieux = new Set(), lieuxJetons = new Set(), etablissements = new Set(), organismes = new Set(), publics = new Set(), publicsNoms = new Set(), publicsPrenoms = new Set();
  const vocab = new Map(), domaines = new Set();
  const ajoutePublic = (acteur) => {
    for (const m of String(acteur ?? '').replace(/^(?:Me|Maître|M\.|Mme)\s+/u, '').match(CAPSEQ) || []) {
      const p = plat(m); publics.add(p); const j = p.split(' '); publicsPrenoms.add(j[0]); publicsNoms.add(j[j.length - 1]);
    }
  };
  const walk = (o, cle) => {
    if (typeof o === 'string') {
      if (cle === 'media' && o.length < 60) medias.add(plat(o));
      if (cle === 'etablissement') etablissements.add(plat(o));
      if (cle === 'url' || cle === 'href') { const d = (o.toLowerCase().match(/^https?:\/\/([^/]+)/) || [])[1]; if (d) domaines.add(d.replace(/^www\./, '')); return; }
      for (const m of o.matchAll(/(?<=[\p{Ll},;:)»]\s)[\p{Ll}][\p{Ll}'’-]+/gu)) { const k = plat(m[0]); vocab.set(k, (vocab.get(k) ?? 0) + 1); }
      return;
    }
    if (Array.isArray(o)) return o.forEach((x) => walk(x, cle));
    if (o && typeof o === 'object') {
      if (typeof o.acteur === 'string' && qualitePublique(`${o.acteur} ${o.qualite ?? ''}`)) ajoutePublic(o.acteur);
      if (typeof o.nom === 'string' && typeof o.fonction === 'string' && qualitePublique(o.fonction)) ajoutePublic(o.nom);
      if (typeof o.nom === 'string' && (o.categorie || o.type || o.presentation)) organismes.add(plat(o.nom));
      for (const [k, v] of Object.entries(o)) walk(v, k);
    }
  };
  for (const d of documents) walk(d, '');
  for (const c of cases) {
    for (const x of [c.commune, c.departement]) if (x) { lieux.add(plat(x)); for (const p of plat(x).split(/[\s/]+/)) if (p.length > 2) lieuxJetons.add(p); }
    if (c.etablissement) etablissements.add(plat(c.etablissement));
    for (const e of c.etablissements || []) if (e?.etablissement) etablissements.add(plat(e.etablissement));
    for (const s of c.sources || []) if (s?.media && s.media.length < 60) medias.add(plat(s.media));
  }
  for (const o of orgs) { if (o?.nom) organismes.add(plat(o.nom)); for (const a of o?.alias || []) organismes.add(plat(a)); }
  if (alias && typeof alias === 'object') JSON.stringify(alias, (k, v) => { if (typeof v === 'string' && k !== 'url') etablissements.add(plat(v)); return v; });
  for (const s of [medias, etablissements, organismes, lieux]) { s.delete(''); for (const x of [...s]) if (x.length <= 3) s.delete(x); }
  const cpt = new Map(); for (const m of medias) { const p = m.split(/[\s(]+/)[0]; cpt.set(p, (cpt.get(p) ?? 0) + 1); }
  const prefixesMedias = new Set([...cpt].filter(([p, k]) => k >= 3 && p.length >= 3 && !['les', 'la', 'le', "l'", 'paris', 'france'].includes(p)).map(([p]) => p));
  const listeMedias = [...medias].filter((g) => g !== 'elle');
  const mediasApresRe = listeMedias.length ? new RegExp(`^\\s*(?:,\\s*)?(?:\\(|(?:journaliste\\s+)?(?:de|du|d'|pour|a|au|dans|chez|sur)\\s)\\s*(?:${listeMedias.map(echapper).join('|')})(?![a-z0-9])`) : null;
  return { medias, lieux, lieuxJetons, etablissements, organismes, publics, publicsNoms, publicsPrenoms, vocab, prefixesMedias, domaines, mediasApresRe,
    _listes: { medias: listeMedias, etablissements: [...etablissements], organismes: [...organismes], lieux: [...lieux], domaines: [...domaines] } };
}

const elid = (s) => s.replace(/([ld])'/g, '$1 ').replace(/\s+/g, ' ');
const dansListe = (liste, n) => !!liste && liste.some((g) => g === n || elid(` ${g} `).includes(elid(` ${n} `)) || (n.length > 6 && g.split(' ').length >= 2 && elid(` ${n} `).includes(elid(` ${g} `))));
const enRegistre = (n, ctx) => dansListe(ctx._listes?.medias, n) || dansListe(ctx._listes?.organismes, n) || dansListe(ctx._listes?.etablissements, n);
function debutPhrase(t, i) {
  const avant = t.slice(Math.max(0, i - 4), i);
  return i === 0 || /(?:^|[.!?«"“:;\n(—–-])\s*$/.test(avant) || /^\s*$/.test(t.slice(0, i));
}

// ---------------------------------------------------------------------
// DÉTECTION (interne : porte la valeur ; jamais exportée telle quelle)
// ---------------------------------------------------------------------
function detecterInterne(texte, ctx) {
  const t = String(texte ?? '');
  if (!/\p{Lu}/u.test(t)) return [];
  const mots = t.split(/\s+/).filter((w) => /\p{L}/u.test(w));
  if (mots.length >= 3 && mots.filter((w) => /^\p{Lu}/u.test(w)).length / mots.length >= 0.8) return []; // intertitre en casse de titre
  const pris = [], res = [];
  const chevauche = (a, b) => pris.some(([x, y]) => a < y && b > x);
  for (const [forme, re] of FORMES) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(t))) {
      let debut = m.index + m[0].length - m[2].length;
      let nom = m[2];
      const prefixe = m[1] || '';
      let debutTotal = m.index;
      const debutBrut = debut;
      // début de phrase : un premier mot courant (en minuscule ailleurs dans le corpus) ou institutionnel n'est pas un prénom
      if ((forme === 'prenom_nom' || forme === 'prenom_initiale') && !enRegistre(plat(m[2]), ctx)) {
        const jet = nom.split(/\s+/);
        let k = 0;
        while (k < jet.length) {
          const w = jet[k];
          // (31/12) un sigle de tête suivi d'au moins deux mots (« L'ATSEM Prénom Nom ») est un titre, pas le nom : il reste dans le contexte du rôle
          const courant = INSTITUTIONNEL.has(plat(w)) || (debutPhrase(t, debut) && (ctx.vocab?.get(plat(w)) ?? 0) >= 3) || (/^\p{Lu}{2,}$/u.test(w) && k < jet.length - 2);
          if (!courant) break;
          debut += w.length + (t.slice(debut + w.length).match(/^\s+/)?.[0].length ?? 0);
          k++;
        }
        nom = jet.slice(k).join(' ');
        debutTotal = debut;
        if (!nom) continue;
        if (forme === 'prenom_nom' && nom.split(/\s+/).filter((w) => /^(?:[dDlL]['’])?\p{Lu}/u.test(w)).length < 2) continue;
        if (forme === 'prenom_initiale' && !/\p{Lu}(?:\.|…)/u.test(nom.split(/\s+/).slice(1).join(' '))) continue;
        nom = nom.replace(/\s+$/, '');
      }
      const fin = debut + nom.length;
      if (chevauche(debutTotal, fin)) continue;
      pris.push([debutTotal, fin]);
      res.push(classer({ t, debut: debutTotal, debutBrut, fin, nom, forme, prefixe, ctx }));
    }
  }
  return res.sort((a, b) => a.debut - b.debut);
}

// (31/12) Article défini collé au nom (« selon la Gazette du X », « au Moulin du Y », « auprès de l'Entraide Z ») : en français, un nom de personne ne prend pas
// d'article ; c'est un lieu, un organisme, un média ou un titre. « de la petite Prénom Nom » n'est pas visé (l'adjectif s'intercale) ; « d' » (préposition) non plus.
const RE_ARTICLE_COLLE = /(?:^|[^\p{L}])(?:[lL]['’]|(?:[lL][ea]s?|au|aux|du)[ \t\u00a0]+)$/u;
function classer({ t, debut, debutBrut = debut, fin, nom, forme, prefixe, ctx }) {
  const r = { debut, fin, forme, nom, motif: (forme === 'civilite' ? `${prefixe} ` : '') + masquer(nom) };
  const n = plat(nom);
  // (31/12) « d'Aubignac », « D'Hauterive », « l'Estrapade » : la particule élidée ne prive plus le nom de ses jetons (« M. d'… » était classé « sigles », sans alerte)
  const jetons = nom.split(/\s+/).map((w) => w.replace(/^[dDlL]['’](?=\p{Lu})/u, '')).filter((w) => /^\p{Lu}/u.test(w));
  const avant = assocNorm(plat(t.slice(Math.max(0, debut - 90), debut)));
  const avantCourt = avant.split(' ').slice(-10).join(' ');
  const apres = assocNorm(plat(t.slice(fin, fin + 90)));
  const fixe = (classe, indice) => Object.assign(r, { classe, indice, niveau: niveauDe(classe, forme) });
  const civ = forme === 'civilite';
  const L_ = ctx._listes || {};

  if (forme === 'avocat') return fixe('AVOCAT', 'Me / Maître');
  if (forme === 'expert') return fixe('FONCTION_PUBLIQUE', 'Dr / Pr');
  if (dansListe(L_.medias, n)) return fixe('MEDIA', 'registre des médias');
  if (dansListe(L_.etablissements, n)) return fixe('ETABLISSEMENT', 'registre des établissements');
  if (dansListe(L_.organismes, n)) return fixe('ORGANISME', 'registre des organismes');
  if (!civ && dansListe(L_.lieux, n)) return fixe('LIEU', 'registre des communes / départements');
  if (!civ && ctx.prefixesMedias?.has(plat(jetons[0] ?? ''))) return fixe('MEDIA', 'famille de médias (préfixe commun)');
  const colle = n.replace(/[^a-z0-9]/g, '');
  if (!civ && colle.length >= 6 && L_.domaines?.some((dm) => dm.includes(colle))) return fixe('MEDIA', 'domaine d’une source');
  if (!civ && jetons.some((w) => (w.match(/-/g) || []).length >= 2 && !/^\p{Lu}\p{Ll}+-\p{Lu}\p{Ll}+$/u.test(w))) return fixe('LIEU', 'toponyme à plusieurs traits d’union');
  if (forme === 'initiale_nom' && INSTITUTIONNEL.has(plat(jetons[jetons.length - 1] ?? ''))) return fixe('INSTITUTION_NOM', 'initiale suivie d’un mot courant');
  const g1 = t.lastIndexOf('«', debut), g2 = t.indexOf('»', fin);
  if (!civ && forme === 'prenom_nom' && /^\s*»/.test(t.slice(fin)) && g1 >= 0 && g2 > 0 && t.slice(g1, debut).indexOf('»') < 0 && t.slice(g1, g2).split(/\s+/).length <= 7) return fixe('INSTITUTION_NOM', 'titre ou dispositif entre guillemets');
  if (!civ && /\(\s*$/.test(t.slice(0, debut)) && /(?:association|f[ée]d[ée]ration|service|office|union|syndicat|collectif|r[ée]seau)/i.test(t.slice(Math.max(0, debut - 120), debut))) return fixe('ORGANISME', 'sigle développé (association, service…)');
  if (!civ && jetons.some((w) => /^(?:Saint|Sainte|St|Ste|Notre)-|-(?:sur|sous|en|l[èe]s|lez|de|du|des|la|le|les|aux?|d['’]|l['’])-?/u.test(w))) return fixe('LIEU', 'toponyme composé');
  if (!civ && jetons.length && jetons.every((w) => INSTITUTIONNEL.has(plat(w)) || ctx.lieuxJetons?.has(plat(w)) || /^\p{Lu}{2,}$/u.test(w))) return fixe('INSTITUTION_NOM', 'mots institutionnels / sigles');
  // (31/12) après une civilité, des capitales sont un nom (« M. DUPONT »), pas un sigle ; une liste de jetons vide n'exclut jamais (échec du côté prudent)
  if (!civ && jetons.length && jetons.every((w) => /^\p{Lu}{2,}$/u.test(w))) return fixe('INSTITUTION_NOM', 'sigles');
  if (!civ && forme === 'prenom_nom' && (RE_ARTICLE_COLLE.test(t.slice(Math.max(0, debut - 6), debut)) || (RE_ARTICLE_COLLE.test(t.slice(Math.max(0, debutBrut - 6), debutBrut)) && !/^\p{Lu}{2,}(?![\p{L}])/u.test(t.slice(debutBrut))))) return fixe('INSTITUTION_NOM', 'article défini collé (lieu, organisme, média, titre)');
  if (!civ && !/(?:^|[^a-z])professeure?s? des\s*$/.test(plat(t.slice(Math.max(0, debut - 30), debut)).replace(/\s*[ée]coles?\s*$/, ' ')) && TETE_DENOMINATION.test(t.slice(Math.max(0, debut - 60), debut))) return fixe('INSTITUTION_NOM', 'dénomination (école, rue, loi, tribunal…)');
  if (ctx.mediasApresRe?.test(apres) && !PRIVE.test(avantCourt)) return fixe('JOURNALISTE', 'média accolé');
  // ---- indices de rôle : l'apposition, puis le plus proche avant (tête d'une chaîne « X de Y ») ----
  const cueApres = FONCTION_APRES.exec(apres)?.[1] ?? '';
  if (ASSOC.test(cueApres)) return fixe('ASSOCIATIF', 'rôle associatif en apposition (porte-parole, responsable…)');
  // (31/12) une relative (« M. X, qui cite la procureure ») n'est pas une apposition de fonction
  if (PUBLIC.test(cueApres) && !PRIVE.test(cueApres.split(' ')[0]) && !/^(?:qui|que|qu'|dont)/.test(cueApres)) return fixe('FONCTION_PUBLIQUE', 'fonction en apposition');
  // (31/12, mutations négatives) la tête de l'apposition qui suit le nom l'emporte sur une fonction citée AVANT : « selon le procureur, M. X, l'enseignant du collège… »
  const teteAppos = /^\s*(?:,|\(|–|—)\s*((?:\S+\s+){0,3}\S+)/.exec(apres)?.[1] ?? '';
  if (PRIVE.test(teteAppos) && !PUBLIC.test(teteAppos) && !ASSOC.test(teteAppos)) return fixe('SENSIBLE', 'rôle de particulier en apposition');
  const tete = teteRole(avantCourt);
  if (tete === 'assoc') return fixe('ASSOCIATIF', 'rôle associatif avant (porte-parole, responsable…)');
  if (tete === 'pub') return fixe('FONCTION_PUBLIQUE', 'fonction publique avant');
  if (ctx.publics && (ctx.publics.has(n) || (jetons.length >= 2 && ctx.publicsNoms?.has(plat(jetons[jetons.length - 1])) && ctx.publicsPrenoms?.has(plat(jetons[0]))))) return fixe('REGISTRE_PUBLIC', 'locuteur public du dépôt');
  if (tete === 'priv' || PRIVE.test(cueApres)) return fixe('SENSIBLE', 'rôle de particulier (mis en cause, victime, parent, personnel…)');
  return fixe('INDETERMINE', forme === 'prenom_nom' ? 'deux mots à majuscule sans rôle' : `forme ${forme} sans rôle`);
}
function teteRole(s) {
  const cues = [];
  for (const [k, re] of [['pub', PUBLIC], ['priv', PRIVE], ['assoc', ASSOC]]) { const g = new RegExp(re.source, 'g'); let m; while ((m = g.exec(s))) { const st = m.index + m[0].length - m[1].length; cues.push({ k, st, en: st + m[1].length }); g.lastIndex = m.index + 1; } }
  if (!cues.length) return null;
  cues.sort((x, y) => x.st - y.st);
  let i = cues.length - 1;
  // « l'avocat de la mère » → tête = avocat ; « la fille du maire » → tête = fille ; « le porte-parole des victimes » → tête = porte-parole
  while (i > 0 && /^\s+(?:de la |de l'|de |du |des |d')(?:jeune |petite? |futur |ancien(?:ne)?s? )?$/.test(s.slice(cues[i - 1].en, cues[i].st))) i--;
  return cues[i].k;
}

const PUB_DOC = new Set(['AVOCAT', 'FONCTION_PUBLIQUE', 'JOURNALISTE', 'REGISTRE_PUBLIC']);
const PUB_DEN = new Set(['INSTITUTION_NOM', 'ETABLISSEMENT', 'ORGANISME', 'MEDIA']);
const publique = ({ debut, fin, forme, classe, niveau, indice, motif }) => ({ debut, fin, forme, classe, niveau, indice, motif });

/** Détections d'un texte (sans la valeur détectée). @returns {{debut,fin,forme,classe,niveau:'forte'|'revue'|null,indice,motif}[]} */
export function detecterNoms(texte, ctx = {}) {
  return detecterInterne(texte, ctx).map(publique);
}

/** Un document (plusieurs textes) : un nom déjà qualifié publiquement dans le document le reste quand il revient sans sa fonction. */
export function detecterNomsDocument(textes, ctx = {}) {
  const parTexte = textes.map((t) => detecterInterne(t, ctx));
  const noms = new Set(), familles = new Set();
  // (31/12) même mécanisme pour une dénomination : « l'émission X » ici, « l'équipe de X » là — nom complet identique seulement, et jamais un rôle de particulier (SENSIBLE)
  const denominations = new Set();
  for (const l of parTexte) for (const d of l) {
    if (PUB_DOC.has(d.classe)) { const p = plat(d.nom).split(' '); noms.add(p.join(' ')); familles.add(p[p.length - 1]); }
    if (PUB_DEN.has(d.classe) && plat(d.nom).includes(' ')) denominations.add(plat(d.nom));
  }
  for (const l of parTexte) for (const d of l) if (d.classe === 'INDETERMINE') {
    const p = plat(d.nom).split(' ');
    if (noms.has(p.join(' ')) || familles.has(p[p.length - 1])) Object.assign(d, { classe: 'COREF_PUBLIC', indice: 'même nom qualifié publiquement dans le document', niveau: null });
    else if (denominations.has(p.join(' '))) Object.assign(d, { classe: 'COREF_DENOMINATION', indice: 'même nom employé comme dénomination dans le document', niveau: null });
  }
  return parTexte.map((l) => l.map(publique));
}

// ---------------------------------------------------------------------
// APPLICATION À UN OBJET (dossier de fiche) — PURE
// ---------------------------------------------------------------------
// Clés jamais affichées comme texte (adresses, dates, identifiants, énumérations) ; `media` : libellé du média, exclu par registre.
const CLES_TECHNIQUES = new Set(['url', 'href', 'hash', 'event_id', 'publie_le', 'publication_date', 'date', 'd', 'id', 'case_id', 'categorie', 'attribution', 'validation', 'type', 'genre',
  'nature', 'couleur', 'src', 'lat', 'lng', 'empreinte', 'source_type', 'geocode_source', 'statut_judiciaire', 'statut', 'statut_affiche', 'realisation', 'portee', 'acces', 'lecture', 'cat', 'media', 'url_nomme']);

/**
 * Alertes (niveaux forte et revue) d'un objet publié : chaque chaîne avec son chemin. Un `acteur` est lu avec sa `qualite` voisine (« X », « avocate des familles »).
 * @returns {{champ:string, niveau:'forte'|'revue', classe:string, forme:string, motif:string}[]}
 */
export function alertesNomsObjet(objet, ctx = {}) {
  const items = [];
  const parcourir = (o, chemin, cle) => {
    if (typeof o === 'string') { if (!CLES_TECHNIQUES.has(cle)) items.push({ champ: chemin, texte: o, borne: null }); return; }
    if (Array.isArray(o)) return o.forEach((x, i) => parcourir(x, `${chemin}[${i}]`, cle));
    if (o && typeof o === 'object') {
      for (const [k, v] of Object.entries(o)) {
        if (k === '_meta') continue;
        const ch = chemin ? `${chemin}.${k}` : k;
        if (k === 'acteur' && typeof v === 'string' && typeof o.qualite === 'string' && o.qualite) items.push({ champ: ch, texte: `${v}, ${o.qualite}`, borne: v.length });
        else parcourir(v, ch, k);
      }
    }
  };
  parcourir(objet, '', '');
  const dets = detecterNomsDocument(items.map((x) => x.texte), ctx);
  const sortie = [];
  items.forEach((x, i) => { for (const d of dets[i]) if (d.niveau && (x.borne == null || d.debut < x.borne)) sortie.push({ champ: x.champ, niveau: d.niveau, classe: d.classe, forme: d.forme, motif: d.motif }); });
  return sortie;
}

/** Point d'attention MAJEUR (non bloquant) pour la proposition d'une fiche, ou null. Jamais la valeur : motif masqué + champ. */
export function pointNomPossible(alertes) {
  if (!alertes?.length) return null;
  const fortes = alertes.filter((a) => a.niveau === 'forte').length;
  const vus = new Set(), liste = [];
  for (const a of [...alertes].sort((x, y) => (x.niveau === y.niveau ? 0 : x.niveau === 'forte' ? -1 : 1))) {
    const k = `${a.motif}|${a.champ.replace(/\[\d+\]/g, '[]')}`;
    if (vus.has(k)) continue; vus.add(k); liste.push(`${a.motif} [${a.niveau}] (${a.champ})`);
  }
  return { niveau: 'majeur', code: CODE_NOM_POSSIBLE,
    texte: `Nom de personne possible : ${alertes.length} mention(s)${fortes ? `, dont ${fortes} à forte confiance` : ''} — ${liste.slice(0, 4).join(' ; ')}${liste.length > 4 ? ` ; + ${liste.length - 4} autre(s)` : ''}. À vérifier avant d’approuver (retirer le nom, garder la qualité). Détecteur non exhaustif.` };
}
