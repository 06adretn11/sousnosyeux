#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-circuit-editorial.mjs — circuit éditorial (18/12/2026) : instruction des dossiers, opportunités de création, acteurs de terrain.
// Fixture RÉELLE : les 36 informations validées qui ont produit 36 rappels bruts le 18/12 (run sny-clics 50350133858) — données de presse publiques,
// particuliers pseudonymisés. Base factice en mémoire (aucune connexion), Telegram neutralisé (SNY_DRY) : aucun envoi, aucune publication.
// =====================================================================
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

process.env.SNY_DRY = '1'; delete process.env.TELEGRAM_BOT_TOKEN;
const { instruire, appliquerPassage, passagePresent, regrouper, rapportConsolide, SECTION_MOBILISATIONS } = await import('../lib/instruction-dossier.mjs');
const { instruireDossiers, relireSource, texteRapportStock } = await import('../lib/instruction-neon.mjs');
const { instruireOpportunites, redigerBrouillon, themeDe } = await import('../lib/opportunites.mjs');
const { fusionnerActeurs, acteurDepuisFait, parolesHorsActeurs, validerActeurs, compterPoints } = await import('../lib/acteurs-terrain.mjs');
const { messageDossierMaj, messageOpportunite, messageDecision, boutons } = await import('../lib/discovery-messages.mjs');
const { boutonValable, accuseVersion } = await import('../lib/telegram-clics.mjs');
const { ecartsDossierPur } = await import('../lib/ecarts-site.mjs');
const { DOSSIERS_EDITORIAUX } = await import('../lib/qualification-hubs.mjs');

let n = 0; const t = async (nom, f) => { await f(); n++; console.log(`  ✓ ${nom}`); };
const src = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const FAITS = JSON.parse(readFileSync(new URL('./fixtures/dossier-paris-36-faits-18-12.json', import.meta.url), 'utf8'));
const DE = JSON.parse(src('data/hub-matiere/paris-11e.json')).dossier_editorial;
const DEPUIS = DOSSIERS_EDITORIAUX['paris-11e'].instruction_depuis;
const ctx = { slug: 'paris-11e', de: DE, depuis: DEPUIS };

// --- base factice : new_case_proposals (dedup_key unique) + telegram_journal ----------------------------------------------------------------------------
function fausseBase() {
  const props = new Map(), journal = [];
  const sql = async (strings, ...v) => {
    const q = strings.join('?');
    if (/information_schema\.tables/.test(q)) return [{ table_name: 'telegram_journal' }];
    if (/information_schema\.columns|pg_constraint/.test(q)) return [];
    if (/from new_case_proposals where payload \? 'dossier_maj'/.test(q)) return [...props.values()].map((p) => ({ d: p.payload.dossier_maj, decision: p.decision }));
    if (/insert into new_case_proposals/.test(q)) { if (props.has(v[0])) return []; props.set(v[0], { payload: JSON.parse(v[1]), decision: null }); return [{ pid: `${String(props.size).padStart(8, '0')}-x` }]; }
    if (/from telegram_journal/.test(q)) return journal.some((j) => j.cle === v[0] && j.resultat === v[1]) ? [{ x: 1 }] : [];
    if (/insert into telegram_journal/.test(q)) { journal.push({ kind: v[0], cle: v[2], resultat: v[4] }); return []; }
    throw new Error(`requête inattendue : ${q.slice(0, 80)}`);
  };
  return { sql, props, journal };
}
const corpsComplet = FAITS.flatMap((f) => (f.parole?.citations ?? []).map((c) => c.texte)).join('\n');
const lecteur = (o = {}) => async (url) => (o.panne?.has(url) ? { ok: false } : { ok: true, acces: 'libre', corps: o.corps ?? corpsComplet });
const entree = (o = {}) => ({ aExaminer: FAITS.map((f) => ({ id: f.id, slug: 'paris-11e' })), faits: FAITS, dossiers: { 'paris-11e': { titre: 'Violences dans le périscolaire parisien' } },
  lireSi: () => ({ dossier_editorial: DE }), lireDocument: lecteur(o), ecrire: true, log: () => {} });

