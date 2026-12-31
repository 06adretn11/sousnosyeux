#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-coherence-judiciaire.mjs — cohérence statut affiché ↔ décision actuelle d'une fiche (arbitrage d'Adrien, 30/12/2026).
// Remplace la règle propre à l'alternative aux poursuites (PR 281, test-alternative-poursuites §B) par un contrôle GÉNÉRIQUE :
//   - comportement du moteur : fixture FR-2026-0155 figée + cas synthétiques (négations, décisions successives, procédures multiples, personnes
//     distinctes, décalage légitime carte/fiche, « relaxé » dans les inconnues, encadré incohérent, fiche conforme) ;
//   - fiches réelles (data/hub-matiere) : contradiction CERTAINE (bloc de nature opposée au statut) = BLOQUANT ; contradiction PROBABLE = avertissement listé.
// Aucun réseau, aucune base. Usage : node scripts/qa/test-coherence-judiciaire.mjs
// =====================================================================
import { readFileSync, readdirSync } from 'node:fs';
import { situationContradictoire, alertesSituation } from '../lib/stade-judiciaire.mjs';
import { composerEnrichissement } from '../lib/enrichissement.mjs';
import { composer, qualifier } from '../lib/fiche-composer.mjs';

const lire = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
let ko = 0;
const verifie = (nom, cond, detail = '') => { console.log(`${cond ? '  ✅' : '  ❌'} ${nom}${cond ? '' : ' — ' + detail}`); if (!cond) ko++; };
const A = 'alternative aux poursuites', RELAXE = 'relaxe / non-lieu / classement', CONDAMNE = 'condamnation non définitive';
const niveaux = (r) => r.map((x) => x.niveau).sort().join(',');
// Fiche synthétique minimale : statut, couleur du bloc, texte de la décision, inconnues.
const fiche = (statut_affiche, texte, { cat, inconnues = [], titre = 'Situation' } = {}) => ({ statut_affiche, etat_actuel: [texte], inconnues,
  situation: { decision: { label: 'Décision', titre, cat: cat ?? { [A]: 'slate', [RELAXE]: 'green', [CONDAMNE]: 'red', 'condamnation définitive': 'red', 'mise en examen': 'blue', 'enquête': 'blue', 'procès': 'blue', plainte: 'orange' }[statut_affiche], texte } } });
const aucune = (nom, f, o) => { const r = situationContradictoire(f, o); verifie(`aucune alerte — ${nom}`, r.length === 0, JSON.stringify(r)); };
const probable = (nom, f, motif) => { const r = situationContradictoire(f); verifie(`alerte PROBABLE (jamais bloquante) — ${nom}`, r.length > 0 && r.every((x) => x.niveau === 'probable') && (!motif || r.some((x) => x.motif === motif)), JSON.stringify(r)); };
const certaine = (nom, f) => { const r = situationContradictoire(f); verifie(`contradiction CERTAINE (bloquante en QA) — ${nom}`, r.some((x) => x.niveau === 'certaine'), JSON.stringify(r)); };

