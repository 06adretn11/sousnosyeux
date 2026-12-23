#!/usr/bin/env node
// scripts/qa/test-veille-reactions.mjs — corrections génériques de la veille après le NO GO éditorial du 19/12/2026.
// Aucun réseau, aucune base, aucun jeton réel : les lectures sont SIMULÉES. Les fichiers de données réels sont validés.
// Usage : node scripts/qa/test-veille-reactions.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import * as S from '../lib/veille-sujets.mjs';
import * as D from '../lib/diagnostic-muse.mjs';
import * as E from '../lib/echeances-legislatives.mjs';
import { chargerRegistre } from '../lib/sources-suivies.mjs';

const ROOT = resolve(new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
let ok = 0; let ko = 0;
const verifie = (nom, cond, detail = '') => { if (cond) { ok++; console.log(`  ✓ ${nom}`); } else { ko++; console.log(`  ✗ ${nom}${detail ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ''}`); } };
const leve = (f) => { try { f(); return false; } catch { return true; } };

console.log('Veille des sujets — relance des réactions, diagnostic Muse, échéances législatives\n');

// ---------------------------------------------------------------------
// 1. Données réelles : registre, sujets, échéances
// ---------------------------------------------------------------------
const registre = chargerRegistre(resolve(ROOT, 'data/associations-watchlist.json'));
const ids = new Set(registre.organismes.map((o) => o.id));
verifie('registre : CNAPE, GEPSo, UNICEF France, CNCDH, Be Brave France présents (réactions manquées le 19/12)', ['cnape', 'gepso', 'unicef-france', 'cncdh', 'be-brave-france'].every((i) => ids.has(i)));
const cncdh = registre.organismes.find((o) => o.id === 'cncdh');
verifie('registre : CNCDH présentée comme institution, sans flux RSS périmé', cncdh.role === 'institution' && !(cncdh.suivi?.pages || []).some((p) => p.rss));
const sujets = S.chargerSujets(readFileSync(resolve(ROOT, 'data/sujets-suivis.json'), 'utf8'));
verifie('sujets suivis : valides, chaque organisme cité existe dans le registre', sujets.length >= 1 && sujets.every((s) => s.organismes.every((o) => ids.has(o))),
  sujets.flatMap((s) => s.organismes.filter((o) => !ids.has(o))));
const echeances = E.chargerEcheances(readFileSync(resolve(ROOT, 'data/echeances-legislatives.json'), 'utf8'));
verifie('échéances : valides, chacune rattachée à un sujet suivi', echeances.length >= 1 && echeances.every((e) => sujets.some((s) => s.id === e.sujet)));
verifie('échéances : séance Sénat de la PPL intégrale du 18 au 22 janvier 2027, certitude « annoncee »',
  echeances.some((e) => e.du === '2027-01-18' && e.au === '2027-01-22' && e.certitude === 'annoncee'));

// ---------------------------------------------------------------------
// 2. Validation fermée des sujets
// ---------------------------------------------------------------------
const sujetType = { id: 'sujet-test', intitule: 'Sujet test', depuis: '2026-11-01', brouillon_prefixe: 'docs/editorial/brouillons/sujet-test-',
  motifs: ['protection des enfants', 'Périscolaire'], requetes: ['loi protection enfants'], organismes: ['org-a', 'org-b', 'org-c', 'org-absent'] };
const charge = (s) => S.chargerSujets(JSON.stringify({ sujets: [s] }));
verifie('sujets : JSON illisible, date invalide, requête entre guillemets, traversée de chemin, id en double ⇒ refus', [
  () => S.chargerSujets('{'), () => charge({ ...sujetType, depuis: '01/11/2026' }), () => charge({ ...sujetType, requetes: ['"loi"'] }),
  () => charge({ ...sujetType, brouillon_prefixe: 'docs/editorial/brouillons/../../.env' }), () => charge({ ...sujetType, motifs: [] }),
  () => S.chargerSujets(JSON.stringify({ sujets: [sujetType, sujetType] })),
].every(leve));
const sujet = charge(sujetType)[0];
verifie('sujets : motifs normalisés (minuscules, sans accents)', sujet.motifs.includes('periscolaire'));

// ---------------------------------------------------------------------
// 3. Relance (réseau simulé)
// ---------------------------------------------------------------------
const brouillon = '---\nnature: article\n---\n# Titre\nSource : https://www.exemple-media.fr/deja-cite/?utm_source=x.\n';
verifie('URL citées : canonisées (www, pistage, barre finale, ponctuation)', S.urlsCitees(brouillon).has('https://exemple-media.fr/deja-cite'));
const reg = { organismes: [
  { id: 'org-a', nom: 'Org A', suivi: { pages: [{ url: 'https://a.example/actus', type: 'index', rss: 'https://a.example/feed' }] } },
  { id: 'org-b', nom: 'Org B', url_site: 'https://b.example', suivi: { pages: [{ url: 'https://b.example/actualites', type: 'index' }] } },
  { id: 'org-c', nom: 'Org C', suivi: { pages: [{ url: 'https://c.example', type: 'index', rss: 'https://c.example/rss' }] } },
] };
const flux = {
  'https://a.example/feed': { ok: true, items: [
    { url: 'https://a.example/reaction-loi', titre: 'Org A réagit à la loi relative à la protection des enfants', publie_le: '2026-12-18' },
    { url: 'https://a.example/vieux', titre: 'Protection des enfants : ancien texte', publie_le: '2026-06-01' },
    { url: 'https://a.example/autre', titre: 'Assemblée générale annuelle', publie_le: '2026-12-10' },
    { url: 'https://a.example/sans-date', titre: 'Protection des enfants', publie_le: null },
  ] },
  // Flux lisible mais périmé (cas réel CNCDH) : rien dans la fenêtre.
  'https://c.example/rss': { ok: true, items: [{ url: 'https://c.example/2025', titre: 'Alerte deepfakes', publie_le: '2025-03-26' }] },
};
const appelsRecherche = [];
const rechercher = async (q) => { appelsRecherche.push(q); if (q === 'panne') throw new Error('Bing HTTP 503'); return [
  { url: 'https://www.exemple-media.fr/deja-cite', titre: 'Protection des enfants : déjà cité', published: '2026-12-17' },
  { url: 'https://www.liberation.fr/societe/x', titre: 'Protection des enfants (payant)', published: '2026-12-17' },
  { url: 'https://media.example/periscolaire', titre: 'Un collectif du PÉRISCOLAIRE salue le texte', extrait: '', media: 'Média', published: '2026-12-18' },
  { url: 'https://a.example/reaction-loi?utm_campaign=z', titre: 'Doublon du flux', published: '2026-12-18' },
]; };
const r = await S.relancerSujet({ sujet: { ...sujet, requetes: ['loi protection enfants', 'panne'] }, brouillonTexte: brouillon, registre: reg, rechercher, lireRss: async (u) => flux[u] });
const urls = r.propositions.map((p) => p.url);
verifie('relance : réaction d’organisme (flux) et collectif (recherche, accents ignorés) proposés', urls.includes('https://a.example/reaction-loi') && urls.includes('https://media.example/periscolaire'), urls);
verifie('relance : déjà cité, hors fenêtre, hors sujet, sans date, média exclu ⇒ écartés ET comptés',
  r.ecartes.DEJA_CITE === 1 && r.ecartes.HORS_FENETRE >= 1 && r.ecartes.HORS_SUJET === 1 && r.ecartes.DATE_INCONNUE === 1 && r.ecartes.MEDIA_EXCLU === 1, r.ecartes);
verifie('relance : doublon flux/recherche (paramètre de pistage) proposé une seule fois', urls.filter((u) => u === 'https://a.example/reaction-loi').length === 1);
verifie('relance : flux périmé ⇒ incident FLUX_PERIME (jamais « aucune réaction »)', r.incidents.some((i) => i.origine === 'flux:org-c' && i.motif.startsWith('FLUX_PERIME')), r.incidents);
verifie('relance : panne de recherche ⇒ incident, les autres requêtes continuent', r.incidents.some((i) => i.origine === 'recherche:panne') && appelsRecherche.length === 2);
verifie('relance : organisme sans flux ⇒ « à lire à la main » avec sa page d’index', r.a_lire_a_la_main.length === 1 && r.a_lire_a_la_main[0].url === 'https://b.example/actualites');
verifie('relance : organisme absent du registre signalé', r.inconnus.includes('org-absent'));
const rap = S.rapportRelance(r);
verifie('rapport : couverture PARTIELLE déclarée, « pas de réaction » interdit', /PARTIELLE/.test(rap) && /interdit/.test(rap));
verifie('relance : n’écrit jamais dans le brouillon (texte inchangé, aucun port d’écriture)', brouillon.includes('deja-cite') && !('ecrire' in r));
const complet = await S.relancerSujet({ sujet: { ...sujet, organismes: ['org-a'] }, brouillonTexte: '', registre: reg, rechercher: async () => [], lireRss: async (u) => flux[u] });
verifie('rapport : couverture complète seulement sans incident ni lecture manuelle', /complète/.test(S.rapportRelance(complet)));

// Source : le script CLI n'importe aucun module d'écriture ni de base.
const cli = readFileSync(resolve(ROOT, 'scripts/relancer-reactions.mjs'), 'utf8');
verifie('CLI relance : aucune base, aucune écriture de fichier, aucun envoi', !/writeFileSync|neon|postgres|telegram|prevenir/i.test(cli.replace(/^\/\/.*$/gm, '')));

// ---------------------------------------------------------------------
// 4. Diagnostic Muse
// ---------------------------------------------------------------------
const wfReels = readdirSync(resolve(ROOT, '.github/workflows')).filter((f) => /\.ya?ml$/.test(f)).map((f) => ({ nom: f, texte: readFileSync(resolve(ROOT, '.github/workflows', f), 'utf8') }));
const dReel = D.diagnostiquerMuse({ jetonPresent: false, workflows: wfReels, registre });
verifie('Muse (workflows réels) : RACCORDE_EN_CI — le SEUL cycle quotidien (sny-cycle.yml) fournit le jeton dédié (raccordement du 23/12, GO par fusion)', dReel.verdict === 'RACCORDE_EN_CI' && dReel.fournisseurs.length === 1 && /sny-cycle\.yml/.test(String(dReel.fournisseurs[0]?.fichier ?? dReel.fournisseurs[0])), dReel);
verifie('Muse (workflows réels) : un workflow appelle la lecture si le jeton est fourni', dReel.appelants.length >= 1);
const JETON = 'ghp_JETONFICTIFNEJAMAISAFFICHER1234567890';
const lectures = [{ jour: '2026-12-19', resultat: 'LU', motif: null, commit: 'a'.repeat(40), fichier: { publications: [{ synthese: 'TEXTE PRIVE' }] } },
  { jour: '2026-12-18', resultat: 'INACCESSIBLE', motif: 'ACCES_DEPOT_REFUSE' }];
const dLoc = D.diagnostiquerMuse({ jetonPresent: true, workflows: [{ nom: 'x.yml', texte: 'run: node scripts/proposer-opportunites.mjs' }], registre, lectures });
const sortie = JSON.stringify(dLoc) + D.rapportMuseDiagnostic(dLoc);
verifie('Muse : lecture locale réussie ⇒ LISIBLE_EN_LOCAL_NON_RACCORDE_EN_CI', dLoc.verdict === 'LISIBLE_EN_LOCAL_NON_RACCORDE_EN_CI');
verifie('Muse : ni le jeton, ni le contenu privé des publications dans la sortie', !sortie.includes(JETON) && !sortie.includes('TEXTE PRIVE') && dLoc.jeton_local === true);
verifie('Muse : la fonction ne reçoit qu’un booléen (pas de paramètre jeton)', !/jeton\s*[,}]/.test(D.diagnostiquerMuse.toString().split(')')[0]));
const cliMuse = readFileSync(resolve(ROOT, 'scripts/diagnostic-muse.mjs'), 'utf8');
verifie('CLI Muse : la valeur du jeton ne passe qu’à lireDepotMuse, jamais à console', !/console\.[a-z]+\([^)]*process\.env/.test(cliMuse));

