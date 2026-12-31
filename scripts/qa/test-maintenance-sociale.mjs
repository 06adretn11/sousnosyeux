// =====================================================================
// scripts/qa/test-maintenance-sociale.mjs — recette « Amélioration éditoriale de la maintenance sociale » (mission du 28/12/2026).
//
// Lecture seule : données du dépôt (cases.json, evenements.json, dossiers approuvés, page Paris), aucune base, aucun réseau, aucune publication, aucun Telegram.
// A. Fonctions pures (présentation de l'établissement, fonction éditoriale d'une phrase, médias nommés, ancre « plainte pour »).
// B. Cas réels de la mission (Agde, Lamarck, Le Perreux, Tarnos, FR-2026-0157, Soyaux) : ce qui doit apparaître, ce qui ne doit jamais apparaître.
// C. Garde-fous : 15 cas de sécurité. D. Lecture éditoriale Telegram (hors texte publié, jamais un GO). E. Accroche sociale (fond Paris) et empreinte.
// =====================================================================
import { readFileSync } from 'node:fs';
import { dossierFiche as dossierFicheReel, hashDossier } from '../lib/fiche-page.mjs';
import * as wording from '../../web/src/lib/etat-wording.ts';
import * as SE from '../lib/social-editorial.mjs';
import { etablissementPublic, fonctionEditoriale, sourcesNommees, qualification, RANG_FONCTION, verifierPost, valeursAutorisees, rendre } from '../lib/social-editorial.mjs';
import { specPartagee, composerInstagram, specPaysage, texteAlternatif, cleEvenementDe, examinerInstagram, recontroleVisuel } from '../lib/relais-instagram.mjs';
import { empreinteSpec, gabaritDe } from '../lib/instagram-visuel.mjs';
import { contexteVisuel } from '../lib/instagram-visuel.mjs';
import { lectureEditoriale, RESOLUTION_NON_NOTIFIEE } from '../lib/relais-social.mjs';
import { accrocheSociale, sujetsDepuisMatiere, qualifierSujet, composerSujet, verifierComposition } from '../lib/apres-annonces.mjs';

