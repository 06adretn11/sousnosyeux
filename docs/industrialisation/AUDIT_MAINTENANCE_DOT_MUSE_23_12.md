# Audit de la Maintenance — Dot, Muse, maintenance soustractive (23/12/2026)

Ce document restitue le mandat « Audit et amélioration de la Maintenance ».

Il s'appuie sur trois PR :
- PR 255 : blocs de remontées, documentaire ;
- PR 257 : code, Muse et R3b ;
- PR 258 : instruction des remontées. Son rapport détaillé est `INSTRUCTION_REMONTEES_23_12.md`.

**Règle de lecture.** « Qualifiée » ne veut pas dire « traitée et vérifiée en production ». Aucun taux n'est donné quand le dénominateur manque.

## 1. Bilan Dot (parties 1 à 3)

### Décision par remontée

| Décision | Nombre |
|---|---|
| Remontées examinées (registre complet, stock ancien compris) | 54 |
| Correction préparée dans un circuit existant | 12 |
| Déjà intégrée (URL ou commit cité) | 7 |
| Non retenue, motif écrit | 9 |
| Doublon | 1 |
| En attente d'un arbitrage d'Adrien | 9 |
| Qualifiée, décision écrite, sans correction | 14 |
| **Vérifiée en production** | **0** (tout attend les fusions et les GO) |

Deux remontées de Dot étaient inexactes sur le fond :
- La Bourboule : la peine est de 18 mois **avec sursis** ;
- la portée de l'article 47.

Dot est un outil de contestation, pas une source.

### Pages 404

- **Cause racine :** la carte sert 92 affaires, mais une page n'existe que pour les 77 qui ont une fiche approuvée.
- La première fiche n'est proposée que si une source date de moins de 7 jours. Passé ce délai, aucune relance et aucun signal.
- Résultat : **15 affaires** de la carte n'ont pas de page.
- Le correctif de code est décrit dans la PR 258. Il n'est pas appliqué et attend un GO.

### Pourquoi la maintenance a manqué ce que Dot a vu (partie 3)

| Cause | Cas | Correctif |
|---|---|---|
| Collecté mais mal exploité | Muse avait capté les réactions institutionnelles et les mobilisations ; rien n'a été lu (circuit non raccordé), et même lu, rien ne serait sorti (impasses de verdict) | PR 257 |
| Critères trop restrictifs | Motif de piste MOBILISATION trop étroit ; pas de motif « mesure institutionnelle » ; lexique au singulier seulement | PR 257 |
| Contrôle sur la mauvaise surface | R3 « échéance dépassée » portait sur `cases.json` (aucun événement) : Saint-Genès au présent, Soyaux 8/12 | PR 257 (R3b) |
| Défaut de chaîne | Pages 404 : aucune relance de la première fiche après 7 jours ; matière perdue en NO_DESTINATION (0143) | Correctif décrit dans la PR 258, GO requis |
| Limite de couverture des sources | Délibération municipale de Tarnos : PDF scanné sans texte, presse payante | Indétectable avec les moyens actuels ; arbitrage humain |
| Requête vers une source non consultée | Réponses municipales et décisions de conseil : la maintenance cherche par affaire dans la presse ; elle ne consulte ni les sites des communes ni les délibérations | Non corrigé : pas d'infrastructure nouvelle sans preuve de nécessité. Muse et les pistes couvrent une partie |

**La couverture judiciaire est-elle plus mûre que l'institutionnelle ?** Oui, sur l'échantillon Dot du 28/11 au 23/12 (pas de dénominateur national).
- Les 5 événements judiciaires relevés par Dot avaient été captés par la maintenance : verdict de Saint-Genès, 7/12 de Touchard, 4 plaintes de Chambray, classement d'Étuz, BPM de Vandrezanne.
- Les 13 ajouts institutionnels relevés par Dot étaient absents.
- Les défauts judiciaires constatés sont des défauts de **soustraction** : temps présent, échéance passée, doublon. Ce ne sont pas des défauts de détection.

