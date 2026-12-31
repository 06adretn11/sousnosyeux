# Référentiel éditorial opérationnel — SNY

**Version 1.0 — 05/12/2026.** Document **normatif unique** pour Adrien et les agents. Il ne crée aucune règle : il rend lisible, en un seul endroit
versionné, le cadre décidé le 01/12/2026 (mandat « Règles maîtresses », arbitrage d'Adrien sur 96 entrées) et le relie à ce que le code exécute réellement.

| Document | Rôle |
|---|---|
| Ce référentiel | Les règles, leurs conditions, contrôles, messages, tests, historique |
| [CARTOGRAPHIE_ET_DIVERGENCES.md](CARTOGRAPHIE_ET_DIVERGENCES.md) | Chaque contrôle exécuté (fichier, portée, test) et les 10 divergences doctrine ≠ code |
| [ANNEXE_96_ENTREES.md](ANNEXE_96_ENTREES.md) | Les 96 entrées historiques (PER-, SRC-, JUD-…) avec décision et commentaire d'Adrien : **traçabilité, pas un second règlement** |
| [REMONTEES.md](REMONTEES.md) · [FORMAT_TRANSMISSION_DOT.md](FORMAT_TRANSMISSION_DOT.md) | Boucle d'amélioration : registre des remontées et format de Dot |
| `scripts/lib/motifs.mjs` | Table « code de blocage → règle → classe → correction » utilisée par les messages |

**Priorité en cas de conflit** : décision explicite d'Adrien la plus récente > ce référentiel > mandat du 01/12 > documents historiques (`docs/industrialisation/`,
anciennes sections de CLAUDE.md, `methodologie.astro`), qui ne sont plus normatifs là où ils divergent (voir divergences). Une divergence se **signale** ;
elle ne se résout jamais en assouplissant un garde-fou sans arbitrage (§7).

## 1. Hiérarchie

| Niveau | Contenu | Question |
|---|---|---|
| Qualité éditoriale commune | **E1–E5** | L'information et sa présentation sont-elles acceptables ? |
| Complément de surface | profils **C** carte · **F** fiche · **H** Hub · **S** social | Que le support ajoute-t-il ? |
| Fonctionnement | **F1–F6** | Proposition, décision, suivi, exceptions |
| Exécution technique | **T1–T4** | Publier la version autorisée, sans perte, avec preuve |
| Cas particuliers | exceptions locales (§4) | Dérogation sur une page/matière explicitement décidée |

Notation d'un rattachement : `E3/F` = règle E3, profil fiche. Les identifiants locaux (`R1`–`R10` de la QA corpus, `S01`–`S14` scénarios sociaux,
`A1`–`A6` arbitrages du pilote social, « E1–E5 » des exceptions de HUBS_PILOTES_1) ne sont **pas** des règles concurrentes : ils se rattachent à ce cadre
(cartographie §2).

## 2. Les cinq règles maîtresses

Chaque fiche : objectif · périmètre · accepter / rejeter / REVIEW · exceptions · exemples du corpus · contrôles · messages · tests · historique.
Les « contrôles » renvoient à la cartographie ; ⚠ D*n* = divergence ouverte.

### E1 — Périmètre et rattachement

