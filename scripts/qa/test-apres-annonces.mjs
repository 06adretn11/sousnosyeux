// =====================================================================
// scripts/qa/test-apres-annonces.mjs — recette « Après les annonces » (mission du 23/12/2026).
//
// 20 cas de la mission + cas limites, sur une matière FICTIVE au format de data/pages-editoriales/paris.json (aucun nom réel de personne, aucune base,
// aucun navigateur, aucune publication) ; puis un essai à sec sur la matière RÉELLE (lecture seule) : chaque composition passe le contrôleur indépendant.
// Exception : la section V rend réellement les cartes (Chrome sans interface, local) quand un navigateur est présent — collisions entre blocs, secours et refus.
// Le circuit de fond est exercé de bout en bout avec des doubles (port, Telegram, Buffer, hébergement) : proposition, GO par réseau, recontrôle, envoi.
// =====================================================================
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { sujetsDepuisMatiere, qualifierSujet, composerSujet, verifierComposition, selectionnerDuJour, residu, PHRASES_FIXES, LIMITE_X, DELAIS_REPRISE_J, VALIDITE_MATIERE_J, HASHTAGS_PARENTS } from '../lib/apres-annonces.mjs';
import { proposerFond, publierFond, controlerCadenceFond, historiqueDe, boutonsFond, diffusionsFond, cleFond, PARE_FEU_FOND_PAR_JOUR, TYPE_FOND } from '../lib/relais-fond.mjs';
import { estJourDePause, pauseEntre, chargerPauses, NOTE_GO_PAUSE } from '../lib/pauses-sociales.mjs';
import { verifierCarte, htmlCarte, LIBELLES_FIXES } from '../lib/visuels-sny.mjs';
import { empreinteSpec, specVisuel, GABARIT_VISUEL, GABARIT_HISTORIQUE, rendreVisuel, trouverChrome } from '../lib/instagram-visuel.mjs';
import { poidsX } from '../lib/social-editorial.mjs';

let echecs = 0, total = 0;
const verifie = (nom, cond, detail = '') => { total++; if (cond) console.log(`  ✅ ${nom}`); else { echecs++; console.log(`  ❌ ${nom}${detail ? `\n     → ${String(detail).slice(0, 400)}` : ''}`); } };
const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const tousTextes = (c) => [c.textes.instagram, c.textes.facebook, c.textes.x, c.textes.facebook_commentaire].filter(Boolean);