## 2. Bilan Muse (partie 4)

### Entonnoir (13 fichiers, du 11/12 au 23/12)

| Étape | Nombre |
|---|---|
| 1. Publications vues par Muse | **inconnu** (le dépôt ne le dit pas) |
| 2. Transmises | 57 (57 permaliens uniques, de 38 à 53 comptes consultés, 0 compte inaccessible) |
| 3. Conformes au contrat | 55 avant correctif, 57 après (« reprise » acceptée) |
| 4. Lues par la production | **0** : aucun workflow ne passait la lecture, aucun secret |
| 5 à 10. Qualification → notification → décision → publication | 0 en production |

Le zéro de production est une **absence de traitement**, pas une absence de signal pertinent.

### Rejeu à sec des 57 publications réelles

Ce rejeu n'a touché ni la base, ni le réseau, ni Telegram.

| Verdict | Avant correctif | Après correctif |
|---|---|---|
| Position générale | 34 | 30 |
| Hors périmètre | 14 | 8 |
| Rattachement suspendu | 5 | 1 |
| Annonce transversale | 2 | 2 |
| Rejet de format | 2 | 0 |
| **Piste à qualifier** | 0 | **14** |
| **Signal de veille d'affaire** | 0 | **2** (Vandrezanne ; Saint-Dominique, cour d'appel le 24/12) |
| Proposition directe | 0 | 0 (voulu : une publication Instagram ne suffit jamais à publier) |

Les pistes couvrent notamment :
- Grégoire : trombinoscope, lettre au ministre sur le TAJ ;
- Raguenel : budget et cloisons ;
- Opération doudou ;
- la réponse de Rouen ;
- l'audience au Conseil constitutionnel ;
- la réunion MeTooÉcole ;
- l'observatoire de la DASCO et la grève du 14e ;
- Riaumont/Liévin, affaire possible hors carte.

**Faux négatifs restants**
- 1 seul identifié de façon certaine : Saint-Ouen, protocole LUCIDE, toujours classé hors périmètre.
- Les 30 « positions générales » n'ont pas été requalifiées une à une après correctif. Le taux de faux négatifs n'est donc pas calculé.

**Faux positif corrigé :** « violences volontaires » à Liévin était rattaché à la fiche « Volontaires » de Paris 15e. Une garde de commune l'écarte désormais.

**Distinction maintenue :** un signal insuffisant pour publier peut suffire à lancer une recherche. C'est le rôle des pistes et de la veille, sous preuve de presse.

### Limites de couverture de Muse

- Le volume vu par Muse est inconnu.
- La sélection de comptes est faite par Muse : 53 comptes suivis, dont seulement 8 au registre (6 vérifiés).
- Le biais Paris et militantisme associatif est fort. Les communes rurales et les institutions n'ont pas de compte suivi.
- Les identités ne sont pas vérifiées pour 44 publications : ce sont des pistes, jamais des paroles publiables.

### Mandat correctif à transmettre à Muse