console.log('A. Instruction des 36 informations du 18/12 (fixture réelle)');
const { groupes } = instruire(FAITS, ctx);
const parStatut = (gs) => gs.reduce((m, g) => ({ ...m, [g.statut]: (m[g.statut] ?? 0) + g.ids.length }), {});
await t('36 informations → 34 groupes, chacune avec UN statut et UN motif (aucune perdue)', () => {
  assert.equal(groupes.length, 34);
  assert.equal(groupes.reduce((s, g) => s + g.ids.length, 0), 36);
  assert.deepEqual(new Set(groupes.flatMap((g) => g.ids)), new Set(FAITS.map((f) => f.id)));
  assert.ok(groupes.every((g) => g.statut && g.motif));
});
await t('répartition : 3 proposables, 5 déjà dans le dossier, 12 fiche seulement, 2 acteurs de terrain, 11 attribution insuffisante, 2 temporalité, 1 générique', () => {
  assert.deepEqual(parStatut(groupes), { PROPOSABLE: 3, DEJA_DANS_LE_DOSSIER: 5, FICHE_SEULEMENT: 12, ACTEURS_DE_TERRAIN: 2, ATTRIBUTION_INSUFFISANTE: 11, TEMPORALITE_A_VERIFIER: 2, TROP_GENERIQUE: 1 });
});
await t('tout le lot est du STOCK (validé avant la mise en service de l’instruction) — traité à part, jamais en avalanche', () => {
  assert.ok(groupes.every((g) => g.stock));
  assert.ok(FAITS.every((f) => f.decided_at < DEPUIS));
});
await t('regroupement : une même prise de parole reprise par 3 médias le même jour = UNE position ; des faits distincts ne sont jamais fusionnés', () => {
  const triple = groupes.filter((g) => g.ids.length > 1);
  assert.equal(triple.length, 1); assert.equal(triple[0].ids.length, 3);
  const loc = new Set(triple[0].ids.map((i) => FAITS.find((f) => f.id === i).parole?.acteur)); assert.equal(loc.size, 1);
  // Même libellé, source différente : jamais fusionnés (preuve requise).
  const a = FAITS.find((f) => f.nature !== 'parole'); const b = { ...a, id: 'zz', source: { ...a.source, url: `${a.source.url}-autre` } };
  assert.equal(regrouper([a, b]).length, 2);
});
const P = groupes.filter((g) => g.statut === 'PROPOSABLE');
await t('les 3 propositions : passage exact attribué, daté, sourcé — mobilisation (section NOUVELLE annoncée), maire de Paris (Ville), parquet (Suspensions)', () => {
  assert.deepEqual(P.map((g) => g.ids[0]).sort(), ['72cb0bee848b', '9f260d306f1d', 'b514877763ae']);
  const sect = Object.fromEntries(P.map((g) => [g.ids[0], g.section]));
  assert.deepEqual(sect['9f260d306f1d'], { titre: SECTION_MOBILISATIONS, nouvelle: true });
  assert.equal(sect['72cb0bee848b'].nouvelle, false); assert.ok(DE.reponses.some((r) => r.titre === sect['72cb0bee848b'].titre));
  assert.equal(sect['b514877763ae'].nouvelle, false); assert.match(sect['b514877763ae'].titre, /Suspension/);
  for (const g of P) {
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(g.item.date) && g.item.acteur && g.item.sources.length && g.item.sources.every((s) => s.url && s.media));
    assert.ok(/^Selon /.test(g.item.texte), 'toujours attribué, jamais en nom propre');
    assert.ok(/^[0-9a-f]{16}$/.test(g.hash));
  }
  const parole = P.find((g) => g.ids[0] === '72cb0bee848b');
  assert.equal(parole.item.niveau, 'position'); assert.match(parole.item.texte, /Position attribuée, rapportée par la presse ; elle n’établit pas un fait\.$/);
  assert.equal(parole.item.acteur, 'Emmanuel Grégoire, le maire de Paris');
});
await t('décisions antérieures conservées : un fait déjà proposé (VALIDATE / REVIEW / REJECT ou en attente) n’est jamais relancé', () => {
  const decidees = new Map(P.flatMap((g) => g.ids.map((i) => [i, 'décision REJECT'])));
  const r = instruire(FAITS, { ...ctx, decidees });
  assert.equal(r.groupes.filter((g) => g.statut === 'PROPOSABLE').length, 0);
  assert.equal(parStatut(r.groupes).DEJA_DECIDE, 3);
});
await t('rapport consolidé : UN message pour le stock (compteurs + motifs), jamais un par fait', () => {
  const r = rapportConsolide({ slug: 'paris-11e', titre: 'X', groupes });
  assert.equal(r.faits, 36); assert.equal(r.stock, 36); assert.equal(r.proposables, 3); assert.equal(r.lignes.length, 7);
  const txt = texteRapportStock({ ...r, propositions: 3 });
  assert.ok(txt.length < 3900 && /instruction du stock/.test(txt) && /Aucun rappel unitaire ne sera renvoyé/.test(txt));
});