// ---- 1. Fixture FR-2026-0155 (figée) : la matière Étuz composée par le moteur est conforme ; mutations de la contre-expertise PR 281 ----
const { d, patch } = JSON.parse(lire('scripts/qa/fixtures/alternative-poursuites-0155-base.json'));
const comp = composerEnrichissement({ approuve: { d }, patch, statutCarte: A });
verifie('fixture 0155 : matière acceptée, aucune contradiction, aucun point SITUATION_CONTRADICTOIRE', comp.ok && situationContradictoire(comp.dossier).length === 0 && !(comp.attention || []).length, JSON.stringify([comp.refus, comp.attention]));
const x = comp.dossier;
const avecDecision = (o) => ({ ...x, situation: { ...x.situation, decision: { ...x.situation.decision, ...o } } });
probable('mutation PR 281 : « Le tribunal a relaxé l’animateur. » ajouté aux inconnues', { ...x, inconnues: [...x.inconnues, 'Le tribunal a relaxé l’animateur.'] }, 'INCONNUES');
probable('mutation PR 281 (identique) : texte du bloc seul remplacé par « Le tribunal a relaxé l’animateur. » (phrase d’état et synthèse justes)', avecDecision({ texte: 'Le tribunal a relaxé l’animateur.' }), 'DECISION_ACTUELLE');
probable('mutation : phrase d’état seule dit « condamné » (bloc juste) — chaque surface est jugée séparément', { ...x, etat_actuel: ['L’animateur a été condamné à six mois avec sursis.', ...x.etat_actuel.slice(1)] });
probable('mutation : titre du bloc « Relaxe » sur une fiche alternative', avecDecision({ titre: 'Relaxe' }));
certaine('mutation PR 281 : bloc rendu « green »', avecDecision({ cat: 'green' }));
certaine('mutation : bloc rendu « red »', avecDecision({ cat: 'red' }));
probable('mutation : bloc rendu neutre « blue » (ancien contrôle : bloquant ; désormais alerte)', avecDecision({ cat: 'blue' }), 'BLOC_NEUTRE_SUR_UNE_ISSUE');

// ---- 2. Négations, réquisitions, hypothèses : rien n'est affirmé ----
aucune('« ce n’est ni une condamnation ni une relaxe » (alternative)', fiche(A, "Selon L'Est Républicain, procédure close après exécution d'une mesure alternative aux poursuites (contribution citoyenne). Ce n'est ni une condamnation ni une relaxe."));
aucune('« il n’a pas été condamné » (mise en examen)', fiche('mise en examen', 'Selon Le Parisien, il a été mis en examen ; il n’a pas été condamné.'));
aucune('« Aucune condamnation prononcée » (procès)', fiche('procès', 'Renvoi devant le tribunal. Aucune condamnation prononcée.'));
aucune('« sans relaxe ni condamnation à ce stade » (enquête)', fiche('enquête', 'Selon le parquet, l’enquête se poursuit, sans relaxe ni condamnation à ce stade.'));
aucune('réquisitions et plaidoirie (« le parquet a requis la condamnation », « la défense a plaidé la relaxe »)', fiche('procès', 'Selon France 3, le parquet a requis la condamnation ; la défense a plaidé la relaxe. Délibéré le 12 mars.'));
aucune('hypothèses (« il encourt une condamnation », « les parents craignent un non-lieu »)', fiche('mise en examen', 'Il encourt une condamnation à dix ans. Les parents craignent un non-lieu.'));
aucune('énumération de possibles inconnus dans les inconnues (« non documentée (mise en examen, non-lieu, renvoi) »)', fiche('enquête', 'Une enquête est ouverte.', { inconnues: ['Suite de la procédure non documentée (mise en examen, non-lieu, renvoi).'] }));
aucune('« classée sans suite après l’exécution d’un rappel à la loi » n’est pas une relaxe (alternative)', fiche(A, "L'affaire a été classée sans suite après l'exécution d'un rappel à la loi, indique le procureur."));

// ---- 3. Décisions successives : la plus récente prime ----
aucune('« relaxé en première instance, puis condamné en appel » (statut condamnation)', fiche(CONDAMNE, 'Relaxé en première instance, puis condamné en appel à un an avec sursis.'));
probable('même texte, statut « relaxe » : la décision la plus récente (condamnation) contredit le statut', fiche(RELAXE, 'Relaxé en première instance, puis condamné en appel à un an avec sursis.'));
probable('« condamné en première instance ; la cour d’appel l’a relaxé » (statut condamnation)', fiche(CONDAMNE, 'Condamné en première instance ; la cour d’appel l’a relaxé le 3 mars.'));
aucune('condamnation suivie d’un appel (« condamné, il a fait appel ») : toujours une condamnation non définitive', fiche(CONDAMNE, 'Selon Ouest-France, il a été condamné à deux ans ; il a fait appel.'));

