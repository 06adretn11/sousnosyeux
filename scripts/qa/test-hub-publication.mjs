// Hubs futurs sans agent : proposition → aperçu consultable → décision de publication → page générée par le gabarit commun → front vérifié → confirmation.
// Ces contrôles démontrent chaque raccord ; le Hub Landes (rédigé) n'est pas concerné.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { composerMatiereHub, payloadPublication, hubsApprouves, hashMatiere, GROUPE_INSTITUTIONS, GROUPE_FAMILLES } from '../lib/hub-publication.mjs';
import { decoderCallback, boutonValable } from '../lib/telegram-clics.mjs';
import { boutons, messageDecision } from '../lib/discovery-messages.mjs';
import { destinationsDe } from '../lib/destinations.mjs';
import { enregistrerHub, HUBS_PERIMETRES } from '../lib/diagnostic-territoire.mjs';
import { texteVerifie } from '../lib/prevenir.mjs';

let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };
const src = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

const aff = (id, commune, statut, srcs) => ({ case_id: id, etablissement: `École de ${commune}`, commune, departement: 'Testland', type_structure: 'école', role_mis_en_cause: 'enseignant', type_affaire: 'violences', statut_judiciaire: statut,
  statut_des_faits: 'allégué', enfants_concernes_public: 'non précisé', lat: 44, lng: -1, geocode_source: 'ban-commune', sources: srcs.map(([media, url, d]) => ({ url, media, publication_date: d, source_type: 'presse', is_primary: false })) });
const CASES = [aff('FR-X-0001', 'Alpha', 'mise en examen', [['Sud Ouest', 'https://so.fr/1', '2026-07-06']]), aff('FR-X-0002', 'Beta', 'procès', [['ICI', 'https://ici.fr/2', '2026-09-25'], ['Mediapart', 'https://mp.fr/3', '2026-09-26']]), aff('FR-X-0003', 'Gamma', 'enquête', [['La Dépêche', 'https://ld.fr/4', '2026-10-01']])];
const EV = [
  { case_id: 'FR-X-0001', type: 'réponse_institutionnelle', date: null, libelle: 'Selon la presse, la collectivité a annoncé un plan d’action.', realisation: 'annoncée', source: { media: 'ici', url: 'https://ici.fr/e1', publication_date: '2026-10-07' } },
  { case_id: 'FR-X-0002', type: 'mobilisation', date: '2026-09-30', libelle: 'Selon la presse, des parents ont tenu un rassemblement.', realisation: 'réalisée', source: { media: 'Le Parisien', url: 'https://lp.fr/e2', publication_date: '2026-10-01' } },
  { case_id: 'FR-X-0002', type: 'mobilisation', date: null, libelle: 'PAYANT', realisation: 'réalisée', source: { media: 'Libération', url: 'https://liberation.fr/x', publication_date: '2026-10-01' } },
  { case_id: 'FR-X-0099', type: 'mobilisation', date: null, libelle: 'AUTRE AFFAIRE', realisation: 'réalisée', source: null },
];
const TERR = { slug: 'testland', titre: 'Testland', departement: 'Testland' };
const compose = (o = {}) => composerMatiereHub({ territoire: TERR, cases: CASES, evenements: EV, holds: new Set(), dossiersExistants: new Set(['FR-X-0001']), genere_le: '2026-10-26', ...o });