console.log('B. Branchement Neon (base factice) : rejeu, échec transitoire, relecture de la source');
await t('1er passage : 3 propositions insérées (dedup_key dossier:<slug>:<empreinte>) + 1 rapport de stock journalisé ; aucun envoi réel', async () => {
  const b = fausseBase();
  const [r] = await instruireDossiers({ sql: b.sql, ...entree() });
  assert.equal(r.propositions.length, 3); assert.equal(b.props.size, 3);
  assert.ok([...b.props.keys()].every((k) => /^dossier:paris-11e:[0-9a-f]{16}$/.test(k)));
  assert.equal(b.journal.length, 1); assert.match(b.journal[0].cle, /^dossier-stock:paris-11e:[0-9a-f]{12}$/); assert.equal(b.journal[0].resultat, 'rapport_instruction');
  const p = [...b.props.values()][0].payload.dossier_maj;
  assert.ok(p.relecture.url && p.base_hash && p.chemin && p.faits.length && p.version);
});
await t('rejeu (passage suivant, double exécution) : 0 nouvelle proposition, 0 nouveau message', async () => {
  const b = fausseBase();
  await instruireDossiers({ sql: b.sql, ...entree() });
  const [r2] = await instruireDossiers({ sql: b.sql, ...entree() });
  assert.equal(b.props.size, 3); assert.equal(b.journal.length, 1);
  assert.equal(r2.propositions.length, 0, 'faits déjà proposés : DEJA_DECIDE, rien de relancé');
});
await t('échec transitoire de lecture : aucune carte pour la source illisible, nouvel essai au passage suivant (sans doublon)', async () => {
  const b = fausseBase();
  const url = instruire(FAITS, ctx).groupes.find((g) => g.ids[0] === 'b514877763ae').relire.url;
  const [r1] = await instruireDossiers({ sql: b.sql, ...entree({ panne: new Set([url]) }) });
  assert.equal(r1.propositions.length, 2); assert.equal(r1.groupes.find((g) => g.ids[0] === 'b514877763ae').statut, 'SOURCE_ILLISIBLE');
  const [r2] = await instruireDossiers({ sql: b.sql, ...entree() });
  assert.equal(r2.propositions.length, 1); assert.equal(b.props.size, 3);
});
await t('citation absente de la source relue : aucune carte (jamais de citation non vérifiée)', async () => {
  const lu = await relireSource({ url: 'https://exemple.fr/a', attendu: ['une phrase jamais écrite'] }, lecteur({ corps: 'autre chose' }));
  assert.deepEqual(lu, { ok: false, statut: 'CITATION_NON_RETROUVEE' });
  assert.equal((await relireSource({ url: null }, lecteur())).statut, 'SOURCE_ILLISIBLE');
});