// ---- 4. Procédures multiples / personnes distinctes : alerte marquée « à vérifier », jamais blocage ----
aucune('autre procédure classée, décision actuelle = condamnation (la mention non douteuse prime)', fiche(CONDAMNE, 'Le tribunal l’a condamné le 4 avril. Une autre plainte, distincte, avait été classée sans suite.'));
probable('statut « enquête », seule mention : « une plainte antérieure avait été classée sans suite »', fiche('enquête', 'Selon le parquet, une enquête est ouverte. Une plainte antérieure avait été classée sans suite.'), 'AUTRE_PERSONNE_OU_PROCEDURE_POSSIBLE');
probable('statut « mise en examen », « un autre animateur a été condamné en 2019 »', fiche('mise en examen', 'Il a été mis en examen. Un autre animateur a été condamné en 2019.'), 'AUTRE_PERSONNE_OU_PROCEDURE_POSSIBLE');
aucune('co-prévenu relaxé, personne visée condamnée', fiche(CONDAMNE, 'Le co-prévenu a été relaxé. L’animateur a été condamné à trois ans.'));
verifie('procédure ou personne distincte : jamais « certaine »', ['enquête', 'mise en examen'].every((s) => situationContradictoire(fiche(s, 'Un autre animateur a été condamné en 2019.')).every((r) => r.niveau === 'probable')));

// ---- 4 bis. Formes ajoutées (PR 289, 31/12/2026) : « non coupable », peine sans « condamné », lignes d'état 2+ et lignes « suite » — avec contre-exemples ----
const avecLignes = (f, { lignes = [], suite = [] }) => ({ ...f, etat_actuel: [...f.etat_actuel, ...lignes], situation: { ...f.situation, ...(suite.length ? { suite: { cat: 'blue', lignes: suite } } : {}) } });
const N = 'Il a été renvoyé devant le tribunal correctionnel ; l’audience est fixée en mars.';
probable('« déclaré non coupable » sous statut condamnation', fiche(CONDAMNE, 'Le tribunal l’a déclaré non coupable.'), 'DECISION_ACTUELLE');
aucune('« n’a pas été déclaré coupable » (absence de condamnation rapportée)', fiche('procès', `${N} Il n’a pas été déclaré coupable à ce stade.`));
probable('peine prononcée sans « condamné » (« 24 mois de prison avec sursis ») sous statut relaxe', fiche(RELAXE, 'Selon L’Est Républicain : 24 mois de prison avec sursis.'), 'DECISION_ACTUELLE');
aucune('peine REQUISE (avant et après le verbe)', fiche('procès', `${N} Le parquet a requis deux ans de prison avec sursis. Trois ans d’emprisonnement ont été requis contre le second prévenu.`));
aucune('peine ENCOURUE / prévue par la loi', fiche('mise en examen', 'Il a été mis en examen ; il encourt dix ans de prison. Les faits sont punis de sept ans d’emprisonnement.'));
aucune('décision demandée, non prononcée (« la relaxe a été demandée »)', fiche('procès', 'Le jugement sera rendu le 12 mars ; la relaxe a été demandée par la défense.'));
probable('ligne d’état 2 qui affirme une relaxe (statut condamnation)', avecLignes(fiche(CONDAMNE, 'Le tribunal l’a condamné.'), { lignes: ['La cour d’appel l’a relaxé le 3 mars.'] }), 'LIGNE_SECONDAIRE');
probable('ligne « suite » qui affirme une relaxe (statut condamnation)', avecLignes(fiche(CONDAMNE, 'Le tribunal l’a condamné.'), { suite: ['La cour d’appel l’a relaxé le 3 mars.'] }), 'LIGNE_SECONDAIRE');
aucune('ligne d’état 2 historique (« en première instance, il avait été relaxé »)', avecLignes(fiche(CONDAMNE, 'La cour d’appel l’a condamné.'), { lignes: ['En première instance, il avait été relaxé.'] }));
aucune('ligne d’état 2 : décision ancienne puis appel, statut procès', avecLignes(fiche('procès', 'L’audience d’appel est fixée en mars.'), { lignes: ['Condamné en première instance, il a fait appel.'] }));
aucune('ligne d’état 2 : autre prévenu (« le second animateur a été relaxé »)', avecLignes(fiche(CONDAMNE, 'Le tribunal l’a condamné.'), { lignes: ['Le second animateur a été relaxé.'] }));
aucune('ligne d’état 2 : jugement partiel (« relaxé pour les autres faits ») — forme isolée pour décision', avecLignes(fiche(CONDAMNE, 'Le tribunal l’a condamné.'), { lignes: ['Il a été relaxé pour les autres faits poursuivis.'] }));
aucune('ligne « suite » historique (« le classement de 2019 a été suivi de la reprise de l’enquête »)', avecLignes(fiche('enquête', 'Une information judiciaire est ouverte.'), { suite: ['Le classement sans suite de 2019 a été suivi de la reprise de l’enquête.'] }));
probable('décision actuelle « condamné en première instance, il a fait appel » sous statut procès : décision antérieure, à vérifier', fiche('procès', 'Condamné en première instance, il a fait appel ; l’audience d’appel est fixée en mars.'), 'DECISION_ANTERIEURE_POSSIBLE');

