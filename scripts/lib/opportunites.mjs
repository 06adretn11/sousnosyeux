// =====================================================================
// scripts/lib/opportunites.mjs — OPPORTUNITÉS DE CRÉATION ÉDITORIALE à partir des signaux transversaux de Muse. Fonctions PURES.
//
// Entrée : les publications Muse que le repérage existant (muse-inbox.mjs → reperer) classe POSITION_GENERALE ou ANNONCE_TRANSVERSALE (SIGNAL_AFFAIRE_POSSIBLE,
// PISTE_A_QUALIFIER) — jamais rattachées à une affaire, aujourd'hui seulement mémorisées. Elles sont regroupées par SUJET (lexique THEMES, revu à la main),
// puis une carte n'est instruite que si au moins DEUX acteurs DISTINCTS ont pris la parole, chacun avec :
//   · une identité VÉRIFIÉE au registre des acteurs (data/associations-watchlist.json) ;
//   · son post ORIGINAL effectivement lu (permalien, auteur, date retrouvés) — un résumé de Muse est un repérage, jamais une preuve.
// Un repartage, ou plusieurs posts du même compte, ne multiplient pas les voix. Sans preuve : aucune carte, motif dans le rapport, nouvel essai au cycle suivant.
// VALIDATE sur la carte = un BROUILLON d'article versionné (rédigerBrouillon) ; aucune page, aucun post, aucun sitemap.
// =====================================================================
import { createHash } from 'node:crypto';

export const VERSION_OPPORTUNITES = 'opportunites-1';
export const DESTINATIONS_SIGNAL = new Set(['POSITION_GENERALE', 'ANNONCE_TRANSVERSALE_A_EXAMINER', 'SIGNAL_AFFAIRE_POSSIBLE', 'PISTE_A_QUALIFIER']);
const h = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const jour = (iso) => String(iso ?? '').slice(0, 10);

/**
 * Sujets suivis. `motif` : ce que la publication doit nommer pour en relever (pas un mot isolé : « la loi » seule ne suffit pas).
 * Premier sujet (demande d'Adrien, « loi intégrale ») : l'expression n'apparaît dans aucun fichier Muse au 18/12/2026 ; la matière réelle porte sur le
 * projet de loi relatif à la protection des enfants, adopté par le Sénat le 17/12/2026. Le sujet est nommé comme les sources le nomment.
 */
