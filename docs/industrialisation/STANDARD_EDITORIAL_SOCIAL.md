# Standard éditorial social — propositions « nouvelle affaire », « évolution » et fond

Version du 28/12/2026 (mission « Amélioration éditoriale de la maintenance sociale »). Ce standard décrit ce que le code applique. Il ne remplace pas la doctrine sociale (A–F), qui reste inchangée.

## 1. Grille en cinq dimensions

| | Dimension | Règle |
|---|---|---|
| A | **Accroche** | Lieu, établissement public, puis le libellé fixe de l'étape et la qualification (« plainte déposée pour des faits présumés d'attouchements sexuels »). Aucune date déduite du déroulé dans le libellé (arbitrage du 29/12 : une date d'étape n'est pas forcément celle de l'acte) ; la date reste celle écrite dans la phrase approuvée. Une date structurée rattachée à l'acte est hors périmètre. |
| B | **Nature des faits** | Seulement si une phrase approuvée la porte. Jamais depuis un titre, une URL, un slug ou une catégorie (« atteinte sexuelle » n'est pas une qualification). Si elle est absente, la proposition le signale sur Telegram (Vigilance) pour une correction de fiche. |
| C | **Évolution** | L'étape judiciaire telle que documentée : requise, délibéré et prononcée restent distincts. Rien n'est inféré sur la finalité. |
| D | **Réponses institutionnelles** | Un seul contexte affiché (`MAX_CONTEXTE_AFFICHE = 1`), choisi par fonction. Ordre : (1) mesure visant la personne (suspension, éloignement…), (2) enquête administrative, (3) mobilisation ou autre, (4) annonce. Toujours attribuée (« selon média » ou « Selon média, … »). On distingue demandée / annoncée / décidée / mise en œuvre / résultat : une demande n'est pas une mesure, une annonce n'est pas une décision, une négation (« n'a été ni suspendu ») n'est pas une mesure. Une enquête incertaine (« si une enquête »), niée (« nie… ») ou terminée (« terminée », « close ») n'est pas une réponse en cours. Ce classement ordonne l'affichage ; il ne constate rien : la phrase approuvée est reprise telle quelle et la lecture Telegram dit « mentionnée / rapportée — à vérifier dans la phrase citée », jamais « décidée ». |
| E | **Intérêt du suivi** | Un seul appel à suivre, **générique** : « Retrouvez la chronologie de cette affaire, ses évolutions judiciaires et les sources sur Sous nos yeux ». L'appel propre à l'enquête administrative a été **retiré** le 29/12/2026 : savoir par expression qu'une enquête est décidée s'est révélé impossible à garantir (« doit préciser si une enquête… », « nie avoir déclaré… », « …désormais terminée »). Toute personnalisation de l'appel se fait à la main, dans une création enrichie. Un appel hors liste de gabarits est refusé par `verifierPost`. |

## 2. Priorités par type de proposition

- **Nouvelle affaire** :
  - fait central et étape datée ;
  - puis la réponse institutionnelle la plus forte ;
  - les réponses issues du déroulé approuvé, sans attribution textuelle, sont admises avec « (selon média de la fiche) » ;
  - 3 lignes de source au plus.
- **Évolution** : l'évolution elle-même. Les assouplissements « nouvelle affaire » ne s'appliquent pas (pas de contexte d'un autre média, pas de plafond de sources modifié).
- **Fond (Paris)** : l'accroche sociale approuvée si elle existe, sinon la question documentaire (§7).

## 3. Par réseau

| Réseau | Règle |
|---|---|
| Instagram | Légende complète : fait, contexte, réserve, sources. Visuel 1080×1350. |
| Facebook | Même structure, 1400 caractères au plus. Le premier commentaire est respecté. La réserve n'est jamais coupée. |
| X | 280 caractères pondérés. Options bonus (contexte) seulement si tout tient. **Jamais de réserve retirée** ; la ligne Source peut être retirée si le lien reste. |
| — | Aucun DM, aucune programmation externe. |

## 4. Telegram — bloc « 🧭 Lecture éditoriale »

- Il est séparé des textes publiés et se présente comme une aide à la décision. **Il n'est jamais un GO.**
- Contenu :
  - Angle ;
  - Information centrale ;
  - Suite documentée, À suivre, Mobilisation, chacune marquée « visuel + légendes » ou « légendes seulement » ;
  - Non retenu (3 au plus, avec motif) ;
  - Vigilance (nature des faits absente) ;
  - « Création manuelle possible (hors GO) ».
- Contraintes :
  - pas de nouveau bouton ;
  - pas de notification supplémentaire ;
  - 4096 caractères au plus. Le bloc passe en version compacte, ou est omis, plutôt que d'ajouter un message.

## 5. Visuels

- La charte reste inchangée :
  - couleurs #FAF9F6, #1A1A1A, #E63946 ;
  - polices Playfair Display, DM Sans, DM Mono ;
  - formats 1080×1350 et 1600×900.
- Contrôles de collision et de débordement maintenus. Un texte qui ne tient pas donne une carte refusée, jamais un texte coupé.
- Le visuel ne montre pas une « suite » sans son attribution.

## 6. Valeurs techniques

- **Aucune valeur technique de présentation** (« autre non nommée », « non nommé »…) dans un texte ou un visuel.
- Ordre de repli : le nom public, sinon la catégorie si elle est établie, sinon le lieu seul (ligne établissement omise).
- Le contrôle est intégré à `verifierPost` et `verifierVisuel`.
- Une phrase **approuvée** qui contient ce type de valeur n'est pas réécrite. Elle relève d'une correction de fiche.

## 7. Accroche sociale (fond Paris)

- Champ facultatif `accroche_sociale` d'un thème ou d'un item de suivi.
- **Une** question, environ 65 caractères, sans chiffre, sans fait nouveau, sans troncature.
- Jamais générée. Approuvée par Adrien, puis inscrite dans la page.
- Hors empreinte : refus, délais et doublons ne sont pas contournables.
- Un changement d'accroche change les textes, ce qui invalide un GO antérieur au recontrôle.

## 8. Ce qui ne change pas

- Doctrine A–F, `verifierPost` et `verifierVisuel` indépendants, segments validés.
- Pas de génération libre, pas de scoring.
- Clés de proposition par événement. Délais, refus et dédoublonnage inchangés.