console.log('C. VALIDATE → incorporation : idempotence, double clic, GO concurrents, section disparue');
const prop = (id) => { const g = P.find((x) => x.ids[0] === id); return { section: g.section, item: g.item, hash: g.hash }; };
await t('VALIDATE ajoute le passage, et lui seul, à sa section ; le reste du dossier est intact', () => {
  const x = prop('b514877763ae');
  const { de } = appliquerPassage(DE, x);
  const avant = DE.reponses.find((r) => r.titre === x.section.titre).items.length;
  assert.equal(de.reponses.find((r) => r.titre === x.section.titre).items.length, avant + 1);
  for (const r of DE.reponses.filter((y) => y.titre !== x.section.titre)) assert.deepEqual(de.reponses.find((y) => y.titre === r.titre), r);
  assert.ok(passagePresent(de, x.item)); assert.ok(!passagePresent(DE, x.item), 'pur : l’original n’est pas modifié');
});
await t('double clic / rejeu : le passage n’est jamais ajouté deux fois', () => {
  const x = prop('72cb0bee848b');
  const un = appliquerPassage(DE, x).de; const deux = appliquerPassage(un, x);
  assert.equal(deux.deja, true); assert.equal(deux.de, un);
});
await t('deux GO concurrents sur deux passages du même dossier : les deux sont présents, tri chronologique, aucun écrasement', () => {
  const a = prop('72cb0bee848b'), c = prop('b514877763ae'), m = prop('9f260d306f1d');
  const fin = [a, c, m].reduce((de, x) => appliquerPassage(de, x).de, DE);
  const rev = [m, c, a].reduce((de, x) => appliquerPassage(de, x).de, DE);
  assert.deepEqual(fin.reponses.map((r) => r.titre).sort(), rev.reponses.map((r) => r.titre).sort());
  for (const x of [a, c, m]) assert.ok(passagePresent(fin, x.item));
  for (const r of fin.reponses) assert.deepEqual(r.items.map((i) => i.date), [...r.items.map((i) => i.date)].sort());
  assert.equal(fin.reponses.find((r) => r.titre === SECTION_MOBILISATIONS).items.length, 1, 'section nouvelle créée par le GO, avec ce seul passage');
});
await t('section existante disparue depuis la proposition : refus motivé, rien écrit (pas d’écriture forcée)', () => {
  const x = prop('b514877763ae');
  const sans = { ...DE, reponses: DE.reponses.filter((r) => r.titre !== x.section.titre) };
  const r = appliquerPassage(sans, x); assert.equal(r.de, null); assert.match(r.motif, /absente du dossier actuel/);
});
await t('appliquer-editorial : clôture seulement quand le passage est lu sur main ; dossier non publié → rien ; alerte unique si bloqué ; sérialisation à l’identique', () => {
  const s = src('scripts/appliquer-editorial.mjs');
  assert.ok(s.includes("decision = 'ACCEPT' and applied_at is null"));
  assert.ok(s.includes("if (de?.statut !== 'publie')"));
  assert.ok(s.includes('passagePresent(de, x.item) && !modifies.has(x.slug)'));
  assert.ok(s.includes('cle: `dossier-maj-bloque:${id8}`'));
  assert.ok(s.includes("JSON.stringify(m, null, 2) + '\\n'"));
  assert.equal(JSON.stringify(JSON.parse(src('data/hub-matiere/paris-11e.json')), null, 2) + '\n', src('data/hub-matiere/paris-11e.json'), 'réécrire le fichier ne change aucun octet hors du passage');
});
await t('une proposition éditoriale acceptée ne crée JAMAIS d’affaire (appliquer-nouvelles-affaires lui laisse la main) ; REJECT est clos sans écriture', () => {
  const s = src('scripts/appliquer-nouvelles-affaires.mjs');
  const i = s.indexOf('if (p.dossier_maj || p.opportunite)');
  assert.ok(i > 0 && i < s.indexOf('if (p.hub_publication)'), 'garde placée avant toute création');
});

