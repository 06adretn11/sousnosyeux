#!/usr/bin/env node
// =====================================================================
// scripts/qa/test-emetteur-courrier.mjs — un courrier a un ÉMETTEUR, un DESTINATAIRE et un état (annoncé / réalisé) : les trois se vérifient ensemble.
//
// Cas réel du 31/12/2026 (information territoriale envoyée à 06h17, message 2552) : la phrase « Dans un courrier adressé lundi aux parents, la direction des
// affaires scolaires de la Ville de Paris fait état de 22 signalements » était proposée comme « des parents ont annoncé l’envoi d’une lettre » :
//   · ÉMETTEUR et DESTINATAIRE inversés : les parents sont les destinataires, l’émetteur est une administration ;
//   · ÉTAT faux : « adressé lundi » est un courrier déjà envoyé, pas une annonce.
// Règle : une mobilisation n’est attribuée qu’à un collectif qui est l’AUTEUR de l’action (jamais à celui qui la reçoit ni à celui qu’on appelle à agir) ;
// pour un courrier, la présence d’une institution qui n’est pas son destinataire rend l’auteur incertain → aucun libellé fermé (rien d’affirmé, revue humaine).
// Aucune exception par affaire : les cas sont des tournures, pas des noms. Aucun réseau, aucune base, aucun modèle.
// =====================================================================
import assert from 'node:assert/strict';
import { extraireReactions } from '../lib/evenement-institutionnel.mjs';

let n = 0, ko = 0;
const t = (nom, f) => { try { f(); n++; console.log(`  ✓ ${nom}`); } catch (e) { ko++; console.log(`  ✗ ${nom}\n      ${e.message.split('\n')[0]}`); } };
const OPTS = { etablissement: 'École maternelle Les Tilleuls', anneeRef: '2026-12-08', lieAffaire: false, commune: 'Ville-Test' };
const lettres = (phrase) => extraireReactions(phrase, OPTS).filter((f) => f.mesure === 'lettre_ouverte');
const mobilisations = (phrase) => extraireReactions(phrase, OPTS).filter((f) => f.nature === 'mobilisation');

console.log('\n  CAS RÉEL — information territoriale du 31/12/2026, message 2552 (20 Minutes, 08/12/2026)');
const REEL = 'Dans un courrier adressé lundi aux parents, la direction des affaires scolaires de la Ville de Paris fait état de 22 signalements . Quatorze familles évoquent des violences sexuelles sur des enfants.';
t('la mairie écrit aux parents : aucune mobilisation de parents (ils sont destinataires)', () => assert.deepEqual(mobilisations(REEL), []));
t('aucun libellé « ont annoncé l’envoi d’une lettre » ne sort de la phrase réelle', () => assert.ok(!extraireReactions(REEL, OPTS).some((f) => /lettre/.test(f.libelle_public || ''))));

console.log('\n  CAS RÉEL — matière de fiche (France Bleu, 08/01/2026) : un directeur écrit, l’enseignant est la personne mise en cause');
const REEL_DIRECTEUR = 'Selon France Bleu, le directeur de l’époque a envoyé un courrier à la direction du diocèse et l’enseignant s’en est sorti avec une simple mise en garde.';
t('aucune lettre attribuée à « des enseignants et personnels »', () => assert.deepEqual(lettres(REEL_DIRECTEUR), []));

console.log('\n  ÉMETTEUR / DESTINATAIRE');
t('les parents écrivent à la mairie (courrier au maire) : des parents, auteurs', () => {
  const [f] = lettres('Les parents ont adressé un courrier au maire pour demander des explications sur le périscolaire.');
  assert.ok(f, 'fait attendu'); assert.deepEqual(f.acteurs, ['parents']);
});
t('la mairie écrit aux parents : aucune lettre attribuée aux parents', () => assert.deepEqual(lettres('La mairie a adressé un courrier aux parents pour les informer de la suspension.'), []));
t('les parents reçoivent un courrier : aucune lettre attribuée aux parents', () => assert.deepEqual(lettres('Les parents ont reçu un courrier adressé par la Ville la semaine dernière.'), []));
t('une lettre est adressée aux parents par une institution : aucune lettre attribuée aux parents', () => assert.deepEqual(lettres('Une lettre ouverte a été adressée aux parents par le rectorat.'), []));
t('une association demande aux parents d’écrire : ni les parents ni l’association ne sont auteurs d’une lettre', () => assert.deepEqual(lettres('Une association demande aux parents d’écrire une lettre ouverte au maire.'), []));
t('appel à écrire (« invite les parents à signer ») : aucune lettre attribuée', () => assert.deepEqual(lettres('Le collectif invite les parents à signer une lettre ouverte adressée au ministre.'), []));
t('une institution annonce qu’elle écrira aux parents : aucune mobilisation', () => assert.deepEqual(mobilisations('La mairie annonce qu’elle adressera un courrier aux parents dans les prochains jours.'), []));
t('rassemblement « en soutien aux enseignants » : les enseignants ne sont pas les auteurs', () => assert.deepEqual(mobilisations('Un rassemblement en soutien aux enseignants est prévu samedi devant l’école.'), []));

console.log('\n  ANNONCÉ / RÉALISÉ');
t('un courrier a été envoyé par des parents : réalisé', () => {
  const [f] = lettres('Des parents d’élèves ont envoyé un courrier au rectorat la semaine dernière.');
  assert.ok(f, 'fait attendu'); assert.equal(f.realisation, 'réalisée');
});
t('« lettre ouverte adressée au maire » par un collectif de parents : réalisé', () => {
  const [f] = lettres('Dans une lettre ouverte adressée au maire, un collectif de parents réclame une commission.');
  assert.ok(f, 'fait attendu'); assert.equal(f.realisation, 'réalisée');
});
t('des parents vont écrire : annoncé', () => {
  const [f] = lettres('Les parents vont adresser une lettre ouverte au maire.');
  assert.ok(f, 'fait attendu'); assert.equal(f.realisation, 'annoncée');
});

console.log('\n  TÉMOINS (la correction ne supprime pas les mobilisations établies)');
t('des parents se sont rassemblés devant la mairie : rassemblement de parents, réalisé', () => {
  const [f] = mobilisations('Des parents se sont rassemblés devant la mairie de Ville-Test samedi.');
  assert.equal(f?.mesure, 'rassemblement'); assert.equal(f.realisation, 'réalisée'); assert.deepEqual(f.acteurs, ['parents']);
});
t('« à l’appel des parents » (nom, pas verbe) : les parents restent les auteurs du rassemblement', () => assert.deepEqual(mobilisations('Un rassemblement a eu lieu samedi devant l’école à l’appel des parents.')[0]?.acteurs, ['parents']));
t('« à la demande des parents, une lettre a été envoyée » : auteur non écrit → rien d’affirmé', () => assert.deepEqual(lettres('À la demande des parents, une lettre ouverte a été envoyée.'), []));
t('« une lettre ouverte signée par des parents » : des parents, auteurs', () => assert.deepEqual(lettres('Une lettre ouverte signée par des parents a été remise au maire.')[0]?.acteurs, ['parents']));
t('des parents ont lancé une pétition : pétition de parents',() => assert.equal(mobilisations('Des parents ont lancé une pétition pour réclamer des animateurs formés.')[0]?.mesure, 'petition'));

console.log(`\n  ${n} vérification(s) passée(s), ${ko} en échec`);
if (ko) process.exit(1);
