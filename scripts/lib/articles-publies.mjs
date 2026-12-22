// scripts/lib/articles-publies.mjs — VERSIONS PUBLIÉES FIGÉES des articles éditoriaux (arbitrage du 19/12/2026).
//
// Le défaut corrigé : la version publique et le brouillon de travail partageaient le même fichier. Modifier le brouillon cassait
// le build (garde d'empreinte) ; le contourner aurait publié un texte non validé.
//
// Désormais :
//   - le brouillon vit dans docs/editorial/brouillons/ : librement modifiable, JAMAIS servi ;
//   - chaque version publiée est une copie figée : docs/editorial/publies/<slug>/<empreinte>.md, dont le nom EST l'empreinte du GO ;
//   - data/articles-publies.json désigne, par article, l'empreinte servie (empreinte_go) et l'historique des versions antérieures ;
//   - au build, la version servie et chaque version historisée doivent avoir exactement l'empreinte de leur nom, sinon le build échoue.
// Un nouveau GO = une nouvelle copie figée + bascule de empreinte_go (basculerVersion) ; le slug, donc l'URL, ne change pas.
// Aucune écriture ici : fonctions pures, testées par scripts/qa/test-articles-publies.mjs.
import { empreinteBrouillon } from './opportunites.mjs';

export const DOSSIER_PUBLIES = 'docs/editorial/publies';
const SLUG = /^[a-z0-9][a-z0-9-]{2,99}$/;
const EMPREINTE = /^[0-9a-f]{16}$/;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** Chemin, relatif à DOSSIER_PUBLIES, de la copie figée d'une version. */
export const cheminVersion = (slug, empreinte) => `${slug}/${empreinte}.md`;

/** Vérifie qu'une copie figée existe et porte exactement l'empreinte de son nom. Lève sinon (échec fermé). */
function lireVersion(slug, empreinte, lire) {
  if (!EMPREINTE.test(String(empreinte))) throw new Error(`article ${slug} : empreinte « ${empreinte} » invalide`);
  const texte = lire(cheminVersion(slug, empreinte));
  if (typeof texte !== 'string') throw new Error(`article ${slug} : version figée ${cheminVersion(slug, empreinte)} introuvable — publication refusée`);
  const e = empreinteBrouillon(texte);
  if (!e.coherente || e.calculee !== empreinte) {
    throw new Error(`article ${slug} : empreinte ${e.calculee} ≠ GO ${empreinte} — publication refusée`);
  }
  return { texte, e };
}

/**
 * Articles servis. `lire(cheminRelatif)` ne donne accès QU'AUX copies figées (le site ne lit jamais docs/editorial/brouillons).
 * @param {object[]} registre contenu de data/articles-publies.json
 * @param {(rel:string)=>string|undefined} lire
 */