console.log('D. Telegram : boutons, accusés, envoi gardé, avant/après');
const payloadMaj = (id) => ({ dossier_maj: { slug: 'paris-11e', titre: 'Violences dans le périscolaire parisien', chemin: '/dossiers/paris/', ...prop(id), faits: P.find((g) => g.ids[0] === id).ids, stock: true, relecture: { url: 'x', acces: 'libre', citation_retrouvee: true } } });
await t('carte de mise à jour : destination unique, passage exact, sources, portée de VALIDATE / REVIEW / REJECT ; < 4096 caractères', () => {
  for (const id of ['72cb0bee848b', 'b514877763ae', '9f260d306f1d']) {
    const m = messageDecision(payloadMaj(id));
    assert.equal(m, messageDossierMaj(payloadMaj(id)));
    assert.ok(m.length < 4096 && /Destination unique/.test(m) && /Passage exact ajouté/.test(m) && /Fiches, Hubs et réseaux sociaux inchangés/.test(m) && /REVIEW/.test(m) && /REJECT/.test(m));
  }
  assert.match(messageDossierMaj(payloadMaj('9f260d306f1d')), /nouvelle section/);
});
await t('mêmes boutons VALIDATE / REVIEW / REJECT (callbacks sny:NC existants), libellés qui disent la portée', () => {
  const k = boutons('REVIEW', 'abcd1234', payloadMaj('72cb0bee848b')).inline_keyboard[0].map((b) => b.callback_data);
  assert.deepEqual(k, ['sny:NC:VALIDATE:abcd1234', 'sny:NC:REVIEW:abcd1234', 'sny:NC:REJECT:abcd1234']);
  const o = boutons('REVIEW', 'abcd1234', { opportunite: { hash: 'h' } }).inline_keyboard[0];
  assert.match(o[0].text, /rédiger le brouillon/);
});
await t('boutonValable / accuseVersion : seul VALIDATE avec empreinte est positif ; l’accusé dit « ce passage, rien d’autre »', () => {
  assert.equal(boutonValable('VALIDATE', payloadMaj('72cb0bee848b')), true);
  assert.equal(boutonValable('ATTACH', payloadMaj('72cb0bee848b')), false);
  assert.equal(boutonValable('CREATE', payloadMaj('72cb0bee848b')), false);
  assert.equal(boutonValable('VALIDATE', { dossier_maj: { hash: null } }), false);
  assert.equal(boutonValable('VALIDATE', { opportunite: { hash: 'h' } }), true);
  assert.equal(boutonValable('VALIDATE', { opportunite: {} }), false);
  const a = accuseVersion(payloadMaj('72cb0bee848b'), 'VALIDATE');
  assert.match(a.suite, /aucun autre contenu/); assert.match(accuseVersion(payloadMaj('72cb0bee848b'), 'REJECT').libelle, /rien publié/);
  assert.ok(accuseVersion({ opportunite: { hash: 'h', sujet: 's' } }, 'VALIDATE'));
});
await t('envoi gardé : dossier non publié, passage déjà présent, section disparue → « périmée », rien envoyé', () => {
  const s = src('scripts/telegram-v0.mjs');
  assert.ok(s.includes("proposition de dossier périmée (le dossier n’est pas publié)") && s.includes('le passage figure déjà dans le dossier') && s.includes('proposition de dossier périmée (${ap.motif})'));
});
await t('le rappel brut unitaire a disparu : plus de texteADossier, la projection appelle l’instruction', () => {
  assert.ok(!src('scripts/lib/prevenir.mjs').includes('function texteADossier'));
  assert.ok(src('scripts/project-evenements.mjs').includes('instruireDossiers'));
});

console.log('E. Opportunités de création éditoriale (Muse)');
const sig = (compte, o = {}) => ({ compte, permalien: `https://www.instagram.com/p/${compte}${o.n ?? ''}/`, publie_le: o.le ?? '2026-12-17T10:00:00Z', destination: 'POSITION_GENERALE',
  synthese: 'Le Sénat adopte le projet de loi relatif à la protection des enfants ; imprescriptibilité des viols.', provenance: o.prov ?? 'original',
  acteur: o.acteur === undefined ? { nom: `Collectif ${compte}`, identite_verifiee: true } : o.acteur, original: o.original ?? { ok: true, texte: `Texte original de ${compte}.` } });
