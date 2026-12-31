// =====================================================================
// scripts/qa/test-muse-inbox.mjs — lecture de l'archive Muse (dépôt privé, lecture seule) et premier ENRICHISSEMENT de fiche reliant Instagram et presse.
// Aucun réseau, aucune base, aucun jeton réel. Tout est SYNTHÉTIQUE : fixtures/muse/* (organisations, établissement, commune, journal fictifs).
// Le fichier réel du 11/12/2026 est privé : il n'est jamais lu ici (son rejeu est documenté dans docs/industrialisation/MUSE_ENRICHISSEMENT_1.md).
// Usage : node scripts/qa/test-muse-inbox.mjs
// =====================================================================
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as M from '../lib/muse-inbox.mjs';
import { memoireFichier, cleDocument } from '../lib/sources-suivies.mjs';
import { faitsStructures, planReactions } from '../lib/evenement-institutionnel.mjs';
import { destinationsDe, construireMatiere, CANAL_PUBLICATION } from '../lib/destinations.mjs';
import { designerLocuteur, defautsLocuteur } from '../lib/paroles-attribuees.mjs';
import { messageEnrichissement } from '../lib/discovery-messages.mjs';

let ko = 0;
const verifie = (nom, cond, detail = '') => { console.log(`${cond ? '  ✅' : '  ❌'} ${nom}${cond ? '' : ` — ${detail}`}`); if (!cond) ko++; };
const FIX = (f) => new URL(`../../fixtures/muse/${f}`, import.meta.url);
const lire = (f) => readFileSync(FIX(f), 'utf8');
const cas = JSON.parse(lire('cas-test.json')), originaux = JSON.parse(lire('originaux-test.json')), brut = lire('2026-12-10.md');
const fiche = cas.fiche, ID = fiche.case_id, MAINT = '2026-12-10T23:00:00Z', COMMIT = 'a'.repeat(40);

const mkCtx = (o = {}) => { const fiches = o.fiches ?? [fiche]; return { fiches, parId: new Map(fiches.map((f) => [f.case_id, f])), comptes: M.indexComptes(o.registre ?? cas.registre), dry: o.dry ?? false, vusCycle: new Map(), maintenant: MAINT }; };
const mkPorts = (o = {}) => M.portsMemoire({ publiques: o.publiques ?? new Set([ID]), holds: o.holds ?? new Set(), sources: { [ID]: fiche.sources }, dossiers: { [ID]: o.dossier === undefined ? cas.dossier : o.dossier },
  originaux: o.originaux ?? originaux, memoire: o.memoire ?? memoireFichier('sans-memoire.json', { lectureSeule: true }), maintenant: MAINT, magasin: o.magasin, faits: o.faits, autresPropositions: o.autres });
const lireTexte = (texte = brut, jour = '2026-12-10') => M.lireFichiersMuse({ jours: [jour], maintenant: MAINT, lire: async (j) => M.lireFichierLocal(texte, `instagram/${j}.md`, COMMIT) });
const run = async (o = {}) => { const enregs = await lireTexte(o.texte, o.jour); const ports = o.ports ?? mkPorts(o); const ctx = mkCtx(o); const signaux = await M.traiterFichiers({ enregs, ctx, ports }); return { enregs, ports, ctx, signaux }; };
const de = (r, id) => r.signaux.find((s) => s.permalien.endsWith(`/${id}/`));
const fichierDe = (pubs, statut = 'ok', extra = {}) => `# test\n\n\`\`\`json\n${JSON.stringify({ version: 1, collecte_le: '2026-12-10T15:00:00Z', statut, comptes_consultes: [], comptes_inaccessibles: [], publications: pubs, erreurs: [], ...extra })}\n\`\`\`\n`;
const pub = (id, o = {}) => ({ permalien: `https://www.instagram.com/p/${id}/`, compte_auteur: 'collectif_test_muse', publie_le: '2026-12-10T09:12:00Z', date_du_fait: null,
  synthese: "Le Collectif Test Muse réagit à la mise en examen d'un animateur périscolaire de l'école maternelle Les Glycines, à Ville-Exemple.", etablissement: 'École maternelle Les Glycines', commune: 'Ville-Exemple', source_primaire_url: null, provenance: 'original', ...o });
const orig = (id, legende, o = {}) => ({ [`https://www.instagram.com/p/${id}/`]: { id_post: `9${id}`, auteur: 'collectif_test_muse', url: `https://www.instagram.com/p/${id}/`, publie_le: '2026-12-10T09:12:00+0000', legende, ...o } });
const LEG_OK = "Après la mise en examen d'un animateur périscolaire de l'école maternelle Les Glycines à Ville-Exemple, notre collectif demande que chaque signalement soit transmis sans délai aux autorités compétentes. Nous appelons la mairie de Ville-Exemple à rendre publiques les mesures prises pour protéger les enfants accueillis.";
const un = async (id, legende, o = {}) => run({ texte: fichierDe([pub(id, o.pub)]), originaux: orig(id, legende, o.orig), ...o.run });

console.log('\nA. FORMAT — Markdown v1 : un seul bloc JSON, tout écart devient un motif (jamais une exception)');
let p = M.parserFichierMuse(brut);
verifie('fichier de test valide : 5 publications retenues, 1 écartée SEULE (permalien non Instagram)', p.ok && p.fichier.publications.length === 5 && p.rejetees.length === 1 && p.rejetees[0].motif === 'PERMALIEN_INVALIDE', JSON.stringify(p.rejetees));
verifie('permalien canonique : paramètre de partage (?igsh=…) retiré', p.fichier.publications[0].permalien === 'https://www.instagram.com/p/TESTMUSE001/', p.fichier.publications[0].permalien);
verifie('jour de publication = jour de Paris (09:12 UTC le 10/12 → 10/12)', p.fichier.publications[0].jour_publication === '2026-12-10');
const motifs = { vide: M.parserFichierMuse('   '), sansBloc: M.parserFichierMuse('# rien'), deuxBlocs: M.parserFichierMuse(`${brut}\n${brut}`), illisible: M.parserFichierMuse('```json\n{ pas du json\n```'),
  version: M.parserFichierMuse('```json\n{"version":2,"collecte_le":"2026-12-10T15:00:00Z","statut":"ok","publications":[]}\n```'), tropGros: M.parserFichierMuse('x'.repeat(2_000_001)),
  statut: M.parserFichierMuse('```json\n{"version":1,"collecte_le":"2026-12-10T15:00:00Z","statut":"erreur","publications":[]}\n```'), racine: M.parserFichierMuse('```json\n[1,2]\n```'),
  date: M.parserFichierMuse('```json\n{"version":1,"collecte_le":"hier","statut":"ok","publications":[]}\n```'), pubs: M.parserFichierMuse('```json\n{"version":1,"collecte_le":"2026-12-10T15:00:00Z","statut":"ok"}\n```') };
verifie('fichier vide / sans bloc / deux blocs / JSON illisible / version inconnue / trop volumineux / collecte non « ok » / racine / date / sans publications : refusé avec un CODE',
  Object.values(motifs).every((x) => x.ok === false && /^[A-Z_]+(:[A-Za-z_]+)?$/.test(x.motif)) && motifs.statut.motif === 'COLLECTE_NON_OK:erreur' && motifs.deuxBlocs.motif.endsWith('BLOCS_JSON_MULTIPLES'), JSON.stringify(Object.fromEntries(Object.entries(motifs).map(([k, v]) => [k, v.motif]))));
const mauvaises = [{ compte_auteur: 'a b' }, { publie_le: 'hier' }, { synthese: '' }, { synthese: 'x'.repeat(2001) }, { provenance: 'inventee' }, { permalien: 'https://www.instagram.com.evil.test/p/ABCDEFG/' }, { permalien: 'http://www.instagram.com/p/ABCDEFG/' }, { source_primaire_url: 'javascript:alert(1)' }, { date_du_fait: 'bientôt' }];
verifie('publications invalides (compte, date, résumé vide ou trop long, provenance, permalien hors instagram.com ou http, source non https, date du fait) : chacune écartée SEULE', (() => { const r = M.parserFichierMuse(fichierDe([...mauvaises.map((m, i) => pub(`BAD${i}XXX`, m)), pub('GOODXXX1')])); return r.ok && r.fichier.publications.length === 1 && r.rejetees.length === mauvaises.length; })());
verifie('permalien en double dans le fichier : écarté (un seul signal)', (() => { const r = M.parserFichierMuse(fichierDe([pub('DUPLIQ01'), pub('DUPLIQ01')])); return r.fichier.publications.length === 1 && r.rejetees[0].motif === 'PERMALIEN_EN_DOUBLE_DANS_LE_FICHIER'; })());
verifie('collecte « partiel » acceptée (les publications lues sont traitées)', M.parserFichierMuse(fichierDe([pub('PARTIEL01')], 'partiel')).ok);

