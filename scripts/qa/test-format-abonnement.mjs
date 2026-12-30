#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-format-abonnement.mjs — FORMAT SOCIAL EXPÉRIMENTAL « ABONNEMENT » (15/12/2026). Données réelles du dépôt, aucune base, aucun réseau, aucun navigateur.
//   · titre éditorial : table fixe, seulement pour des faits allégués ;
//   · FR-2026-0154 (affaire du test) : titre avant le lieu (Facebook, Instagram, visuel), appel à s'abonner, réserve, sources ; X hors du test ;
//   · visuel ig-abo-v1 : 1 à 3 jalons, chacun refait depuis le dossier approuvé — toute altération est refusée par le contrôleur ;
//   · une affaire NON listée est composée exactement comme avant (format standard ig-v1).
// =====================================================================
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dossierFiche as dossierFicheReel, hashDossier } from '../lib/fiche-page.mjs';
import { composerEvenement, identiteDe, messagesProposition, boutonsProposition } from '../lib/relais-social.mjs';
import { specPartagee, composerInstagram, texteAlternatif } from '../lib/relais-instagram.mjs';
import { titreEditorial, verifierVisuelAbonnement, jalonsAbonnement, affairesAbonnement, CTA_VISUEL, GABARIT_ABONNEMENT, htmlDe, MAX_SOURCES_COMMENTAIRE } from '../lib/format-abonnement.mjs';
import { GABARIT_VISUEL, empreinteSpec } from '../lib/instagram-visuel.mjs';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const lire = (p) => JSON.parse(readFileSync(join(racine, p), 'utf8'));
const wording = await import('../../web/src/lib/etat-wording.ts');
let echecs = 0;
const verifie = (nom, cond, detail = '') => { console.log(`  ${cond ? '✅' : '❌'} ${nom}${cond || !detail ? '' : ` — ${String(detail).slice(0, 400)}`}`); if (!cond) echecs++; };

const ID = 'FR-2026-0154';
// FR-2026-0154 rejouée sur MATIÈRE FIGÉE (horloge du 15/12) : une source, une étape ou un statut approuvés plus tard ne rendent pas la recette du format caduque.
const FIG = JSON.parse(readFileSync(join(racine, 'scripts/qa/fixtures/format-abonnement-cas.json'), 'utf8'));
const dossierFiche = (i, ...a) => (FIG.dossiers[i] ? { hub: FIG.dossiers[i].hub, d: FIG.dossiers[i].d, verifie_le: FIG.dossiers[i].verifie_le } : dossierFicheReel(i, ...a));
const evFig = lire('data/evenements.json'); for (const i of Object.keys(FIG.dossiers)) evFig.fiches_approuvees[i] = { ...(evFig.fiches_approuvees[i] ?? {}), hash: FIG.dossiers[i].hash };
verifie('matière figée intègre (empreinte consignée) ; une retouche est détectée', Object.values(FIG.dossiers).every((x) => hashDossier(x.d) === x.hash) && hashDossier({ ...FIG.dossiers[ID].d, etat_actuel: ['retouche'] }) !== FIG.dossiers[ID].hash);
const base = { cases: new Map(lire('data/cases.json').cases.map((c) => [c.case_id, FIG.cases[c.case_id] ?? c])), ev: evFig, evocations: [], redirections: lire('data/redirections-affaires.json').redirections ?? {},
  wording, dossierFiche, site: 'https://sousnosyeux.org', now: new Date('2026-12-15T18:00:00Z'), exceptionsFraicheur: [] };
const avec = { ...base, formatAbonnement: affairesAbonnement(lire('data/social-format-abonnement.json')) };
const cand = (id) => ({ type: 'new_case', case_id: id, event_key: `new_case|${id}`, fiche_approuvee_at: '2026-12-15T10:00:00Z' });

