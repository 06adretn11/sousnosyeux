#!/usr/bin/env node
// =====================================================================
// scripts/enrichir-fiche.mjs — enrichit la fiche APPROUVÉE d'une affaire avec une matière RÉDIGÉE (étapes de chronologie + bloc « Acteur de terrain »),
// puis prépare la version candidate d'une MISE À JOUR de fiche (la proposition Telegram reste un clic de l'éditeur ; rien n'est publié ici).
//
//   node scripts/enrichir-fiche.mjs FR-2026-0048            # plan : valide et montre ce qui serait ajouté, n'écrit rien
//   node scripts/enrichir-fiche.mjs FR-2026-0048 --ecrire   # écrit data/fiches-generees/<ID>.json (local, ignoré par Git) + l'aperçu docs/ de CETTE version
//   puis : node scripts/proposer-fiche.mjs FR-2026-0048 --generee --ecrire   (proposition « MISE À JOUR » ; l'approbation reste celle de l'éditeur)
//
// Matière : data/fiches-enrichissements/<ID>.json (versionnée, publique par nature : c'est ce qui sera affiché).
//   { case_id, base_hash, redige_le, motif, deroule_ajouts: [étape…], acteurs_de_terrain: [acteur…] }
//   ou, pour une CORRECTION CIBLÉE (RM-20261218-03) : { case_id, base_hash, redige_le, motif, corrections: [{ champ, avant, apres, justification, source }] }
//   (segment exact et unique d'un passage textuel ; jamais une date structurée, une attribution ni l'état ; voir lib/corrections-ciblees.mjs)
//   ou, pour une ANONYMISATION D'ACTEUR (30/12/2026) : { case_id, base_hash, redige_le, motif, revision: { anonymiser_reactions: [{ index, empreinte_reaction, acteur, justification }] } }
//   (seul reactions[index].acteur change ; jamais l'ancien acteur dans la matière ; voir lib/anonymisation-reactions.mjs)
// Garde-fous : la matière s'applique à UNE version approuvée précise (base_hash) ; si le dossier approuvé a changé, REFUS (jamais d'écrasement) ;
// étapes et acteurs sont validés (sources https, dates, pas de nom de personne ni de nombre d'enfants dans le bloc) ; aucun modèle n'est appelé.
// =====================================================================
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dossierFiche } from './lib/fiche-page.mjs';
import { composerEnrichissement } from './lib/enrichissement.mjs';
import { rendreMarkdown } from './lib/fiche-rendu.mjs';
import { sourcesActeurs, compterPoints } from './lib/acteurs-terrain.mjs';
import { holdsPour } from './lib/holds.mjs';
import { pointNomsDossier } from './lib/contexte-noms.mjs';
import { attentionAnonymisation } from './lib/anonymisation-reactions.mjs';

const A = process.argv.slice(2);
const ID = A.find((a) => /^(?:[A-Z]+-\d{4}-\d{4}|POC-\d+)$/.test(a));
const ECRIRE = A.includes('--ecrire');
if (!ID) { console.error('usage : enrichir-fiche.mjs <FR-AAAA-NNNN> [--ecrire]'); process.exit(2); }

const lire = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const refus = (m) => { console.error(`REFUS : ${m}`); process.exit(2); };

let patch;
const approuve = dossierFiche(ID);
// --acteurs-memoire (18/12/2026) : la matière « Acteurs de terrain » est composée depuis la MÉMOIRE des informations validées de CETTE affaire — publications
// d'acteurs (canal publication_acteur, Muse) et prises de position de collectifs — au même contrat que la matière rédigée, puis FUSIONNÉE avec la matière existante.
// Aucune nouvelle validation n'est supposée : la version candidate suit le circuit habituel (proposer-fiche → clic → promotion).
if (A.includes('--acteurs-memoire')) {
  const { connecter } = await import('./lib/neon.mjs');
  const { lireMatiereValidee } = await import('./lib/matiere-validee.mjs');
  const { locuteur } = await import('./lib/instruction-dossier.mjs');
  const { acteurDepuisFait, fusionnerActeurs } = await import('./lib/acteurs-terrain.mjs');
  const { hashDossier } = await import('./lib/fiche-page.mjs');
  if (!approuve) refus(`${ID} : aucune fiche approuvée à enrichir`);
  const faits = (await lireMatiereValidee(connecter().sql, { case_id: ID })).filter((f) => f.nature === 'parole' && f.source?.url && (f.canal === 'publication_acteur' || locuteur(f).famille === 'collectif'));
  let existant = null; try { existant = lire(`data/fiches-enrichissements/${ID}.json`); } catch { /* première matière */ }
  const deja = new Set(sourcesActeurs(approuve.d.acteurs_de_terrain).map((s) => s.url));
  const nouveaux = faits.filter((f) => !deja.has(f.source.url)).map((f) => acteurDepuisFait(f));
  console.log(`${ID} : ${faits.length} prise(s) de position d'acteur en mémoire, ${nouveaux.length} absente(s) de la fiche approuvée`);
  patch = { ...(existant ?? {}), case_id: ID, base_hash: hashDossier(approuve.d), redige_le: new Date().toISOString().slice(0, 10), motif: existant?.motif ?? 'Acteurs de terrain : prises de position validées en mémoire',
    acteurs_de_terrain: fusionnerActeurs(existant?.acteurs_de_terrain ?? [], nouveaux) };
  if (ECRIRE) writeFileSync(new URL(`../data/fiches-enrichissements/${ID}.json`, import.meta.url), JSON.stringify(patch, null, 2) + '\n', 'utf8');
}
if (!patch) try { patch = lire(`data/fiches-enrichissements/${ID}.json`); } catch { refus(`aucune matière d'enrichissement pour ${ID} (data/fiches-enrichissements/${ID}.json)`); }
if (patch.case_id !== ID) refus('case_id de la matière différent de l’affaire demandée');

