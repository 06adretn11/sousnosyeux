// Pages éditoriales pérennes (lot Growth du 14/12/2026) : /ressources/parents/ et /territoires/paris/.
// Circuit brouillon/GO, retrait public des affirmations non vérifiées, périmètre Paris intra-muros, liens jamais générés vers une page non servie.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { defautsPage, pageServie, publiable, toutesSources, lienPage, estParisIntraMuros, arrondissement, MARQUEUR, PAGES_EDITORIALES } from '../lib/pages-editoriales.mjs';
import { cheminDossier, dossierARouteDediee } from '../lib/qualification-hubs.mjs';
import { pagesSiValide } from '../lib/destinations.mjs';

const lireJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const src = (p) => fs.readFileSync(p, 'utf8');
let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };
const PAGES = Object.fromEntries(Object.keys(PAGES_EDITORIALES).map((s) => [s, lireJson(`data/pages-editoriales/${s}.json`)]));
const go = (p) => ({ ...structuredClone(p), statut: 'publie', verifie_le: '2026-12-15' });

for (const [slug, page] of Object.entries(PAGES)) {
  t(`${slug} : rédaction conforme (statut, titre, date, sources https, aucun décompte d’enfants, aucun média exclu)`, () => assert.deepEqual(defautsPage(page), []));
  t(`${slug} : aucun marqueur de travail dans ce qui serait servi`, () => assert.ok(!MARQUEUR.test(JSON.stringify(publiable(page)))));
  t(`${slug} : chaque élément « à vérifier » porte son motif`, () => {
    const visiter = (x) => { if (Array.isArray(x)) return x.forEach(visiter); if (!x || typeof x !== 'object') return;
      if (x.a_verifier === true) assert.ok(x.a_verifier_motif?.length > 10, JSON.stringify(x).slice(0, 80)); Object.values(x).forEach(visiter); };
    visiter(page);
  });
}

