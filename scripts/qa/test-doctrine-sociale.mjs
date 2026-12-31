// =====================================================================
// scripts/qa/test-doctrine-sociale.mjs — RECETTE de la doctrine sociale consolidée du 11/12/2026 (profil S, arbitrages A à F) : les 24 scénarios du §6
// de docs/referentiel/DOCTRINE_SOCIALE_11_12.md, plus le rejeu temporel du corpus SOC-NON-DATE (56 matières).
//
// Exécute les VRAIES fonctions de production (composerEvenement, composerInstagram, controlerFraicheurMatiere, evaluerCandidat, repartirEtats, dedoublonnerActes,
// controlerPareFeu, identiteDe) sur les affaires FIGÉES du dépôt (scripts/qa/fixtures/relais-scenarios-figes.json). Aucun réseau, aucune base, aucune publication.
// Les faits ajoutés aux affaires figées sont SYNTHÉTIQUES (libellés de test) : ils reproduisent la forme des cas cités, jamais leur contenu éditorial.
// Usage : node scripts/qa/test-doctrine-sociale.mjs
// =====================================================================
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { dossierFiche as dossierFicheVivant, hashDossier } from '../lib/fiche-page.mjs';
import { composerEvenement, controlerFraicheurMatiere, evaluerCandidat, prioriteMatiere, classerMotifs, controlerPareFeu, identiteDe, rappelNonDate, CANAUX_RELAIS, datePrecise, dateEtape, RE_MOTIF_TEMPS } from '../lib/relais-social.mjs';
import { composerInstagram } from '../lib/relais-instagram.mjs';
import { repartirEtats, dedoublonnerActes } from '../lib/relais-social-db.mjs';
import { typeEtapeRelayee, quandFait, libelleEvolution, LIBELLES } from '../lib/social-editorial.mjs';
import { cleEvenement } from '../lib/diffusion-sociale.mjs';

let ko = 0;
const verifie = (nom, cond, detail = '') => { console.log(`  ${cond ? '✅' : '❌'} ${nom}${cond ? '' : ' — ' + String(detail).slice(0, 500)}`); if (!cond) ko++; };
const racine = fileURLToPath(new URL('../../', import.meta.url));
const lire = (f) => JSON.parse(readFileSync(join(racine, f), 'utf8'));
const wording = await import('../../web/src/lib/etat-wording.ts');
const cases = new Map(lire('data/cases.json').cases.map((c) => [c.case_id, c]));
const ev = lire('data/evenements.json');
const FIGES = lire('scripts/qa/fixtures/relais-scenarios-figes.json');
const FICHE_0146 = lire('scripts/qa/fixtures/fiche-0146-8b38c2d4b2470bf8.json');
const dossiers = { 'FR-2026-0146': { hub: FICHE_0146._meta.hub, d: FICHE_0146.dossier, verifie_le: FICHE_0146.dossier.verifie_le } };
ev.fiches_approuvees = { ...(ev.fiches_approuvees ?? {}) };
for (const id of ['FR-2026-0005', 'FR-2026-0146']) {
  const f = FIGES[id];
  cases.set(id, f.entree);
  ev.affaires = { ...ev.affaires, [id]: f.evenements };
  ev.matiere = [...(ev.matiere || []).filter((m) => m.case_id !== id), ...f.matiere];
  if (f.dossier) dossiers[id] = f.dossier;
  ev.fiches_approuvees[id] = { hash: hashDossier(dossiers[id].d) };
}
const dossierFiche = (id) => dossiers[id] ?? dossierFicheVivant(id);
const redirections = lire('data/redirections-affaires.json').redirections ?? {};
const SITE = 'https://sousnosyeux.org';
const H = 36e5, J = 24 * H;

// --- hôte des actes synthétiques : FR-2026-0005 (statut « mise en examen »), source de test d'accès libre ---------------------------------
const ID = 'FR-2026-0005';
const U = 'https://www.charentelibre.fr/exemple-acte';
const N0 = new Date('2026-05-23T12:00:00Z');
const acte = (n, type_relais) => ({ type: 'case_update', sous_type: 'acte', case_id: ID, event_id: `${String(n).repeat(8)}-0000-4000-8000-00000000000${n}`, statut_avant: 'mise en examen', statut_apres: `acte-${String(n).repeat(8)}`, type_relais, ps: 'publiée', retire: false });
const evt = (c, libelle, { date = null, publie_le = '2026-05-20', acces = 'libre', url = U } = {}) => ({ event_id: c.event_id, statut: 'mise en examen', type: 'mesure_procédurale', date, libelle, source: { media: 'Charente Libre', url, publie_le, acces } });
const compo = ({ evts = [], now = N0, dossier = null } = {}) => {
  const e2 = { ...ev, affaires: { ...ev.affaires, [ID]: [...(ev.affaires[ID] || []), ...evts] } };
  if (dossier) e2.fiches_approuvees = { ...ev.fiches_approuvees, [ID]: { hash: hashDossier(dossier.d) } };
  return { cases, ev: e2, redirections, wording, dossierFiche: (x) => (x === ID && dossier ? dossier : dossierFiche(x)), site: SITE, now };
};
const motifsDe = (comp) => CANAUX_RELAIS.flatMap((k) => comp.canaux[k]?.motifs || []);
const textes = (comp) => [comp.pilote?.facebook?.texte, comp.pilote?.x?.texte, comp.pilote?.x?.tentative?.texte].filter(Boolean).join('\n');
const accroche = (comp) => String(comp.pilote?.facebook?.texte ?? '').split('\n')[0];
const ok = (comp) => CANAUX_RELAIS.some((k) => comp.canaux[k]?.ok);
// Dossier de FR-2026-0005 + une étape ANTÉRIEURE (02/05) de remise en liberté : la « décision initiale » des cas Soyaux.
const dosSoyaux = JSON.parse(JSON.stringify(dossierFiche(ID)));
dosSoyaux.d.deroule.push({ date: null, type: 'decision', texte: 'Selon Charente Libre, la personne mise en cause a été remise en liberté sous contrôle judiciaire.', source: { url: 'https://www.charentelibre.fr/acte-initial', media: 'Charente Libre', publie_le: '2026-05-02', acces: 'libre' } });