const c = lire('data/cases.json').cases.find((x) => x.case_id === ID);
if (!approuve || !c) refus(`${ID} : dossier approuvé ou affaire publique absent`);
if (holdsPour('enrichissement').has(ID)) refus(`${ID} est sous HOLD`);   // D3
const comp = composerEnrichissement({ approuve, patch, statutCarte: c.statut_judiciaire, sourcesAffaire: (c.sources || []).map((s) => s.url) });
if (!comp.ok) refus(comp.refus.length > 1 ? `matière non conforme :\n  · ${comp.refus.join('\n  · ')}` : comp.refus[0]);
const { dossier, ajouts, base, apres, corrections = [], revision = null, anonymisations = [] } = comp;
// Anonymisation d'acteur (30/12/2026) : seule la fonction conservée est montrée — jamais l'ancien acteur.
for (const k of anonymisations) console.log(`  🕶 acteur anonymisé (réaction ${k.index + 1}, fonction conservée : « ${k.fonction} »${k.collectif ? `, rattachement conservé : « ${k.collectif} »` : ''})`);
// Révision rédigée (19/12/2026) : chaque retrait ou remplacement d'étape avec son motif — c'est ce que l'éditeur verra (« Retiré · Motif »).
if (revision) {
  for (const r of revision.retirees) console.log(`  ➖ ${String(r.texte).slice(0, 110)} — ${r.motif}`);
  for (const s of revision.sources_retirees) console.log(`  ➖ source ${s.url} — ${s.motif}`);
}
console.log(`${ID} — version approuvée ${base} → version candidate ${apres}`);
// Corrections ciblées (RM-20261218-03) : champ, segment exact avant/après, justification, source — c'est ce que l'éditeur verra dans la proposition.
for (const k of corrections) console.log(`  ✏️ ${k.champ} : « ${k.avant} » → « ${k.apres} » — ${k.justification} (${k.source.media})`);
console.log(`  + ${ajouts.length} étape(s) de chronologie · bloc « Acteur de terrain » : ${(patch.acteurs_de_terrain || []).length} acteur(s), ${compterPoints(patch.acteurs_de_terrain)} point(s)`);
if (apres === base) { console.log(`  rien à ajouter : la version approuvée porte déjà cette matière${patch.corrections ? ' (corrections déjà appliquées)' : patch.revision?.anonymiser_reactions ? ' (anonymisation déjà appliquée)' : ''}`); process.exit(0); }
if (!ECRIRE) { console.log('(plan : rien écrit)'); process.exit(0); }

const sources = [
  ...(c.sources || []).map((s) => ({ url: s.url, media: s.media, publication_date: s.publication_date, origine: 'memoire', acces: 'libre', pertinence: 'CETTE_AFFAIRE' })),
  ...sourcesActeurs(patch.acteurs_de_terrain).map((s) => ({ url: s.url, media: s.media, publication_date: s.d, origine: 'fournie', acces: 'libre', pertinence: 'CETTE_AFFAIRE' })),
  ...(patch.deroule_presse || []).map((e) => ({ url: e.source.url, media: e.source.media, publication_date: e.source.publie_le ?? null, origine: 'fournie', acces: 'libre', pertinence: 'CETTE_AFFAIRE' })),
].filter((s, i, t) => t.findIndex((x) => x.url === s.url) === i)
  .filter((s) => !(revision?.sources_retirees || []).some((r) => r.url === s.url));   // une source retirée par la révision n'est plus présentée comme lue