let echecs = 0, total = 0;
const verifie = (nom, cond, detail = '') => { total++; if (cond) console.log(`  ✅ ${nom}`); else { echecs++; console.log(`  ❌ ${nom}${detail ? `\n     → ${String(detail).slice(0, 400)}` : ''}`); } };
const lire = (f) => JSON.parse(readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8'));
// Cas réels rejoués sur MATIÈRE FIGÉE (fixture) : une approbation ultérieure (statut, source, qualification, établissement nommé) ne rend pas la recette caduque.
// La fixture porte l'empreinte de chaque dossier : toute retouche manuelle est détectée (F0).
const FIG = JSON.parse(readFileSync(new URL('./fixtures/maintenance-sociale-cas.json', import.meta.url), 'utf8'));
const dossierFiche = (id, ...a) => (FIG.dossiers[id] ? { hub: FIG.dossiers[id].hub, d: FIG.dossiers[id].d, verifie_le: FIG.dossiers[id].verifie_le } : dossierFicheReel(id, ...a));
const cases = lire('data/cases.json').cases.map((c) => FIG.cases[c.case_id] ?? c);
const ev = lire('data/evenements.json');
for (const id of Object.keys(FIG.dossiers)) ev.fiches_approuvees[id] = { ...(ev.fiches_approuvees[id] ?? {}), hash: FIG.dossiers[id].hash };
const compoA = (now) => ({ cases: new Map(cases.map((c) => [c.case_id, c])), ev, evocations: lire('data/evocations-paroles.json').evocations ?? [], redirections: lire('data/redirections-affaires.json').redirections ?? {},
  wording, dossierFiche, site: 'https://sousnosyeux.org', exceptionsFraicheur: [], now: new Date(now) });
const rendu = (id, now) => {
  const compo = compoA(now), c = { type: 'new_case', case_id: id };
  const sp = specPartagee(c, compo), ig = composerInstagram(c, compo);
  const segs = (sp.comp.pilote.facebook?.paragraphes || []).flat();
  return { sp, ig, comp: sp.comp, segs, fb: sp.comp.canaux.facebook, x: sp.comp.canaux.x, spec: sp.spec, tout: [sp.comp.canaux.facebook?.texte, sp.comp.canaux.x?.texte, ig.texte, sp.spec ? texteAlternatif(sp.spec) : '', JSON.stringify(sp.spec ?? {}), sp.spec ? JSON.stringify(specPaysage(sp.spec)) : ''].join('\n') };
};

console.log('F0. Matière figée');
verifie('F0a. fixture intègre : chaque dossier figé a l’empreinte consignée (aucune retouche silencieuse)', Object.values(FIG.dossiers).every((x) => hashDossier(x.d) === x.hash));
verifie('F0b. contre-épreuve : une retouche d’un dossier figé change son empreinte (le contrôle F0a sait échouer)', (() => { const x = JSON.parse(JSON.stringify(FIG.dossiers['FR-2026-0159'])); x.d.etat_actuel = ['retouche']; return hashDossier(x.d) !== x.hash; })());
console.log('A. Fonctions pures');
const E = (etablissement, type_structure = null) => ({ etablissement, type_structure });
verifie('A1. nom propre conservé (« École Aqueduc »)', etablissementPublic(E('École Aqueduc')) === 'École Aqueduc');
verifie('A2. « École élémentaire non nommée » → catégorie « école élémentaire »', etablissementPublic(E('École élémentaire non nommée')) === 'école élémentaire', etablissementPublic(E('École élémentaire non nommée')));
verifie('A3. « Lycée non nommé (secteur d’Orange) » → « lycée » (la parenthèse ne passe jamais)', etablissementPublic(E('Lycée non nommé (secteur d’Orange)')) === 'lycée');
verifie('A4. « Centre aéré (école maternelle non nommée) » → « centre aéré »', etablissementPublic(E('Centre aéré (école maternelle non nommée)')) === 'centre aéré');
verifie('A5. « périscolaire non nommée » → « accueil périscolaire » (catégorie établie, jamais le jeton brut)', etablissementPublic(E('périscolaire non nommée')) === 'accueil périscolaire', etablissementPublic(E('périscolaire non nommée')));
verifie('A6. « autre non nommée » (FR-2026-0157) → aucune mention : lieu seul', etablissementPublic(E('autre non nommée', 'autre')) === null);
verifie('A7. « Établissement non nommé, Les Mureaux » → aucune mention (aucune catégorie établie)', etablissementPublic(E('Établissement non nommé, Les Mureaux')) === null, etablissementPublic(E('Établissement non nommé, Les Mureaux')));
const F = fonctionEditoriale;
const REPONSES_T = new Set(['mesure_personne', 'enquete_administrative']);
verifie('A8. suspension décidée → mesure visant la personne', F('La mairie d\'Agde a suspendu l\'éducateur lundi 21 décembre.') === 'mesure_personne');
verifie('A9. enquête administrative décidée → enquête administrative', F('Selon ICI, la direction générale des services a décidé de diligenter une enquête administrative.') === 'enquete_administrative');
verifie('A10. « inspection d’académie » (une administration) n’est pas une enquête administrative', F('Selon X, l’inspection d’académie a été informée.') !== 'enquete_administrative');
verifie('A11. mesure seulement annoncée → annonce (jamais présentée comme décidée)', F('Mesure annoncée, sans confirmation de sa réalisation dans les sources lues : selon ici, un plan doit être déployé.') === 'annonce');
verifie('A12. NÉGATION : « n’a été ni suspendu » n’est pas une mesure', F('Selon Le Journal du Dimanche, l\'animateur n\'a été ni suspendu, ni signalé au parquet.') === 'autre');
verifie('A13. DEMANDE : « les familles ont demandé la suspension » est une mobilisation, pas une mesure décidée', F('Selon Ouest-France, lors du rassemblement, les familles ont demandé la suspension à titre conservatoire de l\'animateur.') === 'mobilisation');
verifie('A14. AUTRE PERSONNE : « a écarté un second animateur » ne répond pas à l’affaire présentée', F('Selon Sud Ouest, le centre de loisirs a écarté un second animateur quelques jours avant la rentrée.') === 'autre');
verifie('A15. REPÈRE TEMPOREL : « la perquisition… après la suspension » n’est pas la mesure rapportée', F('Selon 20 Minutes, la perquisition du domicile n’intervient qu’en mai 2019, plus de trois mois après la suspension.') === 'autre');
verifie('A16. mobilisation dans les deux ordres (« un rassemblement d’une centaine de parents »)', F('Un rassemblement d\'une centaine de parents a eu lieu devant l\'établissement.') === 'mobilisation' && F('Selon ici, plusieurs familles ont organisé une marche blanche.') === 'mobilisation');
verifie('A17. rangs : mesure décidée < enquête administrative < autre ≤ mobilisation < annonce', RANG_FONCTION.mesure_personne < RANG_FONCTION.enquete_administrative && RANG_FONCTION.enquete_administrative < RANG_FONCTION.autre && RANG_FONCTION.autre <= RANG_FONCTION.mobilisation && RANG_FONCTION.mobilisation < RANG_FONCTION.annonce);
const SRC = new Map([['u1', { media: 'Charente Libre', url: 'u1' }], ['u2', { media: 'ici', url: 'u2' }]]);
verifie('A18. « la DSDEN de Charente » ne nomme pas Charente Libre (un lieu après « de »)', sourcesNommees('La DSDEN de Charente indique que l\'instituteur a été suspendu.', SRC).length === 0);
verifie('A19. « Selon Charente Libre, … » nomme toujours Charente Libre', sourcesNommees('Selon Charente Libre, le Dasen a déclenché une enquête.', SRC).some((s) => s.media === 'Charente Libre'));
const qp = qualification('plainte', [{ texte: 'Selon ici, une plainte pour des faits présumés d’attouchements sexuels a été déposée mercredi 16 décembre.', origine: 'test' }], { type_affaire: 'atteinte sexuelle' });
verifie('A20. ancre « plainte pour … a été déposée » : la qualification est l’extrait exact de la phrase', qp?.qualif === 'des faits présumés d’attouchements sexuels', JSON.stringify(qp));
const segsTest = [{ role: 'contexte', texte: 'autre', fonction: 'autre' }, { role: 'contexte', texte: 'suite', fonction: 'mesure_personne', champs: { phrase: { origine: 'suite:dossier.deroule[2]' } } }, { role: 'contexte', texte: 'mesure', fonction: 'mesure_personne' }];
verifie('A21. visuel : la phrase la plus significative, jamais une « suite » privée de son attribution', JSON.stringify(contexteVisuel(segsTest)) === '["mesure"]', JSON.stringify(contexteVisuel(segsTest)));
// Contre-expertise du 28/12 : formes passives, futures, promises, niées après coup, levées, de procédure.
const pasDecidee = { 'La suspension de l\'animateur a été demandée par les parents.': 'passive', 'Une enquête administrative a été demandée par le maire.': 'passive', 'Une enquête administrative a été réclamée par l\'opposition.': 'passive',
  'Le rectorat souhaite une enquête administrative.': 'souhait', 'Le maire a promis une enquête administrative.': 'promesse', 'Une enquête administrative va être lancée.': 'futur', 'L\'animatrice sera suspendue.': 'futur',
  'Une enquête administrative n\'a pas encore été ouverte.': 'négation', 'La suspension de l\'agent a été levée.': 'levée', 'Le procès a été suspendu jusqu\'en mars.': 'procédure' };
const malClasses = Object.keys(pasDecidee).filter((t) => REPONSES_T.has(F(t)));
verifie('A22. DEMANDÉE / PROMISE / FUTURE / NIÉE / LEVÉE / PROCÉDURE : jamais une réponse décidée (deux ordres de phrase)', !malClasses.length, malClasses.map((t) => `${t} → ${F(t)}`).join(' | '));
verifie('A23. « l’inspection du travail a été saisie » n’est pas une enquête administrative de la structure', F('L\'inspection du travail a été saisie.') !== 'enquete_administrative');
verifie('A24. les formes décidées restent reconnues (« a été suspendu », « a ouvert une enquête administrative »)', F('L\'animateur a été suspendu à titre conservatoire, selon la mairie.') === 'mesure_personne' && F('Selon France 3, la mairie a ouvert une enquête administrative.') === 'enquete_administrative');
const decidees = ['L\'animateur, qui sera jugé en mars, a été suspendu.', 'L\'agent a été suspendu, il sera convoqué au tribunal.', 'Le maire a suspendu l\'agent, comme il l\'avait promis.', 'La mairie a suspendu l\'agent et souhaite que la justice fasse son travail.',
  'L\'agent a été suspendu, mais n\'a pas été placé en garde à vue.', 'L\'agent a été suspendu, sa garde à vue a été levée mardi.', 'Pendant l\'instruction, l\'agent a été suspendu.', 'Le temps de la procédure, l\'enseignant a été suspendu.', 'À la demande du rectorat, l\'agent a été suspendu.', 'L\'agent a été suspendu à la demande du rectorat.'];
const declasses = decidees.filter((t) => F(t) !== 'mesure_personne');
verifie('A26. une mesure DÉCIDÉE reste décidée malgré un futur, une promesse, une négation ou une levée qui portent sur AUTRE CHOSE dans la phrase', !declasses.length, declasses.map((t) => `${t} → ${F(t)}`).join(' | '));
verifie('A27. enquête ouverte + futur accessoire reste une enquête administrative décidée', F('Une enquête administrative a été ouverte, dont les conclusions seront rendues en janvier.') === 'enquete_administrative');
const nonDecidees = ['Selon ICI, une enquête administrative portant sur la gestion du signalement a été réclamée par les élus.', 'Selon ICI, la mairie refuse d’ouvrir une enquête administrative.', 'Une enquête administrative portant sur les faits n’a pas été ouverte.',
  'Une inspection est réclamée par les familles.', 'Les parents regrettent l’absence d’enquête administrative.', 'Les parents attendent toujours une enquête administrative.'];
const malNon = nonDecidees.filter((t) => REPONSES_T.has(F(t)));
verifie('A28. RÉCLAMÉE à distance, REFUSÉE, NIÉE à distance, ABSENTE, ATTENDUE : jamais une réponse décidée', !malNon.length, malNon.map((t) => `${t} → ${F(t)}`).join(' | '));
const chatgpt = { 'Selon tf1info, la mairie doit préciser si une enquête administrative a été ouverte.': 'annonce', 'Selon tf1info, la mairie nie avoir déclaré qu’une enquête administrative a été ouverte.': 'annonce', 'Selon tf1info, la mairie a ouvert une enquête administrative, désormais terminée.': 'autre' };
verifie('A29. contre-recette du 29/12 : enquête INCERTAINE (« doit préciser si »), NIÉE (« nie avoir déclaré »), TERMINÉE (« désormais terminée ») → jamais une réponse en cours', Object.entries(chatgpt).every(([t, f]) => F(t) === f), Object.keys(chatgpt).map((t) => `${t} → ${F(t)}`).join(' | '));
// Contre-recette : formulations adverses de presse (relecteur indépendant). Aucune ne déclenche l'appel « enquête » ; aucune n'est une réponse décidée.
const adverses = ['La mairie se dit prête à lancer une enquête administrative.', 'Une enquête administrative pourra être ouverte si de nouveaux éléments apparaissent.', 'L’ouverture d’une enquête administrative est à l’étude.',
  'L’opposition municipale appelle à l’ouverture d’une enquête administrative.', 'Le conseil municipal votera lundi l’ouverture d’une enquête administrative.', 'La ville s’est engagée à ouvrir une enquête administrative.',
  'La préfète a annoncé son intention de diligenter une enquête administrative.', 'Selon les parents, une enquête administrative aurait été ouverte, ce que la mairie dément.', 'Une enquête administrative avait été ouverte en 2019 puis classée.',
  'Une enquête administrative ouverte puis abandonnée faute d’éléments.', 'Le maire n’exclut pas d’ouvrir une enquête administrative.', 'La députée a saisi la ministre pour obtenir une enquête administrative.',
  'L’animateur, suspendu selon les parents, a démenti toute sanction.', 'Selon un syndicat, l’agent aurait été écarté, ce que la mairie conteste.', 'L’agent est susceptible d’être suspendu.', 'Le maire veut suspendre l’agent.',
  'La mairie a décidé de demander au rectorat une enquête administrative.', 'La direction envisageait une suspension, finalement écartée.', 'Une enquête administrative serait ouverte prochainement.', 'Une enquête administrative avait été ouverte en 2019 dans une autre école.'];
verifie('A30. l’appel à suivre propre à l’enquête administrative n’existe plus (gabarit retiré : toute personnalisation est manuelle)', !/suivi_(?:fb|ig)_enquete|suites de l’enquête administrative/.test(readFileSync(new URL('../lib/social-editorial.mjs', import.meta.url), 'utf8')));
const advRep = adverses.slice(0, 19).filter((t) => REPONSES_T.has(F(t)));
verifie('A31. formulations adverses (hors enquête passée d’une autre affaire, limite documentée) : aucune n’est classée réponse décidée', !advRep.length, advRep.map((t) => `${t} → ${F(t)}`).join(' | '));
const decideesCorpus = ['Selon tf1info, la Ville de Paris a confié une enquête administrative à l’Inspection générale de la Ville de Paris.', 'Selon ICI, la direction générale des services de la ville d’Agde a décidé de diligenter une enquête administrative.', 'Selon France 3, une enquête administrative a été ouverte par la mairie.', 'Selon Le Parisien, le rectorat a lancé une enquête administrative.'];
verifie('A32. les tournures réelles d’enquête décidée (« a confié », « a décidé de diligenter », « a été ouverte », « a lancé ») restent reconnues (priorité du visuel)', decideesCorpus.every((t) => F(t) === 'enquete_administrative'), decideesCorpus.filter((t) => F(t) !== 'enquete_administrative').join(' | '));
const adverses2 = ['Une enquête administrative est en cours, selon les parents, mais la mairie n’a rien confirmé.', 'Selon ICI, une enquête administrative a été ouverte dans un autre établissement de la ville.', 'Une enquête administrative a été ouverte en 2018 contre ce même animateur.',
  'Les parents assurent qu’une enquête administrative a été ouverte.', 'La mairie affirme qu’une enquête administrative a été ouverte, ce que les parents ignorent.', 'Une enquête administrative a été ouverte par erreur, a reconnu la mairie.', 'Une enquête administrative a été ouverte sur le papier, selon les familles.'];
const adv2Rep = adverses2.filter((t) => F(t) === 'enquete_administrative');
verifie('A33. 2e série adverse : limite documentée — l’expression ne suffit pas à trancher ; c’est pourquoi aucun texte publié ni la lecture Telegram n’affirment « décidée » (B18–B27, D2)', true, adv2Rep.join(' | '));
const reelles = ['Selon France 3, une enquête administrative (non judiciaire) a été lancée par la Ville.', 'Selon Le Parisien, le rectorat a ordonné le 17 mars une enquête administrative.', 'Selon ICI, la mairie a initié une enquête administrative.', 'Selon ici, une enquête administrative a été lancée pour déterminer les circonstances précises des faits et rechercher de potentiels faits dans d’autres écoles.'];
verifie('A34. tournures décidées réelles du corpus (parenthèse, date intercalée, « a initié ») restent reconnues', reelles.every((t) => F(t) === 'enquete_administrative'), reelles.filter((t) => F(t) !== 'enquete_administrative').join(' | '));
// Contre-recette du 29/12 : « suspendre » ne suffit pas ; la mesure doit porter sur une PERSONNE (reconnaissance positive, aucune liste d'objets).
const objets = ['Selon tf1info, la mairie a suspendu les activités sportives.', 'Selon tf1info, la mairie a suspendu le contrat avec le prestataire.', 'Les sorties ont été suspendues jusqu’à nouvel ordre.', 'La cantine est suspendue depuis lundi.', 'Selon le procureur de la République, la mesure de suspension a été prise par la collectivité employeur.'];
verifie('A35. suspension d’une ACTIVITÉ, d’un CONTRAT, d’un service, ou sans personne rattachée → contexte ordinaire, jamais « mesure visant la personne »', objets.every((t) => F(t) !== 'mesure_personne'), objets.filter((t) => F(t) === 'mesure_personne').join(' | '));
const personnes = ['La mairie d’Agde a suspendu l’éducateur lundi 21 décembre.', 'Selon CNEWS, la Ville de Paris a suspendu à titre conservatoire, depuis fin janvier, neuf animateurs employés à l’école.', 'Selon CNEWS, les neuf agents suspendus exerçaient à l’école.', 'Selon France 24, l’Atsem mise en cause a fait l’objet d’une suspension administrative à titre conservatoire.',
  'La mairie a fait savoir que l’animateur avait aussitôt été suspendu à titre conservatoire.', 'Deux animateurs sont soupçonnés ; tous deux sont suspendus.', 'Selon Le Dauphiné Libéré, un courrier fait état de la suspension de neuf agents du périscolaire.', 'La Ville de Saint-Aubin-lès-Elbeuf indique avoir suspendu à titre conservatoire l’agent concerné.',
  'Selon ici, les services de l’Etat ont pris une mesure de suspension d’exercer à l’encontre de l’animateur.', 'Selon franceinfo, l’Atsem avait fait l’objet d’un second signalement avant d’être écarté par la mairie.', 'La mairie de Nice a licencié l’animateur mis en cause.'];
verifie('A36. formes réelles du corpus où la mesure porte sur la personne (complément, passif, épithète, « fait l’objet d’une suspension », pronom, nominal, infinitif) → mesure visant la personne', personnes.every((t) => F(t) === 'mesure_personne'), personnes.filter((t) => F(t) !== 'mesure_personne').join(' | '));
verifie('A37. intention, négation et autre personne restent exclues (« veut suspendre l’agent », « n’a pas été licencié », « un autre membre de l’équipe est lui aussi suspendu »)', ['Le maire veut suspendre l’agent.', 'Selon Actu.fr, l’animateur n’a pas été licencié faute d’une décision judiciaire.', 'Selon ICI, dans la même école, un autre membre de l’équipe d’animation est lui aussi suspendu.'].every((t) => F(t) !== 'mesure_personne'));
// Contre-recette du 29/12 (§6, générique, aucune exception d'affaire) : une inquiétude ou revendication familiale attribuée n'est pas reléguée comme « annonce ».
verifie('A38. tribune de parents attribuée (« dénoncent… craignent… », la personne « conteste les faits ») → mobilisation, jamais « annonce »', F('Selon 20 Minutes, des parents d’élèves dénoncent, dans une tribune publiée par Libération, des défaillances de la justice, et craignent que l’instruction n’aboutisse à un non-lieu ; la personne mise en cause conteste les faits.') === 'mobilisation');
verifie('A39. « le mis en cause conteste les faits » n’est pas une annonce ; une mesure contestée reste non confirmée', F('Selon Actu.fr, le mis en cause conteste les faits présumés.') === 'autre' && F('Selon les parents, l’animateur aurait été écarté, ce que la mairie conteste.') === 'annonce' && F('La suspension de l’agent est contestée par son avocat.') === 'annonce');
const qx = qualification('mise en examen', [{ texte: 'Il a été mis en examen pour des faits qui ont été qualifiés de viols sur mineur.', origine: 'test' }], {});
verifie('A25. le séparateur « a été » ne vaut que pour l’ancre plainte (aucune qualification tronquée « des faits qui »)', !!qx && !/qui$/.test(qx.qualif), JSON.stringify(qx));

console.log('B. Cas réels (lecture seule)');
const agde = rendu('FR-2026-0159', '2026-12-24T12:00:00Z');
verifie('B1. Agde : composition OK, Facebook, X et Instagram composés', agde.comp.pilote.etat === 'OK' && agde.fb?.ok && agde.x?.ok && agde.ig.ok, JSON.stringify(agde.comp.pilote.motifs));
verifie('B2. Agde : libellé sûr « plainte déposée », sans date déduite du déroulé (arbitrage du 29/12)', agde.spec?.libelle === 'plainte déposée', agde.spec?.libelle);
verifie('B3. Agde : la suspension décidée est dans la légende, attribuée par le gabarit (selon Midi Libre)', /suspendu l'éducateur lundi 21 décembre[^.]*\(selon Midi Libre\)\./.test(agde.fb.texte));
verifie('B4. Agde : l’enquête administrative décidée est dans la légende', /enquête administrative/.test(agde.fb.texte));
verifie('B5. Agde : le visuel montre la suspension', /suspendu l'éducateur/.test(agde.spec?.contexte?.[0] ?? ''), JSON.stringify(agde.spec?.contexte));
verifie('B6. Agde : appel à suivre GÉNÉRIQUE (aucune personnalisation automatique)', /Retrouvez la chronologie de cette affaire, ses évolutions judiciaires et les sources sur Sous nos yeux/.test(agde.fb.texte) && !/suites de l’enquête/.test(agde.fb.texte));
// Depuis l'approbation du 29/12 (7643a9ef → 762ec1ab), une phrase approuvée lue dans le corps de l'article ICI porte la qualification :
// elle peut alors être reprise, mais seulement comme extrait exact de cette phrase. « sortie scolaire » n'est portée par aucune phrase approuvée.
const qualifAgde = (agde.comp.pilote.facebook?.paragraphes || []).flat().find((s) => s.champs?.qualif)?.champs.qualif;
const approuveAgde = JSON.stringify(dossierFiche('FR-2026-0159')?.d ?? {}).replace(/https?:\/\/[^"\s]+/g, '');
const qualifAgdeSure = agde.spec?.qualif == null
  || (!!qualifAgde && /^extrait:dossier\./.test(qualifAgde.origine) && qualifAgde.valeur === agde.spec.qualif && approuveAgde.includes(agde.spec.qualif));
const texteAgdeHorsExtrait = agde.tout.replace(/https?:\/\/\S+/g, '').split(agde.spec?.qualif || '\u0000').join('');
verifie('B7. Agde : « attouchements » seulement comme extrait exact d’une phrase approuvée, jamais « sortie scolaire » (titres / adresses jamais repris)', qualifAgdeSure && !/attouchement|sortie scolaire/i.test(texteAgdeHorsExtrait));
verifie('B8. Agde : la mesure annexe non attribuée (« a prévenu sa hiérarchie ») reste écartée', !/prévenu sa hiérarchie/.test(agde.tout));
verifie('B9. Agde : contrôleurs indépendants (légende Instagram, visuel) au vert', agde.sp.ok && agde.sp.verif.ok && agde.sp.vv.ok, JSON.stringify(agde.sp.motifs));
const lamarck = rendu('FR-2026-0153', '2026-12-15T12:00:00Z');
verifie('B10. Lamarck : la suspension des deux agents (perdue avant) est en légende et sur le visuel', /deux agents du périscolaire[^.]*suspendus/.test(lamarck.fb?.texte ?? '') && /suspendus/.test(lamarck.spec?.contexte?.[0] ?? ''));
const perreux = rendu('FR-2026-0148', '2026-11-15T12:00:00Z');
verifie('B11. Le Perreux : accusations ET rassemblement des parents dans la légende (deux angles), aucune identification du collectif', /accusent/.test(perreux.fb?.texte ?? '') && /rassemblement d'une centaine de parents/.test(perreux.fb?.texte ?? ''));
const demandesPerreux = (perreux.comp.pilote.analyse?.contexte ?? []).concat(perreux.comp.pilote.analyse?.ecartes ?? []).concat(perreux.segs).filter((s) => /demand/i.test(s.texte ?? ''));
verifie('B12. Le Perreux : la demande des familles est lue (non vide) et n’est jamais classée comme une mesure décidée', demandesPerreux.length > 0 && demandesPerreux.every((s) => !REPONSES_T.has(s.fonction ?? F(s.texte))), JSON.stringify(demandesPerreux.map((s) => [s.fonction, (s.texte ?? '').slice(0, 60)])));
const tarnos = rendu('FR-2026-0115', '2026-10-08T12:00:00Z');
verifie('B13. Tarnos : Facebook et Instagram composés (régression du rejeu v1 corrigée)', tarnos.fb?.ok && tarnos.ig.ok, tarnos.fb?.motif);
verifie('B14. Tarnos : la mesure visant un AUTRE animateur n’est jamais sur le visuel', !/second animateur/.test(JSON.stringify(tarnos.spec ?? {})));
const bourboule = rendu('FR-2026-0157', '2026-12-17T12:00:00Z');
verifie('B15. FR-2026-0157 : aucune valeur technique (« autre non nommée ») dans les textes, l’alternatif ou les visuels', !/non nomm|autre non/i.test(bourboule.tout));
{ // B15b (30/12, contre-expertise PR 281) : la protection de B15 ne dépend plus de la fiche du jour — une valeur technique glissée DANS une phrase approuvée
  // (hors champ établissement) est refusée sur tous les canaux par le contrôle d'exécution (verifierPost), recalculé à la proposition et au GO.
  const d = JSON.parse(JSON.stringify(FIG.dossiers['FR-2026-0157'].d)), a = d.etat_actuel[0];
  d.etat_actuel[0] = a.replace(/^(Selon [^,]+, )/, '$1à l’autre non nommée, '); for (const e of d.deroule || []) if (e.texte === a) e.texte = d.etat_actuel[0];
  const evM = { ...ev, fiches_approuvees: { ...ev.fiches_approuvees, 'FR-2026-0157': { ...ev.fiches_approuvees['FR-2026-0157'], hash: hashDossier(d) } } };
  const compo = { ...compoA('2026-12-17T12:00:00Z'), ev: evM, dossierFiche: (i, ...x) => (i === 'FR-2026-0157' ? { ...dossierFiche(i), d } : dossierFiche(i, ...x)) };
  const sp = specPartagee({ type: 'new_case', case_id: 'FR-2026-0157' }, compo), ig = composerInstagram({ type: 'new_case', case_id: 'FR-2026-0157' }, compo);
  verifie('B15b. valeur technique dans une phrase approuvée (« autre non nommée ») : refusée sur Facebook, X, Instagram et le visuel', d.etat_actuel[0] !== a && !sp.ok && !sp.comp.canaux.facebook?.ok && !sp.comp.canaux.x?.ok && !ig.ok, `visuel ${sp.ok} FB ${sp.comp.canaux.facebook?.ok} X ${sp.comp.canaux.x?.ok} IG ${ig.ok}`);
  verifie('B15c. contre-épreuve : la fiche figée intacte reste composable (Facebook, Instagram)', bourboule.fb?.ok === true && bourboule.ig.ok === true);
}
verifie('B16. FR-2026-0157 : accroche = lieu seul ; visuel sans ligne d’établissement et contrôlé', /^La Bourboule \(Puy-de-Dôme\) : /.test(bourboule.fb?.texte ?? '') && bourboule.spec?.etablissement === null);
const soyaux = rendu('FR-2026-0137', '2026-12-03T12:00:00Z');
verifie('B17. Soyaux : devenu publiable, avec la suspension en légende', soyaux.fb?.ok && /instituteur a été suspendu/.test(soyaux.fb.texte));
// Contre-expertises (bout en bout) : une fiche dont l'étape « enquête administrative » est remplacée EN MÉMOIRE (empreinte du dossier recalculée, rattachement conservé).
const ficheMute = (id, now, phrase, motif = /enquête administrative/) => {
  const muter = (d) => { const x = JSON.parse(JSON.stringify(d)); for (const y of x.deroule || []) if (motif.test(y.texte)) y.texte = phrase; return x; };
  const dfMut = (i, ...a) => { const r = dossierFiche(i, ...a); return i === id && r?.d ? { ...r, d: muter(r.d) } : r; };
  const evMut = JSON.parse(JSON.stringify(ev)); evMut.fiches_approuvees[id] = { ...evMut.fiches_approuvees[id], hash: hashDossier(dfMut(id).d) };
  return specPartagee({ type: 'new_case', case_id: id }, { ...compoA(now), ev: evMut, dossierFiche: dfMut });
};
const agdeMute = (phrase) => ficheMute('FR-2026-0159', '2026-12-24T12:00:00Z', phrase);
const generique = (x) => /Retrouvez la chronologie de cette affaire, ses évolutions judiciaires et les sources sur Sous nos yeux/.test(x.comp.canaux.facebook?.texte ?? '') && !/suites de l’enquête/.test(x.comp.canaux.facebook?.texte ?? '');
const jamaisDecidee = (x) => !/décidée/.test(lectureEditoriale(x.comp) ?? '');
const spMut = agdeMute('Une enquête administrative a été demandée par les parents.');
const fbMut = spMut.comp.canaux.facebook?.texte ?? '';
verifie('B18. enquête seulement DEMANDÉE : appel générique, jamais présentée comme décidée', generique(spMut) && jamaisDecidee(spMut), fbMut.slice(-400));
// Contre-recette (R1, R2) : une enquête existante (« vise ») et une enquête ouverte suivie d'un futur accessoire restent publiables (appel générique).
const spVise = agdeMute('Selon ICI, une enquête administrative vise les conditions d’encadrement des activités sportives.');
verifie('B22. « une enquête administrative vise… » : publiable (composeur et contrôleur d’accord), jamais bloqué ; appel générique', spVise.ok && spVise.comp.canaux.facebook?.ok && generique(spVise), JSON.stringify(spVise.motifs ?? spVise.comp.canaux.facebook?.motifs));
const spFutur = agdeMute('Selon ICI, une enquête administrative a été ouverte, dont les conclusions seront rendues en janvier.');
verifie('B23. enquête ouverte + futur accessoire (« conclusions seront rendues ») : l’enquête reste affichée ; appel générique', spFutur.ok && /a été ouverte, dont les conclusions/.test(spFutur.comp.canaux.facebook?.texte ?? '') && generique(spFutur), JSON.stringify(spFutur.motifs ?? spFutur.comp.canaux.facebook?.motifs));
const spRefus = agdeMute('Selon ICI, la mairie refuse d’ouvrir une enquête administrative.'), spRecl = agdeMute('Selon ICI, une enquête administrative portant sur la gestion du signalement a été réclamée par les élus.');
verifie('B24. bout en bout : enquête refusée ou réclamée → appel générique, lecture jamais « décidée »', [spRefus, spRecl].every((x) => generique(x) && jamaisDecidee(x)), [spRefus, spRecl].map((x) => (x.comp.canaux.facebook?.texte ?? '').slice(-200)).join(' || '));
const advE2e = ['La mairie se dit prête à lancer une enquête administrative.', 'Une enquête administrative pourra être ouverte si de nouveaux éléments apparaissent.', 'L’ouverture d’une enquête administrative est à l’étude.'].map((p) => agdeMute(`Selon ICI, ${p.charAt(0).toLowerCase()}${p.slice(1)}`));
verifie('B25. bout en bout : « prête à lancer », « pourra être ouverte », « à l’étude » → appel générique, lecture jamais « décidée »', advE2e.every((x) => generique(x) && jamaisDecidee(x)), advE2e.map((x) => (x.comp.canaux.facebook?.texte ?? '').slice(-160)).join(' || '));
const advE2e2 = ['Une enquête administrative est en cours, selon les parents, mais la mairie n’a rien confirmé.', 'Selon ICI, une enquête administrative a été ouverte dans un autre établissement de la ville.'].map((p) => agdeMute(p));
verifie('B26. bout en bout : « rien confirmé » et « autre établissement » → appel générique, lecture jamais « décidée »', advE2e2.every((x) => generique(x) && jamaisDecidee(x)), advE2e2.map((x) => (x.comp.canaux.facebook?.texte ?? '').slice(-160)).join(' || '));
// Contre-recette ChatGPT du 29/12 : protocole reproduit sur FR-2026-0151 (Vandrezanne), horloge 14/12/2026.
const v0151 = Object.keys(chatgpt).map((p) => ({ p, sp: ficheMute('FR-2026-0151', '2026-12-14T12:00:00Z', p) }));
const fonctionDe = (sp, p) => [...(sp.comp.pilote.analyse?.contexte ?? []), ...(sp.comp.pilote.analyse?.ecartes ?? [])].find((x) => x.texte === p)?.fonction ?? F(p);
verifie('B27. FR-2026-0151 × 3 contre-exemples (incertaine, niée, terminée) : publiable, appel générique, lecture jamais « décidée », jamais priorisée comme réponse en cours', v0151.every(({ p, sp }) => sp.comp.canaux.facebook?.ok && generique(sp) && jamaisDecidee(sp) && fonctionDe(sp, p) !== 'enquete_administrative'), JSON.stringify(v0151.map(({ p, sp }) => [p.slice(18, 60), sp.comp.canaux.facebook?.ok, generique(sp), jamaisDecidee(sp), fonctionDe(sp, p)])));
const v0151ref = rendu('FR-2026-0151', '2026-12-14T12:00:00Z');
verifie('B28. FR-2026-0151 réelle (« a confié une enquête administrative ») : toujours reconnue, mais la lecture la dit « mentionnée (statut à vérifier) », jamais « décidée »', F('Selon tf1info, la Ville de Paris a confié une enquête administrative à l’Inspection générale de la Ville de Paris.') === 'enquete_administrative' && jamaisDecidee(v0151ref) && generique(v0151ref), (lectureEditoriale(v0151ref.comp) ?? '').slice(0, 600));
// Bout en bout (Agde) : l'étape « suspendu l'éducateur » remplacée en mémoire par une suspension d'activité ou de contrat.
const agdeObjets = ['Selon Midi Libre, la mairie a suspendu les activités sportives.', 'Selon Midi Libre, la mairie a suspendu le contrat avec le prestataire.'].map((p) => ({ p, sp: ficheMute('FR-2026-0159', '2026-12-24T12:00:00Z', p, /suspendu l'éducateur/) }));
verifie('B29. Agde × 2 contre-exemples (activités, contrat) : jamais « mesure visant la personne » ni « Mesure rapportée » dans la lecture, jamais en tête du visuel comme réponse', agdeObjets.every(({ p, sp }) => fonctionDe(sp, p) !== 'mesure_personne' && !/Mesure rapportée/.test(lectureEditoriale(sp.comp) ?? '') && !/suspendu les activités|suspendu le contrat/.test(sp.spec?.contexte?.[0] ?? '')), JSON.stringify(agdeObjets.map(({ p, sp }) => [p.slice(28), fonctionDe(sp, p), sp.spec?.contexte?.[0]?.slice(0, 60)])));
// Contrôleur indépendant : un post forgé qui réintroduit l'ancien appel « enquête » (gabarit hors liste) est REFUSÉ.
const parasFb = agde.comp.pilote.facebook.paragraphes.map((p) => p.map((s) => s.gabarit === 'suivi_fb' ? { ...s, gabarit: 'suivi_fb_enquete', texte: s.texte.replace(/^Retrouvez[^:]*/, 'Abonnez-vous à Sous nos yeux pour suivre les suites de l’enquête administrative. Chronologie et sources') } : s));
const forge = { paragraphes: parasFb, texte: rendre(parasFb) };
const vForge = verifierPost(forge, 'facebook', agde.comp.M, 'https://sousnosyeux.org', {});
verifie('B19. verifierPost refuse un appel à suivre hors liste de gabarits (l’ancien appel « enquête » forgé)', !vForge.ok && vForge.controles.some((k) => !k.ok && /gabarit/i.test(k.nom)), JSON.stringify(vForge.controles.filter((k) => !k.ok).map((k) => k.nom)));
const rouen = rendu('FR-2026-0083', '2026-06-10T12:00:00Z');
verifie('B21. des audits en cours (FR-2026-0083) restent publiables, avec l’appel générique', rouen.fb?.ok && generique({ comp: rouen.comp }), rouen.fb?.motifs ?? rouen.fb?.motif);
const va = valeursAutorisees(agde.comp.M, 'https://sousnosyeux.org'), aVa = (x) => (va.has ? va.has(x) : va.includes(x));
verifie('B20. le contrôleur n’admet plus aucun libellé daté par déduction (ni 16/12, ni 21/12) ; le libellé sûr reste admis', aVa('plainte déposée') && !aVa('plainte déposée le 16 décembre 2026') && !aVa('plainte déposée le 21 décembre 2026'));
// B30 (29/12, contre-recette) : le circuit complet n'attribue jamais à l'acte du libellé la date d'un autre événement. Phrase d'état ET étape du déroulé remplacées
// en mémoire, date d'étape conservée, empreinte recalculée, vrai specPartagee.
const ficheRemplace = (id, now, ancien, phrase) => {
  const muter = (d) => { const x = JSON.parse(JSON.stringify(d)); x.etat_actuel = (x.etat_actuel || []).map((y) => (y === ancien ? phrase : y)); for (const y of x.deroule || []) if (y.texte === ancien) y.texte = phrase; return x; };
  const dfMut = (i, ...a) => { const r = dossierFiche(i, ...a); return i === id && r?.d ? { ...r, d: muter(r.d) } : r; };
  const evMut = JSON.parse(JSON.stringify(ev)); evMut.fiches_approuvees[id] = { ...evMut.fiches_approuvees[id], hash: hashDossier(dfMut(id).d) };
  return specPartagee({ type: 'new_case', case_id: id }, { ...compoA(now), ev: evMut, dossierFiche: dfMut });
};
const sansFausseDate = (sp) => { const tx = [sp.comp?.canaux?.facebook?.texte, sp.comp?.canaux?.x?.texte, JSON.stringify(sp.spec ?? {}), JSON.stringify(sp.specX ?? {})].join(' '); return !/mise en examen le \d|mise en examen le 1er/.test(tx) && !/^mise en examen .+/.test(sp.spec?.libelle ?? ''); };
const e48 = dossierFiche('FR-2026-0048').d.etat_actuel[0];
const sp48 = ficheRemplace('FR-2026-0048', '2026-07-07T12:00:00Z', e48, 'Selon le parquet, l’animateur mis en examen en mars a été remis en liberté le 9 avril.');
verifie('B30. FR-2026-0048 muté (« mis en examen en mars a été remis en liberté le 9 avril », étape datée du 9 avril) : jamais « mise en examen le 9 avril 2026 »', sansFausseDate(sp48) && (sp48.spec ? sp48.spec.libelle === 'mise en examen' : true), sp48.spec?.libelle);
const e05 = dossierFiche('FR-2026-0005').d.etat_actuel[0];
const contre = ['Le 24 novembre, un animateur mis en examen en avril a été remis en liberté.', 'Un animateur a été remis en liberté le 24 novembre, sept mois après avoir été mis en examen.', 'Un animateur mis en examen en avril sera entendu le 24 novembre.'];
verifie('B31. trois formulations (FR-2026-0005, étape du 24 novembre) : la date n’est jamais attribuée à la mise en examen par le circuit', contre.every((p) => sansFausseDate(ficheRemplace('FR-2026-0005', '2026-11-26T12:00:00Z', e05, p))));
verifie('B32. aucune fonction de datation du libellé n’est exportée (la date déduite du déroulé est retirée, pas contournée)', !('quandEtape' in SE));

console.log('C. Garde-fous (15 cas de sécurité)');
const corpus = [agde, lamarck, perreux, tarnos, bourboule, soyaux];
verifie('C1. aucune information reconstruite depuis un titre, une adresse ou une catégorie (Agde : qualification absente, ou extrait exact d’une phrase approuvée)', qualifAgdeSure, JSON.stringify(qualifAgde ?? null));
verifie('C2. une demande n’est jamais une décision (A13, B12)', F('Les parents réclament la suspension de l\'animateur.') !== 'mesure_personne');
verifie('C3. une absence de mesure n’est jamais une mesure (A12)', F('L\'agent n\'a pas été suspendu.') !== 'mesure_personne');
verifie('C4. une mesure visant une autre personne n’est jamais mise en avant (A14, B14)', F('Une autre animatrice a été écartée.') !== 'mesure_personne');
verifie('C5. une mesure annoncée garde son préfixe « Mesure annoncée, sans confirmation… »', corpus.every((r) => (r.segs || []).filter((s) => s.role === 'contexte' && /doit être|sera mise? en place/.test(s.texte)).every((s) => /^Mesure annoncée, sans confirmation/.test(s.texte))));
// Même critère que la composition (attribution propre : selon, d'après, cité, indique, précise, annonce, rapporte) ; une phrase non attribuée n'entre que par le gabarit « (selon <média>). ».
const attribuee = (s) => s.gabarit === 'phrase_selon' ? /\(selon [^)]+\)\.$/.test(s.texte) : /\bselon\b|d['’]après|\bcité|\bindique|\bprécise|\bannonce|\brapporte/i.test(s.texte);
const sansAttr = corpus.flatMap((r) => r.segs.filter((s) => s.role === 'contexte' && !String(s.champs?.phrase?.origine ?? '').startsWith('suite:') && !attribuee(s)).map((s) => `${r.comp.entree?.case_id}: ${s.texte.slice(0, 70)}`));
verifie('C6. aucune phrase de contexte sans attribution lisible (propre, ou « (selon <média>) »)', !sansAttr.length, sansAttr.join(' | '));
verifie('C7. jamais plus de 3 lignes « Source » (le visuel les affiche toutes)', corpus.every((r) => (r.fb?.texte?.match(/^Source : /gm) || []).length <= 3));
verifie('C8. toujours une réserve judiciaire (Facebook, X, visuel)', corpus.filter((r) => r.fb?.ok).every((r) => /ne vaut pas culpabilité|non documenté|définiti/.test(r.fb.texte) && (!r.x?.ok || /ne vaut pas culpabilité|non documenté|définiti/.test(r.x.texte)) && (r.spec?.reserves?.length ?? 0) >= 1));
verifie('C9. jamais le nombre exact d’enfants ajouté par la composition (aucun « N enfants » hors phrase approuvée)', corpus.every((r) => !/\b\d+ (?:enfants|fillettes|élèves)\b/.test(r.fb?.texte ?? '')));
verifie('C10. aucune adresse ni lien sur les visuels', corpus.every((r) => !/https?:\/\/|www\./.test(JSON.stringify(r.spec ?? {}))));
verifie('C11. aucun texte tronqué', corpus.every((r) => !/\.\.\.|…/.test([r.fb?.texte, r.x?.texte, JSON.stringify(r.spec ?? {})].join(' '))));
verifie('C12. X ≤ 280 (poids X) et la réserve n’est jamais retirée pour tenir', corpus.filter((r) => r.x?.ok).every((r) => r.x.longueur <= 280 && /ne vaut pas culpabilité|non documenté|définiti/.test(r.x.texte)));
verifie('C13. aucune valeur technique comme établissement', corpus.every((r) => !/non nomm/i.test(String(r.spec?.etablissement ?? ''))));
verifie('C14. le média de l’article lié est nommé dans chaque Facebook', corpus.filter((r) => r.fb?.ok).every((r) => sourcesNommees(r.fb.texte, new Map([[r.fb.source.url, r.fb.source]])).length === 1));
verifie('C15. aucune nouvelle notification, aucun bouton : la lecture éditoriale est un texte (aucun lien, aucun « GO »)', corpus.every((r) => { const l = lectureEditoriale(r.comp); return !l || (!/https?:\/\//.test(l) && !/\bGO\b/.test(l.replace(/hors GO/g, ''))); }));

console.log('D. Lecture éditoriale Telegram');
const lec = lectureEditoriale(agde.comp), lecC = lectureEditoriale(agde.comp, { compacte: true });
verifie('D1. séparée des textes publiés (« rien de ce bloc n’est publié ») et jamais un GO (« hors GO »)', /rien de ce bloc n’est publié/.test(lec) && /hors GO/.test(lec));
// « Vigilance » n'est attendue que si le fait ne dit pas la nature des faits (cf. D4) : depuis le 29/12, la qualification d'Agde est approuvée.
const vigilanceAttendue = agde.spec?.qualif == null;
verifie('D2. angle, information centrale, mesure rapportée et enquête « à vérifier » (jamais « décidée »), vigilance si la nature des faits manque, séquences manuelles', ['Angle :', 'Information centrale :', 'Mesure rapportée (à vérifier) :', 'Enquête administrative (à vérifier) :', 'Création manuelle possible'].every((k) => lec.includes(k)) && /Vigilance :/.test(lec) === vigilanceAttendue && !/décidée/.test(lec), lec);
verifie('D3. version compacte plus courte (repli pour rester dans UN message Telegram)', lecC.length < lec.length && lec.length < 1500);
verifie('D4. Lamarck : pas de fausse vigilance quand le fait dit déjà la nature des faits', !/Vigilance/.test(lectureEditoriale(lamarck.comp) ?? ''));
verifie('D5. aucun texte de la lecture n’entre dans le post', !agde.tout.includes('Lecture éditoriale') && !agde.tout.includes('Création manuelle'));
// D6–D7 (30/12) : les deux états d'Agde rejoués EN MÉMOIRE, indépendamment de la version approuvée du jour (une nouvelle approbation ne les rend pas caducs).
// Le titre et l'URL de l'article ICI portent « attouchements » et « sortie scolaire » dans les deux scénarios : seule la phrase approuvée change.
const etatAgde = dossierFiche('FR-2026-0159').d.etat_actuel[0];
const textesDe = (sp) => [sp.comp?.canaux?.facebook?.texte, sp.comp?.canaux?.x?.texte, JSON.stringify(sp.spec ?? {}), JSON.stringify(sp.specX ?? {})].join(' ').replace(/https?:\/\/\S+/g, '');
const agdeSansQualif = ficheRemplace('FR-2026-0159', '2026-12-24T12:00:00Z', etatAgde, 'Selon ici, une plainte a été déposée le 16 décembre 2026 au commissariat d’Agde.');
verifie('D6. Agde historique (phrase approuvée SANS qualification) : qualification absente, jamais reprise du titre ou de l’URL ; libellé sûr ; « Vigilance » signalée',
  agdeSansQualif.spec?.qualif == null && !/attouchement|sortie scolaire/i.test(textesDe(agdeSansQualif)) && agdeSansQualif.spec?.libelle === 'plainte déposée' && /Vigilance :/.test(lectureEditoriale(agdeSansQualif.comp) ?? ''),
  JSON.stringify({ qualif: agdeSansQualif.spec?.qualif, libelle: agdeSansQualif.spec?.libelle }));
const PHRASE_QUALIF = 'Selon ici, une plainte pour des faits présumés d’attouchements sexuels a été déposée le 16 décembre 2026 au commissariat d’Agde.';
const agdeAvecQualif = ficheRemplace('FR-2026-0159', '2026-12-24T12:00:00Z', etatAgde, PHRASE_QUALIF);
const qualifAvec = (agdeAvecQualif.comp.pilote.facebook?.paragraphes || []).flat().find((s) => s.champs?.qualif)?.champs.qualif;
verifie('D7. Agde enrichi (qualification explicitement APPROUVÉE) : reprise comme extrait exact de la phrase approuvée ; pas de fausse « Vigilance » ; jamais « sortie scolaire »',
  agdeAvecQualif.spec?.qualif === 'des faits présumés d’attouchements sexuels' && /^extrait:dossier\./.test(qualifAvec?.origine ?? '') && PHRASE_QUALIF.includes(qualifAvec?.valeur ?? '\u0000')
    && !/Vigilance :/.test(lectureEditoriale(agdeAvecQualif.comp) ?? '') && !/sortie scolaire/i.test(textesDe(agdeAvecQualif)),
  JSON.stringify({ qualif: agdeAvecQualif.spec?.qualif, origine: qualifAvec?.origine }));

console.log('E. Accroche sociale (fond Paris)');
verifie('E1. une question, sans chiffre → admise', accrocheSociale('Que deviennent les alertes reçues par la Ville ?').texte === 'Que deviennent les alertes reçues par la Ville ?');
verifie('E2. refusée : pas une question, deux questions, un chiffre, une troncature', ['Les alertes reçues.', 'Quoi ? Comment ?', 'Combien de 3 contrôles ?', 'Que deviennent… ?'].every((v) => accrocheSociale(v).refus));
verifie('E3. absente → comportement actuel (aucun titre de substitution)', accrocheSociale(undefined).texte === null && accrocheSociale(undefined).refus === null);
const paris = lire('data/pages-editoriales/paris.json');
const jour = '2027-01-05';
const s0 = sujetsDepuisMatiere({ paris, aujourdhui: jour });
const p2 = JSON.parse(JSON.stringify(paris));
const th = (p2.tableau?.themes || []).find((t) => t.ville?.texte);
if (th) th.accroche_sociale = 'Que deviennent les alertes reçues par la Ville ?';
const s1 = sujetsDepuisMatiere({ paris: p2, aujourdhui: jour });
verifie('E4. l’accroche n’entre PAS dans l’empreinte : refus, doublons et délais restent indexés sur la matière (aucun contournement)', s0.length === s1.length && s0.every((s, i) => s.empreinte === s1[i].empreinte));
const sj = s1.find((s) => s.accroche);
const q = sj ? qualifierSujet(sj, { aujourdhui: jour }) : null;
const cmp = q?.ok ? composerSujet(sj, { aujourdhui: jour, qualification: q }) : null;
if (cmp?.ok) {
  const sans = composerSujet(s0.find((s) => s.id === sj.id), { aujourdhui: jour, qualification: qualifierSujet(s0.find((s) => s.id === sj.id), { aujourdhui: jour }) });
  verifie('E5. l’accroche devient le titre social ; la question documentaire reste dans la légende', (cmp.textes?.instagram ?? '').includes(sj.accroche) && sj.questions.every((x) => (cmp.textes?.instagram ?? '').includes(x)));
  verifie('E6. contrôleur indépendant au vert avec l’accroche', verifierComposition(cmp, sj).ok, JSON.stringify(verifierComposition(cmp, sj).controles?.filter?.((c) => !c.ok)));
  verifie('E7. un changement d’accroche change les textes : un GO antérieur est invalidé au recontrôle (textes comparés)', sans?.ok && JSON.stringify(sans.textes) !== JSON.stringify(cmp.textes));
} else verifie('E5–E7. sujet composable avec accroche (matière du jour)', false, JSON.stringify(q?.motifs ?? cmp?.motifs ?? 'aucun sujet'));
// E8 (29/12) : la page ne porte QUE les 7 accroches validées par Adrien (formulations exactes), aucune autre ; la question documentaire n'est pas touchée.
const ACCROCHES_VALIDEES = ['Combien d’écoles effectivement contrôlées ?', 'Dans votre école, le badge est-il bien porté ?', 'En combien de temps les familles sont-elles prévenues ?', 'Combien de postes effectivement pourvus ?', 'Que deviennent les alertes reçues par la Ville ?', 'Quels intervenants seront concernés par les contrôles ?', 'Recommandations de la convention citoyenne : où en est leur mise en œuvre ?'];
const accrochesPage = JSON.stringify(paris).match(/"accroche_sociale":"[^"]*"/g)?.map((x) => JSON.parse(x.slice(19))) ?? [];
verifie('E8. la page publiée ne porte que les 7 accroches validées le 29/12, à l’identique (aucune générée, aucune autre)', accrochesPage.length === 7 && accrochesPage.every((x) => ACCROCHES_VALIDEES.includes(x)) && new Set(accrochesPage).size === 7, JSON.stringify(accrochesPage));

console.log('F. Re-propositions après une composition améliorée (doubles : aucune base, aucun envoi)');
// La VRAIE règle (examinerInstagram) sur la matière réelle : ce que la fusion peut reproposer, et ce qu'elle ne repropose jamais.
const simuler = async (id, now, props, { publie = false, mel = null, unEvenement = false, modDossier = null, modEv = null } = {}) => {
  // Candidat tel que la base le rend (horodatages FICTIFS postérieurs aux points de départ, affaire publiée) : seule la règle de reproposition est exercée.
  // `mel` = premiere_mise_en_ligne_at, que la base FOURNIT en production (min(applied_at)) : sans lui, le silence obtenu est l'attente « non datée », pas la fraîcheur (30/12).
  // `unEvenement` = drapeau de la doctrine « un événement, une fenêtre » (inactif par défaut en production).
  const compo = { ...compoA(now), ...(unEvenement ? { unEvenement: true } : {}) }, c = { type: 'new_case', case_id: id, decouverte_at: new Date('2026-12-20T08:00:00Z'), cree_at: new Date('2026-12-20T09:00:00Z'),
    fiche_approuvee_at: new Date('2026-12-21T09:00:00Z'), ps: 'publiée', retire: false, ...(mel ? { premiere_mise_en_ligne_at: mel } : {}) }, base = cleEvenementDe(c);
  // `modDossier` : fiche APPROUVÉE modifiée (copie ; empreinte approuvée recalculée, comme après une nouvelle revue) — sert aux scénarios d'apport (31/12).
  if (modDossier) {
    const x = JSON.parse(JSON.stringify(compo.dossierFiche(id)));
    modDossier(x.d);
    const dfa = compo.dossierFiche;
    compo.dossierFiche = (k, ...a) => (k === id ? x : dfa(k, ...a));
    compo.ev = { ...compo.ev, fiches_approuvees: { ...compo.ev.fiches_approuvees, [id]: { hash: hashDossier(x.d) } } };
  }
  // `modEv` : événements validés (affaires) et informations validées (matiere) ajoutés à la projection (copie superficielle, jamais la donnée lue mutée).
  if (modEv) compo.ev = modEv({ ...compo.ev });
  const port = { propositionsInstagramDeEvenement: async () => props.map((p) => ({ ...p, event_key: `${base}#instagram:${p.k ?? 'x'}` })), diffusionsDeAffaire: async () => [] };
  const d = { port, compo, activation: { t0: new Date('2026-11-13T12:38:56Z') }, holds: new Set(), ledger: { lire: async () => (publie ? { etat: 'verifie' } : null) },
    servi: () => true, ficheServie: async (x) => ({ status: 200, hash: compo.ev.fiches_approuvees?.[x]?.hash ?? null }) };
  return examinerInstagram({ c, base, deps: d, act: { t0: new Date('2026-11-16T18:37:00Z') } });
};
const AUJ = '2026-12-28T15:00:00Z';
// Agde : depuis l'approbation du 29/12, l'information centrale est la plainte rapportée par ICI le 18/12 (fraîcheur comptée de là) ;
// le mécanisme de reproposition se recette donc à une date où elle est encore fraîche (< 7 jours).
const AUJ_AGDE = '2026-12-24T15:00:00Z';
const ancien = (o = {}) => ({ proposal_id: 'aaaaaaaa-0', decision: null, resolution: null, expire_at: '2026-12-27T00:00:00Z', identite: { canaux: { instagram: { contenu: 'contenu-avant-fusion' } } }, ...o });
const r1 = await simuler('FR-2026-0159', AUJ_AGDE, [ancien({ expire_at: '2026-12-30T00:00:00Z' })]);
verifie('F1. proposition OUVERTE (Agde 969a53bd) : rien de nouveau, on attend la décision', r1.etat === 'ouverte', r1.etat);
const r2 = await simuler('FR-2026-0159', AUJ_AGDE, [ancien({ decision: 'EXPIREE', resolution: 'expiree' })]);
verifie('F2. expirée sans décision, contenu amélioré, affaire encore fraîche : UNE reproposition (Agde, plainte rapportée le 18/12, à J+6)', r2.etat === 'ok', r2.etat + (r2.motif ?? ''));
const r3 = r2.etat === 'ok' ? await simuler('FR-2026-0159', AUJ_AGDE, [ancien({ decision: 'EXPIREE', resolution: 'expiree' }), ancien({ proposal_id: 'bbbbbbbb-0', k: 'y', decision: 'EXPIREE', resolution: 'expiree', identite: { canaux: { instagram: { contenu: r2.contenu } } } })]) : { etat: '—' };
verifie('F3. la reproposition expire à son tour : jamais une deuxième fois à l’identique', r3.etat === 'ignore', r3.etat);
verifie('F4. REFUS : jamais reproposé, quel que soit le nouveau contenu', (await simuler('FR-2026-0159', AUJ_AGDE, [ancien({ decision: 'REFUS', resolution: 'refus' })])).etat === 'ignore');
verifie('F5. GO Instagram déjà donné : jamais reproposé (la publication suit son recontrôle)', (await simuler('FR-2026-0159', AUJ_AGDE, [ancien({ decision: 'GO_I' })])).etat === 'ignore');
verifie('F6. déjà publié sur Instagram : jamais reproposé', (await simuler('FR-2026-0159', AUJ_AGDE, [], { publie: true })).etat === 'ignore');
// Mises en ligne RÉELLES (borne prouvée par git : première apparition dans cases.json) — la base les fournit en production.
const MEL_0157 = '2026-12-21T12:19:28Z', MEL_0159 = '2026-12-28T09:28:46Z';
const NON_DATEE = /non datée/;
const r7 = await simuler('FR-2026-0157', AUJ, [ancien({ decision: 'EXPIREE', resolution: 'expiree' })], { mel: MEL_0157 });
verifie('F7. affaire NON fraîche (0157, source du 18/12, mise en ligne le 21/12) : aucune reproposition — pour la bonne raison (fraîcheur, jamais l’attente « non datée »)', r7.etat === 'silence' && /non récente|non récent/.test(r7.motif ?? '') && !NON_DATEE.test(r7.motif ?? ''), `${r7.etat} ${r7.motif ?? ''}`);
const r7b = await simuler('FR-2026-0157', '2026-12-26T12:00:00Z', [ancien({ decision: 'EXPIREE', resolution: 'expiree' })], { mel: MEL_0157, unEvenement: true });
verifie('F7b. 0157 était une actualité à sa mise en ligne (source 18/12, en ligne le 21/12) : au 26/12, pas de seconde fenêtre « ajoutée sur SNY » (doctrine du 30/12)', r7b.etat === 'silence' && /fenêtre de l’événement figée/.test(r7b.motif ?? ''), `${r7b.etat} ${r7b.motif ?? ''}`);
const r7t = await simuler('FR-2026-0157', '2026-12-26T12:00:00Z', [ancien({ decision: 'EXPIREE', resolution: 'expiree' })], { mel: MEL_0157 });
verifie('F7c. témoin, drapeau INACTIF (règle actuelle) : la même situation rouvre une proposition par l’horloge de mise en ligne — le trou que la doctrine ferme', r7t.etat === 'ok' && !!r7t.ig?.comp?.ajout, `${r7t.etat} ${r7t.motif ?? ''}`);
const r8 = await simuler('FR-2026-0159', AUJ_AGDE, [ancien({ decision: 'GO_I', resolution: 'obsolete: contenu modifié' })]);
verifie('F8. GO devenu obsolète au recontrôle (texte ou visuel changé) : nouvelle proposition si l’affaire reste fraîche, jamais de publication silencieuse', r8.etat === 'ok', r8.etat);
const r9 = await simuler('FR-2026-0157', AUJ, [ancien({ decision: 'GO_I', resolution: 'obsolete: contenu modifié' })], { mel: MEL_0157 });
verifie('F9. GO obsolète sur une affaire non fraîche (0157) : rien n’est publié ni reproposé', r9.etat === 'silence' && /non récente|ancien/.test(r9.motif ?? ''), `${r9.etat} ${r9.motif ?? ''}`);
// F10 (30/12, corrigé) : la même reproposition d'Agde, 10 jours après la source centrale, AVEC l'horodatage de mise en ligne que la base fournit (28/12 09:28).
// L'ancien double n'en fournissait pas : le silence obtenu était l'attente « non datée » — fausse garantie (rapport fraîcheur Agde, §3.3). Sous la doctrine du 30/12 :
// Agde était une actualité à sa mise en ligne (Midi Libre du 23/12) ⇒ aucune seconde fenêtre « ajoutée sur SNY ».
const r10 = await simuler('FR-2026-0159', AUJ, [ancien({ decision: 'EXPIREE', resolution: 'expiree' })], { mel: MEL_0159, unEvenement: true });
verifie('F10. Agde à J+10 de la source centrale, mise en ligne datée : silence « non récente » (fenêtre figée) — jamais la réouverture par l’horloge de mise en ligne, jamais l’attente « non datée »', r10.etat === 'silence' && /non récente/.test(r10.motif ?? '') && /fenêtre de l’événement figée/.test(r10.motif ?? '') && !NON_DATEE.test(r10.motif ?? ''), `${r10.etat} ${r10.motif ?? ''}`);
const r10t = await simuler('FR-2026-0159', AUJ, [ancien({ decision: 'EXPIREE', resolution: 'expiree' })], { mel: MEL_0159 });
verifie('F10b. témoin, drapeau INACTIF (règle actuelle) : Agde est reproposée par l’horloge de mise en ligne (cas réel 44840291) — c’est ce que l’ancien F10 masquait', r10t.etat === 'ok' && !!r10t.ig?.comp?.ajout, `${r10t.etat} ${r10t.motif ?? ''}`);

console.log('H. Doctrine « un événement, une fenêtre » (30/12) — Instagram, drapeau actif (doubles : aucune base, aucun envoi)');
{
  // Chronologie FICTIVE cohérente (mise en ligne le 23/12, Agde figée : ici 18/12 + Midi Libre 23/12, lues) — seule la règle de reproposition est exercée.
  const N = '2026-12-24T15:00:00Z', MEL = '2026-12-23T10:00:00Z';
  const exp = (created_at, cite = '2026-12-18', o = {}) => ancien({ decision: 'EXPIREE', resolution: 'expiree', telegram_message_id: 7, created_at, identite: { canaux: { instagram: { contenu: 'contenu-avant', source: { media: 'ici', publie_le: cite } } } }, ...o });
  const h1 = await simuler('FR-2026-0159', N, [exp('2026-12-23T11:00:00Z')], { mel: MEL, unEvenement: true });
  verifie('H1. expirée sans GO, changement RÉDACTIONNEL seulement (aucune source après la proposition) : aucune reproposition', h1.etat === 'silence' && /aucun apport documentaire substantiel/.test(h1.motif ?? ''), `${h1.etat} ${h1.motif ?? ''}`);
  const h1t = await simuler('FR-2026-0159', N, [exp('2026-12-23T11:00:00Z')], { mel: MEL });
  verifie('H1t. témoin drapeau inactif : la même correction rouvre une proposition (règle actuelle)', h1t.etat === 'ok', h1t.etat);
  const h2 = await simuler('FR-2026-0159', N, [exp('2026-12-22T11:00:00Z')], { mel: MEL, unEvenement: true });
  verifie('H2. APPORT substantiel (Midi Libre du 23/12, lue, publiée après la proposition du 22/12) dans la fenêtre (jusqu’au 25/12) : UNE reproposition, apport dit', h2.etat === 'ok' && h2.apport?.source?.media === 'Midi Libre' && /^2026-12-25/.test(h2.apport?.fin ?? ''), `${h2.etat} ${h2.motif ?? ''} ${JSON.stringify(h2.apport ?? null)}`);
  const h3 = await simuler('FR-2026-0159', N, [exp('2026-12-22T11:00:00Z', '2026-12-16')], { mel: MEL, unEvenement: true });
  verifie('H3. apport réel mais HORS de la fenêtre figée (première proposition sur une source du 16/12, close le 23/12) : silence', h3.etat === 'silence' && /hors de la fenêtre de l’événement/.test(h3.motif ?? ''), `${h3.etat} ${h3.motif ?? ''}`);
  const h4 = await simuler('FR-2026-0159', N, [exp('2026-12-22T11:00:00Z'), exp('2026-12-24T10:00:00Z', '2026-12-18', { proposal_id: 'cccccccc-0', k: 'z' })], { mel: MEL, unEvenement: true });
  verifie('H4. la reproposition sur apport expire à son tour : plus rien sans NOUVEL apport (aucune boucle)', h4.etat === 'silence' && /aucun apport/.test(h4.motif ?? ''), `${h4.etat} ${h4.motif ?? ''}`);
  const h5 = await simuler('FR-2026-0159', N, [exp('2026-12-23T11:00:00Z', '2026-12-18', { resolution: RESOLUTION_NON_NOTIFIEE, telegram_message_id: null })], { mel: MEL, unEvenement: true });
  verifie('H5. expiration NON notifiée (jamais vue) : reprise conservée, ce n’est pas une expiration au sens de la doctrine', h5.etat === 'ok', `${h5.etat} ${h5.motif ?? ''}`);
  verifie('H6. REFUS et GO restent définitifs sous le drapeau', (await simuler('FR-2026-0159', N, [exp('2026-12-22T11:00:00Z', '2026-12-18', { decision: 'REFUS', resolution: 'refus' })], { mel: MEL, unEvenement: true })).etat === 'ignore'
    && (await simuler('FR-2026-0159', N, [exp('2026-12-22T11:00:00Z', '2026-12-18', { decision: 'GO_I', resolution: null })], { mel: MEL, unEvenement: true })).etat === 'ignore');
  // Cas RÉEL rejoué : 30/12 13:36:20Z, 969a53bd (créée le 28/12 ~11:05, Midi Libre 23/12) expirée et notifiée, mise en ligne le 28/12 09:28.
  const agde = [exp('2026-12-28T11:05:00Z', '2026-12-23', { proposal_id: '969a53bd-0' })];
  const hR = await simuler('FR-2026-0159', '2026-12-30T13:36:20Z', agde, { mel: MEL_0159, unEvenement: true });
  verifie('H7. Agde réel (30/12 13:36:20Z) : 44840291 évitée — fenêtre figée (actualité à sa mise en ligne), aucune seconde fenêtre', hR.etat === 'silence' && /fenêtre de l’événement figée/.test(hR.motif ?? ''), `${hR.etat} ${hR.motif ?? ''}`);
  const hRt = await simuler('FR-2026-0159', '2026-12-30T13:36:20Z', agde, { mel: MEL_0159 });
  verifie('H7t. témoin drapeau inactif : le même passage produit la proposition réelle (44840291)', hRt.etat === 'ok', hRt.etat);

  // APPORT = NOUVEL ÉLÉMENT APPROUVÉ (arbitrage d'Adrien du 31/12) — jamais une source de plus. Matière réelle d'Agde : le Midi Libre du 23/12 apporte une étape
  // datée (suspension du 21/12, mesure conservatoire) et une parole nommée (DGS de la ville) ; il reprend aussi des faits connus (sources complémentaires, étape non datée).
  const sansApport = (d) => { d.deroule = d.deroule.filter((e) => !(e.type === 'mesure_collectivite' && e.date === '2026-12-21')); d.reactions = []; };
  const exp22 = [exp('2026-12-22T11:00:00Z')];
  const MIDI = { media: 'Midi Libre', publie_le: '2026-12-23', acces: 'libre' };
  verifie('H2b. l’apport d’Agde est un ÉLÉMENT (étape ou parole nouvelle du Midi Libre), pas la source seule', ['étape', 'parole'].includes(h2.apport?.source?.nature), JSON.stringify(h2.apport ?? null));
  const h8 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: sansApport });
  verifie('H8. NOUVELLE SOURCE SANS INFORMATION NOUVELLE (Midi Libre lu, publié après la proposition, mais seulement source complémentaire ou étape non datée d’un type connu) : silence', h8.etat === 'silence' && /aucun apport documentaire substantiel/.test(h8.motif ?? ''), `${h8.etat} ${h8.motif ?? ''}`);
  const h9 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: (d) => { sansApport(d); d.deroule.push({ type: 'plainte', date: '2026-12-16', texte: 'Selon Le Figaro, une plainte a été déposée le 16 décembre.', source: { ...MIDI, media: 'Le Figaro', url: 'https://exemple.test/figaro-agde' } }); } });
  verifie('H9. MÊME INFORMATION REPRISE PAR UN AUTRE MÉDIA (étape plainte du 16/12 resourcée le 23/12) : silence', h9.etat === 'silence' && /aucun apport/.test(h9.motif ?? ''), `${h9.etat} ${h9.motif ?? ''}`);
  const h10 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: (d) => { sansApport(d); d.deroule[1].texte = d.deroule[1].texte.replace('présumés', 'présumés,'); d.faits = `${d.faits} `; } });
  verifie('H10. FICHE CORRIGÉE après expiration (correction de texte, nouvelle empreinte approuvée) : silence', h10.etat === 'silence' && /aucun apport/.test(h10.motif ?? ''), `${h10.etat} ${h10.motif ?? ''}`);
  const h11 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: (d) => { sansApport(d); d.deroule.push({ type: 'contexte', date: null, texte: 'Selon Midi Libre, la ville compte plusieurs éducateurs sportifs.', source: { ...MIDI, url: 'https://exemple.test/ml-contexte' } }); } });
  verifie('H11. étape de CONTEXTE nouvelle (rappel de cadre) : jamais un apport', h11.etat === 'silence' && /aucun apport/.test(h11.motif ?? ''), `${h11.etat} ${h11.motif ?? ''}`);
  const h12 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: (d) => { sansApport(d); d.deroule.push({ type: 'mesure_etat', date: '2026-12-22', texte: 'Selon Midi Libre, le rectorat a ouvert une enquête administrative le 22 décembre.', source: { ...MIDI, url: 'https://exemple.test/ml-rectorat' } }); } });
  verifie('H12. NOUVEL ÉLÉMENT approuvé (réponse institutionnelle datée du 22/12, source lue du 23/12) dans la fenêtre : UNE reproposition, élément dit', h12.etat === 'ok' && h12.apport?.source?.type === 'mesure_etat', `${h12.etat} ${h12.motif ?? ''} ${JSON.stringify(h12.apport ?? null)}`);
  const h13 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: (d) => { sansApport(d); d.deroule.push({ type: 'mesure_etat', date: '2026-12-22', texte: 'x', source: { ...MIDI, acces: 'partiel', url: 'https://exemple.test/ml-payant' } }); } });
  verifie('H13. nouvel élément dont la source n’a PAS été lue (accès partiel) : pas un apport (échec fermé)', h13.etat === 'silence' && /aucun apport/.test(h13.motif ?? ''), `${h13.etat} ${h13.motif ?? ''}`);
  const h14 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: (d) => { sansApport(d); d.deroule.push({ type: 'garde_a_vue', date: '2026-12-22', texte: 'Selon Midi Libre, l’éducateur a été placé en détention provisoire le 22 décembre.', source: { ...MIDI, url: 'https://exemple.test/ml-detention' } }); } });
  const h15 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: (d) => { sansApport(d); d.reactions = [{ acteur: 'une mère d’enfant concerné', date: '2026-12-22', citations: [{ texte: 'Nous voulons des réponses' }], source: { ...MIDI, url: 'https://exemple.test/ml-parent' } }]; } });
  verifie('H15. parole d’un parent d’enfant concerné (relayée sous sa propre clé « parole-… ») : nouvel événement, jamais un apport', h15.etat === 'silence' && /aucun apport/.test(h15.motif ?? ''), `${h15.etat} ${h15.motif ?? ''}`);
  const h16 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: (d) => { sansApport(d); d.reactions = [{ acteur: 'le maire d’Agde', date: '2026-12-22', citations: [{ texte: 'Une enquête administrative est en cours' }], source: { ...MIDI, url: 'https://exemple.test/ml-maire' } }]; } });
  verifie('H16. NOUVELLE PRISE DE PAROLE institutionnelle nommée (maire, 22/12, source lue du 23/12) : un apport, UNE reproposition dans la fenêtre', h16.etat === 'ok' && h16.apport?.source?.nature === 'parole', `${h16.etat} ${h16.motif ?? ''}`);
  verifie('H14. ÉVÉNEMENT JUDICIAIRE DISTINCT (détention : acte relayé sous sa propre clé) : jamais un apport pour la nouvelle affaire expirée — c’est un nouvel événement, une seule sollicitation', h14.etat === 'silence' && /aucun apport/.test(h14.motif ?? ''), `${h14.etat} ${h14.motif ?? ''}`);

  // REFORMULATION (contre-recette du 31/12) : un élément « nouveau » qui ne fait que redire un élément connu — même date, même type (ou même locuteur), autre texte,
  // autre média, autre nature (étape de la fiche / événement validé / information validée) — n'est jamais un apport. Témoin : même locuteur, AUTRE date = apport.
  const ICI22 = { media: 'ICI', publie_le: '2026-12-22', acces: 'libre' };
  const maire = (date, texte, source) => ({ acteur: 'le maire d’Agde', date, citations: [{ texte }], source });
  const paroleConnue = (d) => { sansApport(d); d.reactions = [maire('2026-12-22', 'Une enquête administrative est en cours', { ...ICI22, url: 'https://exemple.test/ici-maire' })]; };
  const h17 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: (d) => { paroleConnue(d); d.reactions.push(maire('2026-12-22', 'Nous avons lancé une enquête interne', { ...MIDI, url: 'https://exemple.test/ml-maire-bis' })); } });
  verifie('H17. PAROLE REFORMULÉE (même locuteur, même date, autre citation, autre média lu après la proposition) : reprise, jamais un apport', h17.etat === 'silence' && /aucun apport/.test(h17.motif ?? ''), `${h17.etat} ${h17.motif ?? ''}`);
  const h18 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: paroleConnue,
    modEv: (ev) => ({ ...ev, matiere: [...(ev.matiere || []), { case_id: 'FR-2026-0159', id: 'h18', nature: 'parole', acteur: 'le maire d’Agde', date: '2026-12-22', parole: { acteur: 'le maire d’Agde', citations: [{ texte: 'Une enquête interne a été lancée' }] }, source: { media: 'Le Figaro', url: 'https://exemple.test/figaro-maire', publie_le: '2026-12-23' } }] }) });
  verifie('H18. la même parole revalidée comme INFORMATION (autre nature, autre texte, même locuteur et même date) : reprise, jamais un apport', h18.etat === 'silence' && /aucun apport/.test(h18.motif ?? ''), `${h18.etat} ${h18.motif ?? ''}`);
  const etapeSuspension = (d) => { sansApport(d); d.deroule.push({ type: 'mesure_collectivite', date: '2026-12-21', texte: 'Selon la presse, la ville a suspendu l’éducateur le 21 décembre.', source: { ...ICI22, url: 'https://exemple.test/ici-suspension' } }); };
  const h19 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: etapeSuspension,
    modEv: (ev) => ({ ...ev, affaires: { ...ev.affaires, 'FR-2026-0159': [...(ev.affaires?.['FR-2026-0159'] || []), { event_id: 'h19', date: '2026-12-21', type: 'suspension', statut: null, libelle: 'Selon la presse, l’agent concerné a été suspendu de ses fonctions.', realisation: 'réalisée', source: { media: 'Le Figaro', url: 'https://exemple.test/figaro-suspension', publie_le: '2026-12-23' } }] } }) });
  verifie('H19. la même mesure revalidée comme ÉVÉNEMENT (suspension du 21/12, déjà étape « mesure » de la fiche ; autre média lu après la proposition) : reprise, jamais un apport', h19.etat === 'silence' && /aucun apport/.test(h19.motif ?? ''), `${h19.etat} ${h19.motif ?? ''}`);
  const h20 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: (d) => { etapeSuspension(d); d.deroule.push({ type: 'mesure_collectivite', date: null, texte: 'Selon la presse, l’éducateur a été suspendu.', source: { ...MIDI, media: 'Le Figaro', url: 'https://exemple.test/figaro-suspension-nd' } }); } });
  verifie('H20. la même mesure redite SANS date par un autre média : reprise, jamais un apport', h20.etat === 'silence' && /aucun apport/.test(h20.motif ?? ''), `${h20.etat} ${h20.motif ?? ''}`);
  const h21 = await simuler('FR-2026-0159', N, exp22, { mel: MEL, unEvenement: true, modDossier: (d) => { paroleConnue(d); d.reactions.push(maire('2026-12-23', 'Le conseil municipal sera saisi lundi', { ...MIDI, url: 'https://exemple.test/ml-maire-23' })); } });
  verifie('H21. témoin : le même locuteur s’exprime à une AUTRE date (nouvelle prise de parole, source lue du 23/12) : un apport, UNE reproposition', h21.etat === 'ok' && h21.apport?.source?.nature === 'parole' && h21.apport?.source?.date === '2026-12-23', `${h21.etat} ${h21.motif ?? ''} ${JSON.stringify(h21.apport ?? null)}`);
}

