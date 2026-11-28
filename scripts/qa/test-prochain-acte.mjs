#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-prochain-acte.mjs — LE PROCHAIN RECOURS ET LA PROCHAINE AUDIENCE (audit du 28/11/2026).
//
// Retrouver POC-05 ou l'audience de Saint-Aubin DÉJÀ intégrés ne prouve pas qu'un acte NOUVEAU sera traité. Essai contrôlé, enchaîné, sur une affaire
// SYNTHÉTIQUE qui n'a ni l'appel ni l'audience : titres de veille → routage → claims → mémoire → requête de preuve → page lue (fetch simulé) → rattachement →
// qualification de l'acte → classement de l'application → mémoire des événements → étape à venir de la fiche. Aucun réseau, aucun Neon, aucun modèle, aucune écriture.
// =====================================================================
import assert from 'node:assert/strict';
import { construireContexte, router, clusteriser, claimDejaEtabli, requetePreuve, memoireFaitEcran } from '../lib/routage-veille.mjs';
import { trouverSources } from '../lib/preuve-claim.mjs';
import { detecterActesProcéduraux } from '../lib/acte-procedural.mjs';
import { etapeAnnonceeDans } from '../lib/fiche-composer.mjs';
import { classer } from '../lib/appliquer-contrat.mjs';

let n = 0; const t = async (nom, f) => { await f(); n++; console.log(`  ✓ ${nom}`); };
// Commune À ARTICLE (« au Mans ») : exerce aussi le correctif du Perreux.
const fiche = { case_id: 'T-MANS', etablissement: 'École Gambetta', commune: 'Le Mans', departement: 'Sarthe', role_mis_en_cause: 'animateur périscolaire', statut_judiciaire: 'condamnation non définitive' };
const decision = { case_id: 'T-MANS', event_type: 'décision', event_date: '2026-11-20', statut_apres: 'condamnation non définitive' };
const ctx = construireContexte({ fiches: [fiche], evenements: [decision] });
const TITRES = [
  { title: 'Au Mans, le parquet fait appel de la condamnation de l’animateur de l’école Gambetta - Ouest-France', published: '2026-11-26', cle: 'a' },
  { title: 'École Gambetta : l’ancien animateur sera rejugé le 12 janvier 2027 devant la cour d’appel d’Angers - Le Maine Libre', published: '2026-11-27', cle: 'b' },
];
const CORPS = ['Au Mans, le parquet fait appel de la condamnation de l’animateur de l’école Gambetta.', 'Le parquet a fait appel le 25 novembre 2026.', 'L’ancien animateur périscolaire sera rejugé le 12 janvier 2027 devant la cour d’appel d’Angers.'];
const BOURRE = ' Le dossier suit son cours devant la justice, selon nos informations recueillies auprès du tribunal.';
const HTML = `<html><head><title>Appel</title></head><body><article><h1>Au Mans, le parquet fait appel</h1>${CORPS.map((p) => `<p>${p}${BOURRE}${BOURRE}</p>`).join('')}</article></body></html>`;

