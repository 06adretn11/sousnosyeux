// Relais des contenus de FOND « Après les annonces » (mission du 23/12/2026).
//
// Même circuit que l'actualité, sans dispositif nouveau : une proposition (relais_social_propositions, type_event 'fond'), un message Telegram avec les visuels
// EXACTS, un bouton GO par réseau, un recontrôle complet avant l'envoi, le même journal diffusions_sociales et le même diffuserCanal (Buffer).
//
// Inerte par défaut : rien ne se passe sans SNY_RELAIS_FOND=1 ET la migration 037 appliquée (port.fondPossible()). Les jours de pause, rien n'est proposé ni publié.
// La matière vient UNIQUEMENT des pages publiées et validées : data/pages-editoriales/paris.json et ressources-parents.json (statut publie, règle P9 du référentiel),
// indépendamment de la publication automatique des pages. L'éditorial (angles, textes, cartes, délais de reprise) est dans apres-annonces.mjs (pur).
//
// Jamais : publication sans GO, média différent de celui montré, reformulation présentée comme nouveauté, acteur sensible sans accord, message privé ou relance.
import { sujetsDepuisMatiere, qualifierSujet, composerSujet, verifierComposition, selectionnerDuJour, DELAIS_REPRISE_J } from './apres-annonces.mjs';
import { htmlCarte, texteAlternatifCarte, MISES } from './visuels-sny.mjs';
import { controlerImageDistante } from './relais-instagram.mjs';
import { empreinteImage } from './instagram-visuel.mjs';
import { estJourDePause, pauseEntre, NOTE_GO_PAUSE } from './pauses-sociales.mjs';
import { esc, regrouper, boutonsProposition, refermerExpirees, jourParis, VALIDITE_PROPOSITION_H } from './relais-social.mjs';
import { diffuserCanal } from './diffusion-flux.mjs';

export const TYPE_FOND = 'fond';
export const CANAUX_FOND = Object.freeze(['facebook', 'instagram', 'x']);
export const PARE_FEU_FOND_PAR_JOUR = 2;          // au plus 2 contenus de fond par réseau et par jour (heure de Paris) ; l'actualité n'est jamais comptée ici
export const ESPACEMENT_MIN_H = 4;                // 4 à 6 h entre deux posts d'un même réseau quand c'est possible : un fond attend, une actualité jamais
export const FENETRE_HISTORIQUE_J = 45;               // > plus long délai de reprise (30 j)
export const MAX_FOND_OUVERTES = 2, MAX_FOND_PAR_JOUR = 2;   // anti-empilement Telegram ; le surplus est CONSERVÉ et réexaminé au passage suivant, jamais perdu
const ETATS_NON_EFFECTIFS = ['annule', 'echec', 'reserve'];
const HEURE = 3600e3;
const NOM = { facebook: 'Facebook', instagram: 'Instagram', x: 'X' };

export const actifFond = (env) => String(env?.SNY_RELAIS_FOND ?? '') === '1';
export const caseIdFond = (territoire) => `territoire:${territoire}`;
export const cleFond = (sujet, q = null, jour = null) => `fond|${sujet.id}|${String(sujet.empreinte).slice(0, 12)}${q?.type === 'reprise_identique' && jour ? `|r${jour}` : ''}`;
/** Diffusions EFFECTIVES de fond, lues dans le journal : le sujet et l'empreinte sont dans la clé (fond|<sujet>|<empreinte12>[|r<jour>]). */
export function diffusionsFond(lignes, { sauf = null } = {}) {
  return lignes.filter((d) => d.type_event === TYPE_FOND && !ETATS_NON_EFFECTIFS.includes(d.etat) && d.event_key !== sauf && String(d.event_key).startsWith('fond|'))
    .map((d) => { const [, sujet_id, empreinte] = String(d.event_key).split('|'); return { sujet_id, empreinte, canal: d.canal, date: jourParis(d.created_at) }; });
}
const slugMedia = (territoire) => `territoire-${territoire}`.replace(/[^a-z0-9-]/g, '-').slice(0, 30);

/**
 * Historique éditorial lu dans la base : seules les propositions PUBLIÉES fondent une reprise (« notre publication du… ») ; les propositions restées sans GO
 * bloquent seulement le re-envoi de la même empreinte (aucune relance déguisée).
 */