// ---- 5. Encadré incohérent : nature opposée = certaine ; bloc neutre sur une issue = probable (FR-2026-0024 : classement rapporté au conditionnel, bloc bleu voulu) ----
certaine('alternative + bloc green', fiche(A, 'Procédure close après exécution d’une composition pénale.', { cat: 'green' }));
certaine('relaxe + bloc red', fiche(RELAXE, 'Le tribunal a relaxé l’animateur.', { cat: 'red' }));
certaine('relaxe + bloc slate', fiche(RELAXE, 'Le tribunal a relaxé l’animateur.', { cat: 'slate' }));
certaine('condamnation + bloc green', fiche(CONDAMNE, 'L’animateur a été condamné.', { cat: 'green' }));
certaine('mise en examen + bloc red', fiche('mise en examen', 'Il a été mis en examen.', { cat: 'red' }));
probable('relaxe + bloc blue (forme de FR-2026-0024)', fiche(RELAXE, 'Selon Le Figaro, la plainte aurait été classée sans suite ; aucune décision de classement n’a été consultée.', { cat: 'blue' }), 'BLOC_NEUTRE_SUR_UNE_ISSUE');

// ---- 6. Décalage carte / fiche : la fiche est jugée sur SON statut affiché (la carte n'est qu'un repli) ----
aucune('fiche en avance (affiche « condamnation », carte « procès ») : pas de seconde alerte, ETAT_CARTE_EN_RETARD suffit', fiche(CONDAMNE, 'Le tribunal a condamné l’animateur.'), { statut: 'procès' });
const sansStatut = { ...fiche(CONDAMNE, 'Le tribunal a relaxé l’animateur.'), statut_affiche: undefined };
verifie('fiche sans statut affiché : le statut de la carte sert de repli', situationContradictoire(sansStatut, { statut: CONDAMNE }).length > 0 && situationContradictoire(sansStatut).length === 0);
aucune('statut « à qualifier » : rien à comparer', fiche('à qualifier', 'Le tribunal a relaxé l’animateur.', { cat: 'red' }));

// ---- 7. Fiches conformes : aucune alerte ----
aucune('condamnation conforme', fiche(CONDAMNE, 'Selon France 3, le tribunal correctionnel a condamné l’animateur à deux ans de prison avec sursis.'));
aucune('relaxe conforme', fiche(RELAXE, 'Selon franceinfo, le tribunal correctionnel a relaxé l’animateur le 16 juin 2026.'));
aucune('mise en examen conforme', fiche('mise en examen', 'Selon le parquet, l’animateur a été mis en examen et placé sous contrôle judiciaire.'));

