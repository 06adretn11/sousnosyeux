// =====================================================================
// scripts/qa/test-contributions-editoriales.mjs — référentiel du patrimoine éditorial, décomposition en unités, rattachement multidimensionnel, enquête
// Discovery, états et arbitrage des contributions (addendum §18 à §26, cas de recette 5 à 8).
// ⚠ Textes FICTIFS (paraphrases courtes) : aucun texte réel de tiers, aucun nom de personne mise en cause. Aucun réseau, aucune base (`sql` simulé).
// Usage : node scripts/qa/test-contributions-editoriales.mjs
// =====================================================================
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { construireReferentiel, textesDe } from '../lib/referentiel-editorial.mjs';
import { decomposer, datesCitees, realisation, demarche } from '../lib/unites-information.mjs';
import { rattacher } from '../lib/rattachement-editorial.mjs';
import * as C from '../lib/contributions.mjs';
import { RACINE, acces, chargerReferentiel, chargerFiches, chargerInstructions } from '../lib/contributions-disque.mjs';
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

console.log('E. INSTRUCTION, ENQUÊTE et ÉTATS');
const ligne = (n, o = {}) => ({ piste_id: String(n).padStart(8, 'a').padEnd(16, '0'), url: `https://www.instagram.com/p/TEST${n}/`, publie_le: '2026-12-14', emetteur: '@compte_test (repéré par Muse)', motif: 'MOBILISATION_OU_DEMARCHE', territoire: null, extrait: null, decouvert_le: '2026-12-28', envoyee_le: null, ...o });
const ctx = { referentiel: ref, fiches };
const i6 = C.instruire(ligne(6), { texte: t6, original_lu: true, identite_verifiee: true, acteur_id: 'mouvenfants' }, ctx);
verifie('original lu, compte vérifié, rattachement vérifiable ⇒ PROPOSITION PRÊTE', i6.etat === 'PROPOSITION_PRETE' && i6.recommandation === 'VALIDATE', i6.motif);
verifie('même contribution connue par le seul résumé ⇒ INTERVENTION HUMAINE (ouvrir l’original), jamais « prête »', C.instruire(ligne(6), { texte: t6, original_lu: false, identite_verifiee: true, acteur_id: 'mouvenfants' }, ctx).etat === 'INTERVENTION_HUMAINE');
verifie('le texte entier n’est pas conservé dans l’instruction', !JSON.stringify(i6).includes(t6));
const t7 = 'Des membres de la communauté de Villefictive seront jugés pour des violences sur des enfants de l’institution Saint-Exemple. Le procès s’ouvre au tribunal le 14 décembre.';
const i7 = C.instruire(ligne(7, { motif: 'AFFAIRE_POSSIBLE_HORS_CARTE' }), { texte: t7, original_lu: false }, ctx);
verifie('cas 7 : piste judiciaire sans affaire connue ⇒ DISCOVERY, sans hub requis, sans affaire créée', i7.etat === 'DISCOVERY_EN_COURS' && i7.discovery.affaires.length === 0 && i7.discovery.noms.some((n) => /Saint-Exemple/.test(n)), i7.discovery);
const presse = [{ titre: 'Procès de Saint-Exemple : violences sur des enfants, l’audience renvoyée', media: 'Média test', published: '2026-12-14', url: 'https://www.exemple-presse.fr/a', extrait: '' }, { titre: 'Recette de saison', media: 'X', published: null, url: 'https://www.exemple-presse.fr/b', extrait: '' }];
const e7 = await C.enqueter(i7, { rechercher: async () => presse, maintenant: '2026-12-28T10:00:00Z' });
verifie('enquête : articles pertinents seulement ; requêtes consignées', e7.discovery.enquete.presse.length === 1 && e7.discovery.enquete.requetes.length === 2 && e7.etat === 'DISCOVERY_EN_COURS', e7.discovery.enquete);
const p7 = await C.enqueter(i7, { rechercher: async () => { throw new Error('HTTP 503'); }, maintenant: '2026-12-28T10:00:00Z' });
verifie('recherche en PANNE : consignée comme échec, jamais « rien trouvé » ; la piste reste identifiable', p7.discovery.enquete.echecs.length === 2 && p7.discovery.enquete.presse.length === 0 && p7.etat === 'DISCOVERY_EN_COURS');
const f7 = await C.enqueter(p7, { rechercher: async () => [], maintenant: '2027-01-20T10:00:00Z' });
verifie('après 21 jours sans résultat ⇒ l’éditeur est sollicité, enquête documentée', f7.etat === 'INTERVENTION_HUMAINE' && f7.discovery.enquete.debut === '2026-12-28');
const ex = fiches.find((f) => /[A-Z][a-zé]+-[A-Z]/.test(f.etablissement) && !/non nomm/i.test(f.etablissement));
verifie('recherche des affaires connues : établissement et commune écrits ⇒ CANDIDATE (jamais rattachée)', C.chercherAffaires(`Du nouveau à ${ex.etablissement}, ${ex.commune}`, fiches).some((x) => x.case_id === ex.case_id));
const et = (o) => C.etatContribution({ aujourdhui: '2026-12-30', ...o }).etat;
verifie('« notifiée » n’est pas « traitée » : sans décision, elle reste en attente', et({ ligne: ligne(1, { envoyee_le: '2026-12-29' }) }) === 'EN_ATTENTE_QUALIFICATION');
verifie('états distincts : nouvelle, validée à intégrer, traitée, revue demandée', et({ ligne: ligne(1, { decouvert_le: '2026-12-30' }) }) === 'NOUVELLE' && et({ ligne: ligne(1), decision: { decision: 'VALIDEE' } }) === 'VALIDEE_A_INTEGRER' && et({ ligne: ligne(1), decision: { decision: 'REJETEE' } }) === 'TRAITEE' && et({ ligne: ligne(1), instruction: i6, decision: { decision: 'A_REVOIR' } }) === 'EN_ATTENTE_QUALIFICATION');