t('circuit : a_valider → non servi ; GO avec date → servi ; GO sans date de vérification → erreur (échec fermé)', () => {
  for (const [slug, page] of Object.entries(PAGES)) {
    assert.equal(pageServie(slug, { ...page, statut: 'a_valider' }), false);
    assert.equal(pageServie(slug, go(page)), true);
    assert.throws(() => pageServie(slug, { ...go(page), verifie_le: null }), /verifie_le/);
  }
});
t('GO avec un marqueur de travail dans le contenu servi → erreur ; le même marqueur dans un élément « à vérifier » ne bloque pas', () => {
  const p = go(PAGES['ressources-parents']);
  assert.throws(() => pageServie('ressources-parents', { ...p, h1: 'Guide de @{PROTEGER_NOS_ENFANTS_IG}' }), /marqueur/);
  assert.throws(() => pageServie('ressources-parents', { ...p, note: 'Sources et liens vérifiés le [date de recette effective].' }), /marqueur/);
  assert.equal(pageServie('ressources-parents', { ...p, x: { a_verifier: true, a_verifier_motif: 'motif assez long', t: '{HANDLE_IG}' } }), true);
});
t('publiable : retire les éléments « à vérifier » (tableaux et objets), conserve le reste', () => {
  const r = publiable({ a: [{ k: 1 }, { k: 2, a_verifier: true }], b: { a_verifier: true, t: 'x' }, c: { d: 'ok' } });
  assert.deepEqual(r, { a: [{ k: 1 }], c: { d: 'ok' } });
  const paris = publiable(PAGES.paris);
  // Arbitrage du 15/12 : section débats publiable ; les extraits de transcription tierce (Polyfact) restent hors rendu.
  assert.ok(paris.debats?.personnes?.length, 'section débats préparée pour publication');
  assert.ok(!JSON.stringify(paris).includes('polyfact.com'), 'transcription tierce jamais servie');
  // Contrôles : « 36 lancés » et « 35 auraient été menés » jamais fusionnés ; l'un ne sort jamais sans l'autre ni sans la réserve.
  const servi = JSON.stringify(paris);
  for (const m of servi.match(/[^"]*\b3[56] contrôles[^"]*/g) ?? []) {
    assert.ok(/36 contrôles inopinés depuis juillet/.test(m) && /35 contrôles qui auraient été menés/.test(m) && /restent à documenter/.test(m), `décompte de contrôles fusionné ou sans réserve : ${m}`);
  }
  assert.ok(!JSON.stringify(publiable(PAGES['ressources-parents'])).includes('25 critères'), 'chiffre infirmé (26 relevés le 14/12)');
});
// ── Arbitrage H6 du 19/12/2026 : aucune source payante servie, sans exception (doctrine CLAUDE.md §3) ──────────────────────────────────
t('H6 : aucune source payante ou partielle dans le contenu servi des deux pages ; une telle source servie bloque le GO', () => {
  for (const [slug, page] of Object.entries(PAGES)) {
    for (const s of toutesSources(publiable(page))) {
      assert.notEqual(s.acces, 'partiel', `${slug} : ${s.media}`);
      assert.ok(!/leparisien\.fr|lemonde\.fr|mediapart\.fr|liberation\.fr/.test(s.url) || s.acces === 'libre', `${slug} : ${s.url}`);
    }
  }
  const p = go(PAGES.paris);
  const avec = { ...p, cette_semaine: { titre: 'x', items: [{ date: '2026-12-19', texte: 'x', sources: [{ media: 'Le Parisien', url: 'https://www.leparisien.fr/a.php' }] }] } };
  assert.ok(defautsPage(avec).some((d) => /titre payant/.test(d)), 'source d’un titre payant sans accès libre acceptée');
  const partiel = { ...p, cette_semaine: { titre: 'x', items: [{ date: '2026-12-19', texte: 'x', sources: [{ media: 'X', acces: 'partiel', url: 'https://x.fr/a' }] }] } };
  assert.ok(defautsPage(partiel).some((d) => /payante ou partielle/.test(d)), 'source partielle acceptée');
  // Retiré du public = conservé avec son motif (trace) : jamais supprimé sans journal.
  const retires = JSON.stringify(PAGES.paris).match(/Arbitrage H6 du 19\/12\/2026/g) ?? [];
  assert.ok(retires.length >= 5, `retraits H6 tracés : ${retires.length}`);
  assert.ok(fs.existsSync('docs/growth/JOURNAL_H6_19_12.md'), 'journal documentaire des retraits H6');
});
t('suivi des propositions : chaque item a une proposition attribuée et sourcée, des suites typées et sourcées, un reste à vérifier ; aucune causalité affirmée', () => {
  const NAT = new Set(['loi_adoptee', 'loi_promulguee', 'decision', 'annonce', 'mise_en_oeuvre', 'recommandation', 'non_documente']);
  const s = publiable(PAGES.paris).suivi;
  assert.ok(s?.items?.length >= 3, 'section suivi');
  assert.ok(/ne signifie pas que l’une a causé l’autre/.test(s.note), 'avertissement de non-causalité');
  for (const it of s.items) {
    assert.ok(it.proposition.acteur && it.proposition.sources.length && /^\d{4}-\d{2}-\d{2}$/.test(it.proposition.date), it.id);
    for (const x of it.suites) { assert.ok(NAT.has(x.nature), `${it.id} : ${x.nature}`); assert.ok(x.sources.length, `${it.id} : suite sans source`); }
    assert.ok(it.reste?.length > 20, `${it.id} : reste à vérifier`);
    assert.ok(!/grâce à|à la suite de (sa|leur) demande|a obtenu|entendu par le législateur/i.test(JSON.stringify(it)), `${it.id} : causalité affirmée`);
  }
  // Une loi adoptée n'est jamais dite promulguée ni « en vigueur » sans source.
  assert.ok(!/en vigueur depuis|est entrée en vigueur|promulguée le/.test(JSON.stringify(publiable(PAGES.paris))), 'loi présentée comme appliquée');
});
t('liens internes : jamais de lien public vers une page non servie ; brouillon → URL de brouillon', () => {
  assert.equal(lienPage('paris', { ...PAGES.paris, statut: 'a_valider' }), null);
  assert.equal(lienPage('paris', go(PAGES.paris)), '/territoires/paris/');
  assert.equal(lienPage('paris', PAGES.paris, { brouillon: true }), '/brouillons/territoires/paris/');
  assert.equal(lienPage('ressources-parents', { ...go(PAGES['ressources-parents']), verifie_le: null }), null, 'GO non conforme : pas de lien');
});