console.log('\n  prochain recours, prochaine audience (affaire synthétique)\n');
let claims;
await t('1. veille → routage → claims : l’appel et l’audience annoncée continuent (aucun n’est écarté), deux claims distincts', () => {
  const items = TITRES.map((c) => ({ ...c, titre: c.title, ...router({ titre: c.title, published: c.published, fiche, ctx }) }));
  assert.ok(items.every((i) => ['POTENTIAL_UPDATE', 'UNCERTAIN'].includes(i.route)), JSON.stringify(items.map((i) => i.route)));
  claims = clusteriser(items);
  assert.ok(claims.some((c) => c.acte === 'APPEL_FORME'), JSON.stringify(claims.map((c) => c.acte)));
  assert.equal(claims.length, 2);
});
await t('2. mémoire : rien de connu → les deux claims sont À PROUVER ; un verdict SANS_PREUVE de la veille ne masque pas un article du jour', () => {
  for (const cl of claims) assert.equal(claimDejaEtabli({ case_id: 'T-MANS', claim: cl, evenements: ctx.evenements }), null, cl.acte);
  assert.equal(memoireFaitEcran({ verdict: 'SANS_PREUVE', vu_le: '2026-11-26T08:00:00Z' }, claims[0]), false);
});
await t('3. requête de preuve : l’appel est cherché avec la décision visée, la commune sans article', () => {
  const q = requetePreuve({ fiche, claim: claims.find((c) => c.acte === 'APPEL_FORME') });
  assert.ok(q[0].includes('mans') && !q[0].includes('le mans') && q[0].includes('appel') && q[0].includes('condamnation'), q[0]);
});
await t('4. page lue (fetch simulé) : rattachée (établissement + « au Mans ») et porteuse de l’acte → candidate', async () => {
  const vrai = globalThis.fetch;
  globalThis.fetch = async (u) => ({ ok: true, status: 200, url: String(u), text: async () => HTML });
  try {
    const s = await trouverSources({ fiche, claim: claims.find((c) => c.acte === 'APPEL_FORME'), requetes: [], cache: new Map(), imposes: [{ url: 'https://exemple.test/appel', media: 'Ouest-France' }] });
    assert.equal(s.candidats.length, 1, JSON.stringify(s.rejets));
  } finally { globalThis.fetch = vrai; }
});
await t('5. qualification : appel du parquet daté du 25/11 (date de l’acte, pas de l’article) ET audience d’appel annoncée au 12/01/2027 (« sera rejugé ») — deux faits, jamais un procès tenu', () => {
  const faits = detecterActesProcéduraux(CORPS, { pubDate: '2026-11-27', courant: fiche.statut_judiciaire });
  const appel = faits.find((f) => f.event_type === 'voie_de_recours'), aud = faits.find((f) => f.mesure === 'audience_annoncee');
  assert.ok(appel && appel.event_date === '2026-11-25', JSON.stringify(faits));
  assert.ok(aud && aud.event_date === '2027-01-12' && aud.realisation === 'annoncée', JSON.stringify(faits));
  assert.ok(!faits.some((f) => /^(?:décision|délibéré)$/.test(f.event_type || '')), 'un procès tenu ou une décision inventés');
});
await t('6. application : un appel ACCEPTÉ n’est jamais appliqué automatiquement (GO éditorial) ; une fois consigné, le même claim n’est plus repayé', () => {
  const p = { analysis_action: 'STATE_CHANGE', statut_avant: fiche.statut_judiciaire, statut_propose: fiche.statut_judiciaire, case_id: 'T-MANS', decision: 'ACCEPT', courant: fiche.statut_judiciaire,
    facts: [{ event_type: 'voie_de_recours', resulting_state: fiche.statut_judiciaire, evidence: [CORPS[1]] }] };
  assert.equal(classer(p, new Set()).auto, false);
  const apres = [...ctx.evenements, { case_id: 'T-MANS', event_type: 'voie_de_recours', event_date: '2026-11-25' }];
  assert.ok(claimDejaEtabli({ case_id: 'T-MANS', claim: claims.find((c) => c.acte === 'APPEL_FORME'), evenements: apres }), 'appel consigné reproposé');
});
await t('7. fiche : l’audience annoncée est « à venir » tant que sa date n’est pas passée, puis ne l’est plus (retour à « suite inconnue »)', () => {
  const deroule = [{ type: 'decision', date: '2026-11-20', texte: 'Selon Ouest-France, l’animateur a été condamné.' }, { type: 'appel', date: '2026-11-25', texte: 'Selon Ouest-France, le parquet a fait appel.' },
    { type: 'audience', date: '2027-01-12', texte: 'À venir : selon Le Maine Libre, l’ancien animateur sera rejugé le 12 janvier 2027.' }];
  assert.ok(etapeAnnonceeDans(deroule, '2026-11-28'));
  assert.ok(!etapeAnnonceeDans(deroule, '2027-02-01'), 'audience passée encore « annoncée »');
});

console.log(`\n  ${n} contrôles : OK\n`);
