#!/usr/bin/env node
// =====================================================================
// scripts/proposer-premieres-fiches.mjs — la PREMIÈRE fiche individuelle d'une nouveauté que le relais social attend (RELAIS REVIEW).
//
//   node scripts/proposer-premieres-fiches.mjs                  # plan : sélection seule (aucun modèle, aucune écriture, aucun envoi)
//   node scripts/proposer-premieres-fiches.mjs --ecrire         # génère le dossier, écrit l'aperçu et la proposition « APPROUVER LA FICHE » (l'envoi reste « notifier-nouvelles »)
//   --case FR-2026-0148   une seule affaire · --limite N   (défaut 2 affaires par passage)
//
// POURQUOI. Le relais social n'avance un événement qu'avec une fiche individuelle APPROUVÉE et SERVIE. Les mises à jour de fiches déjà approuvées sont automatiques
// (proposer-mises-a-jour-fiches.mjs) ; la PREMIÈRE fiche ne l'était pas : une nouvelle affaire (FR-2026-0148) ou une évolution sur une affaire sans fiche (FR-2026-0144)
// attendait une génération manuelle, pendant que la fenêtre de 7 jours de sa source se refermait.
//
// PÉRIMÈTRE (volontairement étroit : pas de génération en masse du stock historique) : les événements que le relais jugerait nouveaux (portNeon.candidats(T0) : tous
// leurs horodatages ≥ T0), affaires publiées, ni HOLD ni retrait, SANS fiche approuvée, sans proposition de fiche en attente, source de moins de 7 jours.
// Chaîne réutilisée telle quelle : generer-fiche (LLM déjà en place, gardes d'extraction) → proposer-fiche --generee → proposition Telegram (clic humain obligatoire).
// Rien n'est publié par ce script ; une fiche non proposable est dite UNE fois sur Telegram (jamais de silence technique).
// Sortie GitHub Actions : `change=true` si un aperçu a été écrit (à déposer sur main AVANT l'envoi de la proposition).
// =====================================================================
import { trace } from './referentiel/trace.mjs';
import { readFileSync, writeFileSync, appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { connecter } from './lib/neon.mjs';
import { dossierGeneree } from './lib/fiche-page.mjs';
import { portNeon } from './lib/relais-social-db.mjs';
import { verifierActivation } from './lib/relais-social.mjs';
import { FENETRE_SOURCE_JOURS, ageJours } from './lib/diffusion-sociale.mjs';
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
const DESIGNEE = A.includes('--designee'); // affaire DÉSIGNÉE par l'éditeur (exige --case) : hors périmètre du relais (ni événement récent, ni source de moins de 7 jours exigés) ; tous les autres garde-fous restent
const SANS_DELAI = A.includes('--sans-delai'); // relance explicite d'une affaire (--case) : ignore le délai de retentative
const RETENTE_H = 24; // une fiche non proposable n'est regénérée qu'une fois par jour (nouvelles sources possibles), jamais en boucle
const racine = (f) => new URL(`../${f}`, import.meta.url);
const lire = (f) => JSON.parse(readFileSync(racine(f), 'utf8'));
const sortie = (k, v) => { if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); };
sortie('change', 'false');

if (DESIGNEE && !(SEUL && /^(?:[A-Z]+-\d{4}-\d{4}|POC-\d+)$/.test(SEUL))) { console.error('--designee exige --case <identifiant>'); process.exit(2); }
const { sql } = connecter();
const port = portNeon(sql);
const now = new Date();
let activation = null;
if (!DESIGNEE) {
  if (!(await port.tablesPresentes())) { console.log('premières fiches : tables du relais absentes — rien'); process.exit(0); }
  activation = verifierActivation({ env: process.env, t0Row: await port.t0(), now });
  if (!activation.actif) { console.log(`premières fiches : relais inactif (${activation.raisons[0]}) — rien`); process.exit(0); }
}