await t('sujet repéré par une expression précise (jamais « la loi » seule)', () => {
  assert.equal(themeDe('Le projet de loi relatif à la protection des enfants adopté')?.slug, 'loi-protection-des-enfants-2026');
  assert.equal(themeDe('la loi est la loi'), null);
});
await t('matière réelle du 18/12 (5 comptes, aucun prouvé) : AUCUNE carte, motif par compte', () => {
  const r = instruireOpportunites(['mouv_enfants', 'arnaud_gallais', 'enfantbleu_lyon', 'intouchables2027'].map((c) => sig(c, { acteur: null })).concat([sig('metooecole', { acteur: { nom: 'MeTooEcole', identite_verifiee: false } })]));
  assert.equal(r.cartes.length, 0); assert.equal(r.rapport[0].statut, 'NON_INSTRUITE');
  assert.match(r.rapport[0].motif, /0 acteur\(s\) prouvé\(s\) sur 5/); assert.match(r.rapport[0].motif, /identité du compte non vérifiée/);
});
await t('repartages et posts multiples d’un même compte ne multiplient pas les voix', () => {
  const r = instruireOpportunites([sig('a'), sig('a', { n: 2 }), sig('b', { prov: 'repartage' }), sig('c', { prov: 'repartage' })]);
  assert.equal(r.cartes.length, 0); assert.match(r.rapport[0].motif, /1 acteur\(s\) prouvé\(s\) sur 1/); assert.equal(r.rapport[0].repartages, 2);
});
await t('original non lu : la synthèse Muse ne vaut jamais preuve', () => {
  const r = instruireOpportunites([sig('a'), sig('b', { original: { ok: false, motif: 'jeton Meta absent' } })]);
  assert.equal(r.cartes.length, 0); assert.match(r.rapport[0].motif, /original non lu \(jeton Meta absent\)/);
});
await t('2 acteurs vérifiés et lus : carte (sujet, angle, acteurs, sources, limites, empreinte stable) ; message < 3900 ; VALIDATE = brouillon', () => {
  const r = instruireOpportunites([sig('a'), sig('b'), sig('c', { acteur: null })]);
  assert.equal(r.cartes.length, 1); const c = r.cartes[0];
  assert.equal(c.acteurs.length, 2); assert.ok(c.limites.some((l) => /@c/.test(l)));
  assert.equal(instruireOpportunites([sig('b'), sig('a'), sig('c', { acteur: null })]).cartes[0].hash, c.hash, 'empreinte indépendante de l’ordre');
  const m = messageOpportunite({ opportunite: c }); assert.ok(m.length <= 3900 && /BROUILLON/.test(m) && /Aucune page, aucun post, aucun sitemap/.test(m));
  const b = redigerBrouillon(c, { valide_le: '2026-12-19', proposition: 'abcd1234' });
  assert.match(b.chemin, /^docs\/editorial\/brouillons\/loi-protection-des-enfants-2026-[0-9a-f]{16}\.md$/);
  assert.match(b.texte, /statut: brouillon — NON PUBLIÉ/); assert.ok(b.texte.includes(`empreinte_brouillon: ${b.empreinte}`));
  assert.ok(b.texte.includes('« Texte original de a. »'), 'citation mot pour mot de l’original lu');
  // Le GO de publication ne vaut que pour CETTE empreinte : une modification du texte change l'empreinte.
  const autre = redigerBrouillon({ ...c, angle: `${c.angle} (modifié)` }, { valide_le: '2026-12-19', proposition: 'abcd1234' });
  assert.notEqual(autre.empreinte, b.empreinte);
});
await t('aucune publication non autorisée : pas de route d’article, brouillons hors du site, aucun relais social ne lit les brouillons', () => {
  assert.ok(!src('scripts/publier-projection.sh').includes('web/src/pages/articles'));
  for (const r of ['web/src/pages/articles', 'web/src/pages/article', 'web/src/pages/brouillons/articles']) assert.ok(!existsSync(new URL(`../../${r}`, import.meta.url)), `aucune route ${r}`);
  for (const f of ['scripts/relais-social.mjs', 'scripts/telegram-v0.mjs', 'web/astro.config.mjs']) {
    try { assert.ok(!src(f).includes('docs/editorial/brouillons'), f); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  assert.ok(src('scripts/proposer-opportunites.mjs').includes('opportunite:'));
});

console.log('F. Acteurs de terrain : généralisation sans perte ni doublon');
const approuve = [{ acteur: 'Collectif A', nature: 'collectif', presentation: 'Collectif A.', sources: { s1: { media: 'Site A', url: 'https://a.fr/1', publie_le: '2026-10-01', libelle: 'Site A', categorie: 'document_acteur' } },
  groupes: [{ genre: 'demande', titre: 'Ce que le collectif demande', points: [{ texte: 'Point approuvé.', src: 's1' }] }] }];
await t('fusion : rien d’approuvé n’est retiré ni réécrit ; acteur nouveau ajouté ; point identique jamais dupliqué ; clé de source jamais écrasée', () => {
  const ajout = [{ acteur: 'collectif a', sources: { s1: { media: 'Site A', url: 'https://a.fr/2', publie_le: '2026-12-01', libelle: 'Site A', categorie: 'document_acteur' } },
    groupes: [{ genre: 'demande', titre: 'Ce que le collectif demande', points: [{ texte: 'point approuvé', src: 's1' }, { texte: 'Point nouveau.', src: 's1' }] }] },
    { acteur: 'Collectif B', nature: 'collectif', presentation: 'B.', sources: {}, groupes: [] }];
  const f = fusionnerActeurs(approuve, ajout);
  assert.equal(f.length, 2); assert.deepEqual(f[0].sources.s1, approuve[0].sources.s1);
  assert.equal(f[0].sources.s1_2.url, 'https://a.fr/2');
  assert.deepEqual(f[0].groupes[0].points.map((p) => [p.texte, p.src]), [['Point approuvé.', 's1'], ['Point nouveau.', 's1_2']]);
  assert.deepEqual(fusionnerActeurs(f, ajout), f, 'idempotent');
  assert.equal(approuve[0].groupes[0].points.length, 1, 'pur');
});
await t('une parole de collectif validée → bloc acteur valide (citation mot pour mot, document de l’acteur), jamais un fait', () => {
  const f = FAITS.find((x) => x.parole?.acteur === 'Barka Zerouali');
  const a = acteurDepuisFait(f, { presentation: 'Porte-parole d’un collectif de parents.' });
  assert.equal(a.sources.s1.categorie, 'document_acteur'); assert.ok(a.groupes[0].points.every((p) => /^« .* »$/.test(p.texte)));
  assert.deepEqual(validerActeurs([a]).filter((e) => !/presentation/.test(e)), []);
});
await t('une même information n’est affichée qu’une fois : la parole dont la source est un document d’acteur sort de « Paroles et réactions »', () => {
  const paroles = [{ source: { url: 'https://a.fr/1' } }, { sources: [{ url: 'https://a.fr/1' }, { url: 'https://presse.fr/x' }] }, { citations: [{ source: { url: 'https://presse.fr/y' } }] }];
  assert.equal(parolesHorsActeurs(paroles, approuve).length, 2);
  assert.equal(parolesHorsActeurs(paroles, []).length, 3);
  assert.ok(src('web/src/components/FicheUnique.astro').includes('parolesHorsActeurs('));
});
await t('enrichissement : le patch FUSIONNE avec le bloc approuvé (25 points de FR-2026-0048 conservés), jamais un remplacement', () => {
  assert.ok(src('scripts/lib/enrichissement.mjs').includes('fusionnerActeurs(dossier.acteurs_de_terrain, patch.acteurs_de_terrain)'));
  // Le patch d'enrichissement réel de FR-2026-0048 (25 points) : appliqué deux fois sur lui-même, aucun point ajouté ni perdu.
  const acteurs = JSON.parse(src('data/fiches-enrichissements/FR-2026-0048.json')).acteurs_de_terrain;
  assert.equal(compterPoints(acteurs), 25);
  assert.equal(compterPoints(fusionnerActeurs(acteurs, acteurs)), 25);
  assert.deepEqual(fusionnerActeurs(acteurs, acteurs), acteurs);
  assert.deepEqual(fusionnerActeurs([], acteurs), acteurs, 'sur une fiche sans bloc : identique au remplacement d’avant');
});

console.log('G. Vérification du site servi');
await t('chaque passage du dossier est retrouvé dans la page servie ; un passage absent est un écart', () => {
  const x = prop('b514877763ae'); const de = appliquerPassage(DE, x).de;
  const page = de.reponses.flatMap((r) => r.items.map((i) => `<p>${i.texte.replace(/’/g, '&#39;')}</p>`)).join('');
  assert.deepEqual(ecartsDossierPur(page, 'paris-11e', de), []);
  assert.equal(ecartsDossierPur(page.replace(x.item.texte.slice(0, 30).replace(/’/g, '&#39;'), ''), 'paris-11e', de).length, 1);
  const wf = src('.github/workflows/sny-clics.yml');
  assert.ok(wf.includes('node scripts/appliquer-editorial.mjs --ecrire') && wf.includes("steps.editorial.outputs.change == 'true'") && wf.includes('--dossiers $DOSSIERS'));
  assert.ok(wf.indexOf('appliquer-editorial.mjs') > wf.indexOf('project-evenements.mjs') && wf.indexOf('appliquer-editorial.mjs') < wf.indexOf('scripts/qa/run-all.mjs'));
});

console.log(`\n${n} contrôles circuit éditorial : OK`);