export const THEMES = [
  {
    // Deux textes DISTINCTS (19/12/2026) : le projet de loi relatif à la protection des enfants (dossier Sénat pjl25-911, adopté définitivement le 17/12/2026)
    // et la proposition de loi dite « intégrale » sur les violences sexuelles et sexistes (ppl26-045, en première lecture au Sénat). Jamais confondus.
    slug: 'lois-protection-des-enfants-2026',
    sujet: 'Protection des enfants : deux textes de loi, ce qui change pour les structures accueillant des mineurs',
    motif: /loi (?:integrale|relative a la protection des enfants|relatif a la protection des enfants|(?:de|pour la) protection de l.enfance)|projet de loi relatif a la protection des enfants|reponse integrale au phenomene des violences sexuelles|imprescriptibilite des viols/,
    angle: 'Expliquer deux textes distincts — le projet de loi relatif à la protection des enfants (adopté définitivement le 17/12/2026) et la proposition de loi dite « intégrale » sur les violences sexuelles et sexistes (en discussion au Sénat) — et ce qu’ils changent pour les crèches, écoles et accueils périscolaires, d’après les dossiers législatifs officiels ; puis les réactions sourcées des acteurs de terrain, chacune attribuée. Rien n’est affirmé sur un texte au-delà de sa source officielle ; les deux textes ne sont jamais confondus.',
    // Actualité institutionnelle majeure : la source officielle, relue, suffit à faire remonter la proposition (sans attendre deux acteurs).
    // `attendu` : le titre exact, qui doit être retrouvé dans la page relue.
    sources_officielles: [
      // replis : le même texte sur le site de l'Assemblée nationale — senat.fr ne répond pas aux runners GitHub (SOURCE_ILLISIBLE en CI le 19/12, lisible en local).
      // Chaque repli a SON attendu : la phrase qui établit le fait, pas seulement le titre (le texte extrait de senat.fr ne porte pas la chronologie :
      // l'adoption définitive du 17/12 — T.A. Sénat n° 53, après T.A. AN n° 394 du 9/12 — figure dans la chronologie du dossier législatif de l'Assemblée
      // nationale (projet_de_loi_relatif_a_la_protection_des_enfants), vérifiée sur la page brute le 19/12, mais hors du texte que lit lireDocument).
      { libelle: 'Sénat — dossier législatif pjl25-911', url: 'https://www.senat.fr/dossier-legislatif/pjl25-911.html', attendu: 'Protection des enfants',
        // Dispositions propres à ce texte : une publication qui en salue le vote le désigne sans le nommer.
        dispositions: [/\b(?:vote|adopte)\w*\b[^.;]{0,80}\bimprescriptibilite des (?:viols|crimes sexuels)\b[^.;]{0,40}\bmineurs\b/],
        replis: [{ url: 'https://www.assemblee-nationale.fr/dyn/actualites-accueil-hub/projet-de-loi-relatif-a-la-protection-des-enfants-adoption-du-projet-de-loi-compte-tenu-du-texte-de-la-commission-mixte-paritaire',
          attendu: 'Mercredi 9 décembre 2026, l’Assemblée nationale a adopté le projet de loi relatif à la protection des enfants compte tenu du texte de la commission mixte paritaire' }] },
      { libelle: 'Sénat — dossier législatif ppl26-045', url: 'https://www.senat.fr/dossier-legislatif/ppl26-045.html', attendu: 'réponse intégrale au phénomène des violences sexuelles et sexistes',
        replis: [{ url: 'https://www.assemblee-nationale.fr/dyn/17/dossiers/apporter_reponse_integrale_phenomene_violences_sexuelles_sexistes_contre_femmes_enfants_17e',
          attendu: 'Apporter une réponse intégrale au phénomène des violences sexuelles et sexistes contre les femmes et les enfants' }] },
    ],
  },
];
const sansAccent = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const themeDe = (texte) => THEMES.find((t) => t.motif.test(sansAccent(texte))) ?? null;

/**
 * @param {object[]} signaux  { compte, permalien, publie_le, synthese, provenance, source_primaire_url, destination, acteur:{id, nom, identite_verifiee}|null, original:{ok, texte?, motif?} }
 * @param {{officielles?: Map<string, {ok:boolean, statut?:string}>}} o  résultat de la RELECTURE des sources officielles des sujets (url → lue, titre retrouvé)
 * @returns {{cartes:object[], rapport:{theme:string, statut:string, motif:string, acteurs:number, publications:number}[]}}
 */
