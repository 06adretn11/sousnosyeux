// =====================================================================
// scripts/lib/comptes-suivis.mjs — IDENTITÉ des comptes suivis : une décision HUMAINE, datée, prouvée, révisable. Fonctions PURES.
//
//   data/comptes-suivis.json ──► appliquerIdentites(index du registre) ──► identite_verifiee lue par la Maintenance et les contributions
//
// AUTHENTIFIER un compte dit QUI parle. Cela ne dit JAMAIS que ce qui est dit est vrai : les unités sur un tiers, une institution ou une procédure restent
// « à corroborer » (lib/unites-information.mjs), quel que soit le statut du compte.
// La machine ne pose jamais AUTHENTIFIE : elle rassemble des preuves et propose. Une décision s'écrit par scripts/comptes-suivis.mjs et entre par une PR.
// ÉCHEC FERMÉ : décision incomplète, sans preuve, contestée ou dont l'échéance est passée ⇒ compte NON vérifié, même si le registre disait l'inverse.
// Le dépôt est public : aucun compte dont le lien avec son titulaire n'est pas documenté publiquement ne figure ici.
// =====================================================================
export const STATUTS = Object.freeze({
  A_CONFIRMER: 'preuves réunies ou insuffisantes : décision humaine attendue',
  AUTHENTIFIE: 'identité validée par l’éditeur, jusqu’à la date de révision',
  REFUSE: 'ce compte n’est pas, ou pas de façon établie, celui de l’acteur',
  REVOQUE: 'identité retirée après validation (compte renommé, cédé, piraté, lien disparu)',
});
export const NATURES = Object.freeze({ association: 'association', collectif: 'collectif', elu: 'élu', institution: 'institution', avocat: 'avocat', journaliste: 'journaliste' });
/** Preuves recevables. INDICE seul (nom, sujet, régularité) ne suffit jamais. */
export const PREUVES = Object.freeze({
  site_officiel: 'le site officiel de l’acteur renvoie vers ce compte',
  page_institutionnelle: 'une page institutionnelle renvoie vers ce compte',
  autre_compte_officiel: 'un autre canal déjà établi de l’acteur nomme ce compte',
  tiers_identifie: 'un tiers identifié (presse, réseau associatif) renvoie vers ce compte',
  contact_direct: 'l’acteur a confirmé son compte à SNY (sans copie du message)',
  indice: 'concordance de nom ou de sujet : jamais suffisante seule',
});
const JOUR = /^\d{4}-\d{2}-\d{2}$/, PSEUDO = /^[a-z0-9._]{1,30}$/;
const MOIS_REVISION = 12, ALERTE_JOURS = 30;
const plusMois = (jour, n) => { const d = new Date(jour + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
/** Le lien relevé désigne-t-il EXACTEMENT ce compte ? `lien` : adresse Instagram trouvée sur la page, ou « @compte » quand la page l'écrit en toutes lettres. */
export const lienExact = (lien, compte) => { const m = /^(?:https?:\/\/(?:www\.)?instagram\.com\/([a-z0-9._]+)\/?(?:[?#].*)?|@([a-z0-9._]+))$/i.exec(String(lien ?? '').trim()); return Boolean(m) && (m[1] ?? m[2]).toLowerCase() === compte; };
/** Une page officielle ne suffit pas : elle doit porter un lien vers CE compte. Seul le contact direct s'en dispense. */
const preuveSuffisante = (p, compte) => p.type !== 'indice' && p.type in PREUVES && JOUR.test(p.lu_le ?? '') && (p.type === 'contact_direct' || (/^https:\/\/\S+$/.test(p.url ?? '') && lienExact(p.lien, compte)));

/** Défauts d'un fichier (barrière de QA). */
export function defauts(doc) {
  const out = [], vus = new Set();
  for (const c of doc?.comptes ?? []) {
    const e = (m) => out.push(`${c.compte ?? '?'} : ${m}`);
    if (!PSEUDO.test(c.compte ?? '')) e('pseudo invalide'); if (vus.has(c.compte)) e('en double'); vus.add(c.compte);
    if (!(c.statut in STATUTS)) e('statut inconnu'); if (!(c.nature in NATURES)) e('nature inconnue'); if (!c.nom) e('nom absent');
    for (const p of c.preuves ?? []) if (!(p.type in PREUVES) || !JOUR.test(p.lu_le ?? '')) e('preuve sans type connu ou sans date');
    if (c.statut === 'AUTHENTIFIE') {
      if (!(c.preuves ?? []).some((p) => preuveSuffisante(p, c.compte))) e('authentifié sans preuve suffisante (type, date, et lien exact vers ce compte)');
      if (!c.valide_par || !JOUR.test(c.valide_le ?? '') || !JOUR.test(c.revoir_le ?? '')) e('authentifié sans auteur, date ou échéance de la décision');
    }
    if (['REFUSE', 'REVOQUE'].includes(c.statut) && !c.motif) e('refus ou révocation sans motif');
    if (c.statut !== 'A_CONFIRMER' && !(c.historique ?? []).length) e('décision sans historique');
  }
  return out;
}
/** @returns {{ verifie:boolean, etat:string, motif:string }} état EFFECTIF au jour donné. */
export function etatCompte(c, jour) {
  if (c.statut !== 'AUTHENTIFIE') return { verifie: false, etat: c.statut, motif: c.motif ?? STATUTS[c.statut] ?? 'statut inconnu' };
  if (defauts({ comptes: [c] }).length) return { verifie: false, etat: 'A_CONFIRMER', motif: 'décision incomplète' };
  if (c.revoir_le < jour) return { verifie: false, etat: 'A_REVOIR', motif: `échéance de révision passée (${c.revoir_le})` };
  return { verifie: true, etat: 'AUTHENTIFIE', motif: `validé par ${c.valide_par} le ${c.valide_le}` };
}
/** Applique les décisions à l'index du registre (muse-inbox.indexComptes). Compte absent du fichier : inchangé. */
export function appliquerIdentites(index, doc, jour, organismes = []) {
  for (const c of doc?.comptes ?? []) {
    const { verifie } = etatCompte(c, jour), deja = index.get(c.compte);
    if (deja) { index.set(c.compte, { ...deja, identite_verifiee: verifie && !deja.ambigu }); continue; }
    if (!verifie) continue; // un compte seulement « à confirmer » reste inconnu du moteur : comportement inchangé
    const o = organismes.find((x) => x.id === c.acteur_id);
    index.set(c.compte, { organisme: o ?? { id: c.acteur_id ?? 'compte:' + c.compte, nom: c.nom, alias: [c.nom], role: 'organisme', verifie_le: c.valide_le },
      page: { type: 'instagram', compte: c.compte, url: `https://www.instagram.com/${c.compte}/`, emetteur: `${c.nom} (compte Instagram)` }, acteur_id: o?.id ?? 'compte:' + c.compte, identite_verifiee: true });
  }
  return index;
}
/** Décision humaine : renvoie un NOUVEAU document. L'ancienne décision reste dans l'historique. */
export function decider(doc, { compte, decision, par, jour, motif = null, preuve = null, revoir_le = null }) {
  if (!['AUTHENTIFIE', 'REFUSE', 'REVOQUE', 'A_CONFIRMER'].includes(decision)) throw new Error('décision inconnue');
  if (!par?.trim() || !JOUR.test(jour ?? '')) throw new Error('auteur et date de la décision obligatoires');
  const c = doc.comptes.find((x) => x.compte === compte); if (!c) throw new Error('compte absent du fichier : l’ajouter avec son nom, sa nature et ses preuves');
  if (decision === 'REVOQUE' && c.statut !== 'AUTHENTIFIE') throw new Error('seul un compte authentifié peut être révoqué');
  const preuves = preuve ? [...(c.preuves ?? []), preuve] : c.preuves ?? [];
  const { valide_par: _p, valide_le: _l, revoir_le: _r, motif: _m, action: _a, ...reste } = c;
  const n = { ...reste, statut: decision, preuves, ...(motif ? { motif } : {}), ...(decision === 'AUTHENTIFIE' ? { valide_par: par, valide_le: jour, revoir_le: revoir_le ?? plusMois(jour, MOIS_REVISION) } : {}),
    historique: [...(c.historique ?? []), { le: jour, par, de: c.statut, vers: decision, ...(motif ? { motif } : {}) }] };
  const d = defauts({ comptes: [n] }); if (d.length) throw new Error(d.join(' ; '));
  return { ...doc, comptes: doc.comptes.map((x) => (x.compte === compte ? n : x)) };
}
/**
 * Comptes Instagram dont un CONTENU dépend (sources « acteur ») et qui ne sont pas authentifiés aujourd'hui. [] = rien ne manque.
 * Source sociale sans compte nommé ⇒ manquante (échec fermé). Un contenu fondé sur une source indépendante seule ne dépend d'aucun compte.
 */
export function comptesManquants(contenu, comptes) {
  const out = new Set();
  for (const s of contenu?.sources ?? []) {
    let hote = ''; try { hote = new URL(s.url).hostname; } catch { hote = 'instagram.com'; }
    if (s.nature === 'independante' || !/(?:^|\.)instagram\.com$/.test(hote)) continue;
    const c = String(s.compte ?? '').toLowerCase(); if (!c) out.add('compte non renseigné'); else if (!comptes?.get(c)?.identite_verifiee) out.add('@' + c);
  }
  return [...out];
}
/** À faire : décisions attendues, révisions proches ou passées. */
export function aTraiter(doc, jour) {
  const bientot = new Date(Date.parse(jour) + ALERTE_JOURS * 864e5).toISOString().slice(0, 10);
  return (doc?.comptes ?? []).flatMap((c) => (c.statut === 'A_CONFIRMER' ? [{ compte: c.compte, quoi: 'décision attendue', prouve: (c.preuves ?? []).some((p) => preuveSuffisante(p, c.compte)) }]
    : c.statut === 'AUTHENTIFIE' && c.revoir_le <= bientot ? [{ compte: c.compte, quoi: c.revoir_le < jour ? 'révision en retard : compte redevenu non vérifié' : `à revoir avant le ${c.revoir_le}`, prouve: true }] : []));
}