export function historiqueDe(props, { sauf = null } = {}) {
  const publiees = [], dejaVues = new Map();
  for (const p of props) {
    if (sauf && p.proposal_id === sauf) continue;
    const i = p.identite || {};
    if (!i.sujet_id) continue;
    if (p.resolution === 'publie') publiees.push({ sujet_id: i.sujet_id, date: jourParis(p.decided_at ?? p.created_at), empreinte: i.empreinte_matiere, question: i.question ?? null, angle: i.angle ?? null, categorie: i.categorie ?? null });
    else dejaVues.set(i.empreinte_matiere, jourParis(p.created_at));
  }
  return { publiees, dejaVues };
}

/** Rend une carte, l'héberge, puis la RELIT à l'adresse publique (dimensions + empreinte) : c'est cette relecture qui prouve ce que Buffer verra. */
async function produireCarte(spec, territoire, imageDeps) {
  const { largeur, hauteur } = MISES[spec.mise];
  const { png } = await imageDeps.rendre({ html: htmlCarte(spec), largeur, hauteur });
  const sha = empreinteImage(png);
  const { url } = await imageDeps.publier({ chemin: `ig/${slugMedia(territoire)}/${sha.slice(0, 16)}.png`, png });
  const img = await controlerImageDistante({ url, attendu: sha, imageDeps, largeur, hauteur });
  return { ...img, alt: texteAlternatifCarte(spec), famille: spec.famille, mise: spec.mise };
}

/** Texte Telegram de la proposition : tout ce que la mission demande de voir avant un GO, et rien de plus. */
export function messagesFond({ id8, comp, sujet, ident, expire_at, now }) {
  const pr = comp.presentation;
  const blocs = [];
  blocs.push(`🗂 <b>Proposition de fond — ${esc(pr.titre)}</b> (${id8})\n<b>Pourquoi aujourd’hui</b> : ${esc(pr.pourquoi_aujourdhui)}\n<b>Déclencheur</b> : ${esc(pr.declencheur ?? 'aucun élément daté')}\n<b>Type</b> : ${esc(pr.type)} · <b>Angle</b> : ${esc(pr.angle)}\n<b>Apport SNY</b> : ${esc(pr.apport_sny ?? '—')}\n<b>Question</b> : ${esc(pr.question ?? (pr.reponse ? `remplacée par la réponse publiée : ${pr.reponse}` : '—'))}\n<b>Nouveau ou reprise</b> : ${esc(pr.nouveau)}\n<b>Destination</b> : ${esc(pr.destination)}\n<b>Visuel</b> : famille ${esc(ident.images.portrait.famille)} · ${esc(pr.illustration)}`);
  if (pr.reserves.length) blocs.push(`⚠️ <b>Réserves</b>\n${pr.reserves.map((r) => `• ${esc(r)}`).join('\n')}`);
  for (const k of CANAUX_FOND) {
    const t = ident.textes[k];
    if (t) blocs.push(`<b>${NOM[k]}</b> — texte exact${k === 'x' ? ' (visuel paysage 1600×900)' : ' (visuel portrait 1080×1350)'} :\n<pre>${esc(t)}</pre>`);
  }
  if (ident.textes.facebook_commentaire) blocs.push(`✍️ <b>À PUBLIER MANUELLEMENT (Muse) — premier commentaire Facebook</b>, sous le post une fois en ligne. Non publié par le circuit ; le post reste compréhensible sans lui. Texte exact à copier :\n<pre>${esc(ident.textes.facebook_commentaire)}</pre>`);
  blocs.push(`Valable jusqu’au ${esc(new Date(expire_at).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' }))}. Un bouton = SON réseau, CE texte, CE visuel (tout changement l’annule). Sans GO, rien n’est publié. Revérifié avant l’envoi, avec délai d’annulation.${ident.revue_humaine ? '\n<b>Relecture humaine obligatoire</b> : prise de parole publique.' : ''}`);
  void sujet; void now;
  return regrouper(blocs);
}

/**
 * PHASE 1 — PROPOSER la meilleure matière de fond du jour (une seconde seulement si sa valeur est distincte).
 * deps = { env, port, paris, muse, pauses, now, ecrire, log, envoyer, envoyerPhoto, image, territoire='paris' }
 */
