// Couverture en fiches (23/12/2026) : une affaire publiée sur la carte sans fiche n'est plus oubliée. Fraîcheur (relais, 7 j) ≠ éligibilité à une fiche.
// Fonctions pures + contrôles statiques du script et du site (sans base ni réseau) + données réelles du dépôt (cases.json, evenements.json, réserves, HOLD).
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { affairesSansFiche, ordreRattrapage, constatSansFiche, ligneConstat, reservesPour, lireReserves, RATTRAPAGE_PAR_JOUR, ETATS_A_ARBITRER, SEUIL_ARBITRAGE_ETAT } from '../lib/couverture-fiches.mjs';
import { holdsPour } from '../lib/holds.mjs';
import { rapport } from '../referentiel/rapport-hebdo.mjs';

const racine = fileURLToPath(new URL('../../', import.meta.url));
const lire = (f) => readFileSync(join(racine, f), 'utf8').replace(/\r\n/g, '\n');
let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };

const cas = (id, d) => ({ case_id: id, sources: [{ publication_date: d }] });
const cases = [cas('FR-2026-0001', '2026-12-01'), cas('FR-2026-0002', '2021-01-06'), cas('FR-2026-0003', '2026-05-01'), cas('FR-2026-0004', '2026-03-20'), cas('FR-2026-0005', '2024-01-01')];
const ev = { fiches_approuvees: { 'FR-2026-0001': { hash: 'x' } } };

t('classement : fiche approuvée exclue ; HOLD « fiche » ; réserve écrite ; le reste à rattraper QUEL QUE SOIT l’âge des sources', () => {
  const l = affairesSansFiche({ cases, evenements: ev, holdsFiche: new Set(['FR-2026-0004']), reserves: reservesPour({ reserves: [{ case_id: 'FR-2026-0003', motif: 'pas de fiche', reference: 'x.md:1' }] }) });
  assert.deepEqual(l.map((x) => [x.case_id, x.categorie]), [['FR-2026-0002', 'a_rattraper'], ['FR-2026-0003', 'reserve'], ['FR-2026-0004', 'hold'], ['FR-2026-0005', 'a_rattraper']]);
  assert.equal(l[0].derniere_source, '2021-01-06', 'une source de 2021 n’empêche pas la fiche');
});
t('réserve incomplète = réserve (échec fermé) ; identifiant invalide ignoré', () => {
  const r = reservesPour({ reserves: [{ case_id: 'FR-2026-0003' }, { case_id: '../x' }] });
  assert.ok(r.has('FR-2026-0003') && r.size === 1 && /sans motif/.test(r.get('FR-2026-0003').motif));
});
t('ordre du rattrapage : matière validée sans page d’abord, puis la source la plus récente', () => {
  const l = [{ case_id: 'A', derniere_source: '2021-01-01' }, { case_id: 'B', derniere_source: '2026-05-01' }, { case_id: 'C', derniere_source: '2025-01-01' }];
  assert.deepEqual(ordreRattrapage(l, new Set(['A'])).map((x) => x.case_id), ['A', 'B', 'C']);
});
t('constat : ancienneté sur la carte > seuil ; date inconnue = « non datée », jamais 0', () => {
  const l = [{ case_id: 'A', categorie: 'a_rattraper' }, { case_id: 'B', categorie: 'hold' }, { case_id: 'C', categorie: 'reserve' }];
  const k = constatSansFiche(l, { dates: new Map([['A', '2026-11-01'], ['B', '2026-12-20']]), aujourdhui: '2026-12-23', seuil: 7 });
  assert.deepEqual(k.au_dela, ['A']); assert.deepEqual(k.non_datees, ['C']);
  assert.match(ligneConstat(k), /3 affaire\(s\) publiée\(s\) sur la carte sans fiche servie/); assert.match(ligneConstat(k), /à rattraper 1 \(A\)/);
  assert.equal(ligneConstat(constatSansFiche([])), 'aucune affaire publiée sans fiche servie');
});
t('rapport hebdomadaire EXISTANT (section E) : constat présent, « n/m » s’il n’est pas calculé', () => {
  assert.match(rapport({ m: null }), /Couverture en fiches\*\* : n\/m/);
  const k = constatSansFiche([{ case_id: 'FR-2026-0150', categorie: 'a_rattraper' }], { dates: new Map([['FR-2026-0150', '2026-11-21']]), aujourdhui: '2026-12-23' });
  assert.match(rapport({ m: null, cf: k }), /sans fiche depuis plus de 7 j : FR-2026-0150/);
});

