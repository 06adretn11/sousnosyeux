// =====================================================================
// scripts/lib/relais-instagram.mjs — RELAIS SOCIAL, MODE REVIEW : le canal INSTAGRAM, branché sur le même circuit que X / Facebook SANS le modifier.
//
//   Nouveauté approuvée → contrôles (T0 global, point de départ Instagram, fraîcheur, fiche servie) → légende V4.1 (dérivée du post Facebook contrôlé) → VISUEL 1080×1350
//   → image hébergée (URL publique stable, empreinte du CONTENU) → PROPOSITION Telegram Instagram (visuel + légende exacts) → GO Instagram → recontrôle → Buffer → journal
//
// INDÉPENDANCE : une proposition Instagram est SA propre ligne (`<événement>#instagram:<empreinte>`), avec SON bouton (GO Instagram) et sa décision (`GO_I`) ; sans GO, rien n'est publié : la proposition expire. Une expiration n'est pas un refus explicite (REFUS, définitif) ; ce qui peut la suivre est fixé par relais-evenement.mjs (doctrine du 31/12, sous drapeau : rien, sauf nouvel élément approuvé dans la fenêtre initiale ou nouvel événement). Quand l'événement a aussi une proposition X / Facebook, le bouton est dans le MÊME message (relais-social.mjs).
// Un GO X / Facebook ne vaut jamais GO Instagram (contrôle « canaux autorisés ⊂ canaux proposés » d'enregistrerDecision) et inversement ; aucun code X / Facebook n'est modifié.
// Aucune base, aucun réseau, aucun secret ici : tout est INJECTÉ (port, rendu, hébergement, Buffer, Telegram) — le même code tourne en production et dans les tests (mocks).
//
// GARANTIES (démontrées par scripts/qa/test-relais-instagram.mjs)
//   · rien ne part sans GO Instagram : le seul appel qui écrit chez Buffer (diffuserCanal) n'est atteint QUE depuis publierInstagram, pour une proposition `GO_I` dont l'identité
//     — événement + fiche approuvée + sources + légende + spécification du visuel + EMPREINTE DU CONTENU de l'image + URL — est INCHANGÉE au moment de l'envoi ;
//   · zéro historique : l'événement doit être ≥ T0 global ET ≥ point de départ d'Instagram (ligne 2 de relais_social_config, immuable) ; SEULE exception : UN événement nommé
//     (SNY_INSTAGRAM_AMORCAGE), qui passe quand même tous les autres contrôles (T0 global, source < 7 j, fiche approuvée et servie, aucun retrait) ;
//   · un événement n'est diffusé qu'UNE fois sur Instagram : le journal est tenu sur la clé de l'événement (pas sur celle de la proposition) ;
//   · silence, refus, expiration, clic rejoué, image altérée ou injoignable ⇒ zéro publication.
// =====================================================================
import { composerEvenement, evaluerCandidat, controlerFraicheurMatiere, reservesTemps, horlogeDe, controlerPareFeu, esc, sha256, jsonCanonique, motifsPublics, cleBase, VALIDITE_PROPOSITION_H, RE_NON_NOTIFIEE, refermerExpirees, lectureEditoriale } from './relais-social.mjs';
import { verifierPost, rendre, gardesNoms, ligneReservesAbregee } from './social-editorial.mjs';
import { unEvenementActif, expireeNotifiee, decisionApresExpiration } from './relais-evenement.mjs';
import { unEvenementActif, expireeNotifiee, decisionApresExpiration, libelleApport } from './relais-evenement.mjs';
import { versInstagram, etablissementPublic } from './social-editorial.mjs';
import { cleEvenement, ageJours, FENETRE_SOURCE_JOURS } from './diffusion-sociale.mjs';
import { diffuserCanal } from './diffusion-flux.mjs';
import { specVisuel, verifierVisuel, empreinteSpec, empreinteImage, pngDimensions, gabaritDe, LARGEUR, HAUTEUR } from './instagram-visuel.mjs';
import { estJourDePause, pauseEntre, NOTE_GO_PAUSE } from './pauses-sociales.mjs';
import { MISES } from './visuels-sny.mjs';
import { formatAbonnementPour, specAbonnement, verifierVisuelAbonnement, texteAlternatifAbonnement, htmlDe } from './format-abonnement.mjs';

export const CANAL_INSTAGRAM = 'instagram';
export const LIMITE_LEGENDE = 2200;     // plafond Instagram
export const LIMITE_OCTETS_IMAGE = 5 * 1024 * 1024;   // plafond d'une image X via Buffer (le plus strict des trois réseaux)
export const LIMITE_ALT = 1000;          // plafond d'un texte alternatif (X)
export const MAX_PROPOSITIONS_PAR_PASSAGE = 3;
const HEURE = 36e5;
const dateOuNull = (d) => { if (d == null || d === '') return null; const x = d instanceof Date ? d : new Date(d); return Number.isNaN(x.getTime()) ? null : x; };
export const cleEvenementDe = (c) => (c.type === 'new_case' ? cleEvenement('new_case', c.case_id) : cleEvenement('case_update', c.case_id, c.statut_apres));
export const cleProposition = (base, contenu) => `${base}#instagram:${contenu.slice(0, 8)}`;

// ---------------------------------------------------------------------
// POINT DE DÉPART D'INSTAGRAM. PURE.
// La nouveauté, pour Instagram, est le dernier geste humain : approbation de la fiche (nouvelle affaire) ou décision de l'événement (évolution). Elle doit suivre le point de
// départ du canal. (Les autres horodatages — découverte, création, enregistrement — restent contrôlés par rapport au T0 GLOBAL, par evaluerCandidat.)
// ---------------------------------------------------------------------
export function apresPointDepart(c, t0Instagram) {
  const t = dateOuNull(t0Instagram);
  if (!t) return false;
  const apres = (d) => { const x = dateOuNull(d); return !!x && x >= t; };
  return c.type === 'new_case' ? apres(c.fiche_approuvee_at) : apres(c.decide_at) && apres(c.evenement_enregistre_at);
}

