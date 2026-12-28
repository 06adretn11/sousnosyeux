// Génération des fiches — gardes d'extraction (citation entière, dates écrites, quantités, issue, nom, nombre d'enfants, appel/finalité),
// composition (état contredit ou non étayé ⇒ jamais READY), qualification, compatibilité avec la proposition Telegram. Aucun réseau, aucune base.
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SYSTEME, RE_NOMBRE_ENFANTS, fusionnerPasses, recupererCitation, citationPresente, dateAttestee, quantitesNonAttestees, issuesNonAttestees, verifier, nomsPresents, sembleAnnoncee, extractionValide } from '../lib/fiche-extraction.mjs';
import { composer, echeanceEtape, attribue, regressionJudiciaire } from '../lib/fiche-composer.mjs';
import { payloadFiche, dossierGeneree, hashDossier } from '../lib/fiche-page.mjs';
import { messageFiche } from '../lib/discovery-messages.mjs';
import { boutonValable } from '../lib/telegram-clics.mjs';
import { decoderEntites, requetesDecouverte, affairesSoeurs, rattachementInsuffisant, sansBruit } from '../lib/fiche-sources.mjs';
import { rendreMarkdown } from '../lib/fiche-rendu.mjs';
import { decider, inscrire } from '../lib/promouvoir-fiche.mjs';
import { matiereApprouvee } from '../lib/social-editorial.mjs';
const wordingSite = await import('../../web/src/lib/etat-wording.ts');

let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };
const CORPS = `Le tribunal correctionnel de Rouen a condamné mardi l'enseignant à quatre ans de prison dont un an avec sursis, le 4 décembre 2025. Le parquet avait requis cinq ans. La rectrice a déclaré : « Nous avons suspendu l'enseignant dès le signalement et nous accompagnons les familles ». Le prévenu, Jean Dupont, 45 ans, conteste. Trois élèves avaient porté plainte. Le rectorat va mettre en place une cellule d'écoute dans les prochaines semaines.`;
const PUB = '2025-12-05';
const base = (o = {}) => ({ pertinence: 'CETTE_AFFAIRE', pertinence_raison: 'même lycée et même commune', personnes_mises_en_cause_nommees: ['Jean Dupont'], faits_rapportes: [], evenements: [], issue_judiciaire: null, declarations: [], lacunes_declarees: [], ...o });
const evt = (o) => ({ type: 'decision', acteur: 'Tribunal correctionnel de Rouen', realisation: 'non_applicable', portee: 'affaire', date: null, citation_date: null, ...o });