export function instruireOpportunites(signaux, { officielles = new Map() } = {}) {
  const parTheme = new Map(THEMES.filter((t) => t.sources_officielles?.length).map((t) => [t.slug, { t, s: [] }]));
  for (const s of signaux) {
    if (!DESTINATIONS_SIGNAL.has(s.destination)) continue;
    const t = themeDe(s.synthese); if (!t) continue;
    if (!parTheme.has(t.slug)) parTheme.set(t.slug, { t, s: [] });
    parTheme.get(t.slug).s.push(s);
  }
  const cartes = [], rapport = [];
  for (const { t, s } of parTheme.values()) {
    // Une voix = un ACTEUR du registre (organisme), à défaut un compte : le compte d'un dirigeant rattaché à son organisme ne fait pas une voix de plus.
    // Un repartage (provenance « repartage ») ne crée pas de voix.
    const parActeur = new Map();
    for (const x of s.sort((a, b) => String(a.publie_le).localeCompare(String(b.publie_le)))) {
      if (x.provenance === 'repartage') continue;
      const k = x.acteur?.id ?? `@${x.compte}`;
      if (!parActeur.has(k)) parActeur.set(k, []);
      parActeur.get(k).push(x);
    }
    const voix = [...parActeur.values()].map((posts) => {
      const lus = posts.filter((p) => p.acteur?.identite_verifiee && p.original?.ok);
      const compte = (lus[0] ?? posts[0]).compte;
      const motif = !posts[0].acteur ? 'compte absent du registre des acteurs' : !posts.some((p) => p.acteur.identite_verifiee) ? 'identité du compte non vérifiée au registre' : !lus.length ? `original non lu (${posts[0].original?.motif ?? 'non tenté'})` : null;
      return { compte, posts, lus, motif, acteur: posts[0].acteur?.nom ?? `@${compte}` };
    });
    const prouvees = voix.filter((v) => !v.motif);
    const offi = (t.sources_officielles ?? []).filter((x) => officielles.get(x.url)?.ok);
    const base = { theme: t.slug, acteurs: parActeur.size, publications: s.length, repartages: s.filter((x) => x.provenance === 'repartage').length };
    const ecartees = voix.filter((v) => v.motif).map((v) => `@${v.compte} — ${v.motif}`).join(' ; ');
    // Convergence (≥ 2 acteurs prouvés) OU actualité institutionnelle établie par sa source officielle relue : l'un ou l'autre suffit.
    // L'actualité institutionnelle exige TOUTES les sources officielles du sujet relues (une lecture en échec : nouvel essai au passage suivant, jamais une carte partielle).
    const declarees = t.sources_officielles ?? [];
    const toutesLues = declarees.length > 0 && offi.length === declarees.length;
    if (prouvees.length < 2 && !toutesLues) {
      const nonLues = (t.sources_officielles ?? []).map((x) => `${x.libelle} — ${officielles.get(x.url)?.statut ?? 'non relue'}${officielles.get(x.url)?.motif ? ` (${officielles.get(x.url).motif})` : ''}`);
      rapport.push({ ...base, statut: 'NON_INSTRUITE', motif: `${prouvees.length} acteur(s) prouvé(s) sur ${voix.length} (2 requis)${ecartees ? ` : ${ecartees}` : ''}${nonLues.length ? ` · source officielle non établie : ${nonLues.join(' ; ')}` : ''}`, voix: voix.map((v) => ({ compte: v.compte, motif: v.motif })) });
      continue;
    }
    const acteurs = prouvees.map((v) => ({ acteur: v.acteur, compte: v.compte, permalien: v.lus[0].permalien, publie_le: jour(v.lus[0].publie_le), dit: v.lus[0].original.texte, posts: v.lus.length }));
    const sources = prouvees.flatMap((v) => v.lus.map((p) => ({ compte: v.compte, permalien: p.permalien, publie_le: jour(p.publie_le) })));
    const limites = [
      ...(acteurs.length ? ['Publications d’acteurs (positions), pas des faits établis : chaque propos reste attribué.'] : ['Aucune réaction d’acteur prouvée à ce jour : les réactions s’ajoutent au brouillon seulement une fois l’identité vérifiée et l’original lu.']),
      ...(ecartees ? [`Compte(s) écarté(s) faute de preuve : ${voix.filter((v) => v.motif).map((v) => `@${v.compte}`).join(', ')}.`] : []),
      'Le contenu de chaque texte est à vérifier sur sa source officielle avant toute affirmation ; les deux textes ne sont jamais confondus.',
    ];
    const carte = { slug: t.slug, sujet: t.sujet, angle: t.angle, type: prouvees.length >= 2 ? 'convergence' : 'actualite_institutionnelle',
      officielles: toutesLues ? declarees.map(({ libelle, url }) => ({ libelle, url })) : [], acteurs, sources, publications: sources.length, limites, version: VERSION_OPPORTUNITES };
    // Empreinte : sujet, angle, sources officielles DÉCLARÉES et publications prouvées — jamais l'issue d'une lecture (pas de nouvelle carte sur un échec réseau).
    carte.hash = h(JSON.stringify([carte.slug, carte.angle, declarees.map((x) => x.url).sort(), sources.map((x) => x.permalien).sort()]));
    cartes.push(carte);
    rapport.push({ ...base, statut: 'CARTE', motif: `${offi.length} source(s) officielle(s) relue(s) · ${prouvees.length} acteur(s) prouvé(s), ${sources.length} publication(s) lue(s)`, hash: carte.hash });
  }
  return { cartes, rapport };
}