/** Activation d'Instagram = activation GLOBALE du relais + ligne 2 (point de départ du canal) posée, cohérente (≥ T0 global, ≤ maintenant) + canal configuré. Tout doute ⇒ inactif. */
export function verifierActivationInstagram({ activation, igRow, now, canalConfigure }) {
  const r = [];
  if (!activation?.actif) r.push('relais social inactif (coupe-circuit, mode ou T0 global non vérifié)');
  if (!canalConfigure) r.push('canal Instagram non configuré (SNY_DIFFUSION_CANAUX et BUFFER_CHANNEL_INSTAGRAM)');
  const t0 = dateOuNull(igRow?.t0);
  if (!igRow) r.push('point de départ Instagram absent : non initialisé (--initialiser-t0-instagram)');
  else if (!t0) r.push('point de départ Instagram illisible');
  else {
    if (igRow.mode !== 'review') r.push('point de départ Instagram enregistré pour un autre mode');
    if (activation?.t0 && t0 < activation.t0) r.push('point de départ Instagram antérieur au T0 global : incohérent');
    if (t0.getTime() > now.getTime() + 5 * 6e4) r.push('point de départ Instagram dans le futur : incohérent');
  }
  return { actif: r.length === 0, t0: r.length === 0 ? t0 : null, raisons: r };
}

// ---------------------------------------------------------------------
// COMPOSITION : légende (V4.1, dérivée du post Facebook contrôlé) + spécification du visuel + contrôles. PURE.
// ---------------------------------------------------------------------
/** @returns {{ok:boolean, motifs:string[], texte?:string, post?:object, spec?:object, specHash?:string, source?:object, reserves?:string[], controles?:object[], comp:object}} */
export function composerInstagram(c, compo) {
  const sp = specPartagee(c, compo);
  const { comp, post, spec, verif, vv, attention } = sp;
  if (!post) return { ok: false, motifs: sp.motifs, comp };
  const { pilote: r, M } = comp;
  // Contenu du visuel (commun à X / Facebook) d'abord, puis contrôles propres à la LÉGENDE.
  const motifs = [...sp.motifs];
  const source = r.sourcePrincipale ? M.sources.get(r.sourcePrincipale.url) ?? r.sourcePrincipale : null;
  // F (11/12) : la MÊME décision de fraîcheur que X / Facebook (trois horloges, première mise en ligne, rappel non daté) — aucune divergence Instagram.
  motifs.push(...controlerFraicheurMatiere({ source, dateFait: comp.dateFait, now: compo.now, exception: comp.exceptionFraicheur ?? null, annonce: !!comp.annonce, ajout: comp.ajout ?? null, rappel: comp.rappel ?? null, figee: comp.fenetreFigee ?? null }));
  if ([...post.texte].length > LIMITE_LEGENDE) motifs.push(`légende de ${[...post.texte].length} caractères (> ${LIMITE_LEGENDE}, plafond Instagram)`);
  if (/\.\.\.|…\s*$/.test(post.texte)) motifs.push('légende tronquée');
  if (motifs.length) return { ok: false, motifs: [...new Set(motifs)], comp };
  const reserves = [...new Set([...attention.filter((a) => !/source liée/.test(a)), ...reservesTemps({ dateFait: comp.dateFait, ajout: comp.ajout ?? null, anteriorite: !!comp.anteriorite })])]
    .sort((a, b) => Number(/nom de personne possible/.test(b)) - Number(/nom de personne possible/.test(a)));   // jamais coupé par la limite d'affichage
  return { ok: true, motifs: [], texte: post.texte, post, spec, specHash: empreinteSpec(spec), source: { media: source.media, url: source.url, publie_le: source.publie_le ?? null }, reserves,
    controles: [...verif.controles, ...vv.controles], comp };
}

/**
 * CONTENU DU VISUEL PARTAGÉ (10/12/2026, défaut F) : dérivé des paragraphes Facebook composés. Bloquent le visuel — donc X / Facebook — les seuls contrôles qui
 * portent sur ce que l'IMAGE montre : contrôle V4.1 du texte dérivé (valeurs approuvées, attribution, concordance des sources), source liée lue en partie ou non
 * constatée, contrôle du visuel. Les contrôles propres à la LÉGENDE (plafond de caractères Instagram, troncature, fraîcheur de la source principale Facebook)
 * restent dans composerInstagram : chaque canal garde ses propres contrôles de texte et de fraîcheur, un défaut de légende ne retient plus X.
 * Spécification identique à celle d'Instagram (même calcul) ⇒ même empreinte, même fichier.
 */
export function specPartagee(c, compo) {
  const comp = composerEvenement(c, compo);
  const { pilote: r, M } = comp;
  if (r.etat === 'BLOQUE') return { ok: false, motifs: r.motifs, comp };
  if (r.facebook?.etat !== 'OK') return { ok: false, motifs: r.facebook?.motifs || ['composition impossible'], comp };
  const post = { paragraphes: versInstagram(r.facebook.paragraphes) };
  post.texte = rendre(post.paragraphes);
  const motifs = [];
  const verif = verifierPost(post, 'instagram', M, compo.site, compo.redirections);
  if (!verif.ok) motifs.push(...verif.controles.filter((k) => !k.ok).map((k) => `contrôle V4.1 « ${k.nom} » : ${k.detail || 'échec'}`));
  const attention = [...r.attention, ...(r.facebook.attention || [])];
  motifs.push(...attention.filter((a) => /source liée/.test(a)));
  // Format expérimental « abonnement » (data/social-format-abonnement.json) : titre avant le lieu, jalons, appel à s'abonner — son propre contrôleur indépendant.
  const abo = formatAbonnementPour(c.case_id, comp.entree, compo);
  const spec = abo ? specAbonnement(c.type, post, comp.M) : specVisuel(c.type, post, comp.entree?.statut_judiciaire ?? null);
  const vv = abo ? verifierVisuelAbonnement(spec, post, c.type, comp.M) : verifierVisuel(spec, post, c.type, comp.entree);
  if (!vv.ok) motifs.push(...vv.controles.filter((k) => !k.ok).map((k) => `contrôle du visuel « ${k.nom} » : ${k.detail || 'échec'}`));
  // Détecteur de noms (30/12) : le texte alternatif (publié avec l'image sur X et Facebook) a son propre contrôle — « forte » bloque le visuel, « revue » est signalé ;
  // le niveau « revue » de la légende l'est aussi (les valeurs incrustées sont contrôlées par verifierVisuel / verifierVisuelAbonnement → gardes).
  const nomsAlt = gardesNoms(texteAlternatif(spec) ?? '');
  motifs.push(...nomsAlt.bloquants.map((b) => `texte alternatif : ${b}`));
  attention.push(...gardesNoms(post.texte).attention, ...nomsAlt.attention.map((a) => `texte alternatif : ${a}`));
  return { ok: !motifs.length, motifs: [...new Set(motifs)], comp, post, spec, specHash: empreinteSpec(spec), verif, vv, attention };
}