// ---- 8. Branchements : composeur (modèle), enrichissement rédigé, message d'approbation ----
const carte = (statut) => ({ case_id: 'FR-TEST-0001', etablissement: 'École Test', commune: 'Ville', type_structure: 'élémentaire', role_mis_en_cause: 'animateur périscolaire', type_affaire: 'agression sexuelle', statut_judiciaire: statut });
const doc = { media: 'France 3', url: 'https://exemple.test/a', publication_date: '2026-11-20', acces: 'libre', origine: 'memoire' };
const vv = (o) => ({ pertinence: 'CETTE_AFFAIRE', pertinence_raison: '', noms: [], faits: [], evenements: [], issue: null, declarations: [], lacunes: [], ecartes: [], ...o });
const E = (o) => ({ portee: 'affaire', type: 'plainte', acteur: 'Famille', texte: 'Une plainte est déposée.', date: '2026-09-01', date_nature: 'evenement', realisation: 'non_applicable', citation: 'une plainte a été déposée', ...o });
const ISSUE = { nature: 'condamnation', date: '2026-11-18', date_nature: 'evenement', appel: 'INCONNU', definitive: 'INCONNU', citation: 'condamné à deux ans', citation_appel: null, citation_definitive: null };
const MEE = E({ type: 'mise_en_examen', acteur: 'Juge', texte: 'Selon l’AFP, l’animateur a été mis en examen.', date: '2026-10-10', citation: 'a été mis en examen' });
const code = (r) => r.attention.filter((a) => a.code === 'SITUATION_CONTRADICTOIRE');
{
  const r = composer({ c: carte('mise en examen'), extractions: [{ doc, v: vv({ issue: ISSUE, evenements: [E({ type: 'decision', acteur: 'Tribunal', texte: 'Selon France 3, le tribunal a condamné l’animateur.', date: '2026-11-18', citation: 'condamné à deux ans' }), MEE, E()] }) }] });
  verifie('composeur, fiche en avance (carte « mise en examen », condamnation citée) : ETAT_CARTE_EN_RETARD seul, aucun SITUATION_CONTRADICTOIRE', r.attention.some((a) => a.code === 'ETAT_CARTE_EN_RETARD') && !code(r).length, JSON.stringify(r.attention.map((a) => a.code)));
  const s = composer({ c: carte(CONDAMNE), extractions: [{ doc, v: vv({ issue: ISSUE, evenements: [E({ type: 'decision', acteur: 'Tribunal', texte: 'Selon France 3, condamné en première instance, l’animateur a été relaxé par la cour d’appel.', date: '2026-11-18', citation: 'condamné à deux ans' }), MEE, E()] }) }] });
  verifie('composeur : décision rédigée qui finit par une relaxe sous une carte « condamnation » ⇒ point MAJEUR SITUATION_CONTRADICTOIRE, fiche A_REVOIR (jamais READY)', code(s).length === 1 && code(s)[0].niveau === 'majeur' && s.qualification !== 'READY', JSON.stringify([s.qualification, s.attention.map((a) => a.code), s.blocages]));
}
{
  const vert = composerEnrichissement({ approuve: { d }, patch: { ...patch, etat: { ...patch.etat, cat: 'green' } }, statutCarte: A });
  verifie('enrichissement rédigé : bloc de nature opposée (alternative en vert) ⇒ matière REFUSÉE (échec fermé)', !vert.ok && vert.refus.some((t) => /nature opposée/.test(t)), JSON.stringify(vert.refus));
  const relaxe = composerEnrichissement({ approuve: { d }, patch: { ...patch, inconnues: ['Le tribunal a relaxé l’animateur.'] }, statutCarte: A });
  verifie('enrichissement rédigé : « relaxé » dans les inconnues ⇒ matière acceptée AVEC point majeur SITUATION_CONTRADICTOIRE (porté au message par enrichir-fiche)', relaxe.ok && relaxe.attention.some((a) => a.code === 'SITUATION_CONTRADICTOIRE' && a.niveau === 'majeur'), JSON.stringify(relaxe));
  verifie('message d’approbation : un point majeur ⇒ qualification A_REVOIR (rubrique « Retiré ou à trancher »)', qualifier({ attention: alertesSituation({ ...x, inconnues: ['Le tribunal a relaxé l’animateur.'] }), etapes: 3 }) === 'A_REVOIR');
  verifie('enrichir-fiche et generer-fiche portent ces points dans generation.attention', /\.\.\.\(comp\.attention \|\| \[\]\)/.test(lire('scripts/enrichir-fiche.mjs')) && /alertesSituation\(dossier, \{ statut: c\.statut_judiciaire \}\)/.test(lire('scripts/generer-fiche.mjs')));
}