// ---------------------------------------------------------------------
// 5. Échéances
// ---------------------------------------------------------------------
const ech = (o) => E.chargerEcheances(JSON.stringify({ echeances: [{ id: 'e-test', sujet: 's', intitule: 'x', du: '2027-01-18', au: '2027-01-22', certitude: 'annoncee', source: 'https://x.example', ancres_brouillon: ['18 janvier'], issue: null, ...o }] }));
verifie('échéances : au < du, certitude inconnue, source http, issue sans source, ouverte avec terme ⇒ refus', [
  () => ech({ au: '2027-01-01' }), () => ech({ certitude: 'probable' }), () => ech({ source: 'http://x.example' }),
  () => ech({ issue: { texte: 'adopté' } }), () => ech({ ouverte: true }),
].every(leve));
const [e1] = ech({});
verifie('échéances : à venir J-30 (non proche), proche à J-7', E.classer(e1, '2026-12-19').etat === 'a_venir' && E.classer(e1, '2026-12-19').jours === 30 && E.classer(e1, '2027-01-11').proche);
verifie('échéances : en cours du 18 au 22 inclus', E.classer(e1, '2027-01-18').etat === 'en_cours' && E.classer(e1, '2027-01-22').etat === 'en_cours');
verifie('échéances : passée sans issue ⇒ à vérifier (aucune issue déduite)', E.classer(e1, '2027-01-23').etat === 'passee_a_verifier');
const [e2] = ech({ issue: { texte: 'Texte adopté', source: 'https://senat.example', constatee_le: '2027-01-23' } });
verifie('échéances : issue renseignée à la main ⇒ close', E.classer(e2, '2027-02-01').etat === 'close');
const [e3] = ech({ au: undefined, ouverte: true, du: '2026-12-17' });
verifie('échéances : ouverte ⇒ en cours sans terme', E.classer(e3, '2027-06-01').etat === 'en_cours');
const s = E.suivre([e1], '2027-01-25', new Map([['s', 'La séance débute le 18 janvier 2027.']]));
verifie('échéances : brouillon qui cite une échéance passée ⇒ à revoir', s.a_revoir === 1 && /texte à revoir/.test(E.rapportEcheances(s)));
verifie('échéances : brouillon qui ne la cite pas ⇒ rien à revoir', E.suivre([e1], '2027-01-25', new Map([['s', 'rien']])).a_revoir === 0);

