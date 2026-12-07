#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-banc-reference.mjs — BANC DE RÉFÉRENCE PERMANENT (référentiel 05/12, mission « exécution des règles »).
//
// Chaque scénario : une règle du référentiel (E1–E5 / F1–F6 / T1–T4, profil C/F/H/S), un cas RÉEL d'origine, l'attente DOCTRINALE (décision d'Adrien),
// le composant qu'une régression doit bloquer. L'attente vient de la doctrine, jamais du code : on ne la modifie pas pour faire passer la QA.
// Tests DÉTERMINISTES uniquement (fonctions pures, sans réseau ni base). Les règles SÉMANTIQUES (pertinence, rédaction) ne sont pas assertables ici :
// elles sont évaluées par la relecture humaine et le contrôle hebdomadaire (docs/referentiel/REGISTRE_REGLES.md, colonne « mode »).
// Six familles d'attente : PROPOSABLE (information admissible) · BLOQUE (insuffisamment établi) · REVIEW (ambigu) · DECISION (décision humaine respectée,
// contenu approuvé non perdu) · PORTEE (exception dans son périmètre) · ISOLEMENT (surfaces cohérentes et isolées).
//   node scripts/qa/test-banc-reference.mjs            exécute le banc
//   node scripts/qa/test-banc-reference.mjs --liste    liste les scénarios (JSON) pour le registre et l'outil de pilotage
// =====================================================================
import assert from 'node:assert/strict';
import { composer } from '../lib/fiche-composer.mjs';
import { rattacher } from '../lib/etat-affaire.mjs';
import { classerAcces, payantExclu, exploitable } from '../lib/parametres.mjs';
import { holdsPour, lireHoldsDoc, perimetreDe, posesPour } from '../lib/holds.mjs';
import { decider } from '../lib/promouvoir-fiche.mjs';
import { hashDossier } from '../lib/fiche-page.mjs';
import { dejaAdmises, horsPerimetrePublication, evaluerPublication } from '../lib/publication-gates.mjs';
import { selectionnerMisesAJour, realiseUneAnnonce, versionsApprouveesPerdues } from '../lib/fiche-miseajour.mjs';
import { problemeDate } from '../lib/enrichissement.mjs';
import { destinationsDe } from '../lib/destinations.mjs';
import { decompte } from '../lib/garde-publique.mjs';
import { portes, ETAPES, composantDe } from './run-all.mjs';
import { expliquer } from '../lib/motifs.mjs';
import { gardes, REVUE_FONCTION_UNIQUE } from '../lib/social-editorial.mjs';

// ---- fixtures minimales (forme des extractions de lib/fiche-composer) -------------------------------------------------------------------------------
const carte = (statut, o = {}) => ({ case_id: 'FR-BANC-0001', etablissement: 'École Test', commune: 'Montauban', type_structure: 'élémentaire', role_mis_en_cause: 'animateur périscolaire', type_affaire: 'agression sexuelle', statut_judiciaire: statut, ...o });
const doc = (media = 'France 3', url = 'https://exemple.test/a', acces = 'libre') => ({ media, url, publication_date: '2026-11-20', acces, origine: 'memoire' });
const vv = (o = {}) => ({ pertinence: 'CETTE_AFFAIRE', pertinence_raison: '', noms: [], faits: [], evenements: [], issue: null, declarations: [], lacunes: [], ecartes: [], ...o });
const E = (o) => ({ portee: 'affaire', type: 'plainte', acteur: 'Famille', texte: 'Une plainte est déposée.', date: '2026-09-01', date_nature: 'evenement', realisation: 'non_applicable', citation: 'une plainte a été déposée', ...o });
const ISSUE = (o = {}) => ({ nature: 'condamnation', date: '2026-11-18', date_nature: 'evenement', appel: 'INCONNU', definitive: 'INCONNU', citation: 'condamné à deux ans', citation_appel: null, citation_definitive: null, ...o });
const ext = (d, x) => ({ doc: d, v: vv(x) });
const MEE = E({ type: 'mise_en_examen', acteur: 'Juge', texte: 'Selon l’AFP, l’animateur a été mis en examen.', date: '2026-10-10', citation: 'a été mis en examen' });