/** Contenu validé (hors image) : légende + spécification du visuel + gabarit. Sert de clé de proposition et de comparaison au recontrôle. */
export const contenuDe = (ig) => sha256(jsonCanonique({ texte: ig.texte, spec_hash: ig.specHash ?? ig.spec_hash, gabarit: gabaritDe(ig.spec) }));

/** IDENTITÉ IMMUABLE : affaire + événement + version approuvée + sources + légende + spécification + empreinte du contenu de l'image + URL + canal. */
export function identiteInstagram(c, ig, image) {
  const base = { case_id: c.case_id, event_key: cleEvenementDe(c), type: c.type, event_id: c.event_id ?? null, statut_apres: c.statut_apres ?? null, fiche_hash: ig.comp.fiche_hash };
  const bloc = { texte: ig.texte, source: ig.source, spec: ig.spec, spec_hash: ig.specHash, gabarit: gabaritDe(ig.spec), contenu: contenuDe(ig), image };
  return { ...base, canal: CANAL_INSTAGRAM, canaux: { instagram: { ...bloc, empreinte: sha256(jsonCanonique({ ...base, canal: CANAL_INSTAGRAM, texte: bloc.texte, source: bloc.source, spec_hash: bloc.spec_hash,
    gabarit: gabaritDe(ig.spec), image_sha256: image.sha256, image_url: image.url })) } } };
}

// ---------------------------------------------------------------------
// IMAGE : rendu → hébergement → relecture DISTANTE (c'est cette relecture, pas le rendu local, qui prouve que Buffer verra bien ces octets). Échec ⇒ silence.
// ---------------------------------------------------------------------
/** @param {{rendre:Function, publier:Function, lire:Function}} imageDeps */
export const dimensionsDe = (spec) => (spec?.gabarit === 'sny-v2' && MISES[spec.mise] ? MISES[spec.mise] : { largeur: LARGEUR, hauteur: HAUTEUR });
export async function produireImage(spec, c, imageDeps) {
  const { largeur, hauteur } = dimensionsDe(spec);
  const { png } = await imageDeps.rendre({ html: htmlDe(spec), largeur, hauteur });
  const sha = empreinteImage(png);
  const { url } = await imageDeps.publier({ chemin: `ig/${c.case_id.toLowerCase()}/${sha.slice(0, 16)}.png`, png });
  return controlerImageDistante({ url, attendu: sha, imageDeps, largeur, hauteur });
}
/** Relit l'URL publique : HTTP 200, type image/png, format attendu (1080×1350 par défaut ; 1600×900 pour le visuel X), octets dont l'empreinte est CELLE attendue. @returns {Promise<{url,sha256,largeur,hauteur,octets}>} throws Error */
export async function controlerImageDistante({ url, attendu, imageDeps, largeur = LARGEUR, hauteur = HAUTEUR }) {
  if (!/^https:\/\/[^\s]+$/.test(String(url))) throw new Error('URL du média non HTTPS');
  const r = await imageDeps.lire(url);
  if (r.status !== 200) throw new Error(`média injoignable (HTTP ${r.status})`);
  if (!/^image\/png\b/i.test(String(r.contentType || ''))) throw new Error(`type de média inattendu (${String(r.contentType).slice(0, 40)})`);
  const d = pngDimensions(r.png);
  if (!d || d.largeur !== largeur || d.hauteur !== hauteur) throw new Error(`format du média inattendu (attendu ${largeur}×${hauteur})`);
  if (r.png.length > LIMITE_OCTETS_IMAGE) throw new Error(`média trop lourd (${Math.round(r.png.length / 1024)} Ko > 5 Mo, plafond de X)`);
  const sha = empreinteImage(r.png);
  if (attendu && sha !== attendu) throw new Error('empreinte du média distant différente de celle validée');
  return { url, sha256: sha, largeur: d.largeur, hauteur: d.hauteur, octets: r.png.length };
}

/**
 * TEXTE ALTERNATIF du visuel, tiré de la spécification VALIDÉE (jamais d'appel de modèle) : lieu, libellé, faits, réserves, sources — le contexte n'est ajouté que s'il tient.
 * Au-delà de LIMITE_ALT sans le contexte : null (aucun texte alternatif plutôt qu'un texte coupé).
 */
export function texteAlternatif(spec) {
  if (spec?.format === 'abonnement') { const t = texteAlternatifAbonnement(spec); return [...t].length <= LIMITE_ALT ? t : null; }
  const lieu = `${spec.commune}${spec.departement ? ` (${spec.departement})` : ''}`;
  const tete = `Carte Sous nos yeux — ${spec.kicker}. ${lieu}${spec.etablissement ? `, ${spec.etablissement}` : ''} : ${spec.libelle}${spec.qualif ? ` pour ${spec.qualif}` : ''}.`;
  for (const ctx of [spec.contexte, []]) {
    const t = [tete, ...spec.faits, ...ctx, ...spec.reserves, ...spec.sources].join(' ');
    if ([...t].length <= LIMITE_ALT) return t;
  }
  return null;
}