t('matière composée : affaires publiques non gelées, jamais de dossier inventé, manque DIT dans les limites', () => {
  const m = compose({ holds: new Set(['FR-X-0003']) });
  assert.deepEqual(m.ordre, ['FR-X-0001', 'FR-X-0002']); assert.deepEqual(m.dossiers, {}); assert.equal(m._meta.genere_auto, true);
  const dossier = m.recherches.find((r) => /Dossier éditorial/.test(r.question)).resultat;
  assert.match(dossier, /absent pour 1 affaire\(s\) sur 2 \(FR-X-0002\)/);
  assert.match(m.reperes.limite, /1 affaire\(s\) sur 2/);
  assert.match(m.reperes.chapeau, /ne relie|ne sont réunies/); assert.match(m.reperes.chapeau, /présomption d’innocence/);
});
t('une affaire gelée n\'est ni intégrée ni détaillée (seul un décompte anonyme), et ses événements non plus', () => {
  const m = compose({ holds: new Set(['FR-X-0001']) });
  assert.ok(!JSON.stringify(m).includes('FR-X-0001') && !m.reponses.some((g) => g.items.some((i) => i.texte.includes('plan d’action'))));
  assert.match(JSON.stringify(m.recherches), /1 non intégrée\(s\)/);
  assert.throws(() => compose({ holds: new Set(CASES.map((c) => c.case_id)) }), /aucune affaire publique non gelée/);
});
// D2 (référentiel 05/12, décision HUB-01 d'Adrien) : attente CHANGÉE par la doctrine — une mobilisation validée sourcée par un média payant n'est plus écartée.
t('réponses : institutions et mobilisations validées dans les blocs reconnus par la projection ; média payant CONSERVÉ (D2), autre affaire écartée', () => {
  const m = compose();
  const g = Object.fromEntries(m.reponses.map((x) => [x.titre, x.items]));
  assert.deepEqual(Object.keys(g), [GROUPE_INSTITUTIONS, GROUPE_FAMILLES]);
  assert.equal(g[GROUPE_INSTITUTIONS].length, 1); assert.equal(g[GROUPE_FAMILLES].length, 2);
  assert.ok(JSON.stringify(m).includes('PAYANT') && !JSON.stringify(m).includes('AUTRE AFFAIRE'));
  assert.equal(g[GROUPE_FAMILLES][0].date, '2026-09-30'); assert.equal(g[GROUPE_FAMILLES][0].date_nature, 'evenement');
  assert.equal(g[GROUPE_INSTITUTIONS][0].date_nature, 'inconnue', 'jamais une date inventée');
});
t('un Hub composé est une navigation territoriale : il n’accueille d’office aucune information validée (ni d’affaire ni de territoire), sans blocage', () => {
  enregistrerHub('testland', 'Testland', 'Testland');
  assert.ok(HUBS_PERIMETRES.testland);
  const m = compose();
  const ctx = { publiques: new Set(['FR-X-0001']), holds: new Set(), approuvees: new Set(), cases: new Map([['FR-X-0001', { commune: 'Alpha', departement: 'Testland' }]]), hubs: { testland: { publie: true, groupes: m.reponses.map((g) => g.titre) } } };
  for (const nature of ['mesure', 'mobilisation']) for (const portee of ['affaire', 'territoire']) { const d = destinationsDe({ case_id: 'FR-X-0001', nature, portee, territoire: portee === 'territoire' ? 'Testland' : null }, ctx); assert.deepEqual(d.bloques, []); assert.deepEqual(d.hubs, []); }
  delete HUBS_PERIMETRES.testland;
});
t('rejeu : mêmes données → même matière et même empreinte ; une donnée de plus → autre empreinte (nouvelle approbation requise)', () => {
  assert.equal(hashMatiere(compose()), hashMatiere(compose()));
  assert.notEqual(hashMatiere(compose({ evenements: EV.slice(0, 1) })), hashMatiere(compose()));
});

const PUB = payloadPublication({ slug: 'testland', titre: 'Testland', hash: hashMatiere(compose()), ids: ['FR-X-0002', 'FR-X-0001'] });
t('proposition « PUBLIER LE HUB » : bouton décodable, valable seulement pour VALIDATE, message = lien d\'aperçu + empreinte + ce que fait le bouton', () => {
  const kb = boutons('REVIEW', 'abcd1234', PUB.payload).inline_keyboard.flat();
  const b = kb.find((x) => /PUBLIER LE HUB/.test(x.text));
  assert.deepEqual(decoderCallback(b.callback_data), { type: 'NC', action: 'VALIDATE', cle: 'abcd1234' });
  assert.equal(boutonValable('VALIDATE', PUB.payload), true);
  for (const a of ['CREATE', 'ATTACH', 'PENDING']) assert.equal(boutonValable(a, PUB.payload), false);
  assert.equal(boutonValable('VALIDATE', { hub_publication: { slug: 'x' } }), false, 'sans empreinte : non valable');
  const m = messageDecision(PUB.payload, 'REVIEW');
  for (const s of ['HUB À PUBLIER', 'docs/industrialisation/hub-drafts/testland.md', PUB.payload.hub_publication.hash, '/territoires/testland/', 'sans autre intervention', 'ne sera pas publiée sans nouveau GO']) assert.ok(m.includes(s), s);
});
t('une proposition de publication par (Hub, empreinte) : clé stable, nouvelle seulement si la matière change ; ids triés', () => {
  const again = payloadPublication({ slug: 'testland', titre: 'Testland', hash: PUB.payload.hub_publication.hash, ids: ['FR-X-0001', 'FR-X-0002'] });
  assert.equal(again.cle, PUB.cle); assert.deepEqual(again.payload.hub_publication.publiques, ['FR-X-0001', 'FR-X-0002']);
  assert.notEqual(payloadPublication({ slug: 'testland', titre: 'Testland', hash: 'f'.repeat(16), ids: [] }).cle, PUB.cle);
});

