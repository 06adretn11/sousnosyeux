// =====================================================================
// scripts/qa/test-contributions-editoriales.mjs — référentiel du patrimoine éditorial, décomposition en unités, rattachement multidimensionnel, enquête
// Discovery, états et arbitrage des contributions (addendum §18 à §26, cas de recette 5 à 8).
// ⚠ Textes FICTIFS (paraphrases courtes) : aucun texte réel de tiers, aucun nom de personne mise en cause. Aucun réseau, aucune base (`sql` simulé).
// Usage : node scripts/qa/test-contributions-editoriales.mjs
// =====================================================================
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { construireReferentiel, textesDe, plat } from '../lib/referentiel-editorial.mjs';
import { decomposer, datesCitees, realisation, demarche } from '../lib/unites-information.mjs';
import { rattacher } from '../lib/rattachement-editorial.mjs';
import * as C from '../lib/contributions.mjs';
import * as P from '../lib/contributions-publiees.mjs';
import { rediger } from '../lib/redaction-contribution.mjs';
import { traiterPublication, indexComptes, relisible, portsReprise, trancheReprise, etatStock } from '../lib/muse-inbox.mjs';
import { envoyerPistes } from '../lib/pistes-a-qualifier.mjs';
import * as I from '../lib/comptes-suivis.mjs';
import { lireCouverture, origineCitation } from '../lib/lecture-muse.mjs';
import { RACINE, acces, chargerReferentiel, chargerFiches, chargerInstructions, chargerMagasin, chargerActivation, chargerIdentites } from '../lib/contributions-disque.mjs';
import { sceller, lireBrouillon, controlerBrouillon } from '../lib/brouillon-article.mjs';
import { empreinteBrouillon } from '../lib/opportunites.mjs';
import { decoderCallback } from '../lib/telegram-clics.mjs';
import { DATA_RE } from '../../workers/telegram-webhook/worker.mjs';

let ko = 0;
const verifie = (nom, cond, detail = '') => { console.log(`${cond ? '  ✅' : '  ❌'} ${nom}${cond ? '' : ` — ${typeof detail === 'string' ? detail : JSON.stringify(detail).slice(0, 600)}`}`); if (!cond) ko++; };
const ref = chargerReferentiel(), fiches = chargerFiches(), A = acces();
const objet = (id) => ref.objets.find((o) => o.id === id);
const LOI = 'article:loi-protection-des-enfants-2026';

console.log('A. RÉFÉRENTIEL dérivé des données existantes');
verifie('hub Paris, ressources parents, tous les articles publiés et le dossier publié y figurent', ['page:paris', 'page:ressources-parents', 'dossier:paris-11e', ...A.lire('data/articles-publies.json').map((a) => `article:${a.slug}`)].every(objet));
verifie('chaque objet porte identifiant, type, URL, titre, sections, dimensions, relations et version', ref.objets.every((o) => o.id && o.type && /^\/.+\/$/.test(o.url) && o.titre && o.sections.length && ['territoires', 'thematiques', 'textes', 'institutions', 'acteurs', 'relations'].every((k) => Array.isArray(o[k])) && o.version?.date));
verifie('article loi : version servie = empreinte du GO ; les DEUX textes de loi reconnus par leur numéro ou leur intitulé exact', objet(LOI).version.empreinte === A.lire('data/articles-publies.json')[0].empreinte_go && ['pjl25-911', 'ppl26-045'].every((x) => objet(LOI).textes.includes(x)));
{
  // Un nouvel article et un nouveau hub entrent sans développement : seules les DONNÉES changent.
  const corps = '# Observer les accueils d’enfants\n\nUn article fictif sur la Ville de Paris.\n\n## Les réactions des associations\n\nTexte.\n';
  const e = empreinteBrouillon(corps).calculee; const texte = `---\nempreinte_brouillon: ${e}\n---\n${corps}`;
  const B = { ...A, lire: (p) => (p === 'data/articles-publies.json' ? [{ slug: 'article-fictif', empreinte_go: e, go_le: '2026-12-30' }] : p === 'data/evenements.json' ? { hubs_approuves: { herault: { titre: 'Hérault' } } } : A.lire(p)), lireTexte: (p) => (p.endsWith(`${e}.md`) ? texte : A.lireTexte(p)) };
  const r = construireReferentiel(B); const o = r.objets.find((x) => x.id === 'article:article-fictif');
  verifie('NOUVEL article et NOUVEAU hub approuvé : pris en compte sans modification de code', o?.sections[0].titre === 'Les réactions des associations' && o.institutions.includes('ville-de-paris') && r.objets.some((x) => x.id === 'hub:herault'));
  verifie('hub composé NON approuvé, dossier non publié : absents (aucune page servie)', !ref.objets.some((x) => ['hub:haute-garonne', 'dossier:paris-7e-15e'].includes(x.id)));
}
const masque = A.lire('data/pages-editoriales/paris.json').collectifs.acteurs.find((a) => a.a_verifier);
verifie('un élément « a_verifier » n’est jamais lu comme déjà publié', !masque || !objet('page:paris').sections.some((s) => s.titre === masque.nom));

console.log('B. TEXTES DE LOI — le bon texte, ou rien');
verifie('numéro et intitulé officiels ⇒ EXACT', textesDe('le dossier pjl25-911')[0]?.certitude === 'EXACT' && textesDe('la loi relative à la protection des enfants')[0]?.certitude === 'EXACT');
verifie('« projet de loi protection de l’enfance » ⇒ APPROCHANT, vers pjl25-911 seulement', (() => { const t = textesDe('le projet de loi protection de l’enfance'); return t.length === 1 && t[0].id === 'pjl25-911' && t[0].certitude === 'APPROCHANT'; })(), textesDe('le projet de loi protection de l’enfance'));
verifie('« loi intégrale contre les violences sexuelles » ⇒ ppl26-045, jamais l’autre', textesDe('la loi intégrale contre les violences sexuelles').every((x) => x.id === 'ppl26-045') && textesDe('la loi intégrale contre les violences sexuelles').length === 1);
verifie('une loi sans rapport (« loi montagne ») ⇒ aucun texte', textesDe('la loi montagne sur les pneus').length === 0);

console.log('C. UNITÉS D’INFORMATION');
const cas5 = { texte: 'Nous avons participé à la première réunion de l’Observatoire parisien du périscolaire, le mardi 1er décembre 2026. La Direction des affaires scolaires a présenté le dispositif.', publie_le: '2026-12-15', auteur: 'Une association', original_lu: true, identite_verifiee: true };
const u5 = decomposer(cas5);
verifie('cas 5 : action propre de l’association = source primaire ; ce qu’elle dit de l’institution = à corroborer', u5.some((u) => u.type === 'ACTION_AUTEUR' && u.preuve === 'SOURCE_PRIMAIRE') && u5.filter((u) => u.type === 'INFORMATION_INSTITUTION').every((u) => u.preuve === 'A_CORROBORER' && !u.redigeable), u5);
verifie('cas 5 : date de l’événement (1er décembre) distincte de la publication (15 décembre), et dite', u5[0].dates_evenement[0] === '2026-12-01' && u5[0].limites.some((l) => /distincte de la date de publication/.test(l)));
verifie('unités NON exclusives : la même phrase porte une action et une information institutionnelle', new Set(u5.filter((u) => u.passage === u5[0].passage).map((u) => u.type)).size >= 2);
verifie('résumé de repérage ⇒ aucune unité rédigeable, quel que soit le texte', decomposer({ ...cas5, original_lu: false }).every((u) => u.preuve === 'REPERAGE' && !u.redigeable));
verifie('compte non vérifié ⇒ jamais source primaire', decomposer({ ...cas5, identite_verifiee: false }).every((u) => u.preuve !== 'SOURCE_PRIMAIRE'));
const t6 = 'Nous appelons à réunir 60 députés ou 60 sénateurs pour saisir le Conseil constitutionnel avant la promulgation du projet de loi protection de l’enfance. Rejoignez le rassemblement du 16 décembre à 13 h devant le Sénat.';
verifie('cas 6 : un APPEL à saisir n’est pas une SAISINE', demarche(t6) === 'APPEL_A_SAISIR' && demarche('Le Conseil constitutionnel a été saisi le 28 décembre.') === 'SAISINE_DECLAREE');
verifie('cas 6 : rassemblement futur = ANNONCE, tenue non établie', decomposer({ texte: t6, publie_le: '2026-12-14', auteur: 'x', original_lu: true, identite_verifiee: true }).filter((u) => u.type === 'ANNONCE_EVENEMENT').every((u) => u.realisation === 'ANNONCE' && u.limites.some((l) => /réalisation n’est pas établie/.test(l))));
const t8 = 'Je porte le projet de créer un observatoire du traitement judiciaire des violences sexuelles.';
const u8 = decomposer({ texte: t8, publie_le: '2026-12-13', auteur: 'Un avocat', original_lu: true, identite_verifiee: true, support: 'video', extrait: true });
verifie('cas 8 : projet ≠ organisme créé ; parole propre en vidéo = source primaire ; entretien complet à rechercher', u8.length > 0 && u8.every((u) => u.realisation === 'ANNONCE') && u8.some((u) => u.type === 'DECLARATION' && u.redigeable) && u8[0].limites.some((l) => /entretien complet/.test(l)), u8);
verifie('relais de presse : le fond reste au média ; judiciaire : jamais établi par un réseau social', (() => { const u = decomposer({ texte: 'Selon France 3, l’audience du procès est renvoyée au 21 juin 2027.', publie_le: '2026-12-14', auteur: 'x', original_lu: true, identite_verifiee: true }); return u.some((x) => x.type === 'RELAIS_PRESSE' && x.attribution !== 'x') && u.some((x) => x.type === 'PISTE_JUDICIAIRE') && u.every((x) => !x.redigeable); })());
verifie('dates sans année : la plus proche de la publication ; sans date de publication : jamais devinée ; 31 février refusé', datesCitees('le 6 janvier', '2026-12-28')[0] === '2027-01-06' && datesCitees('le 6 janvier').length === 0 && datesCitees('le 31 février 2026').length === 0);
verifie('date future à la publication ⇒ jamais « réalisé », même au passé composé', realisation('la réunion a été lancée le 20 décembre', { dates: ['2026-12-20'], publie_le: '2026-12-15' }) === 'ANNONCE');