// Articles publics : même surveillance, signal dédoublonné avec les brouillons (limite relevée au GO publication du 20/12/2026).
const PREF = 'docs/editorial/brouillons/s-';
const sujetsP = [{ id: 's', brouillon_prefixe: PREF }];
const registreP = [{ slug: 'article-s', empreinte_go: 'aaaaaaaaaaaaaaaa', brouillon: `${PREF}x.md`, historique: [{ empreinte: 'bbbbbbbbbbbbbbbb' }] },
  { slug: 'autre-sujet', empreinte_go: 'cccccccccccccccc', brouillon: 'docs/editorial/brouillons/autre-x.md' }];
const lus = [];
const lirePublie = (slug, emp) => { lus.push(`${slug}/${emp}`); return { 'article-s/aaaaaaaaaaaaaaaa': '---\nnote: 18 janvier\n---\nLe Sénat examinera le texte le 18 janvier.', 'autre-sujet/cccccccccccccccc': 'Le 18 janvier.' }[`${slug}/${emp}`]; };
const txt = (b) => E.textesSuivis(sujetsP, { brouillons: new Map([['s', b]]), registre: registreP, lirePublie });
const tPub = txt([]);
verifie('échéances publiques : seul l’article rattaché au sujet est lu, et seulement sa version SERVIE (jamais l’historique)',
  lus.join() === 'article-s/aaaaaaaaaaaaaaaa' && tPub.get('s').length === 1 && tPub.get('s')[0].origine === 'public');