export const SCENARIOS = [
  // ---- E3 · état judiciaire (D4) ---------------------------------------------------------------------------------------------------------------------
  { id: 'B01', regle: 'E3/C', famille: 'PROPOSABLE', composant: 'web', cas: 'FR-2026-0150 Montauban (6 refus ETAT_CARTE_PERIME_OU_CONTREDIT)', decision: 'JUD-02/JUD-03 (D4)',
    attente: 'carte « mise en examen », condamnation citée lue → fiche proposable à l’état des sources, transition proposée, carte intacte',
    f: () => { const c = carte('mise en examen'); const r = composer({ c, extractions: [ext(doc(), { issue: ISSUE(), evenements: [E({ type: 'decision', acteur: 'Tribunal', texte: 'Le tribunal a condamné l’animateur.', date: '2026-11-18', citation: 'condamné à deux ans' }), MEE, E()] })] });
      assert.ok(['A_REVOIR', 'READY'].includes(r.qualification), JSON.stringify(r.blocages)); assert.equal(r.dossier.statut_affiche, 'condamnation non définitive'); assert.equal(r.proposition_etat?.vers, 'condamnation non définitive'); assert.equal(c.statut_judiciaire, 'mise en examen'); } },
  { id: 'B02', regle: 'E3/C', famille: 'BLOQUE', composant: 'web', cas: 'générique (inversion d’issue)', decision: 'mémoire « la métrique qui cache le grave »',
    attente: 'carte « condamnation », sources « relaxe » (même rang) → bloqué, jamais proposé',
    f: () => { const r = composer({ c: carte('condamnation non définitive'), extractions: [ext(doc(), { issue: ISSUE({ nature: 'relaxe', citation: 'a été relaxé' }), evenements: [E({ type: 'decision', texte: 'Le tribunal a relaxé l’animateur.', date: '2026-11-18', citation: 'a été relaxé' }), E()] })] });
      assert.equal(r.qualification, 'BLOQUE'); } },
  { id: 'B03', regle: 'E3/C', famille: 'BLOQUE', composant: 'web', cas: 'générique (état avancé sans citation)', decision: 'E2 : jamais sans preuve citée',
    attente: 'décision plus avancée sans citation littérale → bloqué', f: () => {
      const r = composer({ c: carte('mise en examen'), extractions: [ext(doc(), { issue: ISSUE({ citation: '' }), evenements: [MEE, E()] })] });
      assert.ok(r.blocages.some((b) => b.code === 'ETAT_CARTE_PERIME_OU_CONTREDIT')); assert.equal(r.dossier.statut_affiche, 'mise en examen'); } },
  { id: 'B04', regle: 'E3/C', famille: 'PROPOSABLE', composant: 'web', cas: 'FR-2026-0150 Montauban (audience renvoyée)', decision: 'E3',
    attente: 'audience d’une procédure distincte RENVOYÉE : pas un procès, carte « mise en examen » étayée → aucun blocage d’état', f: () => {
      const r = composer({ c: carte('mise en examen'), aujourdhui: '2026-11-28', extractions: [ext(doc(), { evenements: [MEE, E({ type: 'audience', acteur: 'Tribunal', texte: 'Selon l’AFP, l’audience du tribunal correctionnel dans une procédure distincte a été renvoyée au 1er décembre.', date: '2026-11-20', citation: 'renvoyée' })] })] });
      assert.ok(!r.blocages.some((b) => /^ETAT_/.test(b.code)), JSON.stringify(r.blocages)); } },
  // ---- E2 · accès aux sources (D2) -------------------------------------------------------------------------------------------------------------------
  { id: 'B05', regle: 'E2/C,H', famille: 'PROPOSABLE', composant: 'web', cas: 'FR-2026-0005 (accès au Figaro « non vérifiable »)', decision: 'SRC-04/05/06, HUB-01 (D2)',
    attente: 'lecture partielle (≥ seuil partiel) = exploitable ; média payant non exclu de l’information', f: () => {
      const p = classerAcces({ corps: 'x'.repeat(400), media: 'Le Figaro' }); assert.equal(p.acces, 'partiel'); assert.ok(exploitable(p));
      assert.equal(payantExclu('Mediapart'), false); assert.equal(payantExclu('Libération', 'information'), false); } },
  { id: 'B06', regle: 'E2/C', famille: 'BLOQUE', composant: 'web', cas: 'générique (passage réservé)', decision: 'E2 : jamais un passage inaccessible',
    attente: 'média payant sans mur reconnu → inaccessible ; corps trop court → inaccessible', f: () => {
      assert.equal(classerAcces({ corps: 'x'.repeat(5000), media: 'Mediapart', murDetecte: false }).acces, 'inaccessible');
      assert.equal(classerAcces({ corps: 'x'.repeat(100), media: 'Ouest-France' }).acces, 'inaccessible');
      assert.equal(classerAcces({ corps: 'x'.repeat(700), media: 'Mediapart', murDetecte: true }).acces, 'partiel'); } },
  { id: 'B07', regle: 'E2/S', famille: 'PORTEE', composant: 'web', cas: 'relais social', decision: 'règle de surface S (lien lisible par le public)',
    attente: 'le lien payant reste exclu du SEUL social', f: () => assert.equal(payantExclu('Mediapart', 'social'), true) },
  { id: 'B08', regle: 'E2/C', famille: 'PROPOSABLE', composant: 'web', cas: 'générique', decision: 'D2',
    attente: 'composition : une source partielle pertinente nourrit la fiche (seul le texte lu a été extrait)', f: () => {
      const r = composer({ c: carte('enquête'), extractions: [ext(doc('Le Figaro', 'https://fig.test/1', 'partiel'), { evenements: [E({ type: 'enquete', acteur: 'Parquet', texte: 'Le parquet a ouvert une enquête préliminaire.', citation: 'enquête préliminaire' }), E()] })] });
      assert.ok(!r.blocages.some((b) => b.code === 'AUCUNE_SOURCE_LISIBLE_ET_PERTINENTE'), JSON.stringify(r.blocages)); } },
  // ---- E1 · rattachement (D1) ------------------------------------------------------------------------------------------------------------------------
  { id: 'B09', regle: 'E1/C', famille: 'REVIEW', composant: 'web', cas: 'Camaret-sur-Mer (structure non nommée)', decision: 'ID-01, PER-02, PER-05 (D1)',
    attente: 'affaire « non nommée » + commune, département, rôle, marqueur concordants → DOUTEUX (arbitrage), jamais OK', f: () => {
      const nn = { case_id: 'X', etablissement: 'Crèche non nommée', commune: 'Camaret-sur-Mer', departement: 'Finistère', role_mis_en_cause: 'personnel de crèche', statut_judiciaire: 'enquête' };
      assert.equal(rattacher(nn, 'Un personnel de crèche de Camaret-sur-Mer (Finistère) visé par une enquête.\n\nLe personnel de crèche de Camaret-sur-Mer est visé par une enquête.').rattachement, 'DOUTEUX'); } },
  { id: 'B10', regle: 'E1/C', famille: 'BLOQUE', composant: 'web', cas: 'invariant Faidherbe', decision: 'PER-05 (nom ou arrondissement si grande ville)',
    attente: 'affaire NOMMÉE absente de l’article, ou grande ville sans arrondissement → NON_RATTACHABLE', f: () => {
      const f = { etablissement: 'Lycée Corneille', commune: 'Rouen', departement: 'Seine-Maritime', role_mis_en_cause: 'enseignant', statut_judiciaire: 'mise en examen' };
      const t = 'Un enseignant de Rouen (Seine-Maritime) mis en examen.\n\nL’enseignant de Rouen, mis en examen.';
      assert.equal(rattacher(f, t).rattachement, 'NON_RATTACHABLE');
      assert.equal(rattacher({ ...f, etablissement: 'Lycée non nommé', commune: 'Paris', departement: 'Paris' }, t.replace(/Rouen/g, 'Paris')).rattachement, 'NON_RATTACHABLE'); } },
  // ---- E1 · périmètre de publication (PER-04, décision jamais implémentée avant le 05/12) ------------------------------------------------------------
  { id: 'B11', regle: 'E1/C', famille: 'BLOQUE', composant: 'web', cas: 'Camaret-sur-Mer (accueil à domicile)', decision: 'PER-04',
    attente: 'accueil à domicile → conservé en base, jamais « VALIDER ET PUBLIER »', f: () => {
      const c = { case_id: 'X', publication_status: 'candidate', fiabilite_info_10: 10, statut_judiciaire: 'enquête', crit_statut_clair: true, etablissement: 'Assistante maternelle (domicile)', commune: 'Camaret-sur-Mer', enfants_concernes_public: 'plusieurs enfants' };
      assert.ok(horsPerimetrePublication(c)); const g = evaluerPublication(c, { revues: [{ reviewed_by: 'Adrien', decision: 'validé', comment: 'VALIDATED — banc' }], sources: [{ url: 'https://a.fr/1', media: 'A' }], holds: new Set(), autres: [] });
      assert.equal(g.etat, 'BLOCKED'); assert.ok(g.raisons.some((r) => /PER-04/.test(r))); assert.ok(!horsPerimetrePublication({ etablissement: 'Crèche Les Lutins', role_mis_en_cause: 'personnel de crèche' })); } },
  // ---- F5 · HOLD limité à sa matière (D3) -----------------------------------------------------------------------------------------------------------
  { id: 'B12', regle: 'F5', famille: 'PORTEE', composant: 'web', cas: 'FR-2026-0004 / FR-2026-0049 (HOLD réels)', decision: 'GO-07 (D3)',
    attente: '0004 (identité) gelée partout ; 0049 (publication) gelée pour la carte seulement ; périmètre absent = toutes surfaces', f: () => {
      const d = lireHoldsDoc();
      for (const s of ['carte', 'etat', 'fiche', 'hub', 'social', 'enrichissement']) assert.ok(holdsPour(s, d).has('FR-2026-0004'), s);
      assert.ok(holdsPour('carte', d).has('FR-2026-0049')); assert.ok(!holdsPour('etat', d).has('FR-2026-0049')); assert.ok(!holdsPour('fiche', d).has('FR-2026-0049'));
      assert.equal(perimetreDe({ case_id: 'Z' }).length, 6); assert.throws(() => holdsPour('inconnue', d)); } },
  { id: 'B22', regle: 'F5/F', famille: 'DECISION', composant: 'web', cas: 'FR-2026-0004 (HOLD posé le 2026-09-21, toutes surfaces)', decision: 'GO-07',
    attente: 'version approuvée AVANT la pose du HOLD : promue ; approuvée après, le même jour, ou date de pose inconnue : HOLD', f: () => {
      const d = { deroule: [{ date: null, date_nature: 'article', type: 'plainte', acteur: null, texte: 'Selon Média A, des familles ont porté plainte.', source: { media: 'Média A', url: 'https://a.test/1' } }], inconnues: [] };
      const rev = (le) => [{ reviewed_by: 'Adrien (Telegram, fiche)', decision: 'validé', reviewed_at: le, comment: `[Fiche approuvée aaaaaaaa] FR-2026-0004 hash=${hashDossier(d)}` }];
      const base = { id: 'FR-2026-0004', generee: { d, proposable: true }, cases: [{ case_id: 'FR-2026-0004' }], holds: new Set(['FR-2026-0004']), hubs: [], isoles: { dossiers: {} } };
      const poses = posesPour('fiche', lireHoldsDoc()); assert.equal(poses.get('FR-2026-0004'), '2026-09-21');
      const ok = decider({ ...base, revues: rev('2026-09-20T10:00:00Z'), holdsPoses: poses }); assert.notEqual(ok.motif, 'HOLD', JSON.stringify(ok));
      for (const le of ['2026-10-01T10:00:00Z', '2026-09-21T08:00:00Z']) assert.equal(decider({ ...base, revues: rev(le), holdsPoses: poses }).motif, 'HOLD', le);
      assert.equal(decider({ ...base, revues: rev('2026-09-20T10:00:00Z') }).motif, 'HOLD'); } },
  // ---- PER-01 · score à la première admission (D7)--------------------------------------------------------------------------------------------------
  { id: 'B13', regle: 'E1/C', famille: 'DECISION', composant: 'web', cas: 'générique (critère « article récent » qui vieillit)', decision: 'PER-01 (D7)',
    attente: 'une affaire déjà servie reste admise ; une candidate sous 8 n’entre pas', f: () => {
      assert.deepEqual(dejaAdmises({ cases: [{ case_id: 'FR-2026-0001' }, { case_id: 'POC-05' }] }), ['FR-2026-0001', 'POC-05']);
      assert.equal(evaluerPublication({ case_id: 'X', publication_status: 'candidate', fiabilite_info_10: 6, statut_judiciaire: 'enquête', crit_statut_clair: true, etablissement: 'E', commune: 'C', enfants_concernes_public: 'x' },
        { revues: [{ reviewed_by: 'Adrien', decision: 'validé', comment: 'VALIDATED' }], sources: [{ url: 'https://a.fr/1', media: 'A' }], holds: new Set(), autres: [] }).etat, 'BLOCKED'); } },
  // ---- E4 · apport / continuité (AUCUN_EVENEMENT_JUDICIAIRE) -----------------------------------------------------------------------------------------
  { id: 'B14', regle: 'E3,E4/C', famille: 'PROPOSABLE', composant: 'web', cas: 'FR-2026-0115 Tarnos (réunion du 15/07 tenue ; RM-20261123-01)', decision: 'E3/E4',
    attente: 'réalisation étayée d’une mesure que la fiche dit « annoncée » → mise à jour sélectionnée ; une simple réaction → non', f: () => {
      const d = { deroule: [{ type: 'mesure_collectivite', texte: 'Mesure annoncée, sans confirmation de sa réalisation dans les sources lues : selon la Ville, une réunion publique est organisée.' }] };
      const ctx = { publie: new Map([['FR-2026-0115', { d }]]), approuvee: () => true, holds: new Set(), deja: new Set() };
      const l = (facts) => ({ k: 'k', case_id: 'FR-2026-0115', url: 'https://www.ville-tarnos.fr/a', media: 'Ville de Tarnos', pd: '2026-10-12', rat: 'OK', decision: null, facts });
      assert.equal(selectionnerMisesAJour({ lignes: [l([{ event_type: 'réponse_institutionnelle', mesure: 'reunion_familles', realisation: 'réalisée', evidence: ['a organisé une réunion publique'] }])], ...ctx }).groupes.length, 1);
      assert.equal(selectionnerMisesAJour({ lignes: [l([{ event_type: 'réaction_publique', evidence: ['x'] }])], ...ctx }).ecartees[0].motif, 'AUCUN_EVENEMENT_JUDICIAIRE');
      assert.ok(!realiseUneAnnonce([{ mesure: 'm', realisation: 'annoncée', evidence: ['x'] }], d)); } },
  // ---- F5 · décision humaine respectée, contenu approuvé jamais perdu -------------------------------------------------------------------------------
  { id: 'B15', regle: 'F5/C', famille: 'DECISION', composant: 'web', cas: 'FR-2026-0046 Rezé / FR-2026-0144 (versions approuvées perdues, 28/11)', decision: 'GO : ce qui est approuvé ne disparaît pas sans être nommé',
    attente: 'une version approuvée non servie de la même lignée est déclarée perdue ; sans base connue, jamais', f: () => {
      const p = versionsApprouveesPerdues({ servi: 'B', approuvees: [{ hash: 'A', precedent: null }, { hash: 'B', precedent: 'A' }, { hash: 'C', precedent: 'A' }] });
      assert.deepEqual(p.map((x) => x.hash), ['C']);
      assert.deepEqual(versionsApprouveesPerdues({ servi: 'B', approuvees: [{ hash: 'B', precedent: 'A' }, { hash: 'D', precedent: null }] }), []); } },
  // ---- E3 · précision des dates (D9) ----------------------------------------------------------------------------------------------------------------
  { id: 'B16', regle: 'E3', famille: 'PROPOSABLE', composant: 'web', cas: 'Tarnos (courrier daté au mois)', decision: 'DAT-01..04 (D9)',
    attente: 'date au mois / à l’année acceptée à sa précision ; date malformée refusée', f: () => {
      assert.ok(!problemeDate({ date: '2026-11', date_nature: 'evenement', source: { publie_le: '2026-11-20' } }));
      assert.ok(!problemeDate({ date: '2026', date_nature: 'approximative', source: { publie_le: '2026-11-20' } }));
      assert.ok(problemeDate({ date: '2026-13', date_nature: 'evenement', source: { publie_le: '2026-11-20' } }));
      assert.ok(problemeDate({ date: '2026-11-03', date_nature: 'inconnue', source: { publie_le: '2026-11-20' } })); } },
  // ---- F1 · Hub : l'absence de bloc n'est pas un veto (D6) ------------------------------------------------------------------------------------------
  { id: 'B17', regle: 'F1/H', famille: 'BLOQUE', composant: 'web', cas: 'Dossier Paris (périscolaire) dont le seul bloc est « Justice » : mobilisation de portée « Paris »', decision: 'ULT-03 (05/12, remplace DST-05/DST-07)',
    attente: 'aucun bloc existant du même sens → blocage nommé pour revue, rien inséré, aucun bloc créé d’office', f: () => {
      const d = destinationsDe({ id: 'f1', case_id: 'P-10', nature: 'mobilisation', portee: 'territoire', territoire: 'Paris', libelle: 'Selon la presse, des parents ont tenu un rassemblement.', realisation: 'réalisée', acteur: 'parents' },
        { publiques: new Set(['P-10']), holds: new Set(), approuvees: new Set(), cases: new Map([['P-10', { commune: 'Paris 11e', departement: 'Paris', etablissement: 'École A' }]]), hubs: { 'paris-11e': { publie: true, groupes: ['Justice'] } } });
      assert.deepEqual(d.hubs, []); assert.match(d.bloques[0] ?? '', /paris-11e.*aucun bloc existant/); }, couvert_aussi_par: 'test-destinations.mjs' },
  // ---- E5 · protection des personnes (D5 : protection actuelle maintenue) ---------------------------------------------------------------------------
  { id: 'B18', regle: 'E5', famille: 'BLOQUE', composant: 'web', cas: 'PR 189 (04/12) — décomptes retirés au rendu', decision: 'A1 ouvert : protection actuelle maintenue (D5)',
    attente: 'un nombre exact d’enfants est toujours détecté ; une date ne l’est pas', f: () => {
      assert.ok(decompte('douze enfants ont été entendus')); assert.ok(!decompte('le 4 mars 2026')); } },
  // ---- T3 · isolement des surfaces (D10) ------------------------------------------------------------------------------------------------------------
  { id: 'B19', regle: 'T3', famille: 'ISOLEMENT', composant: 'commun', cas: 'échecs de diffusion sociale (Buffer, 11/2026)', decision: '« un post défaillant n’arrête pas une fiche valide » (D10)',
    attente: 'un échec social ne ferme pas la porte web ; un échec commun ferme les deux', f: () => {
      const p = portes([{ nom: 's', composant: 'social', bloquant: true, ok: false }, { nom: 'w', composant: 'web', bloquant: true, ok: true }]);
      assert.ok(p.web.ok); assert.ok(!p.social.ok);
      const q = portes([{ nom: 'c', composant: 'commun', bloquant: true, ok: false }]); assert.ok(!q.web.ok && !q.social.ok);
      assert.ok(ETAPES.filter((e) => /relais-social|diffusion-sociale|buffer-sonde/.test(e.script)).every((e) => composantDe(e) === 'social')); } },
  // ---- T4 · tout motif est expliqué -----------------------------------------------------------------------------------------------------------------
  { id: 'B20', regle: 'T4', famille: 'ISOLEMENT', composant: 'commun', cas: 'Montauban (motif opaque, 6 refus)', decision: 'T4',
    attente: 'les motifs introduits le 05/12 ont règle, classe et correction', f: () => {
      for (const c of ['RATTACHEMENT_SANS_ETABLISSEMENT_A_ARBITRER', 'ETAT_CARTE_EN_RETARD', 'HORS_PERIMETRE_PUBLICATION']) assert.notEqual(expliquer(c).regle, '?', c); } },
  // ---- E5/S · protection des personnes dans les posts (D8) ---------------------------------------------------------------------------------------------
  { id: 'B21', regle: 'E5/S', famille: 'PROPOSABLE', composant: 'social', cas: 'S13 Montpellier (rôle « animateur périscolaire »), Goethe (« le directeur »)', decision: 'ETH-01, HUB-02, TXT-08',
    attente: 'rôle admis ; fonction unique = REVUE visible sans blocage ; prénom + initiale bloqué', f: () => {
      assert.deepEqual(gardes('Selon le parquet, un animateur périscolaire a été mis en examen.', {}).bloquants, []);
      const g = gardes('Selon la presse, le directeur de l’école maternelle a été suspendu.', {});
      assert.deepEqual(g.bloquants, []); assert.ok(g.attention.includes(REVUE_FONCTION_UNIQUE));
      assert.ok(gardes('Selon le parquet, l’animateur Paul X. a été mis en examen.', {}).bloquants.some((b) => /prénom et une initiale/.test(b))); } },
];

const direct = /test-banc-reference\.mjs$/.test(String(process.argv[1] || '').replace(/\\/g, '/'));
if (direct && process.argv.includes('--liste')) { console.log(JSON.stringify(SCENARIOS.map(({ f, ...m }) => m), null, 1)); process.exit(0); }
let ok = 0; const ko = [];
for (const s of direct ? SCENARIOS : []) {
  try { s.f(); ok++; console.log(`  ✓ ${s.id} [${s.regle} · ${s.famille}] ${s.attente}`); }
  catch (e) { ko.push(s); console.log(`  ✘ ${s.id} [${s.regle} · ${s.famille} · composant ${s.composant}] ${s.attente}\n      cas : ${s.cas} · décision : ${s.decision}\n      ${String(e.message).split('\n')[0].slice(0, 300)}`); }
}
if (direct) console.log(`\n  banc de référence : ${ok}/${SCENARIOS.length} conformes à la doctrine${ko.length ? ` — RÉGRESSION sur ${ko.map((s) => s.id).join(', ')} (composants : ${[...new Set(ko.map((s) => s.composant))].join(', ')})` : ''}\n`);
if (direct) process.exit(ko.length ? 1 : 0);
