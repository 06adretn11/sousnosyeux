#!/usr/bin/env node
// =====================================================================
// scripts/referentiel/rapport-hebdo.mjs — RAPPORT ÉDITORIAL HEBDOMADAIRE UNIQUE (sections A–G), lundi, job `controle` de sny-controle.yml.
//
// Même passage que la mesure SEO lue par la routine de pilotage du lundi : pas de nouveau digest, pas de message Telegram (alertes urgentes et GO restent
// dans leurs circuits). Données RÉELLES seulement : registre des règles, couverture des décisions, banc, remontées, journal et tables Neon (lecture seule,
// scripts/referentiel/mesures-production.mjs). Une donnée non disponible s'écrit « n/m » (non mesurée) et son trou est nommé : jamais 0.
// Dépôt PUBLIC : comptes, codes et identifiants seulement — jamais d'extrait, de nom ni de donnée personnelle.
//
//   node scripts/referentiel/rapport-hebdo.mjs                              Markdown (CI : | tee -a "$GITHUB_STEP_SUMMARY")
//   node scripts/referentiel/rapport-hebdo.mjs --mesures .cache/m.json      mesures relues d'un passage CI (sinon : Neon si joignable)
//   node scripts/referentiel/rapport-hebdo.mjs --html .cache/cockpit.html   COCKPIT interne (poste de l'éditeur, dossier ignoré par git)
// =====================================================================
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { verifier, vue } from './registre.mjs';
import { REGLES, DECISIONS_ATTENDUES, PRIORITES_DETTE } from './registre-source.mjs';
import { VERSION_DOCTRINE } from './trace.mjs';
import { SCENARIOS } from '../qa/test-banc-reference.mjs';
import { lireBlocs, etat, TERMINAUX } from '../lib/remontees.mjs';
import { gardes } from '../lib/social-editorial.mjs';
import { decompte, neutraliserDecomptes } from '../lib/garde-publique.mjs';
import { createHash } from 'node:crypto';
import { agreger, lignesDigest } from '../lib/digest-ecartes.mjs';
import { affairesSansFiche, constatSansFiche, datesEntreeCarte, ligneConstat, lireReserves, reservesPour } from '../lib/couverture-fiches.mjs';
import { holdsPour } from '../lib/holds.mjs';

const RACINE = new URL('../../', import.meta.url);
const lireTxt = (p) => readFileSync(new URL(p, RACINE), 'utf8');
export const jour = () => new Date().toISOString().slice(0, 10);
const nm = (x) => (x == null ? 'n/m' : String(x));

/** Échecs de GO (issue d'un clic) : restent visibles, jamais filtrés. */
export const RE_GO_ECHOUE = /erreur|[ée]chec|inapplicable|p[ée]rim|introuvable|refus/i;

export function banc() {
  const ko = [];
  for (const s of SCENARIOS) { try { s.f(); } catch { ko.push(s); } }
  return { total: SCENARIOS.length, ko };
}

/** Couverture des décisions éditoriales (scripts/referentiel/couverture-source.mjs). Absente → null (non mesurée). */
export async function couverture() {
  try {
    const { DECISIONS } = await import('./couverture-source.mjs');
    const par = (f) => DECISIONS.filter(f).reduce((m, d) => m.set(d.statut, (m.get(d.statut) || 0) + 1), new Map());
    return { total: DECISIONS.length, historiques: par((d) => !/^ULT-/.test(d.id)), ulterieures: par((d) => /^ULT-/.test(d.id)), decisions: DECISIONS };
  } catch { return null; }
}

/** Fiches servies (isolées et Hubs) → { id: texte du déroulé }. */
export function fichesServies() {
  const out = new Map();
  for (const f of readdirSync(new URL('data/hub-matiere/', RACINE)).filter((x) => x.endsWith('.json'))) {
    let m; try { m = JSON.parse(lireTxt(`data/hub-matiere/${f}`)); } catch { continue; }
    for (const [id, d] of Object.entries(m?.dossiers || {})) out.set(id, [...(d?.deroule || []).map((e) => e?.texte), ...(d?.inconnues || [])].filter(Boolean).join(' '));
  }
  return out;
}