// ---------------- primitives ----------------
t('citation : entière, accents/apostrophes neutralisés ; tronquée-puis-fabriquée refusée', () => {
  assert.ok(citationPresente(CORPS, 'condamné mardi l’enseignant à quatre ans de prison dont un an avec sursis'));
  assert.ok(!citationPresente(CORPS, 'condamné mardi l’enseignant à quatre ans de prison dont trois ans fermes et une amende'), 'début vrai, fin fabriquée');
  assert.ok(!citationPresente(CORPS, 'court'), 'trop courte pour prouver quoi que ce soit');
});
t('date : écrite (jour+mois+année) acceptée ; « mardi » = le mardi de la semaine de parution (calendrier) ; année absente tolérée seulement près de la parution ; année contraire refusée', () => {
  assert.ok(dateAttestee('2025-12-04', 'le 4 décembre 2025', PUB));
  assert.ok(dateAttestee('2025-12-02', 'condamné mardi', PUB), 'jour relatif : le mardi écoulé (3 jours avant la parution du vendredi 5)');
  assert.ok(!dateAttestee('2025-11-25', 'condamné mardi', PUB) && !dateAttestee('2025-12-03', 'condamné mardi', PUB), 'jamais un autre mardi, jamais un autre jour');
  assert.ok(dateAttestee('2025-12-04', 'le 4 décembre', PUB));
  assert.ok(!dateAttestee('2023-12-04', 'le 4 décembre', PUB), 'année déduite trop loin de la parution');
  assert.ok(!dateAttestee('2024-12-04', 'le 4 décembre 2025', PUB));
  assert.ok(dateAttestee('2025-12', 'en décembre 2025', PUB));
  assert.ok(dateAttestee('2025-03-04', 'le 04/03/2025', PUB));
});
t('date (Soyaux 03/12, article du mercredi 2 décembre 2026) : « aura lieu le 8 décembre » (à venir, sans année) et « remis en liberté ce mardi » sont datés ; « hier », « mardi dernier/prochain » suivent le calendrier ; une date sans parution connue n’est jamais déduite', () => {
  const P = '2026-12-02';
  assert.ok(dateAttestee('2026-12-08', 'Une audience aura lieu le 8 décembre', P), 'audience annoncée, 6 jours après la parution');
  assert.ok(!dateAttestee('2027-12-08', 'le 8 décembre', P), 'jamais à plus de 60 jours');
  assert.ok(!dateAttestee('2027-02-01', 'le 1er février', P) && dateAttestee('2027-01-31', 'le 31 janvier', P), 'fenêtre future : 60 jours');
  assert.ok(dateAttestee('2026-12-01', 'a été remis en liberté ce mardi', P) && !dateAttestee('2026-12-08', 'a été remis en liberté ce mardi', P) && !dateAttestee('2026-11-30', 'ce mardi', P));
  assert.ok(dateAttestee('2026-12-01', 'hier', P) && !dateAttestee('2026-12-02', 'hier', P));
  assert.ok(dateAttestee('2026-12-01', 'mardi dernier', P) && !dateAttestee('2026-11-24', 'mardi dernier', P) && dateAttestee('2026-12-08', 'mardi prochain', P));
  assert.ok(!dateAttestee('2026-12-01', 'ce mardi', null), 'sans date de parution : rien');
  assert.ok(dateAttestee('2026-12-01', 'le 1er décembre, ce mardi', P) && !dateAttestee('2026-12-08', 'le 1er décembre, ce mardi', P), 'une date écrite prime sur le jour relatif');
  assert.match(SYSTEME, /« ce mardi », « mardi dernier », « mardi prochain », « hier », « aujourd'hui »/);
});
t('date : une PLAGE ou une LISTE de jours écrite (« du 16 au 18 novembre 2026 ») atteste ses jours ; un jour hors plage ou une année contraire reste refusé (défaut Rezé : procès en appel « date non écrite »)', () => {
  const PARU = '2026-11-15';
  assert.ok(dateAttestee('2026-11-16', 'Du 16 au 18 novembre 2026, il sera donc rejugé à Rennes.', PARU), 'début de plage, année écrite, événement postérieur à la parution');
  assert.ok(dateAttestee('2026-11-17', 'Du 16 au 18 novembre 2026, il sera donc rejugé', PARU), 'jour intérieur de la plage');
  assert.ok(dateAttestee('2026-11-18', 'les 16, 17 et 18 novembre 2026', PARU), 'liste de jours');
  assert.ok(!dateAttestee('2026-11-19', 'Du 16 au 18 novembre 2026', PARU), 'jour hors plage');
  assert.ok(!dateAttestee('2025-11-16', 'Du 16 au 18 novembre 2026', PARU), 'année contraire');
  assert.ok(!dateAttestee('2026-11-16', 'les 16, 17 et 18 novembre', '2026-06-09'), 'sans année et dans le futur de la parution : toujours non attestée (jamais devinée)');
});
t('« cour d’appel » est un nom de juridiction, pas un appel interjeté : des réquisitions « devant la cour d’appel » ne sont plus écartées ; « a fait appel » exige toujours un acte cité (défaut Rezé : réquisitions du 18/11 écartées)', () => {
  assert.deepEqual(issuesNonAttestees('Selon Ouest-France, huit ans de prison ont été requis devant la cour d’appel de Rennes.', 'Huit ans de prison ferme ont été requis mercredi 18 novembre'), []);
  assert.deepEqual(issuesNonAttestees('Il a fait appel de sa peine.', 'Condamné en janvier à six ans de prison'), ['appel']);
  assert.deepEqual(issuesNonAttestees('Il a fait appel de sa peine.', 'Il a fait appel de sa peine de six ans'), []);
});
t('quantités : une peine du texte doit figurer dans la citation (un an ≠ trois ans)', () => {
  assert.deepEqual(quantitesNonAttestees('quatre ans de prison dont un an avec sursis', 'quatre ans de prison dont un an avec sursis'), []);
  assert.deepEqual(quantitesNonAttestees('quatre ans de prison dont trois ans fermes', 'quatre ans de prison dont un an avec sursis'), ['3']);
  assert.deepEqual(quantitesNonAttestees('4 ans de prison', 'quatre ans de prison'), [], 'chiffre ≡ lettres');
});
t('issue : « condamné » ne peut pas sortir d’une citation de relaxe (l’erreur irréparable)', () => {
  assert.deepEqual(issuesNonAttestees('le tribunal a condamné l’enseignant', 'le tribunal a relaxé l’enseignant'), ['condamnation']);
  assert.deepEqual(issuesNonAttestees('le tribunal a relaxé l’enseignant', 'le tribunal a relaxé l’enseignant'), []);
  assert.deepEqual(issuesNonAttestees('la condamnation est définitive', 'condamné à deux ans'), ['definitif']);
});
t('issue : « écoper de N mois de prison » constate une condamnation ; « risque / pourrait écoper » non (FR-2026-0029)', () => {
  const peine = 'Il vient d’écoper de 24 mois de prison, dont 18 avec sursis probatoire pour une durée de deux ans';
  assert.deepEqual(issuesNonAttestees('l’enseignant a été condamné à 24 mois de prison', peine), [], 'passage du corps de France 3 : condamnation attestée');
  assert.deepEqual(issuesNonAttestees('condamné', 'Il a écopé de trois ans de prison'), []);
  assert.deepEqual(issuesNonAttestees('condamné', 'Il écope de deux ans de prison avec sursis'), []);
  assert.deepEqual(issuesNonAttestees('condamné', 'Il risque d’écoper de cinq ans de prison'), ['condamnation'], 'menace ≠ condamnation');
  assert.deepEqual(issuesNonAttestees('condamné', 'Il pourrait écoper de dix ans de prison'), ['condamnation']);
  assert.deepEqual(issuesNonAttestees('condamné', 'Il a écopé d’un rappel à l’ordre'), ['condamnation'], 'sans peine dans la phrase : rien n’est attesté');
  assert.deepEqual(issuesNonAttestees('condamné', 'Un enseignant d’un collège privé a été jugé ce mardi'), ['condamnation'], 'jugé ≠ condamné');
});
t('mesure : une citation qui annonce ne peut être « réalisée »', () => {
  assert.ok(sembleAnnoncee('Le rectorat va mettre en place une cellule d’écoute'));
  assert.ok(!sembleAnnoncee('Le rectorat a suspendu l’enseignant'));
});

// ---------------- vérification d'une réponse de modèle ----------------
const v = (rep) => verifier(rep, { corps: CORPS, publieLe: PUB });
t('élément à citation inventée : écarté avec sa raison, jamais conservé', () => {
  const r = v(base({ evenements: [evt({ texte: 'Le tribunal a condamné l’enseignant à dix ans.', citation: 'condamné l’enseignant à dix ans de prison ferme avec mandat de dépôt' })] }));
  assert.equal(r.evenements.length, 0); assert.equal(r.ecartes[0].raison, 'CITATION_ABSENTE_DU_CORPS');
});
t('quantité non attestée / issue inversée : écartées', () => {
  const r1 = v(base({ evenements: [evt({ texte: 'Condamné à quatre ans dont trois ans fermes.', citation: 'condamné mardi l\'enseignant à quatre ans de prison dont un an avec sursis' })] }));
  assert.match(r1.ecartes[0].raison, /^QUANTITE_NON_ATTESTEE/);
  const r2 = v(base({ evenements: [evt({ texte: 'Le tribunal a relaxé l’enseignant.', citation: 'condamné mardi l\'enseignant à quatre ans de prison dont un an avec sursis' })] }));
  assert.match(r2.ecartes[0].raison, /^ISSUE_NON_ATTESTEE\(relaxe\)/);
});
t('nom du mis en cause : GARDÉ à l’extraction (anonymisé à la composition, arbitrage 03/12) ; nombre exact d’enfants : écarté (texte rédigé)', () => {
  const a = v(base({ faits_rapportes: [{ portee: 'affaire', texte: 'Jean Dupont conteste les faits.', citation: 'Le prévenu, Jean Dupont, 45 ans, conteste' }] }));
  assert.equal(a.faits.length, 1); assert.ok(!a.ecartes.some((e) => e.raison === 'NOM_MIS_EN_CAUSE'));  const b = v(base({ faits_rapportes: [{ portee: 'affaire', texte: 'Trois élèves avaient porté plainte.', citation: 'Trois élèves avaient porté plainte' }] }));
  assert.equal(b.faits.length, 0); assert.equal(b.ecartes[0].raison, 'NOMBRE_EXACT_ENFANTS');
  const c = v(base({ faits_rapportes: [{ portee: 'affaire', texte: 'Plusieurs élèves avaient porté plainte.', citation: 'Trois élèves avaient porté plainte' }] }));
  assert.equal(c.faits.length, 1, '« plusieurs » est la forme autorisée ; la citation interne n’est pas publiée');
});
t('date non écrite : l’événement est conservé mais SANS date d’événement ; réquisitions jamais « décision »', () => {
  const r = v(base({ evenements: [
    evt({ texte: 'Le tribunal a condamné l’enseignant à quatre ans de prison dont un an avec sursis.', date: '2025-11-25', citation_date: 'condamné mardi', citation: 'condamné mardi l\'enseignant à quatre ans de prison dont un an avec sursis' }), // « mardi » ≠ le 25/11 (le mardi de la semaine de parution est le 2/12)
    evt({ texte: 'Le parquet avait requis cinq ans.', citation: 'Le parquet avait requis cinq ans' }),
  ] }));
  assert.equal(r.evenements[0].date, null); assert.equal(r.evenements[0].date_nature, 'article');
  assert.ok(r.ecartes.some((e) => e.raison === 'DATE_NON_ECRITE_DANS_LA_SOURCE'));
  assert.equal(r.evenements[1].type, 'audience', 'réquisitions → audience, pas décision');
});
t('mesure annoncée : « réalisée » rabaissée en « annoncée »', () => {
  const r = v(base({ evenements: [evt({ type: 'mesure_etablissement', acteur: 'Rectorat', realisation: 'realisee', texte: 'Le rectorat met en place une cellule d’écoute.', citation: 'Le rectorat va mettre en place une cellule d\'écoute dans les prochaines semaines' })] }));
  assert.equal(r.evenements[0].realisation, 'annoncee');
});
t('appel / caractère définitif : un acte écrit, jamais un nom de juridiction ni une absence', () => {
  const ij = { nature: 'condamnation', date: null, citation_date: null, citation: 'condamné mardi l\'enseignant à quatre ans de prison dont un an avec sursis' };
  const a = v(base({ issue_judiciaire: { ...ij, appel: 'OUI', citation_appel: 'La cour d\'appel de Rouen', definitive: 'OUI', citation_definitive: 'Le parquet avait requis cinq ans' } }));
  assert.equal(a.issue.appel, 'INCONNU'); assert.equal(a.issue.definitive, 'INCONNU');
  assert.ok(a.ecartes.some((e) => e.raison === 'APPEL_NON_ETABLI_PAR_ACTE') && a.ecartes.some((e) => e.raison === 'FINALITE_NON_ETABLIE_PAR_LE_TEXTE'));
  const b = v(base({ issue_judiciaire: { ...ij, nature: 'relaxe', appel: 'INCONNU', definitive: 'INCONNU' } }));
  assert.equal(b.issue, null, 'nature « relaxe » absente de la citation de la décision');
});
t('déclarations : institution nommée conservée ; parent / témoin / citation inventée écartés', () => {
  const r = v(base({ declarations: [
    { acteur: 'La rectrice', type_acteur: 'education_nationale', a_propos: 'suspension', portee: 'affaire', citation: 'Nous avons suspendu l\'enseignant dès le signalement et nous accompagnons les familles' },
    { acteur: 'Une voisine', type_acteur: 'temoin', a_propos: 'ressenti', portee: 'affaire', citation: 'Nous avons suspendu l\'enseignant dès le signalement et nous accompagnons les familles' },
    { acteur: 'Le maire', type_acteur: 'collectivite', a_propos: 'x', portee: 'affaire', citation: 'Nous allons tout faire pour que cela ne se reproduise jamais plus à Rouen' },
  ] }));
  assert.equal(r.declarations.length, 1); assert.deepEqual(r.ecartes.map((e) => e.raison.replace(/\(.*\)/, '')), ['ACTEUR_NON_PUBLIABLE', 'CITATION_ABSENTE_DU_CORPS']);
});
t('déclarations de PARENTS : propos exact entre guillemets, attribution générique (jamais de prénom), courts ; accusation nominative, gestes reprochés (proche de victime), nombre de plaintes et témoin non parent écartés ; jamais un fait établi', () => {
  const corps = 'Une mère d’élève, Julie*, dit : « Avant cette plainte, il y a eu des signalements de familles qui remontent à avril dernier ». Un père lâche : « Qu’est-ce qu’ils attendent ? Que ce type recommence ? ». Elle ajoute : « nous sommes arrivés à une dizaine de plaintes dans cette affaire ». Un père déclare : « Nos enfants n’ont pas été protégés par l’institution ». Un autre dit : « ma fille m’a raconté des choses graves ».';
  const dp = (acteur, citation, type_acteur = 'parent') => ({ acteur, type_acteur, a_propos: 'x', portee: 'affaire', citation });
  const r = verifier(base({ declarations: [dp('Julie*, mère d’une élève', 'Avant cette plainte, il y a eu des signalements de familles qui remontent à avril dernier'), dp('Un père', 'Qu’est-ce qu’ils attendent ? Que ce type recommence ?'), dp('Une mère', 'nous sommes arrivés à une dizaine de plaintes dans cette affaire'),
    dp('Un père d’élève', 'Nos enfants n’ont pas été protégés par l’institution'), dp('Un parent', 'ma fille m’a raconté des choses graves'), dp('Un voisin', 'Avant cette plainte, il y a eu des signalements de familles', 'temoin')] }), { corps, publieLe: PUB });
  assert.deepEqual(r.declarations.map((x) => [x.acteur, x.citation]), [['Une mère d’enfant concerné', 'Avant cette plainte, il y a eu des signalements de familles qui remontent à avril dernier'], ['Un père d’enfant concerné', 'Nos enfants n’ont pas été protégés par l’institution']]);
  assert.ok(!/Julie/.test(JSON.stringify(r.declarations)), 'aucun prénom, même d’emprunt');
  assert.deepEqual(r.ecartes.map((e) => e.raison.replace(/\(.*\)/, '')), ['PAROLE_PARENT_ACCUSATOIRE', 'NOMBRE_EXACT_ENFANTS', 'PROCHE_DE_VICTIME', 'ACTEUR_NON_PUBLIABLE']);
});
t('portée : une autre affaire ou un territoire sont classés à part (pas dans la fiche) ; une portée absente est écartée (échec fermé)', () => {
  const cit = "condamné mardi l'enseignant à quatre ans de prison dont un an avec sursis";
  const r = v(base({ evenements: [
    evt({ texte: 'Le tribunal a condamné l’enseignant à quatre ans de prison dont un an avec sursis.', citation: cit, portee: 'autre_affaire' }),
    evt({ texte: 'Le parquet avait requis cinq ans.', citation: 'Le parquet avait requis cinq ans', portee: 'territoire' }),
    evt({ texte: 'Le parquet avait requis cinq ans.', citation: 'Le parquet avait requis cinq ans', portee: undefined }),
    evt({ texte: 'Le parquet avait requis cinq ans.', citation: 'Le parquet avait requis cinq ans', portee: 'etablissement' }),
  ] }));
  assert.deepEqual(r.hors_perimetre.map((h) => h.portee), ['autre_affaire', 'territoire']);
  assert.deepEqual(r.ecartes.map((e) => e.raison), ['PORTEE_NON_ETABLIE']); assert.equal(r.evenements.length, 1);
});
t('déclaration : le propos doit être entre guillemets dans la source (discours indirect refusé)', () => {
  const corps = 'La rectrice a reconnu un échec collectif dans cette affaire de périscolaire. Elle a déclaré : « Nous avons failli à notre devoir de protection des enfants ».';
  const d = (citation) => ({ acteur: 'La rectrice', type_acteur: 'education_nationale', a_propos: 'x', portee: 'affaire', citation });
  const r = verifier(base({ declarations: [d('a reconnu un échec collectif dans cette affaire de périscolaire'), d('Nous avons failli à notre devoir de protection des enfants')] }), { corps, publieLe: PUB });
  assert.equal(r.declarations.length, 1); assert.equal(r.ecartes[0].raison, 'PROPOS_NON_ENTRE_GUILLEMETS');
});
t('document d’une autre affaire ou ambigu : rien n’est extrait', () => {
  for (const p of ['AUTRE_AFFAIRE', 'AFFAIRE_SOEUR', 'AMBIGU']) {
    const r = v(base({ pertinence: p, faits_rapportes: [{ texte: 'x', citation: 'condamné mardi l\'enseignant' }], evenements: [evt({ texte: 'condamné', citation: 'condamné mardi l\'enseignant' })] }));
    assert.equal(r.evenements.length + r.faits.length, 0);
  }
  assert.equal(v(null).pertinence, 'AMBIGU', 'réponse illisible → ambigu, jamais pertinent');
});

// ---------------- composition & qualification ----------------
const carte = (statut = 'condamnation non définitive') => ({ case_id: 'FR-TEST-0001', etablissement: 'Lycée Test', commune: 'Rouen', type_structure: 'lycée', role_mis_en_cause: 'enseignant', type_affaire: 'atteinte sexuelle', statut_judiciaire: statut });
const doc = (media = 'France 3', url = 'https://exemple.test/a', date = '2025-12-05', acces = 'libre', origine = 'memoire') => ({ media, url, publication_date: date, acces, origine, motif: acces === 'libre' ? undefined : '403' });
const vv = (o = {}) => ({ pertinence: 'CETTE_AFFAIRE', pertinence_raison: '', noms: ['Jean Dupont'], faits: [], evenements: [], issue: null, declarations: [], lacunes: [], ecartes: [], ...o });
const E = (o) => ({ portee: 'affaire', type: 'decision', acteur: 'Tribunal', texte: 'Le tribunal de Rouen a condamné l’enseignant à quatre ans de prison.', date: '2025-12-04', date_nature: 'evenement', realisation: 'non_applicable', citation: 'condamné à quatre ans', ...o });
const ISSUE = (o = {}) => ({ nature: 'condamnation', date: '2025-12-04', date_nature: 'evenement', appel: 'INCONNU', definitive: 'INCONNU', citation: 'condamné à quatre ans', citation_appel: null, citation_definitive: null, ...o });
const ext = (d, x) => ({ doc: d, v: vv(x) });
const riche = [
  ext(doc('France 3', 'https://x.test/1', '2025-12-05'), { faits: [{ texte: 'Selon la presse, un enseignant était poursuivi pour atteintes sexuelles.', citation: 'c' }], issue: ISSUE(), evenements: [
    E(), E({ type: 'plainte', acteur: 'Famille', texte: 'Une plainte est déposée.', date: '2024-03-04', citation: 'p' }), E({ type: 'mesure_etablissement', acteur: 'Rectorat', texte: 'Le rectorat suspend l’enseignant.', date: null, date_nature: 'article', realisation: 'realisee', citation: 's' })],
    declarations: [{ acteur: 'La rectrice', type_acteur: 'education_nationale', a_propos: 'suspension', citation: 'Nous avons suspendu l’enseignant' }] }),
  ext(doc('ICI', 'https://x.test/2', '2025-12-05'), { issue: ISSUE(), evenements: [E({ texte: 'Le tribunal de Rouen a condamné l’enseignant à quatre ans de prison, selon ICI.' })] }),
];
t('affaire riche, état cohérent : READY, déroulé daté trié, décision corroborée, réaction attribuée, inconnues calculées', () => {
  const r = composer({ c: carte(), extractions: riche, aujourdhui: '2026-10-18' });
  assert.equal(r.qualification, 'READY', JSON.stringify(r.blocages));
  const d = r.dossier;
  assert.deepEqual(d.deroule.map((e) => e.type), ['plainte', 'decision', 'mesure_etablissement'], 'plainte (2024) → décision (4 déc.) → mesure sans date écrite, rangée à sa date de parution (5 déc.)');
  assert.equal(d.deroule.filter((e) => e.type === 'decision').length, 1, 'une décision rapportée par deux sources = une entrée');
  assert.equal(d.deroule.find((e) => e.type === 'decision').sources_complementaires.length, 1);
  assert.equal(d.reactions[0].attribution, 'POSITION_ATTRIBUEE'); assert.ok(d.reactions[0].source.url);
  assert.ok(d.inconnues.some((i) => /Appel et caractère définitif/.test(i)));
  assert.equal(d.statut_affiche, 'condamnation non définitive'); assert.equal(d.appel, false);
  assert.match(d.etat_actuel[0], /^Le tribunal|^Selon/);
  for (const e of d.deroule) assert.ok(e.source.url && e.source.media, 'chaque étape porte sa source');
});
t('mesure sans confirmation de réalisation : annoncée comme telle ; échéance future : « À venir »', () => {
  const r = composer({ c: carte(), aujourdhui: '2026-10-18', extractions: [ext(doc(), { issue: ISSUE(), evenements: [E(), E({ type: 'mesure_etablissement', acteur: 'Rectorat', texte: 'Le rectorat met en place une cellule d’écoute.', date: null, date_nature: 'article', realisation: 'annoncee', citation: 'va' }), E({ type: 'audience', texte: 'L’audience d’appel est fixée au 16 novembre.', date: '2026-11-16', citation: 'a' })] })] });
  assert.ok(r.dossier.deroule.some((e) => /^Mesure annoncée, sans confirmation/.test(e.texte)));
  assert.ok(r.dossier.deroule.some((e) => /^À venir : /.test(e.texte)));
  assert.ok(r.attention.some((a) => a.code === 'ECHEANCE_A_VENIR'));
});
t('ÉTAT CONTRADICTOIRE entre sources (condamné / relaxé, non ordonnables) → BLOQUE', () => {
  const r = composer({ c: carte(), extractions: [ext(doc(), { issue: ISSUE({ date: null, date_nature: 'article' }) }), ext(doc('Autre', 'https://x.test/9'), { issue: ISSUE({ nature: 'relaxe', date: null, date_nature: 'article' }) })] });
  assert.equal(r.qualification, 'BLOQUE'); assert.ok(r.blocages.some((b) => b.code === 'STATUT_CONTRADICTOIRE'));
  // FR-2026-0032 (audit du 28/11/2026) : le classement d'une plainte ANTÉRIEURE (2022, rouverte) n'est pas l'issue de la procédure jugée en 2025 — deux procédures, aucune contradiction.
  const gap = composer({ c: carte('condamnation non définitive'), extractions: [ext(doc(), { issue: ISSUE({ date: '2025-11-26', citation: 'condamné à quatre ans' }) }),
    ext(doc('BFM DICI', 'https://x.test/10'), { issue: ISSUE({ nature: 'classement', date: null, date_nature: 'article', citation: 'une plainte antérieure visant le même enseignant a été classée par le parquet en décembre 2022, avant d’être rouverte' }) })] });
  assert.ok(!gap.blocages.some((b) => b.code === 'STATUT_CONTRADICTOIRE'), JSON.stringify(gap.blocages));
  // …mais le classement de LA procédure (sans marque d'antériorité) reste une contradiction.
  const vrai = composer({ c: carte('condamnation non définitive'), extractions: [ext(doc(), { issue: ISSUE({ date: null, date_nature: 'article' }) }),
    ext(doc('BFM DICI', 'https://x.test/11'), { issue: ISSUE({ nature: 'classement', date: null, date_nature: 'article', citation: 'l’enquête a été classée sans suite' }) })] });
  assert.ok(vrai.blocages.some((b) => b.code === 'STATUT_CONTRADICTOIRE'));
  // Le MOT seul ne décide pas : « plainte antérieure classée », sans date, ou daté APRÈS la condamnation, reste une contradiction à trancher.
  const sansDate = composer({ c: carte('condamnation non définitive'), extractions: [ext(doc(), { issue: ISSUE({ date: '2025-11-26', citation: 'condamné à quatre ans' }) }),
    ext(doc('BFM DICI', 'https://x.test/12'), { issue: ISSUE({ nature: 'classement', date: null, date_nature: 'article', citation: 'une plainte antérieure a été classée' }) })] });
  assert.ok(sansDate.blocages.some((b) => b.code === 'STATUT_CONTRADICTOIRE'), 'mot seul suffisant');
  const apres = composer({ c: carte('condamnation non définitive'), extractions: [ext(doc(), { issue: ISSUE({ date: '2025-11-26', citation: 'condamné à quatre ans' }) }),
    ext(doc('BFM DICI', 'https://x.test/13'), { issue: ISSUE({ nature: 'classement', date: null, date_nature: 'article', citation: 'la procédure rouverte a été classée en mars 2026' }) })] });
  assert.ok(apres.blocages.some((b) => b.code === 'STATUT_CONTRADICTOIRE'), 'classement POSTÉRIEUR écarté comme antérieur');
});
t('carte « relaxe/non-lieu/classement » sans décision de relaxe lue → BLOQUE (R5) ; avec la décision → pas de blocage', () => {
  const sans = composer({ c: carte('relaxe / non-lieu / classement'), extractions: riche });
  assert.ok(sans.blocages.some((b) => b.code === 'ETAT_NON_ETAYE' || b.code === 'ETAT_CARTE_PERIME_OU_CONTREDIT'));
  const avec = composer({ c: carte('relaxe / non-lieu / classement'), extractions: [ext(doc(), { issue: ISSUE({ nature: 'relaxe' }), evenements: [E({ texte: 'Le tribunal a relaxé l’enseignant.', citation: 'relaxé' }), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.ok(!avec.blocages.length, JSON.stringify(avec.blocages));
});
// D4 (référentiel 05/12, décisions JUD-02/JUD-03 d'Adrien) : attente CHANGÉE par la doctrine, pas par le code. Avant : BLOQUE (ETAT_CARTE_PERIME_OU_CONTREDIT).
t('D4 · carte en retard sur les sources (mise en examen → condamnation citée) → fiche PROPOSABLE (A_REVOIR) à l’état des sources, transition proposée à la Maintenance, carte non modifiée', () => {
  const c0 = carte('mise en examen');
  const r = composer({ c: c0, extractions: riche });
  assert.equal(r.qualification, 'A_REVOIR', JSON.stringify(r.blocages)); assert.deepEqual([r.proposition_etat.de, r.proposition_etat.vers], ['mise en examen', 'condamnation non définitive']);
  assert.ok(r.proposition_etat.preuve?.citation, 'preuve citée exigée');
  assert.equal(r.dossier.statut_affiche, 'condamnation non définitive');
  assert.ok(r.attention.some((a) => a.code === 'ETAT_CARTE_EN_RETARD' && a.niveau === 'majeur'));
  assert.equal(c0.statut_judiciaire, 'mise en examen', 'la fiche ne modifie jamais la carte');
});
t('D4 · négatifs : décision sans citation → BLOQUE ; contradiction de même rang → BLOQUE ; étape plus avancée sans citation → BLOQUE', () => {
  const sansCitation = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { issue: ISSUE({ citation: '' }), evenements: [E(), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.ok(sansCitation.blocages.some((b) => b.code === 'ETAT_CARTE_PERIME_OU_CONTREDIT'), JSON.stringify(sansCitation.blocages));
  assert.equal(sansCitation.dossier.statut_affiche, 'mise en examen');
  const memeRang = composer({ c: carte('relaxe / non-lieu / classement'), extractions: riche });
  assert.ok(memeRang.blocages.length, 'inversion d’issue jamais proposée');
  const proces = composer({ c: carte('enquête'), extractions: [ext(doc(), { evenements: [E({ type: 'mise_en_examen', texte: 'Il a été mis en examen.', citation: '', date: '2024-05-02' }), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.ok(proces.blocages.some((b) => b.code === 'ETAT_CARTE_PERIME_OU_CONTREDIT') || proces.dossier.statut_affiche === 'enquête', 'sans citation, l’état de la carte n’est jamais dépassé');
});
t('« condamnation définitive » sur la carte sans finalité écrite → BLOQUE ; finalité écrite → plus de blocage sur ce point', () => {
  assert.ok(composer({ c: carte('condamnation définitive'), extractions: riche }).blocages.length);
  const ok = composer({ c: carte('condamnation définitive'), extractions: [ext(doc(), { issue: ISSUE({ definitive: 'OUI', citation_definitive: 'décision définitive' }), evenements: [E(), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.ok(!ok.blocages.length, JSON.stringify(ok.blocages));
});
t('appel rapporté par un acte : la fiche le dit, la décision reste non définitive', () => {
  const r = composer({ c: carte(), extractions: [ext(doc(), { issue: ISSUE({ appel: 'OUI', citation_appel: 'ont fait appel' }), evenements: [E(), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.equal(r.dossier.appel, true); assert.match(r.dossier.etat_actuel[1], /appel est rapporté/); assert.equal(r.qualification, 'READY');
});
t('aucune source lisible, ou sous HOLD → BLOQUE ; source pauvre (< 2 étapes, aucune parole) → PAS_D_ENRICHISSEMENT', () => {
  assert.ok(composer({ c: carte(), extractions: [ext(doc('Le Parisien', 'https://x.test/p', '2025-12-04', 'inaccessible'), {})] }).blocages.some((b) => b.code === 'AUCUNE_SOURCE_LISIBLE_ET_PERTINENTE'));
  assert.ok(composer({ c: carte(), extractions: riche, holds: new Set(['FR-TEST-0001']) }).blocages.some((b) => b.code === 'HOLD'));
  const pauvre = composer({ c: carte('plainte'), extractions: [ext(doc(), { evenements: [E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.equal(pauvre.qualification, 'PAS_D_ENRICHISSEMENT');
});
t('document ambigu ou d’une affaire sœur : non utilisé, signalé ; il ne nourrit pas la fiche', () => {
  const r = composer({ c: carte(), extractions: [...riche, ext(doc('Sœur', 'https://x.test/s'), { pertinence: 'AFFAIRE_SOEUR', evenements: [E({ texte: 'Autre', citation: 'x' })] }), ext(doc('Flou', 'https://x.test/f'), { pertinence: 'AMBIGU' })] });
  assert.equal(r.dossier.deroule.length, 3); assert.ok(r.attention.some((a) => a.code === 'DOC_IDENTITE_AMBIGUE'));
  assert.equal(r.qualification, 'A_REVOIR', 'une identité ambiguë est un point majeur : jamais READY sans regard humain');
});
t('divergence de chiffres entre deux sources : signalée, qualification A_REVOIR', () => {
  const r = composer({ c: carte(), extractions: [
    ext(doc('A', 'https://x.test/a'), { issue: ISSUE({ citation: 'quatre ans dont un an avec sursis' }), evenements: [E({ texte: 'Le tribunal a condamné l’enseignant à quatre ans de prison dont un an avec sursis.', citation: 'quatre ans dont un an avec sursis' }), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] }),
    ext(doc('B', 'https://x.test/b'), { issue: ISSUE({ citation: 'quatre ans dont trois ans ferme' }), evenements: [E({ texte: 'Le tribunal a condamné l’enseignant à quatre ans de prison dont trois ans fermes.', citation: 'quatre ans dont trois ans ferme' })] }),
  ] });
  assert.ok(r.attention.some((a) => a.code === 'DIVERGENCE_ENTRE_SOURCES'), JSON.stringify(r.attention.map((a) => a.code)));
  assert.equal(r.qualification, 'A_REVOIR'); assert.ok(r.dossier.inconnues.some((i) => /Divergence entre sources/.test(i)));
});
t('garde finale : un nom de mis en cause qui aurait franchi les gardes est anonymisé (« l’enseignant », rôle de la carte), signalé, jamais publié ni bloquant', () => {
  const r = composer({ c: carte(), extractions: [ext(doc(), { noms: ['Jean Dupont'], issue: ISSUE(), evenements: [E({ texte: 'Le tribunal a condamné Jean Dupont.' }), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.ok(!r.blocages.some((b) => b.code === 'NOM_MIS_EN_CAUSE_DANS_LA_FICHE'), JSON.stringify(r.blocages));
  assert.ok(!/Dupont/.test(JSON.stringify(r.dossier)));
  assert.ok(r.dossier.deroule.some((e) => e.texte === 'Le tribunal a condamné l’enseignant.'), JSON.stringify(r.dossier.deroule));
  assert.ok(r.attention.some((a) => a.code === 'NOM_MIS_EN_CAUSE_ANONYMISE'));
});
t('attribution : une phrase sans sujet institutionnel est attribuée au média ; un nom propre initial garde sa majuscule', () => {
  assert.equal(attribue('Anne Hidalgo a été entendue au Sénat', 'Le Parisien'), 'Selon Le Parisien, Anne Hidalgo a été entendue au Sénat');
  assert.equal(attribue('l’enseignant a été condamné', 'France 3'), 'Selon France 3, l’enseignant a été condamné');
  assert.equal(attribue('Le tribunal a condamné l’enseignant', 'France 3'), 'Le tribunal a condamné l’enseignant');
});
t('même acte, même jour écrit, deux sources → UNE entrée (la phrase la plus complète), l’autre en corroboration', () => {
  const a = ext(doc('A', 'https://x.test/a'), { issue: ISSUE(), evenements: [E({ type: 'audience', texte: 'Le prévenu s’est exprimé à l’audience.', date: '2025-11-03', citation: 'a' })] });
  const b = ext(doc('B', 'https://x.test/b'), { evenements: [E({ type: 'audience', texte: 'À l’audience, le prévenu a reconnu les faits tout en disant ne pas s’en souvenir.', date: '2025-11-03', citation: 'b' })] });
  const r = composer({ c: carte(), extractions: [a, b] });
  const au = r.dossier.deroule.filter((e) => e.type === 'audience');
  assert.equal(au.length, 1); assert.match(au[0].texte, /reconnu les faits/); assert.equal(au[0].sources_complementaires.length, 1);
});
t('aucun contenu fabriqué : une source qui n’apporte rien produit des blocs VIDES, pas du remplissage', () => {
  const r = composer({ c: carte('enquête'), extractions: [ext(doc(), {})] });
  assert.deepEqual([r.dossier.deroule.length, r.dossier.reactions.length, r.dossier.faits], [0, 0, undefined]);
  assert.equal(r.qualification, 'PAS_D_ENRICHISSEMENT');
});

// ---------------- compatibilité avec la proposition « APPROUVER LA FICHE » ----------------
const TYPES_PAGE = ['fait_rapporte', 'signalement', 'plainte', 'enquete', 'garde_a_vue', 'mise_en_examen', 'renvoi', 'audience', 'decision', 'appel', 'mesure_etablissement', 'mesure_collectivite', 'mesure_etat', 'communication_parquet', 'prise_de_parole', 'mobilisation', 'contexte', 'contradiction'];
t('le dossier généré a la forme des dossiers de data/hub-matiere (types connus de la page, sources libres, réactions attribuées)', () => {
  const r = composer({ c: carte(), extractions: riche, aujourdhui: '2026-10-18' });
  for (const e of r.dossier.deroule) { assert.ok(TYPES_PAGE.includes(e.type), e.type); assert.equal(e.source.acces, 'libre'); assert.ok(['evenement', 'approximative', 'article', 'inconnue'].includes(e.date_nature)); }
  for (const x of r.dossier.reactions) { assert.ok(['PAROLE_ETABLIE', 'POSITION_ATTRIBUEE'].includes(x.validation) && x.portee === 'affaire' && x.acteur && x.source.url); }
  assert.ok(Array.isArray(r.dossier.etat_actuel) && Array.isArray(r.dossier.inconnues));
});
t('proposition Telegram : message annonce fiche automatique, qualification et points d’attention ; bouton APPROUVER valable ; hash = empreinte du dossier', () => {
  const c = carte();
  const r = composer({ c, extractions: [...riche, ext(doc('Flou', 'https://x.test/f'), { pertinence: 'AMBIGU' })] });
  const generation = { contrat: 'x', modele: 'm', genere_le: '2026-10-18', qualification: r.qualification, blocages: r.blocages, attention: r.attention, ecartes: r.ecartes, sources: [{ acces: 'libre', pertinence: 'CETTE_AFFAIRE' }, { acces: 'libre', pertinence: 'AMBIGU' }] };
  const p = payloadFiche({ c, dossier: { hub: null, d: r.dossier, verifie_le: '2026-10-18' }, sourcesNeon: [], nbEvenements: 0, previewBase: null, generation });
  assert.equal(p.page.hash, hashDossier(r.dossier));
  const m = messageFiche(p);
  for (const re of [/FICHE INDIVIDUELLE À APPROUVER/, /PRODUITE AUTOMATIQUEMENT · qualification A_REVOIR/, /Points d’attention/, /Inconnues/, /Ce n’est pas la publication de l’affaire/]) assert.match(m, re);
  assert.equal(boutonValable('VALIDATE', p), true);
  assert.ok(!/Dupont/.test(JSON.stringify(p) + m));
});
t('un dossier généré BLOQUÉ n’est jamais proposable ; fichier d’une autre version ou d’une autre affaire ignoré', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sny-fiches-'));
  const w = (id, o) => writeFileSync(join(dir, `${id}.json`), JSON.stringify(o));
  const g = (q) => ({ genere_le: '2026-10-18', qualification: q, blocages: [], attention: [], ecartes: [], sources: [] });
  w('FR-A', { version: 'fiche-generee-1', case_id: 'FR-A', dossier: {}, generation: g('BLOQUE') });
  w('FR-B', { version: 'fiche-generee-1', case_id: 'FR-B', dossier: {}, generation: g('READY') });
  w('FR-C', { version: 'autre', case_id: 'FR-C', dossier: {}, generation: g('READY') });
  const u = pathToFileURL(dir + '/');
  assert.equal(dossierGeneree('FR-A', u).proposable, false);
  assert.equal(dossierGeneree('FR-B', u).proposable, true);
  assert.equal(dossierGeneree('FR-C', u), null);
  assert.equal(dossierGeneree('FR-B', pathToFileURL(mkdtempSync(join(tmpdir(), 'sny-vide-')) + '/')), null);
});
t('rendu public : ni extrait littéral ni détail des éléments écartés ; rendu complet : traçabilité', () => {
  const c = carte();
  const r = composer({ c, extractions: [ext(doc(), { noms: ['Jean Dupont'], issue: ISSUE({ citation: 'CITATION-SECRETE' }), evenements: [E({ citation: 'CITATION-SECRETE' }), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })], ecartes: [{ element: 'declaration', raison: 'NOM_MIS_EN_CAUSE', extrait: 'Jean Dupont' }] })] });
  const generation = { contrat: 'x', modele: 'm', genere_le: '2026-10-18', qualification: r.qualification, blocages: r.blocages, attention: r.attention, ecartes: r.ecartes, trace: r.trace, stats: r.stats, cout: { appels: 0, cache: 0, input_tokens: 0, output_tokens: 0, cout_usd: null }, sources: [{ url: 'https://exemple.test/a', media: 'France 3', acces: 'libre', origine: 'memoire', pertinence: 'CETTE_AFFAIRE' }] };
  const pub = rendreMarkdown({ c, dossier: r.dossier, generation }, { complet: false });
  assert.ok(!/CITATION-SECRETE|Dupont/.test(pub)); assert.match(pub, /Inconnues et limites documentaires/);
  assert.match(rendreMarkdown({ c, dossier: r.dossier, generation }, { complet: true }), /CITATION-SECRETE/);
});

t('une « issue » qui n’en est pas une (remise en liberté) ne remplace pas l’état tiré des événements ; l’état « mise en examen » reste établi', () => {
  const r0 = v(base({ issue_judiciaire: { nature: 'autre', date: null, citation_date: null, citation: "condamné mardi l'enseignant à quatre ans de prison dont un an avec sursis", appel: 'INCONNU', definitive: 'INCONNU' } }));
  assert.equal(r0.issue, null); assert.match(r0.ecartes[0].raison, /^NATURE_HORS_ISSUES_RETENUES/);
  const r = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { issue: null, evenements: [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’animateur.', date: '2026-07-10', citation: 'm' }), E({ type: 'garde_a_vue', texte: 'L’animateur a été placé en garde à vue.', date: '2026-07-06', citation: 'g' })] })] });
  assert.ok(!r.blocages.length, JSON.stringify(r.blocages));
});
t('décision sans phrase extraite : phrase structurée (nature + date), jamais la citation brute (âge, nom, nombre d’enfants)', () => {
  const r = composer({ c: carte(), extractions: [ext(doc(), { issue: ISSUE({ citation: 'Le sexagénaire a été condamné par trois élèves CITATION-BRUTE' }), evenements: [E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' }), E({ type: 'audience', texte: 'L’audience s’est tenue.', date: '2025-11-03' })] })] });
  assert.match(r.dossier.etat_actuel[0], /^Selon France 3, une condamnation est rapportée \(décision du 4 décembre 2025\)\.$/);
  assert.ok(!/CITATION-BRUTE|sexagénaire/.test(JSON.stringify(r.dossier)));
});

t('âge du mis en cause (même par tranche) et nombre de familles plaignantes : écartés ; « plusieurs familles » autorisé', () => {
  const corps = "Un homme d'une trentaine d'années a été mis en examen. Quatorze familles ont déposé plainte. Plusieurs familles se sont regroupées.";
  const f = (texte, citation) => ({ portee: 'affaire', texte, citation });
  const r = verifier(base({ faits_rapportes: [f("Un homme d'une trentaine d'années a été mis en examen.", "Un homme d'une trentaine d'années a été mis en examen"), f('Quatorze familles ont déposé plainte.', 'Quatorze familles ont déposé plainte'), f('Plusieurs familles se sont regroupées.', 'Plusieurs familles se sont regroupées')] }), { corps, publieLe: PUB });
  assert.deepEqual(r.ecartes.map((e) => e.raison), ['AGE_MIS_EN_CAUSE', 'NOMBRE_EXACT_ENFANTS']); assert.equal(r.faits.length, 1);
});
t('sans décision : la phrase d’état est celle de l’étape qui fait l’état (mise en examen), pas la dernière mentionnée ; citations → attention « à relire »', () => {
  const r = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’animateur.', date: '2026-07-10', citation: 'm' }), E({ type: 'enquete', texte: 'L’enquête se poursuit.', date: null, date_nature: 'article', citation: 'e' })], declarations: [{ acteur: 'Le maire', type_acteur: 'collectivite', a_propos: 'x', citation: 'Il y aura un avant et un après dans cette commune' }] })] });
  assert.match(r.dossier.etat_actuel[0], /mis en examen/); assert.ok(r.attention.some((a) => a.code === 'CITATIONS_A_RELIRE'));
});

t('source LUE et jugée « autre affaire » mais citée par une étape approuvée : jamais « non relue » ; les indices de rattachement sont dits, l’étape est conservée (défaut Rezé : tableau et point « à trancher » se contredisaient)', () => {
  const c = carte();
  const U = 'https://exemple.test/a', U2 = 'https://exemple.test/b';
  const r = composer({ c, extractions: [ext(doc('France 3', U), { issue: ISSUE(), evenements: [E(), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  const generation = { contrat: 'x', modele: 'm', genere_le: '2026-11-18', qualification: r.qualification, blocages: r.blocages, attention: r.attention, ecartes: r.ecartes, trace: r.trace, stats: r.stats, cout: { appels: 0, cache: 0, input_tokens: 0, output_tokens: 0, cout_usd: null },
    sources: [{ url: U, media: 'France 3', acces: 'libre', origine: 'memoire', pertinence: 'CETTE_AFFAIRE' },
      { url: U2, media: 'Autre média', acces: 'libre', origine: 'memoire', pertinence: 'AUTRE_AFFAIRE', rattachement: { statut: 'NON_RATTACHABLE', commune: true, role: true, structure: false, soeurs: 0 } }] };
  const dossier = { ...r.dossier, deroule: r.dossier.deroule.map((e, i) => (i === 0 ? { ...e, sources_complementaires: [{ media: 'Autre média', url: U2, publie_le: '2025-12-05', acces: 'libre' }] } : e)) };
  const pub = rendreMarkdown({ c, dossier, generation }, { complet: false });
  const ligne = pub.split('\n').find((l) => l.includes(U2) && l.startsWith('|'));
  assert.match(ligne, /RELUE ET jugée « autre affaire » par la lecture automatique/);
  assert.match(ligne, /CONSERVÉE ; rattachement à trancher par l’éditeur \(indices : commune présente, rôle présent, structure NON nommée, aucune autre affaire proche dans la commune\)/);
  assert.doesNotMatch(ligne, /non relue/);
  // Une ERREUR du modèle (réseau, quota) n'est pas un jugement : la source n'est jamais dite « jugée » ni « rattachée ».
  const generation2 = { ...generation, sources: [generation.sources[0], { url: U2, media: 'Autre média', acces: 'libre', origine: 'memoire', pertinence: 'AMBIGU', raison: 'extraction indisponible' }] };
  const ligne2 = rendreMarkdown({ c, dossier, generation: generation2 }, { complet: false }).split('\n').find((l) => l.includes(U2) && l.startsWith('|'));
  assert.match(ligne2, /lecture automatique INDISPONIBLE à ce passage \(erreur du modèle, aucun jugement sur la source\)/); assert.doesNotMatch(ligne2, /RELUE ET jugée/);
});

t('le nom d’un avocat rangé par le modèle parmi les « mis en cause » (variance) ne bloque pas la fiche quand il n’est que le libellé d’une réaction ; le même nom dans une étape ou une citation reste une fuite (défaut Rezé 19/11 : fiche BLOQUÉE à tort)', () => {
  const D = { acteur: 'Me Paul Martin, avocat de la défense', type_acteur: 'avocat_defense', a_propos: 'x', citation: 'Il y a une forme d’hypersensibilité qu’il a du mal à masquer' };
  const ok = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { noms: ['Paul Martin'], evenements: [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’animateur.', date: '2026-07-10', citation: 'm' })], declarations: [D] })] });
  assert.ok(!ok.blocages.some((x) => x.code === 'NOM_MIS_EN_CAUSE_DANS_LA_FICHE'), JSON.stringify(ok.blocages));
  assert.ok(ok.dossier.reactions.some((r) => /Paul Martin/.test(r.acteur)), 'la réaction nommée est conservée');
  const fuite = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { noms: ['Paul Martin'], evenements: [E({ type: 'mise_en_examen', texte: 'Selon Le Monde, Paul Martin a été mis en examen.', date: '2026-07-10', citation: 'm' })] })] });
  assert.ok(!fuite.blocages.some((x) => x.code === 'NOM_MIS_EN_CAUSE_DANS_LA_FICHE'), JSON.stringify(fuite.blocages));
  assert.ok(fuite.dossier.deroule.some((e) => e.texte === 'Selon Le Monde, l’enseignant a été mis en examen.'), 'le nom dans une étape est anonymisé');
});
t('E5 (03/12, Saint-Genès, arbitrage Adrien « anonymiser, ne pas bloquer ») : étape et citation nommant le mis en cause conservées, nom remplacé (entre crochets dans la citation), signalé ; le nom n’est jamais publié', () => {
  const D = { acteur: 'Me Paul Martin, avocat des familles', type_acteur: 'avocat_victimes', a_propos: 'x', citation: 'Les familles attendaient que M. Durand réponde enfin de ses actes devant la cour' };
  const r = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { noms: ['Gilles Durand'], evenements: [
    E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’enseignant.', date: '2026-07-10', citation: 'm' }),
    E({ type: 'fait_rapporte', texte: 'Selon France Info, Gilles Durand a été décrit par ses collègues comme discret.', date: null, date_nature: 'article', citation: 'd' })], declarations: [D] })] });
  assert.ok(!r.blocages.some((x) => x.code === 'NOM_MIS_EN_CAUSE_DANS_LA_FICHE'), JSON.stringify(r.blocages));
  assert.ok(!/Durand/.test(JSON.stringify(r.dossier)), 'le nom ne figure nulle part dans la fiche');
  assert.ok(r.dossier.deroule.some((e) => e.texte === 'Selon France Info, l’enseignant a été décrit par ses collègues comme discret.'), 'l’étape est conservée, anonymisée');
  assert.ok(r.dossier.reactions.some((x) => x.citations[0].texte.includes('que [l’enseignant] réponde')), JSON.stringify(r.dossier.reactions));
  assert.ok(r.dossier.reactions.some((x) => /Paul Martin/.test(x.acteur)), 'l’avocat nommé reste nommé');
  assert.ok(r.attention.some((a) => a.code === 'NOM_MIS_EN_CAUSE_ANONYMISE'), 'l’anonymisation est signalée dans la proposition');
});
t('Saint-Genès 03/12 (arbitrage « liens oui, posts non ») : une ADRESSE d’article qui contient le nom ne bloque pas la fiche (lien affiché « Média, date ↗ ») ; elle est marquée et le relais social ne l’utilise jamais', () => {
  const url = 'https://www.franceinfo.fr/justice/il-cachait-bien-son-jeu-gilles-durand-ex-instituteur-juge_8306718.html';
  const r = composer({ c: carte('mise en examen'), extractions: [ext(doc('franceinfo', url), { noms: ['Gilles Durand'], evenements: [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’enseignant.', date: '2026-07-10', citation: 'm' })] })] });
  assert.ok(!r.blocages.some((x) => x.code === 'NOM_MIS_EN_CAUSE_DANS_LA_FICHE'), JSON.stringify(r.blocages));
  const s = r.dossier.deroule.find((e) => e.source?.url === url)?.source;
  assert.ok(s?.url_nomme === true, JSON.stringify(r.dossier.deroule));
  const fuite = composer({ c: carte('mise en examen'), extractions: [ext(doc('franceinfo', url), { noms: ['Gilles Durand'], evenements: [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen Gilles Durand.', date: '2026-07-10', citation: 'm' })] })] });
  assert.ok(!/Durand/.test(JSON.stringify(fuite.dossier, (k, v) => (k === 'url' ? undefined : v))), 'le texte reste anonymisé');
  const M = matiereApprouvee({ entree: { sources: [{ url, media: 'franceinfo' }] }, dossier: { hub: null, d: r.dossier }, empreinteApprouvee: hashDossier(r.dossier), wording: wordingSite });
  assert.ok(!M.sources.has(url), 'source à adresse nominative absente de la matière sociale');
});

t('doublons : une mesure rapportée sous deux étiquettes = un fait ; une déclaration qui répète le déroulé est écartée ; deux déclarations par acteur au plus', () => {
  const D = (acteur, citation) => ({ acteur, type_acteur: 'parquet', a_propos: 'x', portee: 'affaire', citation });
  const r = composer({ c: carte('mise en examen'), extractions: [
    ext(doc('A', 'https://x.test/a'), { evenements: [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’animateur.', date: '2026-07-10', citation: 'm' }), E({ type: 'mesure_etablissement', acteur: 'Rectorat', texte: 'Le rectorat a suspendu l’enseignant en mars.', date: null, date_nature: 'article', realisation: 'realisee', citation: 's' })],
      declarations: [D('La procureure', 'Le juge a mis en examen l’animateur aujourd’hui même'), D('La procureure', 'De nombreuses auditions ont été menées dans ce dossier'), D('La procureure', 'Les investigations se poursuivent pour identifier toutes les victimes'), D('La procureure', 'Un signalement a été adressé par la direction académique en mars')] }),
    ext(doc('B', 'https://x.test/b'), { evenements: [E({ type: 'mesure_etat', acteur: 'Éducation nationale', texte: 'L’enseignant a été suspendu en mars par le rectorat.', date: null, date_nature: 'article', realisation: 'realisee', citation: 's2' })] }),
  ] });
  assert.equal(r.dossier.deroule.filter((e) => /^mesure_/.test(e.type)).length, 1);
  assert.equal(r.dossier.reactions.length, 2);
  assert.deepEqual(r.ecartes.map((e) => e.raison), ['DECLARATION_REDONDANTE_AVEC_LE_DEROULE', 'ACTEUR_DEJA_REPRESENTE']);
});

t('âge d’un enfant et propos sur un proche de victime : écartés ; deux mesures distinctes d’un même article ne fusionnent pas', () => {
  const corps = "Le parquet précise : « la mère d'une fillette de 5 ans s'inquiétait pour sa fille ». Plaintes de parents de fillettes âgées de 4 et 5 ans. « Le service reste ouvert à toutes les familles concernées » a dit le maire.";
  const r = verifier(base({ faits_rapportes: [{ portee: 'affaire', texte: 'Des parents de fillettes âgées de 4 et 5 ans ont porté plainte.', citation: 'Plaintes de parents de fillettes âgées de 4 et 5 ans' }], declarations: [
    { acteur: 'Le parquet', type_acteur: 'parquet', a_propos: 'x', portee: 'affaire', citation: "la mère d'une fillette de 5 ans s'inquiétait pour sa fille" },
    { acteur: 'Le maire', type_acteur: 'collectivite', a_propos: 'x', portee: 'affaire', citation: 'Le service reste ouvert à toutes les familles concernées' }] }), { corps, publieLe: PUB });
  assert.deepEqual(r.ecartes.map((e) => e.raison), ['AGE_ENFANT', 'PROCHE_DE_VICTIME']); assert.equal(r.declarations.length, 1);
  const m = (texte, c) => E({ type: 'mesure_collectivite', acteur: 'Mairie', texte, date: null, date_nature: 'article', realisation: 'realisee', citation: c });
  const c = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: [m('La mairie a organisé une réunion publique avec les parents.', 'a'), m('La mairie a mis en place une cellule d’écoute pour les parents.', 'b'), E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’animateur.', date: '2026-07-10', citation: 'm' })] })] });
  assert.equal(c.dossier.deroule.filter((e) => /^mesure_/.test(e.type)).length, 2);
});

// ---------------- synthèse visuelle, mesures, citations récupérées ----------------
const SIT = (r) => r.dossier.situation;
t('synthèse : condamnation → bloc rouge « Condamnation » (date + autorité), suite « Aucun appel rapporté » ; relaxe → vert ; appel rapporté → orange', () => {
  const cond = composer({ c: carte(), extractions: [ext(doc(), { issue: ISSUE(), evenements: [E({ acteur: 'Tribunal correctionnel de Rouen' }), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.deepEqual([SIT(cond).decision.titre, SIT(cond).decision.cat, SIT(cond).decision.meta, SIT(cond).suite.titre, SIT(cond).suite.cat], ['Condamnation', 'red', '4 décembre 2025 · Tribunal correctionnel de Rouen', 'Aucun appel rapporté', 'blue']);
  const rel = composer({ c: carte('relaxe / non-lieu / classement'), extractions: [ext(doc(), { issue: ISSUE({ nature: 'relaxe' }), evenements: [E({ texte: 'Le tribunal a relaxé l’enseignant.', citation: 'relaxé' }), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.deepEqual([SIT(rel).decision.titre, SIT(rel).decision.cat], ['Relaxe', 'green']);
  assert.ok(SIT(rel).suite.lignes[0].includes('ne mentionne de recours') && !/non définitive/.test(JSON.stringify(SIT(rel))), 'pas de « non définitive » appliqué à une relaxe ou un classement');
  const app = composer({ c: carte(), extractions: [ext(doc(), { issue: ISSUE({ appel: 'OUI', citation_appel: 'ont fait appel' }), evenements: [E(), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.deepEqual([SIT(app).suite.titre, SIT(app).suite.cat], ['Appel rapporté', 'orange']);
  // Défaut Rezé (17/11/2026) : condamnation + appel + procès en appel programmé du 16 au 18 novembre — le bloc de situation disait seulement « Décision non définitive ».
  const proces = (aujourdhui, extra = []) => composer({ c: carte(), aujourdhui, extractions: [ext(doc(), { issue: ISSUE({ appel: 'OUI', citation_appel: 'ont fait appel' }),
    evenements: [E(), E({ type: 'audience', acteur: 'cour d’appel de Rennes', texte: 'Selon France 3, le procès en appel est programmé du 16 au 18 novembre 2026 devant la cour d’appel de Rennes.', date: '2026-11-16', citation: 'p' }), ...extra] })] });
  const avant = proces('2026-11-10'), pendant = proces('2026-11-18');
  assert.ok(SIT(avant).suite.lignes.some((l) => /^Procès en appel : selon France 3, le procès en appel est programmé du 16 au 18 novembre 2026/i.test(l)), 'le procès en appel annoncé figure dans le bloc de situation');
  assert.ok(!SIT(avant).suite.lignes.some((l) => /Aucun article lu ne rapporte/.test(l)), 'dates pas encore atteintes : rien à dire sur le déroulement');
  assert.ok(SIT(pendant).suite.lignes.some((l) => /Aucun article lu ne rapporte le déroulement ni l’issue de ce procès en appel/.test(l)), 'dates atteintes sans source sur le déroulement : jamais présenté comme tenu ni jugé');
  assert.ok(!/s’est tenu|a été jugé|a été rejugé/.test(JSON.stringify(SIT(pendant))));
  assert.match(pendant.dossier.etat_actuel[2], /^Procès en appel/);
  assert.ok(!SIT(app).suite.lignes.some((l) => /Procès en appel/.test(l)), 'sans audience d’appel programmée : aucune ligne');
  // Après l'annonce, une source rapporte la TENUE (réquisitions, délibéré) : la ligne le dit, et ne prétend plus « aucun article ne rapporte le déroulement » (défaut Rezé 19/11).
  const tenu = proces('2026-11-19', [E({ type: 'audience', acteur: 'cour d’appel de Rennes', texte: 'Selon France 3, huit ans de prison ont été requis le 18 novembre 2026 ; l’affaire est mise en délibéré au 5 janvier 2027.', date: '2026-11-18', citation: 'r' })]);
  assert.ok(SIT(tenu).suite.lignes.some((l) => /^Procès en appel : .*sera|programmé/i.test(l) && /huit ans de prison ont été requis le 18 novembre 2026/.test(l)), 'annonce + fait rapporté dans la même ligne');
  assert.ok(!SIT(tenu).suite.lignes.some((l) => /Aucun article lu ne rapporte/.test(l)), 'plus de « aucun article ne rapporte le déroulement » quand une source le rapporte');
  assert.ok(!/condamné en appel|a été jugé en appel/.test(JSON.stringify(SIT(tenu))), 'jamais une issue déduite des réquisitions');
});
t('synthèse : une mise en examen n’est jamais présentée comme une condamnation ; sans décision → « Issue de la procédure à documenter » + présomption d’innocence ; audience future → « Prochaine étape »', () => {
  const mee = composer({ c: carte('mise en examen'), aujourdhui: '2026-10-18', extractions: [ext(doc(), { evenements: [E({ type: 'mise_en_examen', acteur: 'parquet de Rennes', texte: 'Le juge a mis en examen l’animateur.', date: '2026-07-10', citation: 'm' }), E({ type: 'garde_a_vue', texte: 'L’animateur a été placé en garde à vue.', date: '2026-07-06', citation: 'g' })] })] });
  assert.deepEqual([SIT(mee).decision.titre, SIT(mee).decision.cat, SIT(mee).decision.meta, SIT(mee).suite.titre], ['Mise en examen', 'blue', '10 juillet 2026 · Parquet de Rennes', 'Issue de la procédure à documenter']);
  assert.ok(!/condamn/i.test(JSON.stringify(SIT(mee))) && SIT(mee).suite.lignes.some((l) => /présumée innocente/.test(l)));
  const fut = composer({ c: carte('mise en examen'), aujourdhui: '2026-10-18', extractions: [ext(doc(), { evenements: [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’animateur.', date: '2026-07-10', citation: 'm' }), E({ type: 'audience', texte: 'Le procès est fixé au 22 février.', date: '2027-02-22', citation: 'p' })] })] });
  assert.deepEqual([SIT(fut).suite.label, SIT(fut).suite.titre], ['Prochaine étape', 'Audience le 22 février 2027']);
});
t('synthèse : date omise si les sources divergent ; aucune mesure connue → aucune ligne de mesure ; aucun état établi → aucun bloc', () => {
  const div = composer({ c: carte('mise en examen'), extractions: [ext(doc('A', 'https://x.test/a'), { evenements: [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’animateur.', date: '2026-09-22', citation: 'm' })] }), ext(doc('B', 'https://x.test/b'), { evenements: [E({ type: 'mise_en_examen', texte: 'L’animateur a été mis en examen par le juge.', date: '2026-09-21', citation: 'n' })] })] });
  assert.ok(!/2[12] septembre/.test(SIT(div).decision.meta ?? ''), 'aucun jour choisi entre deux sources : la synthèse affiche au plus le mois');
  assert.ok(!(SIT(div).suite.lignes || []).some((l) => /Mesure/.test(l)));
  const rien = composer({ c: carte('enquête'), extractions: [ext(doc(), {})] });
  assert.equal(rien.dossier.situation, undefined);
});
t('synthèse : une mesure documentée apparaît en ligne distincte de la décision ; une mesure annoncée est dite annoncée', () => {
  const r = composer({ c: carte(), extractions: [ext(doc(), { issue: ISSUE(), evenements: [E(), E({ type: 'mesure_etablissement', acteur: 'Rectorat', texte: 'Le rectorat a suspendu l’enseignant en mars.', date: null, date_nature: 'article', realisation: 'realisee', citation: 's' }), E({ type: 'mesure_collectivite', acteur: 'Mairie', texte: 'La mairie va ouvrir une cellule d’écoute.', date: null, date_nature: 'article', realisation: 'annoncee', citation: 'c' })] })] });
  const l = SIT(r).suite.lignes.join(' | ');
  assert.match(l, /Mesure institutionnelle \(distincte de la décision judiciaire\) : le rectorat a suspendu/); assert.match(l, /Mesure annoncée, sans confirmation/);
});
t('mesures : même mot-clé (mis à pied / suspendu), même réalisation → un seul fait ; annonce ≠ mise en œuvre → deux faits ; mots-clés différents → deux faits', () => {
  const m = (texte, realisation, date = null) => E({ type: 'mesure_collectivite', acteur: 'Mairie', texte, date, date_nature: date ? 'evenement' : 'article', realisation, citation: 'x' });
  const n = (...evs) => composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’animateur.', date: '2026-07-10', citation: 'm' }), ...evs] })] }).dossier.deroule.filter((e) => /^mesure_/.test(e.type)).length;
  assert.equal(n(m('L’animateur a été mis à pied à titre conservatoire le 28 juin.', 'realisee', '2026-06-28'), m('L’animateur a été suspendu quand l’affaire a éclaté en juin.', 'realisee')), 1);
  assert.equal(n(m('L’animateur a été suspendu.', 'realisee'), m('La mairie annonce la suspension de l’animateur.', 'annoncee')), 2);
  assert.equal(n(m('L’animateur a été suspendu.', 'realisee'), m('La mairie a ouvert une cellule d’écoute.', 'realisee')), 2);
});
t('citation récupérée : la phrase de la source désignée par un ancrage est retenue si elle soutient le texte ; sinon refus', () => {
  const corps = "La mairie a publié un communiqué. Elle y annonce la suspension d'un animateur du centre de loisirs dès vendredi. Le conseil se réunira plus tard.";
  const cit = "Elle y annonce la suspension d'un animateur du centre de loisirs dès vendredi, après avoir reçu les parents";
  assert.equal(recupererCitation(corps, cit, "Selon Sud Ouest, la mairie annonce la suspension d'un animateur du centre de loisirs."), "Elle y annonce la suspension d'un animateur du centre de loisirs dès vendredi.");
  assert.equal(recupererCitation(corps, cit, "Selon Sud Ouest, la mairie a licencié le directeur et fermé définitivement l'école."), null, 'texte non soutenu par la phrase');
  assert.equal(recupererCitation(corps, "Le préfet a ordonné la fermeture immédiate de tous les centres de loisirs du département", 'Le préfet a ordonné la fermeture de tous les centres.'), null, 'ancrage absent de la source');
  const r = verifier(base({ evenements: [evt({ type: 'mesure_etablissement', realisation: 'realisee', texte: "Selon Sud Ouest, la mairie annonce la suspension d'un animateur du centre de loisirs.", citation: cit, acteur: 'Mairie' })] }), { corps, publieLe: PUB });
  assert.equal(r.evenements.length, 1); assert.equal(r.recuperees, 1); assert.equal(r.evenements[0].realisation, 'annoncee'); assert.ok(corps.includes(r.evenements[0].citation));
});

// ---------------- qualité : fragments, sources contributrices, issue favorable, décomptes, meilleur groupe ----------------
t('propos-fragment : la phrase de la source est jointe si elle est sûre, sinon le fragment est écarté ; un propos complet reste', () => {
  const corps = "La direction diocésaine prend acte de cette décision et dit condamner avec la plus grande fermeté ces comportements, a-t-elle écrit. Le maire a déclaré : « Il y aura un avant et un après ». L'avocat a ajouté : « de différentes enquêtes préliminaires » sont ouvertes selon lui, dit Jean Dupont.";
  const d = (acteur, citation, type_acteur = 'institution') => ({ acteur, type_acteur, a_propos: 'x', portee: 'affaire', citation });
  const corpsGuil = corps.replace('dit condamner avec la plus grande fermeté ces comportements', 'dit « condamner avec la plus grande fermeté » ces comportements').replace('« de différentes enquêtes préliminaires » sont ouvertes selon lui, dit Jean Dupont', '« de différentes enquêtes préliminaires » sont ouvertes selon Jean Dupont');
  const r = verifier(base({ declarations: [d('La direction diocésaine', 'condamner avec la plus grande fermeté'), d('Le maire', 'Il y aura un avant et un après', 'collectivite'), d('L’avocat', 'de différentes enquêtes préliminaires', 'avocat_victimes')] }), { corps: corpsGuil, publieLe: PUB });
  assert.equal(r.declarations.length, 2);
  assert.ok(r.declarations[0].contexte && r.declarations[0].contexte.includes('prend acte'), 'contexte joint au fragment');
  assert.equal(r.declarations[1].contexte, undefined, 'propos complet : pas de contexte');
  assert.deepEqual(r.ecartes.map((e) => e.raison), ['FRAGMENT_SANS_CONTEXTE'], 'le contexte contient un nom de mis en cause → fragment écarté');
  const c = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’animateur.', date: '2026-07-10', citation: 'm' }), E({ type: 'garde_a_vue', texte: 'L’animateur a été placé en garde à vue.', date: '2026-07-06', citation: 'g' })], declarations: [r.declarations[0]] })] });
  assert.match(c.dossier.reactions[0].paraphrase, /^Contexte dans l’article \(France 3\) : La direction diocésaine prend acte/);
});
t('sources contributrices : une page jugée pertinente sans aucun élément retenu (palmarès) n’est pas un « article lu » du dossier', () => {
  const r = composer({ c: carte('mise en examen'), extractions: [ext(doc('A', 'https://x.test/a'), { evenements: [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’animateur.', date: '2026-07-10', citation: 'm' }), E({ type: 'garde_a_vue', texte: 'L’animateur a été placé en garde à vue.', date: '2026-07-06', citation: 'g' })] }), ext(doc('Palmarès', 'https://x.test/p'), {})] });
  assert.ok(r.dossier.inconnues.some((i) => /ne repose que sur 1 article lu \(A\)/.test(i)), JSON.stringify(r.dossier.inconnues));
  assert.equal(r.stats.sources_contributrices, 1);
});
t('issue favorable (relaxe/non-lieu/classement) portée par une seule source : A_REVOIR ; deux sources : pas de réserve ; condamnation unique : pas de réserve', () => {
  const rel = (m, u) => ext(doc(m, u), { issue: ISSUE({ nature: 'classement' }), evenements: [E({ texte: 'Le parquet a classé l’affaire sans suite.', citation: 'classé sans suite' }), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] });
  const un = composer({ c: carte('relaxe / non-lieu / classement'), extractions: [rel('Blog', 'https://x.test/1')] });
  assert.ok(un.attention.some((a) => a.code === 'ISSUE_FAVORABLE_SOURCE_UNIQUE')); assert.equal(un.qualification, 'A_REVOIR');
  const deux = composer({ c: carte('relaxe / non-lieu / classement'), extractions: [rel('Blog', 'https://x.test/1'), rel('Presse', 'https://x.test/2')] });
  assert.ok(!deux.attention.some((a) => a.code === 'ISSUE_FAVORABLE_SOURCE_UNIQUE'));
  const cond = composer({ c: carte(), extractions: [ext(doc(), { issue: ISSUE(), evenements: [E(), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.ok(!cond.attention.some((a) => a.code === 'ISSUE_FAVORABLE_SOURCE_UNIQUE'));
});
t('décomptes : un nombre élevé de plaintes est écarté (victimes déguisées) ; « au moins deux plaintes » reste', () => {
  const corps = "Vingt-deux plaintes, soit 22 plaintes, ont été recensées. L'animateur est visé par au moins deux plaintes.";
  const f = (texte, citation) => ({ portee: 'affaire', texte, citation });
  const r = verifier(base({ faits_rapportes: [f('22 plaintes ont été recensées.', '22 plaintes, ont été recensées'), f('L’animateur est visé par au moins deux plaintes.', "L'animateur est visé par au moins deux plaintes")] }), { corps, publieLe: PUB });
  assert.equal(r.faits.length, 1); assert.equal(r.ecartes[0].raison, 'NOMBRE_EXACT_ENFANTS');
});
t('fusion : un événement rejoint le groupe le PLUS proche, pas le premier compatible (détention provisoire ≠ remise en liberté)', () => {
  const dec = (texte, date = null) => E({ type: 'decision', texte, date, date_nature: date ? 'evenement' : 'article', citation: 'x' });
  const r = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’Atsem.', date: '2025-07-31', citation: 'm' }),
    dec('L’Atsem a été placée en détention provisoire à la maison d’arrêt de Nîmes.'), dec('La cour d’appel a ordonné la remise en liberté sous contrôle judiciaire de l’Atsem.', '2025-08-14'), dec('L’Atsem a été remise en liberté le 14 août, en attendant les conclusions de l’enquête.')] })] });
  const ds = r.dossier.deroule.filter((e) => e.type === 'decision');
  assert.equal(ds.length, 2, JSON.stringify(ds.map((x) => x.texte)));
  assert.ok(ds.some((x) => /détention provisoire/.test(x.texte)) && ds.some((x) => /remise en liberté/.test(x.texte)));
});

t('issue au conditionnel (« aurait été classée sans suite ») : jamais une issue ; le conditionnel des FAITS (« se seraient déroulés ») ne la bloque pas', () => {
  const corps = "L'enquête aurait été classée sans suite faute d'éléments. Le tribunal a condamné l'enseignant pour des faits qui se seraient déroulés entre 2017 et 2019.";
  const ij = (nature, citation) => ({ nature, date: null, citation_date: null, appel: 'INCONNU', definitive: 'INCONNU', citation });
  const a = verifier(base({ issue_judiciaire: ij('classement', "L'enquête aurait été classée sans suite faute d'éléments") }), { corps, publieLe: PUB });
  assert.equal(a.issue, null); assert.equal(a.ecartes[0].raison, 'ISSUE_AU_CONDITIONNEL');
  const b = verifier(base({ issue_judiciaire: ij('condamnation', "Le tribunal a condamné l'enseignant pour des faits qui se seraient déroulés entre 2017 et 2019") }), { corps, publieLe: PUB });
  assert.equal(b.issue.nature, 'condamnation');
});

t('deux passes : union des éléments vérifiés (une décision vue par une seule passe est gardée), pertinence la plus réservée, issue instable écartée', () => {
  const corps = "Le tribunal a condamné l'enseignant le 4 décembre 2025. La cour d'appel a ordonné la remise en liberté de l'enseignant le 14 août.";
  const p1 = verifier(base({ evenements: [evt({ texte: "Le tribunal a condamné l'enseignant.", citation: "Le tribunal a condamné l'enseignant le 4 décembre 2025" })] }), { corps, publieLe: PUB });
  const p2 = verifier(base({ evenements: [evt({ texte: "La cour d'appel a ordonné la remise en liberté de l'enseignant.", citation: "La cour d'appel a ordonné la remise en liberté de l'enseignant le 14 août" })] }), { corps, publieLe: PUB });
  const f = fusionnerPasses([p1, p2]);
  assert.equal(f.evenements.length, 2, 'la décision vue par une seule passe est conservée');
  assert.equal(fusionnerPasses([p1]).evenements.length, 1);
  const ambigu = verifier(base({ pertinence: 'AMBIGU' }), { corps, publieLe: PUB });
  const g = fusionnerPasses([p1, ambigu]);
  assert.equal(g.pertinence, 'AMBIGU'); assert.equal(g.evenements.length, 0, 'désaccord de pertinence : rien n’est utilisé');
  const iss = (nature, cit) => verifier(base({ issue_judiciaire: { nature, date: null, citation_date: null, appel: 'INCONNU', definitive: 'INCONNU', citation: cit } }), { corps, publieLe: PUB });
  const h = fusionnerPasses([iss('condamnation', "Le tribunal a condamné l'enseignant le 4 décembre 2025"), iss('condamnation', "Le tribunal a condamné l'enseignant le 4 décembre 2025")]);
  assert.equal(h.issue.nature, 'condamnation');
  const fauxCorps = "Le tribunal a condamné l'enseignant. Il a aussi relaxé l'enseignant pour un autre fait.";
  const i1 = verifier(base({ issue_judiciaire: { nature: 'condamnation', date: null, citation_date: null, appel: 'INCONNU', definitive: 'INCONNU', citation: "Le tribunal a condamné l'enseignant" } }), { corps: fauxCorps, publieLe: PUB });
  const i2 = verifier(base({ issue_judiciaire: { nature: 'relaxe', date: null, citation_date: null, appel: 'INCONNU', definitive: 'INCONNU', citation: "Il a aussi relaxé l'enseignant pour un autre fait" } }), { corps: fauxCorps, publieLe: PUB });
  const k = fusionnerPasses([i1, i2]);
  assert.equal(k.issue, null); assert.ok(k.ecartes.some((e) => e.raison === 'ISSUE_INSTABLE_ENTRE_PASSES'));
});

t('cache du modèle : une réponse vide ({}), nulle ou sans pertinence n’est pas une extraction (jamais servie ni écrite — FR-2026-0047, 31/10/2026)', () => {
  assert.equal(extractionValide({}), false); assert.equal(extractionValide(null), false); assert.equal(extractionValide(undefined), false);
  assert.equal(extractionValide('x'), false); assert.equal(extractionValide({ evenements: [] }), false);
  assert.equal(extractionValide({ pertinence: 'CETTE_AFFAIRE', evenements: [] }), true);
});

t('fonction unique + accusation (« la plainte visant le chef des animateurs ») : jamais READY sans regard humain ; une direction qui agit ou parle ne déclenche rien', () => {
  const ev = (texte) => [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’animateur.', date: '2026-07-10', citation: 'm' }), E({ type: 'plainte', texte, date: '2026-07-01', citation: 'p' })];
  const a = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: ev('Les parents ont déposé une plainte visant le chef des animateurs de l’école.') })] });
  assert.ok(a.attention.some((x) => x.code === 'FONCTION_IDENTIFIANTE')); assert.equal(a.qualification, 'A_REVOIR');
  const b = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: ev('Les parents ont déposé une plainte visant l’animateur de l’école.') })] });
  assert.ok(!b.attention.some((x) => x.code === 'FONCTION_IDENTIFIANTE')); assert.equal(b.qualification, 'READY');
  const c = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: [...ev('Les parents ont déposé une plainte.'), E({ type: 'mesure_etablissement', texte: 'Le directeur a annoncé une réunion avec les familles.', date: null, date_nature: 'article', realisation: 'realisee', citation: 'r' })] })] });
  assert.ok(!c.attention.some((x) => x.code === 'FONCTION_IDENTIFIANTE'), 'le directeur qui agit, sans accusation : rien');
});

t('appel ANNONCÉ : la synthèse le dit (orange « Appel annoncé »), pas « Aucun appel rapporté » ; appel interjeté prouvé : inchangé', () => {
  const ann = composer({ c: carte(), extractions: [ext(doc(), { issue: ISSUE(), evenements: [E(), E({ type: 'appel', acteur: 'Avocat', texte: 'L’avocat a annoncé qu’il ferait appel.', date: null, date_nature: 'article', citation: 'a' })] })] });
  assert.deepEqual([ann.dossier.situation.suite.titre, ann.dossier.situation.suite.cat], ['Appel annoncé', 'orange']);
  assert.ok(ann.dossier.inconnues.some((i) => /Appel : annoncé/.test(i)) && !ann.dossier.inconnues.some((i) => /aucun article consulté ne dit si la décision a été contestée/.test(i)));
  assert.match(ann.dossier.etat_actuel[1], /appel est annoncé/);
  const non = composer({ c: carte(), extractions: [ext(doc(), { issue: ISSUE(), evenements: [E(), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.equal(non.dossier.situation.suite.titre, 'Aucun appel rapporté');
});
t('attribution : « le document indique » retiré ; un reproche fait à une institution est toujours attribué au média (jamais écrit comme un fait) et signalé', () => {
  assert.equal(attribue('Selon le document, une plainte a été déposée', 'Le Parisien'), 'Selon Le Parisien, une plainte a été déposée');
  assert.equal(attribue('Le document indique que l’enquête est ouverte', 'ici'), 'Selon ici, l’enquête est ouverte');
  assert.equal(attribue('Le rectorat n’a engagé aucune poursuite.', 'La Voix'), 'Selon La Voix, le rectorat n’a engagé aucune poursuite.');
  assert.equal(attribue('Le rectorat a suspendu l’enseignant.', 'La Voix'), 'Le rectorat a suspendu l’enseignant.');
  const r = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’animateur.', date: '2026-07-10', citation: 'm' }), E({ type: 'fait_rapporte', texte: 'Le rectorat n’a engagé aucune poursuite.', date: null, date_nature: 'article', citation: 'f' })] })] });
  assert.ok(r.attention.some((a) => a.code === 'REPROCHE_A_UNE_INSTITUTION')); assert.equal(r.qualification, 'A_REVOIR');
});
t('année de naissance d’une victime et décompte de fichiers : écartés (identité, détail)', () => {
  const corps = "Une ancienne élève, née en 2004, a porté plainte. Les policiers ont trouvé 2 800 fichiers sur son ordinateur. Elle a porté plainte.";
  const f = (texte, citation) => ({ portee: 'affaire', texte, citation });
  const r = verifier(base({ faits_rapportes: [f('Une ancienne élève, née en 2004, a porté plainte.', 'Une ancienne élève, née en 2004, a porté plainte'), f('Les policiers ont trouvé 2 800 fichiers.', 'Les policiers ont trouvé 2 800 fichiers sur son ordinateur'), f('Une plainte a été déposée.', 'Elle a porté plainte')] }), { corps, publieLe: PUB });
  assert.equal(r.faits.length, 1); assert.deepEqual(r.ecartes.map((e) => e.raison), ['AGE_ENFANT', 'DETAIL_GRAPHIQUE']);
});

t('nombre d’enfants avec mots intercalés (« les deux premières fillettes », « une trentaine d’enfants ») : détecté ; « deux jours avant les élèves » : non', () => {
  for (const t1 of ['les deux premières fillettes disent', 'trois jeunes élèves', 'une trentaine d’enfants', 'une dizaine de jeunes élèves']) assert.ok(RE_NOMBRE_ENFANTS.test(t1), t1);
  for (const t2 of ['deux jours avant les élèves', 'plusieurs enfants', 'trois membres du personnel', 'cinq ans de prison']) assert.ok(!RE_NOMBRE_ENFANTS.test(t2), t2);
});
t('une enquête ADMINISTRATIVE n’établit pas l’état judiciaire « enquête » (la carte « enquête » n’est alors pas étayée) ; une enquête du parquet, si', () => {
  const adm = composer({ c: carte('enquête'), extractions: [ext(doc(), { evenements: [E({ type: 'enquete', acteur: 'Ville de Paris', texte: 'Une enquête administrative a été lancée par la Ville.', date: '2025-08-01', citation: 'e' }), E({ type: 'signalement', texte: 'Un signalement a été fait au service départemental.', date: '2025-08-02', citation: 's' })] })] });
  assert.notEqual(adm.dossier.situation?.decision?.titre, 'Enquête');
  const jud = composer({ c: carte('enquête'), extractions: [ext(doc(), { evenements: [E({ type: 'enquete', acteur: 'Parquet', texte: 'Le parquet a ouvert une enquête préliminaire.', date: '2025-08-01', citation: 'e' }), E({ type: 'signalement', texte: 'Un signalement a été fait au service départemental.', date: '2025-08-02', citation: 's' })] })] });
  assert.equal(jud.dossier.situation.decision.titre, 'Enquête');
});

t('« procès » = audience de JUGEMENT tenue : une audience de remise en liberté ne fait pas passer l’état à « Audience tenue »', () => {
  const base2 = [E({ type: 'mise_en_examen', texte: 'Le juge a mis en examen l’animateur.', date: '2026-07-10', citation: 'm' })];
  const lib = composer({ c: carte('mise en examen'), aujourdhui: '2026-10-18', extractions: [ext(doc(), { evenements: [...base2, E({ type: 'audience', texte: 'La chambre de l’instruction a examiné la demande de remise en liberté.', date: '2026-08-14', citation: 'a' })] })] });
  assert.equal(lib.dossier.situation.decision.titre, 'Mise en examen'); assert.ok(!lib.blocages.length, JSON.stringify(lib.blocages));
  const jug = composer({ c: carte('mise en examen'), aujourdhui: '2026-10-18', extractions: [ext(doc(), { evenements: [...base2, E({ type: 'audience', texte: 'L’animateur a comparu devant le tribunal correctionnel.', date: '2026-09-02', citation: 'a' })] })] });
  assert.equal(jug.dossier.situation.decision.titre, 'Audience tenue');
});
t('audience RENVOYÉE (procédure distincte, FR-2026-0150 Montauban) : pas un procès tenu — la carte « mise en examen » étayée n’est plus refusée ETAT_CARTE_PERIME_OU_CONTREDIT', () => {
  const base2 = [E({ type: 'mise_en_examen', texte: 'Selon l’AFP, l’animateur a été mis en examen pour agressions sexuelles.', date: null, date_nature: 'article', citation: 'm' })];
  const renv = composer({ c: carte('mise en examen'), aujourdhui: '2026-11-28', extractions: [ext(doc(), { evenements: [...base2, E({ type: 'audience', texte: 'Selon l’AFP, l’audience du tribunal correctionnel dans une procédure distincte a été renvoyée au 1er décembre.', date: '2026-11-20', citation: 'a' })] })] });
  assert.ok(!renv.blocages.some((b) => b.code === 'ETAT_CARTE_PERIME_OU_CONTREDIT'), JSON.stringify(renv.blocages));
  // Non-régression : une audience de jugement réellement tenue reste un procès ; « renvoyé devant le tribunal » (ordonnance de renvoi) n'est pas un report.
  const tenu = composer({ c: carte('mise en examen'), aujourdhui: '2026-11-28', extractions: [ext(doc(), { evenements: [...base2, E({ type: 'audience', texte: 'Renvoyé devant le tribunal correctionnel, l’animateur a comparu le 20 novembre.', date: '2026-11-20', citation: 'a' })] })] });
  // D4 (05/12) : le procès tenu et cité n'est plus un blocage, mais il est toujours LU comme procès (transition proposée, carte non modifiée).
  assert.equal(tenu.proposition_etat?.vers, 'procès'); assert.ok(tenu.attention.some((a) => a.code === 'ETAT_CARTE_EN_RETARD'));
});
t('carte « enquête » sans aucun acte judiciaire dans les sources (seulement administratif) : réserve majeure, pas de bloc de situation, jamais READY ; un reproche visant une PERSONNE (« n’a pas été déféré ») ne déclenche pas le signal institutionnel', () => {
  const r = composer({ c: carte('enquête'), extractions: [ext(doc(), { evenements: [E({ type: 'enquete', acteur: 'Ville', texte: 'Une enquête administrative a été lancée par la Ville.', date: '2025-08-01', citation: 'e' }), E({ type: 'signalement', texte: 'Un signalement a été fait au service départemental.', date: '2025-08-02', citation: 's' }), E({ type: 'fait_rapporte', texte: 'L’animateur n’a pas été déféré.', date: null, date_nature: 'article', citation: 'd' })] })] });
  assert.equal(r.dossier.situation, undefined); assert.ok(r.attention.some((a) => a.code === 'ETAT_NON_ETAYE_PAR_LES_SOURCES')); assert.equal(r.qualification, 'A_REVOIR');
  assert.ok(!r.attention.some((a) => a.code === 'REPROCHE_A_UNE_INSTITUTION'));
});

t('appel : « a fait appel », « interjeté appel » l’établissent ; « ferait appel », « souhaite faire appel », « appel de la décision » non (intention)', () => {
  const corps = "Le tribunal a condamné l'enseignant à quatre ans de prison. L'avocat a indiqué que son client ferait appel de la décision. Le parquet a interjeté appel de la peine. L'enseignant souhaite faire appel.";
  const ij = (cit) => verifier(base({ issue_judiciaire: { nature: 'condamnation', date: null, citation_date: null, appel: 'OUI', citation_appel: cit, definitive: 'INCONNU', citation: "Le tribunal a condamné l'enseignant à quatre ans de prison" } }), { corps, publieLe: PUB }).issue.appel;
  assert.equal(ij("L'avocat a indiqué que son client ferait appel de la décision"), 'INCONNU');
  assert.equal(ij("L'enseignant souhaite faire appel"), 'INCONNU');
  assert.equal(ij("Le parquet a interjeté appel de la peine"), 'OUI');
});

t('fonction identifiante SANS déterminant (« devenu proviseur », « ancien censeur ») + mesure disciplinaire : signal majeur, jamais READY', () => {
  const r = composer({ c: carte('enquête'), extractions: [ext(doc(), { evenements: [E({ type: 'enquete', acteur: 'Parquet', texte: 'Le parquet a ouvert une enquête préliminaire.', date: '2026-03-15', citation: 'e' }), E({ type: 'mesure_etablissement', texte: 'Un ancien censeur, devenu proviseur dans deux établissements, a été mis en retrait conservatoire à titre temporaire.', date: null, date_nature: 'article', realisation: 'realisee', citation: 'm' }), E({ type: 'plainte', texte: 'Deux plaintes ont été déposées.', date: '2026-03-10', citation: 'p' })] })] });
  assert.ok(r.attention.some((a) => a.code === 'FONCTION_IDENTIFIANTE')); assert.equal(r.qualification, 'A_REVOIR');
});

t('entités HTML (laquo, ocirc, thinsp…) décodées : une citation ou un propos entre guillemets n’échoue plus à cause d’elles', () => {
  const corps = decoderEntites('Le contr&ocirc;le judiciaire impose un &eacute;loignement. Il a dit : &laquo;&thinsp;Je ne sais pas&thinsp;&raquo; &#233; &#x2019;');
  assert.ok(corps.startsWith('Le contrôle judiciaire impose un éloignement.') && /«\s*Je ne sais pas\s*»/.test(corps) && corps.endsWith('é ’'));
  assert.ok(!/&[a-z#0-9]+;/i.test(corps));
  const f = (texte, citation) => ({ portee: 'affaire', texte, citation });
  const r = verifier(base({ faits_rapportes: [f('Un contrôle judiciaire impose un éloignement.', 'Le contrôle judiciaire impose un éloignement')] }), { corps, publieLe: PUB });
  assert.equal(r.faits.length, 1);
  const d = verifier(base({ declarations: [{ acteur: 'Le maire', type_acteur: 'collectivite', a_propos: 'x', portee: 'affaire', citation: 'Je ne sais pas du tout comment faire' }] }), { corps: decoderEntites('Il a dit : &laquo;&thinsp;Je ne sais pas du tout comment faire&thinsp;&raquo; hier.'), publieLe: PUB });
  assert.equal(d.declarations.length, 1);
});

t('issue établie sans étape « décision » extraite : la chronologie porte la décision (phrase structurée, source, date écrite) ; pas de doublon si l’étape existe', () => {
  const sans = composer({ c: carte(), extractions: [ext(doc(), { issue: ISSUE(), evenements: [E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' }), E({ type: 'audience', texte: 'Le procès s’est tenu devant le tribunal correctionnel.', date: '2025-11-03' })] })] });
  const ds = sans.dossier.deroule.filter((e) => e.type === 'decision');
  assert.equal(ds.length, 1); assert.equal(ds[0].texte, 'Selon France 3, une condamnation est rapportée (décision du 4 décembre 2025).'); assert.equal(ds[0].date, '2025-12-04');
  assert.ok(sans.trace.some((t1) => t1.ref.startsWith('deroule') && t1.preuves?.[0]?.citation === 'condamné à quatre ans'));
  const avec = composer({ c: carte(), extractions: [ext(doc(), { issue: ISSUE(), evenements: [E(), E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.equal(avec.dossier.deroule.filter((e) => e.type === 'decision').length, 1);
});

// ---------------- promotion après approbation ----------------
const D1 = { etat_actuel: ['x'], deroule: [], inconnues: [], statut_affiche: 'enquête' };
const gen = (d = D1, proposable = true) => ({ d, proposable });
const rev = (h, by = 'Adrien (Telegram, fiche)', dec = 'validé') => [{ reviewed_by: by, decision: dec, comment: `[Fiche approuvée 1a2b3c4d] FR-T-1 hash=${h}` }];
const ctx = (o = {}) => ({ id: 'FR-T-1', generee: gen(), revues: rev(hashDossier(D1)), isoles: { dossiers: {} }, hubs: [], cases: [{ case_id: 'FR-T-1' }], holds: new Set(), ...o });
t('promotion : permise seulement si l’approbation d’Adrien porte l’empreinte exacte du dossier généré', () => {
  const r = decider(ctx()); assert.equal(r.ok, true); assert.equal(r.hash, hashDossier(D1));
  assert.equal(decider(ctx({ revues: [] })).motif, 'AUCUNE_APPROBATION');
  assert.equal(decider(ctx({ revues: rev('0000000000000000') })).motif, 'EMPREINTE_APPROUVEE_DIFFERENTE');
  assert.equal(decider(ctx({ revues: rev(hashDossier(D1), 'import-script') })).motif, 'AUCUNE_APPROBATION', 'un tiers n’approuve rien');
  assert.equal(decider(ctx({ revues: rev(hashDossier(D1), 'Adrien (x)', 'à corriger') })).motif, 'AUCUNE_APPROBATION');
});
t('promotion : fiche non proposable, affaire non publique, HOLD, dossier déjà présent (jamais d’écrasement) → refus', () => {
  assert.equal(decider(ctx({ generee: gen(D1, false) })).motif, 'FICHE_GENEREE_ABSENTE_OU_NON_PROPOSABLE');
  assert.equal(decider(ctx({ generee: null })).motif, 'FICHE_GENEREE_ABSENTE_OU_NON_PROPOSABLE');
  assert.equal(decider(ctx({ cases: [] })).motif, 'AFFAIRE_NON_PUBLIQUE');
  assert.equal(decider(ctx({ holds: new Set(['FR-T-1']) })).motif, 'HOLD');
  assert.equal(decider(ctx({ isoles: { dossiers: { 'FR-T-1': {} } } })).motif, 'DOSSIER_DEJA_PRESENT_PAS_D_ECRASEMENT');
  assert.equal(decider(ctx({ hubs: [{ dossiers: { 'FR-T-1': {} } }] })).motif, 'HUB_EMPREINTE_AVANT_ABSENTE_DU_MANIFESTE'); // dossier de Hub : remplacé seulement sur sa base exacte (contrat hub-application)
});
t('promotion : le dossier inscrit garde l’empreinte approuvée, les autres dossiers sont intacts', () => {
  const avant = { _meta: { a: 1 }, dossiers: { AUTRE: { x: 1 } } };
  const apres = inscrire(avant, 'FR-T-1', D1, hashDossier(D1));
  assert.equal(hashDossier(apres.dossiers['FR-T-1']), hashDossier(D1)); assert.deepEqual(apres.dossiers.AUTRE, { x: 1 }); assert.equal(apres._meta.a, 1);
  assert.equal(avant.dossiers['FR-T-1'], undefined, 'entrée non mutée');
  assert.throws(() => inscrire(avant, 'FR-T-1', D1, '0000000000000000'));
});

// ---------------- découverte & identité ----------------
t('requêtes de découverte : sans guillemets ni arrondissement ; structure non nommée → description ; commune inconnue → aucune requête', () => {
  const q = requetesDecouverte({ etablissement: 'École Aqueduc', commune: 'Paris 10e', role_mis_en_cause: 'animateur', type_structure: 'école', type_affaire: 'x' });
  assert.ok(q.every((x) => !/["«]/.test(x) && !/10e/.test(x)) && /Aqueduc Paris/.test(q[0]));
  assert.ok(requetesDecouverte({ etablissement: 'Lycée non nommé', commune: 'Rouen', role_mis_en_cause: 'enseignant', type_structure: 'lycée', type_affaire: 'atteinte sexuelle' })[0].startsWith('lycée Rouen enseignant'));
  assert.deepEqual(requetesDecouverte({ etablissement: 'Collège non nommé', commune: 'commune non précisée', role_mis_en_cause: 'x', type_structure: 'collège', type_affaire: 'x' }), []);
});
t('affaires sœurs : même commune (arrondissements confondus) ou même structure', () => {
  const toutes = [{ case_id: 'A', etablissement: 'École Aqueduc', commune: 'Paris 10e' }, { case_id: 'B', etablissement: 'École Aqueduc', commune: 'Paris 10e' }, { case_id: 'C', etablissement: 'École Boulard', commune: 'Paris 14e' }, { case_id: 'D', etablissement: 'Lycée Test', commune: 'Rouen' }];
  assert.deepEqual(affairesSoeurs(toutes[0], toutes).map((x) => x.case_id), ['B', 'C']);
  assert.deepEqual(affairesSoeurs(toutes[3], toutes), []);
});
// ---------------- rattachement source ↔ affaire ----------------
const A15 = { case_id: 'A', etablissement: 'École Vigée Lebrun', commune: 'Paris 15e' };
const B15 = { case_id: 'B', etablissement: 'École Émeriau', commune: 'Paris 15e' };
const D15 = { case_id: 'D', etablissement: 'École Vigée-Lebrun (doublon)', commune: 'Paris 15e' };
const SEUL = { case_id: 'S', etablissement: 'École maternelle Julie-Victoire Daubié', commune: 'Soyaux' };
const MULTI = 'Trois hommes, dont deux animateurs périscolaires, ont été interpellés dans trois écoles de plusieurs arrondissements, dont le XVe.';
t('rattachement : sans le nom de la structure et avec une affaire sœur d’une autre structure dans la commune, la source n’établit rien', () => {
  assert.match(rattachementInsuffisant({ c: A15, corps: MULTI, toutes: [A15, B15] }), /n'est pas nommée/);
  assert.ok(rattachementInsuffisant({ c: B15, corps: MULTI, toutes: [A15, B15] }), 'symétrique : le même article n’est pas l’affaire des deux');
});
t('rattachement : article multi-affaires qui nomme la structure → exploitable pour cette affaire seulement', () => {
  const corps = `${MULTI} Les faits concernent notamment l’école Vigée Lebrun et l’école Émeriau.`;
  assert.equal(rattachementInsuffisant({ c: A15, corps, toutes: [A15, B15] }), null);
  assert.equal(rattachementInsuffisant({ c: B15, corps, toutes: [A15, B15] }), null);
  assert.ok(rattachementInsuffisant({ c: A15, corps: 'Une école Émeriau est visée.', toutes: [A15, B15] }), 'une autre structure nommée ne prouve pas celle-ci');
});
t('rattachement : le nom littéral n’est PAS exigé sans sœur dans la commune, ni pour une structure non nommée, ni sur un mot distinctif partiel', () => {
  assert.equal(rattachementInsuffisant({ c: SEUL, corps: 'Un instituteur est mis en examen à Soyaux.', toutes: [SEUL, A15] }), null);
  assert.equal(rattachementInsuffisant({ c: { ...A15, etablissement: 'École non nommée' }, corps: MULTI, toutes: [A15, B15] }), null);
  assert.equal(rattachementInsuffisant({ c: A15, corps: 'Dans l’école Lebrun, un animateur…', toutes: [A15, B15] }), null);
});
t('rattachement : une autre fiche de la même structure (doublon) n’est pas une sœur ; autre commune ou arrondissement : aucune gêne', () => {
  assert.equal(rattachementInsuffisant({ c: A15, corps: MULTI, toutes: [A15, D15] }), null);
  assert.equal(rattachementInsuffisant({ c: A15, corps: MULTI, toutes: [A15, { ...B15, commune: 'Paris 20e' }] }), null);
});
t('lecture : une feuille de style géante ne repousse plus l’article ; le texte qui suit « Il vous reste N % à découvrir » (commentaires, autres affaires) est écarté', () => {
  const css = '@font-face{font-family:a;src:url(x)}'.repeat(40);
  const lede = 'Deux plaintes ont été déposées contre un animateur du périscolaire à Colombes. '.repeat(10);
  const brut = ['Titre', css, lede, 'Cet article est réservé aux abonnés. Il vous reste 91% à découvrir.', 'Commentaire de lecteur.', 'COMPTE RENDU D’AUDIENCE - une autre affaire dans une école du 15e.'].join('\n\n');
  const lu = sansBruit(brut);
  assert.ok(lu.includes('Deux plaintes') && !/font-face/.test(lu) && !/autre affaire|Commentaire/.test(lu));
});
t('lecture : « Réservé aux abonnés » en tête d’un article, ou un extrait trop court avant le marqueur, ne coupent rien', () => {
  const article = 'L’animateur a été placé en garde à vue à Tarnos. '.repeat(30);
  assert.ok(sansBruit(['Article réservé aux abonnés', article].join('\n\n')).includes('garde à vue'));
  assert.ok(sansBruit(['Court chapeau.', 'Il vous reste 80 % à lire', article].join('\n\n')).includes('garde à vue'), 'avant le marqueur < 600 caractères : on garde tout');
});
// ---------------- énoncés collectifs, garde-fou judiciaire ----------------
const genIssue = (issue, ...urls) => ({ trace: issue ? [{ ref: 'issue_judiciaire', texte: issue, preuves: [{ url: 'https://x/a' }] }] : [], sources: urls.map((u) => ({ url: u, pertinence: 'CETTE_AFFAIRE' })) });
t('contrat d’extraction : l’énoncé collectif est étiqueté « territoire » sauf désignation nommée ; un passage nommé dans un article multi-affaires reste « affaire »', () => {
  assert.match(SYSTEME, /ÉNONCÉ COLLECTIF[^]*"territoire"[^]*sauf si la phrase nomme cette affaire[^]*au singulier[^]*JAMAIS collective/);
  assert.match(SYSTEME, /passage consacré à cette affaire[^]*restent "affaire"/);
});
t('chronologie qui rapporte un classement/verdict sans issue établie → point majeur (jamais READY avec « Aucune décision rendue ») ; décision de procédure → rien', () => {
  const classement = E({ type: 'decision', texte: 'Selon 20 Minutes, l’enquête a été classée sans suite en juin 2019.', date: '2019-06', citation: 'x' });
  const r = composer({ c: carte('enquête'), extractions: [ext(doc(), { evenements: [classement, E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2019-02-09' })] })] });
  assert.ok(r.attention.some((a) => a.code === 'DECISION_SANS_ISSUE_ETABLIE' && a.niveau === 'majeur'));
  assert.notEqual(r.qualification, 'READY');
  const procedure = E({ type: 'decision', texte: 'Le juge a placé l’animateur sous contrôle judiciaire.', date: '2025-12-04', citation: 'x' });
  const p = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: [procedure, E({ type: 'plainte', texte: 'Une plainte est déposée.', date: '2024-03-04' })] })] });
  assert.ok(!p.attention.some((a) => a.code === 'DECISION_SANS_ISSUE_ETABLIE'));
  // Condamnation déjà sourcée dans la chronologie : jamais « aucune décision rapportée » (inconnue) ; titre par défaut = issue à documenter.
  const cond = composer({ c: carte('condamnation non définitive'), extractions: [ext(doc(), { evenements: [E({ type: 'decision', texte: 'Selon CNEWS, le tribunal a condamné l’animateur à 18 mois avec sursis.', date: '2026-07-10', citation: 'x' })] })] });
  assert.ok(!cond.dossier.inconnues.some((i) => /Aucune décision rendue/.test(i)) && cond.dossier.inconnues.some((i) => /Issue de la procédure à documenter/.test(i)));
  assert.ok(!JSON.stringify(cond.dossier.situation ?? {}).includes('Aucune décision rendue'));
  // Sans jugement documenté : le libellé dit « jugement sur le fond », jamais « aucune décision » (un contrôle judiciaire, une détention ou un classement sont des décisions).
  const sans = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: [E({ type: 'mise_en_examen', texte: 'Selon CNEWS, l’animateur a été mis en examen.', date: '2026-01-10', citation: 'x' })] })] });
  assert.ok(sans.dossier.inconnues.some((i) => /Aucun jugement sur le fond n’est rapporté/.test(i)) && !JSON.stringify(sans.dossier).includes('Aucune décision rendue'));
});
t('prochaine étape ANNONCÉE ≠ issue inconnue : une audience annoncée (FR-2026-0144 : « jugé le lundi 7 décembre ») n’est jamais dite « suite inconnue » ; sans audience, la phrase historique reste', () => {
  const mee = E({ type: 'mise_en_examen', texte: 'Selon sweetfm, le mis en cause a été mis en examen le 12 novembre.', date: '2026-11-12', citation: 'x' });
  const audience = E({ type: 'audience', acteur: 'tribunal', texte: 'Selon sweetfm, le mis en cause sera jugé le lundi 7 décembre.', date: null, date_nature: 'article', citation: 'y' });
  // L'article sweetfm est de mi-novembre (le fixture par défaut, décembre 2025, rendrait l'annonce périmée).
  const avec = composer({ c: carte('mise en examen'), extractions: [ext(doc('sweetfm', 'https://exemple.test/a', '2026-11-14'), { evenements: [mee, audience] })], aujourdhui: '2026-11-16' });
  assert.ok(avec.dossier.inconnues.some((i) => /une audience est annoncée \(voir le déroulé\) ; son issue est inconnue/.test(i)), JSON.stringify(avec.dossier.inconnues));
  assert.ok(!avec.dossier.inconnues.some((i) => /la suite de la procédure est inconnue/.test(i)));
  // Audit du 28/11/2026 (FR-2026-0137) : « sera déféré ce mercredi » dans un article d'OCTOBRE n'annonce plus rien en novembre ; une audience passée sans date (JLD) non plus.
  const perimee = composer({ c: carte('mise en examen'), extractions: [ext(doc('Charente Libre', 'https://exemple.test/b', '2026-10-13'), { evenements: [mee,
    E({ type: 'renvoi', acteur: null, texte: 'Selon Charente Libre, le mis en cause sera déféré ce mercredi matin au palais de justice.', date: null, date_nature: 'article', citation: 'w' }),
    E({ type: 'audience', acteur: 'juge des libertés et de la détention', texte: 'Selon France 3, le procureur avait requis le placement en détention provisoire.', date: null, date_nature: 'article', citation: 'v' })] })], aujourdhui: '2026-11-28' });
  // L’annonce d’octobre est DÉPASSÉE par une étape datée postérieure (ici la mise en examen du fixture) : « suite inconnue », comme sur la fiche réelle FR-2026-0137.
  assert.ok(perimee.dossier.inconnues.some((i) => /la suite de la procédure est inconnue/.test(i)) && !perimee.dossier.inconnues.some((i) => /une audience est annoncée/.test(i)), JSON.stringify(perimee.dossier.inconnues));
  // Échéance RELATIVE dans un article RÉCENT (moins de 30 j) mais DÉPASSÉE : « sera jugé lundi prochain » (article du 10/11, vu le 28/11) n'est plus « à venir » ;
  // l'annonce reste au déroulé, attribuée, sans devenir une audience tenue. Le même texte vu le 12/11 est bien « à venir ».
  const relatif = (aujourdhui) => composer({ c: carte('mise en examen'), extractions: [ext(doc('sweetfm', 'https://exemple.test/c', '2026-11-10'), { evenements: [mee,
    E({ type: 'audience', acteur: 'tribunal', texte: 'Selon sweetfm, le mis en cause sera jugé lundi prochain par le tribunal correctionnel.', date: null, date_nature: 'article', citation: 'u' })] })], aujourdhui });
  const passe = relatif('2026-11-28');
  assert.ok(passe.dossier.inconnues.some((i) => /une étape avait été annoncée .voir le déroulé., mais sa date n’est pas établie ou est passée ; sa tenue et son issue ne sont pas documentées/.test(i)), JSON.stringify(passe.dossier.inconnues));
  assert.ok(passe.dossier.deroule.some((e) => /sera jugé lundi prochain/.test(e.texte) && !/^À venir/.test(e.texte)), 'annonce perdue ou dite « à venir »');
  assert.ok(!passe.dossier.deroule.some((e) => e.type === 'decision'), 'audience passée transformée en décision');
  assert.ok(relatif('2026-11-12').dossier.inconnues.some((i) => /une audience est annoncée/.test(i)));
  const demain = composer({ c: carte('mise en examen'), extractions: [ext(doc('sweetfm', 'https://exemple.test/d', '2026-11-20'), { evenements: [mee,
    E({ type: 'renvoi', acteur: null, texte: 'Selon sweetfm, il sera présenté demain à un juge.', date: null, date_nature: 'article', citation: 's' })] })], aujourdhui: '2026-11-28' });
  assert.ok(demain.dossier.inconnues.some((i) => /une étape avait été annoncée .voir le déroulé., mais sa date n’est pas établie ou est passée ; sa tenue et son issue ne sont pas documentées/.test(i)), '« demain » d’il y a 8 jours encore à venir');
  // CAS DE RÉFÉRENCE (consigne du 29/11/2026) : article du SAMEDI 21/11 « sera jugé lundi prochain », lu le 28/11. Lecture la plus proche : lundi 23/11, passé →
  // ni « à venir » ni « tenue » ; l'annonce reste au déroulé, attribuée. Le même article lu le 22/11 : « à venir ». Sans date d'article : échéance non établie.
  assert.equal(echeanceEtape('sera jugé lundi prochain', '2026-11-21'), '2026-11-23');
  assert.equal(echeanceEtape('sera jugé demain', '2026-11-21'), '2026-11-22');
  assert.equal(echeanceEtape('sera jugé le lundi 7 décembre', '2026-11-16'), '2026-12-07');
  assert.equal(echeanceEtape('sera jugé le 7 décembre 2026', '2026-11-12'), '2026-12-07');
  assert.equal(echeanceEtape('sera rejugé le 12 janvier', '2026-11-27'), '2027-01-12');
  assert.equal(echeanceEtape('sera jugé prochainement', '2026-11-21'), null);
  assert.equal(echeanceEtape('sera jugé lundi prochain', null), null);
  const ref = (aujourdhui, publie = '2026-11-21') => composer({ c: carte('mise en examen'), extractions: [ext(doc('sweetfm', 'https://exemple.test/e', publie), { evenements: [mee,
    E({ type: 'audience', acteur: 'tribunal', texte: 'Selon sweetfm, le mis en cause sera jugé lundi prochain par le tribunal correctionnel.', date: null, date_nature: 'article', citation: 't' })] })], aujourdhui });
  const r28 = ref('2026-11-28');
  assert.ok(r28.dossier.inconnues.some((i) => /une étape avait été annoncée .voir le déroulé., mais sa date n’est pas établie ou est passée ; sa tenue et son issue ne sont pas documentées/.test(i)) && !r28.dossier.inconnues.some((i) => /une audience est annoncée/.test(i)), JSON.stringify(r28.dossier.inconnues));
  assert.ok(r28.dossier.deroule.some((e) => /Selon sweetfm, .*lundi prochain/.test(e.texte) && !/^À venir/.test(e.texte)) && !r28.dossier.deroule.some((e) => e.type === 'decision'));
  assert.ok(ref('2026-11-22').dossier.inconnues.some((i) => /une audience est annoncée/.test(i)));
  const flou = composer({ c: carte('mise en examen'), extractions: [ext(doc('sweetfm', 'https://exemple.test/f', '2026-11-27'), { evenements: [mee,
    E({ type: 'audience', acteur: 'tribunal', texte: 'Selon sweetfm, il sera jugé prochainement.', date: null, date_nature: 'article', citation: 'q' })] })], aujourdhui: '2026-11-28' });
  assert.ok(flou.dossier.inconnues.some((i) => /une étape avait été annoncée .voir le déroulé., mais sa date n’est pas établie ou est passée ; sa tenue et son issue ne sont pas documentées/.test(i)), 'échéance non établie présentée comme « à venir »');
  // Audience passée sans résultat connu : l'étape annoncée n'est plus « à venir » ; la formulation historique reste exacte.
  const passee = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: [mee, E({ type: 'audience', texte: 'Selon sweetfm, l’audience s’est tenue le 3 novembre.', date: '2026-11-03', citation: 'z' })] })], aujourdhui: '2026-11-16' });
  assert.ok(passee.dossier.inconnues.some((i) => /la suite de la procédure est inconnue/.test(i)));
  const sansAudience = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: [mee] })], aujourdhui: '2026-11-16' });
  assert.ok(sansAudience.dossier.inconnues.some((i) => /la suite de la procédure est inconnue/.test(i)));
});
t('dates : le signalement « sans date d’événement » dit « Information datée du … » (date de publication de la source), jamais « affichées avec la date de parution »', () => {
  const r = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { evenements: [E({ type: 'mesure_etablissement', acteur: 'Rectorat', texte: 'Le rectorat suspend l’enseignant.', date: null, date_nature: 'article', realisation: 'realisee', citation: 's' })] })] });
  const a = r.attention.find((x) => x.code === 'DATES_NON_ECRITES');
  assert.ok(a && /Information datée/.test(a.texte) && /date de publication de la source/.test(a.texte) && /jamais présentée comme celle de l’événement/.test(a.texte) && !/affichées avec la date de parution/.test(a.texte), JSON.stringify(a));
});
t('aperçu de revue : fidèle à la page — blocs `situation` rendus, jamais de fausse absence de faits ni de mesures, réaction sans citation (paraphrase seule) acceptée', () => {
  const d = { situation: { decision: { label: 'Décision', titre: 'Relaxe', texte: 'Le tribunal a relaxé.' }, suite: { label: 'Suite', titre: 'Jugement sur le fond non documenté', lignes: ['Appel annoncé.'] } },
    deroule: [{ date: '2026-03-01', date_nature: 'evenement', type: 'suspension', texte: 'Selon X, l’agent est suspendu.', source: { media: 'X', url: 'https://x/a' } }],
    reactions: [{ acteur: 'La défense', qualite: 'propos rapportés', paraphrase: 'Selon X, la défense conteste.', citations: [], source: { media: 'X', url: 'https://x/a' } }], inconnues: [] };
  const md = rendreMarkdown({ c: { case_id: 'T-1', etablissement: 'École', commune: 'Ville', type_structure: 'maternelle', role_mis_en_cause: 'animateur', statut_judiciaire: 'relaxe / non-lieu / classement' }, dossier: d, generation: { qualification: 'A_REVOIR', blocages: [], attention: [], sources: [], ecartes: [], stats: {}, cout: {} } }, { complet: false });
  assert.match(md, /Relaxe/); assert.match(md, /Jugement sur le fond non documenté/); assert.match(md, /l’agent est suspendu/); assert.match(md, /la défense conteste/);
  assert.ok(!/Aucun fait rapporté|Aucune mesure documentée/.test(md));
});
t('garde-fou judiciaire : issue perdue alors que sa source est toujours retenue → régression (variance), version précédente conservée', () => {
  assert.deepEqual(regressionJudiciaire(genIssue('classement 2019-06', 'https://x/a'), genIssue(null, 'https://x/a')), { avant: 'classement 2019-06', apres: null });
  assert.ok(regressionJudiciaire(genIssue('condamnation 2026-03-27', 'https://x/a'), genIssue('relaxe 2026-04-01', 'https://x/a')), 'issue contredite sans raison');
});
t('garde-fou judiciaire : disparition justifiée (source plus retenue), issue identique ou absente avant → rien à signaler', () => {
  assert.equal(regressionJudiciaire(genIssue('classement 2019-06', 'https://x/a'), genIssue(null, 'https://x/b')), null, 'la source de l’issue n’est plus rattachée à l’affaire');
  assert.equal(regressionJudiciaire(genIssue('condamnation 2026-03-27', 'https://x/a'), genIssue('condamnation 2026-03-28', 'https://x/a')), null);
  assert.equal(regressionJudiciaire(genIssue(null, 'https://x/a'), genIssue('condamnation 2026-03-27', 'https://x/a')), null, 'une issue gagnée n’est pas une régression');
});
// ---------------- état et dates (retours de relecture du stock) ----------------
t('état « mis en examen et écroué » + remise en liberté rapportée : la fiche porte l’évolution (jamais l’état de détention seul)', () => {
  const d1 = doc('Midi Libre', 'https://x.test/ml', '2025-08-14');
  const avec = [E({ type: 'mise_en_examen', acteur: null, texte: 'L’employée a été mise en examen puis écrouée.', date: '2025-07-31', citation: 'a' }),
    E({ type: 'decision', acteur: 'Cour d’appel', texte: 'La cour d’appel a ordonné la remise en liberté sous contrôle judiciaire de l’employée.', date: '2025-08-14', citation: 'b' })];
  const r = composer({ c: carte('mise en examen'), aujourdhui: '2026-10-18', extractions: [ext(d1, { evenements: avec })] });
  assert.match(r.dossier.etat_actuel[0], /écrouée/);
  assert.match(r.dossier.etat_actuel[1], /^Évolution rapportée : .*remise en liberté/);
  assert.ok(r.dossier.situation.suite.lignes.some((l) => /^Évolution rapportée/.test(l)));
  const sans = composer({ c: carte('mise en examen'), aujourdhui: '2026-10-18', extractions: [ext(d1, { evenements: [avec[0]] })] });
  assert.equal(sans.dossier.etat_actuel.length, 1, 'pas de libération rapportée → rien n’est ajouté');
});
t('phase d’instruction : « pas de mise en examen » et « le parquet fait appel » montent dans le bloc du haut, pas seulement dans la chronologie (REVIEW de l’éditeur, Rots 23/11/2026)', () => {
  const d1 = doc('ici', 'https://x.test/ici', '2026-11-20');
  const evs = [E({ type: 'garde_a_vue', acteur: null, texte: 'Selon ici, l’animateur a été placé en garde à vue le 17 novembre 2026.', date: '2026-11-17', citation: 'g' }),
    E({ type: 'enquete', acteur: 'Juge d’instruction', texte: 'Selon ici, l’animateur a été présenté à un juge d’instruction le 19 novembre 2026.', date: '2026-11-19', citation: 'e' }),
    E({ type: 'decision', acteur: 'Juge d’instruction', texte: 'Selon ici, le juge n’a pas mis en examen l’animateur, ressorti libre.', date: '2026-11-19', citation: 'd' }),
    E({ type: 'appel', acteur: 'Procureur de Caen', texte: 'Selon ici, le procureur de Caen a décidé de faire appel de la décision du juge d’instruction.', date: null, citation: 'a' })];
  const r = composer({ c: carte('enquête'), aujourdhui: '2026-11-23', extractions: [ext(d1, { evenements: evs })] });
  const haut = [...r.dossier.etat_actuel, ...(r.dossier.situation?.suite?.lignes ?? [])].join(' | ');
  assert.match(haut, /n’a pas mis en examen/, 'la non-mise en examen est dans le bloc du haut');
  assert.match(haut, /faire appel/, 'l’appel du parquet est dans le bloc du haut');
  assert.equal(r.dossier.situation.suite.titre, 'Appel rapporté');
  assert.ok(r.dossier.deroule.some((e) => e.type === 'appel'), 'la chronologie le porte toujours');
  const sans = composer({ c: carte('enquête'), aujourdhui: '2026-11-23', extractions: [ext(d1, { evenements: evs.slice(0, 2) })] });
  assert.ok(!/mis en examen|appel/.test(sans.dossier.etat_actuel.slice(1).join(' ')), 'sans décision ni appel, rien n’est ajouté');
});
t('phase d’instruction : une phrase d’état plus RÉCENTE que la décision du juge (auditions) ne la fait pas disparaître du bloc du haut ; décision → appel → audience dans cet ordre', () => {
  const d1 = doc('ici', 'https://x.test/ici2', '2026-11-20');
  const evs = [E({ type: 'garde_a_vue', acteur: null, texte: 'Selon ici, l’animateur a été placé en garde à vue le 17 novembre 2026.', date: '2026-11-17', citation: 'g' }),
    E({ type: 'decision', acteur: 'Juge d’instruction', texte: 'Selon ici, le juge n’a pas mis en examen l’animateur le 19 novembre 2026, ressorti libre.', date: '2026-11-19', citation: 'd' }),
    E({ type: 'enquete', acteur: 'Gendarmerie', texte: 'Selon ici, les enfants sont auditionnés par les enquêteurs spécialisés.', date: null, date_nature: 'article', citation: 'e' }),
    E({ type: 'audience', acteur: 'Chambre de l’instruction', texte: 'Selon ici, la chambre de l’instruction de la cour d’appel se prononcera dans les prochains jours.', date: null, date_nature: 'article', citation: 'u' }),
    E({ type: 'appel', acteur: 'Procureur de Caen', texte: 'Selon ici, le procureur de Caen a décidé de faire appel de la décision du juge d’instruction.', date: null, date_nature: 'article', citation: 'a' })];
  const r = composer({ c: carte('enquête'), aujourdhui: '2026-11-23', extractions: [ext(d1, { evenements: evs })] });
  const lignes = r.dossier.situation.suite.lignes.filter((l) => /^Évolution rapportée/.test(l));
  assert.equal(lignes.length, 3);
  assert.match(lignes[0], /n’a pas mis en examen/); assert.match(lignes[1], /faire appel/); assert.match(lignes[2], /chambre de l’instruction/);
  assert.equal(r.dossier.situation.suite.titre, 'Appel rapporté');
});
t('même fait rapporté par deux articles du MÊME média : la source la plus récente le représente ; deux médias différents : règle inchangée', () => {
  const ev = (texte) => [E({ type: 'garde_a_vue', acteur: null, texte, date: '2026-11-17', citation: 'g' })];
  const ancien = ext(doc('ici', 'https://x.test/ancien', '2026-10-07'), { evenements: ev('Selon ici, l’animateur a été placé en garde à vue.') });
  const recent = ext(doc('ici', 'https://x.test/recent', '2026-11-20'), { evenements: ev('Selon ici, l’animateur a été placé en garde à vue le 17 novembre.') });
  const r = composer({ c: carte('enquête'), aujourdhui: '2026-11-23', extractions: [ancien, recent] });
  const e = r.dossier.deroule.find((x) => x.type === 'garde_a_vue');
  assert.equal(e.source.url, 'https://x.test/recent');
  assert.ok((e.sources_complementaires || []).some((s) => s.url === 'https://x.test/ancien'), 'l’ancienne reste citée en complément');
});
t('même média : la récence ne tranche NI une contradiction de dates d’événement, NI un rappel non daté d’un épisode ancien daté ; la source antérieure reste tracée', () => {
  const gav = (texte, date, nature) => [E({ type: 'garde_a_vue', acteur: null, texte, date, date_nature: nature, citation: 'g' })];
  // (1) deux dates d’événement ÉCRITES et différentes : pas de préférence par la parution, contradiction signalée comme avant
  const a1 = ext(doc('ici', 'https://x.test/a1', '2026-10-07'), { evenements: gav('Selon ici, l’animateur a été placé en garde à vue le 17 octobre 2026, après plusieurs auditions.', '2026-10-17', 'evenement') });
  const a2 = ext(doc('ici', 'https://x.test/a2', '2026-11-20'), { evenements: gav('Selon ici, l’animateur a été placé en garde à vue le 18 novembre 2026.', '2026-11-18', 'evenement') });
  const r1 = composer({ c: carte('enquête'), aujourdhui: '2026-11-23', extractions: [a1, a2] });
  assert.equal(r1.dossier.deroule.find((x) => x.type === 'garde_a_vue').source.url, 'https://x.test/a1', 'phrase la plus complète (règle d’avant), pas la plus récente');
  assert.ok(r1.dossier.inconnues.some((i) => /dates divergentes/.test(i)), 'la contradiction persiste et reste signalée');
  // (2) un article récent RAPPELLE le fait sans le dater : la source qui date l’événement le représente
  const b1 = ext(doc('ici', 'https://x.test/b1', '2026-10-07'), { evenements: gav('Selon ici, l’animateur a été placé en garde à vue le 17 novembre 2026.', '2026-11-17', 'evenement') });
  const b2 = ext(doc('ici', 'https://x.test/b2', '2026-11-20'), { evenements: gav('Selon ici, l’animateur avait été placé en garde à vue.', null, 'article') });
  const r2 = composer({ c: carte('enquête'), aujourdhui: '2026-11-23', extractions: [b1, b2] });
  const e2 = r2.dossier.deroule.find((x) => x.type === 'garde_a_vue');
  assert.equal(e2.source.url, 'https://x.test/b1'); assert.equal(e2.date, '2026-11-17');
  assert.ok((e2.sources_complementaires || []).some((s) => s.url === 'https://x.test/b2'), 'le rappel récent reste cité');
  // (3) un développement ultérieur (appel) n’est jamais absorbé dans l’étape du fait ancien
  const c1 = ext(doc('ici', 'https://x.test/c1', '2026-11-20'), { evenements: [...gav('Selon ici, l’animateur a été placé en garde à vue.', '2026-11-17', 'evenement'), E({ type: 'appel', acteur: 'Procureur de Caen', texte: 'Selon ici, le procureur de Caen fait appel.', date: null, citation: 'a' })] });
  const r3 = composer({ c: carte('enquête'), aujourdhui: '2026-11-23', extractions: [c1] });
  assert.ok(r3.dossier.deroule.some((x) => x.type === 'appel') && r3.dossier.deroule.some((x) => x.type === 'garde_a_vue'));
});
t('« mars 2019 » et « 14 mars 2019 » ne sont pas une divergence ; « 10 juin » et « 21 juin » en sont une', () => {
  const ev = (date, media, url, texte) => ext(doc(media, url, '2025-12-05'), { evenements: [E({ type: 'garde_a_vue', acteur: null, texte, date, date_nature: date.length === 10 ? 'evenement' : 'approximative', citation: 'g' })] });
  const compatibles = composer({ c: carte('enquête'), aujourdhui: '2026-10-18', extractions: [ev('2019-03-14', 'A', 'https://x.test/1', 'L’animateur a été placé en garde à vue le 14 mars 2019.'), ev('2019-03', 'B', 'https://x.test/2', 'L’animateur a été placé en garde à vue en mars 2019.')] });
  assert.ok(!compatibles.dossier.inconnues.some((i) => /dates divergentes/.test(i)));
  const divergentes = composer({ c: carte('enquête'), aujourdhui: '2026-10-18', extractions: [ev('2019-06-10', 'A', 'https://x.test/1', 'L’animateur a été placé en garde à vue le 10 juin 2019.'), ev('2019-07-02', 'B', 'https://x.test/2', 'L’animateur a été placé en garde à vue le 2 juillet 2019.')] });
  assert.ok(divergentes.dossier.inconnues.some((i) => /dates divergentes/.test(i)), 'mois différents : divergence réelle, signalée');
});
t('jours différents d’un même mois : date affichée au mois, sans contradiction ni jour choisi', () => {
  const ev = (date, media, url, texte) => ext(doc(media, url, '2025-12-05'), { evenements: [E({ type: 'plainte', acteur: null, texte, date, citation: 'p' })] });
  const r = composer({ c: carte('plainte'), aujourdhui: '2026-10-18', extractions: [ev('2026-06-10', 'A', 'https://x.test/1', 'Une plainte a été déposée le 10 juin 2026.'), ev('2026-06-21', 'B', 'https://x.test/2', 'Une plainte a été déposée le 21 juin 2026.')] });
  const e = r.dossier.deroule.find((x) => x.type === 'plainte');
  assert.equal(e.date, '2026-06'); assert.equal(e.date_nature, 'approximative');
  assert.ok(!r.dossier.inconnues.some((i) => /dates divergentes/.test(i)));
  assert.ok(r.attention.some((a) => a.code === 'DATE_AU_MOIS'));
});
t('condamnation sans information sur l’appel : « non documentés », jamais présentée comme non définitive par défaut', () => {
  const r = composer({ c: carte(), aujourdhui: '2026-10-18', extractions: riche });
  assert.match(r.dossier.etat_actuel[1], /^Appel et caractère définitif non documentés/);
  assert.ok(!/SNY la présente comme non définitive/.test(JSON.stringify(r.dossier)));
});
t('rendu : une source « utilisée » sans aucune étape ni réaction n’est jamais présentée comme utilisée ; l’inventaire est séparé', () => {
  const r = composer({ c: carte(), aujourdhui: '2026-10-18', extractions: riche });
  const cite = r.dossier.deroule[0].source;
  const g = { contrat: 'x', modele: 'y', genere_le: '2026-10-22', qualification: 'READY', blocages: [], attention: [], stats: { sources_pertinentes: 2 }, ecartes: [], hors_perimetre: [], trace: [], cout: { appels: 0, cache: 0, input_tokens: 0, output_tokens: 0, cout_usd: null },
    sources: [{ ...cite, publication_date: '2025-12-05', origine: 'memoire', acces: 'libre', pertinence: 'CETTE_AFFAIRE' }, { url: 'https://x.test/bruit', media: 'Bruit', publication_date: '2026-01-01', origine: 'decouverte', acces: 'libre', pertinence: 'CETTE_AFFAIRE' }, { url: 'https://x.test/hs', media: 'HS', publication_date: '2026-01-01', origine: 'decouverte', acces: 'libre', pertinence: 'HORS_SUJET' }] };
  const md = rendreMarkdown({ c: carte(), dossier: r.dossier, generation: g }, { complet: false });
  const [utilisees, inventaire] = md.split('## Inventaire des autres sources');
  assert.match(utilisees, /## Sources utilisées[\s\S]*rattachement établi — utilisée/);
  assert.ok(!/x\.test\/bruit/.test(utilisees) && /Bruit[^\n]*aucune étape ni réaction n’en provient — NON utilisée/.test(inventaire) && /HS[^\n]*hors sujet/.test(inventaire));
  assert.match(md, /## Mesures institutionnelles \(autres que les suites judiciaires/);
});
// Alternative aux poursuites (28/12/2026) : plus de blocage permanent ; l'état est conservé si une source lue établit la clôture après exécution.
const CIT_ALT = 'la procédure a été clôturée le 28 janvier 2026 après le paiement d’une contribution citoyenne';
const ISSUE_ALT = (o = {}) => ISSUE({ nature: 'classement', date: '2026-01-28', citation: CIT_ALT, ...o });
t('carte « alternative aux poursuites » + clôture après exécution citée : régénération possible, état conservé, bloc slate, ni relaxe ni condamnation', () => {
  const r = composer({ c: carte('alternative aux poursuites'), aujourdhui: '2026-12-28', extractions: [ext(doc('L’Est Républicain', 'https://x.test/alt', '2026-12-15'), { issue: ISSUE_ALT(),
    evenements: [E({ type: 'enquete', acteur: 'Gendarmerie', texte: 'Une enquête distincte en recherche des causes de la mort est ouverte.', date: '2026-12-10', citation: 'enquête' })] })] });
  assert.ok(!r.blocages.some((b) => /ETAT_/.test(b.code)), JSON.stringify(r.blocages));
  assert.equal(r.dossier.statut_affiche, 'alternative aux poursuites');
  assert.equal(r.dossier.situation.decision.cat, 'slate'); assert.equal(r.dossier.situation.decision.titre, 'Alternative aux poursuites');
  assert.equal(r.dossier.situation.suite.titre, 'Procédure close sans jugement');
  assert.ok(!/relaxe|classement sans suite|condamnation/i.test(r.dossier.situation.decision.texte), r.dossier.situation.decision.texte);
  assert.ok(r.dossier.deroule.some((e) => e.type === 'enquete' && /causes de la mort/.test(e.texte)), 'la procédure distincte reste une étape distincte');
});
t('carte « alternative » : relaxe ou classement simple lus à la place ⇒ contradiction bloquée ; sans issue lue ⇒ ETAT_NON_ETAYE ; mesure seulement proposée ⇒ pas d’alternative', () => {
  const rel = composer({ c: carte('alternative aux poursuites'), aujourdhui: '2026-12-28', extractions: [ext(doc(), { issue: ISSUE({ nature: 'relaxe', citation: 'a été relaxé' }) })] });
  assert.ok(rel.blocages.some((b) => b.code === 'ETAT_CARTE_PERIME_OU_CONTREDIT'), JSON.stringify(rel.blocages));
  const sans = composer({ c: carte('alternative aux poursuites'), aujourdhui: '2026-12-28', extractions: [ext(doc(), { evenements: [E({ type: 'enquete', acteur: 'Parquet', texte: 'Le parquet ouvre une enquête.', citation: 'enquête' })] })] });
  assert.ok(sans.blocages.some((b) => b.code === 'ETAT_NON_ETAYE'), JSON.stringify(sans.blocages));
  const prop = composer({ c: carte('alternative aux poursuites'), aujourdhui: '2026-12-28', extractions: [ext(doc(), { issue: ISSUE_ALT({ citation: 'le parquet a proposé une composition pénale' }) })] });
  assert.ok(prop.blocages.some((b) => b.code === 'ETAT_CARTE_PERIME_OU_CONTREDIT'), 'un classement avec mesure seulement proposée reste un classement : contradiction, jamais l’alternative');
});
t('carte « relaxe » + citation d’alternative close ⇒ contradiction de même rang (jamais lue comme une relaxe confirmée)', () => {
  const r = composer({ c: carte('relaxe / non-lieu / classement'), aujourdhui: '2026-12-28', extractions: [ext(doc(), { issue: ISSUE_ALT() })] });
  assert.ok(r.blocages.some((b) => b.code === 'ETAT_NON_ETAYE' || b.code === 'ETAT_CARTE_PERIME_OU_CONTREDIT'), JSON.stringify(r.blocages));
});
console.log(`\n${n} contrôles génération de fiches : OK`);
