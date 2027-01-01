// Garde-fous de la correction de données appliquée à Neon par la CI (sny-correction-donnees). Sans base ni réseau.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validerNom, confirmationValide, jugerInstruction, preparer, KINDS_019, attendus } from '../lib/correction-donnees.mjs';

let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };
const lire = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

t('correction d’une affaire DÉJÀ publique : la migration consigne « [Correction …] GO-NNN » et la projection ciblée existante la reprend (07/12, POC-10)', () => {
  const p = lire('scripts/publier-evolutions.mjs');
  assert.ok(p.includes("where (r.comment like '[Correction %' or r.comment like '[Réconciliation%') and r.decision = 'validé'") && p.includes('[...evol, ...att, ...corr]'));
  const m = preparer(lire('supabase/migrations/032_poc_10_projection_correction.sql'));
  assert.equal(m.ok, true, (m.refus || []).join(' | ')); assert.deepEqual(m.resume, { insert: 1, update: 0, schema: 0, lecture: 0 });
  assert.ok(lire('scripts/appliquer-correction.mjs').includes('/^(?:FR-\\d{4}-\\d{4}|POC-\\d{2}|PARIS-\\d{3})$/'), '--affaire accepte POC-NN');
});
t('nom : seul un fichier NNN_xxx.sql sans chemin est admis', () => {
  assert.deepEqual(validerNom('029_fr_2026_0048_correction_et_go.sql'), { ok: true, numero: '029' });
  for (const mauvais of ['../029_x.sql', 'supabase/migrations/029_xxx.sql', '29_xxx.sql', '029_XXX.sql', '029_xxx.sql; drop', '029_xxx.sql\n', '', null, undefined]) assert.equal(validerNom(mauvais).ok, false, String(mauvais));
});
t('confirmation : exactement GO-NNN du fichier', () => {
  assert.ok(confirmationValide('GO-029', '029'));
  for (const c of ['go-029', 'GO-028', 'GO-029 ', '029', '', null, undefined]) assert.ok(!confirmationValide(c, '029'), String(c));
});
t('instructions admises : insert et update gardés sur cases, sources, reviews', () => {
  assert.equal(jugerInstruction("insert into sources (case_id, url) select 'X', 'u' where not exists (select 1)").ok, true);
  assert.equal(jugerInstruction("update cases set role_mis_en_cause = 'animateur périscolaire'::role_mis_en_cause where case_id = 'FR-2026-0048'").ok, true);
  assert.equal(jugerInstruction("  UPDATE   sources\n set is_primary = false where case_id = 'X'").ok, true);
});
t('refus : delete, drop, truncate, alter, create, grant, copy, with, select', () => {
  for (const ins of ["delete from sources where case_id = 'X'", 'drop table cases', 'truncate reviews', 'alter table cases add column x int', 'create table x (a int)', 'grant all on cases to public', "copy cases to '/tmp/x'", 'with a as (delete from cases returning 1) select 1', 'select * from cases'])
    assert.equal(jugerInstruction(ins).ok, false, ins);
});
t('refus : update sans WHERE, table hors liste, publication_status assigné', () => {
  assert.equal(jugerInstruction("update cases set type_affaire = 'viol'::type_affaire").ok, false);
  assert.equal(jugerInstruction("update hubs set x = 1 where id = 1").ok, false);
  assert.equal(jugerInstruction("insert into pistes_a_qualifier (a) values (1)").ok, false);
  assert.equal(jugerInstruction("update cases set publication_status = 'publiée' where case_id = 'FR-2026-0048'").ok, false);
  // la colonne dans la clause WHERE n'est pas une assignation
  assert.equal(jugerInstruction("update cases set type_affaire = 'viol'::type_affaire where case_id = 'X' and publication_status = 'publiée'::publication_status").ok, true);
});
t('un fichier qui mêle une instruction refusée est refusé en entier (tout ou rien)', () => {
  const p = preparer("update cases set type_affaire = 'viol'::type_affaire where case_id = 'X';\ndelete from sources where case_id = 'X';");
  assert.equal(p.ok, false); assert.ok(p.refus.some((r) => /instruction 2/.test(r)));
  assert.equal(preparer('').ok, false);
  assert.equal(preparer(Array.from({ length: 31 }, () => "update cases set type_affaire = 'viol'::type_affaire where case_id = 'X';").join('\n')).ok, false);
});
t('la migration 029 est acceptée : 7 instructions attendues (4 insertions, 3 mises à jour), aucune instruction refusée, découpage sain', () => {
  const p = preparer(lire('supabase/migrations/029_fr_2026_0048_correction_et_go.sql'));
  assert.deepEqual(p.refus, []);
  assert.equal(p.ok, true);
  assert.equal(p.instructions.length, 7);
  assert.deepEqual(p.resume, { insert: 4, update: 3, schema: 0, lecture: 0 });
  // aucune instruction n'a avalé la suivante : chacune commence par insert ou update (un « ; » dans un texte entre guillemets est légitime)
  for (const ins of p.instructions) assert.ok(/^(insert into|update) /i.test(ins));
  assert.ok(p.instructions.some((i) => /GO d''Adrien/.test(i)));
});
t('029 : aucun nombre d’enfants ni nom de personne dans le fichier ; le rôle corrigé est celui du modèle', () => {
  const s = lire('supabase/migrations/029_fr_2026_0048_correction_et_go.sql');
  assert.ok(!/\bManuel\b/.test(s), 'nom de la personne mise en cause');
  assert.ok(!/\b\d+\s+(enfants|victimes)\b/i.test(s), 'nombre exact d’enfants');
  assert.ok(/'animateur périscolaire'::role_mis_en_cause/.test(s));
});
t('workflow : manuel seulement, saisies par variables d’environnement, aucun secret affiché', () => {
  const y = lire('.github/workflows/sny-correction-donnees.yml');
  assert.ok(/^on:\n  workflow_dispatch:/m.test(y) && !/schedule:|push:|pull_request/.test(y), 'déclenchement manuel uniquement');
  assert.ok(!/\$\{\{\s*inputs\./.test(y.split('steps:')[1]), 'aucune saisie interpolée dans une commande');
  assert.ok(/NEON_DATABASE_URL: \$\{\{ secrets\.NEON_DATABASE_URL \}\}/.test(y));
  assert.ok(/concurrency:\n  group: sny-telegram/.test(y));
});
t('exception de schéma FERMÉE : migration 030 admise (additive), toute autre modification de schéma refusée', () => {
  const m = preparer(lire('supabase/migrations/030_journal_kinds_go_et_alertes.sql'));
  assert.equal(m.ok, true, (m.refus || []).join(' | ')); assert.deepEqual(m.resume, { insert: 0, update: 0, schema: 2, lecture: 1 });
  const perte = preparer("alter table telegram_journal add constraint telegram_journal_kind_check check (kind in ('clic', 'alerte'));");
  assert.equal(perte.ok, false); assert.match(perte.refus[0], /NON additive/);
  for (const x of ['alter table cases drop constraint if exists telegram_journal_kind_check', 'alter table telegram_journal drop column kind', 'alter table telegram_journal drop constraint if exists autre_check',
    'select 1; drop table cases', 'select * into copie from cases', 'select pg_sleep(60)', 'select * from telegram_journal', 'drop table telegram_journal']) assert.equal(jugerInstruction(x).ok, false, x);
  assert.deepEqual([...KINDS_019], ['passage', 'clic', 'clic_echec', 'clic_ignore', 'test_envoye', 'test_recu', 'application']);
  const a = lire('scripts/appliquer-correction.mjs');
  assert.ok(a.includes('annulation_volontaire') && a.includes('hors de la nouvelle liste') && a.includes('INCHANGÉE'), 'dry run réel : essai annulé, lignes hors liste, définition relue');
});
// Exception nominative n° 3 (28/12, FR-2026-0151) : faits ACCEPT corrigeables seulement par un fichier épinglé, jamais en général.
t('state_proposals : refusé hors fichier épinglé ; 040 épinglé admis (2 UPDATE de facts + 1 INSERT reviews) ; retouche d’un octet ⇒ refusé', () => {
  const nom40 = '040_fr_2026_0151_parole_doublon.sql';
  const t40 = lire(`supabase/migrations/${nom40}`);
  const ok = preparer(t40, nom40);
  assert.ok(ok.ok && ok.resume.update === 2 && ok.resume.insert === 1, JSON.stringify(ok.refus));
  assert.ok(!preparer(t40).ok, 'sans nom : refusé');
  assert.ok(!preparer(t40, '041_autre.sql').ok, 'autre nom : refusé');
  assert.ok(!preparer(t40.replace('2026-12', '2026-11'), nom40).ok, 'fichier retouché : empreinte différente ⇒ refusé');
  assert.ok(preparer(t40.replace(/\n/g, '\r\n'), nom40).ok, 'fins de ligne CRLF (poste Windows) : même empreinte');
  assert.equal(jugerInstruction("update state_proposals p set facts = '[]'::jsonb where p.case_id = 'FR-2026-0151'").ok, false, 'non épinglé');
});
t('046 (POC-05) épinglé : 1 UPDATE de facts + 1 INSERT reviews, contrôles 1 avant / 2 après, ciblage par empreinte SHA-256 sans nom ; retouche ⇒ refusé', () => {
  const nom = '046_poc_05_parole_anonymiser.sql';
  const tx = lire(`supabase/migrations/${nom}`);
  const ok = preparer(tx, nom);
  assert.ok(ok.ok && ok.resume.update === 1 && ok.resume.insert === 1, JSON.stringify(ok.refus));
  const a = attendus(tx, nom);
  assert.ok(a.ok && a.controleAvant.length === 1 && a.controleApres.length === 2, JSON.stringify(a.refus));
  assert.ok(/x\.n = 2 and x\.ok = 2/.test(a.controleAvant[0]), 'AVANT : exactement 2 faits à l’empreinte');
  assert.ok(!preparer(tx.replace('une représentante', 'la représentante'), nom).ok, 'fichier retouché : refusé');
  assert.ok(!preparer(tx, '047_autre.sql').ok, 'autre nom : refusé');
});
t('exception n° 3 : même épinglée, seul « set facts » sur UNE affaire et les seules propositions ACCEPT', () => {
  const o = { faitsAccept: true };
  assert.equal(jugerInstruction("update state_proposals p set facts = ('[]'::jsonb) where p.case_id = 'FR-2026-0151' and p.decision = 'ACCEPT'", o).ok, true);
  assert.equal(jugerInstruction("update state_proposals p set decision = 'ACCEPT' where p.case_id = 'FR-2026-0151' and p.decision = 'ACCEPT'", o).ok, false, 'decision');
  assert.equal(jugerInstruction("update state_proposals p set facts = ('[]'::jsonb), decision = 'REJECT' where p.case_id = 'FR-2026-0151' and p.decision = 'ACCEPT'", o).ok, false, 'deux champs');
  assert.equal(jugerInstruction("update state_proposals p set facts = ('[]'::jsonb) where p.decision = 'ACCEPT'", o).ok, false, 'sans affaire');
  assert.equal(jugerInstruction("update state_proposals p set facts = ('[]'::jsonb) where p.case_id = 'FR-2026-0151'", o).ok, false, 'sans ACCEPT');
});
t('contrôles SQL d’état : lus seulement dans un fichier épinglé ; 040 en déclare 1 avant et 2 après', () => {
  const nom40 = '040_fr_2026_0151_parole_doublon.sql';
  const t40 = lire(`supabase/migrations/${nom40}`);
  const a = attendus(t40, nom40);
  assert.ok(a.ok && a.controleAvant.length === 1 && a.controleApres.length === 2, JSON.stringify(a.refus));
  assert.equal(attendus(t40).ok, false, 'sans épinglage : @controle refusé');
  assert.equal(attendus('-- @controle apres: exists (select 1 from cases)').ok, false);
  const r = lire('scripts/appliquer-correction.mjs');
  assert.ok(r.includes('preparer(texte, nom)') && r.includes('attendus(texte, nom)') && r.includes('att.controleApres.map') && r.includes('controlesFaux(att.controleAvant)') && r.includes('controlesFaux(att.controleApres)'),
    'runner : contrôles AVANT, APRÈS dans la transaction, relecture après validation');
});
t('consolidation : plan par défaut ; écriture et annulation depuis main seulement, sur le couple et son sens, un mandat daté et le plan validé ; transactions contrôlées', () => {
  const y = lire('.github/workflows/sny-correction-donnees.yml'), c = lire('scripts/consolider-doublon.mjs');
  const e = y.slice(y.indexOf('- name: Consolider'), y.indexOf('- name: Corriger'));
  assert.ok(e.indexOf('"$GITHUB_REF" != "refs/heads/main"') > e.indexOf('"$ECRIRE" = "true"') && e.indexOf('--ecrire') > e.indexOf('refs/heads/main'), 'écriture depuis main seulement');
  assert.ok(e.includes('--annuler') && e.includes('--plan "$PLAN"'));
  // Les refus d'arguments précèdent toute connexion : éprouvés en exécutant le script, sans base.
  const lancer = (...a) => spawnSync(process.execPath, [fileURLToPath(new URL('../consolider-doublon.mjs', import.meta.url)), '--garde', 'FR-2026-0001', '--retire', 'FR-2026-0002', ...a], { encoding: 'utf8', env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot } });
  const motif = ['--motif', 'même établissement, mêmes faits, mêmes actes judiciaires datés'];
  for (const a of [[], ['GO-CONSOLIDATION-FR-2026-0002'], ['GO-CONSOLIDATION-FR-2026-0001-VERS-FR-2026-0002'], ['GO-ANNULATION-FR-2026-0002-VERS-FR-2026-0001']]) {
    const r = lancer(...motif, '--ecrire', '--mandat', '01/01/2027', ...(a.length ? ['--confirmation', a[0]] : []));
    assert.equal(r.status, 2, String(a)); assert.match(r.stderr, /confirmation attendue GO-CONSOLIDATION-FR-2026-0002-VERS-FR-2026-0001/);
  }
  const ann = lancer('--annuler', '--ecrire', '--mandat', '01/01/2027', '--confirmation', 'GO-CONSOLIDATION-FR-2026-0002-VERS-FR-2026-0001');
  assert.equal(ann.status, 2); assert.match(ann.stderr, /GO-ANNULATION-FR-2026-0002-VERS-FR-2026-0001/);
  const sansMandat = lancer(...motif, '--ecrire', '--confirmation', 'GO-CONSOLIDATION-FR-2026-0002-VERS-FR-2026-0001');
  assert.equal(sansMandat.status, 2); assert.match(sansMandat.stderr, /--mandat/);
  // Le plan validé est exigé avant l'écriture ; aucune instruction d'écriture hors des deux transactions, chacune contrôlée avant et après.
  assert.ok(c.indexOf("val('--plan') !== EMPREINTE") < c.lastIndexOf('await transaction(['));
  assert.equal(c.split('await transaction([').length, 3); assert.ok(c.includes("isolationLevel: 'Serializable'"));
  for (const bloc of c.split('await transaction([').slice(1)) { const corps = bloc.slice(0, bloc.indexOf('\n')  >= 0 ? bloc.search(/\n\s*\]\);/) : 0); assert.equal((corps.match(/etatDe\(/g) || []).length, 4, 'deux contrôles avant, deux après'); assert.ok(!/delete from/i.test(corps)); }
  const hors = c.replace(/await transaction\(\[[\s\S]*?\n\s*\]\);/g, '').replace(/^const revue = .*$/m, '');
  assert.ok(!/sql`(?:update|insert|delete)/.test(hors), 'aucune écriture hors transaction');
});
console.log(`\n  ${n} contrôles : OK`);
