#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-rapprocher-publier.mjs — une affaire, un rapprochement ; « RAPPROCHER ET PUBLIER » ; garde doublon entre établissements nommés.
// Cas réel (14/12/2026, Lamarck FR-2026-0153) : deux messages RAPPROCHER à deux minutes d'intervalle, candidate bloquée « plainte seule » et
// « doublon possible » avec une autre école nommée (Vandrezanne). Données synthétiques ; aucun réseau, aucune base, aucun modèle.
// =====================================================================
import { readFileSync } from 'node:fs';
import { examinerPublicationApresRapprochement, poserPublier, TYPE_EVENEMENT_ETAT } from '../lib/rapprocher-publier.mjs';
import { evaluerPublication, etablissementsDistincts } from '../lib/publication-gates.mjs';
import { plainteRelayee, stadePubliableSelonSources } from '../lib/recoupement-reprise.mjs';
import { fusionnerRapprochement, decisionRapprochementJumeau } from '../lib/qualifier-signal.mjs';
import { messageDecision, boutons } from '../lib/discovery-messages.mjs';
import { suiteClicNouvelle, boutonValable } from '../lib/telegram-clics.mjs';

let ko = 0;
const test = (nom, cond) => { console.log(`${cond ? '  ✓' : '  ✗'} ${nom}`); if (!cond) ko++; };
const lire = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

const cas = { case_id: 'FR-TEST-0001', etablissement: 'école Alpha', commune: 'Ville', departement: 'Dép', type_structure: 'maternelle', role_mis_en_cause: 'animateur périscolaire',
  statut_judiciaire: 'plainte', enfants_concernes_public: '1 enfant', publication_status: 'candidate', fiabilite_info_10: 10, crit_statut_clair: true, crit_etablissement_nomme: true, lat: null, lng: null };
const revues = [{ reviewed_by: 'Adrien (Telegram, Discovery)', decision: 'validé', comment: '[Discovery-auto:00000001] VALIDATE — résumé' }];
const sources = [{ url: 'https://a.example.fr/1', media: 'A' }, { url: 'https://b.example.fr/1', media: 'B' }];
const geo = { lat: 48.85, lng: 2.35, source: 'ban-commune' };
const payload = {
  stade_minimal: 'enquête', fiche: { statut_judiciaire: 'enquête' },
  evidence: [
    { url: 'https://c.example.fr/1', media: 'C', quote: 'Une enquête est en cours dans cette école, selon les informations du journal.' },
    { url: 'https://d.example.fr/1', media: 'D', quote: 'Le parquet indique qu’une enquête est en cours dans une école maternelle.' },
  ],
  attach: { case_id: 'FR-TEST-0001', nouvelles: [{ url: 'https://c.example.fr/1', media: 'C' }, { url: 'https://d.example.fr/1', media: 'D' }], pourquoi: ['commune concordante : Ville'], contre: ['état : « plainte » en base, « enquête » dans les nouveaux articles'] },
};

console.log('\nGarde « doublon possible »');
const vandre = { case_id: 'FR-TEST-0002', etablissement: 'école maternelle Beta', commune: 'Ville', type_structure: 'maternelle', role_mis_en_cause: 'animateur périscolaire', crit_etablissement_nomme: true };
const anonyme = { ...vandre, case_id: 'FR-TEST-0003', etablissement: 'maternelle non nommée', crit_etablissement_nomme: false };
const pret = { ...cas, statut_judiciaire: 'enquête' };
test('deux écoles NOMMÉES et différentes ne sont pas un doublon (Lamarck / Vandrezanne)', etablissementsDistincts(pret, vandre) && evaluerPublication(pret, { revues, sources, autres: [vandre] }).etat === 'READY');
test('une voisine NON nommée reste un doublon possible', /doublon possible/.test(evaluerPublication(pret, { revues, sources, autres: [anonyme] }).raisons.join()));
test('« école Alpha » / « école maternelle Alpha » : même école, doublon possible', /doublon possible/.test(evaluerPublication(pret, { revues, sources, autres: [{ ...vandre, etablissement: 'école maternelle Alpha' }] }).raisons.join()));