const jjFr = (d) => { const [y, m, j] = String(d).split('-'); const M = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']; return `${Number(j)} ${M[Number(m) - 1]} ${y}`; };

/**
 * BROUILLON d'article (Markdown versionné) rédigé depuis la carte VALIDÉE, et elle seule : chaque propos est attribué à son compte, daté et lié à son original.
 * Rien n'est inventé : pas de citation hors des originaux lus, pas d'affirmation sur le texte de loi. L'empreinte du brouillon est inscrite en tête :
 * un GO de publication ne vaudra que pour CETTE empreinte (toute modification exige un nouveau GO).
 */
/**
 * Empreinte d'un brouillon TEL QU'IL EST SUR LE DISQUE (même règle que redigerBrouillon : sha256 du corps, après l'en-tête).
 * Standard des fiches : l'aperçu, l'empreinte annoncée et le GO portent sur le même contenu exact — jamais sur une version recalculée.
 * @returns {{declaree:string|null, calculee:string, titre:string, coherente:boolean}}
 */
export function empreinteBrouillon(texte) {
  const t = String(texte).replace(/\r\n/g, '\n');
  const fin = t.startsWith('---\n') ? t.indexOf('\n---\n', 4) : -1;
  const corps = fin >= 0 ? t.slice(fin + 5) : t;
  const declaree = (t.slice(0, Math.max(fin, 0)).match(/^empreinte_brouillon: (\w+)$/m) || [])[1] ?? null;
  const calculee = h(corps);
  return { declaree, calculee, titre: (corps.match(/^# (.+)$/m) || [])[1] ?? '', coherente: declaree === calculee };
}

export function redigerBrouillon(carte, { valide_le, proposition }) {
  const corps = [
    `# ${carte.sujet}`,
    '',
    `*${carte.angle}*`,
    '',
    ...((carte.officielles ?? []).length ? ['## Les textes (sources officielles)', '', ...carte.officielles.map((o) => `- ${o.libelle} : ${o.url}`), '',
      'Pour chaque texte : objet, étape législative et dispositions qui concernent les structures accueillant des mineurs, rédigés depuis sa source officielle seulement.', ''] : []),
    '## Ce que disent les acteurs',
    '',
    ...(carte.acteurs.length ? [] : ['Aucune réaction d’acteur prouvée à ce jour (identité vérifiée et original lu).', '']),
    ...carte.acteurs.flatMap((a) => [`### ${a.acteur}`, '', `Dans une publication du ${jjFr(a.publie_le)}, ${a.acteur} écrit : « ${a.dit} »`, '', `Source : [publication originale](${a.permalien}) (@${a.compte}).`, '']),
    '## Ce qui reste à établir',
    '',
    ...carte.limites.map((l) => `- ${l}`),
    '',
    '## Sources',
    '',
    ...(carte.officielles ?? []).map((o) => `- ${o.libelle} — ${o.url}`),
    ...carte.sources.map((s) => `- @${s.compte}, ${jjFr(s.publie_le)} — ${s.permalien}`),
    '',
  ].join('\n');
  const empreinte = h(corps);
  // nature: ebauche — plan automatique, jamais relisible ni publiable en l'état (contrôles : lib/brouillon-article.mjs). L'article rédigé
  // REMPLACE l'ébauche dans le même fichier (nature: article) ; il ne s'y ajoute jamais (NO GO du 19/12/2026 : ébauche + article dans un fichier).
  const tete = ['---', `statut: brouillon — NON PUBLIÉ (aucune route, aucun post, aucun sitemap)`, 'nature: ebauche', `sujet: ${carte.slug}`, `opportunite: ${carte.hash}`, `proposition: ${proposition}`,
    `valide_le: ${valide_le}`, `empreinte_brouillon: ${empreinte}`, 'go_publication: requis sur CETTE empreinte — toute modification du texte exige un nouveau GO', '---', ''].join('\n');
  return { texte: tete + corps, empreinte, chemin: `docs/editorial/brouillons/${carte.slug}-${carte.hash}.md` };
}