console.log('D. RATTACHEMENT par dimensions indépendantes');
const rat = (texte, o = {}) => rattacher({ texte, unites: decomposer({ texte, publie_le: o.publie_le ?? '2026-12-15', auteur: 'x', original_lu: true, identite_verifiee: true }), ...o }, ref);
const r5 = rat(cas5.texte), r6 = rat(t6, { acteur_id: 'mouvenfants', publie_le: '2026-12-14' });
verifie('cas 5 → hub Paris, par l’institution et son ressort', r5[0].url === '/territoires/paris/' && r5[0].statut === 'VERIFIE' && r5[0].elements.some((e) => e.dimension === 'institution'), r5[0]);
verifie('cas 6 → article national, SANS territoire et sans malus ; section « réactions »', r6[0].objet === LOI && r6[0].statut === 'VERIFIE' && /réactions/i.test(r6[0].section?.titre ?? ''), r6[0]);
verifie('cas 6 : intitulé approchant ⇒ limite explicite « vérifier qu’il s’agit bien du dossier pjl25-911 »', r6[0].limites.some((l) => /pjl25-911/.test(l)));
verifie('information nationale : aucun hub territorial proposé', r6.filter((r) => /^hub:|page:paris|dossier:/.test(r.objet)).every((r) => r.statut === 'EXCLU'));
const r8 = rat(`${t8} Il cite le périscolaire parisien comme exemple.`, { territoires: ['Paris'] });
verifie('cas 8 : ressemblance de sujet ⇒ SUGGÉRÉ, jamais vérifié ; hub Paris non forcé, même si Paris est cité en exemple', r8.every((r) => r.statut !== 'VERIFIE') && r8.filter((r) => r.objet === 'page:paris').every((r) => r.statut === 'EXCLU'), r8.map((r) => [r.objet, r.statut]));
verifie('aucun rattachement n’est publiable par la machine ; chacun dit ses éléments', [...r5, ...r6, ...r8].every((r) => r.publiable === false && r.elements.length > 0));
verifie('territoire différent ⇒ EXCLU', rat('Le périscolaire de Tarnos', { territoires: ['Tarnos'] }).filter((r) => r.objet === 'page:paris').every((r) => r.statut === 'EXCLU'));
{
  const e = objet('page:paris').entrees.find((x) => ref.organismes.some((o) => o.nom === x.section || (o.alias ?? []).includes(x.section)));
  const o = e && ref.organismes.find((x) => x.nom === e.section || (x.alias ?? []).includes(e.section));
  const d = e && e.date.split('-').map(Number); const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const r = e && rat(`Le ${d[2]} ${mois[d[1] - 1]} ${d[0]}, à Paris : ${e.texte.slice(0, 200)}`, { acteur_id: o.id, territoires: ['Paris'] }).find((x) => x.objet === 'page:paris');
  verifie('information déjà publiée (même date, même acteur, même sujet) ⇒ signalée « déjà couverte »', !e || Boolean(r?.deja_couvert), r);
}

console.log('E. INSTRUCTION : contenu exact, qualification, états');
const ligne = (n, o = {}) => ({ piste_id: String(n).padStart(8, 'a').padEnd(16, '0'), url: `https://www.instagram.com/p/TEST${n}/`, publie_le: '2026-12-14', emetteur: '@compte_test (repéré par Muse)', motif: 'MOBILISATION_OU_DEMARCHE', territoire: null, extrait: null, decouvert_le: '2026-12-28', envoyee_le: null, ...o });
const ctx = { referentiel: ref, fiches }, LUE = { couverture: 'COMPLETE', manques: [], textes: [] }, SUIVI = { identite_verifiee: true, acteur_id: 'mouvenfants', lecture: LUE };
const COMPTES = new Map([['compte_test', { identite_verifiee: true, acteur_id: 'mouvenfants', organisme: { nom: 'Mouv’Enfants' } }]]);
const s6 = 'Le compte appelle à réunir soixante députés ou soixante sénateurs pour saisir le Conseil constitutionnel avant la promulgation du projet de loi protection de l’enfance.';
const i6 = C.instruire(ligne(6), { texte: s6, ...SUIVI }, ctx);
verifie('acteur identifié + texte de loi suivi ⇒ PROPOSITION PRÊTE sans aucune presse', i6.etat === 'PROPOSITION_PRETE' && C.destinationsDe(i6)[0].objet === LOI, [i6.etat, i6.motif]);
verifie('contenu publiable : titre, catégorie, qualification ANNONCE, attribution, source ; aucun défaut', P.defautsContenu(i6.contenu).length === 0 && i6.contenu.qualification === 'ANNONCE' && i6.contenu.texte.includes(i6.contenu.acteur.nom) && i6.contenu.sources[0].url === i6.url, i6.contenu);
const nv = C.instruire(ligne(6), { texte: s6 }, ctx);
verifie('compte non vérifié : contenu conservé, en attente d’authentification ; aucun message, aucun VALIDATE', nv.etat === 'EN_ATTENTE_IDENTITE' && nv.contenu && C.propositionsDe(nv).length === 0 && C.meriteUnePiste(nv), nv.motif);
const s8 = 'L’avocat annonce son projet de créer un observatoire du traitement judiciaire des violences sexuelles sur les enfants, avec des magistrats et des associations.';
const i8 = C.instruire(ligne(8), { texte: s8, identite_verifiee: true }, ctx);
verifie('PROJET non réalisé : qualifié et conservé, jamais écarté ; « annoncé », pas « créé » ; sans destination ⇒ en attente', i8.contenu?.categorie === 'PROJET' && i8.contenu.qualification === 'ANNONCE' && i8.etat === 'EN_ATTENTE_DESTINATION', [i8.etat, i8.contenu]);
const greve = C.instruire(ligne(9), { texte: 'Le compte publie une affiche annonçant une grève des cantines du 8 au 18 décembre dans le 14e arrondissement.', ...SUIVI }, ctx);
verifie('grève sans lien avec les violences ⇒ SANS SUITE, et le motif est l’absence de LIEN, pas l’absence de confirmation', greve.etat === 'SANS_SUITE' && /lien non établi avec les violences/.test(greve.motif) && !/confirm|presse/.test(greve.motif), greve.motif);
verifie('appel aux dons, conseil général : aucune proposition', ['L’association appelle aux dons pour soutenir les enfants victimes de violences à l’école.', 'L’association rappelle les signes d’alerte des violences sur les enfants à l’école.'].every((x) => C.instruire(ligne(9), { texte: x, ...SUIVI }, ctx).etat === 'SANS_SUITE'));
const paire = fiches.find((f) => f.case_id === 'FR-2026-0151');
const temoin = C.instruire(ligne(10), { texte: `Une mère témoigne : son fils a subi des violences à ${paire.etablissement}, à Paris. Elle demande des comptes à la mairie.`, ...SUIVI }, ctx);
verifie('TÉMOIGNAGE : jamais « prêt », revue renforcée', temoin.etat === 'INTERVENTION_HUMAINE' || temoin.etat === 'SANS_SUITE', temoin.etat);
const jud = rediger({ synthese: 'L’association demande des recrutements contrôlés dans les écoles. Un animateur a été condamné pour des agressions sur 12 enfants.', nom: 'Une association', publie_le: '2026-12-14', url: 'https://www.instagram.com/p/X/', identite_verifiee: true });
verifie('procédure visant un tiers et nombre d’enfants : retirés du texte, et dit', !/condamn|12 enfants/.test(jud.contenu.texte) && jud.incertitudes.some((x) => /retiré/.test(x)), jud);
verifie('légende brute (« nous ») ⇒ refus motivé ; note de collecte jamais publiée ; date avec heure acceptée', rediger({ synthese: 'Nous appelons les parents à se mobiliser contre les violences à l’école.', nom: 'X', publie_le: '2026-12-14', url: 'https://www.instagram.com/p/X/' }).refus.length > 0
  && !/Ajout demandé/.test(rediger({ synthese: 'Ajout demandé par un tiers. L’association demande un contrôle des animateurs dans les écoles.', nom: 'Une association', publie_le: '2026-12-14T18:30:00.000Z', url: 'https://www.instagram.com/p/X/' }).contenu.texte)
  && rediger({ synthese: 'L’association demande un contrôle des animateurs dans les écoles.', nom: 'Une association', publie_le: '2026-12-14T18:30:00.000Z', url: 'https://www.instagram.com/p/X/' }).refus.length === 0);
