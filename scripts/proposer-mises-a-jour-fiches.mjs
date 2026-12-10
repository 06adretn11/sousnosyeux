#!/usr/bin/env node
// =====================================================================
// scripts/proposer-mises-a-jour-fiches.mjs — un événement judiciaire NOUVEAU et étayé, sans changement de statut, met à jour la fiche publiée.
//
//   node scripts/proposer-mises-a-jour-fiches.mjs                  # plan : sélection seule (aucun modèle, aucune écriture, aucun envoi)
//   node scripts/proposer-mises-a-jour-fiches.mjs --ecrire         # génère la candidate, écrit l'aperçu et la proposition (l'envoi reste celui de « notifier-nouvelles »)
//   --case FR-2026-0011   une seule affaire · --limite N   (défaut 2 affaires par passage)
//
// Chaîne (rien de nouveau, tout est réutilisé) :
//   analyses ENRICHMENT de la Maintenance (state_proposals) → sélection pure (lib/fiche-miseajour) → generer-fiche (source apportée) →
//   changements vs version publique (lib/fiche-page) → proposer-fiche --generee (aperçu + proposition « mise à jour » APPROUVER) → clic →
//   promouvoir-fiche --depuis-propositions → project-evenements → QA → push → vérification du site servi → confirmation.
// La version publique reste en ligne : une candidate invalide ou sans changement substantiel n'écrit rien de public (le blocage est dit une fois).
// Sortie GitHub Actions : `change=true` si un aperçu a été écrit (à déposer sur main AVANT l'envoi de la proposition).
// =====================================================================
import { trace } from './referentiel/trace.mjs';
import { readFileSync, writeFileSync, appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { connecter } from './lib/neon.mjs';
import { dossierFiche, dossierGeneree, changementsFiche, empreinteApprouvee, empreintesApprouvees, hashDossier } from './lib/fiche-page.mjs';
import { selectionnerMisesAJour, selectionnerEcartsEtat, versionsApprouveesPerdues, apportsNonRepris, reconciliationsATraiter, selectionnerEcheancesPassees } from './lib/fiche-miseajour.mjs';
import { jaccard } from './lib/fiche-composer.mjs';
import { rectificationDerivee } from './lib/fiche-acquis.mjs';
import { journaliser } from './lib/telegram-clics.mjs';
import { prevenirUneFois } from './lib/prevenir.mjs';
import { lignesMotifs, toutTechnique } from './lib/motifs.mjs';
import { holdsPour } from './lib/holds.mjs';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const A = process.argv.slice(2);
const ECRIRE = A.includes('--ecrire');
const val = (f) => (A.includes(f) ? A[A.indexOf(f) + 1] : null);
const SEUL = val('--case');
const LIMITE = Number(val('--limite') || 2);
const racine = (f) => new URL(`../${f}`, import.meta.url);
const lire = (f) => JSON.parse(readFileSync(racine(f), 'utf8'));
const holds = holdsPour('fiche');   // D3
const { sql } = connecter();

const lignes = await sql`
  select p.proposal_id::text k, p.case_id, a.url, a.media, a.publication_date::text pd, p.payload->>'rattachement' rat, p.decision::text decision, p.decided_by decideur, p.facts
  from state_proposals p join articles a using (article_id)
  where p.analysis_action = 'ENRICHMENT' and p.created_at > now() - interval '21 days'
  order by p.created_at`;
const dejaTraitees = new Set((await sql`select cle from telegram_journal where kind = 'application' and cle like 'maj-fiche:%' and resultat <> 'delai'`).map((r) => r.cle.slice('maj-fiche:'.length)));
const ids = [...new Set(lignes.map((l) => l.case_id))].filter((id) => !SEUL || id === SEUL);
const revues = ids.length ? await sql`select case_id, reviewed_by, decision::text decision, comment from reviews where case_id = any(${ids}) and comment like '[Fiche approuvée %' order by reviewed_at` : [];
const publie = new Map(ids.map((id) => [id, dossierFiche(id)]).filter(([, d]) => d));
const approuvee = (id) => !!empreinteApprouvee(revues.filter((r) => r.case_id === id), id, publie.get(id));

const { groupes: groupesEnrichissement, ecartees } = selectionnerMisesAJour({ lignes: lignes.filter((l) => ids.includes(l.case_id)), publie, approuvee, holds, deja: dejaTraitees });
const motifs = ecartees.reduce((m, e) => m.set(e.motif, (m.get(e.motif) || 0) + 1), new Map());
console.log(`mises à jour de fiches : ${lignes.length} analyse(s) d'enrichissement récentes · ${groupesEnrichissement.length} affaire(s) retenue(s) · écartées : ${[...motifs].map(([m, n]) => `${m} ×${n}`).join(', ') || 'aucune'}`);

// ÉCARTS D'ÉTAT (lib/fiche-miseajour : selectionnerEcartsEtat) — un changement d'état appliqué que la fiche approuvée ne porte pas encore. Passe AVANT les enrichissements :
// une fiche qui contredit la carte est un écart public, un enrichissement peut attendre le passage suivant.
const cartes = new Map(lire('data/cases.json').cases.map((c) => [c.case_id, c.statut_judiciaire]));
const tousPublies = new Map(cartes.keys().filter((id) => !SEUL || id === SEUL).map((id) => [id, dossierFiche(id)]).filter(([, d]) => d));
const idsEcart = [...tousPublies].filter(([id, p]) => p.d?.statut_affiche && cartes.get(id) !== p.d.statut_affiche).map(([id]) => id);
const revuesEcart = idsEcart.length ? await sql`select case_id, reviewed_by, decision::text decision, comment from reviews where case_id = any(${idsEcart}) and comment like '[Fiche approuvée %' order by reviewed_at` : [];
const evenementsEcart = idsEcart.length ? await sql`
  select e.event_id::text event_id, e.case_id, e.statut_apres::text statut_apres, a.url, a.media, a.publication_date::text pd
  from case_events e left join articles a using (article_id) where e.case_id = any(${idsEcart}) and e.statut_apres is not null order by e.recorded_at` : [];
const essais = new Map((await sql`select cle, resultat, at from telegram_journal where kind = 'application' and cle like 'maj-fiche:etat:%' order by at`).map((r) => [r.cle.slice('maj-fiche:'.length), r]));
const ecarts = selectionnerEcartsEtat({ cartes, publie: new Map(idsEcart.map((id) => [id, tousPublies.get(id)])), evenements: evenementsEcart,
  approuvee: (id) => !!empreinteApprouvee(revuesEcart.filter((r) => r.case_id === id), id, tousPublies.get(id)), holds, essais });
for (const [id, p] of tousPublies) if (!publie.has(id) && ecarts.groupes.some((g) => g.case_id === id)) publie.set(id, p);
console.log(`écarts d'état fiche/carte : ${idsEcart.length} affaire(s) · ${ecarts.groupes.length} retenue(s)${ecarts.ecartees.length ? ` · écartées : ${ecarts.ecartees.map((e) => `${e.case_id} ${e.motif}`).join(', ')}` : ''}`);
for (const g of ecarts.groupes) console.log(`  · ${g.case_id} : fiche « ${g.ecart.fiche} » ≠ carte « ${g.ecart.carte} » — régénération avec la source de l'événement appliqué`);
for (const g of groupesEnrichissement) console.log(`  · ${g.case_id} : ${g.sources.length} source(s) nouvelle(s) à intégrer`);
// VERSIONS APPROUVÉES PERDUES (lib/fiche-miseajour : versionsApprouveesPerdues) — deux candidates de même base approuvées, une seule servie. Passe après les écarts d'état :
// la candidate RÉCONCILIÉE (relecture complète sur la version servie, sans source nouvelle) repasse par sa propre proposition, donc un nouveau GO ; le GO de la version perdue
// ne se transpose pas. Une réconciliation proposée (ou refusée) n'est jamais refaite ; un essai bloqué est retenté après 24 h.
const accepts = await sql`select left(proposal_id::text, 8) id8, split_part(dedup_key, '|', 2) case_id, split_part(dedup_key, '|', 3) hash,
  payload->'page'->'mise_a_jour'->>'precedent_hash' precedent, proposal_id::text pid
  from new_case_proposals where dedup_key like 'fiche|%' and decision = 'ACCEPT' and decided_at > now() - interval '60 days'`;
const idsPerte = [...new Set(accepts.map((r) => r.case_id))].filter((id) => tousPublies.has(id) && !holds.has(id));
const revuesPerte = idsPerte.length ? await sql`select case_id, reviewed_by, decision::text decision, comment from reviews where case_id = any(${idsPerte}) and comment like '[Fiche approuvée %'` : [];
const essaisPerte = new Map((await sql`select cle, resultat, at from telegram_journal where kind = 'application' and cle like 'maj-fiche:concurrente:%' order by at`).map((r) => [r.cle.slice('maj-fiche:'.length), r]));
const concurrentes = [];
for (const id of idsPerte) {
  const ok = empreintesApprouvees(revuesPerte.filter((r) => r.case_id === id), id);
  const perdues = versionsApprouveesPerdues({ servi: hashDossier(tousPublies.get(id).d), approuvees: accepts.filter((a) => a.case_id === id && ok.includes(a.hash)) });
  const aTraiter = reconciliationsATraiter({ perdues, essais: essaisPerte });
  // Le dossier d'une version perdue n'est lu que pour la réconcilier (incident Neon 10/12/2026 : 60 jours de dossiers relus à chaque passage, ~1,5 Mo).
  if (aTraiter.length) {
    const dossiers = new Map((await sql`select proposal_id::text pid, payload->'page'->'dossier' dossier from new_case_proposals where proposal_id = any(${aTraiter.map((p) => p.pid)}::uuid[])`).map((r) => [r.pid, r.dossier]));
    for (const p of aTraiter) p.dossier = dossiers.get(p.pid) ?? null;
  }
  for (const p of perdues) console.log(`  · ${id} : version approuvée ${p.id8} (${p.hash}) NON SERVIE — même base que la version servie${aTraiter.includes(p) ? ' → candidate réconciliée' : ' (réconciliation déjà proposée ou décidée)'}`);
  if (aTraiter.length && !ecarts.groupes.some((g) => g.case_id === id)) { concurrentes.push({ case_id: id, sources: [], ks: aTraiter.map((p) => `concurrente:${p.hash}`), reconcilie: aTraiter }); if (!publie.has(id)) publie.set(id, tousPublies.get(id)); }
}
console.log(`versions approuvées perdues : ${concurrentes.length} affaire(s) à réconcilier`);
// ÉCHÉANCES PASSÉES (lib/fiche-miseajour : selectionnerEcheancesPassees) — la phrase dérivée servie ne correspond plus au déroulé servi à la date du jour (audience annoncée
// devenue passée, sans article nouveau). Calcul pur sur les fiches servies ; une relecture n'est lancée que pour un écart, une fois par version servie.
const idsServis = [...tousPublies.keys()].filter((id) => !holds.has(id));
const revuesServies = idsServis.length ? await sql`select case_id, reviewed_by, decision::text decision, comment from reviews where case_id = any(${idsServis}) and comment like '[Fiche approuvée %'` : [];
const essaisEcheance = new Map((await sql`select cle, resultat, at from telegram_journal where kind = 'application' and cle like 'maj-fiche:echeance:%' order by at`).map((r) => [r.cle.slice('maj-fiche:'.length), r]));
const echeances = selectionnerEcheancesPassees({ publie: tousPublies, holds, essais: essaisEcheance, aujourdhui: new Date().toISOString().slice(0, 10),
  approuvee: (id) => !!empreinteApprouvee(revuesServies.filter((r) => r.case_id === id), id, tousPublies.get(id)) });
for (const g of echeances.groupes) { console.log(`  · ${g.case_id} : ${g.echeance.servie !== g.echeance.juste ? 'phrase dérivée' : ''}${g.echeance.servie !== g.echeance.juste && g.echeance.a_venir_passe ? ' et ' : ''}${g.echeance.a_venir_passe ? 'étape « À venir » datée' : ''} périmée(s) à la date du jour — relecture sans source nouvelle`); if (!publie.has(g.case_id)) publie.set(g.case_id, tousPublies.get(g.case_id)); }
console.log(`échéances passées sans matière nouvelle : ${echeances.groupes.length} affaire(s)${echeances.ecartees.length ? ` · écartées : ${echeances.ecartees.map((e) => `${e.case_id} ${e.motif}`).join(', ')}` : ''}`);
// UNE candidate par affaire : priorité écart d'état > réconciliation > enrichissement > échéance, mais sources et clés RÉUNIES — les apports compatibles d'une même affaire passent dans une seule
// version (un seul GO), au lieu de candidates concurrentes qui recréeraient la perte qu'on répare.
const parAffaire = new Map();
for (const g of [...ecarts.groupes, ...concurrentes, ...groupesEnrichissement, ...echeances.groupes]) {
  const x = parAffaire.get(g.case_id);
  if (!x) { parAffaire.set(g.case_id, { ...g, sources: [...g.sources], ks: [...g.ks] }); continue; }
  for (const s of g.sources) if (!x.sources.some((y) => y.url === s.url)) x.sources.push(s);
  x.ks.push(...g.ks.filter((k) => !x.ks.includes(k)));
  if (g.reconcilie && !x.reconcilie) x.reconcilie = g.reconcilie;
}
// DÉLAI ENTRE PROPOSITIONS D'UNE MÊME AFFAIRE (arbitrage d'Adrien le 03/12, Soyaux : messages de Maintenance à 07:58 puis mise à jour de fiche à 08:40, avant toute décision) :
// pas de mise à jour de fiche tant qu'une proposition de Maintenance de cette affaire, de moins de DELAI_ENTRE_PROPOSITIONS_H heures, attend la décision de l'éditeur, ni moins de
// DELAI_ENTRE_PROPOSITIONS_H heures après la précédente proposition de fiche. L'affaire est reprise à un passage suivant, ses apports (et les décisions prises entre-temps) RÉUNIS en une
// seule version. Exceptions : un écart d'état (la fiche contredit la carte publique) et une affaire désignée (--case).
const DELAI_ENTRE_PROPOSITIONS_H = 12;
const recentes = new Set((await sql`
  select case_id from state_proposals where decision is null and created_at > now() - make_interval(hours => ${DELAI_ENTRE_PROPOSITIONS_H})
  union select split_part(dedup_key, '|', 2) from new_case_proposals where dedup_key like 'fiche|%' and created_at > now() - make_interval(hours => ${DELAI_ENTRE_PROPOSITIONS_H})`).map((r) => r.case_id));
for (const [id] of parAffaire) if (!SEUL && recentes.has(id) && !ecarts.groupes.some((g) => g.case_id === id)) {
  console.log(`  · ${id} : une proposition de cette affaire a moins de ${DELAI_ENTRE_PROPOSITIONS_H} h — mise à jour différée (apports réunis au prochain passage utile)`);
  parAffaire.delete(id);
}
const groupes = [...parAffaire.values()];
const sortie = (k, v) => { if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); };
sortie('change', 'false');
if (!ECRIRE || !groupes.length) process.exit(0);