console.log('\nB. LECTURE SEULE — dépôt privé (accès dédié) et fichier local ; empreintes ; motifs');
verifie('identifiant Git du contenu calculé comme `git hash-object` (« hello\\n » → ce013625…)', M.lireFichierLocal('hello\n', 'instagram/2026-12-10.md').blob === 'ce013625030ba8dba906f756967f9e9ca394464a');
const lf = M.lireFichierLocal(brut, 'instagram/2026-12-10.md', COMMIT);
verifie('rejeu local : commit fourni conservé (40 hex), sinon « local » ; sha256 stable', lf.commit === COMMIT && M.lireFichierLocal(brut, 'x').commit === 'local' && lf.sha256 === createHash('sha256').update(brut).digest('hex'));
const JETON = `github_pat_${'A1b2'.repeat(10)}`;
const reponses = (table) => async (url, opt) => { const cle = Object.keys(table).find((k) => url.includes(k)); const t = table[cle]; if (t instanceof Error) throw t; return { status: t.status, json: async () => t.corps }; };
const appels = [];
const fetchEspion = (table) => { const f = reponses(table); return async (url, opt) => { appels.push({ url, methode: opt?.method ?? 'GET', hdr: opt?.headers, redirect: opt?.redirect }); return f(url, opt); }; };
const contenu = Buffer.from(brut, 'utf8'), blob = M.lireFichierLocal(brut, 'x').blob;
const tableOk = { '/commits?': { status: 200, corps: [{ sha: COMMIT }] }, '/contents/': { status: 200, corps: { encoding: 'base64', content: contenu.toString('base64'), sha: blob } } };
let d = await M.lireDepotMuse({ jour: '2026-12-10', jeton: JETON, fetchImpl: fetchEspion(tableOk) });
verifie('dépôt : commit lu PUIS contenu AU COMMIT lu (jamais « main » flottant), blob concordant, empreintes rendues', d.ok && d.commit === COMMIT && d.blob === blob && d.sha256 === lf.sha256 && appels.some((a) => a.url.includes(`ref=${COMMIT}`)), JSON.stringify({ ok: d.ok, motif: d.motif }));
verifie('lecture SEULE : uniquement des GET sur api.github.com/repos/<dépôt privé>, redirections refusées, jeton en en-tête seulement', appels.every((a) => a.methode === 'GET' && a.url.startsWith(`https://api.github.com/repos/${M.DEPOT_MUSE}/`) && a.redirect === 'error' && !a.url.includes(JETON) && a.hdr.authorization === `Bearer ${JETON}`));
verifie('le jeton ne figure dans AUCUN résultat de lecture', !JSON.stringify(d).includes(JETON));
const cas404 = await M.lireDepotMuse({ jour: '2026-12-10', jeton: JETON, fetchImpl: fetchEspion({ '/commits?': { status: 200, corps: [] } }) });
verifie('aucun commit pour ce chemin ⇒ ABSENT', !cas404.ok && cas404.motif === 'ABSENT');
const refuse = await M.lireDepotMuse({ jour: '2026-12-10', jeton: JETON, fetchImpl: fetchEspion({ '/commits?': { status: 401, corps: {} } }) });
const limite = await M.lireDepotMuse({ jour: '2026-12-10', jeton: JETON, fetchImpl: fetchEspion({ '/commits?': { status: 429, corps: {} } }) });
const reseau = await M.lireDepotMuse({ jour: '2026-12-10', jeton: JETON, fetchImpl: fetchEspion({ '/commits?': new Error('ECONNRESET') }) });
const incoh = await M.lireDepotMuse({ jour: '2026-12-10', jeton: JETON, fetchImpl: fetchEspion({ ...tableOk, '/contents/': { status: 200, corps: { encoding: 'base64', content: Buffer.from('autre').toString('base64'), sha: blob } } }) });
verifie('refus (401/403/404) / limite (429) / réseau / contenu incohérent avec le blob annoncé ⇒ motifs distincts, jamais de contenu', refuse.motif === 'ACCES_DEPOT_REFUSE' && limite.motif === 'ACCES_DEPOT_LIMITE' && reseau.motif === 'ACCES_DEPOT_RESEAU' && incoh.motif === 'CONTENU_INCOHERENT' && !incoh.texte);
verifie('jeton absent ou de format invalide ⇒ ACCES_DEPOT_ABSENT, AUCUN appel réseau', await (async () => { const n = appels.length; const a = await M.lireDepotMuse({ jour: '2026-12-10', jeton: undefined, fetchImpl: fetchEspion(tableOk) }); const b = await M.lireDepotMuse({ jour: '2026-12-10', jeton: 'a b\nc', fetchImpl: fetchEspion(tableOk) }); return a.motif === 'ACCES_DEPOT_ABSENT' && b.motif === 'ACCES_DEPOT_ABSENT' && appels.length === n; })());
verifie('jour invalide (traversée de chemin) ⇒ refusé, AUCUN appel réseau', await (async () => { const n = appels.length; const r = await M.lireDepotMuse({ jour: '../secrets', jeton: JETON, fetchImpl: fetchEspion(tableOk) }); return r.motif === 'JOUR_INVALIDE' && appels.length === n; })());
verifie('jours à lire : aujourd\'hui et la veille (heure de Paris)', JSON.stringify(M.joursALire('2026-12-11T09:00:00Z')) === '["2026-12-11","2026-12-10"]' && JSON.stringify(M.joursALire('2026-12-10T23:30:00Z')) === '["2026-12-11","2026-12-10"]');
const lecs = await M.lireFichiersMuse({ jours: ['2026-12-11', '2026-12-10', '2026-12-09', '2026-12-08'], maintenant: '2026-12-11T10:00:00Z', lire: async (j) => ({ '2026-12-11': { ok: false, jour: j, chemin: `instagram/${j}.md`, motif: 'ABSENT' }, '2026-12-10': M.lireFichierLocal(brut, `instagram/${j}.md`, COMMIT), '2026-12-09': M.lireFichierLocal('# vide', `instagram/${j}.md`, COMMIT) })[j] ?? (() => { throw new Error('boum'); })() });
verifie('absent AUJOURD\'HUI avant 17 h ⇒ PAS_ENCORE_ATTENDU ; invalide ⇒ INVALIDE ; lecteur qui lève ⇒ INACCESSIBLE ; valide ⇒ LU : chaque jour est traité, aucun ne bloque les autres', lecs.map((e) => e.resultat).join() === 'PAS_ENCORE_ATTENDU,LU,INVALIDE,INACCESSIBLE', lecs.map((e) => e.resultat).join());
const tard = await M.lireFichiersMuse({ jours: ['2026-12-11', '2026-12-10'], maintenant: '2026-12-11T17:30:00Z', lire: async (j) => ({ ok: false, jour: j, chemin: `instagram/${j}.md`, motif: 'ABSENT' }) });
verifie('absent après 17 h (jour même) ou la veille ⇒ EN_RETARD, motif consigné', tard.every((e) => e.resultat === 'EN_RETARD' && e.motif === 'ABSENT'), tard.map((e) => e.resultat).join());

console.log('\nC. REGISTRE DES ACTEURS — identité vérifiée ou simple piste');
verifie('champ facultatif « lecture » : lu s’il est présent, sans effet s’il est absent ou mal formé', (() => { const f = (o) => M.parserFichierMuse(fichierDe([pub('LECTURE01', o)])).fichier.publications[0]; return f({}).lecture === undefined && f({ lecture: { support: 'video', legende: { texte: 'x' } } }).lecture.couverture === 'PARTIELLE' && f({ lecture: 'x' }).lecture.couverture === 'INCONNUE'; })());
const idx = M.indexComptes(cas.registre);
verifie('organisme daté (`verifie_le`) et identité établie ⇒ VÉRIFIÉ, lien avec l\'identifiant d\'acteur conservé', idx.get('collectif_test_muse')?.identite_verifiee === true && idx.get('collectif_test_muse')?.acteur_id === 'collectif-test-muse');
verifie('identité « à confirmer » ou sans date de vérification ⇒ PISTE (non vérifié)', idx.get('collectif_non_verifie')?.identite_verifiee === false);
const reg2 = { organismes: [...cas.registre.organismes, { ...cas.registre.organismes[0], id: 'autre-org' }] };
verifie('un même compte déclaré par DEUX organismes ⇒ ambigu, jamais vérifié', M.indexComptes(reg2).get('collectif_test_muse').identite_verifiee === false);
verifie('page marquée `identite_non_demontree` ⇒ non vérifié', (() => { const r = JSON.parse(JSON.stringify(cas.registre)); r.organismes[0].suivi.pages[0].identite_non_demontree = true; return M.indexComptes(r).get('collectif_test_muse').identite_verifiee === false; })());

