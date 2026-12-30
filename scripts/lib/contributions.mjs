// =====================================================================
// scripts/lib/contributions.mjs — CONTRIBUTIONS (Muse, comptes suivis) : de la publication repérée à une proposition que l'éditeur peut trancher.
//
//   piste écrite ──► instruire (hors ligne : unités, rattachements)  ──► enquêter (Discovery : affaires connues, variantes, presse)  ──► arbitrage à boutons
//
// CE QUE CE MODULE CORRIGE. Une piste partait en notification groupée sans bouton, sans destination précise, texte effacé ensuite : 30 pistes notifiées,
// aucune décision. « Notifiée » n'est pas « traitée ». Chaque contribution a désormais UN état, et ne sollicite l'éditeur que si elle est tranchable.
//
// AUCUNE MIGRATION : l'instruction et la décision vivent dans discovery_etat (clé/valeur, migration 017, en service) ; pistes_a_qualifier est inchangée.
// AUCUNE PUBLICATION : VALIDER retient l'enrichissement ; le contenu ne change que par son circuit habituel (version d'article et GO, PR, GO de hub).
// AUCUNE AFFAIRE créée : une piste judiciaire alimente la file de Discovery avec des TITRES DE PRESSE, qui passent tous ses contrôles.
// Minimisation : jamais la légende entière ; les passages courts sont retirés de l'instruction dès que l'éditeur a été sollicité.
// =====================================================================
import { createHash } from 'node:crypto';
import { decomposer, demarche, TYPES_UNITE } from './unites-information.mjs';
import { rattacher } from './rattachement-editorial.mjs';
import { plat, formesActeur, INSTITUTIONS } from './referentiel-editorial.mjs';
import { jetonsEtablissement } from './rapprochement-garde.mjs';
import { admissible } from './preuve-claim.mjs';
import { filtrer } from './capteurs.mjs';
import { cleSignal } from './discovery-file.mjs';

export const VERSION_CONTRIBUTIONS = 'contributions-0.1.0';
export const DISCOVERY_JOURS_MAX = 21; // comme discovery-file.ATTENTE_JOURS : au-delà, l'éditeur est sollicité avec l'enquête documentée
export const ETATS = Object.freeze({
  NOUVELLE: 'nouvelle contribution',
  EN_ATTENTE_QUALIFICATION: 'en attente de qualification automatique',
  DISCOVERY_EN_COURS: 'investigation Discovery en cours',
  PROPOSITION_PRETE: 'proposition prête à arbitrer',
  INTERVENTION_HUMAINE: 'nécessite une intervention humaine',
  VALIDEE_A_INTEGRER: 'validée par l’éditeur, à intégrer au contenu',
  TRAITEE: 'définitivement traitée',
});
/** Boutons : format `sny:NC:…` déjà accepté par le Worker (aucun redéploiement). La clé est la référence de la contribution. */
export const DECISION_BOUTON = Object.freeze({ VALIDATE: 'VALIDEE', REVIEW: 'A_REVOIR', PENDING: 'AUTRE_DESTINATION', REJECT: 'REJETEE' });
const FINALES = new Set(['VALIDEE', 'REJETEE']);
export const refDe = (piste_id) => String(piste_id ?? '').slice(0, 8);
const REF = /^[0-9a-f]{8}$/;
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);