- **Objectif.** Ne publier que ce qui concerne une affaire ou un territoire identifiable, rattaché au bon sujet ; une extension de périmètre est décidée explicitement.
- **Justification.** Un mauvais rattachement attribue des faits à la mauvaise structure ; une extension implicite change la nature du projet.
- **Périmètre.** Toutes surfaces ; Discovery (nouvelle affaire), Maintenance (preuve d'un acte), rapprochements, Hubs.
- **Accepter** : commune requise ; arrondissement ou nom discriminant dans une grande ville ; localisation et période compatibles pour un rapprochement ;
  établissement non nommé admis si le rattachement est clair (réserve dite au GO) ; localisation approximative signalée.
- **Rejeter / conserver sans publier** : type d'accueil hors périmètre (ex. accueil à domicile) — conservé en base ; aucun point à une adresse personnelle.
- **REVIEW** : rattachement ou identité de procédure réellement incertains (affaires sœurs, même lieu) — présentés avec les éléments et la question précise.
- **Regroupement de plusieurs affaires (dossier éditorial).** Un dossier éditorial repose sur un lien transversal explicitement documenté entre plusieurs
  affaires. Ce lien peut être judiciaire, organisationnel, institutionnel ou sociétal. Son périmètre découle du sujet documenté, et non d'un découpage
  géographique prédéfini. Les sources officielles, institutionnelles, journalistiques et les publications originales des acteurs sont admissibles dans les
  limites de ce qu'elles permettent d'établir. Le dossier se concentre sur le lien transversal, les acteurs, les réponses et les évolutions, tandis que les
  affaires individuelles sont présentées de manière synthétique et renvoient vers leurs fiches. La seule proximité géographique, temporelle, procédurale ou
  thématique ne suffit pas.
  - *Opérationnel.* À défaut de lien documenté, le regroupement est un **accès territorial** : liste neutre des affaires publiques du périmètre, sans angle,
    sans repères agrégés ni comparaison entre affaires (peines, réquisitions), avec la mention que les affaires sont distinctes.
  - Un fait propre à une affaire (témoignage, parole, mesure d'une école) va sur sa fiche ; il n'est jamais présenté comme commun aux affaires d'un
    regroupement. Une information validée pour une fiche ne vaut pas validation pour un dossier. Un dossier publié ne reçoit rien automatiquement. Le critère
    est la pertinence pour le lien transversal, tranchée par l'humain : toute information sur une affaire rattachée (procédure, mesure, mobilisation, parole
    d'un avocat ou d'une institution — hors témoignage individuel) et toute information de portée territoriale contenue dans sa zone donnent lieu à une
    proposition de mise à jour, dite au message de décision et rappelée une fois après validation, puis rédigée dans la section appropriée et validée
    comme le dossier (fusion de la PR) — jamais à une liste brute.
  - Aucune composition automatique (volume, département) ne produit un dossier : la qualification est une décision humaine, et la publication d'un dossier
    attend un GO consigné dans sa rédaction (`dossier_editorial.statut = publie`).
- **Exceptions.** Aucune préaccordée. FR-0004 relève du registre d'exceptions (F5), pas d'une interdiction générale.
- **Exemples.** Camaret-sur-Mer, structure non nommée : REVIEW du 29/11, rien créé. Le Perreux : « au Perreux-sur-Marne » non reconnu (réexamen ciblé,
  `data/reexamens-cibles.json`). Terra Amata = FR-2026-0123 : départage chronologique. Bullourde : déclaration commune à plusieurs écoles → Hub, pas fiche (RM-20261123-06).
- **Contrôles.** `routage-veille` (W1/W2/C1–C3) ; `etat-affaire.rattacher` ; `preuve-claim` ; `publication-gates.evaluerPublication`. ⚠ **D1** (établissement exigé).
- **Messages.** `NE_NOMME_PAS_ETABLISSEMENT_ET_COMMUNE`, `RATTACHEMENT_INSUFFISANT`, `RATTACHEMENT_DOUTEUX_JAMAIS_ARBITRE`, `AFFAIRE_SOEUR_JAMAIS_ARBITREE` (explications : `motifs.mjs`).
- **Tests.** `test-routage`, `test-boucle`, `test-publication`, `test-proposition-publication`, `test-incident-12-11` ; regroupements : `test-dossiers-editoriaux`, `test-destinations`, `test-diagnostic`.
- **Historique.** PER-01..05, ID-01..03 (01/12 : établissement non obligatoire, hors périmètre conservé sans publier) ; réexamen ciblé 28/11 (routage-veille-0.3.0).

### E2 — Preuve exploitable et attribution

- **Objectif.** N'utiliser que ce que la preuve lue établit réellement, attribué exactement, provenance conservée.
- **Justification.** SNY relaie, n'enquête pas : la crédibilité repose sur la vérifiabilité de chaque phrase.
- **Périmètre.** Toutes surfaces ; sources de presse, documents d'acteurs, déclarations officielles.
- **Accepter** : passage accessible d'un article partiellement payant **si l'information retenue y est complète** ; reprises par plusieurs publications fiables
  (origine commune tracée, jamais présentées comme enquêtes indépendantes) ; source historique déjà approuvée conservée sans relecture systématique.
- **Rejeter** : tout passage non lu ; extrapolation de la partie inaccessible ; mention « lu » non exacte.
- **REVIEW / recherche** : fragment ambigu → corroboration ou abandon du fait. Une déclaration officielle prouve qu'elle a été faite, pas les faits qu'elle dénonce.
- **Exceptions.** Les exclusions de sources conservées par Adrien (SRC-08, SRC-10 à 12).
- **Exemples.** FR-0048 : Mediacités partiellement payant, gardé avec réserve (migration 029). Tarnos : avenant listé à l'index municipal, PDF illisible
  → corroboration exigée avant publication (RM-20261123-02). Paroles : locuteur et extrait littéral (cas BFMTV, `test-paroles-attribuees`).
- **Contrôles.** Suffisance de preuve (`routage-veille`) ; `fiche-sources` (corps ≥ 600) ; `fiche-miseajour` (`SOURCE_PAYANTE`) ; social (`ACCES_VALIDE`). ⚠ **D2**.
- **Messages.** `AUCUNE_SOURCE_LISIBLE_ET_PERTINENTE`, `SOURCES_LUES_NON_SUFFISANTES`, `SOURCE_PAYANTE`, `ECART_ETAT_SANS_SOURCE_LISIBLE`.
- **Tests.** `test-routage`, `test-generer-fiche`, `test-fiche-maj`, `test-paroles-attribuees`, `test-signaux-actes`, `test-banc-social` (non bloquant).
- **Historique.** SRC-01..12, HUB-01, TXT-09 ; 01/12 : « le paywall n'est plus un veto » (décision acquise) ; 01/12 PR 175 : lien Ouest-France admis si relu en accès libre.

### E3 — Dates, procédure et incertitude fidèles aux preuves

- **Objectif.** Chronologie, état judiciaire et limites exacts, à la précision réelle des sources.
- **Justification.** La date et l'état d'une procédure sont l'information même ; une transition inventée porte atteinte à la présomption d'innocence.
- **Périmètre.** États de carte, déroulés de fiche, Hubs, posts.
- **Accepter** : date au mois ou approximative si source et acte clairs ; date d'article comme repère de tri, **nature dite** ; source récente de qualité
  qui corrige un état ancien (mise à jour cohérente des surfaces) ; reformulation d'une formulation temporelle devenue trompeuse (A-DATE option A).
- **Rejeter** : jour inventé (le 1er du mois n'est pas une date) ; tenue, issue ou transition déduites du temps ou du silence ; suspension présentée comme état judiciaire ;
  « définitif » non documenté.
- **REVIEW** : contradiction réelle sur la même issue, la même période et la même procédure → Adrien arbitre sur passages comparés. Maintien/retrait :
  recours contre une issue favorable → maintien contextualisé ; relaxe définitive établie → retrait du périmètre concerné ; classement, non-lieu, cas mixte → examen.
- **Exceptions.** Aucune.
- **Exemples.** POC-09 publiée en relaxe alors que sous appel (finalité ≠ information de presse). Saint-Aubin : audience du 7/12 annoncée, jamais dite tenue.
  Montauban : `ETAT_CARTE_PERIME_OU_CONTREDIT` six fois. Tarnos : réunion « annoncée » alors que la Ville confirme sa tenue (RM-20261123-01). Piège technique :
  `pg` + `toISOString` recule une date d'un jour.
- **Contrôles.** `fiche-extraction` (dates, appel, finalité, conditionnel) ; `fiche-composer` (`STATUT_CONTRADICTOIRE`, `ETAT_NON_ETAYE`, `ETAT_CARTE_PERIME_OU_CONTREDIT`) ;
  `acte-procedural` ; `enrichissement` (date au jour). ⚠ **D4**, **D9**.
- **Messages.** `ETAT_CARTE_PERIME_OU_CONTREDIT` (depuis le 05/12 : état lu, règle et action dits), `ETAT_NON_ETAYE`, `STATUT_CONTRADICTOIRE`.
- **Tests.** `test-generer-fiche`, `test-acte-procedural`, `test-negation-actes`, `test-echeance-passee`, `test-chronologie`, `test-faux-faits-revue`.
- **Historique.** JUD-01..08, DAT-01..07, MAP-01 ; 01/12 : A-DATE = option A ; 04/12 : « décision non définitive » réservé aux jugements (PR 187).

### E4 — Valeur ajoutée et continuité

- **Objectif.** Chaque publication ajoute ou corrige utilement ; l'historique approuvé est conservé.
- **Justification.** Un quasi-doublon fatigue l'éditeur et le lecteur ; une perte silencieuse d'acquis détruit la mémoire collective, raison d'être de SNY.
- **Périmètre.** Mises à jour de fiche et de Hub, posts, sources et métadonnées dérivées (listes et comptes de sources, mentions de lecture).
- **Accepter** : reformulation ou regroupement du même fait ; information qui complète, contextualise ou justifie une rectification explicite.
- **Rejeter (non proposé)** : quasi-doublon sans apport ; métadonnée dérivée incohérente avec le dossier (défaut de production) ; conclusion judiciaire tirée
  d'un recalcul.
- **REVIEW** : changement du texte d'une version déjà autorisée → delta préparé et soumis au GO.
- **Exceptions.** Rétablir le rendu déjà couvert par la même autorisation.
- **Exemples.** Réconciliation des versions perdues (Rezé FR-0046) ; « apports non repris » dits avant le nouveau GO ; relecture sans apport → aucune proposition.
- **Contrôles.** `fiche-acquis` (`apportsNonRepris`) ; `PAS_D_ENRICHISSEMENT` ; `AUCUN_EVENEMENT_JUDICIAIRE` (à challenger).
- **Messages.** « Version de fiche approuvée non servie… apports non repris » ; `PAS_D_ENRICHISSEMENT`, `SANS_APPORT`.
- **Tests.** `test-acquis`, `test-generer-fiche`, `test-fiche-maj`, `test-maj-17-11`.
- **Historique.** TXT-01..07, GO-02, QA-03. « Supprimer » TXT-07 (01/12) est historique et non applicable : conservé le 07/12.

### E5 — Protection des personnes et précision utile

- **Objectif.** Ne jamais exposer victimes ni mis en cause, tout en restant informatif.
- **Justification.** Présomption d'innocence, protection des mineurs, risque juridique.
- **Périmètre.** Tous textes et visuels de SNY (fiche, Hub, carte, posts).
- **Accepter** : rôles, fonctions et autres locuteurs (familles, syndicats, associations, autorités) correctement attribués ; selon le mandat du 01/12, nombres
  et précisions **établis, pertinents et présentés au GO** — ⚠ re-durci le 04/12 (**D5**, arbitrage A1).
- **Rejeter (aucune exception)** : nom d'une victime ou d'un mis en cause ; personne désignée par prénom + initiale ; nom complet d'un particulier ; détail
  ajouté par inférence ; point de carte sur une adresse personnelle.
- **REVIEW** : détail utile mais sensible → présenté dans le texte soumis au GO.
- **Exceptions.** A6 : rôle exact admis dans les posts pour FR-2026-0149 seulement (liste fermée).
- **Exemples.** Anonymisation automatique du nom d'un mis en cause (PR 181) ; adresse d'article contenant le nom, jamais reprise dans un post (PR 182) ;
  décomptes retirés au rendu (PR 189) ; Tarnos : chiffres d'auditions = actes, pas victimes (RM-20261126-03).
- **Contrôles.** `fiche-composer` (`NOM_…`, `AGE_…`, `NOMBRE_ENFANTS_…`) ; `fiche-extraction` ; `garde-publique.decompte` ; `social-editorial.gardes` ;
  `controle-productions` (hebdomadaire). ⚠ **D5**, **D8**.
- **Messages.** `NOM_MIS_EN_CAUSE_DANS_LA_FICHE`, `NOMBRE_ENFANTS_DANS_LA_FICHE`, « Sûreté — défaut encore visible » (contrôle des productions).
- **Tests.** `test-generer-fiche`, `test-paroles-attribuees`, `test-banc-social` (non bloquant), `check-public-surface` (G10).
- **Historique.** ETH-01..04, HUB-02, TXT-08 ; 01/12 : nombres non bannis par principe ; 04/12 : décomptes retirés (PR 189) — contradiction ouverte.

## 3. Profils de surface — ce que le support ajoute

| Profil | Vérification propre | Ne doit pas devenir un blocage | Contrôles | Écart |
|---|---|---|---|---|
| **C** carte | 1re admission au score 8/10 (5 critères × 2 : qualité de source, récence, établissement nommé, état clair, seconde publication) ; point précis ou approximatif signalé ; état et couleur cohérents | nom d'établissement absent ; ancien état opposé à une preuve récente ; score réimposé | `publication-gates`, `project-public` | D1, D4, D7 |
| **F** fiche | état, déroulé, paroles, sources, inconnues cohérents ; précision réelle ; acquis conservés | score répété ; relecture systématique des anciens articles | `fiche-composer`, `fiche-acquis`, `promouvoir-fiche` | D4, D9 |
| **H** Hub — dossier éditorial ou accès territorial | dossier : lien transversal documenté (E1), GO consigné ; accès territorial : neutralité, aucune lecture commune ; dossier d'affaire ≠ contexte territorial | absence de bloc préexistant ; réécriture hors matière validée ; une affaire publique du périmètre listée sans nouveau GO dans un accès territorial | `qualification-hubs`, `destinations`, `hub-application`, `preparer-hub` | D6 |
| **P** page éditoriale pérenne *(15/12, à valider)* | chaque élément sourcé et attribué ; date de vérification consignée ; provenance « transmise » dite ; aucune réponse institutionnelle recopiée hors de son dossier ; un GO par page | une page sans affaire rattachée ; un élément `a_verifier` (retiré du rendu public, pas bloquant) ; un acteur sans compte social | `pages-editoriales`, `test-pages-editoriales`, `qualification-hubs` (`cheminDossier`) | — |
| **S** social | texte et visuel adaptés au canal ; faits concordants avec le site ; validation propre de la variante diffusée ; un GO web n'est pas un GO social | veto sur lecture partielle probante ; test social qui immobilise le site ; silence sur un fait sans jour propre mais établi et récent (A, 11/12) ; veto « statut inchangé » sur un développement de procès (B, 11/12) | `relais-social`, `social-editorial`, `diffusion-sociale`, `relais-instagram` | D2 (contradiction ouverte, §7 S1), D8, D10 |

Le score ne remplace ni la preuve, ni le rattachement, ni le GO (PER-01, SRC-01).

**Profil S — doctrine sociale du 11/12/2026 (A–F, GO d’Adrien)** — détail, preuves de recette et écarts résiduels : [DOCTRINE_SOCIALE_11_12.md](DOCTRINE_SOCIALE_11_12.md) ; registre : `E3-SOCIAL-DATES`, `E3-SOCIAL-PROCES-ET-STATUTS`, `E4-SOCIAL-FRAICHEUR`.

| | Règle (profil S) | Remplace |
|---|---|---|
| A | Fait sans jour propre admis si l’information est établie, la source datée et la nouveauté démontrée : « (information datée du …) » ou « en <mois> » ; jamais de jour inventé ni de « le » vide | SOC-NON-DATE « silence » (revue PR 207, 10/12) |
| B | Procès : toute matière significative est évaluée ; ouverture confirmée et verdict prioritaires (P0) ; réquisitions, dépositions et autres développements sélectionnés selon l’apport (P1) ; aucune proposition quotidienne automatique, aucun veto « statut inchangé » | arbitrage du 03/12 « toute information sur un procès fait l’objet d’une proposition » |
| C | Changement de statut : relayé s’il progresse ; une étape reconnue (détention, liberté, procès, audience, appel, renvoi) passe par la règle des actes ; une variation non significative est refusée et dite | — |
| D | Nouvelle fiche ancienne : « Nouvelle affaire ajoutée sur Sous nos yeux (information publiée par la presse le …) » si la première mise en ligne est récente et prouvée ; sinon attente explicable | — |
| E | Date relative (« hier », « ce mardi ») jamais reprise sans être résolue par une date écrite ; cohérence des libellés et des dates entre X, Facebook, Instagram | — |
| F | Trois horloges distinctes : source < 7 j ; échéance judiciaire annoncée ; première mise en ligne SNY (ajout) ; un rappel d’un acte déjà relayé n’est pas une nouveauté | — |
| G *(en vigueur à l’activation du drapeau)* | Un événement, une fenêtre : une proposition par événement et par réseau ; fenêtre figée à sa première ouverture ; après une expiration notifiée sans GO, plus aucune proposition, sauf un apport documentaire substantiel dans la fenêtre initiale — texte exact ci-dessous | annexe de [DOCTRINE_SOCIALE_11_12.md](DOCTRINE_SOCIALE_11_12.md) §3.4 pour l’expiration notifiée ; précise §3.3 et D |

**Ligne G — un événement, une fenêtre** *(doctrine du 30/12/2026, arbitrage du 31/12/2026 ; principes validés par Adrien le 31/12/2026 ; PR 294).*
**En vigueur à l’activation du drapeau `SNY_SOCIAL_UN_EVENEMENT=1`**, posé par un GO séparé d’Adrien dans les étapes de relais de `sny-clics.yml` et `sny-telegram.yml`. Tant que le drapeau est absent, la règle antérieure s’applique : pour X et Facebook, une expiration notifiée met fin à l’événement ; pour Instagram, un contenu différent (réécriture, visuel, gabarit) est reproposé. Code : `scripts/lib/relais-evenement.mjs` ; registre : `E4-SOCIAL-FRAICHEUR`.

> **G — Un événement, une fenêtre.** La règle est la même pour X, Facebook et Instagram.
> 1. **Un événement, une proposition par réseau.** Un événement est une nouvelle affaire, ou une évolution qui a sa propre clé : changement de statut, acte relayé (audience, appel, renvoi, détention, remise en liberté) ou parole d’un parent d’enfant concerné.
> 2. **Une fenêtre figée à sa première ouverture.** La fenêtre court sept jours après la source la plus récente citée par la première proposition de l’événement. Pour une affaire ancienne nouvellement publiée, elle court sept jours après la mise en ligne ; pour une échéance annoncée, jusqu’au lendemain de celle-ci. Rien ne la rouvre : ni le vieillissement de la source, ni une réécriture, une correction, un visuel, un gabarit ou un angle. Une affaire qui était une actualité à sa première mise en ligne n’a pas de seconde fenêtre « ajoutée sur SNY ». Seule une exception nominative décidée par l’éditeur lève la fenêtre.
> 3. **Après une expiration notifiée sans GO, plus de proposition.** Seule exception : un apport documentaire substantiel, dans la fenêtre initiale. On propose alors une seule fois par apport, jamais à l’identique, et en nommant l’apport et la proposition reprise. Tant qu’une proposition est ouverte, on ne sollicite rien d’autre.
> 4. **Apport.** C’est un nouvel élément approuvé de la fiche ou de la matière validée : étape datée, parole attribuée, mesure, réponse institutionnelle ou mobilisation. Sa source propre est lue par SNY et publiée après le jour de création de la proposition expirée. **Une reprise n’est jamais un apport** : même type et même date, même locuteur et même date, ou type déjà connu sans date, quels que soient le texte, le média ou la forme. Ne sont pas non plus des apports :
>    - une source de plus ;
>    - un nouveau titre ou une nouvelle URL ;
>    - une correction ;
>    - un rappel de contexte ;
>    - une source non lue ;
>    - une évolution qui a sa propre clé.
> 5. **Décisions.** Un refus est définitif. Une publication n’est jamais doublée. Un GO ne vaut que pour la création exacte qu’il a validée (texte et visuel, par réseau) : si elle change avant l’envoi, le GO devenu obsolète n’autorise rien et une nouvelle proposition est envoyée, sans décision. Sans GO, rien n’est publié. Une expiration n’est pas un refus ; une proposition expirée sans avoir été notifiée est reprise.

Recettes : point 1 — U5, H14, H15 ; point 2 — F7b, F10, H3, H7, 10 ter ; point 3 — U1, U2, U2 bis, U8, H1, H2, H4 ; point 4 — U7, U9 à U11, H8 à H13, H16 à H21 ; point 5 — F3 à F6, H5, H6, L10, V0 à V4 (`test-relais-social`, `test-maintenance-sociale`, `test-relais-instagram`, `test-doctrine-sociale`).

**Profil P — page éditoriale pérenne (PR 218, 15/12/2026, à valider par Adrien à la fusion).**

Une page éditoriale pérenne est une page de fond, rédigée à la main, qui ne raconte pas une affaire. Elle dure plusieurs mois et se met à jour par petites touches. Pages concernées : Ressources parents (`/ressources/parents/`), Hub Paris (`/territoires/paris/`). Le dossier périscolaire parisien (`/territoires/paris/periscolaire/`) est un dossier éditorial (profil H). Il suit les mêmes modalités de GO et de mise à jour.

| | Règle | Où c'est exécuté |
|---|---|---|
| P1 | **Statut et GO.** `statut: a_valider` tant qu'Adrien n'a pas donné son GO. Le GO consiste à passer `statut: publie` avec `verifie_le` renseigné, dans une PR qu'Adrien fusionne. Une page publiée sans date de vérification, avec un marqueur restant (`{VAR}`, `[date…]`) ou avec une source non https n'est pas servie : le build échoue. | `pageServie`, `defautsPage` (`scripts/lib/pages-editoriales.mjs`) |
| P2 | **GO indépendants.** Chaque page a son propre GO. Le GO d'une page ne publie ni une autre page ni son dossier. Il ne vaut jamais GO d'une publication sociale associée. | `test-pages-editoriales` (GO indépendants, projection indirecte) |
| P3 | **Élément à vérifier.** `a_verifier: true` + `a_verifier_motif`. L'élément est visible en brouillon avec son motif. Il est retiré du rendu public par `publiable()`. Il ne bloque pas le GO du reste de la page. | `publiable()`, composant `AVerifier` |
| P4 | **Provenance.** Une source dont le texte n'a pas été lu directement porte `lecture: 'transmise'` et `transmis_par` (qui, quand, par quel canal). Cette mention est affichée en brouillon. On ne dit rien de plus que le passage transmis. Une page en erreur (503, rendu en image) reste à vérifier. | `prov()` (`ParisTransversal.astro`), test « provenance » |
| P5 | **Référentiel unique.** Le hub ne recopie pas les réponses institutionnelles : il les lit dans `data/hub-matiere/<hub>.json → dossier_editorial.reponses`. Garde de projection : si le dossier n'est pas publié, aucune de ses réponses n'apparaît dans le rendu public du hub. | `dossierLisible` (`ParisTransversal.astro`), test « non-duplication » |
| P6 | **Garde expérimentale du Hub Paris.** Le GO est refusé si moins de la moitié des thèmes du tableau a un retour d'acteur publiable (acteur nommé + source). Aucun syndicat, aucun témoignage anonyme. Cette garde est propre à ce hub et sera réévaluée après le premier mois. | `defautsPage`, test « retours des acteurs » |
| P7 | **Comptes des acteurs.** Un lien social n'est affiché que si l'identifiant est confirmé pour cette plateforme : lien depuis le site de l'acteur, déclaration de l'acteur à SNY (`data/associations-watchlist.json`), ou lecture Business Discovery corroborée par une source tierce. La preuve est écrite dans le champ `verifie`. On n'invente aucun identifiant. Aucun compte d'élu n'est affiché. | `_meta.comptes` (`paris.json`) |
| P8 | **Débats.** Les interventions sont typées par nature : déclaration, proposition, décision, mise en œuvre, recommandation. Une intervention sans source n'est jamais publiable. Pas de quota partisan. | test « provenance / natures » |
| P9 | **Contenu de fond « Après les annonces » (GO d'Adrien du 26/12/2026).** Le relais de fond peut lire les contenus pérennes PUBLIÉS et validés (`data/pages-editoriales/paris.json` et `ressources-parents.json`, statut `publie` ; éléments `a_verifier` et sources `acces`/`lecture` exclus), indépendamment de la publication automatique des pages et jamais déclenché par elle. Cela ne modifie pas les critères de publication des fiches et ne vaut pas autorisation de diffusion sociale : le GO de la page ne vaut toujours pas GO social (P2), chaque réseau a son bouton. Reprises : délais expérimentaux comptés depuis la dernière diffusion EFFECTIVE sur chaque réseau (contacts et conseils 21 j ; association, méthodologie, analyse institutionnelle 30 j ou élément nouveau ; actualité judiciaire : évolution significative, jamais reformulée) — seuils, jamais obligations ; registre `E4-SOCIAL-FOND-PERENNE`. Inerte sans `SNY_RELAIS_FOND=1` et sans la migration 037. | `relais-fond.mjs`, `apres-annonces.mjs`, `diffuser-social.mjs`, `test-apres-annonces`, `test-pages-editoriales` (lecteurs nommés, fichiers lus) |

**Modalités de mise à jour (aucun moteur de Maintenance dédié).**
- **Qui et comment.** Une modification se fait à la main dans le JSON de la page (`data/pages-editoriales/*.json`, ou `data/hub-matiere/paris-11e.json` pour les réponses du dossier). Elle passe par une PR qui fait tourner la QA. Le GO est donné par la fusion d'Adrien. Toute modification d'une page publiée met à jour `verifie_le`.
- **Ce qui alimente.** Les remontées Dot (`docs/referentiel/REMONTEES.md`), les signaux de la veille et de la Maintenance, et les sources transmises par Adrien. La Maintenance ne modifie pas ces pages : elle met à jour les fiches et leurs états, que le hub et le dossier lisent déjà. Un fait nouveau lié au dossier passe par `preparer-hub.mjs <hub> --maj` → réponse du dossier → GO.
- **Fréquence.** Relecture à chaque événement daté (conseil, audition, décision, rapport). Sinon, relecture des liens et comptes au plus tard tous les trois mois, consignée dans `verifie_le`.
- **Ce qui ne change jamais sans GO.** Le statut, l'ajout d'un acteur, la levée d'un `a_verifier`, un compte social.
- **Ce qui est exclu.** Aucun branchement au relais social, à Telegram, à Buffer ou au Reel automatique. La publication d'une page ne déclenche aucune proposition. Les légendes restent des brouillons dans `docs/growth/`.

**Backlog P-VEILLE : détecter la matière nouvelle des pages pérennes** *(demande d'Adrien du 15/12/2026, non développé)*

La mise à jour manuelle par PR et le GO humain sont acceptés. Le besoin à terme est différent : les dispositifs existants de veille et de Maintenance doivent signaler la matière nouvelle pertinente. Ce sont la veille Google News et Bing, la veille associative `--sources-suivies`, Business Discovery et les remontées Dot. Le signal arrive ensuite au circuit P1 : PR puis GO. Rien n'est jamais écrit dans une page automatiquement.

| Matière à détecter | Page concernée | Exemple |
|---|---|---|
| Nouvelles mesures institutionnelles | Hub Paris, dossier | délibération du Conseil de Paris, plan, rapport |
| Évolution de leur mise en œuvre | Hub Paris (tableau), dossier | point d'étape d'une mesure, contrôles achevés |
| Prises de parole des collectifs | Hub Paris (collectifs, retours) | déclaration datée de MeTooEcole, SOS Périscolaire, FCPE… |
| Nouvelles ressources associatives | Ressources parents | guide, outil ou permanence d'une association |
| Actualisation des coordonnées et liens | toutes | numéro, site ou compte modifié ou mort |

Ce backlog n'est développé dans aucune PR. Il faudra un mandat séparé, après clôture des réceptions des PR 218, 220 et 221.

## 4. Fonctionnement (F1–F6) et garanties techniques (T1–T4)

| ID | Contrat | Accepter / rejeter | Contrôles et messages | Tests | Écart |
|---|---|---|---|---|---|
| **F1** | Destination et contenu prêts avant le GO | matière sans destination conservée, dite au digest ; Hub : insertion préparée | `destinations` ; « aucun bloc existant… » | `test-destinations` | D6 |
| **F2** | Un GO explicite sur un résultat cohérent | une proposition active, au plus 1 demande site par fiche et par jour ; pas de version substituée derrière un bouton | délai entre propositions (`proposer-mises-a-jour-fiches`) ; pare-feu social | `test-fiche-maj`, `test-relais-social` | — |
| **F3** | Recherche et reprise utiles | J/J+1/J+7 autour d'une échéance réelle ; article inchangé non relu ; refus non rejoués | `routage-veille` (mémoire), `reexamens-cibles`, `REFUSEE_PAR_L_EDITEUR` | `test-recherche-veille`, `test-reprise-bornee` | J/J+1/J+7 : **décidé, non implémenté** (`scan-maintenance` hors workflow) — couverture JUD-04, DAT-05, SEL-03 « partielle » |
| **F4** | Un suivi synthétique | un message par proposition : résultat, motif, suite ; jamais « poussé » si la QA a bloqué | `prevenir`, `alerte-clic` ; depuis le 05/12 motifs expliqués (`motifs.mjs`) | `test-referentiel` | workflows planifiés sans alerte (RM-20261205-04) |
| **F5** | Exceptions locales | règle, objet, motif, résultat, décision, validité, reprise ; aucun effet général | `data/publication-holds.json`, `relais-exceptions-fraicheur.json`, `DEROGATIONS_ROLE` | `test-fiche-priorite` | D3 |
| **F6** | Journal et digest | non-propositions, reports, incidents visibles dans un bloc périodique | journal `telegram_journal`, `maintenance-funnel.json` ; **digest absent** | — | arbitrage A5 |
| **T1** | Bonne autorisation, bonne version, base compatible | refus d'un texte jamais approuvé ou d'un écrasement concurrent | `promouvoir-fiche`, `hub-application`, `base_hash` | `test-fiche-priorite`, `test-acquis`, `test-appliquer-hubs` | — |
| **T2** | Sans doublon, sans perte | reprise sans nouveau clic, application unique | `DEJA_PROMUE`, déduplication des messages et posts | `run-cycles`, `test-appliquer-hubs` | — |
| **T3** | QA sur le résultat préparé, portée limitée | une matière bloque sa matière ; un post son canal ; seul un défaut commun arrête le déploiement | `run-all` (bloquant / non bloquant), `QA_CHRONOLOGIE` | `run-all` | D10 |
| **T4** | Preuve publique et diagnostic utile | contenu servi vérifié, URL et motif exploitable ; brouillon ≠ post publié | `verifier-site`, `controle-productions`, `registre-go` | `test-referentiel` | Buffer sans classe (RM-20261205-03) |

**Modèle d'exception locale (F5)** — une ligne par exception, dans le fichier de la surface concernée : règle · objet (affaire, page, matière, version) · motif ·
résultat autorisé · décision (GO, date, portée) · validité · reprise. Aucune exception n'est préaccordée ; aucune n'invente une preuve.

## 5. Explicabilité des échecs

Tout échec se rattache à **une classe**, **une règle** et **une correction** :

| Classe | Exemples de motifs | Qui agit |
|---|---|---|
| Erreur factuelle ou éditoriale | `NOM_MIS_EN_CAUSE_DANS_LA_FICHE`, contrôle des productions | agent (correction) |
| Source ou preuve insuffisante | `AUCUNE_SOURCE_LISIBLE_ET_PERTINENTE`, `ETAT_NON_ETAYE`, `SOURCES_LUES_NON_SUFFISANTES` | veille / agent (source) |
| Erreur technique | `ERREUR_DE_GENERATION`, `MODELE_TIMEOUT`, `QA_CHRONOLOGIE`, `BASE_PERIMEE`, contenu servi différent | agent (reprise, PR) |
| Règle trop restrictive ou ambiguë | `SOURCE_PAYANTE`, `NE_NOMME_PAS_ETABLISSEMENT_ET_COMMUNE`, `AUCUN_EVENEMENT_JUDICIAIRE` | Adrien (arbitrage §7) |
| Décision humaine manquante | `HOLD`, `STATUT_CONTRADICTOIRE`, `ETAT_CARTE_PERIME_OU_CONTREDIT`, rattachement jamais arbitré | Adrien (GO, REVIEW) |
| Échec de publication externe | site injoignable (Cloudflare), refus Buffer | agent puis canal |

La table complète est `scripts/lib/motifs.mjs` ; `test-referentiel` impose que **tout code de blocage du générateur de fiches y figure**. Depuis le 05/12,
les messages « Première fiche non proposée », « Mise à jour de fiche non proposée » et « Projeté mais NON vérifié » disent règle, classe, cause et
correction ; un incident technique n'y est plus présenté comme un refus. **Aucune notification supplémentaire** : ce sont les messages existants, enrichis.

Lacunes restantes, suivies au registre : Buffer (RM-20261205-03), workflows planifiés silencieux (RM-20261205-04), digest F6 (RM-20261205-05).

## 6. Boucle d'amélioration continue

Observation → diagnostic → rattachement à une règle → correction → tests → vérification du résultat :

1. **Observation** : Dot (format de transmission), relecture d'Adrien, constat d'un agent ou d'un message d'échec → bloc au registre (`recue`).
2. **Diagnostic** : page publique et preuve relues (E2) ; `type`, `regle`, `action` → `qualifiee`. Une observation de Dot n'est jamais une source vérifiée.
3. **Rattachement** : la règle existante est **clarifiée**, jamais doublée ; un cas particulier va au modèle d'exception (F5), pas en règle globale.
4. **Correction** : circuit existant (registre, tableau des circuits) → `en_correction`, `attente_go` ou `attente_arbitrage`.
   Bugs techniques et corrections factuelles : dans les autorisations existantes. Doctrine, affaiblissement d'un garde-fou, publication : arbitrage ou GO d'Adrien.
5. **Tests** : QA existante + `test-referentiel` ; un défaut corrigé reçoit un cas de test quand il est généralisable.
6. **Vérification** : page servie relue, URL et commit au `resultat` → `verifiee`. Point d'étape : `node scripts/remontees.mjs etat`.

## 7. Arbitrages éditoriaux nécessaires (liste courte)

| # | Question | Divergence | Pourquoi Adrien | Recommandation |
|---|---|---|---|---|
| A1 *(PROVISOIRE 07/12 : protection actuelle maintenue, non définitivement arbitrée)* | Nombres exacts (enfants, plaintes, auditions) : le E5 du 01/12 (« non bannis par principe ») ou le retrait des décomptes du 04/12 ? | D5 | deux décisions d'Adrien se contredisent | Garder le retrait du 04/12 tant que non tranché (le plus protecteur) ; s'il est confirmé, aligner le mandat ; sinon, admettre au cas par cas dans le texte soumis au GO |
| ~~A2~~ | **Tranché** par décision explicite (SRC-04/05/06, HUB-01) : paywall ≠ veto, lecture partielle légitime. Exécuté (D2, PR 194) ; seuils de lecture déclarés comme hypothèses d'implémentation au registre | D2 | — | — |
| ~~A3~~ | **Tranché** (ID-01, PER-02, PER-05) : établissement non obligatoire, REVIEW si flou. Exécuté (D1, PR 194) : une affaire anonyme n'est jamais rattachée automatiquement, le rattachement DOUTEUX est arbitré par l'humain (test de faux rattachement au banc, B09–B10) | D1 | — | — |
| ~~A4~~ | **Tranché** (GO-07) : un HOLD ne suspend que la matière soumise à approbation. Exécuté (D3 + exception « approuvé avant le HOLD », PR 194) ; FR-0004 : toutes surfaces, FR-0049 : carte | D3 | — | — |
| S1 *(OUVERT 11/12)* | Relais social : `ACCES_VALIDE` (`relais-social.mjs`) refuse toute source « partielle » (« article non lu en entier »), alors que D2 / A2 admet une lecture partielle probante. Le comportement actuel **n’est pas un arbitrage validé** ; non modifié dans le lot du 11/12 sur instruction d’Adrien | D2 | décision d’Adrien du 01/12 contredite par le code du profil S | À traiter séparément : aligner sur D2 (lecture partielle probante admise, lien payant toujours exclu du social) ou décider explicitement d’une exigence propre au social |
| ~~SOC-NON-DATE~~ | **Tranché 11/12** (doctrine sociale A) : un fait sans jour propre est situé par la date de l’information, jamais par un jour inventé | — | — | — |
| ~~A5~~ | **Tranché 07/12** : pas de digest quotidien, intégré au rapport hebdomadaire. Question d'origine : digest quotidien F6 (18 h) ? | — | nouvelle notification | Non : les matières écartées potentiellement intéressantes et les faux rejets sont dans le rapport du lundi (section C) ; pas de notification supplémentaire |

**Arbitrages du 07/12** (GO PR 194) : TXT-05 conservé — recalcul temporel sans jamais déduire la tenue ou l'issue d'une étape judiciaire ; TXT-07 conservé — candidates avec points d'attention présentées avant GO ; DST-04 conservé — libellé public écrit et relu exigé. Les « supprimer » du 01/12 sur ces trois règles sont **historiques et non applicables**. Hypothèses d'implémentation : **non validées en bloc**, gardées au registre avec impact et exemples, à confirmer une par une. ULT-03 remplace DST-05/07 (05/12) ; la décision la plus récente l'emporte (ULT-17).

D4, D6, D7, D8, D9 et D10 relèvent de l'exécution d'une décision déjà prise le 01/12 : exécutées dans la PR 194 sans arbitrage nouveau
(détail : `CARTOGRAPHIE_ET_DIVERGENCES.md` §3 bis ; registre exécutable : `REGISTRE_REGLES.md`).

## 8. Versions

| Version | Date | Changement | Décision |
|---|---|---|---|
| 1.0 | 05/12/2026 | Première consolidation : cadre E/F/T du 01/12, cartographie du code, 10 divergences, table des motifs, registre des remontées, format Dot | à valider par Adrien (fusion de la PR) |
| 1.1 | 05/12/2026 | E1 : règle du dossier éditorial (mandat « Requalification des hubs ») et sa mise en œuvre minimale ; profil H scindé dossier / accès territorial | à valider par Adrien (fusion de la PR) |
| 1.2 | 11/12/2026 | Profil S : doctrine sociale A–F ; B remplace l’arbitrage procès du 03/12 ; SOC-NON-DATE tranché ; contradiction `ACCES_VALIDE` / D2 ouverte (§7 S1) | GO d’Adrien du 11/12 (intégration) ; fusion après GO |
| 1.3 | 15/12/2026 | Profil P « page éditoriale pérenne » (P1–P8) et ses modalités de mise à jour, sans moteur de Maintenance | demande d’Adrien du 15/12 (consigner) ; à valider à la fusion de la PR 218 |
| 1.4 | 26/12/2026 | P9 : le relais de fond « Après les annonces » est le seul moteur social autorisé à lire la matière publiée des pages pérennes (Paris, Ressources pour les parents) ; délais de reprise depuis la dernière diffusion effective ; pauses sans annulation des GO valables (drapeau, migration 037, GO par réseau) | GO d’Adrien du 26/12/2026 (arbitrages 1, 3 et 5 de la consolidation de la PR 260) ; registre `E4-SOCIAL-FOND-PERENNE`, `E4-SOCIAL-PAUSES` |
| 1.5 | 31/12/2026 | Profil S, ligne G « un événement, une fenêtre » (X, Facebook, Instagram), **en vigueur à l’activation du drapeau** `SNY_SOCIAL_UN_EVENEMENT` ; « l’absence de GO vaut refus » remplacé partout par « sans GO, rien n’est publié ; une expiration n’est pas un refus » | principes validés par Adrien le 31/12/2026 (fusion de la PR 294) ; activation soumise à un GO séparé |

Toute évolution : nouvelle ligne ici, et ligne de décision dans l'annexe ou le registre. Une règle change par décision d'Adrien, jamais par un test ou un commit.