console.log('\nRègle P — plainte relayée par la presse de qualité (14/12/2026)');
const figaro = { url: 'https://www.lefigaro.fr/actualite-france/x', media: 'Le Figaro' };
const dauphine = { url: 'https://www.ledauphine.com/faits-divers/y', media: 'Le Dauphiné Libéré' };
const blog = { url: 'https://blog-local.example/z', media: 'Blog' };
test('plainte + Le Figaro + Le Dauphiné → publiable (cas Lamarck du 11/12)', plainteRelayee([figaro, dauphine]).ok && evaluerPublication(cas, { revues, sources: [figaro, dauphine], autres: [] }).etat === 'READY');
test('plainte + deux articles du MÊME éditeur → non publiable', !plainteRelayee([figaro, { ...figaro, url: 'https://www.lefigaro.fr/autre' }]).ok);
test('plainte + deux éditeurs hors titres de référence → non publiable', !plainteRelayee([blog, { url: 'https://autre.example/a' }]).ok);
test('plainte + un titre de référence + un blog → publiable (2 éditeurs dont une référence)', plainteRelayee([figaro, blog]).ok);
test('le refus dit ce qui manque', /au moins 2 requis/.test(evaluerPublication(cas, { revues, sources: [figaro], autres: [] }).raisons.join()));
test('« à qualifier » jamais publiable, même très relayé', !stadePubliableSelonSources('à qualifier', [figaro, dauphine]).ok);
test('enquête : publiable sans condition de sources (doctrine inchangée)', stadePubliableSelonSources('enquête', []).ok);
test('publier-affaire applique la même règle (sources lues en base)', /stadePubliableSelonSources\(c\.statut, await sql`select url from sources/.test(lire('scripts/publier-affaire.mjs')));
test('méthodologie publique : la règle est écrite', /une <strong>plainte<\/strong> n'est publiée que si au moins deux médias distincts/.test(lire('web/src/pages/methodologie.astro')));
const exP = examinerPublicationApresRapprochement({ cas, revues, sources: [figaro, dauphine], autres: [], payload: { ...payload, stade_minimal: 'plainte' }, geo });
test('rapprochement sans stade nouveau sur une plainte déjà relayée → publication SANS changement d’état', exP.ok && !exP.publier.etat);

console.log('\nRAPPROCHER ET PUBLIER — examen');
const ex = examinerPublicationApresRapprochement({ cas, revues, sources, autres: [vandre], payload, geo });
test('candidate « plainte » + citation « enquête » dans les nouveaux articles → proposée', ex.ok && ex.publier.etat.de === 'plainte' && ex.publier.etat.vers === 'enquête');
test('la citation qui NOMME l’autorité (parquet) est préférée', ex.ok && /parquet/i.test(ex.publier.etat.citation.quote));
test('localisation approximative déclarée en réserve', ex.ok && ex.publier.localisation.type === 'approximative' && /approximative/.test(ex.publier.reserves.join()));
test('affaire publiée → jamais (Maintenance)', !examinerPublicationApresRapprochement({ cas: { ...cas, publication_status: 'publiée' }, revues, sources, payload, geo }).ok);
test('réexamen planifié → jamais', !examinerPublicationApresRapprochement({ cas, revues, sources, payload, geo, reexamen: true }).ok);
test('stade affirmé par le résumé mais AUCUNE citation → refusé', !examinerPublicationApresRapprochement({ cas, revues, sources, geo, payload: { ...payload, evidence: [{ url: 'https://c.example.fr/1', quote: 'Des parents s’inquiètent.' }] } }).ok);
test('citation venue d’un article DÉJÀ en base → ne suffit pas', !examinerPublicationApresRapprochement({ cas, revues, sources, geo, payload: { ...payload, evidence: [{ url: 'https://a.example.fr/1', quote: 'Une enquête est en cours.' }] } }).ok);
test('nouveaux articles toujours « plainte » → refusé', !examinerPublicationApresRapprochement({ cas, revues, sources, geo, payload: { ...payload, stade_minimal: 'plainte' } }).ok);
test('sans validation de création d’Adrien → refusé', !examinerPublicationApresRapprochement({ cas, revues: [], sources, payload, geo }).ok);
test('sous HOLD → refusé', !examinerPublicationApresRapprochement({ cas, revues, sources, payload, geo, holds: new Set(['FR-TEST-0001']) }).ok);
test('sans localisation → refusé', !examinerPublicationApresRapprochement({ cas, revues, sources, payload, geo: null }).ok);
test('état déjà publiable : publication proposée SANS changement d’état', (() => { const e = examinerPublicationApresRapprochement({ cas: pret, revues, sources, payload, geo }); return e.ok && !e.publier.etat; })());
test('type d’événement de l’enquête : « enquête »', TYPE_EVENEMENT_ETAT['enquête'] === 'enquête' && TYPE_EVENEMENT_ETAT['procès'] === 'audience');

const posé = poserPublier(payload, { publier: ex.publier });
test('l’écart d’état n’est plus un « contre » : il passe en « pour » avec sa citation', !posé.attach.contre.some((x) => /^état :/.test(x)) && posé.attach.pourquoi.some((x) => /stade plus avancé établi par citation/.test(x)));
const refusé = poserPublier(payload, { publier: null, non: ['aucune localisation fiable'] });
test('refus : le motif est conservé, aucun bouton de publication', !refusé.attach.publier && refusé.attach.publication_non[0] === 'aucune localisation fiable');

console.log('\nMessage et boutons');
const pl = { ...posé, commune: 'Ville', etablissement: 'école maternelle Alpha', resume: 'Selon la presse, une enquête est en cours.', articles: posé.attach.nouvelles };
pl.attach = { ...pl.attach, etablissement: 'école Alpha', commune: 'Ville', statut: 'plainte', sources: [] };
const m = messageDecision(pl, 'ATTACH_EXISTING');
test('titre « RAPPROCHEMENT ET PUBLICATION PROPOSÉS »', /RAPPROCHEMENT ET PUBLICATION PROPOSÉS/.test(m));
test('le contrat du bouton dit l’état qui change, la citation, la publication (pas le relais social) et la localisation', /passe de « plainte » à « enquête »/.test(m) && /pas son relais social/.test(m) && /localisation approximative/.test(m));
test('plus de ligne « son état judiciaire n’est pas modifié »', !/n’est pas modifié/.test(m));
const k = boutons('ATTACH_EXISTING', 'abcdef12', pl).inline_keyboard.flat();
test('bouton « RAPPROCHER ET PUBLIER » sur le callback ATTACH (Worker inchangé)', k[0].text === '🔗📢 RAPPROCHER ET PUBLIER' && k[0].callback_data === 'sny:NC:ATTACH:abcdef12');
test('le bouton est valable (attach.case_id présent)', boutonValable('ATTACH', pl));
test('sans publier : bouton RAPPROCHER habituel et motif du refus affiché', boutons('ATTACH_EXISTING', 'abcdef12', { ...pl, attach: refusé.attach }).inline_keyboard[0][0].text === '🔗 RAPPROCHER'
  && /Publication non proposée avec ce rapprochement : aucune localisation fiable/.test(messageDecision({ ...pl, attach: { ...refusé.attach, etablissement: 'x', commune: 'Ville', statut: 'plainte', sources: [] } }, 'ATTACH_EXISTING')));
test('accusé du clic : autorisation de publication reçue', /RAPPROCHER ET PUBLIER/.test(suiteClicNouvelle({ action: 'ATTACH', directe: false, webhook: true, publier: true })));
test('accusé d’un rapprochement simple inchangé', !/publication/.test(suiteClicNouvelle({ action: 'ATTACH', directe: false, webhook: true })));

console.log('\nUne affaire, un rapprochement');
const r1 = { attach: { nouvelles: [{ url: 'https://c.example.fr/1', media: 'C' }], pourquoi: ['établissement concordant (« x » / « y »)'], contre: ['Le nom de l’établissement n’est mentionné que par un seul des articles fournis.'], incertitude: 'modérée' }, articles: [{ url: 'https://c.example.fr/1', media: 'C' }], evidence: [] };
const r2 = { attach: { nouvelles: [{ url: 'https://d.example.fr/1', media: 'D' }, { url: 'https://c.example.fr/1', media: 'C' }], pourquoi: ['commune concordante : Ville'], contre: [], incertitude: 'modérée' }, articles: [{ url: 'https://d.example.fr/1', media: 'D' }], evidence: [] };
const f = fusionnerRapprochement(r1, r2);
test('articles nouveaux réunis sans doublon', f.attach.nouvelles.length === 2);
test('analyses réunies ; le manque levé par l’autre jeu (établissement concordant) disparaît — y compris avec « mentionné » accentué', f.attach.pourquoi.length === 2 && f.attach.contre.length === 0);
test('rapprochement ouvert NON envoyé → enrichi', decisionRapprochementJumeau({ envoye: false, decision: null }, r2).action === 'fusion');
test('rapprochement ENVOYÉ + média nouveau → nouvelle version (jamais modifié en place)', decisionRapprochementJumeau({ envoye: true, decision: null, payload: r1 }, r2).action === 'remplacer');
test('rapprochement envoyé, rien de nouveau → silence', decisionRapprochementJumeau({ envoye: true, decision: null, payload: r1 }, r1).action === 'ecarte');
test('rapprochement mis de côté (REVIEW) → décision de l’éditeur non rejouée', decisionRapprochementJumeau({ envoye: true, decision: 'REVIEW_REQUIRED' }, r2).action === 'ecarte');

console.log('\nCâblage');
const q = lire('scripts/lib/qualifier-signal.mjs');
test('le qualificateur cherche un rapprochement ouvert sur la MÊME affaire avant d’en émettre un', /const jr = await chercherRapprochementOuvert\(sql, k\.case_id\)/.test(q));
const ap = lire('scripts/appliquer-nouvelles-affaires.mjs');
test('application : état changé seulement s’il est toujours celui du message (garde SQL)', /statut_judiciaire = \$\{pb\.etat\.de\}::statut_judiciaire returning case_id/.test(ap));
test('application : GO via publier-affaire (ses contrôles), marqué « RAPPROCHER ET PUBLIER »', /publierGo\(\{ cid: cible, id8, loc: pb\.localisation, go: `Telegram RAPPROCHER ET PUBLIER/.test(ap));

console.log(ko ? `\n${ko} échec(s)` : '\ntout est vert');
process.exit(ko ? 1 : 0);
