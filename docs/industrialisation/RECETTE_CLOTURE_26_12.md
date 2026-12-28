# Recette de clôture — Maintenance, Muse, pistes, fiches (mise à jour du 28/12/2026)

Recette unique du chantier ouvert le 26/12. Elle intègre les décisions du 28/12 issues de la contre-expertise. **Elle remplace la version du 26/12** : la liste des 11 commandes et les migrations Étuz de l'ancienne version ne s'appliquent plus telles quelles. Phase de clôture : aucun nouveau chantier structurel. Adrien fait les fusions.

## 1. PR : décisions et ordre de fusion

**Déjà fusionnées :** 255, 257, 260, 261.

| Ordre | PR | Décision du 28/12 | État vérifié le 28/12 |
|---|---|---|---|
| 1 | **267** | Correctif Muse (état du rattrapage, signaux remis à la veille) | Se fusionne sans conflit avec 265. Tests Muse OK. `run-all` QA_PASSED sur 265 + 267 |
| 2 | **258** | GO, sous réserve que les matières soient compatibles avec les dernières versions approuvées | Les 7 matières ont un `base_hash` identique au hash approuvé sur main 4169ebed, et chaque plan sort en code 0 |
| 3 | **259** | GO, sous réserve du contrôle des requêtes Neon et du stock | Uniquement des SELECT, valides contre le schéma. Stock : 15 affaires sans fiche. Réserve de coût ci-dessous |
| 4 | **262** | GO, sauf l'exécution de la matière Étuz | Contient 258. Fusion simulée sur main sans conflit |
| 5 | **265** | **NO GO en l'état → corrigée le 28/12 (3cbb85ec), à valider** | Contient 262. Tests ciblés OK, `run-all` QA_PASSED. **Ne pas appliquer 038/039 avant validation** |
| 6 | **268** | Correction 0151 (empilée sur 265) | `test-correction-donnees` 14/14. Migration 040 non appliquée |
| — | **264** | **HOLD : ne pas fusionner** | Aucun commit de 264 dans 258, 259, 262, 265, 267 ou 268 (vérifié avec `merge-base --is-ancestor`) |

- **Fusionner 265 fusionne aussi 262 et 258**, qu'elle contient : l'ordre ci-dessus reste valable si on fusionne une à une.
- **Réserve de coût de 259 :** `lireMatiereValidee` lit sans filtre d'affaire à chaque passage de `sny-maj-fiches`, tant que la place quotidienne n'est pas consommée. Ce n'est pas un échec ouvert, mais ce coût Neon est à observer au tableau de bord.

## 2. Correctifs livrés le 28/12

Aucun n'est encore déployé : les PR ne sont pas fusionnées. Main 4169ebed est déployé (Workers Builds ✅ à 11:04Z).

- **267, Muse :**
  - un incident technique (`ERREUR_TRAITEMENT`, issue inconnue) ne passe plus pour « non pertinent » et bloque la clôture du rattrapage ;
  - nouvel état `A_INSTRUIRE` pour les corrections et rattachements à instruire, consignés au rapport, qui ne bloquent pas ;
  - la mémoire des permaliens et la clôture sont écrites **après** l'instruction par affaire : un cycle interrompu relit tout au passage suivant, sans doublon ;
  - le rejeu d'une exception sur une publication historique est testé.
- **265, alternative aux poursuites :**
  - la preuve juge la **nature** de l'issue, plus son rang ;
  - l'alternative exige une **clôture après exécution** citée ;
  - la valeur est intégrée aux contrats, à la veille, aux gardes de changement d'état, au pont et au composeur ;
  - le blocage permanent est remplacé par la règle commune ;
  - l'état attendu est vérifié avant et après chaque migration, y compris un UPDATE à 0 ligne.
- **268, 0151 :** exception **nominative** : fichier à empreinte épinglée, seul le champ `facts`, une affaire, propositions ACCEPT. Contrôles d'état avant et après. Aucune ouverture générale.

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

## 4. Commandes encore utiles (après fusion de 262)

Préfixe : `gh workflow run sny-maj-fiches.yml --repo 06adretn11/sousnosyeux --ref main`. Lancer une commande à la fois, puis valider chaque proposition sur Telegram.

