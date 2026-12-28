# Recette de clôture — Maintenance, Muse, pistes, fiches (mise à jour du 28/12/2026, après fusions)

Recette unique du chantier ouvert le 26/12, actualisée après le GO final du 28/12. **Elle remplace toutes les versions précédentes.** Plus aucun développement sur ce chantier : intégration, recette en production et rattrapage éditorial seulement.

## 1. PR : fusionnées le 28/12 (merge commits)

| Ordre | PR | Merge commit sur main | Vérification |
|---|---|---|---|
| 1 | 267 Muse | `fe9dc60d` | CI verte |
| 2 | 259 premières fiches | `16c9a5da` | CI verte |
| 3 | 265 alternative aux poursuites (contient 258 et 262) | `6b3fb2a4` | CI verte ; GitHub a marqué **258 et 262 fusionnées** automatiquement (têtes ancêtres de main) |
| 4 | 268 correction 0151 (reciblée sur main) | `359ac254` | CI complète verte après reciblage (qa + Workers) ; diff contre main limité à ses 4 fichiers |
| 5 | 269 cette recette | — | après actualisation |
| — | **264 : HOLD** | — | Ses 2 commits propres ne sont dans aucune PR fusionnée (`merge-base --is-ancestor`) |

Avant fusion, la séquence 267 → 259 → 265 → 268 → 269 a été simulée sur main 4169ebed : 5 fusions sans conflit, tests ciblés et `run-all` QA_PASSED.
Contenu de 258 et 262 dans 265 : tous leurs fichiers sont identiques, sauf ceux modifiés ensuite par 262, par 265 (Étuz) ou par des PR déjà sur main (223, 255).

## 2. Correctifs déployés

- **267, Muse :** un incident technique (`ERREUR_TRAITEMENT`, issue inconnue) donne `DEFAUT_RACCORDEMENT` et laisse le rattrapage ouvert ; état `A_INSTRUIRE` ; mémoire et clôture écrites après l'instruction par affaire.
- **265, alternative aux poursuites :** la preuve juge la nature de l'issue ; l'alternative exige, dans une même proposition, une mesure nommée, son exécution et la clôture de la même procédure liées entre elles, sans négation ni restriction (sinon relecture humaine, jamais AUTO_APPLICABLE). L'assertion APRÈS du runner est non constante (039/040 applicables).
- **268, 0151 :** exception nominative (empreinte épinglée, seul `facts`, une affaire, propositions ACCEPT), contrôles d'état avant et après. Plan du 28/12 sur Neon (run 52316871680, sans écriture) : AVANT conforme, APRÈS atteint, transaction annulée.

## 3. Recette Muse en production

