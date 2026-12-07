// PONT fiche approuvée → proposition d'état de la carte (07/12/2026, FR-2026-0144). Sans base ni réseau.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ecartsFicheEnAvance, etapesPreuve, citationLitterale, liensDeListe, articleRecevable, construireProposition, dejaTraite, ETABLIT } from '../lib/pont-etat.mjs';
import { classer } from '../lib/appliquer-contrat.mjs';
import { selectionnerEcartsEtat } from '../lib/fiche-miseajour.mjs';
import { payloadFiche } from '../lib/fiche-page.mjs';

let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };
const lire = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

// Dossier servi de FR-2026-0144 (réel, data/hub-matiere/isoles.json) : la décision du 7 décembre est sourcée par la RUBRIQUE de la commune (page de liste).
const LISTE = 'https://www.ici.fr/normandie/seine-maritime-76/saint-aubin-les-elbeuf';
const ARTICLE = `${LISTE}/un-animateur-periscolaire-condamne-a-18-mois-de-prison-ferme-pour-avoir-filme-12-fillettes-a-leur-insu-pres-de-rouen-1601397`;
const ETAPE = { date: '2026-12-07', type: 'decision', texte: 'Selon ici, un animateur périscolaire de l\'école Marcel-Touchard à Saint-Aubin-lès-Elbeuf a été condamné ce lundi 7 décembre à 36 mois de prison, dont 18 fermes.', source: { url: LISTE, media: 'ici', publie_le: '2026-11-09' } };
const D = { statut_affiche: 'condamnation non définitive', deroule: [
  { date: '2026-12-07', type: 'audience', texte: 'Selon ici, l\'animateur du périscolaire de l\'école Marcel-Touchard de Saint-Aubin-lès-Elbeuf sera jugé le 7 décembre 2026.', source: { url: `${LISTE}/un-animateur-du-periscolaire-3490947`, media: 'ici' } },
  ETAPE] };
// Corps réel de l'article (relu le 07/12/2026), sans les autres phrases.
const CORPS = 'Un animateur périscolaire condamné à 18 mois de prison ferme pour avoir filmé des fillettes à leur insu près de Rouen - ICI\n\nPublié le lundi 7 décembre 2026 à 19h29\n\n'
  + 'Un animateur périscolaire de l\'école Marcel-Touchard, à Saint-Aubin-lès-Elbeuf, a été condamné ce lundi 7 décembre à 36 mois de prison, dont 18 fermes. '
  + 'Le tribunal de Dieppe a condamné ce mardi un homme de 46 ans à trente mois de prison, dont dix-huit mois ferme pour homicide routier et délit de fuite.';

t('écart : fiche en AVANCE sur la carte → pont ; carte en avance → pas le pont ; même rang → alerte ; définitive → alerte (la finalité n’est pas une information de presse) ; HOLD → rien', () => {
  const run = (carte, fiche, holds = new Set()) => ecartsFicheEnAvance({ cartes: new Map([['X', carte]]), publie: new Map([['X', { d: { statut_affiche: fiche } }]]), holds });
  assert.deepEqual(run('mise en examen', 'condamnation non définitive').ponts.map((p) => p.vers), ['condamnation non définitive']);
  assert.equal(run('condamnation non définitive', 'mise en examen').ponts.length + run('condamnation non définitive', 'mise en examen').alertes.length, 0);
  assert.equal(run('condamnation non définitive', 'relaxe / non-lieu / classement').alertes[0].motif, 'CONTRADICTION_MEME_RANG');
  assert.equal(run('mise en examen', 'condamnation définitive').alertes[0].motif, 'FINALITE_NON_PROPOSABLE');
  assert.equal(run('enquête', 'procès').alertes[0].motif, 'ETAT_NON_PROPOSABLE');
  assert.equal(run('mise en examen', 'condamnation non définitive', new Set(['X'])).ponts.length, 0);
});

t('preuve 0144 : l’étape « décision » est retenue (pas l’audience annoncée) ; sa rubrique de commune n’est jamais citée, ses articles sont suivis', () => {
  const e = etapesPreuve(D, 'condamnation non définitive');
  assert.equal(e.length, 1); assert.equal(e[0].etape.type, 'decision'); assert.deepEqual(e[0].urls, [LISTE]);
  const html = `<a href="/normandie/seine-maritime-76/saint-aubin-les-elbeuf/pfas-dans-la-seine-2503621">x</a><a href="${ARTICLE.replace('https://www.ici.fr', '')}">y</a><a href="/normandie/seine-maritime-76/saint-aubin-les-elbeuf/elections">z</a><a href="https://autre.fr/saint-aubin-les-elbeuf/a-condamne-123456789">w</a>`;
  const l = liensDeListe(html, LISTE, 'condamnation non définitive');
  assert.equal(l[0], ARTICLE, 'l’article dont l’adresse énonce l’acte passe en premier'); assert.ok(!l.some((u) => u.startsWith('https://autre.fr')), 'jamais hors du site');
  assert.ok(!l.some((u) => u.endsWith('/elections')), 'chemin trop court (rubrique) exclu');
});

t('citation : phrase LITTÉRALE de l’article, sur CETTE affaire ; jamais la condamnation voisine de la même page ; article antérieur à l’étape refusé', () => {
  const c = citationLitterale(CORPS, { vers: 'condamnation non définitive', etape: ETAPE, etablissement: 'École Marcel-Touchard' });
  assert.equal(c, 'Un animateur périscolaire de l\'école Marcel-Touchard, à Saint-Aubin-lès-Elbeuf, a été condamné ce lundi 7 décembre à 36 mois de prison, dont 18 fermes.');
  assert.ok(CORPS.includes(c), 'mot pour mot');
  assert.equal(citationLitterale('Le tribunal de Dieppe a condamné ce mardi un homme de 46 ans à trente mois de prison pour homicide routier.', { vers: 'condamnation non définitive', etape: ETAPE, etablissement: 'École Marcel-Touchard' }), null);
  assert.equal(articleRecevable({ ok: true, publie_le: '2026-11-12' }, ETAPE), false, 'article d’annonce : ne prouve pas la décision');
  assert.equal(articleRecevable({ ok: true, publie_le: null }, ETAPE), false, 'page sans date (liste) : jamais une preuve');
  assert.equal(articleRecevable({ ok: true, publie_le: '2026-12-07' }, ETAPE), true);
});