const cases = new Map(lire('data/cases.json').cases.map((c) => [c.case_id, c]));
const ev = lire('data/evenements.json');
const holds = holdsPour('fiche');   // D3
const candidats = DESIGNEE
  ? (await sql`select c.case_id, c.publication_status::text ps, exists (select 1 from reviews r where r.case_id = c.case_id and r.decision = 'retirer') retire from cases c where c.case_id = ${SEUL}`).map((r) => ({ ...r, type: 'désignée' }))
  : (await port.candidats(activation.t0)).filter((c) => !SEUL || c.case_id === SEUL);
// CRÉATION NATURELLE (02/12, Saint-Genès FR-2026-0061, crèche de Rouen FR-2026-0083) : une affaire publiée par un GO « CRÉATION ET PUBLICATION » est
// DÉSIGNÉE par ce GO pour sa première fiche (le message de proposition l'annonce). Le relais ne la voit pas (créée en base avant T0) et elle n'a aucun
// événement : sans ce raccord, sa fiche n'était jamais proposée. Périmètre borné : les seules créations naturelles appliquées — jamais le stock historique.
if (!DESIGNEE) for (const r of await sql`select split_part(p.dedup_key, '|', 2) case_id, c.publication_status::text ps,
      exists (select 1 from reviews x where x.case_id = c.case_id and x.decision = 'retirer') retire
    from new_case_proposals p join cases c on c.case_id = split_part(p.dedup_key, '|', 2)
    where p.dedup_key like 'publication|%|creation|%' and p.decision = 'ACCEPT' and p.applied_at is not null`) {
  if (!SEUL || r.case_id === SEUL) candidats.push({ ...r, type: 'création', creation: true });
}

/** Plus récente date de source connue de l'affaire (carte publique + sources d'événements validés). */
const fraicheur = (id) => [...(cases.get(id)?.sources || []).map((s) => s.publication_date), ...(ev.affaires?.[id] || []).map((e) => e.source?.publie_le)]
  .map((d) => String(d || '').slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().pop() ?? null;

const retenues = [], ecartees = new Map();
const ecarte = (id, motif) => { ecartees.set(id, motif); };
for (const c of candidats) {
  if (retenues.some((r) => r.case_id === c.case_id) || ecartees.has(c.case_id)) continue;
  if (c.ps !== 'publiée' || c.retire) { ecarte(c.case_id, 'affaire non publiée ou retirée'); continue; }
  if (holds.has(c.case_id)) { ecarte(c.case_id, 'HOLD'); continue; }
  if (!cases.has(c.case_id)) { ecarte(c.case_id, 'absente de l’artefact public (projection en attente)'); continue; }
  if (ev.fiches_approuvees?.[c.case_id]) { ecarte(c.case_id, 'fiche déjà approuvée'); continue; }
  const age = ageJours(fraicheur(c.case_id), now);
  // La fenêtre de 7 jours est celle du RELAIS SOCIAL ; une première fiche désignée par un GO de création n'en dépend pas (le relais garde sa propre règle).
  if (!DESIGNEE && !c.creation && (age === null || age >= FENETRE_SOURCE_JOURS)) { ecarte(c.case_id, `source de plus de ${FENETRE_SOURCE_JOURS} jours ou non datée : le relais ne la relaierait plus`); continue; }
  if ((await sql`select 1 x from reviews where case_id = ${c.case_id} and comment like '[Fiche approuvée %' limit 1`).length) { ecarte(c.case_id, 'fiche approuvée, promotion en cours'); continue; }
  if ((await sql`select 1 x from new_case_proposals where payload->'page'->>'case_id' = ${c.case_id} and decision is null limit 1`).length) { ecarte(c.case_id, 'proposition de fiche déjà en attente de clic'); continue; }
  if (!SANS_DELAI && (await sql`select 1 x from telegram_journal where kind = 'application' and cle = ${'premiere-fiche:' + c.case_id} and resultat in ('bloquee', 'erreur') and at > now() - ${RETENTE_H + ' hours'}::interval limit 1`).length) { ecarte(c.case_id, `déjà tentée il y a moins de ${RETENTE_H} h`); continue; }
  retenues.push({ case_id: c.case_id, type: c.type, event_id: c.event_id ?? null, creation: !!c.creation, restant: age === null ? 0 : FENETRE_SOURCE_JOURS - age });
}
// La fenêtre qui se referme le plus tôt d'abord (relais) ; les créations ensuite, la plus récente d'abord.
retenues.sort((a, b) => Number(a.creation) - Number(b.creation) || (a.creation ? b.restant - a.restant : a.restant - b.restant));
const motifs = [...ecartees.values()].reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map());
console.log(`premières fiches : ${candidats.length} événement(s) candidat(s) du relais · ${retenues.length} affaire(s) sans fiche retenue(s) · écartées : ${[...motifs].map(([m, n]) => `${m} ×${n}`).join(', ') || 'aucune'}`);
for (const r of retenues) console.log(DESIGNEE ? `  · ${r.case_id} : désignée par l’éditeur (hors périmètre du relais)` : r.creation ? `  · ${r.case_id} : désignée par le GO « création et publication »` : `  · ${r.case_id} (${r.type}) : fenêtre de source restante ≈ ${r.restant.toFixed(1)} j`);
if (!ECRIRE || !retenues.length) process.exit(0);