export async function proposerFond(deps) {
  const { port, now, log, ecrire } = deps;
  const territoire = deps.territoire ?? 'paris';
  const bilan = { actif: false, sujets: 0, retenus: 0, proposees: 0, ecartes: [], conserves: 0 };
  if (!actifFond(deps.env)) { log('fond : SNY_RELAIS_FOND ≠ 1 — circuit de fond inactif'); return bilan; }
  if (!(await port.fondPossible())) { log('fond : migration 037 non appliquée — rien n’est proposé'); return bilan; }
  bilan.actif = true;
  const aujourdhui = jourParis(now);
  if (estJourDePause(now, deps.pauses)) { log(`fond : pause éditoriale (${aujourdhui}) — rien n’est proposé ; la matière trouvée sera réévaluée à la reprise`); bilan.pause = true; return bilan; }
  if (deps.paris?.statut !== 'publie' && deps.ressources?.statut !== 'publie') { log('fond : aucune page éditoriale publiée — rien n’est proposé'); return bilan; }
  const props = await port.propositionsFond(new Date(now.getTime() - FENETRE_HISTORIQUE_J * 24 * HEURE));
  // Anti-empilement, sans perte : au plus 2 propositions de fond ouvertes et 2 créées par jour ; une opportunité de plus reste dans le stock et sera réexaminée.
  const ouvertes = props.filter((p) => !p.decision && !p.resolution && new Date(p.expire_at) > now);
  const duJour = props.filter((p) => jourParis(p.created_at) === aujourdhui).length;
  const max = Math.max(0, Math.min(MAX_FOND_OUVERTES - ouvertes.length, MAX_FOND_PAR_JOUR - duJour));
  if (!max) { log(`fond : ${ouvertes.length} proposition(s) ouverte(s), ${duJour} créée(s) aujourd’hui — aucune nouvelle maintenant ; le stock est réexaminé au passage suivant`); return bilan; }
  const { publiees, dejaVues } = historiqueDe(props);
  const diffusions = diffusionsFond(await port.diffusionsRecentes(new Date(now.getTime() - FENETRE_HISTORIQUE_J * 24 * HEURE)));
  const sujets = sujetsDepuisMatiere({ paris: deps.paris, ressources: deps.ressources, aujourdhui }).filter((s) => {
    // Une proposition restée SANS GO (refusée ou expirée) n'ouvre aucun délai de diffusion, mais n'est pas renvoyée à l'identique avant le délai de sa nature (aucune relance).
    const vu = dejaVues.get(s.empreinte);
    if (!vu || (Date.parse(aujourdhui) - Date.parse(vu)) / 864e5 >= (DELAIS_REPRISE_J[s.nature] ?? FENETRE_HISTORIQUE_J)) return true;
    bilan.ecartes.push({ id: s.id, motif: `déjà proposé à l’identique le ${vu} sans GO (aucune relance avant ${DELAIS_REPRISE_J[s.nature] ?? FENETRE_HISTORIQUE_J} jours)` }); return false;
  });
  bilan.sujets = sujets.length;
  const sel = selectionnerDuJour(sujets, { aujourdhui, historique: publiees, diffusions, muse: deps.muse, max });
  bilan.ecartes.push(...sel.ecartes);
  bilan.conserves = sel.ecartes.filter((e) => e.conserve).length;
  bilan.retenus = sel.retenus.length;
  for (const e of bilan.ecartes) log(`· fond écarté ${e.id} : ${String(e.motif).slice(0, 160)}`);
  if (!ecrire) { for (const r of sel.retenus) log(`plan fond : ${r.sujet.id} (${r.q.type}, carte ${r.comp.cartes.portrait.famille}) — aucune écriture, aucun rendu, aucun message`); return bilan; }
  for (const r of sel.retenus) {
    const { sujet, comp } = r;
    try {
      const portrait = await produireCarte(comp.cartes.portrait, territoire, deps.image);
      const paysage = comp.textes.x ? await produireCarte(comp.cartes.paysage, territoire, deps.image) : null;
      const canaux = CANAUX_FOND.filter((k) => (k === 'x' ? !!paysage && !!comp.textes.x : !!comp.textes[k]) && (r.q.canaux ?? CANAUX_FOND).includes(k));
      if (!canaux.length) { log(`· fond ${sujet.id} : aucun réseau éligible`); continue; }
      const ident = {
        sujet_id: sujet.id, territoire, categorie: sujet.categorie, empreinte_matiere: sujet.empreinte, angle: comp.qualification.angle, type: comp.qualification.type,
        question: comp.qualification.questions[0] ?? null, revue_humaine: !!sujet.revue_humaine, nature: sujet.nature ?? null, canaux_eligibles: canaux,
        textes: { facebook: comp.textes.facebook, instagram: comp.textes.instagram, x: comp.textes.x, facebook_commentaire: comp.textes.facebook_commentaire },
        empreintes: comp.empreintes, images: { portrait, paysage }, storyboard: comp.storyboard, presentation: comp.presentation,
      };
      const expire_at = new Date(now.getTime() + VALIDITE_PROPOSITION_H * HEURE);
      const prop = await port.creerProposition({ event_key: cleFond(sujet, r.q, aujourdhui), case_id: caseIdFond(territoire), type_event: TYPE_FOND, identite: ident, texte_x: comp.textes.x, texte_facebook: comp.textes.facebook,
        canaux_proposes: canaux, empreinte_x: comp.empreintes.x, empreinte_facebook: comp.empreintes.facebook, expire_at });
      if (!prop) { log(`· fond ${sujet.id} : déjà proposé (clé existante)`); continue; }
      const id8 = String(prop.proposal_id).slice(0, 8);
      if (!(await port.reclamerEnvoi(prop.proposal_id))) continue;
      try {
        await deps.envoyerPhoto(portrait.url, `Visuel Facebook + Instagram — ${portrait.largeur}×${portrait.hauteur}, famille ${portrait.famille}, empreinte ${portrait.sha256.slice(0, 12)}`);
        if (paysage) await deps.envoyerPhoto(paysage.url, `Visuel X — ${paysage.largeur}×${paysage.hauteur}, empreinte ${paysage.sha256.slice(0, 12)}`);
        const msgs = messagesFond({ id8, comp, sujet, ident, expire_at, now });
        let mid = null;
        for (const [i, m] of msgs.entries()) mid = await deps.envoyer(m, i === msgs.length - 1 ? boutonsFond(id8, canaux) : undefined);
        await port.noterEnvoi(prop.proposal_id, mid);
        bilan.proposees++;
        log(`· fond ${id8} (${sujet.id}) proposé sur Telegram : ${canaux.join(' + ')}`);
      } catch (e) { await port.libererEnvoi(prop.proposal_id); log(`· fond ${id8} : envoi Telegram impossible (${String(e.message).slice(0, 80)}) — nouvel essai au prochain passage`); }
    } catch (e) { log(`· fond ${sujet.id} : visuel ou enregistrement impossible (${String(e.message).slice(0, 100)}) — rien n’est proposé`); }
  }
  return bilan;
}