verifie('saisine du Conseil constitutionnel = étape législative : aucune enquête judiciaire', i6.discovery === null, i6.discovery);
verifie('commune connue seule, ou mot générique ⇒ aucune recherche de presse, et le motif est dit', (() => { const x = C.instruire(ligne(8), { texte: `Une plainte a été déposée à ${ex.commune.replace(/\s+\d+e$/, '')}, selon le Conseil de l’Ordre.` }, ctx).discovery; return x.requise === false && /aucun nom distinctif/.test(x.motif); })());

console.log('F. ARBITRAGE — message, boutons, mémoire (base simulée)');
function base(lignes) {
  const kv = new Map(), signaux = []; const maj = [];
  const sql = async (s, ...v) => {
    const q = s.join('?').replace(/\s+/g, ' ').trim();
    if (/^select piste_id, emetteur/.test(q)) return lignes;
    if (/^select piste_id, url/.test(q)) return lignes.filter((l) => l.piste_id.startsWith(v[0]));
    if (/^select cle, valeur from discovery_etat/.test(q)) return [...kv].map(([cle, valeur]) => ({ cle, valeur }));
    if (/^insert into discovery_etat/.test(q)) { kv.set(v[0], v[1]); return []; }
    if (/^insert into discovery_signaux/.test(q)) { signaux.push(v); return [{ cle: v[0] }]; }
    if (/^update pistes_a_qualifier set extrait = null where/.test(q)) { lignes.find((x) => x.piste_id === v[0]).extrait = null; return []; }
    if (/^update pistes_a_qualifier/.test(q)) { maj.push(v); const l = lignes.find((x) => x.piste_id === v[1]); Object.assign(l, { envoyee_le: l.envoyee_le ?? 'now', extrait: null, message_id: v[0] }); return []; }
    throw new Error(`requête inattendue : ${q.slice(0, 80)}`);
  };
  return { sql, kv, signaux, maj };
}
const l6 = ligne(6), l7 = ligne(7, { motif: 'AFFAIRE_POSSIBLE_HORS_CARTE', extrait: t7 }), l9 = ligne(9, { extrait: 'Texte sans objet éditorial connu, une pensée du jour.' });
const b = base([l6, l7, l9]); await C.memoriserInstruction(b.sql, i6);
const msgs = []; const envoyer = async (t, k) => { msgs.push({ t, k }); return 1000 + msgs.length; };
const opts = { sql: b.sql, envoyer, rechercher: async () => presse, referentiel: ref, fiches, maintenant: '2026-12-30T09:00:00Z' };
const p1 = await C.traiterContributions(opts);
verifie('la proposition prête part en premier, avec boutons ; Discovery avance sans solliciter l’éditeur', p1.envoyees === 2 && /ENRICHISSEMENT PROPOSÉ/.test(msgs[0].t) && !msgs.some((m) => m.t.includes(C.refDe(l7.piste_id))), p1);
verifie('titre de presse transmis à la file de Discovery en « attente » ; aucun texte de la contribution', b.signaux.length === 1 && b.signaux[0][1] === presse[0].titre && !JSON.stringify(b.signaux).includes('Villefictive'));
const cb = msgs[0].k.inline_keyboard.flat().map((x) => x.callback_data);
verifie('boutons : valider, à revoir, rejeter — format accepté par le Worker EN SERVICE et par le décodeur', cb.length >= 3 && cb.every((x) => DATA_RE.test(x) && decoderCallback(x)?.type === 'NC'), cb);
verifie('message : lien du contenu, section, éléments, limites, et « rien n’est publié par ce clic » ; ≤ 4096 caractères', /sousnosyeux\.org\/articles\/loi-/.test(msgs[0].t) && /Éléments :/.test(msgs[0].t) && /Limites/.test(msgs[0].t) && /rien n’est publié/.test(msgs[0].t) && msgs.every((m) => m.t.length <= 4096));
verifie('minimisation : passages retirés de la mémoire après l’envoi, extrait vidé', !/"passage"/.test(b.kv.get(`contribution:instruction:${C.refDe(l6.piste_id)}`)) && l9.extrait === null);
const p2 = await C.traiterContributions({ ...opts, maintenant: '2026-12-31T09:00:00Z' });
verifie('passage suivant : AUCUN rappel répété', p2.envoyees === 0 && msgs.length === 2, p2);
const r6b = C.refDe(l6.piste_id); const dec = (action, r = r6b, x = {}) => C.enregistrerDecisionContribution({ sql: b.sql, action, ref: r, ...x });
verifie('« Autre destination » : nouvelle proposition vers le contenu suivant, décision non close', (await dec('PENDING')).issue === (i6.rattachements.length > 1 ? 'renvoyee' : 'sans_alternative') && !b.kv.has(`contribution:decision:${r6b}`));
verifie('« À revoir » laisse ouverte ; « Valider » clôt l’arbitrage ; second clic sans effet', (await dec('REVIEW')).issue === 'enregistree' && (await dec('VALIDATE')).issue === 'enregistree' && (await dec('REJECT')).issue === 'double_clic' && JSON.parse(b.kv.get(`contribution:decision:${r6b}`)).decision === 'VALIDEE');
verifie('référence inconnue ou malformée ⇒ introuvable, aucune écriture', (await dec('VALIDATE', 'ffffffff')).issue === 'introuvable' && (await dec('VALIDATE', "x' or 1=1")).issue === 'introuvable');
{
  const l = ligne(6), z = base([l]); await C.memoriserInstruction(z.sql, i6); let leve = false;
  try { await C.traiterContributions({ ...opts, sql: z.sql, envoyer: async () => { throw new Error('Telegram'); } }); } catch { leve = true; }
  verifie('échec d’envoi : l’erreur remonte, rien n’est marqué', leve && z.maj.length === 0 && ![...z.kv.keys()].some((k) => k.startsWith('contribution:envoi:')));
  // Ancien circuit : piste déjà notifiée, texte effacé. Une instruction rédigée rouvre l'arbitrage UNE fois ; ses doublons ne partent pas séparément.
  const a1 = ligne(3, { envoyee_le: 'x' }), a2 = ligne(4, { envoyee_le: 'x' }), y = base([a1, a2]); const n0 = msgs.length;
  const redigee = { ref: C.refDe(a1.piste_id), etat: 'PROPOSITION_PRETE', motif: 'instruite', auteur: 'Association', instruite_le: '2026-12-30', proposition: { resume: 'Ajouter une ligne.', texte: 'Texte.' }, rattachements: [{ objet: 'page:paris', url: '/territoires/paris/', titre: 'Paris' }], doublons: [C.refDe(a2.piste_id)] };
  const seconde = { ...redigee, ref: C.refDe(a2.piste_id), doublons: [] };
  const o = { ...opts, sql: y.sql, redigees: [redigee, seconde] };
  await C.traiterContributions(o); await C.traiterContributions(o);
  verifie('piste déjà notifiée + instruction rédigée ⇒ arbitrage rouvert UNE fois, doublon regroupé', msgs.length === n0 + 1, msgs.length - n0);
  const d1 = ligne(5, { extrait: 'x' }), w = base([d1, ligne(2, { envoyee_le: 'x' })]); const n1 = msgs.length;
  await C.traiterContributions({ ...opts, sql: w.sql, redigees: [{ ...redigee, ref: C.refDe(d1.piste_id), etat: 'TRAITEE', doublons: [] }, { ...redigee, ref: C.refDe(ligne(2).piste_id), etat: 'DISCOVERY_EN_COURS', doublons: [], discovery: { requise: true, enquete: { requetes: [], echecs: [], presse: [presse[0]] } } }] });
  verifie('instruction rédigée TRAITÉE ⇒ aucun message, extrait effacé ; DISCOVERY ⇒ articles déjà lus transmis à la file, aucun message', msgs.length === n1 && d1.extrait === null && w.signaux.length === 1);
  await C.enregistrerDecisionContribution({ sql: y.sql, action: 'REJECT', ref: redigee.ref, redigees: [redigee] });
  verifie('la décision s’applique aussi au doublon', y.kv.has(`contribution:decision:${seconde.ref}`));
}