// ---------------------------------------------------------------------
// MATIÈRE FICTIVE (même structure que la page Paris publiée). Sources libres ; une source « acces » est exclue.
// ---------------------------------------------------------------------
const TDB = { media: 'paris.fr — tableau de bord', publie_le: '2026-10-16', url: 'https://www.paris.fr/pages/tableau-de-bord-fictif' };
const U = (n) => `https://exemple.test/article-${n}`;
function matiere() {
  return {
    statut: 'publie', verifie_le: '2027-01-04',
    tableau: { themes: [
      { theme: 'Contrôle des structures', question: 'Combien de contrôles ont été menés depuis sa création ?',
        ville: { statut: 'fait_selon_ville', texte: 'Création d’un service de contrôle des écoles publiques parisiennes déclarée faite. Le tableau de bord ne donne pas de nombre de contrôles.', sources: [TDB], complements: [] }, retours: [] },
      { theme: 'Formation et effectifs', question: 'Qui remplace les animateurs pendant leur formation ?',
        ville: { statut: 'en_cours_selon_ville', texte: 'Formation de l’ensemble des animateurs aux violences faites aux enfants en cours.', sources: [{ ...TDB, publie_le: '2027-01-03' }], complements: [] }, retours: [] },
      { theme: 'Évaluation', question: 'Quand le bilan sera-t-il publié ?',
        ville: { statut: 'annonce', texte: 'Une évaluation externe du périscolaire est annoncée.', sources: [{ ...TDB, publie_le: '2026-11-02' }], complements: [] },
        retours: [{ acteur: 'Association fictive de parents', texte: 'L’association demande que les parents soient associés à l’évaluation.', sources: [{ media: 'Média fictif', publie_le: '2026-11-20', url: U('retour') }] }] },
    ] },
    suivi: { items: [
      { id: 'recrutement', theme: 'Formation et effectifs',
        proposition: { acteur: 'Association fictive de parents', date: '2026-09-01', texte: 'Demande des animateurs titulaires plutôt que des vacataires.', sources: [{ media: 'Média fictif', publie_le: '2026-09-01', url: U('demande') }] },
        suites: [{ nature: 'decision', date: '2027-01-04', acteur: 'Conseil de Paris', texte: 'Autorise le recrutement de 200 postes d’animateurs titulaires.', sources: [{ media: 'paris.fr — délibération', publie_le: '2027-01-04', url: U('deliberation') }] }],
        reste: 'Combien de postes sont pourvus ?' },
      { id: 'proposition-associative', theme: 'Information et restitution aux familles',
        proposition: { acteur: 'Association fictive de parents', date: '2026-10-01', texte: 'Propose qu’une réunion d’information soit organisée dans chaque école concernée.', sources: [{ media: 'Média fictif', publie_le: '2026-10-01', url: U('proposition') }] },
        suites: [{ nature: 'recommandation', date: '2026-11-15', acteur: 'Mission d’information', texte: 'Recommande d’informer les familles dans un délai court.', sources: [{ media: 'Rapport fictif', publie_le: '2026-11-15', url: U('rapport') }] }],
        reste: 'Qui organise cette information ?' },
    ] },
    cette_semaine: { items: [] },
    contacts: { titre: 'Contacts et orientation', items: [
      { libelle: 'Danger immédiat', valeurs: [{ texte: '17' }, { texte: '112' }], sources: [{ media: 'Service-Public.fr', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F33953' }] },
      { libelle: 'Enfant en danger', valeurs: [{ texte: '119' }], sources: [{ media: 'Allô 119', url: 'https://www.allo119.gouv.fr/' }] },
      { libelle: 'Ville de Paris — périscolaire municipal', valeurs: [{ texte: '01 00 00 00 00' }], sources: [{ media: 'paris.fr', publie_le: '2026-12-01', url: 'https://www.paris.fr/pages/contact-fictif' }] },
    ] },
  };
}
const J = '2027-01-05';
const sujetsDe = (m, j = J) => sujetsDepuisMatiere({ paris: m, aujourdhui: j });
const parId = (m, id, j = J) => sujetsDe(m, j).find((s) => s.id === id);
const comp = (s, ctx) => { const q = qualifierSujet(s, ctx); return { q, c: q.ok ? composerSujet(s, { ...ctx, qualification: q }) : null }; };
const ctl = (c, s) => verifierComposition(c, s);
const KO = (v) => v.controles.filter((x) => !x.ok).map((x) => `${x.nom} ${x.detail}`).join(' | ');

console.log('\n— Cas 1–2 : l’actualité judiciaire pure est conservée, hors du circuit de fond —');
{
  const s = sujetsDe(matiere());
  verifie('1. aucune fiche affaire n’entre dans la matière de fond (aucun sujet judiciaire, aucun case_id)', s.every((x) => ['tableau', 'suivi', 'parole', 'contacts'].includes(x.origine) && !x.case_id));
  const db = readFileSync(new URL('../lib/relais-social-db.mjs', import.meta.url), 'utf8');
  verifie('2. les GO d’actualité (X/Facebook et Instagram) excluent le fond : les deux circuits ne se mélangent jamais', /async propositionsAvecGo\(\)[^\n]*type_event <> 'fond'/.test(db) && /async propositionsInstagramAvecGo\(\)[^\n]*type_event <> 'fond'/.test(db));
  const n = specVisuel ? true : false;
  verifie('2b. la carte d’actualité (famille N, gabarit sny-v2) n’affiche aucune question ni tampon : un post judiciaire reste factuel', n && !/La question de SousNosYeux/.test(htmlCarte({ gabarit: 'sny-v2', famille: 'N', mise: 'portrait', theme: 'papier', kicker: 'Nouvelle affaire', titre: 'Paris 11e — école', chapo: 'Plainte (selon Média fictif)', pied: 'Fiche affaire SousNosYeux' })));
}

console.log('\n— Cas 3 : prise de parole publique —');
{
  const m = matiere();
  m.tableau.themes[2].retours[0].sources[0].url = U('parole');
  m.cette_semaine.items.push({ date: '2027-01-04', texte: 'Sur une radio, une représentante de l’association estime que « les contrôles restent trop rares » à Paris.', sources: [{ media: 'Radio fictive', publie_le: '2027-01-04', url: U('parole') }] });
  const s = sujetsDe(m).find((x) => x.origine === 'parole');
  const { q, c } = comp(s, { aujourdhui: J });
  verifie('3a. citation exacte, attribuée, famille F', q.ok && c.ok && c.cartes.portrait.famille === 'F' && c.textes.instagram.includes('Radio fictive'), q.motifs);
  verifie('3b. relecture humaine obligatoire signalée dans la présentation Telegram', s.revue_humaine && c.presentation.reserves.some((r) => /relecture humaine/.test(r)));
  verifie('3c. mention « propos attribués, non vérifiés par SousNosYeux »', c.textes.instagram.includes(PHRASES_FIXES.propos), c.textes.instagram);
  verifie('3d. contrôleur indépendant : conforme', ctl(c, s).ok, KO(ctl(c, s)));
}

console.log('\n— Cas 4 : service créé, déclaré fait, sans bilan chiffré —');
{
  const s = parId(matiere(), 'paris/tableau/controle-des-structures');
  const { q, c } = comp(s, { aujourdhui: J });
  verifie('4a. angle E (déclaré fait, résultat à documenter), tampon FAIT attribué à la Ville et daté', q.angle === 'E' && s.tampon?.terme === 'FAIT' && /selon la Ville de Paris · 16\.10\.2026/.test(s.tampon.attribution), JSON.stringify({ a: q.angle, t: s.tampon }));
  verifie('4b. la question concrète est posée (« Combien de contrôles… ? »)', c.textes.instagram.includes('Combien de contrôles ont été menés depuis sa création ?'));
  verifie('4c. contrôleur : conforme', ctl(c, s).ok, KO(ctl(c, s)));
  const mixte = matiere(); mixte.tableau.themes[0].ville.texte = 'Service déclaré fait ; contrôles en cours de déploiement.';
  verifie('4d. périmètre mixte (« fait » et « en cours ») ⇒ aucun tampon', !parId(mixte, 'paris/tableau/controle-des-structures').tampon);
  const autre = matiere(); autre.tableau.themes[0].ville.sources = [{ media: 'Média fictif', publie_le: '2026-10-16', url: U('x') }];
  verifie('4e. statut rapporté par un tiers (pas la Ville) ⇒ aucun tampon FAIT', !parId(autre, 'paris/tableau/controle-des-structures').tampon);
}

console.log('\n— Cas 5 : engagement suivi d’une réponse positive documentée —');
const avecBilan = () => { const m = matiere(); m.tableau.themes[0].ville.complements.push({ texte: 'La Ville indique avoir mené 36 contrôles inopinés depuis juillet.', sources: [{ media: 'paris.fr — communiqué', publie_le: '2027-01-04', url: U('bilan') }] }); return m; };
{
  const s = parId(avecBilan(), 'paris/tableau/controle-des-structures');
  const { q, c } = comp(s, { aujourdhui: J });
  verifie('5a. réponse documentée détectée (36 contrôles), angle F, type « nouvelle réponse documentée »', q.reponse?.valeur === '36' && q.angle === 'F' && q.type === 'reponse', JSON.stringify({ r: q.reponse?.valeur, a: q.angle, t: q.type }));
  verifie('5b. la réponse REMPLACE la question : « Combien de contrôles… ? » n’apparaît plus nulle part', !tousTextes(c).some((t) => t.includes('Combien de contrôles')));
  verifie('5c. la réponse est attribuée (média et date)', c.textes.instagram.includes('paris.fr — communiqué') && c.textes.instagram.includes('4 janvier 2027'));
  verifie('5d. contrôleur : conforme', ctl(c, s).ok, KO(ctl(c, s)));
  verifie('5e. carte B : le pied attribue le chiffre à SA source et à sa date (jamais au document d’origine)', c.cartes.portrait.famille === 'B' && c.cartes.portrait.pied === 'paris.fr — communiqué · 04.01.2027' && c.cartes.paysage.pied === 'paris.fr — communiqué · 04.01.2027', `${c.cartes.portrait.pied} / ${c.cartes.paysage.pied}`);
}

console.log('\n— Cas 6 : recrutement autorisé sans confirmation de postes pourvus —');
{
  const s = parId(matiere(), 'paris/suivi/recrutement');
  const { q, c } = comp(s, { aujourdhui: J });
  verifie('6a. angle D (budget/recrutement ≠ postes pourvus), type suivi d’engagement', q.angle === 'D' && q.type === 'suivi', JSON.stringify({ a: q.angle, t: q.type }));
  verifie('6b. question « Combien de postes sont pourvus ? » conservée (pas de réponse documentée)', !q.reponse && c.textes.instagram.includes('Combien de postes sont pourvus ?'));
  verifie('6c. jamais présenté comme fait : aucun tampon FAIT', !c.cartes.portrait.tampon && !tousTextes(c).some((t) => /\bFAIT\b/.test(t)));
  verifie('6d. contrôleur : conforme', ctl(c, s).ok, KO(ctl(c, s)));
  verifie('6e. X porte l’étape la plus récente (le déclencheur), jamais une étape plus ancienne seule', !c.textes.x || c.textes.x.includes('4 janvier 2027'), c.textes.x);
}

console.log('\n— Cas 7 : formation déclarée sans précision sur les remplaçants —');
{
  const s = parId(matiere(), 'paris/tableau/formation-et-effectifs');
  const { q, c } = comp(s, { aujourdhui: J });
  verifie('7a. angle A, tampon EN COURS (jamais FAIT)', q.angle === 'A' && s.tampon?.terme === 'EN COURS', JSON.stringify({ a: q.angle, t: s.tampon }));
  verifie('7b. question concrète sur les remplaçants posée', c.textes.instagram.includes('Qui remplace les animateurs pendant leur formation ?'));
  verifie('7c. contrôleur : conforme', ctl(c, s).ok, KO(ctl(c, s)));
}

console.log('\n— Cas 8 : proposition associative non adoptée —');
{
  const s = parId(matiere(), 'paris/suivi/proposition-associative');
  const { q, c } = comp(s, { aujourdhui: J });
  verifie('8a. angle B (recommandation, pas une décision) ; aucun tampon', q.angle === 'B' && !c.cartes.portrait.tampon, q.angle);
  verifie('8b. aucun mot d’adoption absent des sources (« adopté », « décidé », « mis en place »)', !tousTextes(c).some((t) => /adopt|décid|mis en place/i.test(t)));
  verifie('8c. contrôleur : conforme', ctl(c, s).ok, KO(ctl(c, s)));
}

console.log('\n— Cas 9–10 : absence d’information ; information présente dans une autre source —');
{
  const s9 = parId(matiere(), 'paris/tableau/controle-des-structures');
  const c9 = comp(s9, { aujourdhui: J }).c;
  verifie('9a. l’absence reste une absence : citée telle quelle, attribuée, jamais transformée en inaction', c9.textes.instagram.includes('Le tableau de bord ne donne pas de nombre de contrôles') && !tousTextes(c9).some((t) => /inaction|rien n.a été fait|aucun contrôle n|n.a rien fait/i.test(t)));
  verifie('9b. aucun mot hors segments et phrases fixes (résidu vide)', tousTextes(c9).every((t) => !residu(t, s9, comp(s9, { aujourdhui: J }).q)));
  const s10 = parId(avecBilan(), 'paris/tableau/controle-des-structures');
  const { q: q10, c: c10 } = comp(s10, { aujourdhui: J });
  verifie('10a. la phrase d’absence contredite par une autre source est retirée (la phrase seule : le reste du document demeure)', q10.contredites.length === 1 && !tousTextes(c10).some((t) => t.includes('ne donne pas de nombre de contrôles')) && c10.textes.instagram.includes('déclarée faite'), JSON.stringify(q10.contredites));
  verifie('10c. la carte n’affiche pas non plus la phrase retirée', !JSON.stringify(c10.cartes).includes('ne donne pas de nombre'));
  verifie('10b. la présentation Telegram le signale', c10.presentation.reserves.some((r) => /absence retirée/.test(r)));
}

console.log('\n— Cas 11–13 : question obsolète, reprise pertinente, reprise sans élément nouveau —');
{
  const m0 = matiere();
  const avant = parId(m0, 'paris/tableau/controle-des-structures', '2026-12-20');
  const hist = [{ sujet_id: avant.id, date: '2026-12-20', empreinte: avant.empreinte, question: 'Combien de contrôles ont été menés depuis sa création ?', angle: 'E', categorie: 'analyse' }];
  const s = parId(avecBilan(), avant.id);
  const { q, c } = comp(s, { aujourdhui: J, historique: hist });
  verifie('11a. question devenue obsolète (réponse publiée depuis) : signalée, et absente des textes', q.reprise?.obsolete === hist[0].question && !tousTextes(c).some((t) => t.includes(hist[0].question)), JSON.stringify(q.reprise));
  verifie('12a. reprise pertinente : élément nouveau daté APRÈS la publication précédente ⇒ type reprise, « Mise à jour de notre publication du 20 décembre 2026 »', q.type === 'reprise' && c.textes.instagram.includes('Mise à jour de notre publication du 20 décembre 2026'), q.type);
  verifie('12b. contrôleur : conforme', ctl(c, s).ok, KO(ctl(c, s)));
  const identique = qualifierSujet(avant, { aujourdhui: J, historique: hist });
  verifie('13a. analyse diffusée il y a 16 jours, rien de nouveau ⇒ refusé, avec la date d’éligibilité (diffusion + 30 j)', !identique.ok && /reprise possible à partir du 19 janvier 2027/.test(identique.motifs.join()), identique.motifs);
  const apres = comp(avant, { aujourdhui: '2027-01-20', historique: hist });
  const ref = comp(avant, { aujourdhui: '2027-01-20' });
  verifie('13a2. délai atteint ⇒ reprise À L’IDENTIQUE permise : mêmes textes et cartes (aucune réécriture artificielle), motif et garde-fous dans la présentation', apres.q.ok && apres.q.type === 'reprise_identique' && apres.c.textes.instagram === ref.c.textes.instagram && JSON.stringify(apres.c.cartes) === JSON.stringify(ref.c.cartes) && /délai de 30 jours atteint/.test(apres.c.presentation.pourquoi_aujourdhui) && apres.c.presentation.reserves.some((r) => /un GO par réseau/.test(r)), JSON.stringify(apres.q.motifs));
  const reform = qualifierSujet(avant, { aujourdhui: J, historique: [{ ...hist[0], empreinte: 'autre' }] });
  verifie('13b. empreinte différente mais aucun élément daté après ⇒ jamais présenté comme nouveau : même délai que l’identique', !reform.ok && reform.type !== 'reprise' && /reprise possible/.test(reform.motifs.join()), reform.motifs);
  const { dejaVues, publiees } = historiqueDe([{ proposal_id: 'a', resolution: 'expiree', identite: { sujet_id: 'x', empreinte_matiere: 'e1' }, created_at: '2026-12-20T10:00:00Z' }, { proposal_id: 'b', resolution: 'publie', decided_at: '2026-12-21T10:00:00Z', identite: { sujet_id: 'y', empreinte_matiere: 'e2' } }]);
  verifie('13c. une proposition restée sans GO ne fonde jamais « notre publication du… » ; elle bloque seulement le renvoi à l’identique', dejaVues.has('e1') && publiees.length === 1 && publiees[0].sujet_id === 'y');
}

console.log('\n— Arbitrage 26/12 : délais de reprise, comptés depuis la dernière diffusion EFFECTIVE, réseau par réseau —');
{
  verifie('D1. délais expérimentaux exacts : contacts 21, conseils 21, association 30, méthodologie 30, analyse 30 ; actualité : aucun', JSON.stringify(DELAIS_REPRISE_J) === JSON.stringify({ contacts: 21, conseils: 21, association: 30, methodologie: 30, analyse: 30 }) && DELAIS_REPRISE_J.parole === undefined);
  const s = parId(matiere(), 'paris/ressource/contacts', '2027-01-12');
  const d = [{ sujet_id: s.id, canal: 'facebook', date: '2026-12-20', empreinte: s.empreinte }, { sujet_id: s.id, canal: 'instagram', date: '2027-01-01', empreinte: s.empreinte }];
  const d3 = [...d, { sujet_id: s.id, canal: 'x', date: '2027-01-05', empreinte: s.empreinte }];
  const q = qualifierSujet(s, { aujourdhui: '2027-01-12', diffusions: d });
  verifie('D2. par réseau : Facebook (23 j ≥ 21) et X (jamais diffusé) éligibles, Instagram (11 j) non', q.ok && q.type === 'reprise_identique' && q.canaux.join() === 'facebook,x', JSON.stringify({ c: q.canaux, m: q.motifs }));
  const q0 = qualifierSujet(s, { aujourdhui: '2027-01-12', diffusions: [], historique: [{ sujet_id: s.id, date: '2027-01-10', empreinte: s.empreinte }] });
  verifie('D3. compté depuis la diffusion EFFECTIVE (journal), jamais depuis une proposition : journal vide ⇒ aucun délai', q0.ok && q0.type === 'fond' && q0.canaux.length === 3, JSON.stringify(q0.motifs));
  const tot = qualifierSujet(s, { aujourdhui: '2027-01-12', diffusions: d3.map((x) => ({ ...x, date: '2027-01-05' })) });
  verifie('D4. seuil non atteint sur tous les réseaux ⇒ écarté avec la prochaine date d’éligibilité (seuil, jamais obligation)', !tot.ok && tot.prochaine === '2027-01-26' && /seuil et non obligation/.test(tot.motifs.join()), JSON.stringify(tot));
  const mp = matiere(); mp.tableau.themes[2].retours[0].sources[0].url = U('parole'); mp.cette_semaine.items.push({ date: '2026-11-20', texte: 'Une représentante estime que « les contrôles restent trop rares » à Paris.', sources: [{ media: 'Radio fictive', publie_le: '2026-11-20', url: U('parole') }] });
  const sp = sujetsDe(mp, '2027-03-01').find((x) => x.origine === 'parole');
  const qp = qualifierSujet(sp, { aujourdhui: '2027-03-01', diffusions: [{ sujet_id: sp.id, canal: 'x', date: '2026-11-21' }] });
  verifie('D5. prise de parole / actualité : jamais reprise sans évolution significative, même 100 jours après', !qp.ok && /évolution significative/.test(qp.motifs.join()), qp.motifs);
  const vieux = matiere(); vieux.verifie_le = '2026-09-01';
  const sv = parId(vieux, 'paris/ressource/contacts', '2027-01-12');
  const qv = qualifierSujet(sv, { aujourdhui: '2027-01-12', diffusions: [{ sujet_id: sv.id, canal: 'facebook', date: '2026-12-01' }] });
  verifie(`D6. validité : page vérifiée il y a plus de ${VALIDITE_MATIERE_J} jours ⇒ aucune reprise (contacts et liens à revérifier)`, !qv.ok && /à revérifier/.test(qv.motifs.join()), qv.motifs);
  const lignes = [{ event_key: 'fond|paris/ressource/contacts|abcdef123456', canal: 'facebook', type_event: 'fond', etat: 'envoye', created_at: '2026-12-20T10:00:00Z' }, { event_key: 'fond|paris/ressource/contacts|abcdef123456', canal: 'x', type_event: 'fond', etat: 'annule', created_at: '2026-12-20T10:00:00Z' }, { event_key: 'case_update|FR-2026-0001|x', canal: 'x', type_event: 'case_update', etat: 'envoye', created_at: '2026-12-20T10:00:00Z' }];
  const df = diffusionsFond(lignes);
  verifie('D7. journal : seules les diffusions de fond EFFECTIVES comptent (annulée ou actualité ignorées) ; sujet et empreinte lus dans la clé', df.length === 1 && df[0].sujet_id === 'paris/ressource/contacts' && df[0].canal === 'facebook' && df[0].date === '2026-12-20' && df[0].empreinte === 'abcdef123456', JSON.stringify(df));
  verifie('D8. une reprise à l’identique a sa propre clé (jamais confondue avec la première diffusion dans le journal)', cleFond(s, { type: 'reprise_identique' }, '2027-01-12') === `${cleFond(s)}|r2027-01-12` && cleFond(s, { type: 'fond' }, '2027-01-12') === cleFond(s));
}

console.log('\n— Arbitrage 26/12 : coordination Muse (donnée de campagne, statuts) —');
{
  const s = parId(matiere(), 'paris/tableau/evaluation');
  const mu = (x) => [{ sujet: '99', titre: 'Sujet fictif', themes: ['Évaluation'], ...x }];
  const a = qualifierSujet(s, { aujourdhui: J, muse: mu({ date: '2027-01-06' }) });
  verifie('M1. statut absent ⇒ incertain : opportunité CONSERVÉE avec alerte de coordination (jamais de report sur une supposition)', a.ok && !a.report && a.alertes.some((x) => /statut inconnu/.test(x)), JSON.stringify(a.alertes));
  const b = qualifierSujet(s, { aujourdhui: J, muse: mu({ date: '2026-12-20', statut: 'prevue' }) });
  verifie('M2. prévue à une date passée, non confirmée ⇒ conservée avec alerte « jamais supposé publié »', b.ok && !b.report && b.alertes.some((x) => /jamais supposé publié/.test(x)), JSON.stringify(b));
  const c = qualifierSujet(s, { aujourdhui: J, muse: mu({ date: '2026-12-20', statut: 'diffusee' }) });
  verifie('M3. « diffusee » = diffusion effective : délai de reprise appliqué depuis cette date (analyse : 30 j)', !c.ok && /reprise possible à partir du 19 janvier 2027/.test(c.motifs.join()), c.motifs);
  const d = qualifierSujet(s, { aujourdhui: J, muse: mu({ date: '2027-01-06', statut: 'annulee' }) });
  verifie('M4. « annulee » ⇒ ignorée', d.ok && !d.report && !d.alertes.length);
  const e = qualifierSujet(s, { aujourdhui: J, muse: mu({ date: '2026-12-01', statut: 'reportee', nouvelle_date: '2027-01-07' }) });
  verifie('M5. « reportee » avec nouvelle date à ±3 j ⇒ report (doublon évité)', !!e.report && /reporté par Muse le 7 janvier 2027/.test(e.report), e.report);
  const f = qualifierSujet(s, { aujourdhui: J, muse: mu({ date: '2027-01-06', statut: 'prevue' }) });
  verifie('M6. prévue à ±3 j ⇒ report', !!f.report);
  const cal = readFileSync(new URL('../../data/social-calendrier-muse.json', import.meta.url), 'utf8');
  const code = readFileSync(new URL('../lib/apres-annonces.mjs', import.meta.url), 'utf8');
  verifie('M7. aucune date de campagne codée dans le moteur ; chaque sujet du calendrier porte un statut connu', !/2027-01-(0[4-9]|1\d)|Observatoire Paris|Signaler à Paris/.test(code) && JSON.parse(cal).sujets.every((x) => ['prevue', 'proposee', 'reportee', 'diffusee', 'annulee', 'incertain'].includes(x.statut)));
}

console.log('\n— Arbitrage 26/12 : matière « Ressources pour les parents » (données de la page, jamais son HTML) —');
{
  const rp = JSON.parse(readFileSync(new URL('../../data/pages-editoriales/ressources-parents.json', import.meta.url), 'utf8'));
  const ss = sujetsDepuisMatiere({ paris: null, ressources: rp, aujourdhui: '2027-01-20' });
  const ids = ss.map((x) => x.id);
  verifie('F1. sujets pérennes lus dans la page publiée : interlocuteurs, cinq questions, initiative présentée, BD, collectifs', ['parents/vers-qui', 'parents/cinq-questions', 'parents/proteger-nos-enfants', 'parents/parler-avec-son-enfant', 'parents/sos-periscolaire'].every((i) => ids.includes(i)), ids.join());
  const res = ss.map((x) => ({ x, ...comp(x, { aujourdhui: '2027-01-20' }) }));
  const ko = res.filter((r) => !r.c?.ok || !ctl(r.c, r.x).ok);
  verifie('F2. chaque sujet compose et passe le contrôleur indépendant (textes et cartes)', !ko.length, ko.map((r) => `${r.x.id}: ${r.c?.ok ? KO(ctl(r.c, r.x)) : r.c?.motifs ?? r.q.motifs}`).join(' || '));
  const asso = res.filter((r) => r.x.nature === 'association');
  verifie('F3. une initiative présentée ne l’est jamais comme partenaire ; hashtags sans « #Paris » ; renvoi vers la page Ressources', asso.length >= 2 && asso.every((r) => r.c.textes.instagram.includes('ne fait pas d’elle un partenaire')) && res.every((r) => r.c.textes.instagram.includes(HASHTAGS_PARENTS) && !/#Paris/.test(r.c.textes.instagram) && r.c.textes.instagram.includes('https://sousnosyeux.org/ressources/parents/')));
  const vq = res.find((r) => r.x.id === 'parents/vers-qui');
  verifie('F4. interlocuteurs : carte E (ressource pratique), numéros affichés tels que publiés', vq.c.cartes.portrait.famille === 'E' && vq.c.cartes.portrait.bande.valeur === '17' && vq.c.cartes.portrait.contacts.some((k) => k.valeur === '119'), JSON.stringify(vq.c.cartes.portrait.bande));
  const rp2 = JSON.parse(JSON.stringify(rp)); rp2.themes.items[0].a_verifier = true; rp2.parler.ressource.sources = [{ media: 'X', url: 'https://exemple.test/x', acces: 'lecture' }];
  const s2 = sujetsDepuisMatiere({ ressources: rp2, aujourdhui: '2027-01-20' });
  verifie('F5. élément « a_verifier » ou source non librement lisible ⇒ écarté', s2.find((x) => x.id === 'parents/cinq-questions').segments.every((g) => g.acteur !== rp.themes.items[0].titre) && !s2.some((x) => x.id === 'parents/parler-avec-son-enfant'));
  verifie('F6. page non publiée ⇒ aucun sujet', sujetsDepuisMatiere({ ressources: { ...rp, statut: 'brouillon' }, aujourdhui: '2027-01-20' }).length === 0);
  const bd = res.find((r) => r.x.id === 'parents/parler-avec-son-enfant');
  verifie('F7. un « … » cité tel quel reste dans le texte mais jamais sur une carte (signal de troncature)', bd.c.textes.instagram.includes('…') && !JSON.stringify(bd.c.cartes).includes('…'));
  const fb = { ...vq.c, textes: { ...vq.c.textes, facebook: `${vq.c.textes.facebook}\nDétails ci-dessous.` } };
  verifie('F8. Facebook doit rester compréhensible sans le premier commentaire (publié à la main) : un renvoi « ci-dessous » est refusé', !verifierComposition(fb, vq.x).ok);
  // Révélé par la simulation du 26/12 : un réseau jamais diffusé mais sans format (X sans variante ≤ 280) rendait le sujet « éligible » chaque jour.
  const sansX = res.find((r) => r.c.ok && !r.c.textes.x);
  const dd = ['facebook', 'instagram'].map((canal) => ({ sujet_id: sansX.x.id, canal, date: '2027-01-15', empreinte: sansX.x.empreinte }));
  const selX = selectionnerDuJour([sansX.x], { aujourdhui: '2027-01-20', diffusions: dd });
  verifie('F9. aucun réseau proposable (délai non atteint là où le format existe) ⇒ écarté, jamais une proposition vide quotidienne', !selX.retenus.length && /aucun réseau proposable/.test(selX.ecartes[0]?.motif || ''), `${sansX?.x.id} ${JSON.stringify(selX.ecartes)}`);
}

console.log('\n— Cas 14–15 : plusieurs actualités le même jour ; fond et actualité —');
{
  const m = avecBilan();
  const sel = selectionnerDuJour(sujetsDe(m), { aujourdhui: J, historique: [], muse: [] });
  const r = sel.retenus;
  verifie('14a. une meilleure proposition, au plus une seconde', r.length >= 1 && r.length <= 2, r.map((x) => x.sujet.id).join());
  verifie('14b. la meilleure est la réponse documentée (rang : réponse > actualité/suivi > reprise > fond)', r[0].q.type === 'reponse', r[0].q.type);
  verifie('14c. seconde seulement si valeur distincte : autre famille, autre thème, aucune source récente commune', r.length < 2 || (r[1].comp.cartes.portrait.famille !== r[0].comp.cartes.portrait.famille && r[1].sujet.theme !== r[0].sujet.theme));
  verifie('14d. chaque écarté a un motif lisible', sel.ecartes.every((e) => e.motif && e.motif.length > 5));
  const now = new Date('2027-01-05T12:00:00Z');
  const actu1h = [{ canal: 'facebook', type_event: 'case_update', etat: 'programme', created_at: new Date(now - 3600e3) }];
  verifie('15a. un fond attend l’espacement après une actualité récente (4 h)', /^attente: espacement/.test(controlerCadenceFond({ canal: 'facebook', diffusions: actu1h, now }) || ''));
  verifie('15b. une actualité n’est jamais retardée par le fond : le relais d’actualité n’utilise pas la cadence de fond', !/controlerCadenceFond|ESPACEMENT/.test(readFileSync(new URL('../lib/relais-social.mjs', import.meta.url), 'utf8')));
  const deux = [0, 1].map((i) => ({ canal: 'x', type_event: TYPE_FOND, etat: 'programme', created_at: new Date(now - (7 + i) * 3600e3) }));
  verifie(`15c. pare-feu du fond : ${PARE_FEU_FOND_PAR_JOUR} par réseau et par jour, les actualités ne comptent pas`, /^bloque: pare-feu du fond/.test(controlerCadenceFond({ canal: 'x', diffusions: deux, now }) || '') && controlerCadenceFond({ canal: 'x', diffusions: deux.map((d) => ({ ...d, type_event: 'new_case' })), now }) === null);
}

console.log('\n— Cas 16–17 : jours de pause ; information trouvée pendant la pause —');
{
  const P = chargerPauses();
  const jours = ['2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01'];
  verifie('16a. les 4 jours (heure de Paris) sont des pauses ; le 26/12 et le 02/01 n’en sont pas', jours.every((d) => estJourDePause(new Date(`${d}T12:00:00+01:00`), P)) && !estJourDePause(new Date('2026-12-26T12:00:00+01:00'), P) && !estJourDePause(new Date('2027-01-02T12:00:00+01:00'), P));
  verifie('16b. bornes en heure de Paris : 23/12 23:30 Paris = hors pause, 24/12 00:30 Paris = pause', !estJourDePause(new Date('2026-12-23T22:30:00Z'), P) && estJourDePause(new Date('2026-12-23T23:30:00Z'), P));
  verifie('16c. sélection un jour de pause : rien, tout est réévalué à la reprise', selectionnerDuJour(sujetsDe(avecBilan(), '2026-12-25'), { aujourdhui: '2026-12-25', pause: true }).retenus.length === 0);
  const w = monde(matiere(), { now: new Date('2026-12-25T10:00:00Z') });
  await proposerFond(w.deps());
  verifie('16d. circuit de fond un jour de pause : aucune proposition, aucun message, aucun rendu', w.props.length === 0 && w.messages.length === 0 && w.rendus === 0);
  const m = matiere(); m.suivi.items[0].suites[0].date = '2026-12-25'; m.suivi.items[0].suites[0].sources[0].publie_le = '2026-12-25';
  const s = parId(m, 'paris/suivi/recrutement', '2026-12-26');
  const q = qualifierSujet(s, { aujourdhui: '2026-12-26' });
  verifie('17a. information publiée pendant la pause : rien n’est perdu, elle est une actualité à la reprise (fenêtre 7 j)', q.ok && q.type === 'suivi' && q.declencheur?.date === '2026-12-25', JSON.stringify({ t: q.type, d: q.declencheur?.date }));
  const relais = ['../lib/relais-social.mjs', '../lib/relais-instagram.mjs', '../lib/relais-fond.mjs'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
  verifie('17b. un GO antérieur à une pause est TRACÉ, jamais invalidé par la seule pause (les trois relais)', pauseEntre(new Date('2026-12-23T18:00:00Z'), new Date('2026-12-26T09:00:00Z'), P) && /NOTE_GO_PAUSE/.test(relais) && !/resoudre\([^)]*PAUSE/.test(relais) && !/MOTIF_GO_PAUSE/.test(relais));
}

console.log('\n— Cas 18 : acteur sensible sans accord de diffusion —');
{
  const m = matiere(); Object.assign(m.tableau.themes[2].retours[0], { sensible: true });
  const s = parId(m, 'paris/tableau/evaluation');
  const q = qualifierSujet(s, { aujourdhui: J });
  verifie('18a. sujet écarté tant qu’aucun accord de diffusion n’est établi (garde générique, jamais propre à un collectif)', !q.ok && /sans accord de diffusion/.test(q.motifs.join()), q.motifs);
  const m2 = matiere(); Object.assign(m2.tableau.themes[2].retours[0], { accord_diffusion: false });
  verifie('18b. accord explicitement refusé : écarté', !qualifierSujet(parId(m2, 'paris/tableau/evaluation'), { aujourdhui: J }).ok);
  const code = ['../lib/apres-annonces.mjs', '../lib/relais-fond.mjs'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
  verifie('18c. aucune automatisation propre à un collectif, aucun message privé ni relance dans le code du fond', !/perreux/i.test(code) && !/sendMessage|relance automatique/i.test(code));
}

console.log('\n— Cas 19–20 : GO ancien après changement de gabarit ; média présenté ≠ média diffusé —');
{
  const spec = { format: 'x', gabarit: GABARIT_VISUEL, kicker: 'k' };
  verifie('19a. le gabarit entre dans l’empreinte du visuel : un GO donné sur ig-v1 ne vaut pas pour sny-v2', empreinteSpec(spec) !== empreinteSpec({ ...spec, gabarit: GABARIT_HISTORIQUE }));
  const w = monde(avecBilan());
  await proposerFond(w.deps());
  const p = w.props[0];
  w.go(p, ['facebook']);
  w.matiere.tableau.themes[0].ville.complements[0].texte = 'La Ville indique avoir mené 40 contrôles inopinés depuis juillet.';
  w.horloge(6);
  await publierFond(w.deps());
  verifie('19b. fond : matière modifiée après le GO ⇒ GO refermé « obsolète », aucun envoi', w.posts.length === 0 && /^obsolete/.test(w.props[0].resolution || ''), w.props[0].resolution);
  const w2 = monde(avecBilan());
  await proposerFond(w2.deps());
  const p2 = w2.props[0];
  w2.go(p2, ['facebook', 'instagram']);
  const url = p2.identite.images.portrait.url;
  w2.medias.set(url, { ...w2.medias.get(url), png: Buffer.concat([w2.medias.get(url).png, Buffer.from('x')]) });
  w2.horloge(6);
  await publierFond(w2.deps());
  verifie('20a. le média servi n’a plus les octets montrés dans Telegram ⇒ rien ne part (aucune substitution silencieuse)', w2.posts.length === 0 && /^obsolete: le visuel validé/.test(w2.props[0].resolution || ''), w2.props[0].resolution);
}

console.log('\n— Circuit de fond de bout en bout (doubles : aucune base, aucune publication) —');
{
  const w = monde(avecBilan());
  const b = await proposerFond(w.deps());
  const p = w.props[0];
  verifie('E1. inerte sans drapeau', (await proposerFond({ ...w.deps(), env: {} })).actif === false);
  verifie('E2. inerte sans migration 037', (await proposerFond({ ...w.deps(), port: { ...w.port, fondPossible: async () => false } })).actif === false);
  verifie('E3. une à deux propositions créées, type_event fond, case_id territoire:paris, expiration 48 h', b.proposees >= 1 && b.proposees <= 2 && p.type_event === 'fond' && p.case_id === 'territoire:paris' && new Date(p.expire_at) - w.now === 48 * 3600e3, JSON.stringify(b));
  verifie('E4. visuels EXACTS envoyés d’abord : portrait 1080×1350 puis paysage 1600×900 (X)', w.photos[0]?.url === p.identite.images.portrait.url && w.photos[1]?.url === p.identite.images.paysage?.url && p.identite.images.portrait.largeur === 1080 && p.identite.images.paysage.largeur === 1600);
  const t = w.messages.filter((m) => m.pid === p.proposal_id || true).map((m) => m.texte).join('\n');
  verifie('E5. message : pourquoi aujourd’hui, déclencheur, type, angle, apport SNY, question, nouveau/reprise, destination, visuel, textes exacts', ['Pourquoi aujourd’hui', 'Déclencheur', 'Type', 'Angle', 'Apport SNY', 'Question', 'Nouveau ou reprise', 'Destination', 'Visuel'].every((k) => t.includes(`<b>${k}</b>`)), t.slice(0, 300));
  verifie('E5b. premier commentaire Facebook : signalé « À PUBLIER MANUELLEMENT (Muse) », texte exact prêt à copier, hors GO', t.includes('À PUBLIER MANUELLEMENT (Muse) — premier commentaire Facebook') && t.includes(`<pre>${p.identite.textes.facebook_commentaire.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>`));
  const k = w.boutons.find((b) => b.inline_keyboard[0].every((x) => x.callback_data.endsWith(String(p.proposal_id).slice(0, 8))))?.inline_keyboard?.[0] ?? [];
  verifie('E6. un bouton par réseau proposé (Facebook, Instagram, X), tous sur la MÊME proposition', p.canaux_proposes.join() === 'facebook,instagram,x' && k.map((x) => x.text).join() === 'GO Facebook,GO Instagram,GO X', `${p.canaux_proposes} / ${k.map((x) => x.text)}`);
  verifie('E7. boutonsFond sans X : Facebook + Instagram seulement', boutonsFond('abcdef12', ['facebook', 'instagram']).inline_keyboard[0].map((x) => x.text).join() === 'GO Facebook,GO Instagram');
  w.go(p, ['instagram']);
  w.horloge(2);
  await publierFond(w.deps());
  verifie('E8. GO Instagram seul ⇒ UN post Instagram avec le portrait montré ; rien sur Facebook ni X', w.posts.length === 1 && w.posts[0].canal === 'instagram' && w.posts[0].imageUrl === p.identite.images.portrait.url && w.posts[0].texte === p.identite.textes.instagram);
  w.go(p, ['x']);
  w.horloge(1);
  await publierFond(w.deps());
  verifie('E9. X (autre réseau) part sans attendre, avec SA composition paysage et le texte exact', w.posts.length === 2 && w.posts[1].canal === 'x' && w.posts[1].imageUrl === p.identite.images.paysage.url && w.posts[1].texte === p.texte_x);
  verifie('E10. aucun doublon : un nouveau passage ne recrée rien', (await publierFond(w.deps()), w.posts.length === 2));
  const p2 = w.props[1];
  if (p2) {
    w.go(p2, ['instagram']);
    await publierFond(w.deps());
    verifie('E11. espacement : un second fond sur le MÊME réseau attend 4 h (le GO reste valable)', w.posts.length === 2 && !w.props[1].resolution);
    w.horloge(4);
    await publierFond(w.deps());
    verifie('E11b. puis il part, avec son propre visuel', w.posts.length === 3 && w.posts[2].imageUrl === p2.identite.images.portrait.url && w.posts[2].imageUrl !== p.identite.images.portrait.url);
  } else verifie('E11. (une seule proposition ce jour-là : espacement vérifié en 15a)', true);
  const w3 = monde(avecBilan(), { now: new Date('2026-12-23T10:00:00Z') });
  await proposerFond(w3.deps());
  w3.go(w3.props[0], ['facebook']);
  w3.now = new Date('2026-12-26T10:00:00Z');
  await publierFond(w3.deps());
  verifie('E12. GO donné le 23/12, pause le 24-25 : NON invalidé ; recontrôlé et exécuté à la reprise, avec le visuel montré', w3.posts.length === 1 && w3.posts[0].imageUrl === w3.props[0].identite.images.portrait.url && !/pause/.test(w3.props[0].resolution || ''), w3.props[0].resolution);
  const w5 = monde(avecBilan(), { now: new Date('2026-12-23T10:00:00Z') });
  await proposerFond(w5.deps());
  w5.go(w5.props[0], ['facebook']);
  w5.now = new Date('2026-12-25T10:00:00Z');
  await publierFond(w5.deps());
  verifie('E12b. pendant la pause : rien n’est publié, le GO reste en attente (non refermé)', w5.posts.length === 0 && !w5.props[0].resolution);
  w5.matiere.verifie_le = '2026-12-26';   // « Sources consultées le … » change : textes validés ≠ textes recomposés
  w5.now = new Date('2026-12-26T10:00:00Z');
  await publierFond(w5.deps());
  verifie('E12c. à la reprise, un GO devenu obsolète (matière modifiée) est refermé et non publié — motif éditorial, pas la pause', w5.posts.length === 0 && /^obsolete: /.test(w5.props[0].resolution || ''), w5.props[0].resolution);
  const w4 = monde(avecBilan());
  for (let i = 0; i < 3; i++) await proposerFond(w4.deps());
  const n1 = w4.props.length;
  verifie('E13. pas d’empilement : au plus 2 propositions de fond créées par jour et 2 ouvertes, quel que soit le nombre de passages', n1 >= 1 && n1 <= 2, n1);
  for (const p of w4.props) { p.decision = 'NON'; p.resolution = 'refuse'; }
  w4.horloge(24);
  await proposerFond(w4.deps());
  const nouveaux = w4.props.slice(n1);
  verifie('E13b. l’opportunité conservée n’est pas perdue : elle est proposée au passage suivant, sans renvoyer à l’identique ce qui a été refusé', nouveaux.length >= 1 && nouveaux.every((p) => !w4.props.slice(0, n1).some((a) => a.identite.empreinte_matiere === p.identite.empreinte_matiere)), `${n1} puis ${nouveaux.length}`);
}

console.log('\n— Cas limites —');
{
  const m = matiere();
  for (let i = 0; i < 12; i++) m.tableau.themes[2].retours.push({ acteur: `Association fictive ${i}`, texte: `L’association ${i} demande que le calendrier de l’évaluation et ses critères soient rendus publics avant l’été, avec une restitution aux familles dans chaque arrondissement concerné.`, sources: [{ media: `Média fictif ${i}`, publie_le: '2026-11-2' + (i % 9), url: U(`long-${i}`) }] });
  const s = parId(m, 'paris/tableau/evaluation');
  const { c } = comp(s, { aujourdhui: J });
  verifie('L1. texte long : ≤ 2200 caractères en retirant des retours d’acteurs, jamais en coupant une phrase', c.ok && [...c.textes.instagram].length <= 2200 && !/…|\.\.\./.test(c.textes.instagram) && ctl(c, s).ok, c.ok ? KO(ctl(c, s)) : c.motifs);
  const toutes = sujetsDe(avecBilan()).map((x) => comp(x, { aujourdhui: J })).filter((x) => x.c?.ok);
  verifie('L2. X : ≤ 280 (pondéré), ≤ 2 hashtags, seulement l’URL SousNosYeux', toutes.every(({ c: k }) => !k.textes.x || (poidsX(k.textes.x) <= LIMITE_X && (k.textes.x.match(/#\p{L}/gu) || []).length <= 2 && (k.textes.x.match(/https?:\/\/\S+/g) || []).every((u) => u.startsWith('https://sousnosyeux.org')))));
  verifie('L3. accents et typographie : insécables devant « ? » et dans « … » sur les cartes', /\u00a0\?|\u202f\?/.test(htmlCarte({ gabarit: 'sny-v2', famille: 'A', mise: 'portrait', theme: 'papier', titre: 'Qui contrôle ?', kicker: 'Contrôle', pied: LIBELLES_FIXES[5] })));
  const carte = toutes[0].c.cartes.portrait;
  verifie('L4. une carte altérée (texte hors matière) est refusée par le contrôleur de carte', !verifierCarte({ ...carte, titre: 'Scandale : rien n’a été fait' }, toutes[0].c.autorises).ok);
  // Budgets mesurés au rendu réel (pied jamais mis à l'échelle ; chronologie trop longue pour la mise) — déterministes, donc reproduits au recontrôle.
  const ml = matiere(); const it = ml.suivi.items[0];
  it.suites[0].sources[0].media = 'Conseil de Paris — délibération et annexes budgétaires';
  for (const [i, d] of ['2026-10-02', '2026-11-03', '2026-12-04'].entries()) it.suites.unshift({ nature: 'annonce', date: d, acteur: 'Ville de Paris', texte: `Étape ${i + 1} : la Ville présente un calendrier détaillé de recrutement, de formation initiale et de titularisation des animateurs, arrondissement par arrondissement, avec un point d’étape public.`, sources: [{ media: 'paris.fr', publie_le: d, url: U(`etape-${i}`) }] });
  const sl = parId(ml, 'paris/suivi/recrutement'); const cl = comp(sl, { aujourdhui: J }).c;
  const poidsD = (k) => k.lignes.reduce((a, l) => a + l.texte.length + (l.label ?? '').length, 0) + (k.titre ?? '').length;
  verifie('L5. pied trop long pour la mise ⇒ pied court « Dossier Paris · SousNosYeux » (jamais un pied tronqué)', cl.cartes.portrait.pied === 'Dossier Paris · SousNosYeux', cl.cartes.portrait.pied);
  verifie('L6. chronologie trop longue ⇒ étapes les plus ANCIENNES retirées, la plus récente gardée, budget tenu (portrait ≤ 700, paysage ≤ 600)', cl.cartes.portrait.famille === 'D' && cl.cartes.portrait.lignes.at(-1).label === '4 janvier 2027' && poidsD(cl.cartes.portrait) <= 700 && poidsD(cl.cartes.paysage) <= 600 && ctl(cl, sl).ok, JSON.stringify(cl.cartes.portrait.lignes.map((l) => l.label)));
}

console.log('\n— Matière RÉELLE (data/pages-editoriales/paris.json, lecture seule) —');
{
  const paris = JSON.parse(readFileSync(new URL('../../data/pages-editoriales/paris.json', import.meta.url), 'utf8'));
  const muse = JSON.parse(readFileSync(new URL('../../data/social-calendrier-muse.json', import.meta.url), 'utf8')).sujets;
  const ressources = JSON.parse(readFileSync(new URL('../../data/pages-editoriales/ressources-parents.json', import.meta.url), 'utf8'));
  for (const jour of ['2026-12-23', '2026-12-26', '2027-01-02']) {
    const ss = sujetsDepuisMatiere({ paris, ressources, aujourdhui: jour });
    const res = ss.map((s) => { const q = qualifierSujet(s, { aujourdhui: jour }); const c = q.ok ? composerSujet(s, { aujourdhui: jour, qualification: q }) : null; return { s, q, c, v: c?.ok ? verifierComposition(c, s) : null }; });
    const ko = res.filter((r) => r.v && !r.v.ok);
    verifie(`R-${jour}. ${ss.length} sujets ; toute composition produite passe le contrôleur indépendant`, ss.length > 0 && !ko.length, ko.map((r) => `${r.s.id}: ${KO(r.v)}`).join(' || '));
    const sel = selectionnerDuJour(ss, { aujourdhui: jour, muse, pause: estJourDePause(new Date(`${jour}T12:00:00+01:00`)) });
    verifie(`R-${jour}. sélection : 1 ou 2 propositions, chacune motivée ; Muse respecté (aucun sujet Muse à ±3 j retenu)`, sel.retenus.length >= 1 && sel.retenus.length <= 2 && sel.retenus.every((r) => !r.q.report), sel.retenus.map((r) => r.sujet.id).join());
  }
  const sources = JSON.stringify(sujetsDepuisMatiere({ paris, aujourdhui: '2026-12-23' }).flatMap((s) => s.segments.map((x) => x.url)));
  verifie('R. aucune source à accès partiel ou transmise (Le Parisien / Le Monde marquées « acces ») n’est utilisée', !/leparisien\.fr|lemonde\.fr/.test(sources));
}

// ---------------------------------------------------------------------
console.log('\nV. Collisions du gabarit sny-v2 (contre-recette du 27/12 : loupe et adultes recouvrant le texte explicatif)');
// ---------------------------------------------------------------------
// Les deux cartes constatées, figées (même texte, même illustration) : le test ne dépend pas d'une évolution de la matière.
{
  const pied = 'paris.fr — tableau de bord · 16.10.2026';
  const RECRUTEMENT = { gabarit: 'sny-v2', theme: 'papier', kicker: 'Paris / Contrôles au recrutement', pied, famille: 'A', mise: 'portrait', illustration: 'loupe-ecole',
    titre: 'Quels intervenants seront couverts par le décret d’application, avec quelle fréquence effective, et à partir de quand ?', tampon: { terme: 'FAIT', attribution: 'selon la Ville de Paris · 16.10.2026' },
    chapo: 'Contrôle préalable à tout recrutement (casier judiciaire, fichiers spécialisés, signalements) déclaré fait.' };
  const FORMATION = { gabarit: 'sny-v2', theme: 'papier', kicker: 'Paris / Formation et effectifs', pied, famille: 'A', mise: 'portrait', illustration: 'tutorat',
    titre: 'Combien de vacataires effectivement contractualisés, de postes pourvus, de professionnels formés ?',
    chapo: 'Formation des nouveaux animateurs déclarée faite ; formation continue et renfort sur les temps du midi et de la sieste indiqués en cours.' };
  const h = htmlCarte(RECRUTEMENT);
  verifie('V1. l’illustration est dessinée DANS sa boîte (position absolue, réduite si besoin, jamais agrandie), la boîte ne laisse rien dépasser', /\.ill\{position:absolute;inset:0;width:100%;height:100%;object-fit:scale-down/.test(h) && /\.illus\{[^}]*overflow:hidden/.test(h) && !/\.ill\{max-width:100%;max-height:100%/.test(h));
  verifie('V2. une carte n’est acceptée que sans chevauchement entre blocs visibles (titre, tampon, illustration dessinée, textes, en-tête), pas seulement sans débordement ; secours typographique puis refus',
    /cause = collision\(\)/.test(h) && /const SEL = 'h1, p, \.tampon, \.bande, \.statut'/.test(h) && /'sans-illustration'/.test(h) && /D\.dataset\.fit = 'debordement'/.test(h));
  const chrome = trouverChrome();
  if (!chrome) console.log('  ⏭️  V3–V6 non exécutés : navigateur sans interface absent sur ce poste (exécutés en CI, où Chrome est présent)');
  else {
    const rendre = async (html) => { try { return { r: await rendreVisuel({ html, chrome, largeur: 1080, hauteur: 1350 }) }; } catch (e) { return { e: e.message }; } };
    for (const [nom, spec] of [['contrôles au recrutement', RECRUTEMENT], ['formation et effectifs', FORMATION]]) {
      const x = await rendre(htmlCarte(spec));
      verifie(`V3. rendu réel « ${nom} » (collision du 26/12) : accepté sans chevauchement, illustration conservée, corps ≥ 0,85`, !!x.r && !x.r.fit.secours && x.r.fit.k >= 0.85, x.e ?? JSON.stringify(x.r?.fit));
    }
    const decale = await rendre(h.replace('</style>', '.chapo{position:relative;top:-200px}</style>'));
    verifie('V4. texte explicatif remonté sur l’illustration (chevauchement invisible pour les contrôles de hauteur et de largeur) → jamais accepté avec l’illustration : disposition de secours signalée',
      !!decale.r && decale.r.fit.secours === true, decale.e ?? JSON.stringify(decale.r?.fit));
    const impossible = await rendre(h.replace('</style>', '.chapo{position:relative;top:-640px}</style>'));
    verifie('V5. chevauchement qui persiste sans illustration (texte sur le titre) → carte REFUSÉE, aucun visuel', !!impossible.e && /ne tient pas/.test(impossible.e), JSON.stringify(impossible.r?.fit));
    const enorme = await rendre(htmlCarte({ ...RECRUTEMENT, titre: [RECRUTEMENT.titre, RECRUTEMENT.titre, RECRUTEMENT.titre].join(' ') }));
    verifie('V6. titre trop long même au plus petit corps toléré → carte REFUSÉE (jamais tronquée)', !!enorme.e && /ne tient pas/.test(enorme.e), JSON.stringify(enorme.r?.fit));
  }
}

console.log(`\n${total - echecs}/${total} vérifications passent`);
if (echecs) { console.log(`${echecs} échec(s)`); process.exit(1); }
console.log('toutes les vérifications passent');

// ---------------------------------------------------------------------
// DOUBLES du circuit de fond.
// ---------------------------------------------------------------------
function faussePng(graine, largeur, hauteur) {
  const ihdr = Buffer.alloc(25); ihdr.writeUInt32BE(13, 0); ihdr.write('IHDR', 4, 'ascii'); ihdr.writeUInt32BE(largeur, 8); ihdr.writeUInt32BE(hauteur, 12); ihdr[16] = 8; ihdr[17] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ihdr, Buffer.from(`SNY-${graine}`.padEnd(200, '.'))]);
}
function monde(m, { now = new Date('2027-01-05T09:00:00Z') } = {}) {
  const w = { matiere: m, now, props: [], messages: [], boutons: [], photos: [], posts: [], ledger: [], medias: new Map(), rendus: 0 };
  let n = 0;
  w.port = {
    fondPossible: async () => true,
    propositionsFond: async () => clone(w.props),
    propositionsFondAvecGo: async () => clone(w.props.filter((p) => /^GO_/.test(p.decision || '') && !p.resolution)),
    diffusionsRecentes: async (depuis) => w.ledger.filter((l) => new Date(l.created_at) >= depuis).map(clone),
    creerProposition: async (p) => { if (w.props.some((x) => x.event_key === p.event_key)) return null; const r = { ...clone(p), proposal_id: `${(++n).toString(16).padStart(8, '0')}-0000-4000-8000-000000000000`, created_at: w.now.toISOString(), decision: null, resolution: null, canaux_autorises: [], telegram_message_id: null }; w.props.push(r); return clone(r); },
    reclamerEnvoi: async (id) => { const p = w.props.find((x) => x.proposal_id === id); if (p.telegram_message_id != null) return false; p.telegram_message_id = -1; return { incertain: false }; },
    noterEnvoi: async (id, mid) => { w.props.find((x) => x.proposal_id === id).telegram_message_id = mid ?? -2; },
    libererEnvoi: async (id) => { w.props.find((x) => x.proposal_id === id).telegram_message_id = null; },
    resoudre: async (id, r) => { const p = w.props.find((x) => x.proposal_id === id); if (!p.resolution) p.resolution = r; },
    propositionsExpirees: async () => [],
    decider: async () => false,
  };
  w.go = (p, canaux) => { const r = w.props.find((x) => x.proposal_id === p.proposal_id); r.canaux_autorises = [...new Set([...(r.canaux_autorises || []), ...canaux])].sort(); r.decision = r.canaux_autorises.includes('x') && r.canaux_autorises.includes('facebook') ? 'GO_XF' : r.canaux_autorises.includes('x') ? 'GO_X' : r.canaux_autorises.includes('facebook') ? 'GO_F' : 'GO_I'; r.decided_at ??= w.now.toISOString(); r.resolution = null; };
  w.horloge = (h) => { w.now = new Date(w.now.getTime() + h * 3600e3); };
  w.ledgerPort = {
    lire: async (k, c) => clone(w.ledger.find((l) => l.event_key === k && l.canal === c)) ?? null,
    reserver: async (l) => { if (w.ledger.some((x) => x.event_key === l.event_key && x.canal === l.canal)) return false; w.ledger.push({ ...l, etat: 'reserve', created_at: w.now }); return true; },
    maj: async (k, c, p) => { const r = w.ledger.find((l) => l.event_key === k && l.canal === c); for (const [a, b] of Object.entries(p)) if (b != null) r[a] = b; },
  };
  w.buffer = { creerPost: async (a) => { w.posts.push(a); return { id: `bp${w.posts.length}`, status: 'scheduled' }; } };
  w.image = {
    rendre: async ({ html, largeur, hauteur }) => { w.rendus++; return { png: faussePng(sha(html).slice(0, 8), largeur, hauteur) }; },
    publier: async ({ chemin, png }) => { if (!/^ig\/[a-z0-9-]{3,30}\/[0-9a-f]{16}\.png$/.test(chemin)) throw new Error(`chemin refusé ${chemin}`); const url = `https://raw.githubusercontent.com/exemple/depot/instagram-media/${chemin}`; w.medias.set(url, { status: 200, contentType: 'image/png', png }); return { url }; },
    lire: async (url) => w.medias.get(url) ?? { status: 404, contentType: 'text/html', png: Buffer.alloc(0) },
  };
  w.deps = () => ({
    env: { SNY_RELAIS_FOND: '1' }, port: w.port, paris: w.matiere, muse: [], now: w.now, ecrire: true, log: () => {}, alerter: async () => {},
    envoyer: async (texte, boutons) => { w.messages.push({ texte }); if (boutons) w.boutons.push(boutons); return 1000 + w.messages.length; },
    envoyerPhoto: async (url, legende) => { w.photos.push({ url, legende }); return 1; },
    image: w.image, buffer: w.buffer, ledger: w.ledgerPort, channelIds: { facebook: 'cf', instagram: 'ci', x: 'cx' }, delaiMin: 15,
  });
  return w;
}