/** Boutons : un réseau par bouton. Instagram est porté par la MÊME proposition (un GO I sur une ligne de fond n'est jamais lu par le circuit Instagram d'actualité). */
export function boutonsFond(id8, canaux) {
  const k = boutonsProposition(id8, canaux.filter((c) => c !== 'instagram'));
  if (canaux.includes('instagram')) k.inline_keyboard[0].splice(canaux.includes('facebook') ? 1 : 0, 0, { text: 'GO Instagram', callback_data: `sny:SG:I:${id8}` });
  return k;
}

/** Pare-feu et espacement d'un réseau. @returns {string|null} motif d'attente ou de blocage */
export function controlerCadenceFond({ canal, diffusions, now }) {
  const jour = jourParis(now);
  const fondsDuJour = diffusions.filter((d) => d.canal === canal && d.type_event === TYPE_FOND && jourParis(d.created_at) === jour && !['annule', 'echec'].includes(d.etat)).length;
  if (fondsDuJour >= PARE_FEU_FOND_PAR_JOUR) return `bloque: pare-feu du fond (${PARE_FEU_FOND_PAR_JOUR} contenus de fond déjà diffusés aujourd’hui sur ${NOM[canal]})`;
  const dernier = diffusions.filter((d) => d.canal === canal && !['annule', 'echec'].includes(d.etat)).map((d) => new Date(d.created_at).getTime()).sort((a, b) => b - a)[0];
  if (dernier && now.getTime() - dernier < ESPACEMENT_MIN_H * HEURE) return `attente: espacement (${NOM[canal]} a publié il y a moins de ${ESPACEMENT_MIN_H} h)`;
  return null;
}