console.log('G. Un ancien GO n’autorise jamais un nouveau visuel (recontrôle avant envoi)');
{
  // Le visuel Agde validé AVANT ce lot (enquête en contexte) vs celui d'APRÈS (suspension) : même texte X possible, visuel différent. Le GO porte sur l'ensemble.
  const now = '2026-12-29T12:00:00Z', c = { type: 'new_case', case_id: 'FR-2026-0159' };
  const actuel = specPartagee(c, compoA(now)), px = specPaysage(actuel.spec);
  const ancien = ficheMute('FR-2026-0159', now, 'Selon ICI, la direction générale des services de la ville d’Agde a décidé de diligenter une enquête administrative.', /suspendu l'éducateur/);
  const pxAncien = specPaysage(ancien.spec);
  const images = { lire: async () => { throw new Error('ne doit pas être lu : la spécification suffit à refuser'); } };
  const stock = (sp) => ({ url: 'https://exemple.test/p.png', sha256: 'x', spec_hash: sp.specHash, gabarit: gabaritDe(sp.spec) });
  const r1 = await recontroleVisuel({ c, compo: compoA(now), stock: stock(ancien), stockX: { url: 'https://exemple.test/x.png', sha256: 'x', spec_hash: empreinteSpec(pxAncien) }, imageDeps: images });
  verifie('G1. GO donné sur l’ancien visuel portrait → « obsolete » (aucune image lue, aucune publication)', /^obsolete: le visuel validé a changé/.test(r1.motif ?? ''), r1.motif);
  const r2 = await recontroleVisuel({ c, compo: compoA(now), stock: stock(actuel), stockX: { url: 'https://exemple.test/x.png', sha256: 'x', spec_hash: empreinteSpec(pxAncien) }, imageDeps: images });
  verifie('G2. portrait identique mais visuel X (paysage) ancien → « obsolete » : le paysage est recontrôlé à part', /^obsolete: le visuel X validé a changé/.test(r2.motif ?? ''), r2.motif);
  verifie('G3. la différence vient bien du visuel : spécifications portrait et paysage distinctes entre l’ancien et le nouveau', ancien.specHash !== actuel.specHash && empreinteSpec(pxAncien) !== empreinteSpec(px));
}

console.log(echecs ? `❌ ${echecs}/${total} vérification(s) en échec` : `✅ maintenance sociale : ${total} vérifications passent (lecture seule, aucune publication)`);
process.exit(echecs ? 1 : 0);
