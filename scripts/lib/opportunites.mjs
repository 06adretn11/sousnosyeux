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
    slug: 'loi-protection-des-enfants-2026',
    sujet: 'Projet de loi relatif à la protection des enfants : ce qu’en disent les acteurs de terrain',
    motif: /loi (?:integrale|relative a la protection des enfants|relatif a la protection des enfants|(?:de|pour la) protection de l.enfance)|projet de loi relatif a la protection des enfants|imprescriptibilite des viols/,
    angle: 'Les acteurs de la protection de l’enfance réagissent à l’adoption par le Parlement du projet de loi relatif à la protection des enfants : ce qu’ils saluent, ce qu’ils jugent insuffisant, ce qu’ils demandent encore (dont la saisine du Conseil constitutionnel). Angle SNY : ce que le texte change, selon eux, pour les structures accueillant des mineurs — sans rien affirmer du texte au-delà de ce que les sources disent, et en vérifiant le texte adopté sur le site du Parlement avant rédaction.',
  },
];
const sansAccent = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const themeDe = (texte) => THEMES.find((t) => t.motif.test(sansAccent(texte))) ?? null;

/**
 * @param {object[]} signaux  { compte, permalien, publie_le, synthese, provenance, source_primaire_url, destination, acteur:{nom, identite_verifiee}|null, original:{ok, texte?, motif?} }
 * @returns {{cartes:object[], rapport:{theme:string, statut:string, motif:string, acteurs:number, publications:number}[]}}
 */
export function instruireOpportunites(signaux) {
  const parTheme = new Map();
  for (const s of signaux) {
    if (!DESTINATIONS_SIGNAL.has(s.destination)) continue;
    const t = themeDe(s.synthese); if (!t) continue;
    if (!parTheme.has(t.slug)) parTheme.set(t.slug, { t, s: [] });
    parTheme.get(t.slug).s.push(s);
  }
  const cartes = [], rapport = [];
  for (const { t, s } of parTheme.values()) {
    // Une voix = un compte. Un repartage (provenance « repartage ») ou un post qui ne fait que reprendre l'article d'un autre ne crée pas de voix.
    const parCompte = new Map();
    for (const x of s.sort((a, b) => String(a.publie_le).localeCompare(String(b.publie_le)))) {
      if (x.provenance === 'repartage') continue;
      if (!parCompte.has(x.compte)) parCompte.set(x.compte, []);
      parCompte.get(x.compte).push(x);
    }
    const voix = [...parCompte.entries()].map(([compte, posts]) => {
      const lus = posts.filter((p) => p.original?.ok);
      const motif = !posts[0].acteur ? 'compte absent du registre des acteurs' : !posts[0].acteur.identite_verifiee ? 'identité du compte non vérifiée au registre' : !lus.length ? `original non lu (${posts[0].original?.motif ?? 'non tenté'})` : null;
      return { compte, posts, lus, motif, acteur: posts[0].acteur?.nom ?? `@${compte}` };
    });
    const prouvees = voix.filter((v) => !v.motif);
    const base = { theme: t.slug, acteurs: parCompte.size, publications: s.length, repartages: s.filter((x) => x.provenance === 'repartage').length };
    if (prouvees.length < 2) {
      rapport.push({ ...base, statut: 'NON_INSTRUITE', motif: `${prouvees.length} acteur(s) prouvé(s) sur ${voix.length} (2 requis) : ${voix.filter((v) => v.motif).map((v) => `@${v.compte} — ${v.motif}`).join(' ; ')}`, voix: voix.map((v) => ({ compte: v.compte, motif: v.motif })) });
      continue;
    }
    const acteurs = prouvees.map((v) => ({ acteur: v.acteur, compte: v.compte, permalien: v.lus[0].permalien, publie_le: jour(v.lus[0].publie_le), dit: v.lus[0].original.texte, posts: v.lus.length }));
    const sources = prouvees.flatMap((v) => v.lus.map((p) => ({ compte: v.compte, permalien: p.permalien, publie_le: jour(p.publie_le) })));
    const limites = [
      'Publications d’acteurs (positions), pas des faits établis : chaque propos reste attribué.',
      ...(voix.length > prouvees.length ? [`${voix.length - prouvees.length} autre(s) compte(s) écarté(s) faute de preuve (${voix.filter((v) => v.motif).map((v) => `@${v.compte}`).join(', ')}).`] : []),
      'Le contenu du texte de loi est à vérifier sur la source institutionnelle avant toute affirmation.',
    ];
    const carte = { slug: t.slug, sujet: t.sujet, angle: t.angle, acteurs, sources, publications: sources.length, limites, version: VERSION_OPPORTUNITES };
    carte.hash = h(JSON.stringify([carte.slug, carte.angle, sources.map((x) => x.permalien).sort()]));
    cartes.push(carte);
    rapport.push({ ...base, statut: 'CARTE', motif: `${prouvees.length} acteurs prouvés, ${sources.length} publication(s) lue(s)`, hash: carte.hash });
  }
  return { cartes, rapport };
}

const jjFr = (d) => { const [y, m, j] = String(d).split('-'); const M = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']; return `${Number(j)} ${M[Number(m) - 1]} ${y}`; };

/**
 * BROUILLON d'article (Markdown versionné) rédigé depuis la carte VALIDÉE, et elle seule : chaque propos est attribué à son compte, daté et lié à son original.
 * Rien n'est inventé : pas de citation hors des originaux lus, pas d'affirmation sur le texte de loi. L'empreinte du brouillon est inscrite en tête :
 * un GO de publication ne vaudra que pour CETTE empreinte (toute modification exige un nouveau GO).
 */
export function redigerBrouillon(carte, { valide_le, proposition }) {
  const corps = [
    `# ${carte.sujet}`,
    '',
    `*${carte.angle}*`,
    '',
    '## Ce que disent les acteurs',
    '',
    ...carte.acteurs.flatMap((a) => [`### ${a.acteur}`, '', `Dans une publication du ${jjFr(a.publie_le)}, ${a.acteur} écrit : « ${a.dit} »`, '', `Source : [publication originale](${a.permalien}) (@${a.compte}).`, '']),
    '## Ce qui reste à établir',
    '',
    ...carte.limites.map((l) => `- ${l}`),
    '',
    '## Sources',
    '',
    ...carte.sources.map((s) => `- @${s.compte}, ${jjFr(s.publie_le)} — ${s.permalien}`),
    '',
  ].join('\n');
  const empreinte = h(corps);
  const tete = ['---', `statut: brouillon — NON PUBLIÉ (aucune route, aucun post, aucun sitemap)`, `sujet: ${carte.slug}`, `opportunite: ${carte.hash}`, `proposition: ${proposition}`,
    `valide_le: ${valide_le}`, `empreinte_brouillon: ${empreinte}`, 'go_publication: requis sur CETTE empreinte — toute modification du texte exige un nouveau GO', '---', ''].join('\n');
  return { texte: tete + corps, empreinte, chemin: `docs/editorial/brouillons/${carte.slug}-${carte.hash}.md` };
}