// ---- 9 bis. Message Telegram RENDU (contre-recette PR 289) : le point est présent dans le texte envoyé, même long, même si le producteur ne l'a pas calculé ----
{
  const { payloadFiche } = await import('../lib/fiche-page.mjs');
  const { messageDecision } = await import('../lib/discovery-messages.mjs');
  const mute = { ...x, inconnues: [...x.inconnues, 'Le tribunal a relaxé l’animateur.'] };
  const L = 'x'.repeat(300);
  const gen = (n, avecSit) => ({ qualification: 'A_REVOIR', contrat: 'enrichissement-redige-1', modele: null, sources: [], ecartes: [],
    attention: [...Array.from({ length: n }, (_, i) => ({ niveau: 'majeur', code: 'ENRICHISSEMENT_REDIGE', texte: `Point majeur n°${i + 1} ${L}` })), ...(avecSit ? alertesSituation(mute, { statut: A }) : [])],
    acquis: { conservees: [], references_ajoutees: [], retirees: Array.from({ length: 8 }, (_, i) => ({ texte: `Étape retirée ${i} ${L}`, motif: `motif ${L}` })), non_relues: [] } });
  const autresMaj = (n) => Array.from({ length: n }, (_, i) => ({ niveau: 'majeur', code: 'ENRICHISSEMENT_REDIGE', texte: `Point majeur n°${i + 1} ${L}` }));
  const c0 = { case_id: 'FR-TEST-0001', etablissement: 'École Test', commune: 'Ville', statut_judiciaire: A, sources: [] };
  const rendu = (n, maj, avecSit) => messageDecision(payloadFiche({ c: c0, dossier: { hub: null, d: mute, verifie_le: '2026-12-30' }, precedent: maj ? { hub: null, d } : null, sourcesNeon: [], nbEvenements: 0, previewBase: null, generation: gen(n, avecSit) }), 'REVIEW');
  const vu = (m) => /À trancher : Statut affiché « alternative aux poursuites » ; « Ce que l’on ne sait pas » affirme une relaxe/.test(m);
  const cas = [[1, false, true], [6, false, true], [1, true, true], [3, true, true], [6, true, true], [1, true, false], [1, false, false]].map(([n, maj, s]) => ({ n, maj, s, m: rendu(n, maj, s) }));
  verifie('message rendu : SITUATION_CONTRADICTOIRE présent en création et en mise à jour, avec 1 à 6 autres points majeurs (réduction de longueur comprise), message < 4096', cas.every((k) => vu(k.m) && k.m.length < 4096), cas.map((k) => `${k.n}/${k.maj ? 'maj' : 'création'}/${k.s ? 'calculé' : 'absent'} : ${vu(k.m)} ${k.m.length}`).join(' · '));
  verifie('message rendu : point recalculé sur le dossier soumis même quand la génération ne le porte pas (producteur qui ne l’a pas calculé)', cas.filter((k) => !k.s).every((k) => vu(k.m)));
  verifie('message rendu : les points majeurs au-delà du palier sont comptés (« + N autre(s) point(s) à trancher »), jamais tus', /\+ \d+ autre\(s\) point\(s\) à trancher/.test(cas[4].m));
  verifie('payload : la limite à 6 points ne retire jamais SITUATION_CONTRADICTOIRE', payloadFiche({ c: c0, dossier: { hub: null, d: mute, verifie_le: '2026-12-30' }, sourcesNeon: [], nbEvenements: 0, previewBase: null, generation: gen(6, true) }).page.generation.attention.some((a) => a.code === 'SITUATION_CONTRADICTOIRE'));
  // Liste des points CRITIQUES (lib/fiche-page POINTS_CRITIQUES) : un code ajouté (ex. NOM_POSSIBLE, PR 295) est gardé entier, en tête, au dernier palier.
  {
    const { POINTS_CRITIQUES } = await import('../lib/fiche-page.mjs');
    POINTS_CRITIQUES.CODE_CRITIQUE_TEST = /^Point critique de test/;
    const crit = { niveau: 'majeur', code: 'CODE_CRITIQUE_TEST', texte: `Point critique de test ${'y'.repeat(200)} fin.` };
    const long = { ...mute, etat_actuel: mute.etat_actuel.map((l) => `${l} ${L.slice(0, 200)}`), inconnues: [...mute.inconnues, ...[1, 2, 3].map((i) => `Inconnue ${i} ${L}`)] };
    const g = { ...gen(7, true), attention: [...gen(7, true).attention, crit] };
    const m = messageDecision(payloadFiche({ c: c0, dossier: { hub: null, d: long, verifie_le: '2026-12-31' }, precedent: { hub: null, d }, sourcesNeon: [], nbEvenements: 0, previewBase: null, generation: g }), 'REVIEW');
    const p = payloadFiche({ c: c0, dossier: { hub: null, d: mute, verifie_le: '2026-12-31' }, sourcesNeon: [], nbEvenements: 0, previewBase: null, generation: { ...g, attention: [...autresMaj(8), crit, ...alertesSituation(mute, { statut: A })] } });
    delete POINTS_CRITIQUES.CODE_CRITIQUE_TEST;
    verifie('points critiques : SITUATION et un code ajouté à POINTS_CRITIQUES restent entiers dans une mise à jour longue (7 autres points), message < 4096, autres comptés',
      vu(m) && m.includes(crit.texte) && m.length < 4096 && /\+ \d+ autre\(s\) point\(s\) à trancher/.test(m) && m.indexOf('Point critique de test') < m.indexOf('Point majeur n°'), `${m.length}`);
    verifie('points critiques : la limite à 6 du résumé de génération ne les retire jamais (8 autres points majeurs)', ['CODE_CRITIQUE_TEST', 'SITUATION_CONTRADICTOIRE'].every((k) => p.page.generation.attention.some((a) => a.code === k)) && p.page.generation.attention.length <= 6 + 2);
  }
  verifie('message rendu : fiche conforme ⇒ aucun point SITUATION', !/Statut affiché « /.test(messageDecision(payloadFiche({ c: c0, dossier: { hub: null, d: x, verifie_le: '2026-12-30' }, sourcesNeon: [], nbEvenements: 0, previewBase: null, generation: gen(1, false) }), 'REVIEW')));
}

