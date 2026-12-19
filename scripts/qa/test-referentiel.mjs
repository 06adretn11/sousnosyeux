#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-referentiel.mjs — référentiel éditorial (05/12/2026) : table des motifs et registre des remontées.
//   node scripts/qa/test-referentiel.mjs
// 1. Tout code `bloque('…')` émis par le générateur de fiches a une explication (règle E/F/T existante, classe, correction) : un échec n'est jamais opaque.
// 2. Un incident technique n'est jamais présenté comme un refus éditorial ; un écart de site injoignable ≠ contenu différent.
// 3. Registre des remontées : format fermé (refus motivés), déduplication, transmission Dot au statut « recue » seulement, minimisation, registre réel conforme.
// Aucune base, aucun réseau.
// =====================================================================
import { readFileSync, readdirSync } from 'node:fs';
import { MOTIFS, CLASSES, expliquer, lignesMotifs, toutTechnique, motifEcartsSite, cleMotif } from '../lib/motifs.mjs';
import { lireBlocs, validerBloc, validerRegistre, cleDedup, cleSource, prochainId, etat, qualifierAuto, TERMINAUX } from '../lib/remontees.mjs';

const racine = (f) => new URL(`../../${f}`, import.meta.url);
let ok = 0, ko = 0;
const test = (nom, fn) => {
  try { fn(); ok++; console.log(`  ✔ ${nom}`); }
  catch (e) { ko++; console.log(`  ✘ ${nom}\n      ${String(e.message).split('\n').join('\n      ')}`); }
};
const vrai = (c, msg) => { if (!c) throw new Error(msg); };
const REGLE = /^(?:E[1-5]|F[1-6]|T[1-4])$/;
console.log('\n  référentiel éditorial — motifs et remontées\n');