// ---------------------------------------------------------------------
// VISUEL PARTAGÉ X · Facebook · Instagram : UN visuel par événement et version éditoriale (même spécification ⇒ même fichier, même URL). Aucun second générateur.
// ---------------------------------------------------------------------
/** Images déjà validées dans des propositions (X / Facebook : identite.image ; Instagram : identite.canaux.instagram). */
export function imagesDeProps(props) {
  return (props || []).flatMap((p) => [p.identite?.image, p.identite?.image_x, p.identite?.canaux?.instagram ? { ...p.identite.canaux.instagram.image, spec_hash: p.identite.canaux.instagram.spec_hash, gabarit: p.identite.canaux.instagram.gabarit } : null])
    .filter((i) => i?.url && i.sha256 && i.spec_hash);
}
/** Réutilise une image déjà hébergée ET relue à l'identique pour la même spécification ; sinon rend et héberge. throws Error */
export async function produireOuReutiliser(spec, specHash, c, imageDeps, existantes = []) {
  for (const e of existantes) {
    if (e.spec_hash !== specHash || e.gabarit !== gabaritDe(spec)) continue;
    try { return await controlerImageDistante({ url: e.url, attendu: e.sha256, imageDeps, ...dimensionsDe(spec) }); } catch { /* absente ou altérée : on passe à la suivante, puis au rendu */ }
  }
  return produireImage(spec, c, imageDeps);
}
/**
 * Visuel d'un événement pour X / Facebook : composition Instagram (PURE : mêmes contrôles de la légende et du visuel), puis image (rendu, hébergement, relecture distante).
 * Indisponible ⇒ { ok:false, motifs } : aucun canal ne part sans image. ecrire=false : aucun rendu (plan).
 * @returns {Promise<{ok:boolean, motifs?:string[], spec?:object, spec_hash?:string, gabarit?:string, alt?:string|null, image?:object|null}>}
 */
export async function visuelPartage({ c, compo, imageDeps, ecrire, existantes = [] }) {
  const ig = specPartagee(c, compo);
  if (!ig.ok) return { ok: false, motifs: ig.motifs.map((m) => `visuel : ${m}`) };
  // X : composition paysage PROPRE (charte sny-v2, 1600 × 900) — même contenu contrôlé, autre mise en page ; jamais un recadrage du portrait.
  const specX = specPaysage(ig.spec);
  const v = { ok: true, spec: ig.spec, spec_hash: ig.specHash, gabarit: gabaritDe(ig.spec), alt: texteAlternatif(ig.spec), image: null, ...(specX ? { spec_x: specX, spec_x_hash: empreinteSpec(specX), image_x: null } : {}) };
  if (!ecrire) return v;
  if (!imageDeps) return { ok: false, motifs: ['visuel : rendu et hébergement non configurés'] };
  try {
    const image = await produireOuReutiliser(ig.spec, ig.specHash, c, imageDeps, existantes);
    return { ...v, image, ...(specX ? { image_x: await produireOuReutiliser(specX, v.spec_x_hash, c, imageDeps, existantes) } : {}) };
  }
  catch (e) { return { ok: false, motifs: [`visuel indisponible : ${String(e.message).slice(0, 160)}`] }; }
}
/**
 * Recontrôle, juste avant l'envoi, du visuel VALIDÉ par le GO : la spécification recomposée est celle de la proposition ET le fichier est toujours servi à l'identique.
 * @returns {Promise<{motif?:string, image?:object, alt?:string|null}>} motif = « obsolete: … » | « bloque: … »
 */
/** Mise en page paysage (X) d'une spécification sny-v2 ; null pour les gabarits antérieurs (un seul visuel commun). PURE. */
export const specPaysage = (spec) => (spec?.gabarit === 'sny-v2' && spec.mise === 'portrait' ? { ...spec, mise: 'paysage' } : null);
export async function recontroleVisuel({ c, compo, stock, stockX = null, imageDeps }) {
  if (!stock?.url || !stock?.sha256 || !stock?.spec_hash) return { motif: 'obsolete: proposition antérieure au visuel partagé (aucune image validée par le GO)' };
  // Détecteur de noms (31/12) : le texte alternatif PUBLIÉ est celui enregistré dans la proposition (y compris une proposition antérieure à la fusion) — il est recontrôlé tel quel.
  const altNom = [stock.alt, stockX?.alt].flatMap((a) => gardesNoms(a ?? '').bloquants);
  if (altNom.length) return { motif: `bloque: texte alternatif validé : ${[...new Set(altNom)].join(' ; ')}` };
  const ig = specPartagee(c, compo);
  if (!ig.ok) return { motif: `bloque: le visuel n’est plus composable (${ig.motifs.join(' ; ').slice(0, 160)})` };
  if (ig.specHash !== stock.spec_hash || stock.gabarit !== gabaritDe(ig.spec)) return { motif: 'obsolete: le visuel validé a changé (spécification ou gabarit)' };
  if (!imageDeps) return { motif: 'bloque: contrôle de l’image impossible (hébergement non configuré)' };
  const specX = specPaysage(ig.spec);
  if (specX && (!stockX?.url || stockX.spec_hash !== empreinteSpec(specX))) return { motif: 'obsolete: le visuel X validé a changé (ou est absent de la proposition)' };
  try {
    const image = await controlerImageDistante({ url: stock.url, attendu: stock.sha256, imageDeps, ...dimensionsDe(ig.spec) });
    const image_x = specX ? await controlerImageDistante({ url: stockX.url, attendu: stockX.sha256, imageDeps, ...dimensionsDe(specX) }) : null;
    return { image, image_x, alt: texteAlternatif(ig.spec) };
  }
  catch (e) { return { motif: `bloque: le visuel validé n’est plus servi à l’identique (${String(e.message).slice(0, 120)})` }; }
}