t('approbation = GO sur une empreinte RETROUVABLE : matière courante → publique ; GO inconnu, matière absente, Hub rédigé → rien ; GO rejoué → aucune duplication', () => {
  const m = compose(); const h = hashMatiere(m);
  assert.deepEqual(hubsApprouves([{ slug: 'testland', hash: h }], { testland: m }), { testland: { hash: h, titre: 'Testland', source: 'courante' } });
  assert.deepEqual(hubsApprouves([{ slug: 'testland', hash: 'a'.repeat(16) }], { testland: m }), {}, 'GO sur une empreinte que personne ne peut retrouver');
  assert.deepEqual(hubsApprouves([{ slug: 'landes', hash: h }], { landes: { _meta: { hub_id: 'landes', titre: 'Landes' } } }), {}, 'un Hub rédigé a sa propre page');
  assert.deepEqual(hubsApprouves([{ slug: 'testland', hash: h }], { testland: null }), {}, 'matière absente, aucun instantané');
  assert.equal(JSON.stringify(hubsApprouves([{ slug: 'testland', hash: h }, { slug: 'testland', hash: h }], { testland: m })), JSON.stringify(hubsApprouves([{ slug: 'testland', hash: h }], { testland: m })));
});
t('Hub publié + modification EN ATTENTE : la dernière version approuvée reste servie (instantané), la nouvelle matière attend son GO', () => {
  const v1 = compose(); const h1 = hashMatiere(v1);
  const v2 = compose({ evenements: EV.slice(0, 1) });              // matière modifiée depuis, jamais approuvée
  assert.notEqual(hashMatiere(v2), h1);
  assert.deepEqual(hubsApprouves([{ slug: 'testland', hash: h1 }], { testland: v2 }, { testland: v1 }), { testland: { hash: h1, titre: 'Testland', source: 'instantane' } });
  // sans instantané conservé : échec fermé (rien n'est public sans version retrouvable)
  assert.deepEqual(hubsApprouves([{ slug: 'testland', hash: h1 }], { testland: v2 }, {}), {});
});
t('nouveau GO sur la nouvelle matière : elle remplace l’ancienne ; un GO plus ancien ne reprend pas la main ; un GO non retrouvable est ignoré au profit du précédent', () => {
  const v1 = compose(); const v2 = compose({ evenements: EV.slice(0, 1) }); const h1 = hashMatiere(v1), h2 = hashMatiere(v2);
  assert.equal(hubsApprouves([{ slug: 'testland', hash: h2 }, { slug: 'testland', hash: h1 }], { testland: v2 }, { testland: v1 }).testland.hash, h2, 'le plus récent GO retrouvable gagne');
  assert.equal(hubsApprouves([{ slug: 'testland', hash: 'b'.repeat(16) }, { slug: 'testland', hash: h1 }], { testland: v2 }, { testland: v1 }).testland.hash, h1, 'GO non retrouvable : on garde la version approuvée précédente');
});
t('Hub composé (navigation) avec une modification en attente : aucun enrichissement d’affaire ne s’y insère d’office ; les protections restent actives', () => {
  enregistrerHub('testland', 'Testland', 'Testland');
  const approuvee = compose(), enAttente = { ...compose({ evenements: EV.slice(0, 1) }), reponses: [{ titre: 'Autre bloc', items: [] }] };
  const groupes = approuvee.reponses.map((g) => g.titre);                       // ce que project-evenements fournit : les blocs de la version APPROUVÉE
  assert.ok(!enAttente.reponses.some((g) => groupes.includes(g.titre)));
  const ctx = (o = {}) => ({ publiques: new Set(['FR-X-0001']), holds: new Set(), approuvees: new Set(), cases: new Map([['FR-X-0001', { commune: 'Alpha', departement: 'Testland' }]]), hubs: { testland: { publie: true, groupes } }, ...o });
  assert.deepEqual(destinationsDe({ case_id: 'FR-X-0001', nature: 'mobilisation', portee: 'affaire', territoire: null }, ctx()).hubs, []);
  assert.deepEqual(destinationsDe({ case_id: 'FR-X-0001', nature: 'mobilisation', portee: 'affaire', territoire: null }, ctx({ holds: new Set(['FR-X-0001']) })), { fiche: null, hubs: [], bloques: [] }, 'HOLD : jamais');
  assert.deepEqual(destinationsDe({ case_id: 'FR-X-0001', nature: 'mobilisation', portee: 'affaire', territoire: null }, ctx({ publiques: new Set() })), { fiche: null, hubs: [], bloques: [] }, 'non publique : jamais');
  delete HUBS_PERIMETRES.testland;
});
t('retraits et protections côté page : affaire gelée ou retirée depuis l’approbation et ses réponses ne sont plus affichées ; le front sert l’instantané approuvé', () => {
  // Hubs composés = accès territoriaux (Navigation.astro) : affaires publiques du périmètre, jamais sous HOLD ; réponses d'une affaire retirée masquées.
  const g = src('web/src/components/territoires/Navigation.astro');
  assert.ok(g.includes('affairesDuPerimetre(hub, matiere)') && g.includes('visibles.has(i.case_id)'));
  assert.ok(src('web/src/lib/territoires.ts').includes('idsAffichables(matiere?.ordre'));
  assert.ok(src('web/src/lib/territoires.ts').includes('!holds.has(id)'));
  assert.ok(src('web/src/lib/hub-matiere.ts').includes('const m = A[id] ?? P[id]'));
  const p = src('scripts/project-evenements.mjs'); assert.ok(p.includes('versionApprouvee[slug]') && p.includes('CHEMIN_APPROUVE') && p.includes('dernière version approuvée maintenue'));
  // La publication (git add + commit + push) est faite par le script partagé scripts/publier-projection.sh, appelé par les deux workflows.
  assert.ok(src('scripts/publier-projection.sh').includes('git add data/hub-approuve'));
  for (const w of ['sny-clics', 'sny-telegram']) assert.ok(src('.github/workflows/' + w + '.yml').includes('sh scripts/publier-projection.sh'));
});
t('confirmation : le message « Publié et vérifié » donne le lien du Hub et les informations réellement affichées avec leur portée', () => {
  const m = texteVerifie({ hubs: ['testland'], site: 'https://sousnosyeux.org', infos: [{ libelle: 'Selon la presse, des parents ont tenu un rassemblement.', portee: 'territoire', territoire: 'Paris' }] });
  for (const s of ['Hub testland', 'https://sousnosyeux.org/territoires/testland/', 'des parents ont tenu un rassemblement', 'portée : Paris', 'non propre à une affaire']) assert.ok(m.includes(s), s);
});