// ---------------------------------------------------------------------
// 1. INSTRUCTION HORS LIGNE
// ---------------------------------------------------------------------
const OUTILS = new Set(['le', 'la', 'les', 'un', 'une', 'des', 'ce', 'cette', 'ces', 'nous', 'il', 'elle', 'ils', 'on', 'je', 'dans', 'pour', 'selon', 'apres', 'avant', 'lors', 'depuis', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']);
// Mots capitalisés qui ne désignent aucun lieu ni établissement précis : une recherche fondée sur eux ne ramène que du bruit (mesuré sur l'archive Muse).
const GENERIQUES = /^(?:etat|ordre|observatoire|inspection|conseil|republique|france|education nationale|maire|ministre|parlement|loi|justice|police|gendarmerie)$|^conseil (?:de|d')|^(?:maitre|me)\b/;
/** Noms propres du texte (hors auteur et institutions) : mots de RECHERCHE, jamais une identification. Un seul mot en tête de phrase n'est pas retenu. */
export function nomsPropres(texte, { organismes = [] } = {}) {
  const exclus = [...organismes.flatMap(formesActeur).map((x) => x.trim()), ...INSTITUTIONS.map((x) => plat(x.libelle))];
  const out = [];
  for (const m of String(texte ?? '').replace(/[@#]\S+/g, ' ').matchAll(/\p{Lu}[\p{L}'’]+(?:[- ](?:(?:de|du|des|la|le|en|sur|sous)[- ])*\p{Lu}[\p{L}'’]+)*/gu)) {
    const debut = !m.index || /[.!?»\n:]\s*$/.test(String(texte).slice(Math.max(0, m.index - 3), m.index));
    const mots = m[0].split(/[ ]/); while (mots.length && OUTILS.has(plat(mots[0]))) mots.shift();
    const n = mots.join(' '); if (n.length < 4 || (debut && mots.length === 1)) continue;
    const p = plat(n); if (GENERIQUES.test(p)) continue; if (exclus.some((x) => x.includes(p) || p.includes(x))) continue;
    if (!out.some((x) => plat(x) === p)) out.push(n);
  }
  return out.slice(0, 6);
}

const LIEU_ACCUEIL = '(?:ecole|creche|maternelle|elementaire|primaire|college|lycee|institut|institution|internat|centre|foyer|etablissement|micro creche|halte garderie)';
/** Affaires connues dont le nom (ou un alias) ou la commune sont écrits. CANDIDATES seulement : jamais un rattachement. */
export function chercherAffaires(texte, fiches) {
  const t = ` ${plat(texte).replace(/[^a-z0-9]+/g, ' ')} `; const a = (j) => t.includes(` ${j} `);
  const out = [];
  for (const f of fiches) {
    const noms = [f.etablissement, ...(f.etablissement_alias ?? [])].filter(Boolean);
    const commune = plat(f.commune).replace(/\s+\d+\s*(?:er|e)$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const lieu = commune.length > 3 && t.includes(` ${commune} `);
    // Un nom d'UN seul mot est souvent un mot courant (« Volontaires » dans « violences volontaires ») : il ne compte que précédé d'un type d'établissement.
    // « Établissement non précisé » ne désigne rien : sans cette exclusion, le mot « non » suffisait à rapprocher six affaires.
    const etab = noms.some((n) => {
      if (/\bnon (?:precise|communique|identifie|nomme)/.test(plat(n))) return false;
      const j = [...jetonsEtablissement(n)]; if (!j.length || !j.every(a)) return false;
      return j.length > 1 || new RegExp(` ${LIEU_ACCUEIL}(?: [a-z0-9]+){0,3} ${j[0]} `).test(t);
    });
    if (etab) out.push({ case_id: f.case_id, motif: lieu ? 'établissement et commune écrits' : 'établissement écrit, commune absente', force: lieu ? 2 : 1 });
  }
  return out.sort((x, y) => y.force - x.force).slice(0, 5).map(({ case_id, motif }) => ({ case_id, motif }));
}

/**
 * Instruction d'une contribution, sans réseau. `matiere.texte` n'est PAS conservé dans le résultat.
 * @param {{ piste_id:string, url:string, publie_le?:string|null, emetteur?:string, motif?:string, territoire?:string|null }} ligne
 * @param {{ texte:string, original_lu?:boolean, identite_verifiee?:boolean, acteur_id?:string|null, support?:string, extrait?:boolean }} matiere
 */
export function instruire(ligne, matiere, { referentiel, fiches = [] }) {
  const texte = String(matiere.texte ?? '');
  const auteur = referentiel.organismes.find((o) => o.id === matiere.acteur_id)?.nom ?? String(ligne.emetteur ?? 'auteur').replace(/\s*\(repéré par Muse\)$/, '');
  const unites = decomposer({ texte, publie_le: ligne.publie_le, auteur, identite_verifiee: matiere.identite_verifiee, original_lu: matiere.original_lu, support: matiere.support, extrait: matiere.extrait });
  const affaires = chercherAffaires(texte, fiches);
  const rattachements = rattacher({ texte, unites, url: ligne.url, publie_le: ligne.publie_le, acteur_id: matiere.acteur_id, auteur: ligne.emetteur, territoires: ligne.territoire ? [ligne.territoire] : [] }, referentiel).filter((r) => r.statut !== 'EXCLU').slice(0, 5);
  const judiciaire = unites.some((u) => u.type === 'PISTE_JUDICIAIRE') || ligne.motif === 'AFFAIRE_POSSIBLE_HORS_CARTE';
  // Une recherche exige un nom DISTINCTIF : une commune connue seule (« Rouen ») ramène toute son actualité.
  const communes = new Set(fiches.map((f) => plat(f.commune).replace(/\s+\d+\s*(?:er|e)$/, ''))); const noms = judiciaire ? nomsPropres(texte, referentiel) : [];
  const enquetable = noms.some((n) => !communes.has(plat(n)));
  const i = { version: VERSION_CONTRIBUTIONS, ref: refDe(ligne.piste_id), url: ligne.url, publie_le: ligne.publie_le ?? null, auteur, original_lu: Boolean(matiere.original_lu), identite_verifiee: Boolean(matiere.identite_verifiee),
    unites, rattachements, choix: 0, demarche: demarche(texte), dates: [...new Set(unites.flatMap((u) => u.dates_evenement))].sort(),
    discovery: judiciaire ? { requise: enquetable, affaires, noms, enquete: null, ...(enquetable ? {} : { motif: 'aucun nom distinctif dans le texte : recherche de presse impossible' }) } : null };
  return { ...i, ...conclure(i) };
}

/** État et question posée à l'éditeur, d'après ce qui est réellement établi. */
export function conclure(i) {
  const r = i.rattachements?.[i.choix] ?? null;
  const verifie = r?.statut === 'VERIFIE';
  if (r?.deja_couvert?.motif?.startsWith('cette publication est déjà')) return { etat: 'TRAITEE', motif: `déjà publiée dans ${r.url}`, recommandation: null };
  // Une piste judiciaire non enquêtée passe d'abord par Discovery ; les autres unités restent rattachées et ne l'attendent pas si elles sont rédigeables.
  const redigeables = (i.unites ?? []).filter((u) => u.redigeable && u.type !== 'RELAIS_PRESSE');
  if (verifie && redigeables.length) {
    return { etat: 'PROPOSITION_PRETE', motif: `${redigeables.length} unité(s) dont l’auteur est la source primaire, rattachement vérifiable`, recommandation: r.deja_couvert ? 'REJECT' : 'VALIDATE' };
  }
  if (i.discovery?.requise && !i.discovery.close && !verifie) return { etat: 'DISCOVERY_EN_COURS', motif: i.discovery.enquete ? 'titres de presse transmis à Discovery, ou recherche à reprendre' : 'recherche de presse à faire', recommandation: null };
  if (verifie) return { etat: 'INTERVENTION_HUMAINE', motif: i.original_lu ? 'original lu, mais identité du compte non vérifiée ou affirmation sur un tiers : une source indépendante manque' : 'original non lu par la machine : l’ouvrir et confirmer ce qu’il dit', recommandation: 'REVIEW' };
  return { etat: 'INTERVENTION_HUMAINE', motif: i.discovery?.close ? 'recherche de presse sans résultat dans le délai : piste conservée, enquête documentée' : 'aucun contenu publié ne correspond par un élément vérifiable', recommandation: 'REJECT' };
}

// ---------------------------------------------------------------------
// 2. ENQUÊTE DISCOVERY (réseau injecté)
// ---------------------------------------------------------------------
/** Recherche de presse par les noms propres. Chaque requête, chaque échec sont consignés : « rien trouvé » ≠ « recherche en panne ». */
export async function enqueter(i, { rechercher, maintenant = new Date().toISOString(), max = 2 }) {
  if (!i.discovery?.requise) return i;
  const noms = i.discovery.noms ?? [];
  const requetes = noms.length ? [`${noms.slice(0, 2).join(' ')} enfants procès`, `${noms.slice(0, 2).join(' ')} violences enquête`].slice(0, max) : [];
  const trouves = new Map(), echecs = [];
  const jetons = noms.flatMap((n) => plat(n).split(/[^a-z0-9]+/)).filter((x) => x.length > 4);
  for (const q of requetes) {
    try {
      for (const x of await rechercher(q)) {
        const t = plat(`${x.titre} ${x.extrait ?? ''}`);
        if (!admissible(x.url) || !jetons.some((j) => t.includes(j)) || filtrer({ title: x.titre, excerpt: x.extrait ?? '' }).decision !== 'CANDIDATE') continue;
        if (!trouves.has(x.url)) trouves.set(x.url, { titre: String(x.titre).slice(0, 200), media: x.media || null, published: x.published ?? null, url: x.url });
      }
    } catch (e) { echecs.push({ requete: q, motif: String(e?.message ?? e).slice(0, 60) }); }
  }
  const debut = i.discovery.enquete?.debut ?? maintenant.slice(0, 10);
  const enquete = { debut, dernier_essai: maintenant.slice(0, 10), requetes, echecs, presse: [...trouves.values()].slice(0, 6), affaires_connues: i.discovery.affaires?.length ?? 0 };
  const close = (Date.parse(maintenant) - Date.parse(debut)) / 864e5 >= DISCOVERY_JOURS_MAX;
  const n = { ...i, discovery: { ...i.discovery, enquete, close } };
  return { ...n, ...conclure(n) };
}
/** Titres de presse → file de Discovery (« attente »), qui les relit et applique TOUS ses critères. Jamais une affaire, jamais le texte de la contribution. */
export async function alimenterDiscovery(sql, i) {
  let n = 0;
  for (const p of i.discovery?.enquete?.presse ?? []) {
    const r = await sql`insert into discovery_signaux (cle, titre, media, published, statut, motif, urls)
      values (${cleSignal(p.titre)}, ${p.titre}, ${p.media}, ${p.published}, 'attente', ${`contribution sociale ${i.ref} : article retrouvé, à qualifier`}, ${JSON.stringify([{ url: p.url, media: p.media, published: p.published }])}::jsonb)
      on conflict (cle) do nothing returning cle`;
    n += r.length;
  }
  return n;
}

// ---------------------------------------------------------------------
// 3. ÉTAT D'UNE CONTRIBUTION (instruction + décision) — sert au message ET au rapport
// ---------------------------------------------------------------------
/** Instruction RÉDIGÉE en attente de Discovery : au-delà du délai, elle revient à l'éditeur au lieu de rester « en cours » indéfiniment. */
export function aJour(i, jour) {
  if (i?.etat !== 'DISCOVERY_EN_COURS' || !i.instruite_le || (Date.parse(jour) - Date.parse(i.instruite_le)) / 864e5 < DISCOVERY_JOURS_MAX) return i;
  return { ...i, etat: 'INTERVENTION_HUMAINE', motif: `transmise à Discovery depuis ${DISCOVERY_JOURS_MAX} jours sans décision : vérifier ce qu'est devenue la proposition d'affaire`, recommandation: 'REVIEW' };
}
export function etatContribution({ ligne, instruction = null, decision = null, aujourdhui = new Date().toISOString().slice(0, 10) }) {
  const age = Math.max(0, Math.round((Date.parse(aujourdhui) - Date.parse(String(ligne.decouvert_le).slice(0, 10))) / 864e5));
  const e = (etat, motif) => ({ ref: refDe(ligne.piste_id), etat, motif, age_jours: age });
  if (['TRAITEE', 'REJETEE'].includes(decision?.decision)) return e('TRAITEE', decision.motif ?? 'décision consignée');
  if (decision?.decision === 'VALIDEE') return e('VALIDEE_A_INTEGRER', 'enrichissement retenu : à intégrer par le circuit du contenu');
  if (decision?.decision === 'A_REVOIR') return e('EN_ATTENTE_QUALIFICATION', 'revue demandée par l’éditeur');
  if (instruction) { const i = aJour(instruction, aujourdhui); return e(i.etat, i.motif); }
  if (ligne.envoyee_le) return e('EN_ATTENTE_QUALIFICATION', 'notifiée sans instruction (ancien circuit, texte effacé) : à relire à la source');
  return age <= 1 ? e('NOUVELLE', 'pas encore instruite') : e('EN_ATTENTE_QUALIFICATION', 'pas encore instruite');
}

// ---------------------------------------------------------------------
// 4. MESSAGE D'ARBITRAGE
// ---------------------------------------------------------------------
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const couper = (s, n) => (String(s).length > n ? `${String(s).slice(0, n - 1)}…` : String(s));
const jf = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : 'date inconnue');
const SITE = 'https://sousnosyeux.org';
/** Instruction rédigée à la main (data/contributions-instruites.json) : même message, proposition de texte en plus. */
export function messageArbitrage(i) {
  const r = i.rattachements?.[i.choix ?? 0] ?? null;
  const L = [`🧭 <b>MAINTENANCE — ${i.etat === 'PROPOSITION_PRETE' ? 'ENRICHISSEMENT PROPOSÉ' : 'À TRANCHER PAR L’ÉDITEUR'}</b> · <code>${esc(i.ref)}</code>`,
    `Publication du ${jf(i.publie_le)} · ${esc(i.auteur)} — <a href="${esc(i.url)}">voir l’original</a>`, ''];
  if (i.proposition) {
    L.push(`<b>Proposition</b> : ${esc(couper(i.proposition.resume, 400))}`);
    if (i.proposition.texte) L.push(`<i>Texte proposé</i> : « ${esc(couper(i.proposition.texte, 900))} »`);
  } else {
    L.push('<b>Ce que porte la publication</b>');
    for (const u of (i.unites ?? []).slice(0, 5)) L.push(`• ${esc(TYPES_UNITE[u.type])} — ${u.redigeable ? 'source primaire' : 'à vérifier'}${u.dates_evenement?.length ? ` · événement : ${u.dates_evenement.map(jf).join(', ')}` : ''}${u.passage ? `\n  « ${esc(couper(u.passage, 180))} »` : ''}`);
  }
  if (r) {
    L.push('', `<b>Destination</b> : <a href="${SITE}${esc(r.url)}">${esc(couper(r.titre, 90))}</a>${r.section ? ` › ${esc(r.section.titre)}` : ' (section à choisir)'}`);
    if (r.elements?.length) L.push(`Éléments : ${esc(r.elements.map((e) => `${e.dimension} — ${e.valeur}${e.force === 'RESSEMBLANCE' ? ' (ressemblance)' : ''}`).slice(0, 5).join(' ; '))}`);
    if (r.deja_couvert) L.push(`⚠ Probablement déjà couvert : ${esc(r.deja_couvert.motif)}`);
    if (r.circuit) L.push(`Circuit après validation : ${esc(r.circuit)}.`);
  } else L.push('', '<b>Destination</b> : aucune destination vérifiable dans le patrimoine publié.');
  if (i.recommandation) L.push(`<b>Recommandation</b> : ${{ VALIDATE: 'valider', REVIEW: 'garder ouverte (à revoir)', REJECT: 'rejeter' }[i.recommandation]}`);
  const limites = [...new Set([...(i.limites ?? []), ...(r?.limites ?? []), ...(i.unites ?? []).flatMap((u) => u.limites ?? []), ...(i.demarche === 'APPEL_A_SAISIR' ? ['appel à saisir : ce n’est pas une saisine'] : [])])];
  if (limites.length) L.push('', '<b>Limites</b>', ...limites.slice(0, 5).map((x) => `• ${esc(couper(x, 220))}`));
  if (i.sources?.length) L.push('', `<b>Sources lues</b> : ${i.sources.slice(0, 5).map((s) => `<a href="${esc(s.url)}">${esc(s.media)}</a>${s.date ? ` (${jf(s.date)})` : ''}`).join(' · ')}`);
  const q = i.discovery?.enquete;
  if (q) L.push('', `<b>Recherche de presse</b> : ${q.requetes.length} requête(s), ${q.presse.length} article(s)${q.echecs.length ? `, ${q.echecs.length} en échec (panne, pas une absence)` : ''} · affaires connues candidates : ${q.affaires_connues}`);
  L.push('', `<b>État</b> : ${esc(ETATS[i.etat])} — ${esc(couper(i.motif, 220))}.`, 'Valider retient l’enrichissement ; rien n’est publié par ce clic.');
  // Jamais couper au milieu d'une balise : on retire des lignes entières, en gardant l'en-tête et le pied.
  while (L.join('\n').length > 3800 && L.length > 8) L.splice(L.length - 4, 1);
  return L.join('\n');
}
export function boutonsArbitrage(i) {
  const b = (text, a) => ({ text, callback_data: `sny:NC:${a}:${i.ref}` });
  const l1 = (i.rattachements?.length || i.proposition) && !i.proposition?.sans_validation ? [b('✅ Valider l’enrichissement', 'VALIDATE')] : [];
  return { inline_keyboard: [[...l1, b('🟡 À revoir', 'REVIEW')], [...((i.rattachements?.length ?? 0) > (i.choix ?? 0) + 1 ? [b('🔀 Autre destination', 'PENDING')] : []), b('⛔ Rejeter', 'REJECT')]] };
}

// ---------------------------------------------------------------------
// 5. MÉMOIRE (discovery_etat) — `sql` injecté
// ---------------------------------------------------------------------
const K = { i: (r) => `contribution:instruction:${r}`, d: (r) => `contribution:decision:${r}`, e: (r) => `contribution:envoi:${r}` };
const lireJson = (v) => { try { return JSON.parse(v); } catch { return null; } };
const ecrire = (sql, cle, v) => sql`insert into discovery_etat (cle, valeur) values (${cle}, ${JSON.stringify(v)}) on conflict (cle) do update set valeur = excluded.valeur, maj = now()`;
export const memoriserInstruction = (sql, i) => ecrire(sql, K.i(i.ref), i);
const sansPassages = (i) => ({ ...i, unites: (i.unites ?? []).map(({ passage, ...u }) => u) });
/** Toute la mémoire des contributions : { instructions, decisions, envois } par référence. */
export async function chargerMemoire(sql) {
  const m = { instructions: new Map(), decisions: new Map(), envois: new Map() };
  for (const r of await sql`select cle, valeur from discovery_etat where cle like 'contribution:%'`) {
    const [, genre, ref] = String(r.cle).split(':'); const v = lireJson(r.valeur); if (!REF.test(ref ?? '') || !v) continue;
    ({ instruction: m.instructions, decision: m.decisions, envoi: m.envois })[genre]?.set(ref, v);
  }
  return m;
}

/**
 * Un passage : instruit les pistes en attente, enquête, sollicite l'éditeur sur ce qui est tranchable (au plus `max` messages, propositions prêtes d'abord).
 * Une instruction rédigée à la main l'emporte sur l'automatique, et rouvre l'arbitrage d'une piste déjà notifiée par l'ancien circuit.
 * Un message par contribution et par version d'instruction : jamais de rappel répété. Échec d'envoi : rien n'est marqué.
 */
export async function traiterContributions({ sql, envoyer, rechercher, referentiel, fiches, redigees = [], decisionsFichier = new Map(), max = 4, maxEnquetes = 4, dry = false, maintenant = new Date().toISOString() }) {
  const rows = await sql`select piste_id, emetteur, url, publie_le::text publie_le, motif, territoire, extrait, decouvert_le::text decouvert_le, envoyee_le, message_id from pistes_a_qualifier order by decouvert_le, created_at`;
  const m = await chargerMemoire(sql);
  const main = new Map(redigees.map((x) => [x.ref, x]));
  const bilan = { examinees: 0, enquetes: 0, transmis_discovery: 0, envoyees: 0, restantes: 0, par_etat: {} };
  const aEnvoyer = [];
  for (const l of rows) {
    const ref = refDe(l.piste_id);
    let decision = decisionsFichier.get(ref) ?? m.decisions.get(ref) ?? null;
    // « À revoir » : une instruction rédigée APRÈS la demande rouvre l'arbitrage (c'est la réponse à la revue).
    if (decision?.decision === 'A_REVOIR' && String(main.get(ref)?.instruite_le ?? '') > decision.le) decision = null;
    if (decision) { const e = etatContribution({ ligne: l, decision }).etat; bilan.par_etat[e] = (bilan.par_etat[e] ?? 0) + 1; continue; }
    let i = main.get(ref) ? { ...aJour(main.get(ref), maintenant.slice(0, 10)), url: l.url, publie_le: l.publie_le } : m.instructions.get(ref) ?? null;
    if (!i && !l.envoyee_le && l.extrait) i = instruire(l, { texte: l.extrait }, { referentiel, fiches });
    if (!i) { const e = etatContribution({ ligne: l }).etat; bilan.par_etat[e] = (bilan.par_etat[e] ?? 0) + 1; continue; }
    bilan.examinees++;
    const jour = maintenant.slice(0, 10);
    // L'enquête avance à côté du reste : une unité déjà exploitable ne l'attend pas (§20).
    if (i.discovery?.requise && !i.discovery.close && !main.has(ref) && i.discovery?.enquete?.dernier_essai !== jour && bilan.enquetes < maxEnquetes) {
      bilan.enquetes++; i = await enqueter(i, { rechercher, maintenant });
      if (!dry) bilan.transmis_discovery += await alimenterDiscovery(sql, i);
    }
    // Instruction rédigée qui a déjà retrouvé la presse : ses articles rejoignent la file de Discovery (idempotent : un titre n'y entre qu'une fois).
    if (!dry && main.has(ref) && i.etat === 'DISCOVERY_EN_COURS' && i.discovery?.enquete?.presse?.length) bilan.transmis_discovery += await alimenterDiscovery(sql, i);
    // Traitée sans avoir été notifiée (déjà publiée, doublon) : l'extrait n'a plus de raison d'être conservé.
    if (!dry && i.etat === 'TRAITEE' && l.extrait) await sql`update pistes_a_qualifier set extrait = null where piste_id = ${l.piste_id}`;
    bilan.par_etat[i.etat] = (bilan.par_etat[i.etat] ?? 0) + 1;
    if (!dry && !main.has(ref)) await memoriserInstruction(sql, m.envois.has(ref) ? sansPassages(i) : i);
    const h = sha(JSON.stringify([i.etat, i.proposition ?? null, i.rattachements?.[i.choix ?? 0]?.objet ?? null]));
    if (['PROPOSITION_PRETE', 'INTERVENTION_HUMAINE'].includes(i.etat) && m.envois.get(ref)?.version !== h) aEnvoyer.push({ l, i, h, ref });
  }
  // Doublons d'un même événement : regroupés sur la première instruction rédigée qui les nomme (`doublons`) — un seul message.
  const couverts = new Set(redigees.flatMap((x) => x.doublons ?? []));
  const file = aEnvoyer.filter((x) => !couverts.has(x.ref)).sort((a, b) => (a.i.etat === 'PROPOSITION_PRETE' ? 0 : 1) - (b.i.etat === 'PROPOSITION_PRETE' ? 0 : 1));
  for (const x of file.slice(0, max)) {
    const mid = await envoyer(messageArbitrage(x.i), boutonsArbitrage(x.i)); // une erreur remonte : rien n'est marqué
    bilan.envoyees++;
    if (dry) continue;
    await ecrire(sql, K.e(x.ref), { version: x.h, le: maintenant.slice(0, 10), message_id: mid });
    if (!main.has(x.ref)) await memoriserInstruction(sql, sansPassages(x.i));
    await sql`update pistes_a_qualifier set envoyee_le = coalesce(envoyee_le, now()), message_id = ${mid}, extrait = null where piste_id = ${x.l.piste_id}`;
  }
  bilan.restantes = Math.max(0, file.length - max);
  return bilan;
}

/**
 * Clic de l'éditeur. @returns {{ issue:'introuvable'|'enregistree'|'double_clic'|'renvoyee'|'sans_alternative', texte?:string, message?:object }}
 * VALIDEE et REJETEE sont finales ; À revoir et Autre destination laissent la contribution ouverte.
 */
export async function enregistrerDecisionContribution({ sql, action, ref, redigees = [], maintenant = new Date().toISOString() }) {
  if (!REF.test(ref) || !DECISION_BOUTON[action]) return { issue: 'introuvable' };
  const [l] = await sql`select piste_id, url, publie_le::text publie_le from pistes_a_qualifier where left(piste_id, 8) = ${ref}`;
  if (!l) return { issue: 'introuvable' };
  const m = await chargerMemoire(sql); const d = m.decisions.get(ref);
  if (d && FINALES.has(d.decision)) return { issue: 'double_clic', texte: `Déjà enregistrée (${d.decision}).` };
  const redigee = redigees.find((x) => x.ref === ref);
  const i = m.instructions.get(ref) ?? (redigee ? { ...redigee, url: l.url, publie_le: l.publie_le } : null);
  const decision = DECISION_BOUTON[action], le = maintenant.slice(0, 10);
  if (decision === 'AUTRE_DESTINATION') {
    const suivant = i && i.rattachements?.[(i.choix ?? 0) + 1] ? { ...i, choix: (i.choix ?? 0) + 1 } : null;
    if (!suivant) return { issue: 'sans_alternative', texte: 'Aucune autre destination vérifiable. Utilise « À revoir », ou indique la bonne destination dans data/pistes-decisions.json.' };
    const n = redigee ? suivant : { ...suivant, ...conclure(suivant) };
    await memoriserInstruction(sql, n);
    return { issue: 'renvoyee', message: { texte: messageArbitrage(n), boutons: boutonsArbitrage(n) } };
  }
  const objets = [ref, ...(redigee?.doublons ?? [])];
  for (const r of objets) if (REF.test(r)) await ecrire(sql, K.d(r), { decision, le, motif: 'décision de l’éditeur (bouton Telegram)', destination: i?.rattachements?.[i.choix ?? 0]?.url ?? null, ...(r === ref ? {} : { avec: ref }) });
  return { issue: 'enregistree', texte: { VALIDEE: 'Enrichissement RETENU. Rien n’est publié : il reste à l’intégrer par le circuit du contenu.', A_REVOIR: 'À REVOIR : la contribution reste ouverte.', REJETEE: 'REJETÉE définitivement.' }[decision] };
}