t('proposition : forme ordinaire, revue humaine, et APPLICABLE par le contrat existant (un fait, type admis, citation qui établit l’état)', () => {
  const article = { article_id: 'ART-0123456789', media: 'ici', publication_date: '2026-12-07', url: ARTICLE, content_fingerprint: 'f'.repeat(16) };
  const citation = citationLitterale(CORPS, { vers: 'condamnation non définitive', etape: ETAPE, etablissement: 'École Marcel-Touchard' });
  const p = construireProposition({ case_id: 'FR-2026-0144', carte: 'mise en examen', vers: 'condamnation non définitive', etape: ETAPE, article, citation });
  assert.equal(p.analysis_action, 'STATE_CHANGE'); assert.equal(p.REQUIRES_HUMAN_REVIEW, true); assert.equal(p.finalite, 'inconnue');
  const k = classer({ aa: p.analysis_action, av: 'mise en examen', ap: p.statut_propose, ed: p.EVENT_DATE, article_id: p.article_id, facts: p.facts, applied_event_id: null, courant: 'mise en examen', case_id: p.case_id }, new Set());
  assert.deepEqual(k.raisons, []); assert.equal(k.auto, true);
  assert.ok(ETABLIT[p.statut_propose].test(p.facts[0].evidence[0]), 'la citation affichée sous le bouton établit l’état (telegram-v0.preuveDe)');
  assert.equal(p.NEW_EVIDENCE.events[0].statut_apres, p.statut_propose, 'persist-etat-affaire.decider écrit l’événement « décision »');
  assert.ok(!/\b\d+\s+(enfants|fillettes|victimes)\b/i.test(p.facts[0].libelle_public), 'le libellé public ne porte aucun nombre d’enfants');
});

t('jamais redemandé : ouverte ou acceptée → EN_COURS ; refus ou revue → REFUSE (alerte unique) ; une proposition écartée ne compte pas', () => {
  const v = 'condamnation non définitive';
  assert.equal(dejaTraite([{ statut_propose: v, decision: null }], v), 'EN_COURS');
  assert.equal(dejaTraite([{ statut_propose: v, decision: 'ACCEPT' }], v), 'EN_COURS');
  assert.equal(dejaTraite([{ statut_propose: v, decision: 'REJECT' }], v), 'REFUSE');
  assert.equal(dejaTraite([{ statut_propose: v, decision: 'REVIEW_REQUIRED' }], v), 'REFUSE');
  assert.equal(dejaTraite([{ statut_propose: v, decision: null, ecartee: true }, { statut_propose: 'mise en examen', decision: null }], v), null);
});

t('sens de la régénération : une fiche EN AVANCE n’est jamais régénérée « vers la carte » (elle effacerait la décision approuvée)', () => {
  const s = selectionnerEcartsEtat({ cartes: new Map([['X', 'mise en examen']]), publie: new Map([['X', { d: { statut_affiche: 'condamnation non définitive' } }]]),
    evenements: [{ event_id: 'e1', case_id: 'X', statut_apres: 'mise en examen', url: 'https://a.fr/1', media: 'A', pd: '2026-11-01' }], approuvee: () => true, holds: new Set(), essais: new Map() });
  assert.equal(s.groupes.length, 0); assert.equal(s.ecartees[0].motif, 'FICHE_EN_AVANCE_SUR_LA_CARTE');
});

t('message d’approbation : l’effet ne dit plus « carte inchangée » quand la fiche est en avance sur la carte', () => {
  const p = payloadFiche({ c: { case_id: 'FR-2026-0144', commune: 'C', etablissement: 'E', statut_judiciaire: 'mise en examen' }, dossier: { d: D, hub: null }, sourcesNeon: [], nbEvenements: 0, previewBase: null, precedent: { d: { ...D, statut_affiche: 'mise en examen', deroule: [] }, hub: null } });
  assert.match(p.page.mise_a_jour.effet.pages[1], /carte : « mise en examen » → « condamnation non définitive » proposé dans un message séparé/);
});

t('raccordement : sny-telegram après la vérification du site (immédiat), sny-cycle en filet ; envoi immédiat marqué comme le notifier ; table ETABLIT unique', () => {
  const tg = lire('.github/workflows/sny-telegram.yml'), cy = lire('.github/workflows/sny-cycle.yml'), v0 = lire('scripts/telegram-v0.mjs');
  assert.ok(tg.indexOf('pont-etat-fiche.mjs --ecrire') > tg.indexOf('8. Vérifier le site public'), 'après la mise en ligne vérifiée');
  assert.ok(cy.includes('pont-etat-fiche.mjs --ecrire'));
  assert.ok(v0.includes("cmd === 'envoyer-decision'") && /insert into telegram_envois \(kind, cle, message_id\) values \(\$\{dernierAvecBoutons/.test(v0));
  assert.ok(!/const ETABLIT = \{/.test(v0) && v0.includes("import { ETABLIT } from './lib/pont-etat.mjs'"));
  assert.ok(!/decider\(|update cases/.test(lire('scripts/pont-etat-fiche.mjs')), 'le pont n’applique jamais un état');
});
console.log(`\n  ${n} contrôles : OK`);