verifie('publication ANCIENNE : la règle des 7 jours des réseaux sociaux ne s’applique pas au site', C.instruire(ligne(6, { publie_le: '2026-09-02' }), { texte: s6, ...SUIVI }, ctx).etat === 'PROPOSITION_PRETE');
const t7 = 'Des membres de la communauté de Villefictive seront jugés pour des violences sur des enfants de l’institution Saint-Exemple. Le procès s’ouvre au tribunal le 14 décembre.';
const i7 = C.instruire(ligne(7, { motif: 'AFFAIRE_POSSIBLE_HORS_CARTE' }), { texte: t7 }, ctx);
verifie('affaire possible hors carte ⇒ DISCOVERY, sans hub requis, sans affaire créée', i7.etat === 'DISCOVERY_EN_COURS' && i7.discovery.affaires.length === 0 && i7.discovery.noms.some((n) => /Saint-Exemple/.test(n)), i7.discovery);
const presse = [{ titre: 'Procès de Saint-Exemple : violences sur des enfants, l’audience renvoyée', media: 'Média test', published: '2026-12-14', url: 'https://www.exemple-presse.fr/a', extrait: '' }, { titre: 'Recette de saison', media: 'X', published: null, url: 'https://www.exemple-presse.fr/b', extrait: '' }];
const e7 = await C.enqueter(i7, { rechercher: async () => presse, maintenant: '2026-12-28T10:00:00Z' });
verifie('enquête : articles pertinents seulement ; requêtes consignées', e7.discovery.enquete.presse.length === 1 && e7.discovery.enquete.requetes.length === 2 && e7.etat === 'DISCOVERY_EN_COURS', e7.discovery.enquete);
const p7 = await C.enqueter(i7, { rechercher: async () => { throw new Error('HTTP 503'); }, maintenant: '2026-12-28T10:00:00Z' });
verifie('recherche en PANNE : consignée comme échec, jamais « rien trouvé »', p7.discovery.enquete.echecs.length === 2 && p7.etat === 'DISCOVERY_EN_COURS');
verifie('après 21 jours sans résultat ⇒ l’éditeur est sollicité', (await C.enqueter(p7, { rechercher: async () => [], maintenant: '2027-01-20T10:00:00Z' })).etat === 'INTERVENTION_HUMAINE');
verifie('saisine du Conseil constitutionnel = étape législative : aucune enquête judiciaire', i6.discovery === null, i6.discovery);
verifie('nom d’un seul mot ou « non précisé » : jamais rapproché d’un mot courant', C.chercherAffaires('Des violences volontaires, non prouvées, à Paris', fiches).length === 0 && C.chercherAffaires('À l’école Volontaires, à Paris', fiches).some((x) => x.case_id === 'POC-10'));
const ex = fiches.find((f) => /[A-Z][a-zé]+-[A-Z]/.test(f.etablissement) && !/non nomm/i.test(f.etablissement));
verifie('établissement et commune écrits ⇒ destination « fiche », section dédiée', C.instruire(ligne(11), { texte: `Le collectif appelle à un rassemblement le 20 décembre devant ${ex.etablissement}, à ${ex.commune.replace(/\s+\d+e$/, "")}, contre les violences faites aux enfants à l’école.`, ...SUIVI }, ctx).rattachements.some((r) => r.objet === 'fiche:' + ex.case_id && r.section.id === 'actions-publiques'));

console.log('E2. IDENTITÉ DES COMPTES et matière auparavant perdue');
{
  const doc = chargerIdentites(), J = '2026-12-30', reg = A.lire('data/associations-watchlist.json');
  verifie('fichier des identités conforme', I.defauts(doc).length === 0, I.defauts(doc));
  verifie('aucune identité posée par la machine : tout « authentifié » porte une preuve suffisante, un auteur, une date, une échéance', doc.comptes.filter((c) => c.statut === 'AUTHENTIFIE').every((c) => c.valide_par && c.revoir_le > c.valide_le && c.preuves.some((p) => p.type !== 'indice')));
  const base = { compte: 'compte_test', nom: 'Association test', nature: 'association', statut: 'A_CONFIRMER', preuves: [{ type: 'site_officiel', url: 'https://exemple.org/', lien: 'https://www.instagram.com/compte_test/', lu_le: J }] }; const D = { comptes: [base] };
  const ok = I.decider(D, { compte: 'compte_test', decision: 'AUTHENTIFIE', par: 'Éditeur', jour: J }); const idx = (d, jour = J) => indexComptes({ organismes: [] }, d, jour).get('compte_test');
  verifie('à confirmer ⇒ inconnu du moteur ; validé ⇒ vérifié, avec son nom', idx(D) === undefined && idx(ok)?.identite_verifiee === true && idx(ok).organisme.nom === 'Association test' && D.comptes[0].statut === 'A_CONFIRMER');
  verifie('échéance passée ⇒ de nouveau non vérifié, et signalé', idx(ok, '2027-12-31') === undefined && I.etatCompte(ok.comptes[0], '2027-12-31').etat === 'A_REVOIR' && I.aTraiter(ok, '2027-12-15').length === 1);
  const rev = I.decider(ok, { compte: 'compte_test', decision: 'REVOQUE', par: 'Éditeur', jour: '2027-01-10', motif: 'compte renommé' });
  verifie('révocation : non vérifié, historique complet conservé', idx(rev) === undefined && rev.comptes[0].historique.map((h) => h.vers).join() === 'AUTHENTIFIE,REVOQUE' && !rev.comptes[0].valide_par);
  const refuse = (f) => { try { f(); return false; } catch { return true; } };
  verifie('PREUVE : un site officiel sans lien, ou qui renvoie vers un AUTRE compte, n’authentifie pas', [undefined, 'https://www.instagram.com/compte_test_2/', 'https://exemple.org/compte_test', 'https://instagram.com.exemple.org/compte_test'].every((lien) => refuse(() => I.decider({ comptes: [{ ...base, preuves: [{ ...base.preuves[0], lien }] }] }, { compte: 'compte_test', decision: 'AUTHENTIFIE', par: 'x', jour: J }))) && I.lienExact('https://instagram.com/Compte_Test?hl=fr', 'compte_test') && I.lienExact('@compte_test', 'compte_test'));
  verifie('décision refusée : indice seul, sans auteur, refus sans motif, compte absent, révocation d’un compte jamais validé', refuse(() => I.decider({ comptes: [{ ...base, preuves: [{ type: 'indice', lu_le: J }] }] }, { compte: 'compte_test', decision: 'AUTHENTIFIE', par: 'x', jour: J })) && refuse(() => I.decider(D, { compte: 'compte_test', decision: 'AUTHENTIFIE', par: '', jour: J })) && refuse(() => I.decider(D, { compte: 'compte_test', decision: 'REFUSE', par: 'x', jour: J })) && refuse(() => I.decider(D, { compte: 'autre', decision: 'AUTHENTIFIE', par: 'x', jour: J })) && refuse(() => I.decider(D, { compte: 'compte_test', decision: 'REVOQUE', par: 'x', jour: J, motif: 'y' })));
  verifie('la décision PRIME sur le registre : un compte révoqué n’est plus vérifié', (() => { const c = doc.comptes.find((x) => x.compte === 'metooecole'); const r = I.decider(doc, { compte: c.compte, decision: 'REVOQUE', par: 'x', jour: J, motif: 'test' }); return indexComptes(reg).get('metooecole').identite_verifiee === true && indexComptes(reg, doc, J).get('metooecole').identite_verifiee === true && indexComptes(reg, r, J).get('metooecole').identite_verifiee === false; })());
  const inst = (texte, m = {}, n = 5) => C.instruire(ligne(n, { emetteur: '@compte_test (repéré par Muse)' }), { texte, identite_verifiee: true, nom_acteur: 'Association test', lecture: LUE, ...m }, ctx);
  verifie('AUTHENTIFIER n’est pas CROIRE : même compte vérifié, ce qu’il dit d’un tiers ou d’une procédure reste à corroborer', decomposer({ texte: 'L’association affirme que la Ville de Paris a suspendu un animateur mis en examen.', publie_le: J, auteur: 'x', original_lu: true, identite_verifiee: true }).filter((u) => ['PISTE_JUDICIAIRE', 'INFORMATION_INSTITUTION'].includes(u.type)).every((u) => u.preuve === 'A_CORROBORER'));
  verifie('pseudo ressemblant à un nom présenté sur le site : nom d’usage, jamais identité', (() => { const n = A.lire('data/pages-editoriales/paris.json').debats.personnes[0].nom; const i = C.instruire(ligne(5, { emetteur: '@' + plat(n).replace(/[^a-z]+/g, '_') }), { texte: 'Il demande un contrôle des animateurs dans les écoles de Paris.' }, ctx); return i.auteur === n && i.identite_verifiee === false && i.etat === 'EN_ATTENTE_IDENTITE'; })());
  const carte = inst('Selon @compte_test, une cartographie des enquêtes et signalements recense des écoles maternelles de Paris, avec des établissements nommés.');
  verifie('RECENSEMENT : lecture humaine, jamais écarté, jamais de VALIDATE', carte.etat === 'INTERVENTION_HUMAINE' && /Discovery/.test(carte.motif) && C.propositionsDe(carte).every((p) => !C.boutonsArbitrage(p).inline_keyboard[0].some((b) => /VALIDATE/.test(b.text))), carte.motif);
  const livret = inst('Selon @compte_test, l’association met à disposition des livrets adaptés aux enfants pour les aider à mettre des mots sur ce qu’ils vivent.');
  verifie('OUTIL d’un acteur suivi : page de ressources, même sans le mot « violence »', livret.etat === 'PROPOSITION_PRETE' && C.destinationsDe(livret)[0].objet === 'page:ressources-parents', livret.motif);
  const vote = inst('Selon @compte_test, le Parlement a voté l’imprescriptibilité des viols commis sur des mineurs ; l’association salue cette avancée.');
  verifie('disposition votée, loi non nommée : rattachée à la bonne loi, à vérifier', C.destinationsDe(vote)[0]?.objet === LOI && C.destinationsDe(vote)[0].limites.some((x) => /vérifier/.test(x)), vote.rattachements);
  verifie('interventions accomplies et interpellation de candidats : conservées', [inst('Selon @compte_test, ses interventions de prévention des violences dans l’Eure, au centre de loisirs, ont sensibilisé des enfants.'), inst('Selon @compte_test, un auteur interroge les candidats à l’élection présidentielle sur le Pacte Citoyen de l’association.')].every((i) => i.etat === 'EN_ATTENTE_DESTINATION'));
  const lu = lireCouverture({ support: 'mixte', legende: { texte: 'Une légende.' }, visuels: { total: 2, lus: 2, textes: [{ rang: 2, texte: 'Nous demandons un contrôle annuel.' }] }, audio: { parole: true, methode: 'ecoute', complet: true, extraits: [{ debut: '00:12', texte: 'Il faut écouter les enfants dans les écoles.' }] } });
  verifie('LECTURE complète, partielle, inconnue', lu.couverture === 'COMPLETE' && lireCouverture({ support: 'carrousel', legende: { presente: false }, visuels: { total: 8, lus: 3 } }).manques.join() === '3 visuel(s) lu(s) sur 8' && lireCouverture({ support: 'video', legende: { texte: 'x' } }).manques.join() === 'son non écouté' && lireCouverture({ support: 'video', legende: { texte: 'x' }, audio: { parole: false } }).couverture === 'COMPLETE' && [undefined, null, 'x', [], { support: 'autre' }, { support: 'carrousel', visuels: { total: 2, lus: 5 } }].every((x) => lireCouverture(x).couverture === 'INCONNUE'));
  verifie('citation : origine donnée seulement si elle est retrouvée mot pour mot', origineCitation('Nous demandons un contrôle annuel', lu) === 'visuel 2' && origineCitation('il faut écouter les enfants', lu) === 'son à 00:12' && origineCitation('nous exigeons un contrôle annuel', lu) === null);
  const S2 = 'Selon @compte_test, l’association demande un contrôle des animateurs dans les écoles de Paris.'; const part = lireCouverture({ support: 'carrousel', legende: { texte: 'x' }, visuels: { total: 8, lus: 3 } });
  verifie('lecture PARTIELLE : jamais « prête », et le manque est dit dans le message', inst(S2).etat === 'PROPOSITION_PRETE' && inst(S2, { lecture: lu }).etat === 'PROPOSITION_PRETE' && inst(S2, { lecture: part }).etat === 'INTERVENTION_HUMAINE' && C.messageArbitrage(C.propositionsDe(inst(S2, { lecture: part }))[0]).includes('3 visuel(s) lu(s) sur 8'));
  verifie('SON : paroles relevées sans écoute complète attestée, ou sans mode de lecture ⇒ PARTIELLE', [{ parole: true, transcription: 'x y z' }, { parole: true, complet: true, transcription: 'x y z' }, { parole: true, complet: true, methode: 'ecoute' }, { parole: true, complet: 'oui', methode: 'ecoute', transcription: 'x' }].every((audio) => lireCouverture({ support: 'video', legende: { texte: 'x' }, audio }).couverture === 'PARTIELLE'));
  verifie('lecture INCONNUE : jamais « prête » ; contenu manquant NÉCESSAIRE (image, propos filmé) ⇒ aucun VALIDATE', (() => { const a = inst(S2, { lecture: undefined }), b = inst('Selon @compte_test, dans la vidéo, l’association demande un contrôle des animateurs dans les écoles de Paris.', { lecture: undefined }); return a.etat === 'INTERVENTION_HUMAINE' && C.messageArbitrage(C.propositionsDe(a)[0]).includes('n’a pas attesté') && b.etat === 'INTERVENTION_HUMAINE' && b.refus.length > 0 && C.propositionsDe(b).every((p) => !C.boutonsArbitrage(p).inline_keyboard[0].some((x) => /VALIDATE/.test(x.text))); })());
  const S3 = 'Selon @compte_test, l’association demande « un contrôle annuel » des animateurs pour prévenir les violences sexuelles sur enfants dans les écoles de Paris.';
  verifie('CITATION branchée : retrouvée mot pour mot ⇒ prête ; absente, ou rien de lu ⇒ aucun texte à valider', inst(S3, { lecture: lu }).etat === 'PROPOSITION_PRETE' && [inst(S3), inst(S3, { lecture: undefined }), inst(S3.replace('annuel', 'mensuel'), { lecture: lu })].every((i) => i.etat === 'INTERVENTION_HUMAINE' && i.refus.some((x) => /mot pour mot/.test(x))) && inst(S3, { original: 'Il faut un contrôle annuel, maintenant.' }).refus.length === 0);
  verifie('« vacances scolaires » n’est pas un lieu d’accueil ; vote relaté sans parole propre : motif exact', inst('Selon @compte_test, les vacances scolaires et les fêtes sont difficiles pour les victimes d’inceste ; l’association rappelle qu’elles n’ont aucune obligation.').etat === 'SANS_SUITE' && /suivi législatif/.test(inst('Selon @compte_test, le projet de loi relatif à la protection des enfants est définitivement adopté.').motif));
}