console.log('\nRecette §6 — 24 scénarios');
// 1. Soyaux : source récente, date du fait nulle, CONFIRMATION EN APPEL (acte distinct)
{
  const c = acte(1, 'remise_en_liberte');
  const e = evt(c, 'Selon Charente Libre, la chambre de l’instruction a confirmé en appel la remise en liberté sous contrôle judiciaire de la personne mise en cause.');
  const comp = composerEvenement(c, compo({ evts: [e], dossier: dosSoyaux }));
  verifie('01 Soyaux, confirmation en appel, date du fait nulle → nouvelle décision qualifiée, « information datée du 20 mai 2026 », aucun jour d’acte inventé, proposable, P0',
    typeEtapeRelayee({ type: 'decision', texte: e.libelle }) === 'remise_en_liberte' && ok(comp) && accroche(comp).includes('remise en liberté (information datée du 20 mai 2026)') && !/ le 20 mai| le \(/.test(textes(comp)) && !comp.rappel && comp.priorite.rang === 'P0',
    JSON.stringify([accroche(comp), motifsDe(comp), comp.rappel]));
}
// 2. Soyaux : simple répétition de la décision initiale
{
  const c = acte(2, 'remise_en_liberte');
  const comp = composerEvenement(c, compo({ evts: [evt(c, 'Selon Charente Libre, la personne mise en cause a été remise en liberté sous contrôle judiciaire.')], dossier: dosSoyaux }));
  const m = motifsDe(comp);
  verifie('02 Soyaux, simple répétition de la décision du 02/05 → silence, motif explicite « aucune nouveauté démontrée », classe non pertinente',
    !ok(comp) && m.some((x) => /aucune nouveauté démontrée/.test(x)) && classerMotifs(m) === 'non_pertinente', JSON.stringify(m));
}
// 3. Soyaux : décision et appel distincts → pas de fusion
{
  const lignes = [{ case_id: ID, avant: 'mise en examen', apres: null, event_id: 'd0000001-x', type: 'decision', libelle: 'La personne mise en cause a été remise en liberté.' },
    { case_id: ID, avant: 'mise en examen', apres: null, event_id: 'a0000002-x', type: 'appel', libelle: 'Le parquet a fait appel de la remise en liberté.' }];
  const r = repartirEtats(lignes), d = dedoublonnerActes(r);
  const k = r.map((x) => cleEvenement('case_update', x.case_id, x.statut_apres));
  verifie('03 Soyaux, décision puis appel du parquet → deux matières, deux clés, jamais fusionnées (types remise_en_liberte / appel)',
    r.length === 2 && d.length === 2 && new Set(k).size === 2 && r.map((x) => x.type_relais).join() === 'remise_en_liberte,appel', JSON.stringify(r.map((x) => [x.statut_apres, x.type_relais])));
}
// 4. Saint-Genès : ouverture confirmée, procès annoncé jusqu'à une date
{
  const c = acte(4, 'audience');
  const e = evt(c, 'Selon Charente Libre, le procès de l’ancien enseignant s’est ouvert devant la cour criminelle, il devait se poursuivre jusqu’au 29 mai.', { date: '2026-05-21', publie_le: '2026-05-21' });
  const pendant = composerEvenement(c, compo({ evts: [e] })), apres = composerEvenement(c, compo({ evts: [e], now: new Date('2026-06-01T12:00:00Z') }));
  verifie('04 Saint-Genès, ouverture confirmée → « procès le 21 mai 2026 », jamais « en cours », P0 ; après la période (01/06) → pas de post (source non récente)',
    ok(pendant) && accroche(pendant).includes('procès le 21 mai 2026') && !/en cours/i.test(textes(pendant)) && pendant.priorite.rang === 'P0' && /ouverture/.test(pendant.priorite.motif)
    && !ok(apres) && motifsDe(apres).some((m) => /information non récente/.test(m)), JSON.stringify([accroche(pendant), motifsDe(pendant), pendant.priorite, motifsDe(apres)]));
}
// 5. Saint-Genès : verdict nouveau après une proposition new_case expirée
{
  const entree = { ...cases.get(ID), statut_judiciaire: 'condamnation non définitive' };
  const c = { type: 'case_update', case_id: ID, event_id: 'v-1', statut_avant: 'procès', statut_apres: 'condamnation non définitive', decide_at: new Date(N0.getTime() - 2 * H), evenement_enregistre_at: new Date(N0.getTime() - H), ps: 'publiée', retire: false };
  const v = evaluerCandidat(c, { t0: new Date(N0.getTime() - 5 * J), now: N0, holds: new Set(), entree, ficheHash: 'h', servi: true, ficheServie: { status: 200, hash: 'h' }, proposition: false, ledger: false });
  verifie('05 verdict approuvé après une proposition new_case expirée → matière nouvelle (clé distincte, expiration sans effet), P0',
    cleEvenement('new_case', ID) !== cleEvenement('case_update', ID, 'condamnation non définitive') && !v.raisons.some((m) => /déjà proposé|déjà diffusé/.test(m)) && prioriteMatiere(c, {}).rang === 'P0', JSON.stringify(v.raisons));
}
// 6. Procès annoncé, date atteinte, aucune preuve de tenue
{
  const c = acte(6, 'audience');
  const comp = composerEvenement(c, compo({ evts: [evt(c, 'Selon Charente Libre, le procès est programmé le 21 mai devant le tribunal correctionnel.', { date: '2026-05-21', publie_le: '2026-05-18' })] }));
  verifie('06 procès annoncé, date atteinte, aucune source à jour → silence (« date annoncée atteinte »), ni « à venir » ni « tenu »', !ok(comp) && motifsDe(comp).some((m) => /date annoncée atteinte/.test(m)), JSON.stringify(motifsDe(comp)));
}
// 7. Réquisitions 20 ans
{
  const c = acte(7, 'audience');
  const t = 'Selon Charente Libre, vingt ans de réclusion criminelle ont été requis contre l’accusé devant la cour criminelle.';
  const comp = composerEvenement(c, compo({ evts: [evt(c, t, { date: '2026-05-21', publie_le: '2026-05-21' })] }));
  verifie('07 réquisitions de 20 ans → typées « audience » (procès), jamais une condamnation (libellé, priorité P1 « selon l’apport »)',
    typeEtapeRelayee({ type: 'decision', texte: t }) === 'audience' && accroche(comp).includes('procès le 21 mai 2026') && !/condamn/i.test(accroche(comp)) && comp.priorite.rang === 'P1', JSON.stringify([accroche(comp), comp.priorite]));
}
// 8. POC-10 : statut qui rejoint un fait documenté il y a 60 jours
{
  const src = { url: U, publie_le: '2026-03-24', acces: 'libre' };
  const a = controlerFraicheurMatiere({ source: src, dateFait: '2026-03-24', now: N0 }), b = controlerFraicheurMatiere({ source: { ...src, publie_le: '2026-05-22' }, dateFait: '2026-03-24', now: N0 });
  verifie('08 statut aligné sur un fait documenté il y a 60 j → silence (alignement documentaire tardif ≠ évolution effective)',
    a.some((m) => /information non récente/.test(m)) && b.some((m) => /fait ancien/.test(m)), JSON.stringify([a, b]));
}
// 9–12. Nouvelles affaires et premières mises en ligne (FR-2026-0146, source du 11/11)
const cand0146 = (extra = {}) => ({ type: 'new_case', case_id: 'FR-2026-0146', ps: 'publiée', retire: false, ...extra });
const compo0146 = (now) => ({ cases, ev, redirections, wording, dossierFiche, site: SITE, now });
{
  const comp = composerEvenement(cand0146(), compo0146(new Date('2026-11-13T12:00:00Z')));
  verifie('09 nouvelle affaire récente (source, publication récentes) → proposable sous l’horloge « source », P0, sans en-tête d’ajout', ok(comp) && !comp.ajout && comp.priorite.rang === 'P0' && !/ajoutée sur Sous nos yeux/.test(textes(comp)), JSON.stringify(motifsDe(comp)));
}
{
  const now = new Date('2026-12-01T12:00:00Z');
  const comp = composerEvenement(cand0146({ premiere_mise_en_ligne_at: new Date(now.getTime() - 2 * J) }), compo0146(now));
  const ig = composerInstagram(cand0146({ premiere_mise_en_ligne_at: new Date(now.getTime() - 2 * J) }), compo0146(now));
  const fb = comp.canaux.facebook;
  verifie('10 première fiche, fait ancien, mise en ligne il y a 2 j → « Nouvelle affaire ajoutée sur Sous nos yeux (information publiée par la presse le 11 novembre 2026) » en tête, P2, Facebook + Instagram, contrôleur passé',
    fb?.ok && /^Nouvelle affaire ajoutée sur Sous nos yeux \(information publiée par la presse le 11 novembre 2026\)\./.test(fb.texte) && comp.priorite.rang === 'P2' && ig.ok && ig.texte.startsWith('Nouvelle affaire ajoutée sur Sous nos yeux')
    && !/nouvelle affaire judiciaire/i.test(textes(comp)), JSON.stringify([fb?.motifs, (fb?.texte ?? '').slice(0, 120), ig.motifs, comp.canaux.x?.motifs]));
  const sans = composerEvenement(cand0146(), compo0146(now));
  verifie('10 bis même cas SANS horodatage fiable de mise en ligne → attente explicable (motif dit), aucun horodatage inventé, motif de la source conservé',
    !ok(sans) && classerMotifs(motifsDe(sans)) === 'attente' && motifsDe(sans).some((m) => /information non récente/.test(m)), JSON.stringify(motifsDe(sans)));
  // Doctrine « un événement, une fenêtre » (31/12), drapeau ACTIF : une affaire RÉELLEMENT ancienne à sa première mise en ligne (source du 11/11, en ligne le 29/11)
  // garde sa fenêtre « ajoutée sur Sous nos yeux » — la fenêtre figée ne retire rien à une affaire ancienne nouvellement publiée.
  const actif = composerEvenement(cand0146({ premiere_mise_en_ligne_at: new Date(now.getTime() - 2 * J) }), { ...compo0146(now), unEvenement: true });
  verifie('10 ter drapeau actif — affaire ancienne nouvellement publiée : même proposition « ajoutée sur Sous nos yeux » (aucune perte de la première fenêtre)',
    actif.canaux.facebook?.ok && !!actif.ajout && !actif.fenetreFigee && actif.canaux.facebook.texte === fb?.texte, JSON.stringify([actif.canaux.facebook?.motifs, !!actif.ajout]));
}
{
  const now = new Date('2026-12-01T12:00:00Z');
  const comp = composerEvenement(cand0146({ premiere_mise_en_ligne_at: new Date(now.getTime() - 20 * J) }), compo0146(now));
  const db = readFileSync(join(racine, 'scripts/lib/relais-social-db.mjs'), 'utf8');
  verifie('11 même fiche révisée, première mise en ligne il y a 20 j → pas de remise à zéro (« ajout non récent ») ; horloge = PREMIÈRE application (min), jamais la dernière version',
    !ok(comp) && motifsDe(comp).some((m) => /ajout non récent/.test(m)) && (db.match(/min\(p\.applied_at\) premiere_at/g) || []).length === 2 && !/max\(p\.applied_at\)/.test(db), JSON.stringify(motifsDe(comp)));
}
{
  const t0 = new Date('2026-11-20T00:00:00Z');
  const v = evaluerCandidat(cand0146({ decouverte_at: new Date('2026-11-01'), cree_at: new Date('2026-11-01'), fiche_approuvee_at: new Date('2026-11-02') }), { t0, now: new Date('2026-12-01'), holds: new Set(), entree: cases.get('FR-2026-0146'), ficheHash: 'h', servi: true, ficheServie: { status: 200, hash: 'h' } });
  verifie('12 fiche ancienne antérieure à T0 → aucun backfill (« antérieur(e) à T0 »)', !v.ok && v.raisons.some((m) => /antérieur\(e\) à T0/.test(m)), JSON.stringify(v.raisons));
}
// 13. « ce mercredi »
{
  const c = acte(3, 'placement_en_detention');
  const t = 'Selon Charente Libre, la personne mise en cause a été placée en détention provisoire ce mercredi.';
  const hier = 'Selon Charente Libre, la personne mise en cause a été placée en détention provisoire hier.';
  const nonResolu = composerEvenement(c, compo({ evts: [evt(c, hier)] })), resolu = composerEvenement(c, compo({ evts: [evt(c, t)] }));
  verifie('13 date relative non résolue (« hier ») → canal refusé, motif de composition ; « ce mercredi » ATTESTÉ par l’article du mercredi 20 mai (date du fait nulle) → normalisé en « le 20 mai 2026 » dans le libellé, jour concordant, proposable',
    !ok(nonResolu) && motifsDe(nonResolu).some((m) => /date relative/.test(m)) && classerMotifs(motifsDe(nonResolu)) === 'documentaire'
    && ok(resolu) && accroche(resolu).includes('placement en détention provisoire le 20 mai 2026'), JSON.stringify([motifsDe(nonResolu), accroche(resolu), motifsDe(resolu)]));
}
// 14–16. Fraîcheur
{
  const m = controlerFraicheurMatiere({ source: { url: U, publie_le: '2026-05-20', acces: 'libre' }, dateFait: '2026-03-01', now: N0 });
  verifie('14 source fraîche racontant un fait ancien sans apport → silence (« republication d’un fait ancien »)', m.some((x) => /fait ancien/.test(x)), JSON.stringify(m));
  const exc = controlerFraicheurMatiere({ source: { url: U, publie_le: '2026-05-20', acces: 'libre' }, dateFait: '2026-03-01', now: N0, exception: { decide_par: 'test', le: '2026-05-23' } });
  verifie('15 source réellement nouvelle révélant un fait ancien → aucune actualité judiciaire inventée : silence automatique motivé (ÉCART RÉSIDUEL : qualification humaine requise, l’exception F5 ne lève que l’âge de la source)',
    exc.some((x) => /fait ancien/.test(x)), JSON.stringify(exc));
  const p = controlerFraicheurMatiere({ source: { url: U, publie_le: '2026-05-20', acces: 'partiel' }, dateFait: null, now: N0 });
  verifie('16 source partielle → comportement ACTUEL conservé (ACCES_VALIDE inchangé) : « source insuffisante » ; contradiction avec D2 documentée, pas un arbitrage validé', p.some((x) => /source insuffisante/.test(x)), JSON.stringify(p));
}
// 17. Mise en liberté requise mais refusée
verifie('17 mise en liberté requise / demandée puis refusée → jamais « remise en liberté » ; réquisition de détention → jamais « placement »',
  typeEtapeRelayee({ type: 'decision', texte: 'La remise en liberté demandée par la défense a été refusée par le juge.' }) === null
  && typeEtapeRelayee({ type: 'decision', texte: 'Le parquet a requis le placement en détention provisoire de l’enseignant.' }) === null);
// 18. Date au mois
{
  const c = acte(5, 'remise_en_liberte');
  const comp = composerEvenement(c, compo({ evts: [evt(c, 'Selon Charente Libre, la personne mise en cause a été remise en liberté sous contrôle judiciaire.', { date: '2026-05' })] }));
  verifie('18 date du fait au mois → « en mai 2026 », jamais un jour inventé ; fraîcheur : même mois admis, mois ancien refusé ; réserve « connue au mois »',
    quandFait('2026-05') === 'en mai 2026' && libelleEvolution('remise_en_liberte', { date: '2026-05' }) === 'remise en liberté en mai 2026' && accroche(comp).includes('remise en liberté en mai 2026') && !/1er mai/.test(textes(comp))
    && controlerFraicheurMatiere({ source: { url: U, publie_le: '2026-05-20', acces: 'libre' }, dateFait: '2026-05', now: N0 }).length === 0
    && controlerFraicheurMatiere({ source: { url: U, publie_le: '2026-05-20', acces: 'libre' }, dateFait: '2026-03', now: N0 }).some((m) => /fait ancien/.test(m))
    && (comp.canaux.facebook?.reserves ?? []).some((r) => /au mois/.test(r)), JSON.stringify([accroche(comp), motifsDe(comp)]));
}
// 19. X impossible, Facebook / Instagram conformes
{
  const c = acte(8, 'remise_en_liberte');
  const t = 'Selon Charente Libre, la chambre de l’instruction de la cour d’appel a ordonné la remise en liberté sous contrôle judiciaire de la personne mise en cause, assortie d’une interdiction d’exercer toute activité au contact de mineurs, d’une interdiction de paraître dans la commune, d’une obligation de résider hors du département et d’une obligation de pointer chaque semaine à la gendarmerie, dans l’attente de son procès devant le tribunal correctionnel, qui n’est pas encore audiencé.';
  const k = compo({ evts: [evt(c, t)] });
  const comp = composerEvenement(c, k), ig = composerInstagram(c, k);
  verifie('19 texte X impossible à composer fidèlement, Facebook / Instagram conformes → motif de composition X, évaluation indépendante des autres réseaux',
    !comp.canaux.x?.ok && comp.canaux.x.motifs.some((m) => /caractères/.test(m)) && comp.canaux.facebook?.ok && ig.ok, JSON.stringify([comp.canaux.x?.motifs, comp.canaux.facebook?.motifs, ig.motifs]));
}
// 20. Relaxe / issue favorable
{
  const r = repartirEtats([{ case_id: ID, avant: 'condamnation non définitive', apres: 'relaxe / non-lieu / classement', event_id: 'r0000001-x', type: 'decision', libelle: 'La cour d’appel a relaxé le prévenu.' }]);
  const v = evaluerCandidat(r[0], { t0: new Date(N0.getTime() - 5 * J), now: N0, holds: new Set(), entree: { ...cases.get(ID), statut_judiciaire: 'relaxe / non-lieu / classement' }, ficheHash: 'h', servi: true, ficheServie: { status: 200, hash: 'h' } });
  verifie('20 relaxe / issue favorable → périmètre préservé : jamais un « acte » relayable, refus explicite (non significative, statut non diffusable)',
    r.length === 1 && !r[0].sous_type && v.raisons.some((m) => /non significative/.test(m)) && v.raisons.some((m) => /non diffusable/.test(m)), JSON.stringify([r, v.raisons]));
}
// 21. GO ancien sur texte modifié
{
  const c = acte(1, 'remise_en_liberte');
  const e = evt(c, 'Selon Charente Libre, la chambre de l’instruction a confirmé en appel la remise en liberté sous contrôle judiciaire de la personne mise en cause.');
  const comp = composerEvenement(c, compo({ evts: [e], dossier: dosSoyaux }));
  const comp2 = JSON.parse(JSON.stringify(comp)); comp2.canaux.facebook.texte += ' (modifié)';
  const i1 = identiteDe({ ...c, event_key: 'k' }, comp), i2 = identiteDe({ ...c, event_key: 'k' }, comp2);
  const perime = composerEvenement(c, compo({ evts: [e], dossier: dosSoyaux, now: new Date('2026-06-05T12:00:00Z') }));
  verifie('21 GO ancien sur texte modifié → empreinte différente (le GO ne vaut plus) ; source devenue périmée au recontrôle d’envoi → refus',
    i1.canaux.facebook.empreinte !== i2.canaux.facebook.empreinte && !ok(perime) && motifsDe(perime).some((m) => /information non récente/.test(m)));
}
// 22. Deux étapes, même fait, plusieurs sources
{
  const a = { ...acte(9, 'remise_en_liberte'), case_id: 'X' }, f = { type: 'case_update', sous_type: 'fiche_evolution', case_id: 'X', statut_apres: 'liberte-1-0', etape: { type: 'decision', type_relais: 'remise_en_liberte' } };
  const rap = rappelNonDate({ texte: 'Selon un autre média, la personne mise en cause a été remise en liberté.', type: 'remise_en_liberte', source: { publie_le: '2026-05-20' }, dossier: dosSoyaux.d, sources: new Map() });
  verifie('22 même fait, deux chemins ou deux sources → une matière canonique (la plus ancienne) ; la reprise ultérieure est un rappel', dedoublonnerActes([a, f]).length === 1 && /aucune nouveauté/.test(rap ?? ''), String(rap));
}
// 23. Deux actes distincts, même affaire, même statut
{
  const r = repartirEtats([{ case_id: ID, avant: 'mise en examen', apres: 'mise en examen', event_id: 'p0000001-x', type: 'decision', libelle: 'La personne a été placée en détention provisoire.' },
    { case_id: ID, avant: 'mise en examen', apres: 'mise en examen', event_id: 'q0000002-x', type: 'decision', libelle: 'La personne a été remise en liberté sous contrôle judiciaire.' }]);
  const k = r.map((x) => cleEvenement('case_update', x.case_id, x.statut_apres));
  const pf = controlerPareFeu({ event_key: k[1], canal: 'facebook', diffusions: [{ event_key: k[0], canal: 'facebook', etat: 'programme', created_at: N0 }], now: N0 });
  verifie('23 deux actes distincts, même statut → deux matières qualifiées ; pare-feu de fréquence conservé (le second le même jour est refusé)', r.length === 2 && new Set(k).size === 2 && pf.length === 1, JSON.stringify([k, pf]));
}
// 24. Affaire absente de la projection
{
  const v = evaluerCandidat(cand0146({ case_id: 'FR-2026-9999', decouverte_at: new Date(N0.getTime() - H), cree_at: new Date(N0.getTime() - H), fiche_approuvee_at: new Date(N0.getTime() - H) }), { t0: new Date(N0.getTime() - J), now: N0, holds: new Set(), entree: null, ficheHash: null, servi: true, ficheServie: null });
  verifie('24 affaire absente de la projection et sans fiche approuvée (cas Jeanne-d’Arc) → aucun post social', !v.ok && v.raisons.some((m) => /absente de l’artefact public/.test(m)) && v.raisons.some((m) => /aucune fiche individuelle approuvée/.test(m)), JSON.stringify(v.raisons));
}

console.log('\nRecette ciblée avant fusion (PR 209) — données RÉELLES du dépôt');
{
  // 1. Soyaux 0137, acte du 08/12 (Charente Libre) : le contrôle temporel passe ; le PREMIER blocage, identique sur les trois réseaux, est le rappel — la matière approuvée
  //    par la Maintenance dit « remise en liberté sous contrôle judiciaire » sans distinguer la confirmation en appel de la remise du 02/12 (sujet transféré à la Maintenance).
  const ev0 = lire('data/evenements.json');
  const E = (ev0.affaires['FR-2026-0137'] || []).find((x) => x.event_id.startsWith('bd3c7a9e'));
  if (E) {
    const c = { type: 'case_update', sous_type: 'acte', case_id: 'FR-2026-0137', event_id: E.event_id, statut_avant: 'mise en examen', statut_apres: 'acte-bd3c7a9e', type_relais: 'remise_en_liberte', ps: 'publiée', retire: false };
    const cv = { cases: new Map(lire('data/cases.json').cases.map((x) => [x.case_id, x])), ev: ev0, redirections, wording, dossierFiche: dossierFicheVivant, site: SITE, now: new Date('2026-12-11T08:23:36Z') };
    const comp = composerEvenement(c, cv), ig = composerInstagram(c, cv);
    const premier = [comp.canaux.x?.motifs?.[0], comp.canaux.facebook?.motifs?.[0], ig.motifs?.[0] ?? ig.raisons?.[0]];
    verifie('Soyaux 0137 (08/12) : fraîcheur franchie ; premier blocage X / Facebook / Instagram = rappel de la remise du 02/12 (matière Maintenance non distinctive), aucune modification de la matière',
      comp.rappel && premier.every((m) => /déjà rapporté par une source du 2026-12-02/.test(m ?? '')) && !CANAUX_RELAIS.some((k) => (comp.canaux[k]?.motifs || []).some((m) => RE_MOTIF_TEMPS.test(m))), JSON.stringify(premier));
  } else verifie('Soyaux 0137 : acte bd3c7a9e présent dans data/evenements.json', false);
  // 2. Dates partielles : un 1er du mois issu de l'import n'est jamais dit comme un jour sans corroboration ; précision d'origine reprise quand le dossier la porte.
  const dos = { deroule: [{ date: '2026-03', date_nature: 'approximative', texte: 'x', source: { url: 'https://a/1' } }] };
  verifie('dates partielles : AAAA-MM-01 → précision d’origine du dossier (même source) ; sinon mois ; AAAA-01-01 → aucune date ; 1er écrit dans le texte → jour conservé',
    datePrecise('2026-03-01', { url: 'https://a/1', dossier: dos }) === '2026-03' && datePrecise('2026-05-01', {}) === '2026-05' && datePrecise('2026-01-01', {}) === null
    && datePrecise('2026-05-01', { texte: 'le 1er mai 2026, le juge a…', publie_le: '2026-05-03' }) === '2026-05-01' && datePrecise('2026-05-14', {}) === '2026-05-14'
    && libelleEvolution('remise_en_liberte', { date: datePrecise('2026-05-01', {}), source: { publie_le: '2026-05-20' } }) === 'remise en liberté en mai 2026'
    && libelleEvolution('remise_en_liberte', { date: datePrecise('2026-01-01', {}), source: { publie_le: '2026-05-20' } }) === 'remise en liberté (information datée du 20 mai 2026)');
  verifie('dates d’étape : une date d’ARTICLE n’est jamais la date du fait ; « approximative » au plus au mois ; année seule → information datée',
    dateEtape({ date: '2026-05-20', date_nature: 'article' }) === null && dateEtape({ date: '2026-05-14', date_nature: 'approximative' }) === '2026-05' && dateEtape({ date: '2024', date_nature: 'approximative' }) === null
    && dateEtape({ date: '2026-05-01', date_nature: 'evenement' }) === '2026-05-01');
  {
    const c = acte(7, 'remise_en_liberte');
    const comp = composerEvenement(c, compo({ evts: [evt(c, 'Selon Charente Libre, la personne mise en cause a été remise en liberté sous contrôle judiciaire.', { date: '2026-05-01' })] }));
    verifie('dates partielles, post composé : acte au 2026-05-01 non corroboré → « en mai 2026 », jamais « le 1er mai »', !/1er mai/.test(textes(comp)) && /remise en liberté en mai 2026/.test(textes(comp)), textes(comp).slice(0, 300));
  }
  // 3. Plus-que-parfait : les réquisitions 0012 et 0142 ne sont plus un faux rappel ; nouveauté non démontrée → réserve explicite au GO.
  for (const [id, i] of [['FR-2026-0012', 0], ['FR-2026-0142', 3]]) {
    const x = dossierFicheVivant(id)?.d?.deroule?.[i];
    if (!x) { verifie(`${id} étape ${i} présente`, false); continue; }
    const t = typeEtapeRelayee(x);
    const c = { type: 'case_update', sous_type: 'fiche_evolution', case_id: id, event_id: `recette:${id}:${i}`, statut_avant: null, statut_apres: `etape-recette-${i}`, ps: 'publiee',
      etape: { ...x, ...(t !== x.type ? { type_relais: t } : {}), url: x.source.url, media: x.source.media, publie_le: x.source.publie_le } };
    const now = new Date(`${x.source.publie_le}T12:00:00Z`); now.setUTCDate(now.getUTCDate() + 1);
    const comp = composerEvenement(c, { cases: new Map(lire('data/cases.json').cases.map((y) => [y.case_id, y])), ev: lire('data/evenements.json'), redirections, wording, dossierFiche: dossierFicheVivant, site: SITE, now });
    const reserves = CANAUX_RELAIS.flatMap((k) => comp.canaux[k]?.reserves || []);
    verifie(`plus-que-parfait ${id} (« avait requis ») : pas de verdict de rappel ; réserve « nouveauté non démontrée, à confirmer au GO » ; priorité P1 sélection`,
      !comp.rappel && comp.anteriorite && !motifsDe(comp).some((m) => /rappel/.test(m)) && reserves.some((r) => /plus-que-parfait/.test(r)) && comp.priorite.rang === 'P1', JSON.stringify([comp.rappel, motifsDe(comp).slice(0, 2)]));
  }
  verifie('plus-que-parfait AVEC source plus ancienne du même acte → rappel daté (le temps du verbe seul ne suffit jamais)',
    /plus-que-parfait déjà rapporté par une source du 2026-05-02/.test(rappelNonDate({ texte: 'Selon X, le procureur avait requis deux ans.', type: 'audience', source: { publie_le: '2026-05-20' },
      dossier: { deroule: [{ type: 'audience', texte: 'Selon Y, le procureur a requis deux ans de prison.', source: { url: 'u0', publie_le: '2026-05-02' } }] }, sources: new Map() }) ?? '')
    && rappelNonDate({ texte: 'Selon X, le procureur avait requis deux ans.', type: 'audience', source: { publie_le: '2026-05-20' }, dossier: { deroule: [] }, sources: new Map() }) === null);
  // 4. Première publication : borne = min(applied_at) des décisions de PUBLICATION ; une republication (GO appliqué avant T0) est exclue ; reviews (révision, nouveau GO de fiche) n'y entrent pas.
  const db = readFileSync(join(racine, 'scripts/lib/relais-social-db.mjs'), 'utf8');
  verifie('première publication : min(applied_at) seulement (jamais max ni reviewed_at) ; republication exclue ; la fenêtre ne se rajeunit jamais',
    (db.match(/min\(p\.applied_at\) premiere_at/g) || []).length === 2 && !/max\(p\.applied_at\)|reviewed_at\) premiere/.test(db)
    && /not exists \(select 1 from new_case_proposals q where \(q\.dedup_key = 'publication\|' \|\| c\.case_id or q\.dedup_key like 'publication\|' \|\| c\.case_id \|\| '\|%'\)\s+and q\.decision = 'ACCEPT' and q\.applied_at < \$\{T\}::timestamptz\)/.test(db));
}