// ---- 9. Fiches réelles : certaine = bloquant ; probable = avertissement listé (examiné à la main, jamais un veto web) ----
const cases = new Map(JSON.parse(lire('data/cases.json')).cases.map((c) => [c.case_id, c]));
const reelles = readdirSync(new URL('../../data/hub-matiere/', import.meta.url)).filter((f) => f.endsWith('.json'))
  .flatMap((f) => Object.entries(JSON.parse(lire(`data/hub-matiere/${f}`)).dossiers ?? {}));
const constats = reelles.flatMap(([id, y]) => situationContradictoire(y, { statut: cases.get(id)?.statut_judiciaire }).map((r) => ({ id, ...r })));
const certaines = constats.filter((r) => r.niveau === 'certaine'), probables = constats.filter((r) => r.niveau === 'probable');
for (const p of probables) console.log(`  ⚠️  ${p.id} [${p.motif}] ${p.texte}`);
verifie(`fiches réelles (${reelles.length}) : aucune contradiction CERTAINE (bloc de nature opposée au statut affiché) — ${probables.length} alerte(s) probable(s) listée(s), non bloquante(s)`, !certaines.length, certaines.map((r) => `${r.id} : ${r.texte}`).join(' | '));

console.log(ko ? `\n❌ ${ko} vérification(s) en échec` : `\n✅ Cohérence judiciaire : toutes les vérifications passent${probables.length ? ` (${probables.length} avertissement(s) à examiner)` : ''}`);
process.exit(ko ? 1 : 0);