1. Provenance : écrire `repartage` (pas `reprise`). La lecture tolère l'ancienne forme.
2. Toujours renseigner `commune` et `etablissement` quand la publication les nomme. Exemple : Saint-Dominique est arrivé avec `commune: null`.
3. `source_primaire_url` dès que la publication cite ou montre un article de presse.
4. `date_du_fait` quand une échéance est annoncée (audience, conseil, rassemblement).
5. Ajouter au fichier quotidien le nombre de publications **vues** par compte (étape 1 de l'entonnoir).
6. Heure de dépôt : le code attend 17 h, alors que les dépôts arrivent vers 7 h 30. Ce n'est pas bloquant ; à aligner.

## 3. Maintenance soustractive (partie 5)

| Cas | Avant | Après (PR 257) |
|---|---|---|
| Audience passée sans suite | Non détecté (préfixe « À venir : » seulement) | Alerte R3b ANNONCE_ECHUE_SANS_SUITE (Soyaux) |
| Détention provisoire au présent | Non détecté | Alerte R3b ETAT_AU_PRESENT_PERIME (Saint-Genès) |
| Échéance annoncée en double | Non détecté | Alerte R3b ANNONCE_EN_DOUBLE (Soyaux, Touchard) |
| Mesure annoncée échue | Ligne dérivée « sans confirmation » (existant) | Inchangé ; R3b couvre les formes datées tournées vers l'avenir |
| En-tête contredit par le contenu (Étuz) | Pont fiche → carte (existant) | Arbitrage Étuz demandé (PR 258) |
| Procédures distinctes (Étuz, Montauban) | — | Arbitrages écrits (PR 258) |

- **R3b sur le corpus réel :** 4 alertes sur 3 fiches, 0 faux positif sur 78 dossiers.
- R3b ne corrige rien : une échéance passée n'est pas la preuve de sa réalisation.
- La correction passe par une source et un GO. Les matières 0061 et 0137 sont prêtes dans la PR 258.

## 4. Améliorations : problème, cause, correctif, preuve, coût, risque

| Amélioration | Cause racine | Preuve | Coût | Risque de régression |
|---|---|---|---|---|
| Raccordement de Muse | Aucun workflow ni secret | `diagnostic-muse` : NON_RACCORDE → RACCORDE_EN_CI | 1 appel GitHub par jour lu ; 0 appel modèle | Faible. Sans secret : ACCES_DEPOT_ABSENT, le cycle continue |
| Pistes et veille depuis Muse | Verdicts en impasse | Rejeu : 14 pistes, 2 veilles ; test M | Au plus une ligne de piste par permalien ; la veille reprend la chaîne de preuve existante | Bruit de pistes : la notification groupée existante plafonne |
| Garde de commune | Rattachement lexical | Riaumont écarté ; test M | Nul | Commune absente : pas de filtre (comportement inchangé) |
| R3b | Contrôle sur une surface vide | 4 alertes, 0 faux positif ; test d'échéance | Nul (QA) | Alerte non bloquante |
| Relance des premières fiches (404) | Fenêtre de 7 jours | 15 affaires sans page | Plafond par jour à fixer | **Non appliquée, GO requis** |

## 5. Non-régression

- **Local :** les tests Muse, de veille des réactions et d'échéance passent ; `run-all` aussi, sauf le test du script social, qui exige `node_modules` absent du worktree (fichier non touché).
- **CI :** fait foi pour la PR 257.
- Discovery, Telegram, publication et social : aucun fichier touché par la PR 257.
- **Réveils Neon :** la lecture de Muse se fait dans l'étape B, déjà gardée par `garde-passage`. Aucun réveil supplémentaire.
- **Reprise des signaux :** un échec d'écriture de piste n'est pas mémorisé et le signal est relu au passage suivant. La fenêtre de 14 jours rattrape le stock une fois.

## 6. GO groupés

1. Fusionner la PR 255 (documentaire, CI verte), puis la 258, puis la 257.
2. Créer le secret `SNY_MUSE_INBOX_TOKEN` : jeton fine-grained, Contents en lecture seule, dépôt `06adretn11/sny-muse-inbox` uniquement.
3. Lancer `sny-maj-fiches` :
   - `enrichir` pour 0061, 0137, 0154, 0157 ;
   - `regenerer` pour 0115, 0005, 0148, 0149, 0155 ;
   - `designee` pour 0143.
4. Arbitrages :
   - Étuz : état de la carte ;
   - Montauban ;
   - libellés de Courbevoie et de Beauvais ;
   - Tarnos : délibération du 10/11 à relire ;
   - 0151 : « cette mère » ;
   - 0150 ;
   - parquet de Dax ;
   - digest des éléments écartés.
5. Relance des premières fiches pour les 15 affaires sans page : GO sur le correctif de code décrit dans la PR 258.
6. Urgent : Saint-Dominique (FR-2026-0005), audience en cour d'appel le 24/12, à suivre dès le compte rendu de presse.