console.log('\nCohérence des trois réseaux et libellés');
{
  verifie('libellés : aucun gabarit d’évolution ne peut produire « le » vide ; « {quand} » remplace « {date} »', Object.values(LIBELLES.evolution).every((l) => !/\{date\}/.test(l))
    && Object.keys(LIBELLES.evolution).every((k) => !/ le $| le \(/.test(libelleEvolution(k, { date: null, source: { publie_le: '2026-05-20' } }) ?? '')));
  const igSrc = readFileSync(join(racine, 'scripts/lib/relais-instagram.mjs'), 'utf8');
  verifie('Instagram applique la MÊME décision de fraîcheur que X / Facebook (controlerFraicheurMatiere, ajout, rappel)', /controlerFraicheurMatiere\(\{[^}]*ajout: comp\.ajout[^}]*rappel: comp\.rappel/.test(igSrc) && !/controlerFraicheur\(\{/.test(igSrc));
}

console.log('\nRejeu temporel SOC-NON-DATE (56 matières, 11/12/2026 08:23:36Z, date du fait nulle, accès supposé valide)');
{
  // Dates de source du tableau §5 (n° 1 à 56), dans l'ordre.
  const D = ['2026-03-25', '2026-03-25', '2026-11-25', '2026-11-25', '2025-06-06', '2025-06-06', '2026-11-09', '2025-07-03', '2026-04-13', '2025-12-04', '2025-09-17', '2025-09-17', '2025-09-17', '2025-09-17', '2025-09-17',
    '2026-04-23', '2026-04-23', '2026-06-09', '2026-06-09', '2026-11-15', '2026-11-18', '2026-11-18', '2025-09-29', '2026-04-14', '2026-04-14', '2026-04-14', '2026-04-30', '2026-11-23', '2026-11-29', '2026-11-30',
    '2026-11-30', '2026-05-13', '2025-04-05', '2025-12-01', '2025-12-01', '2026-09-04', '2026-09-29', '2026-02-11', '2026-11-20', '2026-11-20', '2026-11-20', '2026-11-24', '2026-12-08', '2026-10-13', '2026-12-02',
    '2026-12-02', '2026-07-02', '2026-11-12', '2026-11-12', '2026-11-12', '2026-11-19', '2025-12-17', '2026-03-28', '2026-03-28', '2024-06-21', '2025-02-05'];
  const now = new Date('2026-12-11T08:23:36Z');
  const r = D.map((d) => controlerFraicheurMatiere({ source: { url: 'u', publie_le: d, acces: 'libre' }, dateFait: null, now }));
  const passent = D.filter((_, i) => r[i].length === 0);
  verifie('SOC-NON-DATE : 56 matières, 55 refus de fraîcheur, 1 passage (n° 43, source du 08/12) — identique au rejeu de la doctrine : la règle de la source n’est pas assouplie, aucun backfill',
    D.length === 56 && passent.length === 1 && passent[0] === '2026-12-08', JSON.stringify(passent));
}

console.log(ko ? `\n❌ ${ko} vérification(s) en échec` : '\n✅ doctrine sociale du 11/12 : 24 scénarios de recette, cohérence des réseaux et rejeu SOC-NON-DATE démontrés');
process.exit(ko ? 1 : 0);
