#!/usr/bin/env node
// scripts/qa/test-angle-mort-institutionnel.mjs — angle mort institutionnel de la maintenance autonome (audit Dot du 23/12/2026 : 0/13 apports institutionnels).
// Aucun réseau, aucune base. Titres et phrases tirés des articles réels de l'échantillon (lus le 26/12/2026).
// Usage : node scripts/qa/test-angle-mort-institutionnel.mjs
import { requetesVeille, titreDeRepli, router, construireContexte } from '../lib/routage-veille.mjs';
import { extraireReactions, mesuresDeTexte } from '../lib/evenement-institutionnel.mjs';
import { digestEcartes, agreger, lignesDigest, titreCourt } from '../lib/digest-ecartes.mjs';

let ok = 0; let ko = 0;
const verifie = (nom, cond, detail = '') => { if (cond) { ok++; console.log(`  ✓ ${nom}`); } else { ko++; console.log(`  ✗ ${nom}${detail ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ''}`); } };
console.log('Angle mort institutionnel — requête institutionnelle, repli des affaires anonymes, vocabulaire, digest des écartés\n');

const NOW = Date.parse('2026-11-21');
const beauvais = { case_id: 'FR-2026-0149', etablissement: 'périscolaire non nommée', commune: 'Beauvais', role_mis_en_cause: 'animateur périscolaire', statut_judiciaire: 'mise en examen', sources: [{ publication_date: '2026-11-19' }] };
const tarnos = { case_id: 'FR-2026-0115', etablissement: 'Centre de loisirs municipal de Tarnos', commune: 'Tarnos', role_mis_en_cause: 'animateur périscolaire', statut_judiciaire: 'mise en examen', sources: [{ publication_date: '2026-07-16' }] };
const dormante = { ...tarnos, case_id: 'X-1', sources: [{ publication_date: '2026-03-01' }] };
const paris = { case_id: 'POC-05', etablissement: 'École maternelle Alphonse-Baudin', commune: 'Paris 11e', role_mis_en_cause: 'animateur périscolaire', statut_judiciaire: 'relaxe / non-lieu / classement', sources: [{ publication_date: '2026-11-10' }] };