/**
 * Contrôle d'un ÉCHANTILLON de contenus ACCEPTÉS (faux positifs) : tirage déterministe par semaine, gardes E5 du profil FICHE rejouées sur le texte
 * tel qu'il est SERVI (décomptes neutralisés au rendu, comme web/src/lib/hub-matiere.ts). Le lien de parenté (« la mère d'une élève ») est une règle du
 * seul profil S (social) : il n'est pas un défaut de fiche. La troncature ne concerne pas un déroulé.
 */
const HORS_PROFIL_FICHE = /lien de parenté|texte tronqué/;
export function echantillon(fiches, graine = jour(), n = 5) {
  const h = (s) => createHash('sha256').update(s).digest('hex');
  const ids = [...fiches.keys()].sort((a, b) => (h(graine + a) < h(graine + b) ? -1 : 1)).slice(0, n);
  const anomalies = ids.map((id) => {
    const servi = neutraliserDecomptes(fiches.get(id));
    return { id, motifs: [...gardes(servi, {}).bloquants.filter((x) => !HORS_PROFIL_FICHE.test(x)), ...(decompte(servi) ? ['décompte servi'] : [])] };
  }).filter((x) => x.motifs.length);
  return { ids, anomalies, servies: fiches.size };
}

/** Changements de doctrine sur 7 jours (git) ; historique absent (clone superficiel) → null. */
export function changements() {
  try {
    const out = execFileSync('git', ['log', '--since=7.days', '--format=%h %ad %s', '--date=short', '--', 'scripts/referentiel/registre-source.mjs', 'scripts/referentiel/evaluations.mjs', 'data/parametres-editoriaux.json', 'docs/referentiel/REFERENTIEL_EDITORIAL.md', 'data/publication-holds.json'], { cwd: RACINE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return out.split('\n').filter(Boolean).map((l) => l.slice(0, 140));
  } catch { return null; }
}

/**
 * Couverture en fiches (23/12/2026) : affaires publiées sur la carte SANS fiche servie (URL /affaires/<id>/ en 404), depuis quand (git : premier commit de
 * data/cases.json qui les porte ; historique absent → « non datée »), et pourquoi (HOLD, réserve éditoriale écrite, à rattraper). Lecture seule.
 */
export function couvertureFiches({ aujourdhui = jour() } = {}) {
  try {
    const liste = affairesSansFiche({ cases: JSON.parse(lireTxt('data/cases.json')), evenements: JSON.parse(lireTxt('data/evenements.json')), holdsFiche: holdsPour('fiche'), reserves: reservesPour(lireReserves()) });
    return constatSansFiche(liste, { dates: datesEntreeCarte(liste.map((x) => x.case_id), { cwd: fileURLToPath(RACINE) }), aujourdhui });
  } catch { return null; }
}

async function mesuresNeon() {
  if (!process.env.NEON_DATABASE_URL) return null;
  try { const { connecter } = await import('../lib/neon.mjs'); const { sql } = connecter(); const { mesurer } = await import('./mesures-production.mjs'); return await mesurer(sql); }
  catch { return null; }
}

/** Digests des écartés des 7 derniers jours (discovery_etat, écrits par maintenance-cycle). Neon absent → null (n/m). */
async function digestsNeon() {
  if (!process.env.NEON_DATABASE_URL) return null;
  try { const { connecter } = await import('../lib/neon.mjs'); const { sql } = connecter();
    const rows = await sql`select valeur from discovery_etat where cle like 'digest-ecartes:%' and maj > now() - interval '7 days'`;
    return agreger(rows.map((r) => { try { return JSON.parse(r.valeur); } catch { return null; } })); }
  catch { return null; }
}

const ETAPES = ['detectees', 'qualifiees', 'ecartees', 'proposees', 'approuvees', 'publiees', 'verifiees'];
const liste = (o, max = 8) => Object.entries(o instanceof Map ? Object.fromEntries(o) : o || {}).sort((a, b) => b[1] - a[1]).slice(0, max).map(([k, v]) => `${k} ${v}`).join(' · ') || '—';

/** Rapport Markdown A–G. Toutes les entrées sont injectables (tests). */
export function rapport({ reg = vue(), ecarts = verifier({}).ecarts, b = banc(), rm = null, m = null, cov = null, ech = null, chg = null, cf = null, attendus = DECISIONS_ATTENDUES, dg = null }) {
  const cycles = reg.reduce((x, r) => x.set(r.cycle, (x.get(r.cycle) || 0) + 1), new Map());
  const hyp = REGLES.flatMap((r) => (r.hypotheses || []).filter((x) => x.nature === 'hypothese').map((x) => ({ id: r.id, ...x })));
  const L = [`## Rapport éditorial — semaine du ${jour()}`, '', `Doctrine ${VERSION_DOCTRINE} · ${m ? `mesures de production du ${String(m.mesure_le).slice(0, 10)}` : 'mesures de production NON LUES (Neon absent de cet environnement) : toute valeur de production est « n/m »'}`, ''];

  L.push('### A. Exécution de la doctrine', '');
  if (cov) L.push(`- **Couverture des décisions** : ${cov.total} (dont ${[...cov.ulterieures.values()].reduce((a, c) => a + c, 0)} ultérieures au 01/12) — ${liste(new Map([...cov.historiques].map(([k, v]) => [k, v + (cov.ulterieures.get(k) || 0)])))}`);
  else L.push('- **Couverture des décisions** : n/m (scripts/referentiel/couverture-source.mjs absent)');
  L.push(`- **Registre** : ${reg.length} règles · cycle ${liste(cycles)} · ${reg.filter((r) => r.ouverte).length} non vérifiées en production · ${ecarts.length ? `**${ecarts.length} écart(s)** — ${ecarts.slice(0, 2).join(' | ')}` : 'conforme (aucune décision modifiée sans réévaluation)'}`,
    `- **Banc de référence** : ${b.total - b.ko.length}/${b.total}${b.ko.length ? ` — **RÉGRESSION** ${b.ko.map((s) => `${s.id} (${s.composant})`).join(', ')}` : ''}`,
    `- **Hypothèses d’implémentation à effet éditorial** (non confirmées) : ${hyp.length} — ${hyp.slice(0, 3).map((x) => `${x.quoi} = ${x.valeur}`).join(' ; ')}`,
    `- **Changements de doctrine (7 j)** : ${chg == null ? 'n/m (historique git absent)' : chg.length ? chg.join(' ; ') : 'aucun'}`, '');

  L.push('### B. Entonnoir éditorial (flux de la semaine · stock antérieur ouvert)', '');
  if (!m) L.push('n/m — mesures de production non lues.', '');
  else {
    L.push(`| Flux (unité) | ${ETAPES.join(' | ')} | stock ouvert | identifiants |`, `|---|${ETAPES.map(() => '---').join('|')}|---|---|`);
    for (const [k, f] of Object.entries(m.flux || {})) L.push(`| ${k} (${f.unite_amont ? `${f.unite_amont.split(' ')[0]} → ` : ''}${f.unite}) | ${ETAPES.map((e) => nm(f[e])).join(' | ')} | ${nm(f.stock_ouvert)} | ${(f.ids || []).slice(0, 5).join(', ') || '—'} |`);
    const dos = m.dossiers; L.push(`| dossiers éditoriaux (proposition à examiner) | ${dos ? Object.entries(dos).map(([k, d]) => `${k} : ${d.semaine} cette semaine, ${d.total} au total, dernière rédaction ${d.derniere_redaction ?? 'n/m'}`).join(' ; ') || 'aucune proposition' : 'n/m'} |||||||| ${dos ? Object.values(dos).flatMap((d) => d.ids).slice(0, 5).join(', ') || '—' : '—'} |`);
    const so = m.flux?.social;
    if (so) L.push('', `- **Relais social — matières** (qualification par passage, migration 033) : ${so.par_classe ? liste(so.par_classe) : 'n/m'} · qualification explicable ${nm(so.taux_qualification_explicable)} · silencieuses faute de date du fait (stock, arbitrage SOC-NON-DATE) ${nm(so.non_datees)}`,
      `- **Relais social — propositions** : notifiées ${nm(so.notifiees)} · expirées sans notification ${nm(so.expirees_non_notifiees)} · taux de notification ${nm(so.taux_notification)}`,
      `- **Relais social — captation** (matières approuvées de la semaine qualifiées par le relais, clé par clé) : ${nm(so.captation_attendues)} attendue(s) · **non captée(s) ${nm(so.captation_manquantes)}** · taux ${nm(so.taux_capture)} · actes mineurs hors règle (non attendus) ${nm(so.captation_hors_doctrine)}${so.captation_par_origine ? ` (${Object.entries(so.captation_par_origine).map(([k, v]) => `${k} ${v.manquantes}/${v.attendues}`).join(', ')})` : ''}${so.ids_non_captees?.length ? ` — à examiner : ${so.ids_non_captees.join(', ')}` : ''}`);
    L.push('', '« n/m » = non mesurable aujourd’hui (voir trous d’observabilité), jamais zéro. Les colonnes detectees/qualifiees/ecartees comptent l’unité amont quand elle est indiquée (signal, territoire) ; « publiees » discovery = candidates (stock compris) publiées sur GO dans la semaine.', '');
  }

  L.push('### C. Motifs de non-publication', '');
  if (!m) L.push('n/m', '');
  else {
    const pc = m.motifs?.par_classe || {};
    L.push(`- **Par classe** : ${liste(pc)}`, `- **Codes les plus fréquents** : ${liste(m.motifs?.par_code || {}, 10)}`,
      `- **Faux rejets possibles** (classe « règle restrictive ») : ${nm(pc.regle_restrictive ?? (Object.keys(pc).length ? 0 : null))} — à relire en priorité : une règle trop restrictive écarte des matières intéressantes`, '');
  }

  // Digest des écartés (GO du 26/12/2026) : par motif, compteurs et exemples masqués (lib/digest-ecartes.mjs) — pour challenger les décisions de la maintenance.
  L.push('### C2. Digest des éléments écartés par la maintenance (7 j)', '', ...lignesDigest(dg ?? m?.digest_ecartes ?? null), '');

  L.push('### D. Exécution des décisions humaines (GO)', '');
  if (!m) L.push('n/m', '');
  else { const g = m.go || {}; const ad = g.en_attente_detail, af = (id) => (g.affaires?.[id] ? `${id} → ${g.affaires[id]}` : id); L.push(`- clics reçus (7 j) ${nm(g.recus)} · décisions appliquées (7 j) ${nm(g.appliques)} · **échoués ${nm(g.echoues)}** · abandonnés ${nm(g.abandonnes)} · obsolètes ${nm(g.obsoletes)}`, `- décisions enregistrées NON appliquées (stock total, toutes semaines) ${nm(g.en_attente)}${ad ? ` — affaires ACCEPT ${nm(ad.affaires_accept)} · affaires REJECT ${nm(ad.affaires_reject)} · changements d’état ACCEPT ${nm(ad.etats_accept)} · dont antérieures à 7 j ${nm(ad.anterieurs_7j)} · plus ancienne ${nm(ad.age_max_jours)} j (hors enrichissements acceptés sans événement par conception : ${nm(ad.enrichissements_sans_evenement)})` : ''}`); L.push(`- diffusions sociales envoyées non vérifiées ${nm(g.non_verifies)}`, `- GO échoués (devenir) : ${g.echecs_detail?.length ? g.echecs_detail.map((x) => `${x.id ? af(x.id) : 'sans identifiant'} — ${x.issue}${x.le ? ` (${x.le})` : ''}`).join(' ; ') : (g.ids_echoues || []).map(af).join(', ') || '—'}`, `- plus anciennes décisions non appliquées : ${(g.ids_en_attente || []).slice(0, 8).map(af).join(', ') || '—'}`, ''); }

  L.push('### E. Qualité éditoriale', '');
  // État ACTUEL (contrôle du jour, même job) d'abord ; le journal ne garde que les alertes de sûreté envoyées, éventuellement corrigées depuis.
  const jourC = (() => { try { return readFileSync(new URL('../../.cache-controle.txt', import.meta.url), 'utf8').split(/\r?\n/).filter((l) => /^contrôle des productions :|^défauts de sûreté servis/.test(l)).join(' · '); } catch { return null; } })();
  L.push(`- **Contrôle du jour (site servi, propositions et posts des 3 derniers jours)** : ${jourC ?? 'n/m (contrôle non exécuté dans ce passage)'}`);
  L.push(`- Alertes de sûreté envoyées sur 7 j (historique, possiblement corrigées depuis) : ${m ? `${nm(m.qualite?.constats)} — ${liste(m.qualite?.par_regle || {})}${m.qualite?.ids?.length ? ` — affaires : ${m.qualite.ids.join(', ')}` : ''}` : 'n/m'}`);
  // Une affaire visible sur la carte sans page de fiche ne doit plus redevenir silencieuse (constat du 23/12 : 15 affaires, URL directes en 404).
  L.push(`- **Couverture en fiches** : ${cf ? ligneConstat(cf) : 'n/m (constat non calculé)'}${cf?.au_dela?.length ? ` — sans fiche depuis plus de ${cf.seuil} j : ${cf.au_dela.join(', ')}` : ''}`);
  if (ech) L.push(`- **Échantillon de contenus ACCEPTÉS relus par les gardes** (${ech.ids.length}/${ech.servies} fiches servies) : ${ech.ids.join(', ')} — ${ech.anomalies.length ? `**${ech.anomalies.length} anomalie(s)** : ${ech.anomalies.map((a) => `${a.id} (${a.motifs.join(', ')})`).join(' ; ')}` : 'aucune anomalie détectable par les gardes'} ; relecture humaine de ces fiches recommandée (sens, attribution)`);
  L.push('');

  L.push('### E2. Muse et pistes à qualifier', '');
  if (!m || !m.muse) L.push('n/m', '');
  else {
    const mu = m.muse; const joursMuse = mu.jours || [];
    L.push(`- Passages Muse consignés (7 j) : ${joursMuse.length}/7 — ${joursMuse.length ? liste(mu.par_etat || {}) : '**aucun** : lecture non raccordée ou étape en panne (≠ « aucun signal »)'}`);
    if (joursMuse.length) L.push(`- Détail : ${joursMuse.map((j) => `${j.jour} ${j.etat} (lus ${nm(j.lus)}, pistes ${nm(j.pistes)}, veilles ${nm(j.veilles)})`).join(' · ')}`);
    L.push(`- Pistes écrites (7 j) ${nm(mu.pistes_ecrites)} dont Muse ${nm(mu.pistes_muse)} · notifiées (7 j) ${nm(mu.pistes_notifiees)} · **en attente de notification ${nm(mu.pistes_en_attente)}** (la plus ancienne : ${nm(mu.attente_max_jours)} j) · motifs : ${liste(mu.pistes_par_motif || {})}`);
    const ouv = mu.ouvertes || [];
    L.push(`- **Pistes ouvertes (notifiées, non tranchées) : ${ouv.length}** · décisions consignées : ${nm(mu.decisions)} — une piste reste ici jusqu’à son entrée dans \`data/pistes-decisions.json\` (TRAITEE ou REJETEE, avec motif).`);
    for (const p of ouv.slice(0, 25)) L.push(`  - \`${p.ref}\` · notifiée (message ${p.message_id ?? 'n/m'}) · découverte le ${p.decouvert_le} · ${p.motif} → **${p.destination}** — décision attendue : ${p.decision_attendue}`);
    if (ouv.length > 25) L.push(`  - … et ${ouv.length - 25} autre(s), plus récentes.`);
  }
  L.push('');

  L.push('### F. Amélioration continue (remontées Dot et autres)', '');
  if (rm) {
    const semaine = (rm.blocs || []).filter((x) => (x.champs.mis_a_jour_le || x.champs.recu_le || '') >= new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10));
    L.push(`- ${rm.total} remontées · **${rm.ouvertes.length} ouvertes** (plus ancienne ${rm.ouvertes[0]?.age ?? 0} j) · ${liste(rm.parStatut)}`,
      `- Mouvements de la semaine : ${semaine.length} (${semaine.filter((x) => TERMINAUX.includes(x.champs.statut)).length} closes) · récurrence par règle : ${liste(rm.parRegle, 5)}`);
  } else L.push('- n/m');
  L.push('');

  L.push('### G. Décisions attendues d’Adrien (priorisées)', '');
  const sansSuite = Object.entries(m?.dossiers || {}).filter(([, d]) => d.sans_suite_14j);
  if (sansSuite.length) L.push(`0. **Propositions de mise à jour de dossier sans suite depuis plus de 14 jours** : ${sansSuite.map(([k, d]) => `${k} (${d.ids_sans_suite.join(', ') || d.sans_suite_14j})`).join(' ; ')} — rédiger dans le dossier ou laisser l’information à la fiche.`);
  for (const d of [...attendus].sort((x, y) => x.priorite - y.priorite)) L.push(`${d.priorite}. **${d.question}** — *Recommandation* : ${d.recommandation} *Conséquences* : ${d.consequences}${d.exemples?.length ? ` *Exemples* : ${d.exemples.join(', ')}` : ''}`);
  L.push('');

  L.push('### H. Dette éditoriale priorisée (backlog)', '');
  if (!cov?.decisions) L.push('n/m (couverture absente)', '');
  else {
    const D = new Map(cov.decisions.map((d) => [d.id, d]));
    const court = (t) => String(t ?? '').slice(0, 170);
    for (const pr of PRIORITES_DETTE) L.push(`${pr.rang}. **${pr.titre}** (${pr.impact}) — ${pr.ids.map((id) => `${id} [${D.get(id)?.statut ?? '?'}] ${court(D.get(id)?.note)}`).join(' · ')}`);
    const prio = new Set(PRIORITES_DETTE.flatMap((x) => x.ids));
    const de = (st) => cov.decisions.filter((d) => d.statut === st && !prio.has(d.id)).map((d) => d.id);
    L.push('', `- **Autres partielles** (${de('partielle').length}) : ${de('partielle').join(', ') || '—'}`,
      `- **Décidées non implémentées** : ${de('documentee_non_implementee').join(', ') || '—'}`,
      `- **Exécutées hors registre** (${de('executee_non_enregistree').length}) — à enregistrer quand une preuve réelle existe, sans promotion au calendrier : ${de('executee_non_enregistree').join(', ')}`,
      `- **Hypothèses non validées** (${hyp.length}, jamais en bloc) : ${hyp.map((x) => `${x.id} · ${x.quoi}`).join(' ; ')}`, '');
  }

  const trous = [...(m?.trous || []), ...(m ? [] : ['mesures de production : Neon non lu dans cet environnement'])];
  L.push('### Trous d’observabilité', '', ...(trous.length ? trous.slice(0, 12).map((t) => `- ${t}`) : ['- aucun']), trous.length > 12 ? `- … +${trous.length - 12}` : '');
  return L.filter((x, i, a) => !(x === '' && a[i - 1] === '')).join('\n');
}

export async function collecter({ mesuresFichier = null } = {}) {
  const blocs = lireBlocs(lireTxt('docs/referentiel/REMONTEES.md')).filter((x) => x.id);
  const rm = { ...etat(blocs, jour()), blocs };
  const m = mesuresFichier ? JSON.parse(readFileSync(mesuresFichier, 'utf8')) : await mesuresNeon();
  const dg = await digestsNeon();
  if (m && dg) m.digest_ecartes = dg;   // repris par le bloc « Mesures brutes » : la revue locale (--depuis-ci) le relit sans Neon
  return { rm, m, dg, cov: await couverture(), ech: echantillon(fichesServies()), chg: changements(), cf: couvertureFiches() };
}

const direct = /rapport-hebdo\.mjs$/.test(String(process.argv[1] || '').replace(/\\/g, '/'));
if (direct) {
  const arg = (f) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : null);
  // --depuis-ci : mesures du dernier passage réussi de sny-controle (bloc « Mesures brutes » de son journal, comptes et identifiants seulement),
  // écrites dans .cache/mesures.json — revue du lundi en une commande, sans accès Neon sur le poste. Exige gh authentifié.
  let mesuresFichier = arg('--mesures');
  if (process.argv.includes('--depuis-ci')) {
    const gh = (a) => execFileSync('gh', a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
    const R = '06adretn11/sousnosyeux';
    // passages réussis récents (toute branche : les mesures lisent la même base) ; le premier dont le journal porte le bloc de mesures
    const runs = JSON.parse(gh(['run', 'list', '--repo', R, '--workflow', 'sny-controle.yml', '--status', 'success', '--limit', '10', '--json', 'databaseId,createdAt,headBranch']));
    let run = null, brut = null;
    for (const r of runs) {
      const job = JSON.parse(gh(['run', 'view', String(r.databaseId), '--repo', R, '--json', 'jobs'])).jobs.find((j) => j.name === 'controle');
      if (!job) continue;
      let log = ''; try { log = gh(['api', '--allow-escape-sequences', `repos/${R}/actions/jobs/${job.databaseId}/logs`]); } catch { continue; }
      const i = log.indexOf('MESURES:DEBUT'); const d = log.indexOf('{', i); const f = log.indexOf('MESURES:FIN', d);
      if (i >= 0 && d > i && f > d) { run = r; brut = log.slice(d, log.lastIndexOf('}', f) + 1); break; }
    }
    if (!brut) { console.error('aucun passage réussi récent de sny-controle ne porte de mesures (rapport du lundi ou rapport_seul=true)'); process.exit(2); }
    mesuresFichier = fileURLToPath(new URL('../../.cache/mesures.json', import.meta.url));
    mkdirSync(dirname(mesuresFichier), { recursive: true });
    writeFileSync(mesuresFichier, JSON.stringify(JSON.parse(brut), null, 1));
    console.error(`mesures du passage sny-controle ${run.databaseId} (${run.headBranch}, ${run.createdAt.slice(0, 10)}) → .cache/mesures.json`);
  }
  const donnees = await collecter({ mesuresFichier });
  const md = rapport(donnees);
  if (process.argv.includes('--html')) {
    const { ecrireCockpit } = await import('./cockpit.mjs');
    const cible = arg('--html') || '';
    try { console.log(ecrireCockpit(cible, { ...donnees, md })); } catch (e) { console.error(e.message); process.exit(2); }
  } else {
    console.log(md);
    // Mesures brutes (comptes, codes, identifiants : publiables) pour alimenter le cockpit local : `--mesures` sur un poste.
    if (donnees.m) console.log(`\n<details><summary>Mesures brutes (JSON)</summary>\n\n<!-- MESURES:DEBUT -->\n\`\`\`json\n${JSON.stringify(donnees.m)}\n\`\`\`\n<!-- MESURES:FIN -->\n</details>`);
  }
}