const generation = {
  contrat: 'enrichissement-redige-1', modele: 'aucun (matière rédigée et attribuée, sans appel modèle)', genere_le: patch.redige_le, qualification: 'A_REVOIR', blocages: [],
  // Points d'attention : ceux de la matière (`attention`), sinon son motif — jamais un texte propre à une autre affaire.
  attention: [
    ...(patch.attention?.length ? patch.attention.map((a) => ({ niveau: a.niveau ?? 'majeur', code: 'ENRICHISSEMENT_REDIGE', texte: a.texte })) : [{ niveau: 'majeur', code: 'ENRICHISSEMENT_REDIGE', texte: `Matière rédigée (sans modèle) : ${patch.motif ?? 'motif non renseigné'}` }]),
    ...(revision ? [{ niveau: 'majeur', code: 'REVISION_REDIGEE', texte: `Révision rédigée (sans modèle, intégrité vérifiée) : ${revision.retirees.length} élément(s) retiré(s) ou remplacé(s) avec motif, dont ${revision.remplacees} remplacement(s)${revision.sources_retirees.length ? ` ; source(s) retirée(s) : ${revision.sources_retirees.map((s) => s.url.replace(/^https:\/\/(www\.)?/, '').split('/')[0]).join(', ')}` : ''}.` }] : []),
    ...(comp.attention || []),   // SITUATION_CONTRADICTOIRE (statut affiché ↔ décision actuelle), calculé sur le dossier produit
    ...(anonymisations.length ? [attentionAnonymisation(anonymisations)] : []),
    ...(corrections.length ? [{ niveau: 'majeur', code: 'CORRECTION_CIBLEE', texte: `Correction ciblée de ${corrections.length} passage(s), sans autre changement (intégrité vérifiée) : ${corrections.map((k) => k.champ).join(', ')}` }] : []),
    // Détecteur de noms (30/12/2026) : point MAJEUR non bloquant sur la version RÉDIGÉE (motif masqué + champ). Placé avant les points mineurs.
    ...[pointNomsDossier(dossier)].filter(Boolean),
    ...((patch.acteurs_de_terrain || []).length || (patch.deroule_ajouts || []).length ? [{ niveau: 'mineur', code: 'DOCUMENTS_D_ACTEUR', texte: 'Les documents d’acteur ne sont pas des sources de presse : ils ne sont ni rattachés à la mémoire de l’affaire ni ajoutés aux sources de la carte.' }] : []),
  ],
  proposition_etat: null, citations_recuperees: 0, requetes_decouverte: [], erreurs_decouverte: [],
  stats: { sources_pertinentes: sources.length, sources_contributrices: sources.length, etapes: dossier.deroule.length, reactions: (dossier.reactions || []).length, inconnues: (dossier.inconnues || []).length, empreinte: apres },
  cout: { appels: 0, cache: 0, input_tokens: 0, output_tokens: 0, usd: 0 }, ecartes: [], hors_perimetre: [], trace: [], sources,
  ...(corrections.length ? { corrections } : {}),
  // Anonymisations déclarées (sans l'ancien acteur) : l'admission de proposer-fiche les revérifie contre la version publique (anonymisationsSeules).
  ...(anonymisations.length ? { anonymisations: anonymisations.map(({ index, acteur, empreinte_reaction, fonction, collectif }) => ({ index, acteur, empreinte_reaction, fonction, collectif })) } : {}),
  // Retraits MOTIVÉS de la révision : le message de proposition les affiche avec leur motif (même champ que la fusion d'une régénération).
  ...(revision ? { acquis: { precedent_hash: base, inchange: false, retirees: revision.retirees, conservees: [], references_ajoutees: [], devenues_secondaires: [], enrichies: [], divergences: [], ambigues: [], non_relues: [],
    reactions_conservees: (dossier.reactions || []).length, reactions_ajoutees: 0 }, revision: { sources_retirees: revision.sources_retirees } } : {}),
};
const sortie = new URL('../data/fiches-generees/', import.meta.url);
mkdirSync(sortie, { recursive: true });
writeFileSync(new URL(`${ID}.json`, sortie), JSON.stringify({ version: 'fiche-generee-1', case_id: ID, dossier, generation }, null, 2));
const rendu = rendreMarkdown({ c, dossier, generation }, { complet: false });
const docs = new URL('../docs/industrialisation/fiches-generees/', import.meta.url);
mkdirSync(new URL('versions/', docs), { recursive: true });
writeFileSync(new URL(`${ID}.md`, docs), rendu);
writeFileSync(new URL(`versions/${ID}-${apres}.md`, docs), rendu);
console.log(`écrit : data/fiches-generees/${ID}.json (local) · docs/industrialisation/fiches-generees/versions/${ID}-${apres}.md`);
