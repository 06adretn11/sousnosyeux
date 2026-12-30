// Sobriété Neon (incident du 10/12/2026) — équivalence fonctionnelle des deux corrections :
//   1. garde des passages (scripts/garde-passage.mjs) : un passage n'est sauté que si rien n'a pu changer la mémoire ; tout doute ⇒ passage complet ;
//   2. lecture ciblée des dossiers (lib/promouvoir-fiche : affairesAJour) : écarter les affaires à jour ne change JAMAIS le plan de promotion.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { decider, deciderQuotidien, deciderAppliquer, principal, SANS_EFFET, MARQUEUR_RESTE } from '../garde-passage.mjs';
import { FENETRE_UTC } from '../lib/reprise-bornee.mjs';
import { hashDossier } from '../lib/fiche-page.mjs';
import { evaluerPromotions, affairesAJour } from '../lib/promouvoir-fiche.mjs';

let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };

// ---------------------------------------------------------------- 1. garde
const T = '2026-12-10T10:00:00Z';
const ok = { debut: T, conclusion: 'success', head_sha: 'aaa1111' };
const a = (min) => new Date(new Date(T).getTime() + min * 60000);
const run = (name, o = {}) => ({ id: Math.random(), name, status: 'completed', conclusion: 'success', created_at: a(5).toISOString(), updated_at: a(10).toISOString(), ...o });
const g = (o = {}) => decider({ maintenant: a(30), dernier: ok, headMain: 'aaa1111', runs: [], runsComplets: true, ...o });