const cases = lireJson('data/cases.json').cases;
t('périmètre Paris : département Paris seulement (Neuilly Saint-Dominique exclu), « Paris » sans arrondissement conservé, arrondissements lus', () => {
  assert.equal(estParisIntraMuros({ departement: 'Hauts-de-Seine', commune: 'Neuilly-sur-Seine' }), false);
  assert.equal(estParisIntraMuros({ departement: 'Paris', commune: 'Paris' }), true);
  assert.equal(estParisIntraMuros({ departement: 'Paris', commune: 'Paris 7e' }), true);
  assert.equal(estParisIntraMuros({ departement: 'Seine-Saint-Denis', commune: 'Paris' }), false);
  assert.equal(arrondissement({ commune: 'Paris 1er' }), 1); assert.equal(arrondissement({ commune: 'Paris' }), null);
  const ids = cases.filter(estParisIntraMuros).map((c) => c.case_id);
  assert.ok(!ids.includes('FR-2026-0022'), 'Saint-Dominique Neuilly ≠ Saint-Dominique Paris 7e');
  assert.ok(ids.includes('FR-2026-0005'));
  assert.ok(ids.includes('FR-2026-0001') && ids.includes('FR-2026-0002'), 'Aqueduc : deux procédures, deux entrées');
});
t('contacts : liens tel: au format international ou court, adresse mailto valide', () => {
  const hrefs = JSON.stringify(PAGES).match(/"(tel|mailto):[^"]+"/g) ?? [];
  assert.ok(hrefs.length >= 5);
  for (const h of hrefs) assert.match(h, /^"(tel:(\+33\d{9}|1[17]|112|119)|mailto:[\w.-]+@[\w.-]+\.[a-z]{2,})"$/, h);
  const tels = JSON.stringify(PAGES).match(/"tel":"[^"]+"/g) ?? [];
  for (const h of tels) assert.match(h, /^"tel":"(\+33\d{9}|17|112|119)"$/, h);
});
t('sources : tout média de presse payant cité est marqué « accès partiel »', () => {
  for (const s of toutesSources(PAGES.paris)) if (/Le Monde|Le Parisien|Le Figaro/.test(s.media)) assert.equal(s.acces, 'partiel', s.media);
});
t('rendu : statuts municipaux en termes attribués (« selon la Ville »), aucun ratio affaires / enquêtes, affaires calculées depuis l’artefact public', () => {
  const r = src('web/src/components/pages-editoriales/ParisTransversal.astro');
  assert.ok(r.includes("'Fait selon la Ville'") && r.includes("'En cours selon la Ville'"));
  assert.ok(r.includes('idsAffichables(') && r.includes('estParisIntraMuros'), 'liste calculée, HOLD écartés');
  assert.ok(!/235|179|203/.test(r), 'aucun chiffre d’enquêtes mis en rapport avec la liste');
  assert.ok(r.includes('Relaxe frappée d’appel') && r.includes('APPEL_EN_COURS'), 'une relaxe sous appel n’est jamais affichée comme acquise (POC-09 Titon)');
});
t('routes : pages publiques générées seulement si pageServie ; brouillons seulement sous SNY_DRAFTS', () => {
  assert.ok(src('web/src/pages/ressources/[page].astro').includes("pageServie('ressources-parents'"));
  assert.ok(src('web/src/pages/territoires/[hub].astro').includes("pageServie('paris'"));
  assert.ok(src('web/src/pages/brouillons/ressources/[...p].astro').includes("SNY_DRAFTS === '1'"));
  assert.ok(src('web/src/layouts/Layout.astro').includes("lienPage('ressources-parents'"), 'menu : lien seulement si servie');
});
// ── Architecture Paris (arbitrage du 15/12/2026) : hub /territoires/paris/ + dossier /territoires/paris/periscolaire/ ; Paris 11e conservé ─────────
t('URL des dossiers : périscolaire parisien → /territoires/paris/periscolaire/ ; Saint-Dominique/Volontaires inchangé ; une seule fonction la calcule', () => {
  assert.equal(cheminDossier('paris-11e'), '/territoires/paris/periscolaire/');
  assert.equal(cheminDossier('paris-7e-15e'), '/territoires/paris-7e-15e/');
  assert.equal(dossierARouteDediee('paris-11e'), true); assert.equal(dossierARouteDediee('paris-7e-15e'), false);
  for (const f of ['scripts/lib/destinations.mjs', 'web/src/lib/fiche.ts', 'web/src/components/territoires/DossierEditorial.astro', 'web/src/components/territoires/Index.astro']) {
    assert.ok(src(f).includes('cheminDossier('), `${f} : URL de dossier hors de cheminDossier`);
  }
  assert.ok(!src('scripts/lib/destinations.mjs').includes('/territoires/${x.slug}/'), 'message de Maintenance : URL de dossier recalculée à la main');
});
t('continuité : /territoires/paris-11e/ reste l’accès Paris 11e même après GO du dossier ; route dédiée gardée et conditionnée au GO', () => {
  const h = src('web/src/pages/territoires/[hub].astro');
  assert.ok(h.includes("dossierARouteDediee('paris-11e') || !publie('paris-11e')"), 'Paris 11e ne doit jamais être remplacé par un dossier à route dédiée');
  assert.ok(h.includes('!dossierARouteDediee(s)'), 'un dossier à route dédiée ne doit pas être servi aussi sous /territoires/<slug>/');
  const r = src('web/src/pages/territoires/paris/[dossier].astro');
  assert.ok(r.includes('dossierPublie(s)') && r.includes('gardeDossierPublie(s)'));
  const g = src('web/src/lib/dossiers.ts');
  assert.ok(g.includes('if (dossierARouteDediee(slug)) return de;'), 'garde : levée seulement quand la page du territoire reste servie');
});
t('projection (PR 196) : le message de Maintenance d’un dossier publié pointe vers son URL réelle', () => {
  // Vrai constructeur du message (pagesSiValide → lignesDeFait → dossiersAExaminer), contexte minimal : une affaire rattachée aux deux dossiers.
  const ctx = {
    cases: new Map([['POC-05', { case_id: 'POC-05', commune: 'Paris 11e', departement: 'Paris', etablissement: 'École X' }]]),
    publiques: new Set(['POC-05']), holds: new Set(), approuvees: new Set(), fichesApprouvees: new Set(), hubs: {},
    dossiers: { 'paris-11e': { titre: 'Dossier Paris', ids: ['POC-05'] }, 'paris-7e-15e': { titre: 'Dossier 7e/15e', ids: ['POC-05'] } },
  };
  const lignes = pagesSiValide([{ id: 'f1', case_id: 'POC-05', nature: 'mesure', portee: 'affaire', libelle: 'x' }], ctx);
  assert.ok(lignes.some((l) => l.includes('« Dossier Paris » (https://sousnosyeux.org/territoires/paris/periscolaire/)')), lignes.join('\n'));
  assert.ok(lignes.some((l) => l.includes('« Dossier 7e/15e » (https://sousnosyeux.org/territoires/paris-7e-15e/)')), lignes.join('\n'));
  assert.ok(!lignes.some((l) => l.includes('/territoires/paris-11e/') && l.includes('Dossier Paris')), 'dossier annoncé sous l’URL de Paris 11e');
});
t('non-duplication : aucune réponse institutionnelle du dossier n’est recopiée dans le hub ; le hub la LIT depuis le dossier', () => {
  const de = lireJson('data/hub-matiere/paris-11e.json').dossier_editorial;
  const urlsDossier = new Set(de.reponses.flatMap((g) => g.items.flatMap((i) => i.sources.map((s) => s.url))));
  const recopiees = PAGES.paris.ville.jalons.filter((j) => j.sources.some((s) => urlsDossier.has(s.url)));
  assert.deepEqual(recopiees.map((j) => j.date), [], 'jalon du hub déjà porté par dossier_editorial.reponses');
  const r = src('web/src/components/pages-editoriales/ParisTransversal.astro');
  assert.ok(r.includes("chargerHub('paris-11e').matiere.dossier_editorial") && r.includes('jalonsDossier'));
  // Acteurs : le dossier décrit des RÔLES (sans chronologie) ; le hub date des APPORTS. Pas de champ « actions » dans le dossier (déjà testé), pas de « role » dans le hub.
  for (const a of PAGES.paris.collectifs.acteurs) assert.ok(!('role' in a), `${a.nom} : rôle déjà décrit par le dossier`);
});
t('retours des acteurs : liste attribuée, sourcée, sans syndicat ni témoignage anonyme ; GO bloqué si la colonne est presque vide', () => {
  for (const th of PAGES.paris.tableau.themes) {
    assert.ok(Array.isArray(th.retours), `${th.theme} : retours doit être une liste`);
    for (const r of th.retours) {
      assert.ok(r.acteur, `${th.theme} : retour sans acteur`);
      if (!r.a_verifier) assert.ok(r.sources?.length, `${th.theme} / ${r.acteur} : retour publiable sans source`);
      assert.ok(!/SUPAP|SNADEM|syndicat|\bun père\b|\bune mère\b/i.test(`${r.acteur} ${r.texte}`), `${th.theme} : syndicat ou témoignage anonyme`);
    }
  }
  const vide = structuredClone(PAGES.paris);
  Object.assign(vide, { statut: 'publie', verifie_le: '2026-12-15' });
  for (const th of vide.tableau.themes) th.retours = th.retours.map((r) => ({ ...r, a_verifier: true }));
  assert.ok(defautsPage(vide).some((d) => d.startsWith('retours des acteurs trop rares')), 'GO accepté avec une colonne de retours vide');
});
t('projection indirecte : hub publié + dossier en brouillon → aucune réponse du dossier dans le rendu public du hub', () => {
  const r = src('web/src/components/pages-editoriales/ParisTransversal.astro');
  assert.ok(/const dossierLisible = !!dossierParis && \(brouillon \|\| dossierParis\.statut === 'publie'\);/.test(r), 'garde dossierLisible absente');
  assert.ok(r.includes('(dossierLisible ? dossierParis.reponses ?? [] : [])'), 'les réponses du dossier doivent passer par la garde');
  assert.ok(!/dossierParis\??\.reponses(?![^\n]*dossierLisible)/.test(r.replace('(dossierLisible ? dossierParis.reponses ?? [] : [])', '')), 'autre lecture non gardée des réponses du dossier');
  assert.ok(r.includes("dossierParis.statut === 'publie' ? cheminDossier('paris-11e') : null"), 'lien public vers le dossier seulement après son GO');
});
t('provenance : toute source « transmise » le dit (transmis_par) ; débats typés par nature, aucune intervention publiable sans source', () => {
  const NATURES = new Set(['declaration', 'proposition', 'decision', 'mise_en_oeuvre', 'recommandation']);
  for (const s of toutesSources(PAGES.paris)) if (s.lecture) { assert.equal(s.lecture, 'transmise'); assert.ok(s.transmis_par, s.url); }
  for (const x of PAGES.paris.debats.personnes) for (const i of x.interventions) {
    assert.ok(NATURES.has(i.nature), `${x.nom} : nature ${i.nature}`);
    if (!i.a_verifier) assert.ok(i.sources.length, `${x.nom} : intervention publiable sans source`);
    assert.ok(!(i.nature === 'decision' && /vœu|proposition de loi|rejeté/i.test(i.texte)), `${x.nom} : une proposition présentée comme décision`);
  }
  assert.ok(src('web/src/components/pages-editoriales/ParisTransversal.astro').includes("brouillon && s.lecture === 'transmise'"), 'mention de provenance en revue');
});
t('GO indépendants : la page parents se publie sans le hub, et le hub sans la page parents', () => {
  const go = (p) => ({ ...structuredClone(p), statut: 'publie', verifie_le: '2026-12-15' });
  const parentsGo = go(PAGES['ressources-parents']);
  assert.equal(pageServie('ressources-parents', parentsGo), true);
  assert.equal(pageServie('paris', PAGES.paris), PAGES.paris.statut === 'publie');
  assert.equal(lienPage('paris', { ...PAGES.paris, statut: 'a_valider' }), null, 'hub non servi : aucun lien');
  if (PAGES.paris.statut === 'publie') assert.equal(lienPage('paris', PAGES.paris), '/territoires/paris/', 'hub servi : lien public');
  assert.equal(pageServie('paris', go(PAGES.paris)), true);
  assert.equal(pageServie('ressources-parents', { ...PAGES['ressources-parents'], statut: 'a_valider' }), false);
});
// Build public présent (après `npm run build`) : avant GO, aucune page ni lien public vers les deux pages.
if (fs.existsSync('web/dist/index.html') && !fs.existsSync('web/dist/brouillons')) {
  t('build public (web/dist) : avant GO, ni page ni lien vers /ressources/parents/ ou /territoires/paris/', () => {
    const avantGo = Object.entries(PAGES).filter(([, p]) => p.statut !== 'publie').map(([s]) => PAGES_EDITORIALES[s].chemin);
    for (const c of avantGo) assert.ok(!fs.existsSync(`web/dist${c}index.html`), c);
    const html = ['index.html', 'territoires/index.html', 'territoires/paris-11e/index.html'].map((f) => src(`web/dist/${f}`)).join('');
    for (const c of avantGo) assert.ok(!html.includes(`href="${c}"`), `lien public vers ${c}`);
  });
}
// Profil P (référentiel 1.3) : aucun moteur social ne lit les pages éditoriales pérennes ; leur publication ne déclenche aucune proposition.
// P9 (référentiel 1.4, mission « Après les annonces » du 23/12, à valider à la fusion) : UNE exception nommée — le relais de fond (relais-fond.mjs, branché par
// diffuser-social.mjs) lit la matière PUBLIÉE comme contenu de fond, derrière SNY_RELAIS_FOND=1, migration 037 et un GO par réseau. Aucun autre moteur.
const LECTEURS_P9 = new Set(['scripts/lib/relais-fond.mjs', 'scripts/diffuser-social.mjs']);
t('pages pérennes non branchées au social : relais, diffusion, Instagram, Telegram et workflows sociaux ignorent ces pages (seule exception : le relais de fond P9)', () => {
  const moteurs = ['scripts/diffuser-social.mjs', 'scripts/banc-social.mjs', 'scripts/alerte-porte-sociale.mjs', 'scripts/telegram-v0.mjs',
    ...fs.readdirSync('scripts/lib').filter((f) => /social|relais|diffusion|instagram|buffer|reel/i.test(f)).map((f) => `scripts/lib/${f}`),
    ...fs.readdirSync('.github/workflows').filter((f) => /social|diffusion|instagram|relais/i.test(f)).map((f) => `.github/workflows/${f}`)];
  assert.ok(moteurs.length >= 6, `moteurs trouvés : ${moteurs.length}`);
  for (const f of moteurs.filter((x) => fs.existsSync(x))) {
    const s = src(f);
    for (const motif of ['pages-editoriales', '/ressources/parents', '/territoires/paris/', 'territoires/paris"']) assert.ok(!s.includes(motif) || (LECTEURS_P9.has(f) && motif === 'pages-editoriales'), `${f} lit ${motif}`);
  }
  // Règle exécutée = règle documentée (P9) : le lecteur ne charge QUE les deux pages nommées au référentiel.
  const lues = [...src('scripts/diffuser-social.mjs').matchAll(/pages-editoriales\/([a-z0-9-]+\.json)/g)].map((m) => m[1]).sort();
  assert.deepEqual(lues, ['paris.json', 'ressources-parents.json'], `pages lues : ${lues}`);
  const ref = src('docs/referentiel/REFERENTIEL_EDITORIAL.md');
  assert.ok(/\| P9 \|[^\n]*GO d'Adrien du 26\/12\/2026[^\n]*paris\.json[^\n]*ressources-parents\.json/.test(ref), 'P9 : GO et pages lues documentés');
});
// Build de revue présent : le hub Paris dit l'appel de Titon.
if (fs.existsSync('web/dist/brouillons/territoires/paris/index.html')) {
  t('brouillon Paris : Titon (POC-09) affiché « Relaxe frappée d’appel »', () => {
    const h = src('web/dist/brouillons/territoires/paris/index.html');
    const ligne = h.slice(h.indexOf('data-case="POC-09"'), h.indexOf('data-case="POC-09"') + 600);
    assert.ok(ligne.includes('Relaxe frappée d’appel'), ligne.slice(0, 200));
  });
  // Passe UX/UI du 15/12 : replier n'est pas retirer. Toute la matière rédigée (textes et URL de sources) du hub et du dossier est dans le HTML de revue.
  t('passe UX/UI : aucune perte de matière (chaque texte et chaque source du hub et du dossier présents dans le rendu de revue)', () => {
    const ent = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');
    const verifier = (obj, html, nom) => {
      const h = ent(html); const manques = [];
      const visiter = (x, cle) => {
        if (Array.isArray(x)) return x.forEach((e) => visiter(e, cle));
        if (x && typeof x === 'object') { if (x._meta) { const { _meta, ...r } = x; return visiter(r, cle); } return Object.entries(x).forEach(([k, v]) => k !== '_meta' && visiter(v, k)); }
        if (typeof x !== 'string') return;
        if (cle === 'url' && !h.includes(x)) manques.push(`url ${x}`);
        if (['texte', 'presentation', 'question', 'role'].includes(cle) && x.length > 20 && !h.includes(ent(x).slice(0, 60))) manques.push(`${cle} « ${x.slice(0, 50)} »`);
      };
      visiter(obj, '');
      assert.deepEqual(manques, [], `${nom} : matière absente du rendu`);
    };
    verifier(PAGES.paris, src('web/dist/brouillons/territoires/paris/index.html'), 'hub');
    const de = JSON.parse(src('data/hub-matiere/paris-11e.json')).dossier_editorial;
    verifier({ lien: de.lien, acteurs: de.acteurs, reponses: de.reponses }, src('web/dist/brouillons/territoires/dossier-paris-11e/index.html'), 'dossier');
  });
}
console.log(`\n${n} contrôles — pages éditoriales OK`);