// ---- 1. motifs ------------------------------------------------------------------------------------------------
test('1. chaque code bloque(…) du générateur de fiches a une entrée dans motifs.mjs', () => {
  const src = readFileSync(racine('scripts/lib/fiche-composer.mjs'), 'utf8');
  const codes = [...new Set([...src.matchAll(/bloque\('([A-Z_]+)'/g)].map((m) => m[1]))];
  vrai(codes.length >= 9, `codes trouvés : ${codes.length} (extraction cassée ?)`);
  const manquants = codes.filter((c) => !MOTIFS[c]);
  vrai(!manquants.length, `codes sans explication : ${manquants.join(', ')} — ajouter une entrée à scripts/lib/motifs.mjs`);
});
test('2. chaque entrée a une règle parente E/F/T existante, une classe connue, une cause et une correction', () => {
  for (const [k, e] of Object.entries(MOTIFS)) {
    vrai(REGLE.test(e.regle), `${k} : règle « ${e.regle} » hors E1–E5/F1–F6/T1–T4`);
    vrai(e.classe in CLASSES, `${k} : classe « ${e.classe} » inconnue`);
    vrai(e.cause.length > 10 && e.correction.length > 5, `${k} : cause ou correction vide`);
    vrai(!e.divergence || /^D\d{1,2}$/.test(e.divergence), `${k} : divergence mal référencée`);
  }
});
test('3. les divergences citées existent dans CARTOGRAPHIE_ET_DIVERGENCES.md', () => {
  const doc = readFileSync(racine('docs/referentiel/CARTOGRAPHIE_ET_DIVERGENCES.md'), 'utf8');
  for (const d of new Set(Object.values(MOTIFS).map((e) => e.divergence).filter(Boolean))) vrai(new RegExp(`\\*\\*${d} `).test(doc), `${d} absente du document`);
});
test('4. « ERREUR DE GÉNÉRATION » et « ABSENTE » : incident technique, jamais un refus ; un code éditorial ne l’est pas', () => {
  vrai(cleMotif('ERREUR DE GÉNÉRATION') === 'ERREUR_DE_GENERATION', cleMotif('ERREUR DE GÉNÉRATION'));
  vrai(toutTechnique(['ERREUR DE GÉNÉRATION']) && toutTechnique(['ABSENTE']), 'incident non reconnu');
  vrai(!toutTechnique(['ETAT_CARTE_PERIME_OU_CONTREDIT']) && !toutTechnique(['ABSENTE', 'HOLD']) && !toutTechnique([]), 'refus pris pour un incident');
});
test('5. ETAT_CARTE_PERIME_OU_CONTREDIT n’est plus opaque : E3, décision humaine, correction = décider l’état', () => {
  const x = expliquer('ETAT_CARTE_PERIME_OU_CONTREDIT');
  vrai(x.regle === 'E3' && x.classe === 'DECISION' && /état/.test(x.correction), JSON.stringify(x));
  const l = lignesMotifs(['ETAT_CARTE_PERIME_OU_CONTREDIT', 'ETAT_CARTE_PERIME_OU_CONTREDIT']);
  vrai(l.length === 1 && /^• E3 · décision humaine manquante/.test(l[0]), l.join(' | '));
});
test('6. un code inconnu reste dit tel quel, « à qualifier » (jamais tu) ; au-delà de 3 motifs, renvoi au journal', () => {
  const x = expliquer('CODE_NOUVEAU');
  vrai(x.regle === '?' && /à qualifier/.test(x.libelleClasse) && x.cause === 'CODE_NOUVEAU', JSON.stringify(x));
  vrai(lignesMotifs(['HOLD', 'ETAT_NON_ETAYE', 'STATUT_CONTRADICTOIRE', 'NOM_MIS_EN_CAUSE_DANS_LA_FICHE']).at(-1).includes('+1'), 'pas de renvoi');
});
test('7. vérification du site : injoignable/HTTP = échec externe ; écart de contenu = technique', () => {
  vrai(motifEcartsSite(['site injoignable']) === 'SITE_INJOIGNABLE' && motifEcartsSite(['fiche FR-2026-0001 : HTTP 404']) === 'SITE_INJOIGNABLE', 'externe');
  vrai(motifEcartsSite(['HTTP 503', 'FR-2026-0001 : état « enquête » ≠ « mise en examen »']) === 'SITE_CONTENU_DIFFERENT', 'contenu');
  vrai(expliquer('SITE_INJOIGNABLE').classe === 'EXTERNE', 'classe');
});
test('8. les messages réels importent la table (proposer-premieres-fiches, proposer-mises-a-jour-fiches, verifier-site)', () => {
  for (const f of ['scripts/proposer-premieres-fiches.mjs', 'scripts/proposer-mises-a-jour-fiches.mjs']) {
    const s = readFileSync(racine(f), 'utf8');
    vrai(/from '\.\/lib\/motifs\.mjs'/.test(s) && /lignesMotifs\(motifsBlocage\)/.test(s) && /incident technique/.test(s), `${f} : table non utilisée`);
  }
  vrai(/expliquer\(motifEcartsSite\(dernier\)\)/.test(readFileSync(racine('scripts/verifier-site.mjs'), 'utf8')), 'verifier-site');
});

// ---- 2. remontées ---------------------------------------------------------------------------------------------
const connus = { cases: new Set(['FR-2026-0115', 'FR-2026-0146']), hubs: new Set(['landes']) };
const bloc = (extra = '', id = 'RM-20261201-01', statut = 'qualifiee') => lireBlocs(`### ${id} · essai
- emetteur : Dot, passe du 01/12/2026
- recu_le : 2026-12-01
- objet : FR-2026-0115
- observation : La fiche dit annoncé, la source dit tenu.
- preuves : https://www.exemple.fr/article?utm=x (Exemple, 01/12/2026, lu en entier) ; https://sousnosyeux.org/affaires/fr-2026-0115/
- type : fiche_perimee
- regle : E3/F
- action : mise à jour de fiche
- statut : ${statut}
${extra}`)[0];
test('9. un bloc complet est valide ; chaque champ obligatoire manquant est refusé avec son nom', () => {
  vrai(!validerBloc(bloc(), { connus }).length, validerBloc(bloc(), { connus }).join(' ; '));
  const b = bloc(); delete b.champs.preuves;
  vrai(validerBloc(b, { connus }).some((r) => /preuves/.test(r)), 'preuves manquantes acceptées');
});
test('10. fermé par défaut : type, règle, statut, objet inconnus ; http ; champ inconnu ; clôture sans preuve', () => {
  const mal = (k, v) => { const b = bloc(); b.champs[k] = v; return validerBloc(b, { connus }); };
  vrai(mal('type', 'avis').length && mal('regle', 'R5').length && mal('regle', 'E7').length && mal('statut', 'fini').length, 'valeur hors liste acceptée');
  vrai(mal('objet', 'FR-2026-9999').some((r) => /inconnue/.test(r)) && mal('objet', 'hub:lune').some((r) => /inconnu/.test(r)), 'objet inconnu accepté');
  vrai(mal('preuves', 'http://exemple.fr').length, 'http accepté');
  vrai(validerBloc(lireBlocs('### RM-20261201-01 · x\n- couleur : rouge')[0]).some((r) => /champ inconnu/.test(r)), 'champ inconnu accepté');
  vrai(validerBloc(bloc('', 'RM-20261201-01', 'verifiee'), { connus }).some((r) => /résultat/.test(r)), 'vérifiée sans résultat');
  vrai(!validerBloc(bloc('- resultat : page servie https://sousnosyeux.org/affaires/fr-2026-0115/', 'RM-20261201-01', 'verifiee'), { connus }).length, 'vérifiée avec URL refusée');
});
test('11. une transmission Dot entre au statut « recue » seulement, sans identifiant', () => {
  const t = lireBlocs(`### REMONTEE · essai\n${Object.entries(bloc().champs).map(([k, v]) => `- ${k} : ${k === 'statut' ? 'recue' : v}`).join('\n')}`)[0];
  vrai(t.id === null && !validerBloc(t, { connus, transmission: true }).length, validerBloc(t, { connus, transmission: true }).join(' ; '));
  t.champs.statut = 'verifiee';
  vrai(validerBloc(t, { connus, transmission: true }).some((r) => /recue/.test(r)), 'Dot a pu clore une remontée');
});
test('12. minimisation : e-mail ou téléphone refusés ; les chiffres d’une URL de preuve ne sont pas pris pour un téléphone', () => {
  const b = bloc(); b.champs.observation = 'écrire à contact@exemple.fr';
  vrai(validerBloc(b, { connus }).some((r) => /personnelle/.test(r)), 'e-mail accepté');
  const t = bloc(); t.champs.action = 'appeler le 06 12 34 56 78';
  vrai(validerBloc(t, { connus }).some((r) => /personnelle/.test(r)), 'téléphone accepté');
  const u = bloc(); u.champs.preuves = 'https://www.bfmtv.com/x-06-12-34-56-78_AN-202601270443.html (BFMTV, 27/01/2026)';
  vrai(!validerBloc(u, { connus }).some((r) => /personnelle/.test(r)), 'URL de preuve prise pour une donnée personnelle');
});
test('13. déduplication : même objet et mêmes preuves externes (paramètres et liens SNY ignorés) ; autre preuve = autre remontée', () => {
  const a = bloc(), b = bloc('', 'RM-20261201-02');
  b.champs.preuves = 'https://www.exemple.fr/article/ (autre mention)';
  vrai(cleDedup(a) === cleDedup(b), `${cleDedup(a)} ≠ ${cleDedup(b)}`);
  vrai(validerRegistre([a, b], { connus }).doublons.length === 1, 'doublon non vu');
  b.champs.statut = 'doublon'; b.champs.doublon_de = 'RM-20261201-01'; b.champs.resultat = 'voir RM-20261201-01';
  vrai(!validerRegistre([a, b], { connus }).doublons.length, 'doublon déclaré encore signalé');
  const c = bloc('', 'RM-20261201-03'); c.champs.preuves = 'https://www.autre.fr/x';
  vrai(cleDedup(a) !== cleDedup(c), 'preuve différente confondue');
  const d = bloc('', 'RM-20261201-04'); d.champs.observation = d.champs.observation.toUpperCase() + ' !';
  vrai(cleDedup(a) === cleDedup(d), 'renvoi retypographié non reconnu comme doublon');
});
test('13 bis. même source, éléments DISTINCTS ou source MISE À JOUR : pas des doublons (voisines signalées, non fusionnées)', () => {
  const a = bloc(), b = bloc('', 'RM-20261201-02'), c = bloc('', 'RM-20261201-03');
  b.champs.observation = 'second élément du même article : la mairie annonce une inspection';
  c.champs.observation = `${a.champs.observation} — mise à jour de la source au 2026-12-04`;
  vrai(cleSource(a) === cleSource(b) && cleDedup(a) !== cleDedup(b), 'deux éléments d’une même source fusionnés');
  vrai(cleDedup(a) !== cleDedup(c), 'mise à jour de la source prise pour un doublon');
  vrai(!validerRegistre([a, b, c], { connus }).doublons.length, 'doublon signalé à tort');
});
test('14. identifiants : séquence par jour ; en double refusé ; point sans notification', () => {
  vrai(prochainId([bloc(), bloc('', 'RM-20261201-07')], '2026-12-01') === 'RM-20261201-08' && prochainId([], '2026-12-02') === 'RM-20261202-01', 'séquence');
  vrai(validerRegistre([bloc(), bloc()], { connus }).erreurs.some((e) => e.raisons.some((r) => /double/.test(r))), 'identifiant en double accepté');
  const e = etat([bloc(), bloc('- resultat : https://sousnosyeux.org/', 'RM-20261201-02', 'deja_integree')], '2026-12-05');
  vrai(e.total === 2 && e.ouvertes.length === 1 && e.ouvertes[0].age === 4, JSON.stringify(e.ouvertes));
});
test('15. registre réel docs/referentiel/REMONTEES.md conforme (objets connus de data/cases.json et data/hub-matiere)', () => {
  const reels = { cases: new Set(JSON.parse(readFileSync(racine('data/cases.json'), 'utf8')).cases.map((c) => c.case_id)), hubs: new Set(readdirSync(racine('data/hub-matiere')).map((f) => f.replace(/\.json$/, ''))) };
  const blocs = lireBlocs(readFileSync(racine('docs/referentiel/REMONTEES.md'), 'utf8')).filter((b) => b.id);
  const { erreurs, doublons } = validerRegistre(blocs, { connus: reels });
  vrai(blocs.length > 0 && !erreurs.length && !doublons.length, `${erreurs.map((x) => `${x.id} : ${x.raisons.join(', ')}`).join(' | ')} ${doublons.join(' | ')}`);
});
test('16. l’exemple du format de transmission est une transmission valide, rattachée à la remontée de même source (reformulée : signalée, non fusionnée)', () => {
  const doc = readFileSync(racine('docs/referentiel/FORMAT_TRANSMISSION_DOT.md'), 'utf8').replace(/\r\n/g, '\n');   // poste Windows (autocrlf) comme CI
  const ex = lireBlocs(/## Exemple réel[\s\S]*?```markdown\n([\s\S]*?)```/.exec(doc)[1])[0];
  const reels = { cases: new Set(['FR-2026-0115']), hubs: new Set() };
  vrai(!validerBloc(ex, { connus: reels, transmission: true }).length, validerBloc(ex, { connus: reels, transmission: true }).join(' ; '));
  const blocs = lireBlocs(readFileSync(racine('docs/referentiel/REMONTEES.md'), 'utf8')).filter((b) => b.id);
  vrai(blocs.some((b) => cleSource(b) === cleSource(ex)), `exemple non rattaché à sa source (clé ${cleSource(ex)})`);
  vrai(!blocs.some((b) => cleDedup(b) === cleDedup(ex)), 'reformulation fusionnée sans qualification');
});
test('17. qualification automatique : circuit existant, diagnostic déterministe, jamais de clôture ; a_qualifier ou règle inconnue restent « recue »', () => {
  const ctx = { publiees: new Set(['FR-2026-0115']), fichesServies: new Map([['FR-2026-0115', new Set(['https://www.exemple.fr/article'])]]) };
  const q = qualifierAuto(bloc(), ctx);
  vrai(q.statut === 'qualifiee' && /sny-maj-fiches case=FR-2026-0115 regenerer=true/.test(q.circuit), JSON.stringify(q));
  vrai(q.diagnostic.some((d) => /déjà citée/.test(d)), 'preuve déjà citée non vue');
  const h = bloc(); h.champs.objet = 'hub:landes'; h.champs.type = 'apport_documentaire';
  vrai(/preparer-hub\.mjs landes --maj/.test(qualifierAuto(h, ctx).circuit), 'circuit Hub');
  // Page éditoriale (19/12/2026) : même circuit que sa création (PR contrôlée, GO par la fusion), jamais une chaîne parallèle.
  const pg = bloc(); pg.champs.objet = 'page:paris'; pg.champs.type = 'apport_documentaire';
  const qp = qualifierAuto(pg, ctx);
  vrai(qp.statut === 'qualifiee' && /data\/pages-editoriales\/paris\.json/.test(qp.circuit) && /GO par la fusion/.test(qp.circuit), `circuit page : ${JSON.stringify(qp)}`);
  vrai(!validerBloc(pg, { connus: { cases: new Set(), hubs: new Set(), pages: new Set(['paris']) } }).some((x) => /objet/.test(x)), 'objet page:paris refusé');
  vrai(validerBloc({ ...pg, champs: { ...pg.champs, objet: 'page:inconnue' } }, { connus: { cases: new Set(), hubs: new Set(), pages: new Set(['paris']) } }).some((x) => /page éditoriale « inconnue »/.test(x)), 'page inconnue admise');
  const a = bloc(); a.champs.type = 'a_qualifier'; vrai(qualifierAuto(a, ctx).statut === 'recue', 'a_qualifier qualifiée');
  const r = bloc(); r.champs.type = 'regle_restrictive_ou_ambigue'; r.champs.regle = '?'; vrai(qualifierAuto(r, ctx).statut === 'recue', 'règle inconnue qualifiée');
  const n = bloc(); n.champs.preuves = 'https://www.autre.fr/x (Autre, 01/12/2026, non lu)'; vrai(qualifierAuto(n, ctx).diagnostic.some((d) => /non lue/.test(d)), 'preuve non lue');
  for (const x of [bloc(), h, a, r, n]) vrai(!TERMINAUX.includes(qualifierAuto(x, ctx).statut), 'clôture automatique');
});

console.log(`\n  ${ok} réussi(s), ${ko} échec(s)\n`);
process.exit(ko ? 1 : 0);