console.log('F. ACTIVATION, ARBITRAGE et CYCLE DE VIE (base simulée, atomicité comprise)');
function base(lignes) {
  const kv = new Map(), signaux = []; let ecritures = 0;
  const sql = async (s, ...v) => {
    const q = s.join('?').replace(/\s+/g, ' ').trim(); if (!/^select/.test(q)) ecritures++;
    if (/^select piste_id, emetteur/.test(q)) return lignes;
    if (/^select cle, valeur from discovery_etat/.test(q)) return [...kv].map(([cle, valeur]) => ({ cle, valeur }));
    if (/^insert into discovery_etat .*do nothing/.test(q)) { if (kv.has(v[0])) return []; kv.set(v[0], v[1]); return [{ cle: v[0] }]; }
    if (/^insert into discovery_etat .*where discovery_etat\.valeur like/.test(q)) { if (kv.has(v[0]) && !kv.get(v[0]).includes('"decision":"A_REVOIR"')) return []; kv.set(v[0], v[1]); return [{ cle: v[0] }]; }
    if (/^insert into discovery_etat/.test(q)) { kv.set(v[0], v[1]); return []; }
    if (/^update discovery_etat/.test(q)) { if (kv.get(v[1]) !== v[2]) return []; kv.set(v[1], v[0]); return [{ cle: v[1] }]; }
    if (/^delete from discovery_etat/.test(q)) { kv.delete(v[0]); return []; }
    if (/^insert into discovery_signaux/.test(q)) { signaux.push(v); return [{ cle: v[0] }]; }
    if (/^update pistes_a_qualifier set extrait = null where/.test(q)) { lignes.find((x) => x.piste_id === v[0]).extrait = null; return []; }
    if (/^update pistes_a_qualifier/.test(q)) { const l = lignes.find((x) => x.piste_id === v[1]); Object.assign(l, { envoyee_le: l.envoyee_le ?? 'now', extrait: null, message_id: v[0] }); return []; }
    throw new Error('requête inattendue : ' + q.slice(0, 90));
  };
  return { sql, kv, signaux, ecritures: () => ecritures };
}
const ACTIF = { mode: 'actif', depuis: '2026-12-01', stock_historique: false };
const j1 = '2026-12-30T09:00:00Z', j2 = '2026-12-31T09:00:00Z';
const monde = async (lignes, instr = [], o = {}) => { const b = base(lignes), msgs = []; for (const i of instr) await C.memoriserInstruction(b.sql, i); return { ...b, msgs, passe: (x = {}) => C.traiterContributions({ sql: b.sql, envoyer: async (t, k) => { msgs.push({ t, k }); return 1000 + msgs.length; }, rechercher: async () => presse, referentiel: ref, fiches, comptes: COMPTES, active: ACTIF, maintenant: j1, ...o, ...x }), clic: (action, cle, x = {}) => C.enregistrerDecisionContribution({ sql: b.sql, action, cle, comptes: COMPTES, active: ACTIF, maintenant: j1, ...x }) }; };
const cleDe = (m, n = 0) => m.k.inline_keyboard[n][0].callback_data.split(':')[3];