export function resoudreArticles(registre, lire) {
  if (!Array.isArray(registre)) throw new Error('articles-publies : tableau attendu');
  const vus = new Set();
  return registre.map((a) => {
    if (!SLUG.test(String(a?.slug))) throw new Error(`articles-publies : slug invalide (${a?.slug})`);
    if (vus.has(a.slug)) throw new Error(`articles-publies : slug en double (${a.slug})`);
    vus.add(a.slug);
    if (!JOUR.test(String(a.go_le))) throw new Error(`article ${a.slug} : go_le invalide`);
    const { texte, e } = lireVersion(a.slug, a.empreinte_go, lire);
    // Historique : chaque version antérieure reste présente et intacte ; elle n'est jamais servie.
    for (const h of a.historique ?? []) {
      if (!JOUR.test(String(h?.go_le))) throw new Error(`article ${a.slug} : historique ${h?.empreinte} sans go_le valide`);
      if (h.empreinte === a.empreinte_go) throw new Error(`article ${a.slug} : la version servie figure aussi dans l'historique`);
      lireVersion(a.slug, h.empreinte, lire);
    }
    // Dates publiques : première mise en ligne de l'article (inchangée par les bascules) et mise en ligne EFFECTIVE de la version servie.
    for (const k of ['premiere_publication_le', 'mis_en_ligne_le']) if (a[k] != null && !JOUR.test(String(a[k]))) throw new Error(`article ${a.slug} : ${k} invalide`);
    const publie_le = a.premiere_publication_le ?? a.go_le;
    const mis_a_jour_le = a.mis_en_ligne_le && a.mis_en_ligne_le !== publie_le ? a.mis_en_ligne_le : null;
    if (mis_a_jour_le && mis_a_jour_le < publie_le) throw new Error(`article ${a.slug} : mise en ligne antérieure à la première publication`);
    const t = texte.replace(/\r\n/g, '\n');
    const corps = t.slice(t.indexOf('\n---\n', 4) + 5);
    // Chapô = premier paragraphe de texte : ni titre, ni note éditoriale entièrement en italique (« *Article mis à jour le … *», v3 du 20/12),
    // qui ne décrit pas l'article et devenait sa meta description.
    const note = (b) => /^([*_])[^*_][\s\S]*\1$/.test(b.trim());
    const chapo = (corps.split('\n\n').find((b) => b.trim() && !b.startsWith('#') && !note(b)) ?? '').trim();
    const description = chapo.split(/(?<=\.)\s/).slice(0, 2).join(' ');
    return { slug: a.slug, titre: e.titre, description, corps, go_le: a.go_le, publie_le, mis_a_jour_le, empreinte_go: a.empreinte_go };
  });
}

/**
 * Bascule vers une nouvelle version après un GO humain explicite sur `empreinte`. Pure : renvoie le NOUVEAU registre.
 * `texteBrouillon` est le brouillon validé ; son empreinte calculée doit être exactement `empreinte` (jamais un ancien GO réutilisé).
 * Retourne aussi la copie figée à écrire : { registre, ecrire: { chemin, texte } }.
 */
export function basculerVersion(registre, { slug, empreinte, go_le, mis_en_ligne_le = go_le, texteBrouillon, brouillon = null }) {
  if (!EMPREINTE.test(String(empreinte)) || !JOUR.test(String(go_le)) || !JOUR.test(String(mis_en_ligne_le))) throw new Error('bascule : empreinte ou dates invalides');
  if (mis_en_ligne_le < go_le) throw new Error('bascule : mise en ligne antérieure au GO');
  const e = empreinteBrouillon(texteBrouillon);
  if (!e.coherente || e.calculee !== empreinte) throw new Error(`bascule : le brouillon a l'empreinte ${e.calculee}, pas ${empreinte} — GO non applicable`);
  const i = registre.findIndex((a) => a.slug === slug);
  if (i < 0) throw new Error(`bascule : article ${slug} absent du registre (une première publication n'est pas une bascule)`);
  const a = registre[i];
  if (a.empreinte_go === empreinte) throw new Error(`bascule : ${empreinte} est déjà la version servie`);
  if ((a.historique ?? []).some((h) => h.empreinte === empreinte)) throw new Error(`bascule : ${empreinte} est une version antérieure — un ancien GO ne se réutilise pas`);
  const precedente = a.mis_en_ligne_le ?? a.go_le;
  const suivant = { ...a, empreinte_go: empreinte, go_le, mis_en_ligne_le, premiere_publication_le: a.premiere_publication_le ?? precedente,
    ...(brouillon ? { brouillon } : {}),
    historique: [...(a.historique ?? []), { empreinte: a.empreinte_go, go_le: a.go_le, mis_en_ligne_le: precedente, remplacee_le: mis_en_ligne_le }] };
  return { registre: registre.map((x, j) => (j === i ? suivant : x)), ecrire: { chemin: `${DOSSIER_PUBLIES}/${cheminVersion(slug, empreinte)}`, texte: texteBrouillon } };
}