1. `-f case=FR-2026-0061 -f enrichir=true`
2. `-f case=FR-2026-0137 -f enrichir=true`
3. `-f case=FR-2026-0154 -f enrichir=true`
4. `-f case=FR-2026-0157 -f enrichir=true`
5. `-f case=FR-2026-0115 -f enrichir=true` — **Tarnos.** La page servie porte encore l'ancienne version approuvée (« sera soumise au vote du prochain Conseil municipal », périmé). La matière distingue le vote du 10/11, la signature et l'application (ces deux dernières non documentées).
6. `-f case=FR-2026-0149 -f enrichir=true` — **Beauvais :** le lieu des faits reste non établi.
7. `-f case=FR-2026-0148 -f regenerer=true`
8. `-f case=FR-2026-0005 -f regenerer=true` — **Saint-Dominique :** REFUSER la proposition si elle rattache la décision du 24/12, faute de preuve d'identité de procédure.

**Retirées de la liste :**
- `0155 enrichir` : suspendue jusqu'à la validation de 265, voir §5.
- `0143 designee` (Courbevoie) et `0150 designee` (Montauban) : la 259 les propose elle-même. 0143 est la première du rattrapage, et 0150 reçoit un message d'arbitrage. Les lancer aussi créerait une double proposition. **GO éditorial** pour ces premières fiches, sous validation éditoriale habituelle.

Aucune commande n'est devenue inutile par une mise à jour déjà faite : aucun `sny-maj-fiches` n'a tourné depuis le 20/12, et les `base_hash` sont inchangés.

## 5. Migrations : seulement après validation

- **Étuz (FR-2026-0155), après validation et fusion de 265 :**
  1. `sny-correction-donnees`, fichier `038_statut_alternative_aux_poursuites.sql` : plan, puis GO-038. Le journal doit afficher « état APRÈS conforme ».
  2. Fichier `039_fr_2026_0155_alternative_aux_poursuites.sql`, affaire `FR-2026-0155` : le plan doit afficher « état AVANT conforme » puis « essai : état APRÈS atteint » ; ensuite GO-039.
  3. `sny-maj-fiches -f case=FR-2026-0155 -f enrichir=true`.
- **0151, après fusion de 268 :** `040_fr_2026_0151_parole_doublon.sql`, affaire `FR-2026-0151` : plan (AVANT conforme, APRÈS atteint), puis GO-040.

## 6. Décisions éditoriales

| Affaire | Décision |
|---|---|
| Étuz (0155) | Décision inchangée ; traitement suspendu jusqu'à 265 corrigée et validée |
| Saint-Dominique (0005) | Ne pas rattacher la décision du 24/12 sans preuve d'identité de procédure |
| Volontaires | Décision publiée conservée |
| 0151 | Correction justifiée, voir 268 et §5 |
| 0016 | Réserve maintenue |
| Tarnos (0115) | GO sur les éléments établis (commande 5) |
| Beauvais (0149) | Lieu des faits non établi (commande 6) |
| Montauban (0150), Courbevoie (0143) | GO pour les premières fiches, via la 259 |

## 7. Points ouverts, sans développement engagé

- **Maintenance soustractive :** `perimesTextuels` n'est utilisé que par la QA (`check-corpus`, R3b, non bloquant). Le sélecteur opérationnel ne l'appelle pas : **la boucle corrective n'est pas démontrée**.
  - Alertes actuelles : 0137 et 0061 (couvertes par les matières de 258) et **0144 (couverte par aucune matière)**. Le « sera soumise au vote » de Tarnos n'est pas détecté.
  - Raccord le plus simple : une ligne au rapport du lundi (identifiant et code), l'action passant par le circuit existant (matière, puis `enrichir`, puis clic). Environ 15 lignes. Non fait.
- **Digest des écartés (264) :** isolable seul, en reprenant le commit f19f7c07 (environ 150 lignes, 1 écriture Neon par jour). Non fait, à décider.
- **Durabilité des « à instruire » Muse :** ils sont consignés au rapport du passage, mais pas relus ensuite. Une correction de Muse non instruite par un humain n'est pas représentée.

## 8. Actions manuelles d'Adrien, dans l'ordre

1. Fusionner 267, puis 258, 259 et 262, en vérifiant chaque fois la CI verte.
2. Lancer les commandes 1 à 8 du §4, une par une.
3. Valider (ou refuser) la correction de 265, puis la fusionner, puis 268.
4. Appliquer les migrations du §5 dans l'ordre (plan puis GO).
5. Rapport du lundi 04/01 : relever les références des 17 pistes Muse et trancher les pistes ouvertes.