console.log('\nD. CAS POSITIF (synthétique) — du résumé de Muse à la proposition, avec preuve, rattachement et apport');
const R1 = await run();
const s1 = de(R1, 'TESTMUSE001');
verifie('fichier lu : chemin, commit, blob et sha256 consignés', R1.enregs[0].resultat === 'LU' && R1.enregs[0].commit === COMMIT && /^[0-9a-f]{40}$/.test(R1.enregs[0].blob) && /^[0-9a-f]{64}$/.test(R1.enregs[0].sha256) && R1.enregs[0].chemin === 'instagram/2026-12-10.md');
verifie('signal positif ⇒ PROPOSITION_ENRICHISSEMENT, écrite une fois', s1.destination === 'PROPOSITION_ENRICHISSEMENT' && s1.proposition.issue === 'ECRITE' && R1.ports._propositions.size === 1, `${s1.destination} ${s1.motif}`);
verifie('vérification consignée : original lu (légende seule), permalien retrouvé, auteur confirmé, date confirmée, citation littérale', JSON.stringify(s1.verification) === JSON.stringify({ original_lu: true, portee_lecture: 'legende_seule', permalien_retrouve: true, auteur_confirme: true, date_confirmee: true, ecarte: null, citation_litterale: true }), JSON.stringify(s1.verification));
verifie('rattachement CONFIRMÉ par le texte de l\'original (pas seulement par le résumé de Muse) vers la seule fiche candidate', s1.rattachement.statut === 'CONFIRME' && s1.rattachement.case_id === ID);
const prop = s1.proposition_objet, fait = prop.facts[0];
verifie('proposition ENRICHMENT : aucun changement de statut (NO_CHANGE, statut_propose et transition nuls), revue humaine, moteur et version dédiés', prop.analysis_action === 'ENRICHMENT' && prop.PROPOSED_CHANGE === 'NO_CHANGE' && prop.statut_propose === null && prop.transition === null && prop.REQUIRES_HUMAN_REVIEW === true && prop.engine === 'muse-inbox' && prop.version === 'muse-inbox-0.1.0+reactions' && prop.rattachement === 'OK' && prop.CURRENT_STATE.statut_judiciaire === fiche.statut_judiciaire);
verifie('traçabilité DANS la proposition : fichier, commit, sha256, permalien d\'origine, compte, identifiant d\'acteur, vérification', prop.muse.fichier === 'instagram/2026-12-10.md' && prop.muse.commit === COMMIT && prop.muse.sha256_fichier === R1.enregs[0].sha256 && prop.muse.permalien === 'https://www.instagram.com/p/TESTMUSE001/' && prop.muse.compte === 'collectif_test_muse' && prop.muse.acteur_id === 'collectif-test-muse' && prop.muse.verification.original_lu === true && prop.article_id.startsWith('ART-'));
verifie('fait = PAROLE attribuée (mêmes champs que les paroles de presse), portée établissement, canal « publication d\'acteur », identifiant d\'acteur, date du post', fait.nature === 'parole' && fait.mesure === 'parole_attribuee' && fait.portee === 'établissement' && fait.canal === CANAL_PUBLICATION && fait.parole.acteur_id === 'collectif-test-muse' && fait.event_date === '2026-12-10' && /^Parole attribuée — Collectif Test Muse : « /.test(fait.libelle_public) && fait.realisation === null);
const leg = originaux['https://www.instagram.com/p/TESTMUSE001/'].legende;
verifie('chaque citation est retrouvée MOT POUR MOT dans la légende de l\'original ; hashtags, mentions, liens absents', fait.parole.citations.length >= 1 && fait.parole.citations.every((c) => leg.includes(c.texte) && !/[#@]|https?:/.test(c.texte)));
verifie('le résumé de Muse (repérage) n\'est JAMAIS recopié dans la proposition ni dans le rapport', (() => { const synth = "interpelle la mairie sur les mesures de protection"; return !JSON.stringify(prop).includes(synth) && !JSON.stringify(M.rapportMuse({ enregs: R1.enregs, signaux: R1.signaux })).includes(synth); })());
verifie('« ce que le post apporte » et « ce que la presse documente » dits : la presse est l\'article du Journal Exemple (déjà source), le post une position', /position publique/.test(prop.muse.apport) && /n’établit ni les faits ni une étape judiciaire/.test(prop.muse.apport) && /Journal Exemple/.test(prop.muse.presse) && /réagit à ce que la presse rapporte/.test(prop.muse.presse) && prop.muse.presse_ref.url === fiche.sources[0].url);
const msg = M.messageDecision({ signal: s1, fiche, ctxDest: { publiques: new Set([ID]), holds: new Set(), approuvees: new Set([ID]), cases: new Map([[ID, { commune: fiche.commune, departement: fiche.departement, etablissement: fiche.etablissement }]]), hubs: {}, dossiers: {} } });
verifie('message Telegram (circuit existant) : enrichissement, état inchangé, apport, presse, compte vérifié, permalien, pages si VALIDATE = la FICHE seule', /ENRICHISSEMENT PROPOSÉ/.test(msg) && /état judiciaire inchangé \(mise en examen\)/.test(msg) && /Ce que le post apporte/.test(msg) && /Ce que la presse documente/.test(msg) && /identité vérifiée au registre des acteurs/.test(msg) && msg.includes('https://www.instagram.com/p/TESTMUSE001/') && /• fiche TEST-MUSE-0001/.test(msg) && !/• Hub /.test(msg), msg);
const sansMuse = messageEnrichissement({ etablissement: 'X', commune: 'Y', courant: 'mise en examen', media: 'M', publication_date: '2026-12-01', url: 'https://m.test/a' }, [fait], false, []);
verifie('non-régression : une proposition SANS bloc Muse (parole de presse) n\'affiche ni « apport » ni « compte »', !/Ce que le post apporte|Compte :/.test(sansMuse));
verifie('chaîne Telegram : le fait passe `faitsStructures` et `planReactions` (nouveau, non connu) comme une parole de presse', faitsStructures(prop.facts).length === 1 && planReactions(faitsStructures(prop.facts), []).neufs.length === 1);

console.log('\nE. RENDU AVANT / APRÈS GO SIMULÉ — même projection que la production');
const ctxDest = { publiques: new Set([ID]), holds: new Set(), approuvees: new Set([ID]), cases: new Map([[ID, { commune: fiche.commune, departement: fiche.departement, etablissement: fiche.etablissement }]]), hubs: {}, dossiers: {} };
const avant = await M.projeter({ fiche, valides: [], ctxDest });
const apres = await M.projeter({ fiche, valides: [{ fait, article: s1.article }], ctxDest });
const rendu = M.rendreParoles(apres).join('\n');
verifie('AVANT : aucune prise de parole sur la fiche', avant.length === 0 && /aucune prise de parole validée/.test(M.rendreParoles(avant)[0]));
verifie('APRÈS (ACCEPT simulé) : une carte sur la FICHE (acteur, date, citations, source = le post)', apres.length === 1 && apres[0].destinations.fiche === ID && apres[0].destinations.hubs.length === 0 && /Collectif Test Muse/.test(rendu) && /10 décembre 2026/.test(rendu) && /Source : Collectif Test Muse \(Instagram\)/.test(rendu) && rendu.includes('https://www.instagram.com/p/TESTMUSE001/'), rendu);
verifie('le nom de l\'organisation vérifiée n\'est PAS anonymisé à la publication (identifiant d\'acteur) ; il l\'était sans lui', apres[0].parole.acteur === 'Collectif Test Muse' && apres[0].parole.acteur_id === 'collectif-test-muse' && designerLocuteur({ acteur: 'Collectif Test Muse' }).acteur !== 'Collectif Test Muse' && designerLocuteur({ acteur: 'Collectif Test Muse', verifie: true }).acteur === 'Collectif Test Muse' && defautsLocuteur('Collectif Test Muse', '', { verifie: true }).length === 0);
verifie('la mention de canal est exacte : « publié par son auteur », jamais « rapporté par le média »', /Publié par son auteur/.test(rendu) && !/Rapporté par le média/.test(rendu));
verifie('le statut judiciaire de la fiche n\'est pas touché (aucune projection ne le modifie) et la proposition ne porte aucun événement de chronologie', fiche.statut_judiciaire === 'mise en examen' && prop.NEW_EVIDENCE.events.length === 0 && prop.EVENT_DATE === null);
const dHub = destinationsDe({ case_id: 'T-P11', nature: 'parole', portee: 'établissement', canal: CANAL_PUBLICATION }, { publiques: new Set(['T-P11']), holds: new Set(), approuvees: new Set(['T-P11']), cases: new Map([['T-P11', { commune: 'Paris 11e', departement: 'Paris', etablissement: 'École test' }]]), hubs: { 'paris-11e': { publie: true, groupes: ['Familles et associations'] } }, dossiers: {} });
verifie('même avec un Hub publié sur le territoire : la publication d\'un acteur va à la FICHE seule (Hubs hors lot : leur texte dit « propos rapportés par le média »)', dHub.fiche === 'T-P11' && dHub.hubs.length === 0);
verifie('le canal traverse la matière projetée (`canal`), pour que le front dise « publié par son auteur »', apres[0].canal === CANAL_PUBLICATION);

console.log('\nF. RECETTE — chaque cas motivé');
const parLien = Object.fromEntries(R1.signaux.map((s) => [s.permalien.split('/').filter(Boolean).pop(), s]));
verifie('simple repartage d\'un article DÉJÀ source de la fiche ⇒ REPARTAGE_ARTICLE_DEJA_SOURCE : une seule source, aucune proposition, aucune lecture de l\'original', parLien.TESTMUSE002.destination === 'REPARTAGE_ARTICLE_DEJA_SOURCE' && !parLien.TESTMUSE002.verification.original_lu, parLien.TESTMUSE002.destination);
verifie('repartage d\'un article que la fiche ne porte pas ⇒ à examiner par la veille de presse, aucune parole', (await run({ texte: fichierDe([pub('REPART001', { provenance: 'repartage', source_primaire_url: 'https://autre-journal.test/article' })]) })).signaux[0].destination === 'REPARTAGE_ARTICLE_A_EXAMINER');
verifie('original INACCESSIBLE ⇒ ORIGINAL_INACCESSIBLE : aucune proposition, NON mémorisé (relu au cycle suivant)', parLien.TESTMUSE003.destination === 'ORIGINAL_INACCESSIBLE' && parLien.TESTMUSE003.memoire === undefined);
verifie('compte NON VÉRIFIÉ ⇒ piste consignée, aucune proposition, original jamais lu', parLien.TESTMUSE004.destination === 'PISTE_COMPTE_NON_VERIFIE' && parLien.TESTMUSE004.identite_compte === 'NON_VERIFIEE' && !parLien.TESTMUSE004.verification.original_lu && parLien.TESTMUSE004.memoire === undefined);
verifie('annonce sans affaire (pétition nationale) ⇒ aucune candidate, aucun rattachement forcé, aucune proposition ; au plus une PISTE thématique à qualifier', (['POSITION_GENERALE', 'ANNONCE_TRANSVERSALE_A_EXAMINER'].includes(parLien.TESTMUSE005.destination) || (parLien.TESTMUSE005.destination === 'PISTE_A_QUALIFIER' && parLien.TESTMUSE005.piste?.destination === 'THEMATIQUE')) && parLien.TESTMUSE005.rattachement.case_id === null && R1.ports._propositions.size === 1);
verifie('permalien invalide dans le fichier ⇒ rejeté et consigné ; le reste traité', R1.enregs[0].rejetees.length === 1 && R1.signaux.length === 5);
const pasInstagram = await run({ texte: fichierDe([pub('TESTMUSE001', { permalien: 'https://exemple.invalid/p/TESTMUSE001/' })]) });
verifie('permalien hors instagram.com ⇒ aucun signal (jamais d\'adresse arbitraire suivie)', pasInstagram.signaux.length === 0);

console.log('\nG. REJEU — même contenu relu, jamais de seconde proposition');
const magasin = R1.ports._propositions;
const memoire = memoireFichier('sans-memoire.json', { lectureSeule: true });
const rm1 = await run({ memoire, magasin: new Map() });
const rm2 = await run({ memoire, ports: mkPorts({ memoire, magasin: rm1.ports._propositions }) });
verifie('même mémoire documentaire : tout signal définitif est reconnu par son permalien (DEJA_TRAITE), 0 proposition nouvelle', rm2.signaux.filter((s) => ['p/TESTMUSE001', 'p/TESTMUSE002', 'p/TESTMUSE005'].some((k) => s.permalien.endsWith(`${k.split('/')[1]}/`))).every((s) => s.destination === 'DEJA_TRAITE') && rm2.ports._propositions.size === 1, rm2.signaux.map((s) => s.destination).join());
verifie('même contenu relu : commit, blob et sha256 identiques', rm1.enregs[0].commit === rm2.enregs[0].commit && rm1.enregs[0].blob === rm2.enregs[0].blob && rm1.enregs[0].sha256 === rm2.enregs[0].sha256);
const rm3 = await run({ memoire: memoireFichier('sans-memoire.json', { lectureSeule: true }), ports: mkPorts({ memoire: memoireFichier('sans-memoire.json', { lectureSeule: true }), magasin: rm1.ports._propositions }) });
verifie('mémoire PERDUE, propositions conservées : la même parole est reconnue (DEJA_CONNU), toujours UNE seule proposition', de(rm3, 'TESTMUSE001').destination === 'DEJA_CONNU' && rm3.ports._propositions.size === 1);
const direct = await rm1.ports.ecrireProposition({ ...prop });
verifie('écriture directe de la MÊME proposition : idempotente (clé affaire·article·empreinte·version) ⇒ deja_presente', direct.deja_presente === true && rm1.ports._propositions.size === 1);
verifie('la mémoire documentaire utilise la clé du pilote Instagram (« suivie|permalien ») : un permalien n\'est jamais traité deux fois, quel que soit le canal', (() => { const m = memoireFichier('sans-memoire.json', { lectureSeule: true }); return rm1.signaux.length > 0 && memoire.get(cleDocument('https://www.instagram.com/p/TESTMUSE001/'))?.fetch_status === 'OK' && /\/MUSE:PROPOSITION_ENRICHISSEMENT$/.test(memoire.get(cleDocument('https://www.instagram.com/p/TESTMUSE001/')).resolution_method) && m.get('x') === null; })());
verifie('le titre mémorisé ne reprend jamais le résumé de Muse (compte + jour seulement)', memoire.tous().every((r) => /^Publication de @[a-z_]+ du \d{4}-\d{2}-\d{2}$/.test(r.titre)), memoire.tous().map((r) => r.titre).join('|'));

console.log('\nH. GARDES — refus motivés');
const dry = await run({ ...{}, texte: brut, ports: mkPorts({ magasin: new Map() }), dry: true });
verifie('dry-run : la proposition est PRÉPARÉE (A_ECRIRE) mais rien n\'est écrit ni mémorisé', de(dry, 'TESTMUSE001').proposition.issue.startsWith('A_ECRIRE') && dry.ports._propositions.size === 0 && M.rapportMuse({ enregs: dry.enregs, signaux: dry.signaux, dry: true }).propositions_a_ecrire === 1);
verifie('fiche sous HOLD ⇒ HOLD, aucune proposition', (await un('HOLD00001', LEG_OK, { run: { holds: new Set([ID]) } })).signaux[0].destination === 'HOLD');
verifie('fiche NON publique ⇒ FICHE_NON_PUBLIQUE, aucune proposition', (await un('NONPUB001', LEG_OK, { run: { publiques: new Set() } })).signaux[0].destination === 'FICHE_NON_PUBLIQUE');
verifie('original publié un AUTRE jour que celui annoncé par Muse ⇒ ORIGINAL_DIVERGENT, rien retenu', (await un('DATE00001', LEG_OK, { orig: { publie_le: '2026-12-08T09:12:00+0000' } })).signaux[0].destination === 'ORIGINAL_DIVERGENT');
verifie('original d\'un AUTRE auteur ⇒ ORIGINAL_DIVERGENT', (await un('AUTEUR0001', LEG_OK, { orig: { auteur: 'quelquun_dautre' } })).signaux[0].destination === 'ORIGINAL_DIVERGENT');
verifie('témoignage anonyme sensible ⇒ ECARTE_TEMOIGNAGE, texte ni lu ni conservé', (await un('TEMOIG001', `Témoignage — « Mon fils m'a raconté ce qui s'est passé à l'école maternelle Les Glycines à Ville-Exemple. »`)).signaux[0].destination === 'ECARTE_TEMOIGNAGE');
verifie('l\'original ne rattache PAS l\'affaire (légende générale) ⇒ RATTACHEMENT_NON_CONFIRME : le résumé de Muse ne suffit pas', (await un('GENERAL001', 'Notre collectif demande plus de moyens pour la protection des enfants dans les accueils périscolaires et une formation de tous les animateurs.')).signaux[0].destination === 'RATTACHEMENT_NON_CONFIRME');
const nom = await un('NOMINI0001', "Après la mise en examen d'un animateur périscolaire de l'école maternelle Les Glycines à Ville-Exemple, Jean D. a été entendu par les enquêteurs. Notre collectif demande à la mairie de Ville-Exemple de rendre publiques les mesures prises pour la protection des enfants accueillis.");
verifie('phrase désignant une personne (prénom + initiale) ⇒ jamais citée : aucune parole', nom.signaux[0].destination === 'SANS_PAROLE_ORIGINALE' && !JSON.stringify(nom.signaux[0]).includes('Jean D.'), nom.signaux[0].destination);
const nombre = await un('NOMBRE0001', "Après la mise en examen d'un animateur périscolaire de l'école maternelle Les Glycines à Ville-Exemple, trois enfants auraient été concernés selon nos informations. Notre collectif demande à la mairie de Ville-Exemple de rendre publiques les mesures prises pour la protection des enfants accueillis.");
verifie('phrase donnant un nombre d\'enfants ⇒ jamais citée', nombre.signaux[0].destination === 'SANS_PAROLE_ORIGINALE' && !JSON.stringify(nombre.signaux[0].fait ?? {}).includes('trois enfants'));
const relais = await un('RELAIS0001', "Selon Journal Exemple, un animateur périscolaire de l'école maternelle Les Glycines à Ville-Exemple a été mis en examen, ce qui confirme les informations publiées ce matin. Retrouvez l'article en lien dans la bio.");
verifie('le post ne dit rien de plus que l\'article de presse relayé ⇒ aucune parole à relayer', relais.signaux[0].destination === 'SANS_PAROLE_ORIGINALE', relais.signaux[0].destination);
const dbl = await run({ texte: fichierDe([pub('DOUBLE0001'), pub('DOUBLE0002')]), originaux: { ...orig('DOUBLE0001', LEG_OK), ...orig('DOUBLE0002', LEG_OK) } });
verifie('le MÊME propos publié sous deux permaliens dans un cycle ⇒ UNE proposition (le second est reconnu, pas reproposé)', dbl.signaux.filter((s) => s.destination === 'PROPOSITION_ENRICHISSEMENT').length === 1 && ['DEJA_CONNU', 'DOUBLON_APPORT'].includes(dbl.signaux[1].destination) && dbl.ports._propositions.size === 1, dbl.signaux.map((s) => s.destination).join());
const dblDry = await run({ texte: fichierDe([pub('DOUBLE0003'), pub('DOUBLE0004')]), originaux: { ...orig('DOUBLE0003', LEG_OK), ...orig('DOUBLE0004', LEG_OK) }, dry: true, ports: mkPorts({ originaux: { ...orig('DOUBLE0003', LEG_OK), ...orig('DOUBLE0004', LEG_OK) } }) });
verifie('idem en dry-run (rien écrit) : le second est écarté comme doublon d\'apport du cycle', dblDry.signaux[1].destination === 'DOUBLON_APPORT', dblDry.signaux[1].destination);
const dejaFait = await un('DEJAFAIT01', LEG_OK, { run: { faits: { [ID]: [{ libelle_public: fait.libelle_public.replace(/« .* »/, '') }] } } });
verifie('parole déjà validée ou en file (même libellé) ⇒ DEJA_CONNU', (await run({ ports: mkPorts({ faits: { [ID]: [{ libelle_public: fait.libelle_public }] } }), texte: fichierDe([pub('TESTMUSE001')]), originaux }).then((r) => r.signaux[0].destination)) === 'DEJA_CONNU' && dejaFait.signaux.length === 1);
const autre = await run({ ports: mkPorts({ autres: [{ case_id: ID, article_id: s1.article.article_id, engine: 'sources-suivies' }] }), texte: fichierDe([pub('TESTMUSE001')]), originaux });
verifie('le même post déjà proposé par la veille des sources suivies ⇒ aucune seconde demande de décision', autre.signaux[0].destination === 'DEJA_PROPOSE_PAR_LA_VEILLE_DES_SOURCES');
const boum = await run({ texte: fichierDe([pub('BOUM000001'), pub('TESTMUSE005', { synthese: 'Le Collectif Test Muse annonce une pétition nationale.', etablissement: null, commune: null })]), ports: { ...mkPorts(), lireOriginal: async () => { throw new Error('boum'); } } });
verifie('une erreur sur UNE publication est consignée (ERREUR_TRAITEMENT, sans message) ; les autres sont traitées', boum.signaux[0].destination === 'ERREUR_TRAITEMENT' && !/boum/.test(JSON.stringify(boum.signaux[0])) && boum.signaux.length === 2 && boum.signaux[1].destination !== 'ERREUR_TRAITEMENT', boum.signaux.map((s) => s.destination).join());
verifie('le rapport ne contient ni jeton, ni texte de légende, ni résumé : chemin, commit, sha256, permalien, vérification, rattachement, motif', (() => { const j = JSON.stringify(M.rapportMuse({ enregs: R1.enregs, signaux: R1.signaux })); return !j.includes(JETON) && !j.includes('transmis sans délai') && !j.includes('Le Collectif Test Muse réagit') && j.includes('instagram/2026-12-10.md') && j.includes(COMMIT) && j.includes('TESTMUSE001'); })());

console.log('\nJ. COLLECTE PARTIELLE — mêmes contrôles qu\'une collecte « ok » ; statut et motifs conservés au rapport');
const extraPartiel = { comptes_consultes: ['collectif_test_muse', 'compte_b'], comptes_inaccessibles: ['compte_prive', { compte: 'compte_bloque' }], erreurs: [{ code: 'LIMITE_DEBIT', compte: 'compte_prive' }, 'DELAI_DEPASSE'] };
const memP = memoireFichier('sans-memoire.json', { lectureSeule: true }), magP = new Map();
const rp = await run({ texte: fichierDe([pub('PARTIEL01'), pub('BADPARTI1', { provenance: 'inventee' })], 'partiel', extraPartiel), originaux: orig('PARTIEL01', LEG_OK), ports: mkPorts({ memoire: memP, magasin: magP, originaux: orig('PARTIEL01', LEG_OK) }) });
const ok1 = await run({ texte: fichierDe([pub('PARTIEL01')], 'ok'), originaux: orig('PARTIEL01', LEG_OK) });
const sp = de(rp, 'PARTIEL01'), so = de(ok1, 'PARTIEL01');
verifie('collecte partielle : la publication valide est LUE et passe les mêmes contrôles ⇒ même issue, mêmes vérifications et même rattachement que « ok »', rp.enregs[0].resultat === 'LU' && sp.destination === 'PROPOSITION_ENRICHISSEMENT' && so.destination === sp.destination && JSON.stringify(sp.verification) === JSON.stringify(so.verification) && JSON.stringify(sp.rattachement) === JSON.stringify(so.rattachement), `${sp.destination}`);
verifie('UNE seule proposition ENRICHMENT, sans changement de statut, qui garde le permalien d\'origine et la référence du fichier partiel', magP.size === 1 && sp.proposition_objet.PROPOSED_CHANGE === 'NO_CHANGE' && sp.proposition_objet.muse.permalien === 'https://www.instagram.com/p/PARTIEL01/' && sp.proposition_objet.muse.fichier === 'instagram/2026-12-10.md' && sp.proposition_objet.muse.commit === COMMIT);
const rapP = M.rapportMuse({ enregs: rp.enregs, signaux: rp.signaux });
verifie('le rapport CONSERVE le statut « partiel », les comptes consultés / inaccessibles et les motifs d\'erreur (codes), sans texte libre', rapP.fichiers[0].statut_collecte === 'partiel' && rapP.fichiers[0].comptes_consultes === 2 && rapP.fichiers[0].comptes_inaccessibles === 2 && JSON.stringify(rapP.fichiers[0].comptes_inaccessibles_liste) === '["compte_prive","compte_bloque"]' && JSON.stringify(rapP.fichiers[0].erreurs_collecte) === '["LIMITE_DEBIT","DELAI_DEPASSE"]', JSON.stringify(rapP.fichiers[0]));
verifie('une publication invalide d\'un fichier partiel est écartée SEULE et consignée ; la valide est traitée', rp.enregs[0].rejetees.length === 1 && rp.enregs[0].rejetees[0].motif === 'PROVENANCE_INCONNUE' && rp.signaux.length === 1);
verifie('une erreur de collecte non codée (texte libre) n\'est jamais recopiée au rapport', (() => { const r = M.parserFichierMuse(fichierDe([pub('PARTIEL02')], 'partiel', { erreurs: [{ motif: 'le compte @prive a écrit : bonjour à tous' }] })); return r.ok && JSON.stringify(r.fichier.erreurs_collecte) === '["ERREUR_NON_CODEE"]'; })());
const rpA = await run({ texte: fichierDe([pub('PARTIEL01')], 'partiel', extraPartiel), ports: mkPorts({ memoire: memP, magasin: magP, originaux: orig('PARTIEL01', LEG_OK) }) });
verifie('REJEU du fichier partiel (même mémoire) : DEJA_TRAITE, aucune seconde proposition', rpA.signaux[0].destination === 'DEJA_TRAITE' && magP.size === 1, rpA.signaux[0].destination);
const rpB = await run({ texte: fichierDe([pub('PARTIEL01')], 'partiel', extraPartiel), ports: mkPorts({ memoire: memoireFichier('sans-memoire.json', { lectureSeule: true }), magasin: magP, originaux: orig('PARTIEL01', LEG_OK) }) });
verifie('REJEU mémoire PERDUE : la même parole est reconnue (DEJA_CONNU), toujours UNE seule proposition', rpB.signaux[0].destination === 'DEJA_CONNU' && magP.size === 1, rpB.signaux[0].destination);
const mixte = await M.lireFichiersMuse({ jours: ['2026-12-10', '2026-12-09'], maintenant: MAINT, lire: async (j) => M.lireFichierLocal(j === '2026-12-10' ? '```json\n{"version":1,"collecte_le":"2026-12-10T15:00:00Z","statut":"partiel","comptes_inaccessibles":["a"]\n```' : fichierDe([pub('PARTIEL03')], 'partiel'), `instagram/${j}.md`, COMMIT) });
verifie('fichier « partiel » MALFORMÉ ⇒ INVALIDE avec un code, sans bloquer le jour suivant (collecte partielle valide lue)', mixte.map((e) => e.resultat).join() === 'INVALIDE,LU' && /^FICHIER_INVALIDE:/.test(mixte[0].motif), mixte.map((e) => `${e.resultat}:${e.motif}`).join());
verifie('collecte « erreur » ou statut inconnu reste refusée (seuls « ok » et « partiel » sont lus)', M.parserFichierMuse(fichierDe([pub('PARTIEL04')], 'erreur')).ok === false && M.parserFichierMuse(fichierDe([pub('PARTIEL04')], 'vide')).ok === false);

console.log('\nK. CORRECTIONS — convention : MÊME permalien, dépôt ultérieur, `synthese` commençant par « Correction : » (schéma v1 strict) : visibles au rapport, jamais automatiques');
const memK = memoireFichier('sans-memoire.json', { lectureSeule: true }), magK = new Map();
const portsK = () => mkPorts({ memoire: memK, magasin: magK, originaux: orig('CORRIGE001', LEG_OK) });
const k0 = await run({ texte: fichierDe([pub('CORRIGE001')]), ports: portsK() });
const tailleMemoire = memK.tous().length, avantProp = JSON.stringify([...magK.values()]);
verifie('(préalable) le post d\'origine est traité : UNE proposition, permalien mémorisé', k0.signaux[0].destination === 'PROPOSITION_ENRICHISSEMENT' && magK.size === 1 && tailleMemoire === 1);
const SECRET_CORR = 'rectification confidentielle du résumé par Muse';
const corrPub = pub('CORRIGE001', { synthese: `Correction : ${SECRET_CORR}` });
const fichierCorr = fichierDe([corrPub], 'ok');
verifie('(schéma) le fichier de correction est un fichier v1 VALIDE : aucun champ ajouté, mêmes clés que toute publication', (() => { const r = M.parserFichierMuse(fichierCorr); const cles = Object.keys(JSON.parse(fichierCorr.match(/```json\n([\s\S]*?)\n```/)[1]).publications[0]).sort().join(); return r.ok && r.rejetees.length === 0 && cles === Object.keys(JSON.parse(fichierDe([pub('CORRIGE001')]).match(/```json\n([\s\S]*?)\n```/)[1]).publications[0]).sort().join(); })());
const k1 = await run({ texte: fichierCorr, jour: '2026-12-11', ports: portsK() });
verifie('même permalien dans un dépôt ultérieur + synthese « Correction : … » ⇒ CORRECTION_A_REEXAMINER, avec la référence du nouveau dépôt (chemin, commit, sha256)', k1.signaux.length === 1 && k1.signaux[0].destination === 'CORRECTION_A_REEXAMINER' && k1.signaux[0].permalien === 'https://www.instagram.com/p/CORRIGE001/' && k1.signaux[0].correction.permalien_deja_traite === true && k1.signaux[0].fichier.chemin === 'instagram/2026-12-11.md' && /^[0-9a-f]{40}$/.test(k1.signaux[0].fichier.commit) && /^[0-9a-f]{64}$/.test(k1.signaux[0].fichier.sha256), JSON.stringify(k1.signaux[0]));
const rapK = M.rapportMuse({ enregs: k1.enregs, signaux: k1.signaux });
verifie('le rapport existant la compte (`corrections_a_reexaminer`), la porte par fichier, et ne recopie PAS le texte de Muse', rapK.corrections_a_reexaminer === 1 && rapK.fichiers[0].corrections === 1 && rapK.par_destination.CORRECTION_A_REEXAMINER === 1 && !JSON.stringify(rapK).includes(SECRET_CORR));
verifie('AUCUNE proposition nouvelle, AUCUNE écriture en mémoire, la proposition d\'origine est intacte (ni versionnement, ni mise à jour, ni réécriture de l\'archive)', magK.size === 1 && memK.tous().length === tailleMemoire && JSON.stringify([...magK.values()]) === avantProp && k1.signaux.every((s) => !s.proposition && !s.memoire));
const k4 = await run({ texte: fichierDe([pub('CORRIGE001', { synthese: 'Texte du résumé entièrement reformulé par Muse : le collectif réagit à une affaire à l\'école maternelle Les Glycines à Ville-Exemple.' })]), jour: '2026-12-12', ports: portsK() });
verifie('REJEU ORDINAIRE (même permalien, synthese sans le préfixe, même reformulée) ⇒ DEJA_TRAITE, aucune alerte, aucune proposition', k4.signaux.length === 1 && k4.signaux[0].destination === 'DEJA_TRAITE' && M.rapportMuse({ enregs: k4.enregs, signaux: k4.signaux }).corrections_a_reexaminer === 0 && magK.size === 1);
const k4b = await run({ texte: fichierDe([pub('CORRIGE001', { synthese: 'Le mot Correction : au milieu d\'une synthèse, ou correction : en minuscules, ne signale rien.' })]), jour: '2026-12-12', ports: portsK() });
verifie('la convention est stricte : le préfixe doit être exactement « Correction : » en tête de synthese (ailleurs ou autre casse ⇒ publication ordinaire, DEJA_TRAITE)', k4b.signaux.length === 1 && k4b.signaux[0].destination === 'DEJA_TRAITE' && M.parserFichierMuse(fichierDe([pub('CORRIGE001', { synthese: 'correction : x' })])).fichier.corrections.length === 0);
const k5 = await run({ texte: fichierDe([pub('INCONNU0001', { synthese: 'Correction : sur un post jamais traité.' })]), jour: '2026-12-12', ports: portsK() });
verifie('correction d\'un permalien JAMAIS traité ⇒ CORRECTION_PERMALIEN_NON_TRAITE : consignée, rien proposé', k5.signaux[0].destination === 'CORRECTION_PERMALIEN_NON_TRAITE' && k5.signaux[0].correction.permalien_deja_traite === false && magK.size === 1);
const k6 = M.parserFichierMuse(fichierDe([pub('CORRIGE004', { synthese: 'Correction : ok', permalien: 'https://exemple.invalid/p/ABCDEFG/' }), pub('BONNE00001')]));
verifie('une correction qui n\'est pas une publication v1 valide (permalien hors instagram.com) est rejetée SEULE ; les autres publications sont lues', k6.ok && k6.rejetees.length === 1 && k6.rejetees[0].motif === 'PERMALIEN_INVALIDE' && k6.fichier.publications.length === 1 && k6.fichier.corrections.length === 0, JSON.stringify(k6.rejetees));
const k7 = await run({ texte: fichierCorr, jour: '2026-12-11', ports: portsK() });
verifie('REJEU du dépôt contenant la correction : même résultat, toujours visible, toujours sans effet, même empreinte', k7.signaux.length === 1 && k7.signaux[0].destination === 'CORRECTION_A_REEXAMINER' && magK.size === 1 && memK.tous().length === tailleMemoire && k7.enregs[0].sha256 === k1.enregs[0].sha256);
verifie('les trois formes précédentes (`correction_de`, `correction: true`, `erreurs[].type`) ne sont plus reconnues : publication ordinaire (DEJA_TRAITE) ou motif de collecte', (await run({ texte: fichierDe([pub('CORRIGE001', { correction_de: 'https://www.instagram.com/p/CORRIGE001/' })]), jour: '2026-12-12', ports: portsK() })).signaux[0].destination === 'DEJA_TRAITE' && (await run({ texte: fichierDe([pub('CORRIGE001', { correction: true })]), jour: '2026-12-12', ports: portsK() })).signaux[0].destination === 'DEJA_TRAITE' && (await run({ texte: fichierDe([], 'ok', { erreurs: [{ type: 'correction', permalien: 'https://www.instagram.com/p/CORRIGE001/' }] }), jour: '2026-12-12', ports: portsK() })).signaux.length === 0);
verifie('traçabilité de TOUTE proposition : permalien d\'origine, fichier, commit, sha256 du fichier ; l\'article de la proposition porte aussi le permalien', [...magK.values(), ...R1.ports._propositions.values(), ...magP.values()].every((x) => /^https:\/\/www\.instagram\.com\/(p|reel)\//.test(x.muse.permalien) && x.muse.fichier === 'instagram/2026-12-10.md' && /^[0-9a-f]{40}$/.test(x.muse.commit) && /^[0-9a-f]{64}$/.test(x.muse.sha256_fichier)) && k0.signaux[0].article.url === k0.signaux[0].permalien);

console.log('\nL. ACTIVATION — dans le seul cycle quotidien, secret dédié, jamais ailleurs');
const wf = existsSync(new URL('../../.github/workflows/', import.meta.url)) ? readdirSync(new URL('../../.github/workflows/', import.meta.url)).filter((f) => /\.ya?ml$/.test(f)) : [];
const wfTxt = Object.fromEntries(wf.map((f) => [f, readFileSync(new URL(`../../.github/workflows/${f}`, import.meta.url), 'utf8')]));
verifie('seul sny-cycle.yml passe `--muse-inbox` (aucun `--muse-fichier` en CI) et lit SNY_MUSE_INBOX_TOKEN depuis les secrets, dans la seule étape B', wf.length > 0 && Object.entries(wfTxt).every(([f, t]) => f === 'sny-cycle.yml' || !/muse-inbox|muse-fichier|SNY_MUSE_INBOX_TOKEN/.test(t)) && !/muse-fichier/.test(wfTxt['sny-cycle.yml'] ?? '') && (wfTxt['sny-cycle.yml'] ?? '').match(/SNY_MUSE_INBOX_TOKEN: \$\{\{ secrets\.SNY_MUSE_INBOX_TOKEN \}\}/g)?.length === 1 && /maintenance-cycle\.mjs[^\n]*--muse-inbox --muse-jours 14/.test(wfTxt['sny-cycle.yml'] ?? ''), `${wf.length} workflow(s)`);
const cycle = readFileSync(new URL('../maintenance-cycle.mjs', import.meta.url), 'utf8');
verifie('rattrapage UNIQUE depuis le 11/12 : option passée par sny-cycle, fenêtre bornée à 31 jours, consigné seulement sans incident technique (rattrapageConsignable), puis fenêtre nominale', /--muse-depuis 2026-12-11/.test(wfTxt['sny-cycle.yml'] ?? '') && /muse:rattrapage:/.test(cycle) && /Math\.min\(31, ecart\)/.test(cycle) && /museRattrapage && M\.rattrapageConsignable\(R\.etat\)/.test(cycle) && !/R\.etat !== 'DEFAUT_RACCORDEMENT'/.test(cycle));
{
  // Durabilité des signaux remis à la veille : la mémoire des permaliens (et la clôture du rattrapage) n'est écrite qu'APRÈS la boucle par affaire qui les instruit.
  const iEcrire = cycle.indexOf('await memoire.ecrire()', cycle.indexOf('async function etapeMuseInbox'));
  const iFinMuse = cycle.indexOf('finMuse = async () =>'), iBoucle = cycle.indexOf('for (const r of rapport.results) {'), iAppel = cycle.indexOf('if (finMuse) await finMuse();');
  verifie('durabilité : mémoire Muse et clôture du rattrapage écrites dans finMuse, appelée APRÈS la boucle par affaire (cycle interrompu ⇒ rien de mémorisé, tout relu) ; rien en --case ni en dry-run', iEcrire > iFinMuse && iFinMuse > 0 && iBoucle > 0 && iAppel > iBoucle && /if \(DRY \|\| ONLY\) return;/.test(cycle) && (cycle.match(/memoire\.ecrire\(\)/g) || []).length === 2, `${iFinMuse} ${iEcrire} ${iBoucle} ${iAppel}`);
}
verifie('dans le cycle : l\'étape exige `--muse-inbox`, est enveloppée (une panne ne l\'arrête pas) et n\'imprime en CI ni résumé, ni légende, ni compte', /const MUSE_INBOX = A\.includes\('--muse-inbox'\)/.test(cycle) && /if \(MUSE_INBOX\) \{\s*try \{ await etapeMuseInbox\(\); \}\s*catch/.test(cycle) && !/console\.log\([^)]*synthese/.test(cycle));

console.log('\nM. RACCORDEMENT 23/12 — pistes, veille, provenance, garde de commune');
{
  const r = M.parserFichierMuse(fichierDe([pub('REPRISE01', { provenance: 'reprise' })]));
  verifie('provenance « reprise » (forme réelle de Muse) lue comme « repartage », plus jamais rejetée', r.ok && r.fichier.publications.length === 1 && r.fichier.publications[0].provenance === 'repartage' && r.rejetees.length === 0, JSON.stringify(r.rejetees));
  verifie('garde de commune : Paris 15e ≠ Liévin ; Paris ~ Paris 15e ; commune absente ⇒ pas de filtre', !M.communeCompatible('Paris 15e', 'Liévin') && M.communeCompatible('Paris 15e', 'Paris') && M.communeCompatible(null, 'Liévin') && M.communeCompatible('Paris 15e', null));
  // acte judiciaire sur une affaire publiée ⇒ question remise à la veille de l'affaire (preuve de presse exigée en aval), jamais une publication
  const v = await run({ texte: fichierDe([pub('VEILLE001', { compte_auteur: 'compte_hors_registre', synthese: "Un compte relaie l'appel interjeté après la mise en examen d'un animateur de l'école maternelle Les Glycines, à Ville-Exemple." })]), originaux: {} });
  const sv = de(v, 'VEILLE001');
  verifie('compte hors registre + acte judiciaire sur une affaire publiée ⇒ signal remis à la veille de CETTE affaire, aucune proposition', v.ports._veille.length >= 1 && v.ports._veille.every((x) => x.case_id === ID && x.url.endsWith('/VEILLE001/')) && v.ports._propositions.size === 0, `${sv?.destination} ${JSON.stringify(v.ports._veille)}`);
  // faux rattachement observé en rejeu réel (« violences volontaires » ≠ établissement « Volontaires ») : la garde de commune l'écarte
  const ficheV = { ...fiche, case_id: 'TEST-VOLONTAIRES', etablissement: 'École des Volontaires', commune: 'Paris 15e' };
  const fv = await run({ fiches: [fiche, ficheV], publiques: new Set([ID, 'TEST-VOLONTAIRES']), texte: fichierDe([pub('RIAUMONT1', { compte_auteur: 'compte_hors_registre', synthese: "Un ancien élève d'un internat de Liévin dénonce des violences volontaires ; une plainte a été déposée.", etablissement: 'Internat Exemple', commune: 'Liévin' })]), originaux: {} });
  const sf = de(fv, 'RIAUMONT1');
  verifie('« violences volontaires » à Liévin n\'est JAMAIS rattaché à une fiche « Volontaires » de Paris 15e', fv.ports._veille.every((x) => x.case_id !== 'TEST-VOLONTAIRES') && (sf.rattachement?.case_id ?? null) === null && fv.ports._propositions.size === 0, `${sf.destination} ${JSON.stringify(sf.rattachement)} ${JSON.stringify([...fv.ports._pistes.values()].map((p) => p.motif))}`);
  // mesure institutionnelle sans affaire ⇒ piste (jamais publiée, jamais proposée), idempotente
  const mi = () => fichierDe([pub('MESURE001', { synthese: "La mairie de Ville-Exemple annonce un audit de tous les accueils périscolaires et une formation annuelle des animateurs.", etablissement: null, commune: 'Ville-Exemple' })]);
  const ports = mkPorts({ originaux: {} });
  const m1 = await run({ texte: mi(), ports });
  const m2 = await run({ texte: mi(), ports });
  const p1 = [...ports._pistes.values()];
  verifie('mesure institutionnelle (mairie + audit) ⇒ PISTE_A_QUALIFIER « MESURE_INSTITUTIONNELLE », aucune proposition', de(m1, 'MESURE001').destination === 'PISTE_A_QUALIFIER' && p1.length === 1 && p1[0].motif === 'MESURE_INSTITUTIONNELLE' && p1[0].emetteur.includes('repéré par Muse') && ports._propositions.size === 0, `${de(m1, 'MESURE001').destination} ${JSON.stringify(p1.map((p) => p.motif))}`);
  // faux négatif du dépôt du 25/12 : acte judiciaire sur un animateur sans mot « violences » ⇒ dans le thème (le dépôt réel, qui porte une demande publique, devient une piste), jamais HORS_PERIMETRE
  const an = await run({ texte: fichierDe([pub('ANIMLIB1', { synthese: "Selon le collectif, un deuxième animateur a été remis en liberté sous bracelet électronique ; trois écoles sont concernées ; le collectif demande des garanties concrètes et des actes au plus haut sommet de l'État.", etablissement: null, commune: null })]), originaux: {} });
  verifie('animateur remis en liberté (aucun terme « violences ») ⇒ dans le thème (jamais HORS_PERIMETRE), aucune proposition', ['PISTE_A_QUALIFIER', 'POSITION_GENERALE'].includes(de(an, 'ANIMLIB1').destination) && an.ports._propositions.size === 0, de(an, 'ANIMLIB1').destination);
  // Position générale : le moteur éditorial peut la retenir comme piste, seulement si le port est fourni et répond oui (filière active).
  const posi = () => ({ texte: fichierDe([pub('POSGEN01', { synthese: "L'association estime que la protection des enfants à l'école doit devenir une priorité nationale.", etablissement: null, commune: null })]), originaux: {} });
  const avec = async (rep) => { const ports = mkPorts({ originaux: {} }); let vus = 0; if (rep !== null) ports.examinerContribution = async () => { vus++; return rep; }; const r = await run({ ...posi(), ports }); return { d: de(r, 'POSGEN01').destination, n: ports._pistes.size, m: [...ports._pistes.values()][0]?.motif, vus }; };
  const [sans, non, oui] = [await avec(null), await avec(false), await avec(true)];
  verifie('position générale : inchangée sans la filière ou en simulation ; retenue comme piste CONTRIBUTION_EDITORIALE si elle est active', ['POSITION_GENERALE', 'HORS_PERIMETRE'].includes(sans.d) && sans.n === 0 && non.d === sans.d && non.n === 0 && non.vus === 1 && oui.d === 'PISTE_A_QUALIFIER' && oui.n === 1 && oui.m === 'CONTRIBUTION_EDITORIALE', JSON.stringify([sans, non, oui]));
  verifie('rejeu du même dépôt : même permalien ⇒ DEJA_TRAITE, aucune piste ni notification en double', de(m2, 'MESURE001').destination === 'DEJA_TRAITE' && ports._pistes.size === 1, de(m2, 'MESURE001').destination);
  // écriture de piste en échec ⇒ non définitif (relu au passage suivant), jamais perdu
  const pe = mkPorts({ originaux: {} }); pe.ecrirePiste = async () => 'erreur';
  const e1 = await run({ texte: mi(), ports: pe });
  verifie('piste non écrite (panne) ⇒ PISTE_NON_ECRITE, non mémorisée : reprise au passage suivant', de(e1, 'MESURE001').destination === 'PISTE_NON_ECRITE' && de(e1, 'MESURE001').memoire === undefined, `${de(e1, 'MESURE001').destination} ${JSON.stringify(de(e1, 'MESURE001').memoire)}`);
}

  // Requalification manuelle du 23/12 : précision des candidates et pistes reliées aux affaires publiées
  verifie('type de structure en mot entier : « violence institutionnelle » n\'est pas une « institution »', M.typesDe('une violence institutionnelle').length === 0 && M.typesDe('Institution Saint-Exemple').includes('institution') && M.typesDe('enfants de maternelle').includes('maternelle'));
  const ficheM = { ...fiche, case_id: 'TEST-SD-MAT', etablissement: 'École maternelle Saint-Exemple', commune: 'Paris 7e' };
  const ficheI = { ...fiche, case_id: 'TEST-SD-INST', etablissement: 'Institution Saint-Exemple', commune: 'Neuilly-sur-Seine' };
  const ctxSD = mkCtx({ fiches: [ficheM, ficheI] });
  verifie('pistes reliées : un nom propre d\'établissement publié écrit dans la publication ⇒ affaire citée (commune compatible), sinon rien', M.fichesCitees({ synthese: 'des cloisons à Saint-Exemple, maternelle', commune: 'Paris' }, ctxSD, new Set(['TEST-SD-MAT', 'TEST-SD-INST'])).includes('TEST-SD-MAT') && M.fichesCitees({ synthese: 'des cloisons dans les écoles', commune: 'Paris' }, ctxSD, new Set(['TEST-SD-MAT'])).length === 0);
  verifie('état du passage : fichier en retard ⇒ DEFAUT_RACCORDEMENT ; rien de neuf ⇒ AUCUN_NOUVEAU_SIGNAL ; position générale ⇒ LUS_NON_PERTINENTS ; piste ⇒ PERTINENTS_EN_ATTENTE', M.etatMuse({ enregs: [{ resultat: 'EN_RETARD' }], signaux: [] }) === 'DEFAUT_RACCORDEMENT' && M.etatMuse({ enregs: [], signaux: [] }) === 'DEFAUT_RACCORDEMENT' && M.etatMuse({ enregs: [{ resultat: 'LU' }], signaux: [{ destination: 'DEJA_TRAITE' }] }) === 'AUCUN_NOUVEAU_SIGNAL' && M.etatMuse({ enregs: [{ resultat: 'LU' }, { resultat: 'PAS_ENCORE_ATTENDU' }], signaux: [{ destination: 'POSITION_GENERALE' }] }) === 'LUS_NON_PERTINENTS' && M.etatMuse({ enregs: [{ resultat: 'LU' }], signaux: [{ destination: 'PISTE_A_QUALIFIER' }] }) === 'PERTINENTS_EN_ATTENTE' && M.etatMuse({ enregs: [{ resultat: 'LU' }], signaux: [{ destination: 'PISTE_NON_ECRITE' }] }) === 'DEFAUT_RACCORDEMENT');

console.log('\nN. ÉTAT ET RATTRAPAGE (contre-expertise du 27/12) — un incident technique n\'est jamais « non pertinent » et laisse le rattrapage ouvert');
{
  const LU = [{ resultat: 'LU' }];
  const etat = (...d) => M.etatMuse({ enregs: LU, signaux: d.map((destination) => ({ destination })) });
  verifie('ERREUR_TRAITEMENT ⇒ DEFAUT_RACCORDEMENT (incident à reprendre), plus jamais LUS_NON_PERTINENTS, même mêlée à des publications non pertinentes', etat('ERREUR_TRAITEMENT') === 'DEFAUT_RACCORDEMENT' && etat('POSITION_GENERALE', 'ERREUR_TRAITEMENT', 'HORS_PERIMETRE') === 'DEFAUT_RACCORDEMENT', etat('ERREUR_TRAITEMENT'));
  verifie('CORRECTION_A_REEXAMINER ⇒ A_INSTRUIRE (et non LUS_NON_PERTINENTS)', etat('CORRECTION_A_REEXAMINER') === 'A_INSTRUIRE' && etat('CORRECTION_PERMALIEN_NON_TRAITE') === 'A_INSTRUIRE', etat('CORRECTION_A_REEXAMINER'));
  verifie('RATTACHEMENT_SUSPENDU ⇒ A_INSTRUIRE (et non LUS_NON_PERTINENTS)', etat('RATTACHEMENT_SUSPENDU') === 'A_INSTRUIRE' && etat('POSITION_GENERALE', 'RATTACHEMENT_SUSPENDU') === 'A_INSTRUIRE', etat('RATTACHEMENT_SUSPENDU'));
  verifie('annonce transversale ou repartage à examiner ⇒ PERTINENTS_EN_ATTENTE (décision) ; décision + correction ⇒ PERTINENTS_EN_ATTENTE', etat('ANNONCE_TRANSVERSALE_A_EXAMINER') === 'PERTINENTS_EN_ATTENTE' && etat('REPARTAGE_ARTICLE_A_EXAMINER') === 'PERTINENTS_EN_ATTENTE' && etat('CORRECTION_A_REEXAMINER', 'PISTE_A_QUALIFIER') === 'PERTINENTS_EN_ATTENTE');
  verifie('issue inconnue ⇒ DEFAUT_RACCORDEMENT (fail closed, jamais « non pertinent » par défaut)', etat('ISSUE_INVENTEE') === 'DEFAUT_RACCORDEMENT');
  verifie('rattrapage : clos seulement hors incident ; « à instruire », décision ou non pertinent ne le bloquent pas', !M.rattrapageConsignable('DEFAUT_RACCORDEMENT') && ['A_INSTRUIRE', 'PERTINENTS_EN_ATTENTE', 'LUS_NON_PERTINENTS', 'AUCUN_NOUVEAU_SIGNAL'].every(M.rattrapageConsignable));

  // Publication réellement non pertinente, traitée de bout en bout : toujours LUS_NON_PERTINENTS, rattrapage consignable.
  const hp = await run({ texte: fichierDe([pub('HORSPER01', { synthese: 'Le Collectif Test Muse partage la recette de sa galette des rois et remercie ses bénévoles.', etablissement: null, commune: null })]), originaux: {} });
  const rapHp = M.rapportMuse({ enregs: hp.enregs, signaux: hp.signaux });
  verifie('publication réellement non pertinente (hors thème) ⇒ LUS_NON_PERTINENTS, rattrapage consignable', ['HORS_PERIMETRE', 'POSITION_GENERALE'].includes(hp.signaux[0].destination) && rapHp.etat === 'LUS_NON_PERTINENTS' && M.rattrapageConsignable(rapHp.etat), `${hp.signaux[0].destination} ${rapHp.etat}`);

  // Exception pendant le traitement d'une publication HISTORIQUE (jour du rattrapage) : rattrapage ouvert, publication non mémorisée, reprise au passage suivant.
  const fichiers = { '2026-12-09': fichierDe([pub('HISTO0001', { publie_le: '2026-12-09T09:12:00Z' })], 'ok', { collecte_le: '2026-12-09T15:00:00Z' }),
    '2026-12-10': fichierDe([pub('DUJOUR001', { synthese: 'Le Collectif Test Muse partage la recette de sa galette des rois.', etablissement: null, commune: null })]) };
  const lireJours = () => M.lireFichiersMuse({ jours: ['2026-12-10', '2026-12-09'], maintenant: MAINT, lire: async (j) => M.lireFichierLocal(fichiers[j], `instagram/${j}.md`, COMMIT) });
  const memH = memoireFichier('sans-memoire.json', { lectureSeule: true });
  const enr1 = await lireJours();
  const sig1 = await M.traiterFichiers({ enregs: enr1, ctx: mkCtx(), ports: { ...mkPorts({ memoire: memH, originaux: orig('HISTO0001', LEG_OK) }), lireOriginal: async () => { throw new Error('panne réseau simulée'); } } });
  const rap1 = M.rapportMuse({ enregs: enr1, signaux: sig1 });
  const h1 = de({ signaux: sig1 }, 'HISTO0001');
  verifie('exception sur la publication historique ⇒ ERREUR_TRAITEMENT, non mémorisée ; état DEFAUT_RACCORDEMENT ; rattrapage NON consigné', enr1.map((e) => e.resultat).join() === 'LU,LU' && h1.destination === 'ERREUR_TRAITEMENT' && !h1.memoire && memH.tous().length === 1 && memH.tous().every((x) => !String(x.raw_url).includes('HISTO0001')) && rap1.etat === 'DEFAUT_RACCORDEMENT' && !M.rattrapageConsignable(rap1.etat), `${enr1.map((e) => e.resultat).join()} ${h1?.destination} ${rap1.etat} mem=${memH.tous().length}`);
  const enr2 = await lireJours();
  const sig2 = await M.traiterFichiers({ enregs: enr2, ctx: mkCtx(), ports: mkPorts({ memoire: memH, originaux: orig('HISTO0001', LEG_OK, { publie_le: '2026-12-09T09:12:00+0000' }) }) });
  const rap2 = M.rapportMuse({ enregs: enr2, signaux: sig2 });
  const h2 = de({ signaux: sig2 }, 'HISTO0001');
  verifie('passage suivant (rattrapage resté ouvert) : la publication historique est REPRISE (pas DEJA_TRAITE) et traitée ; le rattrapage devient consignable', h2.destination === 'PROPOSITION_ENRICHISSEMENT' && rap2.etat === 'PERTINENTS_EN_ATTENTE' && M.rattrapageConsignable(rap2.etat), `${h2?.destination} ${rap2.etat}`);
}

console.log(ko ? `\n❌ ${ko} vérification(s) en échec` : '\n✅ Lecture Muse et enrichissement : toutes les vérifications passent');
process.exit(ko ? 1 : 0);