const pf = lire('scripts/proposer-premieres-fiches.mjs');
t('script : la fenêtre de 7 jours ne s’applique plus au rattrapage (fraîcheur ≠ éligibilité) ; les autres gardes restent communes', () => {
  assert.ok(pf.includes('!DESIGNEE && !c.creation && !c.rattrapage && (age === null || age >= FENETRE_SOURCE_JOURS)'));
  for (const g of ["c.ps !== 'publiée' || c.retire", 'holds.has(c.case_id)', '!cases.has(c.case_id)', 'ev.fiches_approuvees?.[c.case_id]', "like '[Fiche approuvée %'", 'decision is null']) assert.ok(pf.includes(g), g);
  assert.ok(pf.includes("'proposer-fiche.mjs', [r.case_id, '--generee', '--ecrire']") && pf.includes("exec('generer-fiche.mjs', args)"), 'même générateur, même proposition : aucune exigence abaissée');
  assert.ok(!/update cases|publication_status\s*=\s*'publiée'/i.test(pf.replace(/^\s*\/\/.*$/gm, '')), 'aucune publication');
});
t('script : plafond quotidien bas, compté dans le journal ; plafond illisible = atteint ; relance --case seule non plafonnée', () => {
  assert.equal(RATTRAPAGE_PAR_JOUR, 1);
  assert.ok(pf.includes("details->>'rattrapage' = 'true' and at > now() - interval '24 hours'") && pf.includes('[0]?.n ?? RATTRAPAGE_PAR_JOUR'));
  assert.ok(pf.includes('const placesRattrapage = SEUL ? 1 : Math.max(0, RATTRAPAGE_PAR_JOUR - rattrapesJour)'));
  assert.ok(pf.includes("retenues.filter((r) => r.rattrapage).slice(0, placesRattrapage)"));
  assert.ok(pf.includes("process.env.SNY_RATTRAPAGE_FICHES !== '0'"), 'coupe-circuit');
});
t('script : jamais en boucle — refus/revue non reproposés, blocage éditorial retenté seulement après une source nouvelle, désaccord d’état répété ⇒ arbitrage dit une fois', () => {
  assert.ok(pf.includes("decision in ('REJECT', 'REVIEW_REQUIRED')"));
  assert.ok(pf.includes("coalesce(details->>'technique', 'false') <> 'true' and (${src}::date is null or at >= ${src}::date)"));
  assert.ok(pf.includes("details->'codes' ?| ${ETATS_A_ARBITRER}::text[]") && pf.includes('nEtat >= SEUIL_ARBITRAGE_ETAT') && pf.includes('premiere-fiche-arbitrage:'));
  assert.ok(ETATS_A_ARBITRER.includes('ETAT_CARTE_PERIME_OU_CONTREDIT') && SEUIL_ARBITRAGE_ETAT === 2);
  assert.ok(pf.includes("await note(r.case_id, 'bloquee', { qualification: q, codes, technique, rattrapage: r.rattrapage })"));
});
t('script : une matière validée sans destination déclenche la première fiche (priorité) et ses sources sont lues par le générateur', () => {
  assert.ok(pf.includes('lireMatiereValidee(sql)') && pf.includes('matiereSansPage.get(r.case_id)') && pf.includes("args.push('--sources-extra', extra)"));
  assert.ok(pf.includes('ordreRattrapage(') && pf.includes('new Set(matiereSansPage.keys())'));
});
t('script : le rattrapage ne dépend pas de l’activation du relais social', () => {
  assert.ok(pf.includes('seul le rattrapage est examiné') && pf.includes('relaisActif ? (await port.candidats(activation.t0))') && !pf.includes('relais inactif (${activation.raisons[0]}) — rien'));
});