console.log('G. INSTRUCTIONS RÉDIGÉES (data/contributions-instruites.json) et contrats du dépôt');
const redigees = chargerInstructions();
verifie('chaque instruction : référence unique, état connu, motif, auteur, date, limites ; destination existante au référentiel', new Set(redigees.map((x) => x.ref)).size === redigees.length && redigees.every((x) => /^[0-9a-f]{8}$/.test(x.ref) && C.ETATS[x.etat] && x.motif && x.auteur && /^\d{4}-\d{2}-\d{2}$/.test(x.instruite_le) && x.limites?.length && (x.rattachements ?? []).every((r) => ref.objets.some((o) => o.id === r.objet && o.url === r.url))));
verifie('aucune instruction ne donne un nombre d’enfants, ne cite un média exclu, ni n’affirme en nom propre', !/\d+\s+(?:enfants|élèves|victimes|mineurs)\b|Mediapart|Libération/i.test(JSON.stringify(redigees)));
verifie('chaque message rédigé tient dans une notification', redigees.every((x) => C.messageArbitrage({ ...x, url: 'https://www.instagram.com/p/TEST/', publie_le: '2026-12-15' }).length <= 4096));
verifie('nom d’un seul mot ou « non précisé » : jamais rapproché d’un mot courant', C.chercherAffaires('Des violences volontaires, non prouvées, à Paris', fiches).length === 0 && C.chercherAffaires('À l’école Volontaires, à Paris', fiches).some((x) => x.case_id === 'POC-10'));
const lente = { ...C.instruire({ piste_id: 'c'.repeat(64), url: 'https://x.test' }, { texte: 'x' }, { referentiel: ref, fiches }), etat: 'DISCOVERY_EN_COURS', instruite_le: '2026-12-01' };
verifie('Discovery sans décision après le délai ⇒ revient à l’éditeur, avec motif', C.aJour(lente, '2026-12-10').etat === 'DISCOVERY_EN_COURS' && C.aJour(lente, '2026-12-22').etat === 'INTERVENTION_HUMAINE');
const lireCode = (f) => readFileSync(join(RACINE, f), 'utf8');
verifie('telegram : contributions d’abord, envoi groupé en secours ; clic traité après les propositions', /await traiterContributions\(/.test(lireCode('scripts/telegram-v0.mjs')) && /await enregistrerDecisionContribution\(/.test(lireCode('scripts/telegram-v0.mjs')) && /envoi groupé de secours/.test(lireCode('scripts/telegram-v0.mjs')));
verifie('le module n’écrit ni affaire, ni proposition d’affaire, ni événement, ni statut', !/insert into (?:cases|new_case_proposals|state_proposals|case_events)|update (?:cases|state_proposals|new_case_proposals)/i.test(lireCode('scripts/lib/contributions.mjs')));

console.log(ko ? `\n❌ ${ko} échec(s)` : '\n✅ Contributions éditoriales : tout est conforme');
process.exit(ko ? 1 : 0);