const node = process.execPath;
const script = (f) => fileURLToPath(new URL(`./${f}`, import.meta.url));
// Dépôt public => logs publics : la sortie des scripts (titres, URL d'articles) n'est jamais réaffichée.
// Génération d'une fiche = une lecture par source (jusqu'à ~25 appels au modèle) : FR-2026-0005 a demandé 17 minutes en reproduction locale (audit du 26/11/2026) alors que la limite était de 10 :
// « ERREUR DE GÉNÉRATION » à chaque passage (23/11 et 25/11), sans aucune erreur du modèle. Limite portée à 25 minutes ; un dépassement est dit comme tel et sera RETENTÉ (jamais marqué « traité »).
const DELAI_GENERATION_MS = 25 * 60 * 1000;
const exec = (f, args) => { try { return { ok: true, out: execFileSync(node, [script(f), ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: DELAI_GENERATION_MS }) }; } catch (e) { return { ok: false, delai: e.code === 'ETIMEDOUT', out: String(e.stdout || '') + String(e.stderr || '') }; } };
const note = async (g, resultat, details = {}) => { for (const k of g.ks) await journaliser(sql, { kind: 'application', cle: `maj-fiche:${k}`, resultat, details: { ...details, ...trace({ objet: g.case_id, surface: 'fiche', composant: 'scripts/proposer-mises-a-jour-fiches.mjs', resultat, motifs: details?.codes }) } }); };
let ecrites = 0;
for (const g of groupes.slice(0, LIMITE)) {
  const dir = mkdtempSync(join(tmpdir(), 'sny-extra-'));
  const extra = join(dir, 'extra.json');
  writeFileSync(extra, JSON.stringify({ [g.case_id]: g.sources }));
  const gen = exec('generer-fiche.mjs', [g.case_id, '--sources-extra', extra, '--docs']);
  rmSync(dir, { recursive: true, force: true });
  const cand = gen.ok ? dossierGeneree(g.case_id) : null;
  if (g.reconcilie) for (const p of g.reconcilie) {
    const manque = cand?.d ? apportsNonRepris(p.dossier, cand.d, jaccard) : null;
    console.log(`  · ${g.case_id} : réconciliation de ${p.id8} — ${manque ? `${manque.length} apport(s) non repris par la candidate` : 'aucune candidate lisible'}`);
    await prevenirUneFois(sql, { cle: `version-perdue:${p.hash}`, resultat: 'info', texte: `⚠️ <b>Version de fiche approuvée non servie</b> — ${g.case_id}\nLa version ${p.id8}, approuvée, partait de la même base que la version en ligne et n’a pas été publiée (deux GO concurrents). ${cand?.proposable ? 'Une candidate réconciliée suit, pour un NOUVEAU GO' : 'Aucune candidate réconciliée n’a pu être produite'}${manque?.length ? ` ; ${manque.length} apport(s) de ${p.id8} n’y figurent pas et restent consultables dans la proposition d’origine` : ''}. Rien n’est publié sans votre GO.` });
  }
  // La relecture n'apporte RIEN d'éditorial (la version approuvée fusionnée est identique) : ni proposition, ni message — un changement de disponibilité technique (source payante,
  // illisible, absente de la sélection) n'est pas une décision à demander à l'éditeur.
  if (cand?.generation?.acquis?.inchange) { console.log(`  · ${g.case_id} : la relecture n’apporte rien d’éditorial (version approuvée inchangée) — rien à proposer`); await note(g, 'sans_apport', {}); continue; }
  if (!cand?.proposable) {
    const q = cand?.generation?.qualification ?? (gen.ok ? 'ABSENTE' : gen.delai ? 'GÉNÉRATION TROP LONGUE (délai de 25 min dépassé) — nouvel essai au prochain passage' : 'ERREUR DE GÉNÉRATION');
    // Référentiel (05/12) : les codes de blocage (liste fermée) et leur explication règle → classe → correction (scripts/lib/motifs.mjs) ; avant, seul « BLOQUE » était dit.
    const codes = [...new Set((cand?.generation?.blocages || []).map((b) => b.code).filter((x) => /^[A-Z0-9_]{3,60}$/.test(String(x))))];
    const motifsBlocage = codes.length ? codes : [gen.delai ? 'DELAI_GENERATION' : q];
    const technique = !gen.ok || toutTechnique(motifsBlocage);
    const pe = cand?.generation?.proposition_etat;
    const etatLu = pe?.de && pe?.vers ? `\nÉtat lu dans les sources : « ${esc(pe.vers)} »${pe.preuve?.media ? ` (${esc(pe.preuve.media)})` : ''} ; carte : « ${esc(pe.de)} ».` : '';
    console.log(`  ⚠ ${g.case_id} : candidate non proposable (${q}${codes.length ? ` : ${codes.join(', ')}` : ''}) — version publique conservée`);
    await prevenirUneFois(sql, { cle: `maj-fiche-bloquee:${g.ks[0]}`, resultat: 'bloquee', texte: `⚠️ <b>Mise à jour de fiche non proposée</b> — ${g.case_id}\nUne source nouvelle a été trouvée, mais ${technique ? 'un <b>incident technique</b> (pas un refus éditorial) a empêché la candidate' : 'la version candidate n’est pas publiable'} (${q}${codes.length ? ` : ${codes.join(', ')}` : ''}).\n${esc(lignesMotifs(motifsBlocage).join('\n'))}${etatLu}\nLa version publique reste en ligne ; rien n’a été modifié.` });
    await note(g, gen.delai ? 'delai' : 'bloquee', { qualification: q, codes });
    continue;
  }
  const ch = changementsFiche(publie.get(g.case_id).d, cand.d);
  if (!ch.substantiel && !(ch.inconnues_changees && rectificationDerivee(cand.generation?.acquis))) { console.log(`  · ${g.case_id} : aucun changement substantiel — rien à proposer`); await note(g, 'sans_changement', {}); continue; }
  const prop = exec('proposer-fiche.mjs', [g.case_id, '--generee', '--ecrire']);
  console.log(`  ${prop.ok && /proposition créée|DÉJÀ PROPOSÉE/.test(prop.out) ? '✅' : '⚠'} ${g.case_id} : +${ch.ajoutees.length} étape(s), −${ch.retirees.length}, ${ch.sources_nouvelles.length} source(s) nouvelle(s) · ${/DÉJÀ PROPOSÉE/.test(prop.out) ? 'déjà proposée' : /proposition créée/.test(prop.out) ? 'proposition créée (envoi par notifier-nouvelles)' : 'proposition NON créée'}`);
  if (prop.ok && /proposition créée/.test(prop.out)) ecrites++;
  await note(g, prop.ok ? 'proposee' : 'erreur', { ajoutees: ch.ajoutees.length, retirees: ch.retirees.length });
}
if (ecrites) sortie('change', 'true');