t('parcours raccordé dans les workflows : préparer → déposer (matière + dossier) → annoncer/proposer ; décision appliquée AVANT la projection ; projection → vérification des Hubs → confirmation', () => {
  for (const w of ['sny-clics', 'sny-telegram']) {
    const y = src(`.github/workflows/${w}.yml`);
    const i = (s) => { const k = y.indexOf(s); assert.ok(k >= 0, `${w} : ${s}`); return k; };
    assert.ok(i('appliquer-nouvelles-affaires.mjs --ecrire') < i('project-evenements.mjs'), 'le GO est appliqué avant la projection');
    const push = y.indexOf('sh scripts/publier-projection.sh', i('scripts/qa/run-all.mjs'));   // la poussée de PUBLICATION (un dépôt d'aperçu docs peut la suivre)
    assert.ok(i('project-evenements.mjs') < i('scripts/qa/run-all.mjs') && i('scripts/qa/run-all.mjs') < push && push > 0);
    assert.ok(i('--hubs $HUBS') > push && y.includes('steps.evenements.outputs.hubs'), 'vérification des Hubs après le push');
    assert.ok(i('preparer-hub.mjs --ecrire') < i('git add docs/industrialisation/hub-drafts') && i('git add docs/industrialisation/hub-drafts') < i('preparer-hub.mjs --annoncer'));
    assert.ok(y.includes('git add "data/hub-matiere/$s.json"') && !/git add docs\/industrialisation\/hub-drafts data\/hub-matiere/.test(y), 'le dépôt d’aperçu ne prend que la matière du Hub préparé, jamais isoles.json (fiches promues avant la QA)');
    assert.ok(y.includes('git fetch origin main && git reset -q origin/main'), 'le dépôt d’aperçu ne pousse aucun commit local du passage (évolutions non encore validées par la QA)');
  }
  const a = src('scripts/appliquer-nouvelles-affaires.mjs'); assert.ok(a.includes('p.hub_publication') && a.indexOf('p.hub_publication') < a.indexOf('if (p.page)'));
  const p = src('scripts/project-evenements.mjs'); assert.ok(p.includes('hubs_approuves') && p.includes('hubsApprouves(') && p.includes('hubsChanges'));
  const f = src('web/src/pages/territoires/[hub].astro'); assert.ok(f.includes('hubs_approuves') && f.includes('<Navigation'));
  assert.ok(src('scripts/verifier-site.mjs').includes('texteVerifie({ ids, fiches, hubs, dossiers, site: SITE, infos })'));
});

console.log(`\n${n} contrôles : OK`);