// ---------------------------------------------------------------------
// TELEGRAM. PURE.
// ---------------------------------------------------------------------
const jourFr = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}${/^\d{4}-\d{2}$/.test(String(iso)) ? '-15' : ''}T12:00:00Z`).toLocaleDateString('fr-FR', { ...(/^\d{4}-\d{2}$/.test(String(iso)) ? {} : { day: 'numeric' }), month: 'long', year: 'numeric', timeZone: 'UTC' }) : 'date inconnue'); // mois seul : jamais un jour
export function affichageDe(c, ig, site) {
  const e = ig.comp.entree, evt = ig.comp.evt;
  return { etablissement: etablissementPublic(e) ?? 'établissement sans nom public', commune: e.commune, evenement: c.type === 'new_case' ? 'Nouvelle affaire' : `Évolution judiciaire : ${c.statut_avant ?? '?'} → ${c.statut_apres}${evt?.date ? ` (${jourFr(evt.date)})` : ''}`,
    fiche: `${site}/affaires/${c.case_id.toLowerCase()}/`, reserves: ig.reserves, controles: ig.controles.length, exception: ig.comp.exceptionFraicheur ?? null,
    lecture: lectureEditoriale(ig.comp), ajout: !!ig.comp.ajout, priorite: ig.comp.priorite ? `${ig.comp.priorite.rang} — ${ig.comp.priorite.motif} · fraîcheur : ${horlogeDe(ig.comp, ig.comp.now ?? Date.now())}` : null };
}
export function messagePropositionInstagram({ id8, ident, affichage, expire_at, now, amorcage }) {
  const ig = ident.canaux.instagram, a = affichage, src = ig.source;
  const age = ageJours(src.publie_le, now);
  const o = (n) => (n < 1024 ? `${n} o` : `${Math.round(n / 1024)} Ko`);
  let t = `📸 <b>RELAIS SOCIAL — proposition INSTAGRAM</b> (${id8})\n<b>${esc(a.etablissement)} — ${esc(a.commune)}</b>\n${esc(a.evenement)}\n`
    + (amorcage ? '🧪 <b>Première publication contrôlée</b> : exception d’amorçage, limitée à CET événement et au canal Instagram — ce n’est pas une réouverture de l’historique.\n' : '')
    + (ident.apport ? `🔁 <b>Reprend la proposition ${esc(ident.apport.reprend)}</b> (expirée sans GO) — apport documentaire : ${esc(libelleApport(ident.apport.source))}${ident.apport.fin ? ` ; fenêtre de l’événement jusqu’au ${jourFr(ident.apport.fin)}` : ''}\n` : '')
    + `Source : ${esc(src.media)}, ${jourFr(src.publie_le)}${age != null ? ` (il y a ${Math.max(0, Math.floor(age))} j)` : ''} — ${esc(src.url)}\n`
    + (a.priorite ? `Priorité : ${esc(a.priorite)}\n` : '')
    + `Fiche SNY : ${esc(a.fiche)}\n`
    + `Contrôles : T0 global ✓ · ${amorcage ? 'amorçage nommé' : 'point de départ Instagram'} ✓ · fiche approuvée et servie (empreinte ${esc(ident.fiche_hash)}) ✓ · légende V4.1 + vérificateur ✓ · contrôleur du visuel ✓ · ${a.ajout ? `source lue ✓ · affaire ancienne : mise en ligne sur SNY depuis moins de ${FENETRE_SOURCE_JOURS} j ✓` : a.exception ? `source lue ✓ · ⚠️ EXCEPTION à la règle des ${FENETRE_SOURCE_JOURS} jours décidée par ${esc(a.exception.decide_par)} le ${esc(a.exception.le)}` : `source &lt; ${FENETRE_SOURCE_JOURS} j lue ✓`} · image hébergée et relue (${ig.image.largeur}×${ig.image.hauteur}, ${o(ig.image.octets)}, empreinte ${esc(ig.image.sha256.slice(0, 12))}) ✓`
    + (a.reserves?.length ? `\n⚠️ Réserves : ${esc(a.reserves.join(' ; ').slice(0, 500))}` : '')
    + (a.lecture ? `\n\n${a.lecture}` : '')
    + `\n\n<b>Visuel</b> (envoyé dans le message précédent) : ${esc(ig.image.url)}\n<b>Légende Instagram</b> (${[...ig.texte].length} car.)\n<pre>${esc(ig.texte)}</pre>\n`
    + `\nValable jusqu’au ${new Date(expire_at).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. Le GO porte sur CE visuel et CETTE légende, exactement : si l’un d’eux, la fiche, une source ou l’URL de l’image change, il ne vaut plus. Sans GO, rien n’est publié : la proposition expire. La publication est programmée avec un délai d’annulation.`;
  if (t.length > 4000) t = t.replace(/\n⚠️ Réserves : [^\n]*/, () => ligneReservesAbregee(a.reserves, esc));   // un nom possible reste visible
  // La lecture éditoriale cède en premier (jamais la légende ni les contrôles) : une seule notification, sous la limite de Telegram.
  if (t.length > 4000 && a.lecture) t = t.replace(`\n\n${a.lecture}`, '\n\n🧭 Lecture éditoriale : voir la proposition X / Facebook (message trop long)');
  return t;
}
export const boutonsInstagram = (id8) => ({ inline_keyboard: [[{ text: 'GO Instagram', callback_data: `sny:SG:I:${id8}` }]] });
export const legendePhoto = (ident) => `Visuel Instagram exact — ${ident.canaux.instagram.image.largeur}×${ident.canaux.instagram.image.hauteur}, empreinte ${ident.canaux.instagram.image.sha256.slice(0, 12)}`;

// ---------------------------------------------------------------------
// PHASE 1 — PROPOSER. Silence si rien d'éligible (aucune recherche historique pour « remplir »).
// deps = { port, compo, activation, holds, igRow, canalConfigure, amorcage:string|null, ledger, envoyer, envoyerPhoto, image:{rendre,publier,lire}, log, ecrire, servi, ficheServie }
// ---------------------------------------------------------------------
/** Un événement est dans le périmètre d'Instagram : après le point de départ du canal, ou l'UN événement d'amorçage nommé. */
export function dansPerimetreInstagram(c, act, amorcageCle) {
  const amorcage = !!amorcageCle && amorcageCle === cleEvenementDe(c);
  return { amorcage, ok: amorcage || apresPointDepart(c, act.t0) };
}

/**
 * Les contrôles d'Instagram pour UN événement DU périmètre, sans rien écrire ni envoyer (décisions antérieures, journal, éligibilité, pare-feu, légende et visuel). Partagés par le passage
 * Instagram autonome et par la proposition COMMUNE (relais-social.mjs). `rejouer` : un contenu déjà proposé peut l'être de nouveau (reproposition ciblée) ; `ignorer` : propositions
 * (id) qui vont être refermées et ne comptent donc pas.
 * @returns {Promise<{etat:'ignore'}|{etat:'ouverte', ouverte:object}|{etat:'silence', motif:string}|{etat:'ok', ig:object, contenu:string, amorcage:boolean}>}
 */
export async function examinerInstagram({ c, base, deps, act, rejouer = false, ignorer = new Set() }) {
  const { port, compo, activation, holds, ledger } = deps;
  const now = compo.now;
  const amorcage = !!deps.amorcage && deps.amorcage === base;
  // Ne valent plus décision pour cet événement : un GO dont la publication a échoué puis été RELANCÉE par l'éditeur (« relance: … », data/relais-relancer.json), et un GO
  // NON EXÉCUTÉ au recontrôle (« obsolete: … », « bloque: … ») — le message promet alors une nouvelle proposition si l'événement reste éligible (05/12, FR-2026-0005).
  const toutes = (await port.propositionsInstagramDeEvenement(base)).filter((p) => !ignorer.has(p.proposal_id));
  // Une proposition expirée SANS notification Telegram (10/12/2026) n'a jamais été vue : ni décision, ni « contenu déjà proposé » — reproposée sous une clé distincte.
  const nonNotifiees = toutes.filter((p) => RE_NON_NOTIFIEE.test(String(p.resolution ?? '')));
  const props = toutes.filter((p) => !/^(?:relance|obsolete|bloque):/.test(String(p.resolution ?? '')) && !RE_NON_NOTIFIEE.test(String(p.resolution ?? '')));
  const ouverte = props.find((p) => !p.decision && !p.resolution && new Date(p.expire_at) > now);
  if (props.some((p) => p.decision === 'GO_I' || p.decision === 'REFUS')) return { etat: 'ignore' };       // décidé : jamais reproposé
  if (await ledger.lire(base, CANAL_INSTAGRAM)) return { etat: 'ignore' };                                  // déjà diffusé (ou en cours) sur Instagram : une seule fois par événement
  if (ouverte) return { etat: 'ouverte', ouverte };                                                         // en attente de clic
  const ctx = { t0: activation.t0, now, holds, entree: compo.cases.get(c.case_id) ?? null, ficheHash: compo.ev.fiches_approuvees?.[c.case_id]?.hash ?? null, dossierCourant: compo.dossierFiche?.(c.case_id)?.d ?? null,
    servi: deps.servi(c.case_id), ficheServie: await deps.ficheServie(c.case_id), proposition: false, ledger: false };
  const v = evaluerCandidat({ ...c, event_key: base }, ctx);
  if (!v.ok) return { etat: 'silence', motif: v.raisons.join(' ; ') };
  const pf = controlerPareFeu({ event_key: base, canal: CANAL_INSTAGRAM, diffusions: await port.diffusionsDeAffaire(c.case_id, new Date(now.getTime() - 36 * HEURE)), now });
  if (pf.length) return { etat: 'silence', motif: pf.join(' ; ') };
  const ig = composerInstagram({ ...c, event_key: base }, compo);
  if (!ig.ok) return { etat: 'silence', motif: ig.motifs.join(' ; ') };
  const contenu = contenuDe(ig);
  if (!rejouer && props.some((p) => p.identite?.canaux?.instagram?.contenu === contenu)) return { etat: 'ignore' }; // même contenu déjà proposé (expiré, obsolète) : jamais reproposé à l'identique
  // UN ÉVÉNEMENT, UNE FENÊTRE (doctrine du 30/12, drapeau) : après une expiration NOTIFIÉE, un contenu différent ne suffit plus (correction, bascule d'horloge, visuel) —
  // seul un apport documentaire substantiel, dans la fenêtre encore ouverte de l'événement, rouvre une proposition. Même décision que X / Facebook.
  let apport = null;
  const expirees = props.filter(expireeNotifiee);
  if (!rejouer && expirees.length && unEvenementActif(compo)) {
    const d = decisionApresExpiration({ expiree: expirees[expirees.length - 1], premiere: props[0], comp: ig.comp, now });
    if (!d.ok) return { etat: 'silence', motif: d.motif };
    apport = { reprend: d.reprend, source: d.apport, fin: d.fin ? d.fin.toISOString() : null };
  }
  const deja = nonNotifiees.filter((p) => p.identite?.canaux?.instagram?.contenu === contenu);
  return { etat: 'ok', ig, contenu, amorcage, ...(apport ? { apport } : {}), ...(deja.length ? { reprise: String(deja[deja.length - 1].proposal_id).slice(0, 4) } : {}) };
}

/** Crée la proposition Instagram (ligne propre, clé `<événement>#instagram:<empreinte>`) avec l'image DÉJÀ produite (`cle` : clé distincte quand une proposition de même contenu vient d'être refermée). null = un autre passage vient de la créer. `commun` : jointe au message X / Facebook. */
export async function creerPropositionInstagram({ c, base, ex, image, deps, expire_at, commun = false, cle = null }) {
  const ident = identiteInstagram({ ...c, event_key: base }, ex.ig, image);
  ident.affichage = affichageDe(c, ex.ig, deps.compo.site);
  ident.amorcage = ex.amorcage;
  if (ex.apport) ident.apport = ex.apport;
  if (commun) ident.commun = true;
  return deps.port.creerProposition({ event_key: cle ?? cleProposition(base, ex.contenu), case_id: c.case_id, type_event: c.type, identite: ident, texte_x: null, texte_facebook: null, canaux_proposes: [CANAL_INSTAGRAM],
    empreinte_x: null, empreinte_facebook: null, expire_at });
}

export async function proposerInstagram(deps) {
  const { port, compo, activation, log, ecrire } = deps;
  // Bilan EXHAUSTIF (10/12) : chaque candidat tombe dans exactement une case — hors périmètre, déjà traité, en attente de clic, silence, éligible (plan), créée, concurrente, reportée.
  const bilan = { candidats: 0, proposees: 0, bloquees: 0, envoyees: 0, hors_perimetre: 0, deja_traitees: 0, ouvertes: 0, eligibles_plan: 0, concurrentes: 0, reportees: 0 };
  const act = verifierActivationInstagram({ activation, igRow: deps.igRow, now: compo.now, canalConfigure: deps.canalConfigure });
  if (!act.actif) { log(`instagram inactif : ${act.raisons.join(' ; ')}`); return bilan; }
  const now = compo.now;
  if (estJourDePause(now, deps.pauses)) { log('instagram : pause éditoriale — aucune proposition aujourd’hui (matière réévaluée à la reprise)'); bilan.en_pause = true; return bilan; }
  const candidats = await port.candidats(activation.t0);
  bilan.candidats = candidats.length;
  for (const c of candidats) {
    const base = cleEvenementDe(c);
    const p0 = dansPerimetreInstagram(c, act, deps.amorcage);
    if (!p0.ok) { bilan.hors_perimetre++; continue; }
    if (bilan.proposees >= MAX_PROPOSITIONS_PAR_PASSAGE) { bilan.reportees = candidats.length - candidats.indexOf(c); log('· plafond de propositions par passage atteint : suite au prochain passage'); break; }
    const ex = await examinerInstagram({ c, base, deps, act });
    if (ex.etat === 'ignore') { bilan.deja_traitees++; continue; }
    if (ex.etat === 'ouverte') {                                                                       // proposition en attente de clic : on ne fait que renvoyer le message s'il n'est pas parti
      const t = ex.ouverte.telegram_message_id == null ? null : Number(ex.ouverte.telegram_message_id);
      bilan.ouvertes++;
      if (ecrire && (t === null || t === -1)) bilan.envoyees += await envoyer({ prop: ex.ouverte, deps, now }) ? 1 : 0;
      continue;
    }
    if (ex.etat === 'silence') { bilan.bloquees++; log(`· instagram ${c.type} ${c.case_id} : SILENCE — ${motifsPublics(ex.motif)}`); continue; }
    if (!ecrire) { bilan.eligibles_plan++; log(`· instagram ${c.type} ${c.case_id} : ÉLIGIBLE${ex.amorcage ? ' (amorçage)' : ''} — plan, ni rendu, ni enregistrement, ni envoi`); continue; }
    let image;
    try { image = await produireOuReutiliser(ex.ig.spec, ex.ig.specHash, c, deps.image, imagesDeProps(await port.propositionsDeEvenement(base))); }
    catch (e) { bilan.bloquees++; log(`· instagram ${c.type} ${c.case_id} : SILENCE — visuel impossible (${motifsPublics(e.message)})`); continue; }
    const cree = await creerPropositionInstagram({ c, base, ex, image, deps, expire_at: new Date(now.getTime() + VALIDITE_PROPOSITION_H * HEURE), cle: ex.reprise ? `${cleProposition(base, ex.contenu)}-n${ex.reprise}` : null });
    if (!cree) { bilan.concurrentes++; continue; }                                                   // un autre passage vient de la créer
    bilan.proposees++;
    log(`· instagram ${c.type} ${c.case_id} : proposition créée${ex.amorcage ? ' (amorçage)' : ''}`);
    bilan.envoyees += await envoyer({ prop: cree, deps, now }) ? 1 : 0;
  }
  log(`instagram : ${bilan.candidats} candidat(s) après T0 global, ${bilan.hors_perimetre} antérieur(s) au point de départ du canal (ignorés), ${bilan.deja_traitees} déjà décidé(s), diffusé(s) ou proposé(s) à l’identique, ${bilan.ouvertes} en attente de clic, ${bilan.eligibles_plan} éligible(s) en plan, ${bilan.proposees} proposition(s) créée(s), ${bilan.concurrentes} créée(s) par un passage concurrent, ${bilan.bloquees} silence(s), ${bilan.reportees} reporté(s) (plafond)`);
  return bilan;
}

/** Envoi Telegram : le visuel EXACT d'abord, puis la proposition (légende intégrale + boutons). Réclamation atomique : une seule fois. Échec ⇒ rendu, nouvel essai au passage suivant. */
async function envoyer({ prop, deps, now }) {
  const { port, log, compo } = deps;
  const id8 = String(prop.proposal_id).slice(0, 8);
  const ident = prop.identite;
  if (!ident?.canaux?.instagram?.image?.url) { log(`· proposition ${id8} : identité incomplète, rien envoyé`); return false; }
  const rec = await port.reclamerEnvoi(prop.proposal_id);
  if (!rec) return false;
  try {
    if (rec?.incertain) await deps.envoyer(`⚠️ Renvoi de la proposition ${id8} : un premier envoi a peut-être déjà atteint ce fil (réclamation interrompue). Un seul GO compte.`);
    await deps.envoyerPhoto(ident.canaux.instagram.image.url, legendePhoto(ident));
    const mid = await deps.envoyer(messagePropositionInstagram({ id8, ident, affichage: ident.affichage, expire_at: prop.expire_at, now: now ?? compo.now, amorcage: !!ident.amorcage }), boutonsInstagram(id8));
    await port.noterEnvoi(prop.proposal_id, mid);
    log(`· proposition ${id8} (${prop.case_id}) envoyée sur Telegram (visuel + légende)`);
    return true;
  } catch (e) {
    await port.libererEnvoi(prop.proposal_id);
    log(`· proposition ${id8} : envoi Telegram impossible (${String(e.message).slice(0, 80)}) — nouvel essai au prochain passage`);
    return false;
  }
}

// ---------------------------------------------------------------------
// PHASE 2 — PUBLIER : uniquement les propositions GO_I, après recontrôle COMPLET (éligibilité, légende, visuel, empreinte du contenu de l'image distante).
// deps (en plus) = { buffer, channelId, delaiMin, alerter }
// ---------------------------------------------------------------------
export async function publierInstagram(deps) {
  const { port, compo, activation, holds, ledger, log, ecrire, buffer, channelId, delaiMin = 15, alerter } = deps;
  const bilan = { go: 0, publiees: 0, obsoletes: 0, bloquees: 0 };
  if (!activation.actif || !ecrire) return bilan;
  // Silence = zéro publication : une proposition sans décision et expirée est refermée ici aussi (le passage X / Facebook le fait déjà : la clause « decision is null » rend le doublon sans effet).
  await refermerExpirees({ port, now: compo.now, log, alerter });
  const aTraiter = await port.propositionsInstagramAvecGo();
  if (!aTraiter.length) return bilan;
  const now = compo.now;
  if (estJourDePause(now, deps.pauses) || estJourDePause(new Date(now.getTime() + delaiMin * 6e4), deps.pauses)) { log(`instagram : pause éditoriale — ${aTraiter.length} GO en attente de la reprise`); bilan.enPause = aTraiter.length; return bilan; }
  const candidats = await port.candidats(activation.t0);
  for (const p of aTraiter) {
    bilan.go++;
    const id8 = String(p.proposal_id).slice(0, 8);
    if (p.decided_at && pauseEntre(p.decided_at, now, deps.pauses)) log(`· instagram ${id8} : ${NOTE_GO_PAUSE}`);   // recontrôle complet ci-dessous, jamais invalidé par la seule pause
    const base = cleBase(p.event_key);
    const stock = p.identite?.canaux?.instagram;
    const ligne = await ledger.lire(base, CANAL_INSTAGRAM);
    let bloque = null;
    if (!ligne || ligne.etat === 'reserve') {                      // « reserve » = réponse incertaine : diffuserCanal la réconcilie, après recontrôle
      if (!stock?.image?.url || !stock?.texte || !stock?.spec_hash) bloque = 'obsolete: identité enregistrée incomplète';
      else if (!channelId || !deps.canalConfigure) bloque = 'bloque: canal Instagram non configuré';
      else {
        const c = candidats.find((x) => cleEvenementDe(x) === base);
        if (!c) bloque = 'obsolete: événement introuvable ou modifié depuis la proposition';
        else {
          const cc = { ...c, event_key: base };
          const v = evaluerCandidat(cc, { t0: activation.t0, now, holds, entree: compo.cases.get(c.case_id) ?? null, ficheHash: compo.ev.fiches_approuvees?.[c.case_id]?.hash ?? null, dossierCourant: compo.dossierFiche?.(c.case_id)?.d ?? null,
            servi: deps.servi(c.case_id), ficheServie: await deps.ficheServie(c.case_id), proposition: false, ledger: false });
          const pf = v.ok ? controlerPareFeu({ event_key: base, canal: CANAL_INSTAGRAM, diffusions: await port.diffusionsDeAffaire(c.case_id, new Date(now.getTime() - 36 * HEURE)), now }) : [];
          if (!v.ok) bloque = `bloque: ${v.raisons.join(' ; ')}`;
          else if (pf.length) bloque = `bloque: ${pf.join(' ; ')}`;
          else {
            const ig = composerInstagram(cc, compo);
            if (!ig.ok) bloque = `bloque: Instagram n’est plus publiable (${ig.motifs.join(' ; ').slice(0, 200)})`;
            else if (ig.texte !== stock.texte || ig.specHash !== stock.spec_hash || stock.gabarit !== gabaritDe(ig.spec) || ig.comp.fiche_hash !== p.identite.fiche_hash
              || sha256(jsonCanonique(ig.source)) !== sha256(jsonCanonique(stock.source))) bloque = 'obsolete: l’ensemble validé (affaire, événement, version approuvée, sources, légende, visuel) a changé';
            else {
              try {
                const image = await controlerImageDistante({ url: stock.image.url, attendu: stock.image.sha256, imageDeps: deps.image });
                const rec = identiteInstagram(cc, ig, image).canaux.instagram.empreinte;
                if (rec !== stock.empreinte) bloque = 'obsolete: l’empreinte de l’ensemble (légende + visuel + URL) ne correspond plus à celle validée';
              } catch (e) { bloque = `bloque: le visuel validé n’est plus servi à l’identique (${String(e.message).slice(0, 120)})`; }
            }
          }
        }
      }
    }
    if (bloque) {
      // Un GO périmé n'autorise rien : il portait sur UN ensemble (légende + visuel + URL), pas sur « Instagram » en général.
      await port.resoudre(p.proposal_id, bloque);
      if (bloque.startsWith('obsolete')) bilan.obsoletes++; else bilan.bloquees++;
      await alerter(`🛑 <b>GO Instagram non exécuté</b> (${id8}) : ${esc(bloque.replace(/^(obsolete|bloque): /, ''))}. Aucune publication. Le GO donné ne vaut plus ; une nouvelle proposition sera faite si l’événement reste éligible.`);
      log(`· proposition ${id8} [instagram] : ${motifsPublics(bloque)}`);
      continue;
    }
    let incertain = false;
    try {
      const r = await diffuserCanal({ ev: { event_key: base, type: p.type_event, case_id: p.case_id }, canal: CANAL_INSTAGRAM, texte: stock?.texte ?? ligne?.texte, channelId, imageUrl: stock?.image?.url ?? null, lien: null, ledger, buffer, now, delaiMin, alerter });
      log(`· proposition ${id8} [instagram] : ${r.action}${r.etat ? ` (${r.etat})` : ''}`);
      if (r.action === 'echec') await alerter(`⚠️ <b>Diffusion Instagram refusée par Buffer</b> (${id8}) : ${esc(r.erreur)}`);
      if (['incertain', 'attente'].includes(r.action)) incertain = true;
    } catch (e) { incertain = true; log(`· proposition ${id8} [instagram] : erreur technique isolée (${String(e.message).slice(0, 80)})`); }
    const l = await ledger.lire(base, CANAL_INSTAGRAM);
    const parti = !!l && l.etat !== 'reserve';
    if (!incertain && parti) { await port.resoudre(p.proposal_id, 'publie'); bilan.publiees++; }
    if (parti && !p.notif_programme_at) {
      await port.noterNotif(p.proposal_id, 'programme');
      await alerter(`🕒 <b>Publication Instagram programmée</b> (${id8}) : envoi dans ~${delaiMin} min. Annulable avant l’envoi si la fiche est retirée ; sinon, aucune action requise.`);
    }
  }
  return bilan;
}

/** Après suivi du journal : une confirmation unique, avec le permalien Instagram, quand la publication est réellement partie (état envoyé / vérifié — jamais « accepté par Buffer »). */
export async function confirmerInstagram({ port, ledger, alerter }) {
  let n = 0;
  for (const p of await port.propositionsAConfirmer()) {
    if (!(p.canaux_autorises || []).includes(CANAL_INSTAGRAM)) continue;
    const l = await ledger.lire(cleBase(p.event_key), CANAL_INSTAGRAM);
    if (!l || !['envoye', 'verifie'].includes(l.etat)) continue;
    await port.noterNotif(p.proposal_id, 'publie');
    await alerter(`📸 <b>Publié sur Instagram</b> (${String(p.proposal_id).slice(0, 8)}) : ${l.permalien ? esc(l.permalien) : 'envoyé (permalien non encore disponible)'}`);
    n++;
  }
  return n;
}

/** Un passage Instagram : proposer → publier les GO recontrôlés → confirmer. (Le suivi et les retraits des lignes ouvertes du journal sont faits par suivreEtRetirer, commun aux trois canaux.) */
export async function cycleInstagram(deps) {
  const propositions = await proposerInstagram(deps);
  if (!deps.ecrire) return { propositions };
  const publications = await publierInstagram(deps);
  const confirmees = await confirmerInstagram(deps);
  return { propositions, publications, confirmees };
}
