// Gouvernance du rapport du lundi (chantier C, 15/12/2026) — incident du 14/12 : rapport produit mais transmis nulle part, HOLD FR-2026-0004 absent de la section G.
//   node scripts/qa/test-gouvernance-rapport.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { holdsActifs, sectionHolds, sectionCouverture, suiviRemontees, codeMotif } from '../referentiel/gouvernance.mjs';
import { DECISIONS_ATTENDUES } from '../referentiel/registre-source.mjs';
import { rapport, holdsDuDepot } from '../referentiel/rapport-hebdo.mjs';
import { messageRapport, messageEchec, retardHeures, dejaTransmis, lundiDe, heureParis } from '../referentiel/transmettre-rapport.mjs';
import worker, { CRON_RAPPORT } from '../../workers/telegram-webhook/worker.mjs';

const src = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
let ok = 0, ko = 0;
const t = async (nom, f) => { try { await f(); ok++; console.log(`  ✓ ${nom}`); } catch (e) { ko++; console.log(`  ✗ ${nom}\n    ${e.message}`); } };

await t('chaque HOLD actif de data/publication-holds.json a sa décision attendue (sinon il disparaît de la revue, comme FR-2026-0004 du 21/09 au 15/12)', () => {
  const doc = JSON.parse(src('data/publication-holds.json'));
  const sans = doc.holds.map((h) => h.case_id).filter((id) => !DECISIONS_ATTENDUES.some((d) => d.hold === id));
  assert.deepEqual(sans, [], `HOLD sans décision inscrite : ${sans.join(', ')}`);
});
await t('FR-2026-0004 : options A, B, C avec impact carte / fiche / statut affiché ; GO validés gelés nommés ; aucune levée', () => {
  const d = DECISIONS_ATTENDUES.find((x) => x.hold === 'FR-2026-0004');
  assert.deepEqual(d.options.map((o) => o.code), ['A', 'B', 'C']);
  for (const o of d.options) assert.ok(o.carte && o.fiche && o.statut, o.code);
  assert.deepEqual(d.go_bloques, ['87a90d03', 'a2e36cea']);
  assert.ok(JSON.parse(src('data/publication-holds.json')).holds.some((h) => h.case_id === 'FR-2026-0004'), 'le HOLD reste posé');
});
await t('HOLD sans décision → TROU DE GOUVERNANCE ; écart carte / documenté calculé ; ancienneté en jours', () => {
  const doc = { holds: [{ case_id: 'FR-2026-9999', etablissement: 'X', raison: 'CASE_GRANULARITY_REVIEW — test', pose_le: '2026-12-01', perimetre: ['carte'], leve_par: 'humain' }] };
  const ev = { affaires: { 'FR-2026-9999': [{ date: '2026-12-05', type: 'décision', statut: 'condamnation non définitive', source: { media: 'M' } }] } };
  const h = holdsActifs({ doc, cases: [{ case_id: 'FR-2026-9999', statut_judiciaire: 'enquête' }], evenements: ev, attendus: [], jour: '2026-12-15' });
  assert.equal(h[0].age, 14); assert.equal(h[0].code, 'CASE_GRANULARITY_REVIEW'); assert.match(h[0].ecart, /enquête.*≠.*condamnation/);
  assert.match(sectionHolds(h).join('\n'), /TROU DE GOUVERNANCE/);
  assert.equal(codeMotif('sans code'), 'MOTIF_NON_CODE');
});
await t('rapport réel : section G ouvre sur les HOLD (FR-2026-0004 avec options), section I présente, décisions de HOLD non dupliquées', () => {
  const holds = holdsDuDepot();
  const r = rapport({ m: null, holds });
  assert.match(r, /### G\.[\s\S]*HOLD actifs : 2[\s\S]*FR-2026-0004[\s\S]*Option \*\*A\*\*[\s\S]*Option \*\*C\*\*/);
  assert.match(r, /### I\. Couverture documentaire/);
  assert.equal((r.match(/granularité de l’affaire/g) || []).length, 1);
});
await t('couverture : sans mesures tout est « n/m » ; étapes non disjointes → « n/m », jamais 0 ; GO gelés par HOLD comptés', () => {
  const s = sectionCouverture({ m: null, rm: null, holds: [], jour: '2026-12-15' }).join('\n');
  assert.match(s, /non qualifiées\*\* : n\/m/); assert.doesNotMatch(s, /publiées\*\* \(semaine\) : 0/);
  const m = { flux: { maintenance: { detectees: 10, qualifiees: 8, ecartees: 5 }, discovery: { detectees: 10, qualifiees: 2, ecartees: 5 } }, go: { en_attente: 0 }, motifs: {} };
  const s2 = sectionCouverture({ m, rm: null, holds: [{ case_id: 'FR-2026-0004', decision: { go_bloques: ['87a90d03'] } }], jour: '2026-12-15' }).join('\n');
  assert.match(s2, /maintenance n\/m · discovery 3/); assert.match(s2, /gelées par un HOLD : \*\*1\*\*/);
});
await t('remontées : étapes distinctes (enregistrée, qualifiée, proposée, publiée, écartée), « validée » expliquée', () => {
  const b = (id, statut) => ({ id, champs: { statut, objet: 'FR-2026-0001', type: 'a_qualifier', recu_le: '2026-12-15' } });
  const l = suiviRemontees([b('RM-20261215-01', 'recue'), b('RM-20261215-02', 'attente_go'), b('RM-20261215-03', 'verifiee')]).join('\n');
  assert.match(l, /enregistrée 1 · qualifiée 0 · proposée 1 · validée 0 · publiée 1 · écartée 0/); assert.match(l, /GO attendu/); assert.doesNotMatch(l, /RM-20261215-03/);
});
await t('transmission : un message unique extrait du rapport (< 4096) ; rapport absent ou en échec → alerte ; retard signalé', () => {
  const md = rapport({ m: null, holds: holdsDuDepot() });
  const msg = messageRapport(md, { url: 'https://x/run/1', maintenant: new Date('2026-12-21T06:30:00Z') });
  assert.ok(msg.length < 4096); assert.match(msg, /HOLD actifs \(2\)/); assert.match(msg, /FR-2026-0004/); assert.doesNotMatch(msg, /retard/);
  assert.equal(messageRapport(''), null); assert.equal(messageRapport('# autre chose'), null);
  assert.match(messageEchec({ etape: 'failure' }), /NON produit/);
  assert.equal(retardHeures(new Date('2026-12-15T02:23:00Z')), 20); // incident du 14/12
  assert.match(messageRapport(md, { maintenant: new Date('2026-12-15T02:23:00Z') }), /20 h de retard/);
  assert.doesNotMatch(messageRapport(md, { maintenant: new Date('2026-12-15T16:00:00Z'), planifie: false }), /retard/);
  assert.match(heureParis(new Date('2026-12-21T06:17:00Z')), /lundi 21\/12 à 07:17/); // heure d'hiver
  assert.match(heureParis(new Date('2027-06-21T06:17:00Z')), /08:17/); // heure d'été
});
await t('déduplication : un passage précédent qui a transmis → aucun renvoi ; API en erreur → on transmet (un doublon plutôt qu’un silence)', async () => {
  const f = async (url) => ({ json: async () => (url.includes('/jobs') ? { jobs: [{ steps: [{ name: 'Transmettre le rapport à Adrien (ou alerter de son échec)', conclusion: 'success' }] }] } : { workflow_runs: [{ id: 7, status: 'completed' }, { id: 8, status: 'completed' }] }) });
  assert.equal(await dejaTransmis({ repo: 'o/r', runId: 8, token: 'x', fetchImpl: f }), 7);
  assert.equal(await dejaTransmis({ repo: 'o/r', runId: 8, token: 'x', fetchImpl: async () => { throw new Error('réseau'); } }), false);
  // fenêtre = semaine civile : un essai du jeudi ne supprime pas le rapport du lundi suivant
  let vu = ''; await dejaTransmis({ repo: 'o/r', runId: 8, token: 'x', maintenant: new Date('2026-12-21T06:20:00Z'), fetchImpl: async (u) => { vu ||= u; return { json: async () => ({ workflow_runs: [] }) }; } });
  assert.match(vu, /created=%3E%3D2026-12-21/);
  assert.equal(lundiDe(new Date('2026-12-17T10:00:00Z')), '2026-12-14');
});
await t('workflow : étape du rapport qui échoue avec lui (plus de `| tee` sans pipefail), transmission au planifié ou sur demande, permission actions: read', () => {
  const y = src('.github/workflows/sny-controle.yml');
  assert.doesNotMatch(y, /rapport-hebdo\.mjs \| tee/); assert.match(y, /\|\| s=\$\?/); assert.match(y, /exit \$s/);
  assert.match(y, /^\s+cat rapport-hebdo\.md\s+#/m, 'le rapport (bloc MESURES) doit rester dans le journal du job : --depuis-ci le relit');
  assert.match(y, /github\.event_name == 'schedule' \|\| inputs\.transmettre/); assert.match(y, /actions: read/); assert.match(y, /cron: '17 6 \* \* 1'/);
  assert.match(y, /--etape-rapport "\$\{\{ steps\.rapport\.outcome \}\}"/);
});
await t('Worker : le créneau du lundi déclenche sny-controle (transmettre) ; tout autre déclenchement garde sny-clics ; créneau déclaré dans wrangler.jsonc', async () => {
  const appels = []; const f = async (url, o) => { appels.push({ url, body: JSON.parse(o.body) }); return { status: 204 }; };
  assert.equal(await worker.scheduled({ cron: CRON_RAPPORT }, { GITHUB_REPO: 'o/r', GITHUB_TOKEN: 'x' }, null, f), true);
  assert.match(appels[0].url, /sny-controle\.yml\/dispatches$/); assert.deepEqual(appels[0].body, { ref: 'main', inputs: { transmettre: 'true' } });
  await worker.scheduled({ cron: '*/30 * * * *' }, { GITHUB_REPO: 'o/r', GITHUB_TOKEN: 'x' }, null, f);
  assert.match(appels[1].url, /sny-clics\.yml\/dispatches$/);
  assert.ok(src('workers/telegram-webhook/wrangler.jsonc').includes(`"${CRON_RAPPORT}"`));
});
console.log(`\n  ${ok} réussi(s), ${ko} échec(s)\n`);
process.exit(ko ? 1 : 0);