const node = process.execPath;
const script = (f) => fileURLToPath(new URL(`./${f}`, import.meta.url));
// Dépôt public ⇒ logs publics : la sortie des scripts (titres, URL d'articles) n'est jamais réaffichée.
// Délai aligné sur proposer-mises-a-jour-fiches (25 min) : 02/12, la première fiche de Saint-Genès (13 sources) a été coupée à 10 min (« ERREUR DE GÉNÉRATION »).
// Un dépassement est une panne TECHNIQUE : dit comme tel et retenté au passage suivant, jamais bloqué 24 h comme une fiche non publiable.
const DELAI_GENERATION_MS = 25 * 60 * 1000;
const exec = (f, args) => { try { return { ok: true, out: execFileSync(node, [script(f), ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: DELAI_GENERATION_MS }) }; } catch (e) { return { ok: false, delai: e.code === 'ETIMEDOUT', out: String(e.stdout || '') + String(e.stderr || '') }; } };
const note = (id, resultat, details = {}) => journaliser(sql, { kind: 'application', cle: `premiere-fiche:${id}`, resultat, details: { ...details, ...trace({ objet: id, surface: 'fiche', composant: 'scripts/proposer-premieres-fiches.mjs', resultat, motifs: details.codes }) } });
let ecrites = 0;
for (const r of retenues.slice(0, LIMITE)) {
  // Une ÉVOLUTION s'appuie sur l'article de l'événement approuvé (case_events.article_id) : il n'est pas dans les sources de l'affaire. Sans lui, le générateur ne lit que
  // l'état antérieur et refuse la fiche (ETAT_NON_ETAYE : la carte affiche l'état nouveau, les sources lues n'établissent que l'ancien). Même mécanisme que les mises à jour de fiche.
  const args = [r.case_id, '--docs'];
  let dir = null;
  if (r.event_id) {
    const art = (await sql`select a.url, a.media, a.publication_date::text pd from case_events e join articles a using (article_id) where e.event_id = ${r.event_id}::uuid`)[0];
    if (art?.url) { dir = mkdtempSync(join(tmpdir(), 'sny-extra-')); const extra = join(dir, 'extra.json'); writeFileSync(extra, JSON.stringify({ [r.case_id]: [{ url: art.url, media: art.media, publication_date: art.pd }] })); args.push('--sources-extra', extra); }
  }
  const gen = exec('generer-fiche.mjs', args);
  if (dir) rmSync(dir, { recursive: true, force: true });
  const cand = gen.ok ? dossierGeneree(r.case_id) : null;
  if (!cand?.proposable) {
    if (gen.delai) {
      console.log(`  ⏳ ${r.case_id} : génération trop longue (délai de ${DELAI_GENERATION_MS / 60000} min dépassé) — nouvel essai au prochain passage`);
      await note(r.case_id, 'delai', {});
      continue;
    }
    const q = cand?.generation?.qualification ?? (gen.ok ? 'ABSENTE' : 'ERREUR DE GÉNÉRATION');
    // Codes de blocage (liste fermée, sans texte d'article) : l'éditeur n'a pas à les chercher dans un fichier ignoré par Git.
    const codes = (cand?.generation?.blocages || []).map((b) => b.code).filter((x) => /^[A-Z0-9_]{3,60}$/.test(String(x)));
    console.log(`  ⚠ ${r.case_id} : fiche non proposable (${q}${codes.length ? ` : ${[...new Set(codes)].join(', ')}` : ''})${gen.ok ? '' : ' — erreur du générateur'}`);
    // Référentiel (05/12) : chaque motif dit sa règle E/F/T, sa classe et la correction attendue (scripts/lib/motifs.mjs) ; un incident technique n'est
    // jamais présenté comme un refus ; un écart d'état dit l'état lu (libellés fermés et média seulement, aucun texte d'article). La clé porte les codes :
    // un motif NOUVEAU sur la même affaire est dit une fois (avant : une seule alerte par affaire, pour toujours, même si le motif changeait).
    const motifsBlocage = codes.length ? codes : [q];
    const technique = !gen.ok || toutTechnique(motifsBlocage);
    const pe = cand?.generation?.proposition_etat;
    const etatLu = pe?.de && pe?.vers ? `\nÉtat lu dans les sources : « ${esc(pe.vers)} »${pe.preuve?.media ? ` (${esc(pe.preuve.media)})` : ''} ; carte : « ${esc(pe.de)} ».` : '';
    await prevenirUneFois(sql, { cle: `premiere-fiche-bloquee:${r.case_id}${codes.length ? `:${[...new Set(codes)].sort().join('+')}` : ''}`, resultat: 'bloquee', texte: `⚠️ <b>Première fiche non proposée</b> — ${r.case_id}\n${DESIGNEE ? 'Vous avez demandé la première fiche de cette affaire' : 'Le relais social attend la fiche de cette nouveauté'}, mais ${technique ? 'un <b>incident technique</b> (pas un refus éditorial) a empêché la génération' : 'la génération n’a pas abouti à une fiche publiable'} (${q}${codes.length ? ` : ${[...new Set(codes)].join(', ')}` : ''}).\n${esc(lignesMotifs(motifsBlocage).join('\n'))}${etatLu}\nAucune publication ; ${technique ? 'reprise automatique au prochain passage' : `nouvel essai dans ${RETENTE_H} h si de nouvelles sources apparaissent, sinon la correction indiquée`}.` });
    await note(r.case_id, 'bloquee', { qualification: q, codes });
    continue;
  }
  const prop = exec('proposer-fiche.mjs', [r.case_id, '--generee', '--ecrire']);
  const creee = prop.ok && /proposition créée/.test(prop.out);
  console.log(`  ${creee || (prop.ok && /DÉJÀ PROPOSÉE/.test(prop.out)) ? '✅' : '⚠'} ${r.case_id} : ${creee ? 'proposition de fiche créée (envoi par notifier-nouvelles)' : /DÉJÀ PROPOSÉE/.test(prop.out) ? 'déjà proposée' : 'échec de la proposition'}`);
  if (creee) ecrites++;
  await note(r.case_id, prop.ok ? 'proposee' : 'erreur');
}
if (ecrites) sortie('change', 'true');