// 1. Requêtes
const qb = requetesVeille(beauvais, { now: NOW });
verifie('affaire anonyme : marquée `anonyme` (le repli commune part même si la recherche « en avant » n\'est pas maigre)', qb.anonyme === true && !!qb.repliCommune);
verifie('affaire active : requête institutionnelle bornée (commune + réponse publique + sujet, when:45d)', /^beauvais \(mairie OR ville .* when:45d$/.test(qb.institutionnelle || ''), qb.institutionnelle);
verifie('affaire nommée : jamais `anonyme`', requetesVeille(tarnos, { now: Date.parse('2026-07-18') }).anonyme === false);
verifie('affaire dormante (aucune source dans la fenêtre) : aucune requête institutionnelle (budget)', requetesVeille(dormante, { now: Date.parse('2026-07-18') }).institutionnelle === null);
verifie('ville à arrondissements : aucune requête institutionnelle (« Paris » + « mairie » = toute la capitale)', requetesVeille(paris, { now: NOW }).institutionnelle === null);
verifie('les requêtes judiciaires sont inchangées (avant / ouverte)', qb.avant.startsWith('Beauvais (') && qb.ouverte === 'Beauvais when:45d');

// 2. Filtre de titre « institution » (titres réels des apports, et bruit réel de la même requête)
const ctxT = requetesVeille(tarnos, { now: Date.parse('2026-07-18') }).repliCtx;
const ctxB = qb.repliCtx;
verifie('gardé : « Animateur soupçonné de viol et agressions sexuelles à Tarnos : des soutiens psychologiques mis en place… » (actu.fr, 17/07)',
  titreDeRepli('Animateur soupçonné de viol et agressions sexuelles à Tarnos : des soutiens psychologiques mis en place pour les familles - actu.fr', 'institution', ctxT));
verifie('gardé : « À Beauvais, un animateur du centre L\'Astuce mis en examen : 6 familles avaient signalé… » (L\'Observateur de Beauvais, 20/11)',
  titreDeRepli('À Beauvais, un animateur du centre L\'Astuce mis en examen : 6 familles avaient signalé « un comportement inadapté » - L\'Observateur de Beauvais', 'institution', ctxB));
verifie('écarté : « 2h de stationnement gratuit dans le centre-ville de Beauvais pour son Black Friday » (bruit réel de la commune)',
  !titreDeRepli('2h de stationnement gratuit dans le centre-ville de Beauvais pour son Black Friday - Le Parisien', 'institution', ctxB));
verifie('écarté : titre qui ne nomme pas la commune', !titreDeRepli('La mairie annonce des mesures après la suspension d\'un animateur - Ouest-France', 'institution', ctxB));

// 3. Routage inchangé pour le judiciaire : un titre institutionnel ne devient jamais un acte
const ctx = construireContexte({ fiches: [tarnos] });
const r = router({ titre: 'Violences sexuelles dans un centre de loisirs : la Ville de Tarnos annonce la création d\'un fonds d\'urgence', published: '2026-07-18', fiche: tarnos, ctx });
verifie('un titre de réponse municipale ne porte aucun acte judiciaire (U1, continue vers la lecture)', r.route === 'UNCERTAIN' && r.actes.length === 0, r);

// 4. Vocabulaire fermé : formes réelles, même libellé, rien de judiciaire
verifie('« des soutiens psychologiques mis en place » → information_familles', mesuresDeTexte('des soutiens psychologiques mis en place pour les familles').includes('information_familles'));
verifie('« cellule d\'urgence médico-psychologique » → information_familles', mesuresDeTexte('La ligne de la cellule d\'urgence médico-psychologique est active').includes('information_familles'));
verifie('« les six familles … ont été reçues individuellement » → information_familles',
  mesuresDeTexte('Ainsi, les six familles dont les enfants ont signalé le comportement ont été reçues individuellement par la Direction de la vie éducative.').includes('information_familles'));
verifie('« renforcer des contrôles » / « renforcement des contrôles » → renforcement_encadrement', mesuresDeTexte('La Ville annonce le renforcement des contrôles des personnels.').includes('renforcement_encadrement'));
verifie('aucun acte judiciaire ajouté au vocabulaire institutionnel (« mis en examen » n\'est pas une mesure)', mesuresDeTexte('Un animateur a été mis en examen et placé sous contrôle judiciaire.').length === 0);
const faits = extraireReactions('Tarnos : des soutiens psychologiques\n\nLa mairie de Tarnos a mis en place des soutiens psychologiques pour les familles du centre de loisirs municipal de Tarnos.', { etablissement: tarnos.etablissement, commune: 'Tarnos', lieAffaire: true, anneeRef: '2026-07-17' });
verifie('extraction : libellé FERMÉ (jamais le texte de l\'article)', faits.length === 1 && /^Selon la presse, des mesures d’information et d’accompagnement des familles/.test(faits[0].libelle_public), faits);

// 5. Digest des écartés
const detail = [
  { case_id: 'FR-2026-0149', sorties: [{ ecartes: [
    { route: 'CONTEXT_ONLY', regle: 'C3_SANS_VOCABULAIRE_DU_DOSSIER', titre: '2h de stationnement gratuit à Beauvais - Le Parisien', media: 'Le Parisien', published: '2026-11-22' },
    { route: 'CONTEXT_ONLY', regle: 'C1_SYNTHESE', titre: 'Beauvais : la mairie présente son plan d\'action, Jean Dupont s\'explique - Oise Hebdo', media: 'Oise Hebdo', published: '2026-11-23', via: 'institution' }] }] },
  { case_id: 'FR-2026-0115', sorties: [{ claim: { acte: 'NON_QUALIFIE', titres: ['2026-07-17 Des soutiens psychologiques mis en place à Tarnos - actu.fr'], verdict: 'SANS_PREUVE', motif: 'AUCUNE_SOURCE_LISIBLE_NOMMANT_ETABLISSEMENT_ET_COMMUNE', media: 'actu.fr', via_veille: 'institution' } },
    { claim: { acte: 'MISE_EN_EXAMEN', titres: ['2026-07-20 Tarnos : un animateur mis en examen'], statut: 'DEJA_ETABLI', media: 'Sud Ouest' } }] },
];
const dg = digestEcartes(detail, [beauvais, tarnos]);
verifie('digest : 4 écartés, 2 institutionnels, un motif par règle / verdict', dg.total === 4 && dg.institutionnels === 2 && Object.keys(dg.motifs).length === 4, dg);
const tout = JSON.stringify(dg);
verifie('digest : aucun nom de personne (masqué, fail closed) ni URL', !/Dupont|Jean/.test(tout) && !/https?:/.test(tout), tout);
verifie('digest : la commune et le sigle restent lisibles', /Beauvais/.test(tout) && titreCourt('Beauvais : saisine du SDJES par la Ville', beauvais).includes('SDJES'));
verifie('digest : claim écarté par un événement déjà validé compté (son article n\'est pas relu)', dg.motifs['claim DEJA_ETABLI']?.n === 1);
const ag = agreger([dg, dg, null]);
verifie('agrégat 7 j : passages et compteurs additionnés, exemples bornés', ag.jours === 2 && ag.total === 8 && Object.values(ag.motifs).every((m) => m.exemples.length <= 3));
const L = lignesDigest(ag);
verifie('rapport du lundi : institutionnels en tête de bloc, exemples « affaire · média · date · titre »', /dont \*\*4 institutionnel/.test(L[0]) && L.some((l) => /FR-2026-0115 · actu\.fr · 2026-07-17/.test(l)), L);
verifie('rapport du lundi : sans digest → « n/m », jamais 0', /^n\/m/.test(lignesDigest(agreger([]))[0]));

console.log(`\n${ok} réussis, ${ko} échec(s)`);
process.exit(ko ? 1 : 0);