// ---- données réelles : chaque affaire sans fiche a une catégorie motivée ; chaque réserve cite une décision existante ----
const doc = lireReserves();
t('réserves : motif, référence et levée écrits ; fichiers cités présents ; affaire sur la carte', () => {
  const ids = new Set(JSON.parse(lire('data/cases.json')).cases.map((c) => c.case_id));
  for (const r of doc.reserves) {
    assert.ok(r.motif && r.reference && r.levee, `${r.case_id} : réserve incomplète`);
    for (const f of String(r.reference).split(';').map((x) => x.trim().replace(/:\d+(-\d+)?$/, ''))) assert.ok(existsSync(join(racine, f)), `${r.case_id} : ${f} introuvable`);
    assert.ok(ids.has(r.case_id), `${r.case_id} : réserve sur une affaire absente de la carte (à retirer)`);
  }
});
t('données du dépôt : constat des affaires sans fiche (identifiants seulement)', () => {
  const l = affairesSansFiche({ cases: JSON.parse(lire('data/cases.json')), evenements: JSON.parse(lire('data/evenements.json')), holdsFiche: holdsPour('fiche'), reserves: reservesPour(doc) });
  assert.ok(l.every((x) => ['hold', 'reserve', 'a_rattraper'].includes(x.categorie)));
  console.log(`    (${ligneConstat(constatSansFiche(l)).replace(/\*\*/g, '')})`);
});

// ---- site : aucun lien interne vers une fiche non générée (contrôle de SOURCE, sans build) ----
t('site (source) : tout lien /affaires/<id>/ écrit en dur vise une fiche approuvée ; tout lien calculé est conditionné à fichePubliee/urlFiche', () => {
  const approuvees = new Set(Object.keys(JSON.parse(lire('data/evenements.json')).fiches_approuvees ?? {}).map((i) => i.toLowerCase()));
  const fichiers = []; (function marche(d) { for (const e of readdirSync(join(racine, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; e.isDirectory() ? marche(p) : /\.(astro|ts|mjs|md)$/.test(e.name) && fichiers.push(p); } })('web/src');
  const fautes = [];
  for (const f of fichiers.filter((x) => !x.includes('/brouillons/'))) {
    lire(f).split('\n').forEach((l, i) => {
      if (/^\s*\/\//.test(l)) return;
      for (const m of l.matchAll(/href="\/affaires\/([a-z0-9-]+)\/"/g)) if (!approuvees.has(m[1])) fautes.push(`${f}:${i + 1} → /affaires/${m[1]}/ sans fiche approuvée`);
      if (/\/affaires\/\$\{/.test(l) && !/fichePubliee|urlFiche|fiche &&|fichesApprouvees|getStaticPaths/.test(l)) fautes.push(`${f}:${i + 1} : lien de fiche calculé sans condition`);
    });
  }
  assert.deepEqual(fautes, []);
});
t('site (source) : la carte ne lie que les fiches publiées (urlFiche → fichePubliee) ; les pages de fiche = fiches approuvées', () => {
  assert.ok(/export const urlFiche = \(id: string\): string \| null => \(fichePubliee\(id\) \?/.test(lire('web/src/lib/revue.ts')));
  assert.ok(lire('web/src/pages/index.astro').includes('urlFiche(c.case_id)'));
  assert.ok(lire('web/src/pages/affaires/[id].astro').includes('return fichesApprouvees().map('));
});
t('CI : le contrôle exhaustif sitemap/liens est rejoué APRÈS le build (avant : web/dist absent ⇒ contrôle ignoré en CI)', () => {
  const y = lire('.github/workflows/sny-qa-pr.yml');
  const b = y.indexOf('npm run build'), c = y.indexOf('node scripts/qa/test-sitemap-canonical.mjs');
  assert.ok(b > 0 && c > b, 'test-sitemap-canonical après le build');
});
console.log(`\n  ${n} contrôles couverture en fiches : OK`);