const sPub = E.suivre([e1], '2027-01-25', tPub);
verifie('échéances publiques : article public seul qui cite une échéance passée ⇒ signal « public à revoir », rappel du GO',
  sPub.a_revoir === 1 && sPub.publics_a_revoir === 1 && sPub.lignes[0].public_a_revoir && !sPub.lignes[0].brouillon_a_revoir
  && /article PUBLIC \/articles\/article-s\//.test(E.rapportEcheances(sPub)) && /nouveau GO/.test(E.rapportEcheances(sPub)));
const sDeux = E.suivre([e1], '2027-01-25', txt([{ ref: `${PREF}x.md`, texte: '---\nstatut: x\n---\nLe 18 janvier, le Sénat.' }]));
verifie('échéances : brouillon ET article public qui la citent ⇒ UN seul signal, deux origines (dédoublonnage)',
  sDeux.a_revoir === 1 && sDeux.lignes.filter((l) => l.a_revoir).length === 1 && sDeux.lignes[0].textes_a_revoir.length === 2
  && sDeux.lignes[0].brouillon_a_revoir && sDeux.lignes[0].public_a_revoir && (E.rapportEcheances(sDeux).match(/⚠️/g) || []).length === 1);
const sDouble = E.suivre([e1], '2027-01-25', new Map([['s', [{ origine: 'public', ref: 'r', texte: '18 janvier' }, { origine: 'public', ref: 'r', texte: '18 janvier' }]]]));
verifie('échéances : un même texte fourni deux fois n’est compté qu’une fois', sDouble.lignes[0].textes_a_revoir.length === 1);
const sEntete = E.suivre([e1], '2027-01-25', txt([{ ref: `${PREF}y.md`, texte: '---\nremarque: 18 janvier\n---\nRien de daté.' }]));
verifie('échéances : une ancre présente seulement dans l’en-tête YAML (jamais lu par le public) ne déclenche rien',
  sEntete.lignes[0].textes_a_revoir.every((x) => x.origine === 'public'));
verifie('échéances publiques : version servie illisible ⇒ échec fermé, jamais « aucune échéance »',
  leve(() => E.textesSuivis(sujetsP, { brouillons: new Map(), registre: registreP, lirePublie: () => undefined })));
verifie('échéances : échéance ouverte (promulgation) citée par l’article public ⇒ suivie, mais rien « à revoir » tant qu’elle court',
  E.suivre(ech({ au: undefined, ouverte: true, du: '2026-12-17', ancres_brouillon: ['Sénat'] }), '2027-01-25', tPub).a_revoir === 0);

console.log(`\n${ok} OK · ${ko} échec(s)`);
process.exit(ko ? 1 : 0);