/**
 * PHASE 2 — PUBLIER les contenus de fond dotés d'un GO, après recontrôle COMPLET : même matière, mêmes textes, mêmes cartes (empreintes), mêmes octets à l'adresse publique.
 * deps = { env, port, paris, muse, pauses, now, ecrire, log, alerter, image, buffer, ledger, channelIds, delaiMin }
 */
export async function publierFond(deps) {
  const { port, now, log, alerter, ecrire } = deps;
  const bilan = { go: 0, publiees: 0, obsoletes: 0, bloquees: 0, attente: 0 };
  if (!actifFond(deps.env) || !ecrire || !(await port.fondPossible())) return bilan;
  await refermerExpirees({ port, now, log, alerter });
  const aTraiter = await port.propositionsFondAvecGo();
  if (!aTraiter.length) return bilan;
  const delaiMin = deps.delaiMin ?? 15;
  if (estJourDePause(now, deps.pauses) || estJourDePause(new Date(now.getTime() + delaiMin * 6e4), deps.pauses)) { log(`fond : pause éditoriale — ${aTraiter.length} GO en attente de la reprise, aucune publication`); bilan.attente = aTraiter.length; return bilan; }
  const aujourdhui = jourParis(now);
  const props = await port.propositionsFond(new Date(now.getTime() - FENETRE_HISTORIQUE_J * 24 * HEURE));
  const sujets = sujetsDepuisMatiere({ paris: deps.paris, ressources: deps.ressources, aujourdhui });
  const journal = await port.diffusionsRecentes(new Date(now.getTime() - FENETRE_HISTORIQUE_J * 24 * HEURE));
  const diffusions = journal.filter((d) => now.getTime() - new Date(d.created_at).getTime() <= 24 * HEURE);
  for (const p of aTraiter) {
    bilan.go++;
    const id8 = String(p.proposal_id).slice(0, 8);
    const i = p.identite || {};
    const fermer = async (motif) => {
      await port.resoudre(p.proposal_id, motif);
      if (motif.startsWith('obsolete')) bilan.obsoletes++; else bilan.bloquees++;
      await alerter(`🛑 <b>GO de fond non exécuté</b> (${id8}) : ${esc(motif.replace(/^(obsolete|bloque): /, ''))}. Aucune publication. Le GO donné ne vaut plus.`);
      log(`· fond ${id8} : ${motif.slice(0, 160)}`);
    };
    if (p.decided_at && pauseEntre(p.decided_at, now, deps.pauses)) log(`· fond ${id8} : ${NOTE_GO_PAUSE}`);
    // Recontrôle de la matière : le sujet existe toujours, à l'identique, et sa composition redonne EXACTEMENT les textes et cartes validés.
    const sujet = sujets.find((s) => s.id === i.sujet_id);
    if (!sujet || sujet.empreinte !== i.empreinte_matiere) { await fermer('obsolete: la matière validée a changé depuis la proposition'); continue; }
    const { publiees } = historiqueDe(props, { sauf: p.proposal_id });
    // Diffusions effectives AUTRES que celles de cette proposition (un premier réseau déjà parti ne rend pas le second inéligible).
    const q = qualifierSujet(sujet, { aujourdhui, historique: publiees, diffusions: diffusionsFond(journal, { sauf: p.event_key }), muse: deps.muse });
    if (!q.ok) { await fermer(`bloque: ${q.motifs.join(' ; ')}`); continue; }
    if (q.report) { await fermer(`bloque: ${q.report}`); continue; }
    const comp = composerSujet(sujet, { aujourdhui, qualification: q });
    const v = comp.ok ? verifierComposition(comp, sujet) : { ok: false, controles: [] };
    if (!comp.ok || !v.ok) { await fermer('bloque: la composition ne passe plus le contrôleur'); continue; }
    const autorises = (p.canaux_autorises || []).filter((k) => CANAUX_FOND.includes(k) && (p.canaux_proposes || []).includes(k));
    let motif = null;
    for (const k of autorises) {
      if (!(q.canaux ?? CANAUX_FOND).includes(k)) { motif = `bloque: ${NOM[k]} n’est plus éligible (délai de reprise non atteint sur ce réseau)`; break; }
      if (comp.empreintes[k] !== i.empreintes?.[k] || comp.textes[k] !== i.textes?.[k]) { motif = `obsolete: le texte ou le visuel validé a changé pour ${NOM[k]}`; break; }
      if (!deps.channelIds?.[k]) { motif = `bloque: canal ${NOM[k]} non configuré`; break; }
    }
    if (motif) { await fermer(motif); continue; }
    // Le média distant est-il TOUJOURS celui montré dans Telegram ? (mêmes octets, mêmes dimensions) — sinon rien ne part.
    try {
      if (i.images?.portrait) await controlerImageDistante({ url: i.images.portrait.url, attendu: i.images.portrait.sha256, imageDeps: deps.image, largeur: MISES.portrait.largeur, hauteur: MISES.portrait.hauteur });
      if (autorises.includes('x')) await controlerImageDistante({ url: i.images.paysage.url, attendu: i.images.paysage.sha256, imageDeps: deps.image, largeur: MISES.paysage.largeur, hauteur: MISES.paysage.hauteur });
    } catch (e) { await fermer(`obsolete: le visuel validé n’est plus servi à l’identique (${String(e.message).slice(0, 80)})`); continue; }
    let incertain = false, attente = false;
    for (const k of autorises) {
      const img = k === 'x' ? i.images.paysage : i.images.portrait;
      // Ligne déjà au journal (passage précédent) : diffuserCanal la réconcilie ou répond « deja » — jamais de second post. Sinon : cadence d'abord.
      const dejaAuJournal = !!(await deps.ledger.lire(p.event_key, k));
      const cadence = dejaAuJournal ? null : controlerCadenceFond({ canal: k, diffusions, now });
      if (cadence) { attente = true; log(`· fond ${id8} [${k}] : ${cadence} — le GO reste valable, nouvel essai au prochain passage`); continue; }
      try {
        const r = await diffuserCanal({ ev: { event_key: p.event_key, type: TYPE_FOND, case_id: p.case_id }, canal: k, texte: i.textes[k], channelId: deps.channelIds[k], imageUrl: img.url, altText: img.alt, lien: null, ledger: deps.ledger, buffer: deps.buffer, now, delaiMin, alerter });
        log(`· fond ${id8} [${k}] : ${r.action}${r.etat ? ` (${r.etat})` : ''}`);
        if (r.action === 'echec') await alerter(`⚠️ <b>Diffusion de fond refusée par Buffer</b> (${NOM[k]}, ${id8}) : ${esc(r.erreur)}`);
        if (['incertain', 'attente'].includes(r.action)) incertain = true;
        diffusions.push({ event_key: p.event_key, canal: k, type_event: TYPE_FOND, etat: 'reserve', created_at: now });
      } catch (e) { incertain = true; log(`· fond ${id8} [${k}] : erreur technique isolée (${String(e.message).slice(0, 80)})`); }
    }
    if (attente) { bilan.attente++; continue; }
    const lignes = [];
    for (const k of autorises) lignes.push(await deps.ledger.lire(p.event_key, k));
    if (!incertain && lignes.every((l) => l && l.etat !== 'reserve')) {
      await port.resoudre(p.proposal_id, 'publie'); bilan.publiees++;
      await alerter(`🕒 <b>Contenu de fond programmé</b> (${id8}) : ${autorises.map((k) => NOM[k]).join(' + ')}, envoi dans ~${delaiMin} min, avec les visuels montrés.`);
    }
  }
  return bilan;
}

/** Un passage : publier les GO recontrôlés, puis proposer. Une panne ici n'arrête jamais le relais d'actualité (appelant : try/catch isolé). */
export async function cycleFond(deps) {
  const publies = await publierFond(deps);
  const propositions = await proposerFond(deps);
  return { publies, propositions };
}