t('garde · passage sans changement (30 min après un passage complet réussi, main inchangé, aucun écrivain) : sauté, Neon non sollicité', () => {
  assert.equal(g().complet, false);
  assert.equal(g({ runs: [run('sny-maj-fiches'), run('sny-clics'), run('sny-qa-pr'), run('sny-cycle', { conclusion: 'skipped' })] }).complet, false, 'suite, garde elle-même, check de PR, run sauté : sans effet');
  assert.equal(g({ runs: [run('sny-cycle', { sansTravail: true }), run('sny-discovery', { sansTravail: true })] }).complet, false, 'créneau planifié à vide (garde-fou quotidien) : sans effet (contre-audit S4)');
  assert.equal(g({ runs: [run('sny-cycle', { sansTravail: false })] }).complet, true, 'étape de travail exécutée : écrivain');
  // Contre-audit de l'état final (m6) : une suite en échec ou annulée a pu créer des propositions non envoyées.
  assert.equal(g({ runs: [run('sny-maj-fiches', { conclusion: 'failure' })] }).complet, true, 'sny-maj-fiches en échec : écrivain');
  assert.equal(g({ runs: [run('sny-maj-fiches', { conclusion: 'cancelled' })] }).complet, true, 'sny-maj-fiches annulée : écrivain');
});
t('garde · travail resté en plan par un passage réussi (plafond d’envoi, étape non bloquante en échec) : le suivant est complet (contre-audit S2)', () => {
  assert.equal(g({ dernier: { ...ok, resteAFaire: true } }).complet, true);
});
t('garde · webhook Telegram retiré (polling) ou clics en attente de livraison ou état illisible : complet (contre-audit S3)', () => {
  assert.equal(g({ telegram: { enAttente: true, motif: 'webhook Telegram absent' } }).complet, true);
  assert.equal(g({ telegram: { enAttente: false } }).complet, false);
});
t('garde · nouveau clic Telegram (sny-telegram terminé depuis, même annulé par la concurrence) : complet', () => {
  assert.equal(g({ runs: [run('sny-telegram')] }).complet, true);
  assert.equal(g({ runs: [run('sny-telegram', { conclusion: 'cancelled' })] }).complet, true, 'le job « enregistrer » a pu journaliser le clic');
});
t('garde · GO enregistré mais non appliqué : enregistrement ou passage précédent en échec ⇒ complet (reprise à 30 min comme avant)', () => {
  assert.equal(g({ runs: [run('sny-telegram', { conclusion: 'failure' })] }).complet, true);
  assert.equal(g({ dernier: { ...ok, conclusion: 'failure' } }).complet, true);
  assert.equal(g({ dernier: { ...ok, conclusion: 'cancelled' } }).complet, true);
});
t('garde · publication interrompue : reprise automatique (rang ≥ 1) ou passage manuel demandé ⇒ complet sans condition', () => {
  assert.equal(g({ force: 'reprise automatique 1' }).complet, true);
  assert.equal(g({ force: 'passage complet demandé', dernier: null }).complet, true);
});
t('garde · déploiement en retard / versions concurrentes / règles éditoriales modifiées : tout commit sur main ⇒ complet', () => {
  assert.equal(g({ headMain: 'bbb2222' }).complet, true);
});
t('garde · retrait, HOLD, révocation, correction, reprise : clic (sny-telegram) ou workflow manuel écrivain ⇒ complet', () => {
  for (const w of ['sny-telegram', 'sny-correction-donnees', 'sny-reprise', 'sny-pont-etat', 'sny-confirmer-recoupement', 'sny-cycle', 'sny-discovery']) assert.equal(g({ runs: [run(w)] }).complet, true, w);
});
t('garde · échéance temporelle sans nouvelle source : passage complet au plus tard toutes les 3 h, nuit comprise', () => {
  assert.equal(g({ maintenant: a(179) }).complet, false);
  assert.equal(g({ maintenant: a(180) }).complet, true);
});
t('garde · doute ⇒ complet : aucun passage complet retrouvé, historique des workflows tronqué, date illisible', () => {
  assert.equal(g({ dernier: null }).complet, true);
  assert.equal(g({ runsComplets: false }).complet, true);
  assert.equal(g({ dernier: { ...ok, debut: 'illisible' } }).complet, true);
});
t('garde · un écrivain terminé AVANT le dernier passage complet ou encore en cours est déjà lu / sera vu à sa fin', () => {
  assert.equal(g({ runs: [run('sny-cycle', { updated_at: a(-1).toISOString() })] }).complet, false);
  assert.equal(g({ runs: [run('sny-cycle', { status: 'in_progress', conclusion: null })] }).complet, false);
});
t('garde · câblage : sny-clics et sny-maj-fiches ne touchent Neon qu\'après la garde ; reprise et Worker inchangés', () => {
  const clics = readFileSync(new URL('../../.github/workflows/sny-clics.yml', import.meta.url), 'utf8');
  const maj = readFileSync(new URL('../../.github/workflows/sny-maj-fiches.yml', import.meta.url), 'utf8');
  // Garde en panne ⇒ sortie absente ⇒ passage : seul un « false » explicite saute (contre-audit S1).
  assert.match(clics, /clics:\r?\n\s+needs: garde\r?\n(\s+#.*\r?\n)*\s+if: \$\{\{ !cancelled\(\) && needs\.garde\.outputs\.complet != 'false' \}\}/);
  assert.match(maj, /maj:[\s\S]*?needs: garde\r?\n(\s+#.*\r?\n)*\s+if: \$\{\{ !cancelled\(\) && needs\.garde\.outputs\.complet != 'false' && \(github\.event_name != 'workflow_run' \|\| contains/);
  assert.ok(clics.includes(`- name: ${MARQUEUR_RESTE}`), 'le marqueur lu par la garde existe sous ce nom exact');
  assert.match(clics, /steps\.notifier\.outputs\.reste == 'true'/);
  assert.match(clics, /steps\.proposer\.outputs\.reste == 'true'/, 'plafond de propositions de publication atteint ⇒ marqueur');
  assert.match(clics, /id: notifier\r?\n(\s+#.*\r?\n)*\s+shell: bash\r?\n/, 'pipefail : un échec de notifier-nouvelles n’est pas masqué par tee');
  assert.ok(/TELEGRAM_BOT_TOKEN/.test(clics.split(/\n  garde:/)[1]), 'la garde lit l’état du webhook Telegram');
  assert.match(clics, /cron: '7,37 \* \* \* \*'/, 'filet de sécurité de 30 min conservé');
  assert.ok(!/NEON_DATABASE_URL/.test(clics.split(/\n  garde:/)[1]), 'la garde ne reçoit pas les identifiants Neon');
  assert.ok(SANS_EFFET.has('sny-maj-fiches') && !SANS_EFFET.has('sny-telegram'));
});

// ---------------------------------------------------------------- 1 bis. collecte réelle (principal) sur une API GitHub/Telegram simulée (contre-audit M2)
const MOI = 999;
const simuler = ({ webhook = { url: 'https://w', pending_update_count: 0 }, marqueur = false, travailCycle = false, pleine = false, panne = false, jobsSuite = null, cycleEchec = false } = {}) => async (url) => {
  const rep = (o) => ({ ok: true, status: 200, json: async () => o });
  if (panne && url.includes('api.github.com')) return { ok: false, status: 502, json: async () => ({}) };
  if (url.includes('getWebhookInfo')) return rep({ ok: true, result: webhook });
  if (url.includes('workflows/sny-clics.yml/runs')) return rep({ workflow_runs: [{ id: MOI, head_sha: 'h1' }, { id: 2, head_sha: 'h1' }, { id: 1, head_sha: 'h1' }] });
  if (url.includes('commits/main')) return rep({ sha: 'h1' });
  if (url.includes('/runs/2/jobs')) return rep({ jobs: [{ name: 'garde', conclusion: 'success' }, { name: 'clics', conclusion: 'skipped' }] });
  if (url.includes('/runs/1/jobs')) return rep({ jobs: [{ name: 'clics', conclusion: 'success', started_at: a(0).toISOString(), steps: [{ name: 'Recevoir les clics Telegram', conclusion: 'success' }, { name: `${MARQUEUR_RESTE} (le prochain passage sera complet)`, conclusion: marqueur ? 'success' : 'skipped' }] }] });
  if (url.includes('/runs/7/jobs')) return rep({ jobs: [{ name: 'cycle', steps: [{ name: '0. garde-fou quotidien', conclusion: 'success' }, { name: 'A. veille (Google News)', conclusion: travailCycle ? 'success' : 'skipped' }] }] });
  // Relais sauté par la garde « quotidien » : job de travail entier sauté (aucune étape), seule la garde a tourné.
  if (url.includes('/runs/9/jobs')) return rep({ jobs: [{ name: 'garde', conclusion: 'success', steps: [{ name: 'Le passage du jour reste-t-il à faire ?', conclusion: 'success' }] }, { name: 'discovery', conclusion: 'skipped', steps: [] }] });
  if (url.includes('/runs/42/jobs')) return rep({ jobs: jobsSuite });
  if (url.includes('actions/runs?per_page=100')) {
    const base = [{ ...run('sny-clics', { id: MOI, status: 'in_progress', conclusion: null, created_at: a(30).toISOString() }) }, run('sny-cycle', { id: 7, ...(cycleEchec ? { conclusion: 'failure' } : {}) }), run('sny-maj-fiches', { id: 8 }), run('sny-discovery', { id: 9 })];
    const remplissage = pleine ? Array.from({ length: 97 }, (_, i) => run('sny-maj-fiches', { id: 100 + i, created_at: a(1).toISOString() })) : [];
    return rep({ workflow_runs: [...base, ...remplissage] });
  }
  throw new Error(`URL non simulée ${url}`);
};
const ENV = { GITHUB_REPOSITORY: 'o/r', GITHUB_RUN_ID: String(MOI), GITHUB_EVENT_NAME: 'workflow_dispatch', REPRISE: '0', TELEGRAM_BOT_TOKEN: 'x' };
const p = async (o, argv = ['clics']) => (await principal(argv, ENV, simuler(o), a(30))).complet;
const sortieConsole = console.log; console.log = () => {};
const R = {
  calme: await p(), marqueur: await p({ marqueur: true }), cycle: await p({ travailCycle: true }), pleine: await p({ pleine: true }), panne: await p({ panne: true }),
  polling: await p({ webhook: { url: '', pending_update_count: 0 } }), attente: await p({ webhook: { url: 'https://w', pending_update_count: 2 } }),
  suiteSautee: await p({ jobsSuite: [{ name: 'garde', conclusion: 'success' }, { name: 'clics', conclusion: 'skipped' }] }, ['suite', '42']),
  suiteGardeEnPanne: await p({ jobsSuite: [{ name: 'garde', conclusion: 'failure' }, { name: 'clics', conclusion: 'skipped' }] }, ['suite', '42']),
  suiteDirecte: await p({}, ['suite', '']),
  cycleEchec: await p({ cycleEchec: true }),
};
console.log = sortieConsole;
t('collecte · passage calme : dernier passage COMPLET retrouvé derrière un passage sauté, run courant exclu, créneau sny-cycle à vide et relais sny-discovery sauté par sa garde (aucune étape) ignorés ⇒ sauté', () => assert.equal(R.calme, false));
t('collecte · marqueur « travail resté en plan », étape de travail de sny-cycle exécutée ⇒ complet', () => { assert.equal(R.marqueur, true); assert.equal(R.cycle, true); });
t('collecte · sny-cycle en échec (étape A sautée mais C–F ont pu écrire) : jamais « sans travail » ⇒ complet (contre-audit m4)', () => assert.equal(R.cycleEchec, true));
t('collecte · page d’historique pleine (100 runs, run courant compris) sans remonter au dernier passage complet ⇒ complet (contre-audit M1)', () => assert.equal(R.pleine, true));
t('collecte · API GitHub en panne, webhook retiré, clics en attente de livraison ⇒ complet', () => { assert.equal(R.panne, true); assert.equal(R.polling, true); assert.equal(R.attente, true); });
t('collecte · suite : sautée seulement si la garde du sny-clics a RÉUSSI et sauté le passage ; déclenchement direct ⇒ passage', () => { assert.equal(R.suiteSautee, false); assert.equal(R.suiteGardeEnPanne, true); assert.equal(R.suiteDirecte, true); });

// ---------------------------------------------------------------- 1 ter. passage quotidien (audit des runs du 13 au 22/12/2026)
// Le 13/12 (discovery) et le 15/12 (maintenance) : la seule occasion du jour, en attente dans le groupe sny-telegram, a été remplacée par le sny-clics
// suivant du cœur de rythme ⇒ aucun passage productif. Correctif : relais de CHAQUE fin réussie de sny-clics, garde GitHub avant tout réveil de Neon,
// groupe de concurrence porté par le job de travail (un relais sauté n'occupe plus la place d'attente — vérifié par expérience le 22/12).
const J = '2026-12-15';
const at = (hhmm) => new Date(`${J}T${hhmm}:00Z`);
const consigne = (id) => ({ id, etapes: [{ name: '0. garde-fou quotidien', conclusion: 'success' }, { name: 'A. veille (Google News → data/watch-report.json)', conclusion: 'success' }, { name: 'Z. consigner le passage du jour', conclusion: 'success' }] });
const aVide = (id) => ({ id, etapes: [{ name: '0. garde-fou quotidien', conclusion: 'success' }, { name: 'A. veille (Google News → data/watch-report.json)', conclusion: 'skipped' }, { name: 'Z. consigner le passage du jour', conclusion: 'skipped' }] });
const incomplet = (id) => ({ id, etapes: [{ name: 'A. veille (Google News → data/watch-report.json)', conclusion: 'success' }, { name: 'Z. consigner le passage du jour', conclusion: 'skipped' }] });
const q = (hhmm, passes) => deciderQuotidien({ maintenant: at(hhmm), fenetre: FENETRE_UTC, passes }).complet;

t('quotidien · sauté seulement quand le garde-fou Neon sauterait à coup sûr : passage déjà consigné aujourd’hui, ou hors fenêtre', () => {
  assert.equal(q('13:07', [aVide(1), consigne(2)]), false, 'Z réussi aujourd’hui = clé Neon du jour posée');
  assert.equal(q('03:07', []), false, 'nuit : hors fenêtre');
  assert.equal(q('19:07', []), false, 'fin de fenêtre exclue (comme decisionGarde)');
});
t('quotidien · 15/12 rejoué : occasions de 12:58 et 18:01 annulées, aucun run réussi ⇒ chaque relais suivant de la fenêtre travaille', () => {
  assert.equal(q('13:07', []), true);
  assert.equal(q('13:07', [aVide(1), aVide(2)]), true, 'créneaux à vide : rien de consigné');
});
t('quotidien · passage incomplet (veille interrompue, Z non consigné) ou historique illisible ⇒ le garde-fou Neon décide (reprise bornée inchangée)', () => {
  assert.equal(q('13:07', [incomplet(1)]), true);
  assert.equal(q('13:07', null), true);
});

const simulerQ = ({ runs = [], jobs = {}, panne = false, total = null } = {}) => async (url) => {
  const rep = (o) => ({ ok: true, status: 200, json: async () => o });
  if (panne) return { ok: false, status: 502, json: async () => ({}) };
  if (url.includes('actions/workflows/sny-cycle.yml/runs')) {
    assert.ok(new RegExp(`created=${encodeURIComponent(`${J}T05:00:00Z..${J}T`)}\\d\\d%3A\\d\\d%3A\\d\\dZ$`).test(url), `fenêtre du jour seulement (ouverture → maintenant) : ${url}`);
    return rep({ total_count: total ?? runs.length, workflow_runs: runs });
  }
  const m = /\/runs\/(\d+)\/jobs/.exec(url);
  if (m) return rep({ jobs: [{ name: 'cycle', steps: jobs[m[1]] || [] }] });
  throw new Error(`URL non simulée ${url}`);
};
const rq = (id, hhmm, o = {}) => ({ id, status: 'completed', conclusion: 'success', created_at: `${J}T${hhmm}:00Z`, ...o });
const pq = async (o, hhmm = '13:07') => (await principal(['quotidien', 'sny-cycle.yml'], { ...ENV, GITHUB_EVENT_NAME: 'workflow_run' }, simulerQ(o), at(hhmm))).complet;
console.log = () => {};
const Q = {
  vide: await pq({}),
  fait: await pq({ runs: [rq(3, '12:00'), rq(2, '08:00'), rq(1, '06:00', { conclusion: 'cancelled' })], jobs: { 2: consigne(2).etapes, 3: aVide(3).etapes } }),
  annules: await pq({ runs: [rq(1, '12:58', { conclusion: 'cancelled' })] }),
  courant: await pq({ runs: [rq(MOI, '13:07', { status: 'in_progress', conclusion: null })] }),
  panne: await pq({ panne: true }),
  tronque: await pq({ runs: [rq(1, '06:00')], total: 140 }),
  nuit: await pq({ panne: true }, '02:00'),
  mauvaisWf: (await principal(['quotidien', '../x'], ENV, simulerQ({}), at('13:07'))).complet,
};
console.log = sortieConsole;
t('quotidien · collecte : run consigné retrouvé (annulés et créneaux à vide ignorés) ⇒ sauté ; rien de consigné, seulement des annulations ⇒ travaille', () => {
  assert.equal(Q.fait, false); assert.equal(Q.vide, true); assert.equal(Q.annules, true); assert.equal(Q.courant, true);
});
t('quotidien · doute ⇒ travaille : API en panne, historique tronqué, workflow invalide ; la nuit, aucun appel (hors fenêtre)', () => {
  assert.equal(Q.panne, true); assert.equal(Q.tronque, true); assert.equal(Q.mauvaisWf, true); assert.equal(Q.nuit, false);
});
t('quotidien · câblage : cycle et discovery relayés par CHAQUE sny-clics réussi, garde GitHub sans Neon, groupe sny-telegram porté par le job de travail', () => {
  for (const [f, job] of [['sny-cycle.yml', 'cycle'], ['sny-discovery.yml', 'discovery']]) {
    const y = readFileSync(new URL(`../../.github/workflows/${f}`, import.meta.url), 'utf8');
    assert.ok(!/workflow_run\.event == 'schedule'/.test(y), `${f} : relais limité aux sny-clics planifiés (≈ 3 par jour)`);
    assert.ok(!/^concurrency:/m.test(y), `${f} : groupe au niveau du workflow — un relais sauté y prendrait la place d'attente`);
    const garde = y.split(/\n  garde:/)[1]?.split(new RegExp(`\\n  ${job}:`))[0] || '';
    assert.match(garde, new RegExp(`node scripts/garde-passage\\.mjs quotidien ${f.replace('.', '\\.')}`), `${f} : garde quotidienne`);
    assert.ok(!/NEON_DATABASE_URL|secrets\./.test(garde), `${f} : la garde ne reçoit aucun secret`);
    assert.match(garde, /scripts\/lib\/reprise-bornee\.mjs/, `${f} : la garde extrait la fenêtre de travail partagée`);
    const travail = y.split(new RegExp(`\\n  ${job}:`))[1] || '';
    assert.match(travail, /^\s+needs: garde\r?\n/, `${f} : le travail attend la garde`);
    assert.match(travail, /if: \$\{\{ !cancelled\(\) && \(github\.event_name != 'workflow_run' \|\| github\.event\.workflow_run\.conclusion == 'success'\) && needs\.garde\.outputs\.complet != 'false' \}\}/, `${f} : seul un « false » explicite saute (garde en panne ⇒ garde-fou Neon)`);
    assert.match(travail, /concurrency:\r?\n\s+group: sny-telegram\r?\n\s+cancel-in-progress: false/, `${f} : exclusion mutuelle conservée`);
    assert.match(travail, /garde-quotidien\.mjs verifier/, `${f} : le garde-fou quotidien (Neon) reste l'autorité`);
  }
});

// ---------------------------------------------------------------- 1 quater. file native du groupe sny-telegram (29/12/2026)
// Avant : GitHub ne gardait qu'UN run en attente par groupe ; une correction lancée à la main (041, 29/12 09:28) attendait puis était remplacée par
// un sny-clics. Désormais `queue: max` partout (un seul consommateur sans elle annule les autres : vérifié sur GitHub le 29/12, groupe zz-recette-M),
// et le job « tour » de sny-telegram regroupe les rafales de clics sans rien annuler.
t('file · appliquer : un clic plus récent ENREGISTRÉ qui attend ⇒ ce passage est sauté ; sinon, ou dans le doute ⇒ application', () => {
  assert.equal(deciderAppliquer({ plusRecents: [{ id: 5, status: 'pending', enregistrer: 'success' }] }).complet, false);
  assert.equal(deciderAppliquer({ plusRecents: [{ id: 5, status: 'in_progress', enregistrer: 'in_progress' }] }).complet, true, 'enregistrement en cours : rien ne garantit qu’il appliquera');
  assert.equal(deciderAppliquer({ plusRecents: [{ id: 5, status: 'pending', enregistrer: 'failure' }] }).complet, true, 'enregistrement en échec : son application n’aura pas lieu');
  assert.equal(deciderAppliquer({ plusRecents: [{ id: 5, status: 'completed', enregistrer: null }] }).complet, true, 'déjà terminé : il ne repassera pas');
  assert.equal(deciderAppliquer({ plusRecents: [] }).complet, true);
  assert.equal(deciderAppliquer({ plusRecents: null }).complet, true);
});
const simulerA = ({ moiVu = true, recents = [], panne = false } = {}) => async (url) => {
  const rep = (o) => ({ ok: true, status: 200, json: async () => o });
  if (panne) return { ok: false, status: 502, json: async () => ({}) };
  if (url.endsWith(`/actions/runs/${MOI}`)) return rep({ id: MOI, created_at: '2026-12-29T09:00:00Z' });
  if (url.includes('workflows/sny-telegram.yml/runs')) return rep({ workflow_runs: [...recents.map((r) => ({ id: r.id, status: r.status, created_at: r.created_at })), ...(moiVu ? [{ id: MOI, status: 'in_progress', created_at: '2026-12-29T09:00:00Z' }] : []), { id: 1, status: 'completed', created_at: '2026-12-29T08:00:00Z' }] });
  const m = /\/runs\/(\d+)\/jobs/.exec(url);
  if (m) { const r = recents.find((x) => String(x.id) === m[1]); return rep({ jobs: [{ name: 'enregistrer', conclusion: r?.enr ?? null }, { name: 'tour', conclusion: null }] }); }
  throw new Error(`URL non simulée ${url}`);
};
const pa = async (o) => (await principal(['appliquer'], ENV, simulerA(o), a(30))).complet;
console.log = () => {};
const A_ = {
  rafale: await pa({ recents: [{ id: 12, status: 'pending', created_at: '2026-12-29T09:02:00Z', enr: 'success' }, { id: 11, status: 'pending', created_at: '2026-12-29T09:01:00Z', enr: 'success' }] }),
  dernierEnCours: await pa({ recents: [{ id: 12, status: 'in_progress', created_at: '2026-12-29T09:02:00Z', enr: 'in_progress' }, { id: 11, status: 'pending', created_at: '2026-12-29T09:01:00Z', enr: 'success' }] }),
  seulEnCours: await pa({ recents: [{ id: 12, status: 'in_progress', created_at: '2026-12-29T09:02:00Z', enr: 'in_progress' }] }),
  seul: await pa({}), termine: await pa({ recents: [{ id: 12, status: 'completed', created_at: '2026-12-29T09:02:00Z', enr: 'success' }] }),
  horsPage: await pa({ moiVu: false }), panne: await pa({ panne: true }),
};
console.log = sortieConsole;
t('file · collecte appliquer : rafale ⇒ sauté (le plus récent enregistré appliquera) ; plus récent encore en enregistrement mais un intermédiaire enregistré ⇒ sauté', () => { assert.equal(A_.rafale, false); assert.equal(A_.dernierEnCours, false); });
t('file · collecte appliquer : dernier clic, plus récent non enregistré ou déjà terminé, historique hors page, API en panne ⇒ application', () => {
  assert.equal(A_.seul, true); assert.equal(A_.seulEnCours, true); assert.equal(A_.termine, true); assert.equal(A_.horsPage, true); assert.equal(A_.panne, true);
});
t('file · TOUS les consommateurs du groupe sny-telegram : cancel-in-progress false + queue: max (un seul oubli annulerait les autres)', () => {
  const dir = new URL('../../.github/workflows/', import.meta.url);
  let n = 0;
  for (const f of readdirSync(dir).filter((x) => /\.ya?ml$/.test(x))) {
    const y = readFileSync(new URL(f, dir), 'utf8').replace(/\r\n/g, '\n');
    const occ = y.split('\n').filter((l) => /^\s*group:\s*sny-telegram\s*$/.test(l)).length;
    const ok = [...y.matchAll(/\n( *)group: sny-telegram\n\1cancel-in-progress: false\n\1queue: max\n/g)].length;
    assert.equal(ok, occ, `${f} : ${occ - ok} consommateur(s) du groupe sans « cancel-in-progress: false » + « queue: max »`);
    assert.ok(!/group:\s*sny-telegram[^\n]*\$\{\{/.test(y), `${f} : groupe dynamique`);
    n += occ;
  }
  assert.ok(n >= 11, `11 consommateurs attendus (10 workflows dont sny-telegram × 2 jobs), ${n} trouvés`);
});
t('file · sny-telegram : « tour » dans le groupe, GitHub seulement, avant « appliquer » ; seul un « false » explicite saute l’application', () => {
  const y = readFileSync(new URL('../../.github/workflows/sny-telegram.yml', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const tour = y.split('\n  tour:\n')[1]?.split('\n  appliquer:\n')[0] || '';
  const app = y.split('\n  appliquer:\n')[1] || '';
  assert.match(tour, /needs: enregistrer\n/);
  assert.match(tour, /group: sny-telegram\n\s+cancel-in-progress: false\n\s+queue: max/);
  assert.match(tour, /node scripts\/garde-passage\.mjs appliquer/);
  assert.ok(!/NEON_DATABASE_URL|secrets\./.test(tour), 'la garde ne reçoit aucun secret');
  assert.match(app, /^\s+needs: \[enregistrer, tour\]\n/);
  assert.match(app, /if: \$\{\{ !cancelled\(\) && needs\.enregistrer\.result == 'success' && needs\.tour\.outputs\.complet != 'false' \}\}/);
});
t('file · garde-fou quotidien : un passage retardé au-delà de la fenêtre s’arrête AVANT toute lecture Neon', () => {
  const g = readFileSync(new URL('../garde-quotidien.mjs', import.meta.url), 'utf8');
  const iHors = g.indexOf("cmd === 'verifier' && !(new Date().getUTCHours() >= FENETRE_UTC.debut");
  const iSelect = g.indexOf('select valeur from discovery_etat');
  assert.ok(iHors > 0 && iHors < iSelect, 'contrôle de la fenêtre avant la première requête');
  assert.match(g.slice(iHors, iSelect), /skip=true/);
});

// ---------------------------------------------------------------- 2. lecture ciblée des dossiers
const ID = 'FR-T-9';
const V = (x) => ({ etat_actuel: [`version ${x}`], deroule: [], inconnues: [], statut_affiche: 'enquête' });
const [A, B, C] = ['A', 'B', 'C'].map(V);
const T1 = '2026-11-01T10:00:00.000000', T2 = '2026-11-02T10:00:00.000000', T3 = '2026-11-03T10:00:00.000000';
const rev = (d, at) => ({ reviewed_by: 'Adrien (Telegram, fiche)', decision: 'validé', comment: `[Fiche approuvée 1a2b3c4d] ${ID} hash=${hashDossier(d)}`, reviewed_at: at });
const retrait = (at) => ({ reviewed_by: 'Adrien (Telegram)', decision: 'retirer', comment: 'retrait', reviewed_at: at });
const prop = (d, id8, at) => ({ id: ID, id8, decided_at: at, dossier: d, declare: hashDossier(d), precedent: null });
const resume = (r) => JSON.stringify({ plan: r.plan.map((p) => [p.id, p.hash, p.remplace ?? null, p.hub ?? null]), bloques: r.bloques.map((b) => b.id) });

t('lecture ciblée · sur toutes les combinaisons (approbations, propositions, dossier présent isolé/Hub, retrait, HOLD, statut) : plan identique', () => {
  const revuesCas = [[], [rev(A, T1)], [rev(A, T1), rev(B, T2)], [rev(A, T1), rev(B, T1)], [rev(B, T1), rev(A, T2)], [rev(A, T1), retrait(T2)], [rev(A, T1), retrait(T2), rev(B, T3)]];
  const propsCas = [[prop(A, 'aaaaaaaa', T1)], [prop(B, 'bbbbbbbb', T2)], [prop(A, 'aaaaaaaa', T3), prop(B, 'bbbbbbbb', T2)], [prop(A, 'aaaaaaaa', T1), prop(B, 'bbbbbbbb', T2), prop(C, 'cccccccc', T3)]];
  const presents = [{}, { i: A }, { i: B }, { h: A }, { h: B }, { i: B, h: A }, { i: B, h: B }];
  let cas = 0, sautes = 0;
  for (const revues of revuesCas) for (const propositions of propsCas) for (const p of presents) for (const holds of [new Set(), new Set([ID])]) for (const statut of ['publiée', 'candidate']) {
    const isoles = { dossiers: p.i ? { [ID]: p.i } : {} };
    const hubs = p.h ? [{ slug: 'hub-t', dossiers: { [ID]: p.h } }] : [];
    const revuesParAffaire = new Map([[ID, revues]]);
    const commun = { revuesParAffaire, statuts: new Map([[ID, statut]]), isoles, hubs, cases: [{ case_id: ID }], holds };
    const avant = evaluerPromotions({ ...commun, propositions });
    const aJour = affairesAJour({ ids: [ID], revuesParAffaire, isoles, hubs });
    const apres = evaluerPromotions({ ...commun, propositions: propositions.filter((x) => !aJour.has(x.id)) });
    if (aJour.size) sautes++;
    const lib = `revues=${revues.length} props=${propositions.map((x) => x.id8).join('+')} présent=${JSON.stringify(p)} hold=${holds.size} statut=${statut}`;
    // Affaire à jour : seul le plan compte (aucune alerte de chronologie sur une version déjà servie — différence voulue) ; sinon tout est identique.
    assert.equal(resume(apres), resume(aJour.size ? { plan: [], bloques: [] } : avant), lib);
    if (aJour.size) assert.ok(avant.plan.every((x) => x.hash === hashDossier(isoles.dossiers[ID] || hubs[0]?.dossiers[ID])), `${lib} : réécriture identique seulement`);
    cas++;
  }
  assert.ok(sautes > 0 && sautes < cas, `${sautes}/${cas} combinaisons sans téléchargement de dossier`);
});
t('lecture ciblée · affaire à jour seulement si TOUS les emplacements portent la dernière approbation (un Hub en retard ⇒ dossiers relus)', () => {
  const r = new Map([[ID, [rev(A, T1), rev(B, T2)]]]);
  assert.equal(affairesAJour({ ids: [ID], revuesParAffaire: r, isoles: { dossiers: { [ID]: B } } }).size, 1);
  assert.equal(affairesAJour({ ids: [ID], revuesParAffaire: r, isoles: { dossiers: { [ID]: B } }, hubs: [{ dossiers: { [ID]: A } }] }).size, 0);
  assert.equal(affairesAJour({ ids: [ID], revuesParAffaire: r, isoles: { dossiers: {} } }).size, 0, 'rien de présent : à lire');
  assert.equal(affairesAJour({ ids: [ID], revuesParAffaire: new Map([[ID, [rev(A, T1), rev(B, T1)]]]), isoles: { dossiers: { [ID]: B } } }).size, 0, 'ambigu : à lire');
});
t('lecture ciblée · le relais social ne lit plus que les paroles du dossier ; les mises à jour ne lisent le dossier que des versions à réconcilier', () => {
  const relais = readFileSync(new URL('../lib/relais-social-db.mjs', import.meta.url), 'utf8');
  const maj = readFileSync(new URL('../proposer-mises-a-jour-fiches.mjs', import.meta.url), 'utf8');
  assert.ok(!relais.includes("p.payload->'page'->'dossier' dossier"));
  assert.match(relais, /jsonb_build_object\('reactions', p\.payload->'page'->'dossier'->'reactions', 'paroles', p\.payload->'page'->'dossier'->'paroles'\) end end dossier/);
  assert.match(relais, /f\.dossier\?\.reactions \|\| \[\]\), \.\.\.\(f\.dossier\?\.paroles \|\| \[\]\)/, 'seuls reactions et paroles sont consommés');
  assert.match(relais, /jsonb_build_object\('ajoutees', p\.payload->'page'->'mise_a_jour'->'ajoutees', 'reactions_ajoutees', p\.payload->'page'->'mise_a_jour'->'reactions_ajoutees'\) maj/);
  const usages = relais.match(/f\.maj\?\.[a-z_]+/g) || [];
  assert.deepEqual([...new Set(usages)].sort(), ['f.maj?.ajoutees', 'f.maj?.reactions_ajoutees'], 'aucun autre champ de la mise à jour n’est consommé');
  assert.match(relais, /if \(\(f\.maj\?\.reactions_ajoutees \|\| 0\) > 0\)/, 'et seulement quand la mise à jour en ajoute — même condition que la lecture SQL');
  assert.match(relais, /case when jsonb_typeof\(p\.payload->'page'->'mise_a_jour'->'reactions_ajoutees'\) = 'number'\s+then case when \(p\.payload->'page'->'mise_a_jour'->'reactions_ajoutees'\)::numeric > 0/, 'cast seulement sur un nombre (CASE imbriqué : ordre d’évaluation garanti)');
  assert.ok(!/interval '60 days'`[\s\S]{0,5}$/.test(maj) && !/precedent, payload->'page'->'dossier' dossier/.test(maj));
  assert.match(maj, /if \(aTraiter\.length\) \{[\s\S]*?proposal_id = any\(\$\{aTraiter\.map\(\(p\) => p\.pid\)\}::uuid\[\]\)/);
});

console.log(`\n${n} vérifications de sobriété Neon passées.`);