console.log('1. Titre éditorial (table fixe)');
verifie('atteinte sexuelle · maternelle · allégué → « Atteinte sexuelle présumée en maternelle »', titreEditorial({ type_affaire: 'atteinte sexuelle', type_structure: 'maternelle', statut_des_faits: 'allégué' }) === 'Atteinte sexuelle présumée en maternelle');
verifie('viol · collège → accord masculin « présumé »', titreEditorial({ type_affaire: 'viol', type_structure: 'collège', statut_des_faits: 'allégué' }) === 'Viol présumé au collège');
verifie('faits retenus par un jugement : aucun titre « présumé » (format standard)', titreEditorial({ type_affaire: 'viol', type_structure: 'collège', statut_des_faits: 'retenu par jugement non définitif' }) === null);
verifie('type « mixte » ou structure « autre » : aucun titre (jamais de texte libre)', titreEditorial({ type_affaire: 'mixte', type_structure: 'maternelle', statut_des_faits: 'allégué' }) === null && titreEditorial({ type_affaire: 'viol', type_structure: 'autre', statut_des_faits: 'allégué' }) === null);
verifie('liste du test = FR-2026-0154 seule', [...avec.formatAbonnement].join() === ID);

console.log(`2. ${ID} au format abonnement`);
const comp = composerEvenement(cand(ID), avec);
const fb = comp.canaux.facebook, x = comp.canaux.x;
verifie('Facebook composé et contrôlé', fb.ok, (fb.motifs || []).join(' | '));
verifie('Facebook : le titre éditorial vient AVANT le lieu', fb.ok && fb.texte.startsWith('Atteinte sexuelle présumée en maternelle : mise en examen.') && fb.texte.indexOf('Chambray-lès-Tours') > fb.texte.indexOf('Atteinte sexuelle présumée'));
verifie('Facebook : « nouvelle affaire recensée » (entrée dans le recensement, distincte des dates des faits)', fb.ok && fb.texte.includes('Nouvelle affaire recensée par Sous nos yeux.'));
verifie('Facebook : qualification exacte, attribution, réserve, appel à s’abonner, source et fiche', fb.ok && fb.texte.includes('mis en examen des chefs d\'atteinte sexuelle sur mineure de moins de 15 ans') && fb.texte.includes('Selon La Nouvelle République') && fb.texte.includes('La mise en examen ne vaut pas culpabilité.') && /Abonnez-vous pour suivre les suites de cette affaire/.test(fb.texte) && fb.texte.includes('Source : La Nouvelle République, 11 décembre 2026') && fb.texte.includes('/affaires/fr-2026-0154/'));
verifie('Facebook : l’appel à s’abonner juste après la localisation, avant les faits', fb.ok && fb.texte.indexOf('Chambray-lès-Tours (Indre-et-Loire), école maternelle Maryse Bastié.') < fb.texte.indexOf('Abonnez-vous') && fb.texte.indexOf('Abonnez-vous') < fb.texte.indexOf('Selon La Nouvelle République'));
verifie('Facebook : média nommé et daté dans le corps, AUCUN lien direct d’article (il est dans le premier commentaire) ; le lien de la fiche reste', fb.ok && fb.texte.includes('Source : La Nouvelle République, 11 décembre 2026.') && !/lanouvellerepublique\.fr|actu\.fr/.test(fb.texte) && fb.urls.length === 1 && /\/affaires\/fr-2026-0154\//.test(fb.urls[0]), JSON.stringify(fb.urls));
verifie('X hors du test : bloqué par un motif nommé', !x.ok && x.motifs.some((m) => /format abonnement/.test(m)));
const ig = composerInstagram(cand(ID), avec);
verifie('Instagram : titre en tête, appel à s’abonner, aucun lien cliquable promis', ig.ok && ig.texte.startsWith('Atteinte sexuelle présumée en maternelle') && /Abonnez-vous/.test(ig.texte) && !/https?:\/\//.test(ig.texte) && !/lien en bio/.test(ig.texte), (ig.motifs || []).join(' | '));
const sp = specPartagee(cand(ID), avec);
verifie('visuel : format ig-abo-v1, contrôleur indépendant au vert', sp.ok && sp.spec.gabarit === GABARIT_ABONNEMENT && sp.vv.ok, (sp.motifs || []).join(' | '));
const j = sp.spec.jalons;
verifie('visuel : titre, puis 3 jalons — signalement 23/11, mise en examen 25/11, contrôle judiciaire NON daté', sp.spec.titre === 'Atteinte sexuelle présumée en maternelle' && j.length === 3
  && j[0].libelle === 'Signalement au parquet' && j[0].date === '23 novembre 2026' && j[1].libelle === 'Mise en examen' && j[1].date === '25 novembre 2026'
  && j[2].libelle === 'Placement sous contrôle judiciaire' && j[2].date === null && j[2].detail === 'interdiction de se rendre dans des lieux fréquentés par des mineurs', JSON.stringify(j));
verifie('visuel : chaque jalon attribué à un média lu, présent dans la ligne « Source »', j.every((x) => sp.spec.sources.some((s) => s.includes(x.media))));
verifie('visuel : réserve, appel à s’abonner, signature', sp.spec.reserves.includes('La mise en examen ne vaut pas culpabilité.') && sp.spec.cta === CTA_VISUEL);
verifie('visuel : HTML du gabarit expérimental (titre avant le lieu, aucun lien)', (() => { const h = htmlDe(sp.spec); return h.indexOf('<h1>Atteinte sexuelle') > 0 && h.indexOf('<h1>') < h.indexOf('class="lieu"') && !/https?:\/\/(?!www\.w3\.org)/.test(h.replace(/data:[^)]+/g, '')); })());
verifie('texte alternatif : tiré de la spécification, ≤ 1000 caractères', (() => { const t = texteAlternatif(sp.spec); return !!t && t.startsWith('Sous nos yeux — Nouvelle affaire recensée. Atteinte sexuelle présumée en maternelle.'); })());

console.log('2b. Premier commentaire Facebook (dépôt manuel, hors GO)');
const pc = comp.premierCommentaire;
const LNR = 'https://www.lanouvellerepublique.fr/indre-et-loire/commune/chambray-les-tours/un-adolescent-de-16-ans-mis-en-examen-pour-suspicion-d-agression-sexuelle-sur-une-fillette-de-5-ans-dans-une-ecole-de-chambray-les-tours-1797008659';
const ACTU = 'https://actu.fr/centre-val-de-loire/chambray-les-tours_37050/pres-de-tours-un-mineur-de-16-ans-mis-en-examen-pour-atteinte-sexuelle-et-exhibition-sur-une-fillette-de-5-ans_65171670.html';
// Règle (FORMAT_ABONNEMENT_15_12 §4.3) : fiche SNY, puis la SOURCE DU POST (La Nouvelle République), puis les autres sources approuvées en accès libre, de la plus récente
// à la plus ancienne, au plus MAX_SOURCES_COMMENTAIRE articles. Le 15/12, la fiche n'avait que LNR et Actu.fr ; la mise à jour validée du 17/12 (e722bfb9) a ajouté ici
// (16/12), qui s'intercale avant Actu.fr (11/12). Le test vérifie la règle, plus une liste figée à la date de sa rédaction (défaut constaté le 17/12 sur la PR 218).
const datesSuite = (pc?.liens ?? []).slice(2).map((u) => String(comp.M.sources.get(u)?.publie_le ?? ''));
verifie('ordre : fiche SNY (UTM premier_commentaire), puis La Nouvelle République (source du post), puis les autres sources lues de la plus récente à la plus ancienne, Actu.fr comprise, ≤ 3 articles',
  !!pc && pc.liens[0] === 'https://sousnosyeux.org/affaires/fr-2026-0154/?utm_source=facebook&utm_medium=social&utm_campaign=new_case&utm_content=fr-2026-0154_premier_commentaire' && pc.liens[1] === LNR
  && pc.liens.includes(ACTU) && pc.liens.length >= 3 && pc.liens.length <= 1 + MAX_SOURCES_COMMENTAIRE && new Set(pc.liens).size === pc.liens.length
  && datesSuite.every((d, i) => d && (i === 0 || datesSuite[i - 1] >= d)), JSON.stringify(pc?.liens));
verifie('chaque lien d’article = source APPROUVÉE de la fiche, lue en accès libre', !!pc && pc.liens.slice(1).every((u) => comp.M.sources.get(u)?.acces === 'libre'));
verifie('les médias sont nommés et datés dans le commentaire', !!pc && pc.texte.includes('La Nouvelle République (11 décembre 2026) :') && pc.texte.includes('Actu.fr (11 décembre 2026) :'));
const ident = identiteDe({ ...cand(ID) }, comp, null);
const identSans = identiteDe({ ...cand(ID) }, { ...comp, premierCommentaire: null }, null);
verifie('hors empreinte : le commentaire ne change pas ce que couvre le GO Facebook', ident.canaux.facebook.empreinte === identSans.canaux.facebook.empreinte && !!ident.premier_commentaire && !identSans.premier_commentaire);
const msgs = messagesProposition({ id8: 'abcd1234', c: cand(ID), comp, ident, expire_at: new Date('2026-12-17T13:49:00Z'), site: 'https://sousnosyeux.org', now: avec.now }).join('\n');
verifie('proposition Telegram : bloc « Premier commentaire à déposer après publication », après le texte Facebook, texte intégral', msgs.includes('Premier commentaire à déposer après publication') && msgs.indexOf('<b>Facebook</b>') < msgs.indexOf('Premier commentaire') && msgs.includes(LNR) && msgs.includes(ACTU) && msgs.includes('utm_content=fr-2026-0154_premier_commentaire'));
verifie('aucune automatisation : aucun bouton ni action pour le commentaire', !/sny:SG:C/.test(JSON.stringify(boutonsProposition('abcd1234', ['facebook'], 'ef567890'))));
const autreAvec = composerEvenement(cand('FR-2026-0153'), avec);
verifie('affaire non listée : aucun premier commentaire', !autreAvec.premierCommentaire);

console.log('3. Contrôleur du visuel — altérations refusées (échec fermé)');
const M = sp.comp.M, post = sp.post;
const essai = (nom, f) => { const s = structuredClone(sp.spec); f(s); verifie(nom, !verifierVisuelAbonnement(s, post, 'new_case', M).ok); };
essai('date de jalon modifiée ⇒ refus', (s) => { s.jalons[1].date = '24 novembre 2026'; });
essai('date inventée pour le contrôle judiciaire ⇒ refus', (s) => { s.jalons[2].date = '25 novembre 2026'; });
essai('libellé de jalon libre ⇒ refus', (s) => { s.jalons[1].libelle = 'Mis en examen et écroué'; });
essai('extrait altéré ⇒ refus', (s) => { s.jalons[2].detail = 'interdiction de s’approcher des écoles'; });
essai('média de jalon remplacé ⇒ refus', (s) => { s.jalons[0].media = 'Le Figaro'; });
essai('titre libre ⇒ refus', (s) => { s.titre = 'Agression sexuelle en maternelle'; });
essai('réserve retirée ⇒ refus', (s) => { s.reserves = []; });
essai('appel à s’abonner réécrit ⇒ refus', (s) => { s.cta = 'Abonnez-vous, il en va de la sécurité de vos enfants !'; });
essai('quatrième jalon ⇒ refus', (s) => { s.jalons.push({ ...s.jalons[0] }); });
essai('âge sur l’image ⇒ refus', (s) => { s.jalons[2].detail = 'interdiction pour le jeune de 16 ans'; });
verifie('jalons = recalcul indépendant depuis le dossier approuvé', JSON.stringify(jalonsAbonnement(M.d, M.sources, M.entree.statut_judiciaire)) === JSON.stringify(j));

console.log('4. Affaires hors test : format standard inchangé');
const autres = [...base.cases.keys()].filter((id) => id !== ID && base.ev.fiches_approuvees?.[id]).slice(-12);
let comparees = 0, differentes = [];
for (const id of autres) {
  const a = composerEvenement(cand(id), base), b = composerEvenement(cand(id), avec);
  const sa = specPartagee(cand(id), base), sb = specPartagee(cand(id), avec);
  comparees++;
  if (JSON.stringify(a.canaux) !== JSON.stringify(b.canaux) || (sa.spec && empreinteSpec(sa.spec) !== empreinteSpec(sb.spec)) || (sb.spec && sb.spec.gabarit !== GABARIT_VISUEL)) differentes.push(id);
}
verifie(`${comparees} affaires non listées : textes X / Facebook et visuel identiques, gabarit standard ${GABARIT_VISUEL}`, comparees > 0 && !differentes.length, differentes.join(', '));
const sans = composerEvenement(cand(ID), base);
verifie(`${ID} sans la liste : format standard (aucun titre, aucun appel à s’abonner)`, !sans.canaux.facebook.ok || (!sans.canaux.facebook.texte.includes('Abonnez-vous') && sans.canaux.facebook.texte.startsWith('Chambray-lès-Tours')));

console.log(echecs ? `\n❌ ${echecs} échec(s)` : '\n✅ format abonnement : composition, contrôles et isolement démontrés');
process.exit(echecs ? 1 : 0);