verifie('interrupteur : absent, illisible, mode inconnu ou « actif » sans date ⇒ INACTIF', [null, {}, { mode: 'oui' }, { mode: 'actif' }, { mode: 'actif', depuis: 'hier' }].every((x) => C.activation(x).mode === 'inactif'));
{
  const doc = chargerActivation(); verifie('interrupteur du dépôt lisible ; « actif » seulement avec une date et un GO nommé', C.MODES.includes(doc?.mode) && (!['actif', 'pilote'].includes(doc.mode) || (doc.go && ['actif', 'pilote', 'simulation'].includes(C.activation(doc).mode))), doc);
  const m = await monde([ligne(6), ligne(7, { extrait: t7, motif: 'AFFAIRE_POSSIBLE_HORS_CARTE' })], [i6]); const n0 = m.ecritures();
  const b = await m.passe({ active: { mode: 'simulation' }, rechercher: async () => { throw new Error('réseau appelé en simulation'); } });
  verifie('SIMULATION : bilan et messages calculés ; zéro écriture, zéro envoi, zéro réseau', b.a_envoyer === 1 && b.messages.length === 1 && m.ecritures() === n0 && m.msgs.length === 0, b);
  let leve = false; try { await C.lectureSeule(m.sql)`delete from discovery_etat where cle = ${'x'}`; } catch { leve = true; } verifie('client de simulation : toute écriture est refusée', leve);
  verifie('hors activation, un clic sur une contribution ne décide rien', (await m.clic('VALIDATE', b.propositions[0].cle, { active: { mode: 'simulation' } })).issue === 'introuvable');
}
{
  // PILOTE : vrais messages pour les seules références nommées et rédigées ; le reste comme en simulation.
  const l6 = ligne(6, { envoyee_le: 'x', decouvert_le: '2026-11-20' }), l8 = ligne(8, { extrait: s8 }), l7 = ligne(7, { extrait: t7, motif: 'AFFAIRE_POSSIBLE_HORS_CARTE' }); const r6 = C.refDe(l6.piste_id);
  const P0 = { mode: 'pilote', refs: [r6], jusqu_au: '2027-01-15', go: 'test' }, PIL = C.activation(P0, '2026-12-30');
  verifie('PILOTE mal formé, vide, trop large ou échu ⇒ simulation', PIL.mode === 'pilote' && [{ refs: [] }, { refs: 'x' }, { refs: ['zz'] }, { refs: Array.from({ length: 6 }, (_, n) => 'aaaaaaa' + n) }, { jusqu_au: null }, { jusqu_au: '2026-12-29' }].every((x) => C.activation({ ...P0, ...x }, '2026-12-30').mode === 'simulation'));
  verifie('PILOTE : la collecte se comporte comme en simulation', C.modeCollecte(PIL) === 'simulation' && C.modeCollecte({ mode: 'actif' }) === 'actif' && PIL.reprise_depuis === undefined);
  const DITE = { couverture: 'COMPLETE' }, red = [{ ...i6, lecture: DITE, instruite_le: '2026-12-30' }, { ...i8, lecture: DITE, instruite_le: '2026-12-30' }]; const m = await monde([l6, l7, l8], [], { redigees: red, active: PIL, rechercher: async () => { throw new Error('recherche pendant le pilote'); } });
  const b = await m.passe(); const cle = cleDe(m.msgs[0]);
  verifie('PILOTE : seule la référence nommée part ; Discovery, les autres pistes et leurs extraits sont intacts', b.envoyees === 1 && b.hors_pilote === 2 && m.signaux.length === 0 && l7.extrait === t7 && l8.extrait === s8 && l8.envoyee_le == null && ![...m.kv.keys()].some((k) => /instruction/.test(k)), b);
  const sansRedaction = await monde([l8], [], { active: { ...PIL, refs: [C.refDe(l8.piste_id)] } }); const v = await sansRedaction.passe();
  verifie('PILOTE : référence sans texte rédigé et relu ⇒ rien n’est envoyé, dit au journal', v.envoyees === 0 && v.refs_introuvables.length === 1, v);
  verifie('PILOTE : clic refusé pour une référence hors liste ou une fois le pilote échu', (await m.clic('VALIDATE', cle, { active: { ...PIL, refs: ['aaaaaaaa'] } })).issue === 'introuvable' && (await m.clic('VALIDATE', cle, { active: C.activation(P0, '2027-01-16') })).issue === 'introuvable');
  verifie('PILOTE : REVIEW puis VALIDATE corrigé, second clic sans effet, texte retenu à intégrer', await (async () => { const x = { active: PIL, redigees: red }; const op = (await m.clic('REVIEW', cle, x)).message.boutons.inline_keyboard.flat(); const n = await m.clic('VALIDATE', op.find((o) => o.text.includes('Position de l’acteur')).callback_data.split(':')[3], x); const nv = cleDe({ k: n.message.boutons }); return (await m.clic('VALIDATE', nv, x)).issue === 'enregistree' && (await m.clic('VALIDATE', nv, x)).issue === 'double_clic' && (await C.aIntegrer(m.sql)).map((y) => y.cle).join() === nv; })());
  verifie('PILOTE puis ACTIF : la décision tient, rien n’est renvoyé', (await m.passe({ active: ACTIF, maintenant: j2, rechercher: async () => [], redigees: red.slice(0, 1) })).propositions.every((p) => p.ref !== r6 || m.msgs.length >= 1) && m.msgs.filter((x) => x.t.includes('<code>' + r6)).length === 1, m.msgs.length);
  {
    // Le champ « identite_verifiee » d'une instruction rédigée n'est jamais cru : le référentiel des comptes fait foi, à l'envoi ET au clic.
    const revoque = new Map([['compte_test', { identite_verifiee: false }]]), n = await monde([ligne(6)], [], { redigees: red.slice(0, 1), active: PIL, comptes: revoque }), bn = await n.passe();
    verifie('IDENTITÉ : instruction rédigée, compte non authentifié ⇒ rien d’envoyé, retenue dite au journal', bn.envoyees === 0 && n.msgs.length === 0 && bn.refs_bloquees.join() === r6 + ' EN_ATTENTE_IDENTITE', bn);
    const q = await monde([ligne(6)], [], { redigees: red.slice(0, 1), active: PIL }); await q.passe(); const k = cleDe(q.msgs[0]);
    verifie('IDENTITÉ : compte révoqué après l’envoi ⇒ VALIDATE refusé, aucune décision ; REJECT reste possible', (await q.clic('VALIDATE', k, { active: PIL, comptes: revoque })).issue === 'obsolete' && (await q.clic('VALIDATE', k, { active: PIL, comptes: null })).issue === 'obsolete' && (await C.aIntegrer(q.sql)).length === 0 && (await q.clic('REJECT', k, { active: PIL, comptes: revoque })).issue === 'enregistree');
    const P1 = { ...red[0], contenu: { ...i6.contenu, qualification: 'CONFIRME', sources: [{ media: 'Média test', url: 'https://www.exemple-presse.fr/z', publie_le: '2026-12-18', nature: 'independante' }] } };
    verifie('PRESSE SEULE : le contenu ne dépend d’aucun compte ; un compte non établi ajouté en source le bloque', C.controlerRedigee(P1, revoque).etat === 'PROPOSITION_PRETE' && C.controlerRedigee({ ...P1, contenu: { ...P1.contenu, sources: [...P1.contenu.sources, { media: 'Instagram — X', url: 'https://www.instagram.com/p/X/', nature: 'acteur' }] } }, revoque).etat === 'EN_ATTENTE_IDENTITE');
    verifie('LECTURE d’une instruction rédigée : à attester, ou à déclarer non nécessaire avec un motif ; citation : avec son origine', C.controlerRedigee({ ...i6 }, COMPTES).etat === 'INTERVENTION_HUMAINE' && C.controlerRedigee({ ...i6, lecture: { couverture: 'PARTIELLE', necessaire: false } }, COMPTES).etat === 'INTERVENTION_HUMAINE' && C.controlerRedigee({ ...i6, lecture: { couverture: 'PARTIELLE', necessaire: false, motif: 'légende seule reprise' } }, COMPTES).etat === 'PROPOSITION_PRETE' && C.controlerRedigee({ ...red[0], contenu: { ...i6.contenu, texte: i6.contenu.texte + ' Elle parle d’une « fenêtre à saisir ».' } }, COMPTES).etat === 'INTERVENTION_HUMAINE');
    const at = ligne(5, { extrait: 'Selon @compte_test, l’association demande un contrôle des animateurs dans les écoles de Paris.' }); const w = await monde([at], [], { comptes: null }); const w1 = await w.passe();
    verifie('IDENTITÉ établie plus tard : l’extrait a été conservé, la contribution repart avec le nom de l’acteur', w1.envoyees === 0 && w1.par_etat.EN_ATTENTE_IDENTITE === 1 && at.extrait && (await w.passe({ comptes: COMPTES, maintenant: j2 })).envoyees === 1 && /Mouv['’]Enfants/.test(w.msgs[0].t), w1);
  }
  let vues = null; await envoyerPistes({ sql: async (s) => (/^select/.test(s.join('').trim()) ? [{ piste_id: r6 + 'suite', motif: 'APPEL_A_TEMOINS', destination: 'THEMATIQUE', url: 'https://www.instagram.com/p/A/', emetteur: '@a', extrait: 'x' }] : []), envoyer: async (t) => { vues = t; return 1; }, exclues: [r6] });
  verifie('PILOTE : l’ancien envoi groupé n’emporte pas une référence du pilote', vues === null);
}
{
  // REPRISE à l'activation : ce que la simulation n'a pas retenu reste traitable ensuite.
  const L = (d) => ({ fetch_status: 'OK', resolution_method: 'sources-suivies/MUSE:' + d }); const mem = new Map([['a', L('POSITION_GENERALE')], ['b', L('PISTE_A_QUALIFIER')], ['c', L('PROPOSITION_ENRICHISSEMENT')], ['d', L('ECARTE_TEMOIGNAGE')], ['e', { fetch_status: 'ECHEC', resolution_method: 'x/MUSE:POSITION_GENERALE' }]]);
  verifie('REPRISE : seules les positions écartées et les pistes sont relisibles ; paroles et témoignages écartés, jamais', ['a', 'b'].every((k) => relisible(mem.get(k))) && ['c', 'd', 'e'].every((k) => !relisible(mem.get(k))) && !relisible(null));
  const url = 'https://www.instagram.com/p/REPRISE1/'; let veilles = 0; const pr = portsReprise({ connu: () => true, signalerVeille: async () => { veilles++; return 'injecte'; } }, { get: () => L('POSITION_GENERALE') });
  verifie('REPRISE : relue une fois, puis connue ; jamais une seconde remise à la veille', pr.connu(url) === false && pr.connu(url) === true && (await pr.signalerVeille({ url })) === 'deja_signale' && veilles === 0 && (await pr.signalerVeille({ url: 'https://autre' })) === 'injecte');
  const vieux = () => [ligne(6, { decouvert_le: '2026-11-20', envoyee_le: 'x' })]; const REP = C.activation({ mode: 'actif', depuis: '2027-01-05', reprise_depuis: '2026-12-11' });
  verifie('REPRISE : une piste antérieure relue est proposée ; sans reprise, elle reste comptée au rapport', (await (await monde(vieux(), [i6], { active: REP })).passe()).envoyees === 1 && (await (await monde(vieux(), [i6], { active: { ...REP, reprise_depuis: undefined } })).passe()).envoyees === 0 && (await (await monde(vieux(), [], { active: REP })).passe()).hors_activation === 1);
  const T = (curseur, jusqua = '2027-02-20') => trancheReprise({ depuis: '2026-12-11', curseur, jusqua }); let c = null, tours = 0; const vusJ = []; for (let t; (t = T(c)); c = t.suite) { vusJ.push(...t.jours); tours++; }
  verifie('REPRISE par tranches : activation 72 jours plus tard, aucun jour perdu ni relu deux fois, sept jours au plus par passage', vusJ.length === 72 && new Set(vusJ).size === 72 && vusJ[0] === '2026-12-11' && vusJ.at(-1) === '2027-02-20' && tours === 11 && c === 'termine' && T('termine') === null && T(null, '2026-12-10') === null);
  verifie('REPRISE : une publication hors de la tranche n’est pas rouverte', portsReprise({ connu: () => true }, { get: () => L('POSITION_GENERALE') }, new Set(['autre'])).connu(url) === true);
  verifie('STOCK : préservé dans tous les modes, sans rien traiter ; jour manquant signalé', C.activation({ mode: 'simulation', stock_depuis: '2026-12-11' }).stock_depuis === '2026-12-11' && C.activation({ mode: 'pilote', refs: ['aaaaaaaa'], jusqu_au: '2099-01-01', stock_depuis: '2026-12-11' }).stock_depuis === '2026-12-11' && etatStock({ depuis: '2026-12-11', jusqua: '2026-12-13', fichiers: ['2026-12-11.md', '2026-12-13.md', 'README.md'] }).manquants.join() === '2026-12-12');
  verifie('RELECTURE : une instruction déjà en mémoire n’est jamais écrasée', await (async () => { const m = await monde([ligne(6)], [{ ...i6, etat: 'EN_ATTENTE_DESTINATION' }]); await C.memoriserSiAbsente(m.sql, i6); return JSON.parse(m.kv.get('contribution:instruction:' + i6.ref)).etat === 'EN_ATTENTE_DESTINATION'; })());
  verifie('REPRISE : sans effet hors du mode actif', C.activation({ mode: 'simulation', reprise_depuis: '2026-12-11' }).reprise_depuis === undefined);
}
{
  const m = await monde([ligne(1, { decouvert_le: '2026-11-20', extrait: s6 }), ligne(2, { decouvert_le: '2026-11-20', envoyee_le: 'x' })]); const b = await m.passe();
  verifie('STOCK HISTORIQUE : compté au rapport, jamais traité à l’activation', b.hors_activation === 2 && b.envoyees === 0 && m.msgs.length === 0, b);
}
{
  const l6 = ligne(6), l7 = ligne(7, { motif: 'AFFAIRE_POSSIBLE_HORS_CARTE', extrait: t7 }), l9 = ligne(9, { extrait: 'Texte sans objet éditorial connu, une pensée du jour.' });
  const m = await monde([l6, l7, l9], [i6]); const b = await m.passe(); const msg = m.msgs[0], cle = cleDe(msg);
  verifie('un passage : une proposition envoyée ; Discovery avance ; le hors-sujet ne sollicite personne', b.envoyees === 1 && b.transmis_discovery === 1 && b.par_etat.SANS_SUITE === 1, b);
  verifie('titre de presse transmis à la file de Discovery ; aucun texte de la contribution', m.signaux[0][1] === presse[0].titre && !JSON.stringify(m.signaux).includes('Villefictive'));
  const cb = msg.k.inline_keyboard.flat(); verifie('boutons VALIDATE, REVIEW, REJECT — acceptés par le Worker EN SERVICE et par le décodeur', cb.length === 3 && ['VALIDATE', 'REVIEW', 'REJECT'].every((x, n) => cb[n].text.includes(x)) && cb.every((x) => DATA_RE.test(x.callback_data) && decoderCallback(x.callback_data)?.type === 'NC'), cb);
  const T = msg.t; verifie('message : destination cliquable et section, acteur, catégorie, qualification, texte EXACT, source cliquable, « pas par ce clic »', /sousnosyeux\.org\/articles\/loi-/.test(T) && T.includes(C.destinationsDe(i6)[0].section.titre) && /Acteur/.test(T) && /Annoncé/.test(T) && T.includes(i6.contenu.titre) && T.includes(i6.contenu.texte.slice(0, 120).replace(/"/g, '&quot;')) && T.includes('href="' + l6.url) && /pas par ce clic/.test(T), T);
  verifie('passage suivant : aucun rappel, aucun doublon', (await m.passe({ maintenant: j2 })).envoyees === 0 && m.msgs.length === 1);
  const [a, c] = await Promise.all([m.clic('VALIDATE', cle), m.clic('REJECT', cle)]);
  verifie('DEUX CLICS SIMULTANÉS : un seul gagne', [a.issue, c.issue].sort().join() === 'double_clic,enregistree', [a.issue, c.issue]);
  verifie('double clic ensuite : sans effet ; clé inconnue ou malformée : introuvable', (await m.clic('VALIDATE', cle)).issue === 'double_clic' && (await m.clic('VALIDATE', 'ffffffff')).issue === 'introuvable' && (await m.clic('VALIDATE', "x' or 1=1")).issue === 'introuvable');
  verifie('VALIDATE ne publie rien : seule trace, une décision à porter dans une PR', (await C.aIntegrer(m.sql)).length <= 1 && ![...m.kv.keys()].some((k) => !k.startsWith('contribution:')));
}
{
  // REVIEW : la correction produit une nouvelle proposition ; l'ancienne devient obsolète.
  const m = await monde([ligne(6)], [i6]); await m.passe(); const cle = cleDe(m.msgs[0]); const r = await m.clic('REVIEW', cle); const op = r.message.boutons.inline_keyboard.flat();
  verifie('REVIEW : corrections proposées (destination, qualification, texte), boutons valides', r.issue === 'revue' && op.length >= 3 && op.every((x) => DATA_RE.test(x.callback_data) && Buffer.byteLength(x.callback_data) <= 64), op);
  const q = op.find((x) => x.text.includes('Position de l’acteur')).callback_data.split(':')[3]; const n = await m.clic('VALIDATE', q); const nouvelle = cleDe({ k: n.message.boutons });
  verifie('REVIEW › requalifier : NOUVELLE proposition, autre clé, message à jour', n.issue === 'corrigee' && nouvelle !== cle && /Position de l’acteur/.test(n.message.texte), n);
  verifie('ancienne version : clic refusé (obsolète), aucune décision', (await m.clic('VALIDATE', cle)).issue === 'obsolete');
  verifie('INTERRUPTION entre correction et envoi : renvoyée au passage suivant, une seule fois', (await m.passe({ maintenant: j2 })).envoyees === 1 && (await m.passe({ maintenant: '2027-01-01T09:00:00Z' })).envoyees === 0 && cleDe(m.msgs.at(-1)) === nouvelle, m.msgs.length);
  verifie('la version corrigée est décidable, et c’est ELLE qui sera intégrée', (await m.clic('VALIDATE', nouvelle)).issue === 'enregistree' && (await C.aIntegrer(m.sql)).map((x) => [x.cle, x.contenu.qualification]).join() === nouvelle + ',POSITION');
  const d = await monde([ligne(8)], [{ ...i6, ref: C.refDe(ligne(8).piste_id), url: ligne(8).url, rattachements: [...i6.rattachements, { ...i6.rattachements[0], objet: 'page:paris', url: '/territoires/paris/', titre: 'Paris', statut: 'SUGGERE' }] }]); await d.passe();
  const od = (await d.clic('REVIEW', cleDe(d.msgs[0]))).message.boutons.inline_keyboard.flat(); const dest = await d.clic('VALIDATE', od.find((x) => /📍 Paris/.test(x.text)).callback_data.split(':')[3]);
  verifie('REVIEW › changer de destination : même texte, nouvelle destination', dest.issue === 'corrigee' && /territoires\/paris/.test(dest.message.texte));
  const l = await monde([ligne(6)], [i6]); await l.passe(); const ol = (await l.clic('REVIEW', cleDe(l.msgs[0]))).message.boutons.inline_keyboard.flat();
  await l.clic('VALIDATE', ol.find((x) => /Autre correction/.test(x.text)).callback_data.split(':')[3]); const b = await l.passe({ maintenant: j2 });
  verifie('REVIEW › correction libre : inscrite « correction demandée », visible au rapport, rien de renvoyé', b.par_etat.A_CORRIGER === 1 && b.envoyees === 0, b.par_etat);
}
{
  const r = await monde([ligne(6)], [i6]); await r.passe(); await r.clic('REJECT', cleDe(r.msgs[0])); await C.memoriserInstruction(r.sql, { ...i6, contenu: { ...i6.contenu, titre: 'Autre titre' } });
  verifie('REFUSÉE : jamais reproposée par la machine, même si le relevé change', (await r.passe({ maintenant: j2 })).envoyees === 0);
  let leve = false; const f = await monde([ligne(6)], [i6]); try { await f.passe({ envoyer: async () => { throw new Error('Telegram'); } }); } catch { leve = true; }
  verifie('ÉCHEC d’envoi : l’erreur remonte, rien n’est marqué, repris au passage suivant', leve && ![...f.kv.keys()].some((k) => k.startsWith('contribution:envoi:')) && (await f.passe()).envoyees === 1);
  const c = await monde([ligne(6)], [i6]); const [x, y] = await Promise.all([c.passe(), c.passe()]);
  verifie('DEUX PASSAGES simultanés : un seul message', x.envoyees + y.envoyees === 1 && c.msgs.length === 1, [x.envoyees, y.envoyees]);
  const k = await monde([ligne(6)], [i6]); const pr = C.propositionsDe(i6)[0]; k.kv.set('contribution:envoi:' + pr.cle, JSON.stringify({ etat: 'reserve', le: '2026-12-29' }));
  verifie('passage INTERROMPU après réservation : repris le lendemain', (await k.passe()).envoyees === 1);
}
{
  // Plusieurs relais du même événement, plusieurs destinations, évolution d'une entrée publiée.
  const evt = (n, o) => ({ ...i6, ref: C.refDe(ligne(n).piste_id), url: ligne(n).url, contenu: { ...i6.contenu, titre: 'Appel à un rassemblement du 18 décembre 2026', categorie: 'MOBILISATION', evenement_le: '2026-12-18', texte: 'Selon un compte, un rassemblement contre les violences est annoncé le 18 décembre 2026 à Paris.', sources: [{ media: 'Compte ' + n, url: ligne(n).url, publie_le: '2026-12-14', nature: 'acteur', compte: 'compte_test' }] }, ...o });
  const g = C.regrouper([evt(3), evt(4)]); verifie('même événement, deux relais : UNE contribution, deux sources, le second « traité »', g.filter((x) => x.etat === 'TRAITEE').length === 1 && g.find((x) => x.doublons)?.contenu.sources.length === 2);
  const k1 = C.propositionsDe(C.regrouper([evt(3)])[0])[0].cle, k2 = C.propositionsDe(g.find((x) => x.doublons))[0].cle; verifie('un relais de plus ne crée pas de nouvelle version (aucun second message)', k1 === k2);
  const conf = C.confirmer(evt(3).contenu, { media: 'Média test', url: 'https://www.exemple-presse.fr/c', publie_le: '2026-12-19' });
  verifie('ANNONCE puis CONFIRMATION : même entrée requalifiée, nouvelle version à arbitrer', conf.qualification === 'CONFIRME' && P.defautsContenu(conf).length === 0 && C.cleProposition(conf, C.destinationsDe(i6)[0]) !== k1);
  const deux = evt(5, { rattachements: [i6.rattachements[0], { ...i6.rattachements[0], objet: 'fiche:FR-2026-0151', url: '/affaires/fr-2026-0151/', titre: 'Fiche', section: { id: 'actions-publiques', titre: P.TITRE_SECTION }, elements: [{ dimension: 'affaire', valeur: 'x', force: 'VERIFIABLE' }] }] });
  const m = await monde([ligne(5)], [deux]); await m.passe(); await m.clic('VALIDATE', cleDe(m.msgs[0])); await m.clic('REJECT', cleDe(m.msgs[1]));
  verifie('DEUX DESTINATIONS : deux propositions, arbitrées séparément', m.msgs.length === 2 && /destination 1\/2/.test(m.msgs[0].t) && (await C.aIntegrer(m.sql)).length === 1);
  const pub = P.ajouterAuMagasin({ contributions: [] }, { cle: k1, ref: C.refDe(ligne(3).piste_id), contenu: evt(3).contenu, objet: 'page:paris', valide_le: '2026-12-20' });
  const enPage = (contenu) => evt(3, { contenu, rattachements: [{ ...i6.rattachements[0], objet: 'page:paris', url: '/territoires/paris/', titre: 'Paris' }] });
  const v = await monde([ligne(3)], [enPage(evt(3).contenu)]); verifie('déjà publiée à l’identique : aucune proposition', (await v.passe({ publiees: pub })).envoyees === 0);
  const w = await monde([ligne(3)], [enPage(conf)]); await w.passe({ publiees: pub }); verifie('déjà publiée et qui ÉVOLUE : message « aujourd’hui / deviendrait »', /Aujourd’hui sur le site/.test(w.msgs[0]?.t ?? '') && /Deviendrait/.test(w.msgs[0].t));
}
{
  const a1 = ligne(3, { envoyee_le: 'x', decouvert_le: '2026-11-01' }), a2 = ligne(4, { envoyee_le: 'x', decouvert_le: '2026-11-01' });
  const red = { ...i6, lecture: { couverture: 'COMPLETE' }, ref: C.refDe(a1.piste_id), instruite_le: '2026-12-30', doublons: [C.refDe(a2.piste_id)] }; const m = await monde([a1, a2], [], { redigees: [red, { ...red, ref: C.refDe(a2.piste_id), doublons: [], etat: 'TRAITEE' }] });
  await m.passe(); await m.passe({ maintenant: j2 }); verifie('stock ancien + instruction RÉDIGÉE : arbitrage rouvert une fois, doublon regroupé', m.msgs.length === 1, m.msgs.length);
  const lente = { ...i7, etat: 'DISCOVERY_EN_COURS', instruite_le: '2026-12-01' }; verifie('Discovery sans décision après le délai ⇒ revient à l’éditeur', C.aJour(lente, '2026-12-10').etat === 'DISCOVERY_EN_COURS' && C.aJour(lente, '2026-12-22').etat === 'INTERVENTION_HUMAINE');
  const long = C.messageArbitrage({ ...C.propositionsDe(i6)[0], contenu: { ...i6.contenu, texte: 'é<&"'.repeat(220), precisions: ['x'.repeat(600)] }, incertitudes: Array.from({ length: 9 }, () => 'y<&'.repeat(80)) }, { avant: { ...i6.contenu, texte: 'z&'.repeat(440) } });
  verifie('LIMITES TELEGRAM : message le plus long ≤ 4096, balises équilibrées', long.length <= 4096 && ['b', 'i', 'blockquote', 'code'].every((x) => long.split('<' + x + '>').length === long.split('</' + x + '>').length), long.length);
}
{
  // Rapport : chaque publication reçue figure dans exactement un état.
  const L = [ligne(6), ligne(7, { motif: 'AFFAIRE_POSSIBLE_HORS_CARTE', extrait: t7 }), ligne(8), ligne(2, { envoyee_le: 'x' })]; const m = await monde(L, [i6, i8]); await m.passe(); await m.clic('VALIDATE', cleDe(m.msgs[0]));
  const R = C.indicateurs({ lignes: L, memoire: await C.chargerMemoire(m.sql), aujourdhui: '2026-12-30' });
  verifie('INDICATEURS : reçues, qualifiées, en attente, Discovery, propositions, validées, restant et ancienneté', R.recues === 4 && R.etats.length === 4 && R.qualifiees === 2 && R.attente_destination === 1 && R.discovery === 1 && R.propositions === 1 && R.validees === 1 && R.restant === 4 && R.restant_age_max === 2, R);
}

console.log('G. MAGASIN COMMUN, SITE et ARTICLES');
const k6 = C.propositionsDe(i6)[0], mk = (o = {}) => P.ajouterAuMagasin({ contributions: [] }, { cle: k6.cle, ref: k6.ref, contenu: i6.contenu, objet: 'page:paris', valide_le: '2026-12-30', ...o });
verifie('magasin du dépôt conforme (barrière du build)', P.defautsMagasin(chargerMagasin()).length === 0, P.defautsMagasin(chargerMagasin()));
{
  const a = mk(), b = P.ajouterAuMagasin(a, { cle: 'abcdef01', ref: k6.ref, contenu: i6.contenu, objet: 'fiche:FR-2026-0151', valide_le: '2026-12-31' });
  verifie('une contribution, deux contenus : UNE entrée, deux destinations', b.contributions.length === 1 && b.contributions[0].destinations.length === 2 && P.pourDestination(b, 'fiche:FR-2026-0151').length === 1);
  let leve = false; try { P.ajouterAuMagasin(b, { cle: 'abcdef02', ref: k6.ref, contenu: { ...i6.contenu, titre: 'Autre' }, objet: 'page:paris', valide_le: '2026-12-31' }); } catch { leve = true; }
  verifie('une correction validée pour une seule destination ne change pas l’autre en silence', leve);
  const r = P.retirerDuMagasin(b, { id: k6.ref, motif: 'source supprimée', le: '2026-12-31' }); verifie('RETRAIT : plus servie nulle part, trace et motif conservés', P.pourDestination(r, 'page:paris').length === 0 && P.pourDestination(r, 'fiche:FR-2026-0151').length === 0 && P.defautsMagasin(r).length === 0);
  verifie('« à valider » jamais servi hors aperçu', P.pourDestination(mk({ statut: 'a_valider' }), 'page:paris').length === 0 && P.pourDestination(mk({ statut: 'a_valider' }), 'page:paris', { apercu: true }).length === 1);
  verifie('« délibération » n’est pas le journal exclu ; « Libération » reste refusé', P.defautsContenu({ ...i6.contenu, texte: i6.contenu.texte + ' Selon la délibération du conseil.' }).length === 0 && ['Libération', 'liberation'].every((media) => P.defautsContenu({ ...i6.contenu, sources: [{ media, url: 'https://x.fr/a' }] }).includes('média exclu')));
  verifie('garde du build : nombre d’enfants, média exclu, « confirmé » sans source indépendante, http ⇒ refusés', [{ texte: i6.contenu.texte + ' Cela concerne 12 enfants.' }, { sources: [{ media: 'Mediapart', url: 'https://x.fr/a' }] }, { qualification: 'CONFIRME' }, { sources: [{ media: 'X', url: 'http://x.fr' }] }].every((x) => P.defautsContenu({ ...i6.contenu, ...x }).length > 0));
}
{
  const paris = A.lire('data/pages-editoriales/paris.json'); const e = (nom, o = {}) => ({ ...i6.contenu, id: 'aaaaaaaa', acteur: { nom }, destination: { statut: 'publie' }, ...o });
  verifie('page Paris : rubriques EXISTANTES seulement (élu ⇒ interventions ; collectif présenté ⇒ ses actions ; autre ⇒ courte liste)', (() => { const x = P.enrichirPage(paris, [e(paris.debats.personnes[0].nom, { sources: [{ media: 'a', url: 'https://t.fr/1' }] }), e('Un collectif inconnu', { sources: [{ media: 'b', url: 'https://t.fr/2' }] })]); return Object.keys(x).join() === Object.keys(paris).join() && x.debats.personnes[0].interventions.length === paris.debats.personnes[0].interventions.length + 1 && x.collectifs.autres_actions.length === 1; })());
  verifie('source déjà dans la page : rien n’est ajouté ; sans contribution : page inchangée (même objet)', (() => { const u = /https:\/\/[^"]+/.exec(JSON.stringify(paris.debats))[0]; return !P.enrichirPage(paris, [e('X', { sources: [{ media: 'a', url: u }] })]).collectifs.autres_actions && P.enrichirPage(paris, []) === paris; })());
  verifie('réserves (« précisions ») affichées partout où le texte l’est ; acteur et date présents dans la courte liste', (() => { const x = P.enrichirPage(paris, [e('Un collectif inconnu', { precisions: ['Réserve témoin.'], sources: [{ media: 'b', url: 'https://t.fr/2' }] })]).collectifs.autres_actions[0]; return x.texte.endsWith('Réserve témoin.') && x.acteur && x.date && P.enrichirGroupes([], [e('X', { precisions: ['Réserve témoin.'] })])[0].items[0].texte.endsWith('Réserve témoin.'); })());
  verifie('dossier : la position d’un élu rejoint les « prises de position », pas le plan d’action de la Ville', (() => { const g = P.enrichirGroupes([{ titre: 'Plan d’action et réformes de la Ville', items: [] }, { titre: 'Autres prises de position publiques', items: [] }], [e('Élu', { categorie: 'REPONSE_INSTITUTIONNELLE', qualification: 'POSITION' })]); return g[0].items.length === 0 && g[1].items.length === 1; })());
  const g0 = [{ titre: 'Familles et associations', items: [] }]; verifie('hub : rejoint le groupe existant', P.enrichirGroupes(g0, [e('X')]).length === 1 && P.enrichirGroupes(g0, [e('X')])[0].items.length === 1 && P.enrichirGroupes(g0, []) === g0);
}
{
  const a = A.lire('data/articles-publies.json').find((x) => LOI.endsWith(x.slug)); const servie = A.lireTexte('docs/editorial/publies/' + a.slug + '/' + a.empreinte_go + '.md').replace(/\r\n/g, '\n');
  const sec = C.destinationsDe(i6)[0].section.titre; const v = sceller(P.insererDansArticle(P.versionSuivante(servie, { jour: '2026-12-30', servie: a.empreinte_go }), { section: sec, contenu: i6.contenu, jour: '2026-12-30' })).texte;
  const lA = servie.split('\n'), lB = v.split('\n'); const corpsA = lireBrouillon(servie).corps.split('\n'), corpsB = new Set(lireBrouillon(v).corps.split('\n'));
  verifie('ARTICLE : trois lignes ajoutées (réaction, historique, source), rien de retiré sauf la date de mise à jour', lB.length === lA.length + 3 && corpsA.filter((x) => !corpsB.has(x)).every((x) => /^\*Article mis à jour le/.test(x)), lB.length - lA.length);
  verifie('ARTICLE : nouvelle version NON PUBLIÉE, scellée, contrôles des brouillons tous passés ; exige son propre GO', lireBrouillon(v).empreinteCalculee !== a.empreinte_go && controlerBrouillon(v, { lireFichier: (f) => A.lireTexte(f) ?? null }).length === 0, controlerBrouillon(v, { lireFichier: (f) => A.lireTexte(f) ?? null }));
  let leve = false; try { P.insererDansArticle(servie, { section: 'Section inventée', contenu: i6.contenu, jour: '2026-12-30' }); } catch { leve = true; } verifie('section inexistante ⇒ échec, jamais un ajout ailleurs', leve);
}
{
  const f = (p) => readFileSync(join(RACINE, p), 'utf8'), fiche = f('web/src/components/FicheUnique.astro'), sec = f('web/src/components/ActionsPubliques.astro');
  verifie('FICHE : section seulement si alimentée, après faits, déroulé et suites judiciaires, avant les sources ; aucune branche par affaire', /\{actions\.length > 0 && <ActionsPubliques/.test(fiche) && fiche.indexOf('<ActionsPubliques') > fiche.indexOf('<ActeurTerrain') && !/FR-2026|POC-\d|instagram/i.test(sec));
  verifie('site : seul le statut « publie » est servi ; l’aperçu exige une variable de revue ; magasin non conforme ⇒ build arrêté', /SNY_APERCU_CONTRIBUTIONS === '1'/.test(f('web/src/lib/contributions.ts')) && /throw new Error/.test(f('web/src/lib/contributions.ts')));
  const wf = f('.github/workflows/sny-integrer-contributions.yml'); verifie('workflow d’intégration : manuel seulement, ouvre une PR, n’écrit ni en base ni sur Telegram', /^on:\n  workflow_dispatch:\n\npermissions/m.test(wf.replace(/\r\n/g, '\n')) && !/schedule|workflow_run|TELEGRAM|git push origin (?:HEAD:)?main/.test(wf) && /gh pr create/.test(wf));
  const redigees = chargerInstructions();
  verifie('instructions rédigées : référence unique, état connu, motif, date ; contenu conforme ; destinations au référentiel', new Set(redigees.map((x) => x.ref)).size === redigees.length && redigees.every((x) => /^[0-9a-f]{8}$/.test(x.ref) && C.ETATS[x.etat] && x.motif && /^\d{4}-\d{2}-\d{2}$/.test(x.instruite_le) && (!x.contenu || P.defautsContenu(x.contenu).length === 0) && (x.rattachements ?? []).every((r) => ref.objets.some((o) => o.id === r.objet && o.url === r.url) || /^fiche:/.test(r.objet))), redigees.filter((x) => x.contenu && P.defautsContenu(x.contenu).length).map((x) => [x.ref, P.defautsContenu(x.contenu)]));
  verifie('instructions rédigées : aucun nombre d’enfants, aucun média exclu ; chaque message tient', !/\d+\s+(?:enfants|élèves|victimes|mineurs)\b|Mediapart|Libération/i.test(JSON.stringify(redigees)) && redigees.flatMap((x) => C.propositionsDe({ ...x, url: 'https://www.instagram.com/p/TEST/' })).every((p) => C.messageArbitrage(p).length <= 4096));
  const tg = f('scripts/telegram-v0.mjs'); verifie('telegram : en mode actif, jamais les deux circuits d’envoi à la fois', /if \(active\.mode === 'actif'\) return b\.envoyees/.test(tg) && /if \(active\.mode === 'actif'\) return 0/.test(tg));
  verifie('le module n’écrit ni affaire, ni proposition d’affaire, ni événement, ni statut', !/insert into (?:cases|new_case_proposals|state_proposals|case_events)|update (?:cases|state_proposals|new_case_proposals)/i.test(f('scripts/lib/contributions.mjs')));
  const mi = f('scripts/lib/muse-inbox.mjs'); verifie('Muse : positions écartées par le tri examinées seulement si la filière est active', typeof traiterPublication === 'function' && /ports\.examinerContribution && ports\.ecrirePiste/.test(mi) && /return oui && mode === 'actif'/.test(f('scripts/maintenance-cycle.mjs')));
}

console.log(ko ? '\n❌ ' + ko + ' échec(s)' : '\n✅ Contributions éditoriales : tout est conforme');
process.exit(ko ? 1 : 0);