| Passage | Run | Constat |
|---|---|---|
| 1er (27/12, manuel) | 52116690107 | Rattrapage depuis le 11/12 consigné. 72 signaux : 17 pistes, 2 veilles, 40 positions générales, 6 hors périmètre, 5 déjà traités, 2 rattachements suspendus, 1 annonce |
| **2e (28/12, nominal)** | **52228699753** | 14 fichiers lus (le fichier du 28/12 n'était pas encore attendu). **67 signaux, tous DEJA_TRAITE**, état AUCUN_NOUVEAU_SIGNAL : **aucun doublon, aucun retraitement** |

**Réconciliation individuelle des pistes :**
- Les 8 pistes déjà notifiées (rapport du lundi, run 52264450395, JSON `muse.ouvertes`) correspondent **une à une** à 8 des 20 pistes du rejeu local : publications n° 24, 26, 28, 29, 32, 39, 50 et 63.
- Les **9 pistes non encore notifiées** ne peuvent pas être identifiées sans lecture de Neon. Elles partent à raison de 4 par jour (29, 30 et 31/12) ; le rapport du 04/01 listera toutes les références (JSON complet, la liste Markdown étant tronquée à 25).
- **Écart local / production : 20 → 17 pistes.**
  - Hypothèse arithmétique, **non prouvée** : 5 publications viennent de comptes déjà suivis par la veille Instagram (donc DEJA_TRAITE). Elles expliquent les écarts sur les positions générales et sur la veille.
  - 1 piste locale est passée en rattachement suspendu en production. Cause probable : la liste des fiches et alias de Neon diffère de `cases.json`.
- **Détection :** jugée satisfaisante. Le lexique n'est plus enrichi sur les 70 posts ; la suite se mesure sur les nouveaux posts.

**Charge de revue :**
- 4 pistes notifiées par jour.
- Stock ouvert de 30 pistes, dont 22 notifiées entre le 26/11 et le 16/12 et jamais tranchées.
- La décision passe aujourd'hui par `data/pistes-decisions.json` (vide), avec un motif obligatoire.
- **Aucun mécanisme existant n'est réutilisable tel quel.** Les boutons Telegram sont liés à une ligne de proposition en base, que les pistes n'ont pas. Un bouton « traitée / rejetée » sur le message des pistes serait du petit code neuf (préfixe, gestionnaire, motif par défaut). Il n'est pas fait : il faut d'abord observer la charge réelle.

## 4. Commandes de rattrapage encore utiles

Préfixe : `gh workflow run sny-maj-fiches.yml --repo 06adretn11/sousnosyeux --ref main`. Une commande à la fois, puis validation de chaque proposition sur Telegram.

Contrôle du 28/12 sur main 359ac254 (`enrichir-fiche.mjs` en plan, local, sans Neon) : chaque matière est rédigée sur la **dernière version approuvée** et apporte un vrai changement. Aucune n'a été rendue inutile par une publication récente.

1. `-f case=FR-2026-0061 -f enrichir=true` — 2 étapes d'avant-procès au présent retirées (décision du 10/12 déjà au déroulé)
2. `-f case=FR-2026-0137 -f enrichir=true` — annonce d'audience du 8/12 au futur retirée, doublons
3. `-f case=FR-2026-0154 -f enrichir=true` — 1 étape ajoutée, 1 doublon retiré
4. `-f case=FR-2026-0157 -f enrichir=true` — « une condamnation est rapportée » remplacée par la décision datée
5. `-f case=FR-2026-0115 -f enrichir=true` — **Tarnos :** annonces au futur remplacées par les faits datés (réunion publique du 15/07, avenant approuvé au conseil du 10/11) ; vote, signature et application ne sont pas confondus
6. `-f case=FR-2026-0149 -f enrichir=true` — **Beauvais :** 2 étapes ; le lieu des faits reste non établi
7. `-f case=FR-2026-0148 -f regenerer=true`
8. `-f case=FR-2026-0005 -f regenerer=true` — **Saint-Dominique :** REFUSER la proposition si elle rattache la décision du 24/12, faute de preuve d'identité de procédure

Hors de cette liste : `0155 enrichir` (après 038/039, §5) ; Courbevoie (0143) et Montauban (0150) passent par le rattrapage de la 259 (GO éditorial, validation habituelle ; Montauban : procédures strictement distinguées).

## 5. Migrations : séquence stricte, aucune écriture sans GO

Workflow `sny-correction-donnees` sur `main` : plan (`ecrire=false`) ; écriture seulement avec la confirmation `GO-NNN` d'Adrien.

1. **038** `038_statut_alternative_aux_poursuites.sql` : plan, contrôle, puis **GO-038**. Attendu à l'écriture : « état APRÈS conforme ».
2. **039** `039_fr_2026_0155_alternative_aux_poursuites.sql`, affaire `FR-2026-0155` : plan (« état AVANT conforme », « essai : état APRÈS atteint »), contrôle, puis **GO-039**.
3. Synchronisation, puis vérification sur la carte du statut « Alternative aux poursuites » (pin, filtre, légende).
4. `sny-maj-fiches -f case=FR-2026-0155 -f enrichir=true` : proposition soumise à l'approbation d'Adrien.
5. Cohérence : fiche Étuz, carte, filtres, méthodologie, statistiques (ni condamnation ni relaxe).
6. **040** `040_fr_2026_0151_parole_doublon.sql` : nouveau plan sur l'état réel de Neon, contrôle du périmètre et de l'état attendu, puis **GO-040**.
7. Vérifier que la correction Vandrezanne (0151) est projetée et servie, sans changement des autres faits approuvés.

En cas d'échec : arrêter la séquence concernée, documenter le blocage, aucune correction directe en base.

## 6. Décisions éditoriales

| Affaire | Décision |
|---|---|
| Étuz (0155) | « Alternative aux poursuites », comptée ni comme condamnation ni comme relaxe ; séquence du §5 |
| Saint-Dominique (0005) | Ne pas rattacher la décision du 24/12 sans preuve d'identité de procédure |
| Volontaires | Décision publiée conservée |
| 0151 | Correction justifiée, voir 268 et §5 |
| 0016 | Réserve maintenue |
| Tarnos (0115) | GO sur les éléments établis ; corriger l'annonce obsolète du vote (commande 5) |
| Beauvais (0149) | Lieu des faits non établi (commande 6) |
| Montauban (0150), Courbevoie (0143) | GO pour les premières fiches, via la 259 ; Montauban : procédures strictement distinguées |

## 7. Sujets exclus de ce chantier (ne pas rouvrir)

- PR 264 : HOLD.
- Digest des éléments écartés : HOLD.
- Maintenance soustractive : dette fonctionnelle identifiée, acceptée temporairement (`perimesTextuels` reste QA seule ; alerte 0144 non couverte).
- Optimisation du lexique Muse : STOP.
- Industrialisation du pont Dot → Maintenance : exclue.
- Nouveau mécanisme de gestion des pistes Muse : observer d'abord la charge réelle.

## 8. Reste à faire

1. Commandes 1 à 8 du §4, une par une, validées sur Telegram.
2. Séquence du §5, chaque écriture après son GO.
3. Recette opérationnelle sur les passages nominaux (Muse, rattrapage des fiches, non-régression).
4. Rapport du lundi 04/01 : références des 17 pistes Muse, pistes ouvertes à trancher.
