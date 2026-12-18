# Audit documentaire Paris — 15/12/2026 (lecture seule)

**Périmètre.** Fichiers versionnés du worktree `growth-paris` et web public. Aucun `.env`, aucune base, aucun script exécuté, aucune écriture hors de ce fichier. Aucun paywall contourné. Les accès sont ceux de cette session : « lu intégralement », « partie publique », « inaccessible » (outil bloqué, HTTP 403 ou mur) ou « simple index » (titre et description vus dans Bing Actualités RSS ou un moteur, article non ouvert).

**Fenêtre de recherche.** 01/11–14/12/2026, plus quelques antériorités utiles, signalées « (antériorité) ».

**Alerte d'instantané.** L'artefact a changé pendant l'audit. Au début, `data/cases.json` portait `generated_at: 2026-12-12` (87 affaires, dont 23 à Paris). À la fin, il porte `generated_at: 2026-12-14` (89 affaires, dont 24 à Paris) : **FR-2026-0153 (école Lamarck)** a été ajoutée, avec une fiche approuvée (`a44f7a483618fdc7`). L'audit retient l'état du 14/12. Toute relecture doit partir de cette date.

---

## 1. Résumé KPI

Les taux ne valent que pour cet échantillon.

| Indicateur | Valeur | Dénominateur / note |
|---|---|---|
| Affaires Paris inventoriées | **24** | cases.json du 14/12 : 23 au 12/12, plus FR-2026-0153. FR-2026-0004 est sous HOLD. |
| Fiches publiques Paris | **22 / 24** | présentes dans `evenements.json.fiches_approuvees`. FR-2026-0016 n'a qu'un point sur la carte ; FR-2026-0004 est retenue par le HOLD (aucune surface). |
| Affaires relues en détail | **6** | 0005, 0151, 0008, 0153 ; pistes Sarrette et Gutenberg. Relues partiellement : 0012, 0004. Les 18 autres sont inventoriées seulement (§2). |
| Pistes Paris hors carte | **4** | Sarrette (14e), Gutenberg (15e), Alleray (15e, antériorité), Grands Champs, second dossier (20e, antériorité). Aucune n'apparaît dans un fichier versionné. |
| URL éligibles distinctes, fenêtre 01/11–14/12 | **31** | |
| — déjà connues du dépôt | 12 (39 %) | |
| — manquantes | 19 (61 %) | dont 4 lues intégralement, 6 inaccessibles, 9 vues en simple index |
| Accès en session (31 URL) | lu intégralement 6 · inaccessible 16 · simple index 9 · partie publique 0 | |
| Apports examinés (fenêtre) | **29** | une URL peut porter plusieurs apports : Le Monde du 12/12 en porte 3 |
| Apports nouveaux non projetés | **19 / 29** (66 %) | apports absents de toute surface publique, tous statuts confondus hors « Déjà publié » |
| — dont lisibles et rattachables | **5 / 29** | franceinfo 14/11 (0005), franceinfo 08/12 et ICI 08/12 (0151), franceinfo 10/12 (0153), apport Tolbiac de franceinfo 14/12 |

**Stock par statut (29 apports de la fenêtre).**

| Statut | Nombre |
|---|---|
| Déjà publié | 9 |
| Déjà détecté et en attente | 1 |
| Détecté mais rejeté | 0 (non mesurable) |
| Validé mais non publié | 0 dans la fenêtre (1 en antériorité : FR-0004) |
| Non publié — état interne NON MESURABLE | 10 |
| Rattachement insuffisamment établi | 1 |
| Source inaccessible | 8 |

**Stock par cause (20 apports non « Déjà publié »).**

| Cause | Nombre |
|---|---|
| Non lu (paywall ou outil bloqué) | 9 |
| Non détecté par la veille, probable (absent du dépôt, lisible) | 5 |
| Non détecté, probable, avec rattachement à établir | 3 |
| GO en attente / brouillon `a_verifier` | 1 |
| Hors périmètre (témoignage individuel, annonce future) | 2 |

Ces causes sont probables : sans export interne, « non détecté » et « détecté puis rejeté » ne se distinguent pas.

**Défauts d'exécution de la doctrine** trouvés sur les surfaces publiques : **7** (§4). Les deux plus graves :
- FR-0151 : l'enquête administrative de l'IGVP figure sous « Situation judiciaire ».
- FR-0151 et FR-0153 : le point de la carte est placé au centre de Paris, sans arrondissement.

---

## 2. Inventaire Paris (cases.json du 14/12)

Type : **F** = fiche publique approuvée · **C** = carte seule · **H** = HOLD (aucune surface) · **P** = piste hors carte.

| ID | Établissement (alias) | Arr. | Statut carte | Dernière source (date) | Type | Constat de l'audit |
|---|---|---|---|---|---|---|
| FR-2026-0001 | École Aqueduc (proc. animateur) | 10e | condamnation non définitive | CNEWS (10/07/2026) | F | aucun apport trouvé dans la fenêtre (requêtes génériques) |
| FR-2026-0002 | École Aqueduc (proc. enseignant) | 10e | enquête | Le Parisien / Figaro (20/03/2026) | F | idem ; doublon volontaire avec 0001 (deux procédures) |
| FR-2026-0003 | École Grands Champs (tiers) | 20e | condamnation non définitive | Le Monde / Le Parisien (16/10/2026) | F | **affaire sœur possible** : Le Parisien du 25/09, interpellation du directeur du périscolaire (ligne A3) ; ne pas fusionner |
| FR-2026-0004 | École Vigée-Lebrun | 15e | enquête | Le Parisien / CNEWS (20/03/2026) ; événement franceinfo 15/09 (condamnation) | H | HOLD CASE_GRANULARITY_REVIEW depuis le 21/09 : la condamnation du 15/09 est validée mais non publiée (ligne A5) |
| FR-2026-0005 | École maternelle Saint-Dominique (+ Rapp, La Rochefoucauld) | 7e | mise en examen | 20 Minutes / Actu.fr (25/11/2026) ; événement Figaro 06/11 | F | échantillon : 13/11 et 04/12 absents, inspection mal qualifiée (§3.1) |
| FR-2026-0006 | École maternelle Rochechouart | 9e | plainte | Le Parisien (16/10/2026) | F | rien de nouveau dans la fenêtre |
| FR-2026-0008 | École Boulard | 14e | à qualifier | France Culture / Le Parisien (11/03/2026) | F | échantillon : Le Monde 12/12 inaccessible (§3.3) |
| FR-2026-0012 | Collège-lycée Saint-Jean-de-Passy | 16e | condamnation non définitive | franceinfo (09/11/2026) | F | appel bien rattaché ; l'article porte sur un autre établissement mais mentionne explicitement l'appel (ligne R26) |
| FR-2026-0016 | Crèche Le Lagon des Ours | 11e | plainte | Le Parisien (20/03/2026) | C | fiche absente ; non recherché en détail |
| FR-2026-0023 | Maternelle rue Faidherbe | 11e | enquête | 20 Minutes / Linfo (09/12/2025) | F | — |
| FR-2026-0024 | École Belzunce | 10e | relaxe / non-lieu / classement | BMO Ville de Paris (09/07/2026) | F | hors fenêtre ; état à recontrôler (« non établi » face à une mise en examen en mai 2026) |
| FR-2026-0122 | Maternelle privée Saint-Laurent | 10e | mise en examen | L'Indépendant / Midi Libre (25/09/2026) | F | rien de nouveau dans la fenêtre |
| FR-2026-0151 | École maternelle Vandrezanne (**alias à créer : centre de loisirs Tolbiac**) | **13e (absent : commune « Paris »)** | enquête | 5 sources (08/12/2026) | F | échantillon (§3.2) |
| FR-2026-0153 | École Lamarck | **18e (absent : commune « Paris »)** | enquête | Sud Ouest / NR / BFMTV (11/12/2026) | F | ajoutée pendant l'audit (§3.6) |
| PARIS-004 | Maternelle Paul-Dubois | 3e | enquête | 20 Minutes (20/02/2026) | F | — |
| PARIS-006 | Maternelle Parmentier | 11e | plainte | Figaro (19/11/2025) | F | — |
| PARIS-007 | Maternelle Reuilly | 12e | à qualifier | 20 Minutes (19/09/2025) | F | — |
| POC-04 | École Émeriau | 15e | mise en examen | 20 Minutes (23/02/2026) | F | — |
| POC-05 | Maternelle Alphonse-Baudin | 11e | relaxe (appel en cours) | franceinfo (09/07/2026) | F | — |
| POC-06 | Maternelle Bullourde | 11e | mise en examen | Figaro (06/02/2026) | F | — |
| POC-07 | Maternelle Servan | 11e | mise en examen | Le Monde / ICI (12/05/2026) | F | — |
| POC-08 | Maternelle Voltaire | 11e | enquête | Le Parisien (27/03/2026) | F | — |
| POC-09 | École Titon | 11e | relaxe (appel en cours) | ELLE via Free (18/06/2026) | F | source d'état `url: null` (déjà connu) |
| POC-10 | École Volontaires | 15e | mise en examen | JDD / ICI (11/10/2026) | F | proposition interne en attente (selon la mémoire projet) : NON MESURABLE |
| — | École Sarrette (**deux maternelles Sarrette possibles**) | 14e | — | Figaro / Le Parisien (10/12/2026), simple index | P | §3.4 |
| — | École Gutenberg | 15e | — | Le Monde (12/12/2026), inaccessible | P | §3.5 |
| — | Maternelle Alleray | 15e | — | franceinfo (19/10/2026), lu intégralement | P | antériorité (ligne A2) |
| — | Grands Champs, dossier « directeur du périscolaire » | 20e | — | Le Parisien (25/09/2026), simple index | P | antériorité (ligne A3) ; distinct de 0003 jusqu'à preuve du contraire |

Fichiers versionnés consultés sans trace utile pour Paris :
- `data/alias-etablissements.json` : seul alias, Tarnos ;
- `data/reexamens-cibles.json` et `data/relais-*.json` : aucune affaire Paris de l'échantillon ;
- `data/rattachements/` : absent du worktree ;
- `data/maintenance-report.json` : **périmé** (`generated_at: 2026-09-15`), inutilisable pour la fenêtre.

---

## 3. Lectures par affaire de l'échantillon

### 3.1 FR-2026-0005 Saint-Dominique (7e)

La fiche approuvée (`8c6c1329726519ea`, générée le 01/12) a pour dernière étape le 24–25/11 (bracelet électronique). En plus, `evenements.json` porte un événement daté du **06/11** : Le Figaro, « contrôle ou inspection **annoncé** ».

Établi par une source lue intégralement, **franceinfo du 14/11/2026** (avec l'AFP) :
- **13/11** : des parents ont engagé une sommation interpellative pour obtenir les plannings des animateurs.
- La famille « va porter plainte » pour entrave à la justice : c'est une **intention annoncée par l'avocate, pas un dépôt**. Aucun dépôt n'est confirmé dans les sources lues.
- « Début novembre », la Ville a « rendu compte aux parents » d'une enquête de l'IGVP. L'inspection était donc **réalisée et restituée**, pas seulement annoncée.
- La Ville s'est engagée à remettre des plannings vérifiés la semaine suivante.

Non établi en session :
- les dates du Monde (12/12), citées par le brief : saisine en janvier, rapport terminé en septembre, présentation début novembre ;
- le contenu du Figaro du 04/12.

Les deux articles sont inaccessibles (lecture manuelle, §6).

**Correctif proposé** (mise à jour de fiche ; aucune nouvelle affaire) :
1. Ajouter une étape datée du 13/11 : sommation interpellative, avec l'attribution « selon leur avocate, citée par franceinfo/AFP ».
2. Ajouter, en mesure distincte, une plainte pour entrave à la justice **annoncée, non déposée selon les sources lues**.
3. Requalifier l'événement du 06/11 : passer de « inspection annoncée » à « enquête de l'IGVP restituée aux parents début novembre (selon franceinfo) ». Règle **E4-REALISATION-D-UNE-ANNONCE**. Le jour reste « début novembre » (**E3-PRECISION-DES-DATES** : pas de jour inventé).
4. Hub Paris (`data/pages-editoriales/paris.json`, l. 245) : lever le marqueur `a_verifier` « Le Parisien du 13/11 non lu » en citant franceinfo du 14/11, lu intégralement.

Défaut secondaire dans la version approuvée : le titre « Situation judiciaire · Mise en examen » repose sur la remise en liberté du 24/11, et la fiche signale à tort une « divergence de dates de mise en examen (22/05 / 24/11) ». La mise en examen date du 22/05 ; le 24/11 est une mesure de sûreté. Règle **E3-PROCEDURE-JUDICIAIRE**.

### 3.2 FR-2026-0151 Vandrezanne (13e) — correctif de la proposition existante `262e2a0845e4557b`

Deux sources lues intégralement, **ICI du 08/12** (avec l'AFP) et **franceinfo du 08/12** (AFP), établissent :
- l'enquête est pénale, ouverte par le parquet à la suite d'un **signalement du 25/09/2026**, confiée d'abord au **commissariat d'arrondissement**, puis à la **brigade de protection des mineurs en novembre** ;
- une quinzaine de plaintes ont été déposées ;
- des auditions de mineurs ont lieu la semaine du 8 décembre ;
- le périmètre couvre l'**école maternelle Vandrezanne et le centre de loisirs Tolbiac** : selon ICI, neuf agents ont été « suspendus ou retirés des deux structures » ;
- l'**enquête de l'IGVP est administrative**, confiée par la Ville (ICI).

franceinfo du 14/12 nomme aussi Tolbiac.

**Défaut (exécution de la doctrine).** La fiche range l'enquête administrative de l'IGVP sous « Situation judiciaire · Enquête ». Règles en jeu :
- **E3** : le référentiel rejette « suspension présentée comme état judiciaire », et la même logique s'applique à une enquête administrative ;
- **E3-PROCEDURE-JUDICIAIRE** : l'état et le wording de la procédure doivent être exacts ;
- **E2-ATTRIBUTION-ET-PORTEE** : une mesure d'organisme est dite comme mesure.

**Correctif proposé** (amender la proposition, pas de nouvelle affaire) :
1. Situation judiciaire : « Selon le parquet de Paris, cité par ICI et franceinfo (08/12/2026), une enquête a été ouverte après un signalement du 25 septembre 2026, confiée au commissariat d'arrondissement puis, en novembre, à la brigade de protection des mineurs. » État : enquête ; finalité : sans objet.
2. Déplacer l'enquête de l'IGVP vers « Mesures institutionnelles » : « Selon ICI (08/12), la Ville a confié une enquête administrative à l'Inspection générale de la Ville de Paris. »
3. Périmètre :
   - ajouter « centre de loisirs Tolbiac » comme établissement « concerné », comme Rapp et La Rochefoucauld sur 0005 ;
   - proposer l'alias dans `alias-etablissements.json`, après le contrôle d'unicité prévu par ses règles ;
   - dire la suspension selon chaque source : « deux structures » selon ICI, « école Vandrezanne » selon Le Dauphiné.
4. Commune : `Paris` → `Paris 13e`. Remplacer le géocodage `ban-commune` (point au centre de Paris : 48.859, 2.347) par l'adresse de l'école. Règle **E1** : arrondissement exigé dans une grande ville. Un point au centre de Paris est faux pour le lecteur.
5. L'événement « suspension » porte `source: null` : y attacher ICI ou franceinfo du 08/12 (**E2-ATTRIBUTION-ET-PORTEE**).
6. L'événement « commission indépendante » (16/10, source Stéphane Larue) est de portée Ville et non propre à l'école. Destination : hub Paris, pas la fiche (**F1-DESTINATIONS** ; E1, « un fait propre à une affaire va sur sa fiche », et inversement).
7. Le point majeur `FONCTION_IDENTIFIANTE` (« la responsable… ») reste à arbitrer (**E5-PROTECTION-DES-PERSONNES**).
8. Le rapprochement avec les éléments de Dot du 10/12 (parquet, alias Tolbiac, périmètre de suspension) est **NON MESURABLE** : la version 36 du registre n'est pas sur le poste, et la copie du 26/11 est antérieure à l'affaire.

### 3.3 FR-2026-0008 Boulard (14e)

La fiche ne porte que des sources du 11/03/2026. Le seul apport de la fenêtre est **Le Monde du 12/12**, inaccessible : selon le brief, une inquiétude de parent visant Sarrette et Boulard, puis la réponse de la CASPE.

Statut : **Source inaccessible**. Aucune proposition tant que l'extrait n'est pas lu. Garde-fou : **ne pas attribuer à Boulard la suspension à Sarrette du 03/12**. Le Figaro (index) la situe à Sarrette.

### 3.4 Sarrette (14e) — piste hors carte

Vu en simple index :
- Le Figaro du 10/12 : « un agent de la Ville de Paris dans le 14e », « suspendu le 3 décembre », attouchements signalés par des parents ;
- Le Parisien du 10/12 : réunion d'information des familles de l'école Sarrette.

Aucune trace dans le dépôt versionné. Aucune reprise lisible et fiable trouvée : les copies sur des sites agrégateurs ne sont pas admissibles.

Statut : **Non publié — état interne NON MESURABLE**. Cause probable : non lu (paywall). Destination : Discovery en REVIEW. Deux maternelles Sarrette sont possibles : **ne pas deviner, ne pas fusionner**. Le message d'une élue d'opposition (« 2e dans cette école depuis avril ») suggère une affaire antérieure distincte, non vérifiée.

### 3.5 Gutenberg (15e) — piste hors carte

Le seul support de presse est **Le Monde du 12/12**, inaccessible : enquête lancée en novembre pour des faits signalés en mai, selon le brief. Un message X d'un groupe politique (17/06) évoque déjà une enquête « finie » à Gutenberg et des plaintes. Ce n'est pas une source admissible seule : il ne sert que de signal.

Statut : **Source inaccessible**. Destination : Discovery, après lecture. Le brief ne permet pas de savoir si l'« enquête » est administrative ou judiciaire, ni s'il s'agit de la maternelle ou de l'élémentaire.

### 3.6 FR-2026-0153 Lamarck (18e) — publiée pendant l'audit

La fiche approuvée (`a44f7a483618fdc7`) s'appuie sur Figaro 09/12 et 10/12, BFMTV, NR, Le Dauphiné et Sud Ouest (09–11/12).

Défauts :
- commune `Paris` sans 18e et géocodage `ban-commune` au centre de Paris (**E1**) ;
- `etat.sources: []`, et les événements « enquête » et « suspension » portent `source: null`, alors qu'une source existe (NR et Sud Ouest du 11/12, « selon le parquet ») : règle **E2-ATTRIBUTION-ET-PORTEE** ;
- `enfants_concernes_public: "1 enfant"`, alors que le collectif de parents rapporte que plusieurs enfants ont parlé (AFP, via l'index Dauphiné et franceinfo). À arbitrer : le chiffre du collectif est une déclaration (attribution), mais « 1 enfant » paraît sous-déclarer.

Source lisible non projetée : **franceinfo du 10/12**, lu intégralement. Plainte contre X du 12/06, alerte d'avril sur des violences entre enfants, éléments d'identification des 19/11 et 23/11, saisine du parquet par la Ville. L'article ne nomme pas l'école : rattachement par l'arrondissement, les dates et la concordance avec le Figaro (**E1**, à dire au GO). Il peut remplacer NR, Dauphiné et Sud Ouest, illisibles par l'outil.

---

## 4. Défauts d'exécution de la doctrine (surfaces publiques)

| # | Affaire | Défaut | Règle | Gravité |
|---|---|---|---|---|
| D1 | FR-0151 | Enquête administrative de l'IGVP présentée comme situation judiciaire | E3 ; E3-PROCEDURE-JUDICIAIRE | majeur |
| D2 | FR-0151, FR-0153 | Commune « Paris » sans arrondissement, point au centre de Paris | E1 (arrondissement en grande ville) | majeur (carte trompeuse) |
| D3 | FR-0005 | Inspection dite « annoncée » alors que ses résultats ont été restitués début novembre | E4-REALISATION-D-UNE-ANNONCE | moyen |
| D4 | FR-0151, FR-0153 (et 0149 hors Paris) | Événements publics sans source (`source: null`), état sans source citée | E2-ATTRIBUTION-ET-PORTEE | moyen |
| D5 | FR-0151 | Commission indépendante de portée Ville rattachée à la fiche | F1-DESTINATIONS ; E1 | mineur |
| D6 | FR-0005 | « Mise en examen » adossée à la remise en liberté du 24/11 ; fausse divergence de dates | E3-PROCEDURE-JUDICIAIRE ; E3-PRECISION-DES-DATES | mineur |
| D7 | Dépôt | `maintenance-report.json` du 15/09 : aucune visibilité versionnée sur la Maintenance récente | T4-MOTIF-EXPLIQUE (traçabilité) | outillage |

---

## 5. Matrice (une ligne par URL ou apport)

Abréviations :
- **NM** = Non publié — état interne NON MESURABLE ;
- **cou.** = défaut de couverture documentaire ; **doc.** = défaut d'exécution de la doctrine.

Les extraits viennent des seules sources lues intégralement. Pour les autres, la colonne extrait vaut « — (non lu) ».

| # | Identifiant / candidat | Établissement, arr. | URL | Publication ; date du fait | Accès | Extrait (< 25 mots) | État public | État interne | Statut | Cause | Défaut | Destination | Prochaine action |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| R1 | FR-0005 | Saint-Dominique, 7e | https://www.lefigaro.fr/actualite-france/cela-a-t-il-pu-perturber-l-enquete-judiciaire-a-paris-le-grand-fiasco-des-plannings-d-animateurs-du-periscolaire-20261106 | 06/11/2026 ; — | inaccessible | — (non lu) | événement « inspection annoncée » | dans evenements.json | Déjà publié | — | doc. (D3) | fiche | requalifier en « restituée début novembre » (via R3) |
| R2 | FR-0005 / hub Paris | Saint-Dominique, 7e | https://www.leparisien.fr/faits-divers/affaire-du-periscolaire-a-lecole-saint-dominique-la-mairie-de-paris-refuse-de-transmettre-les-plannings-des-animateurs-13-11-2026-DOC54IKDRJGKHHYUU427UVNUU4.php | 13/11/2026 ; — | inaccessible | — (non lu) | absent | `paris.json` l. 281, `a_verifier` | Déjà détecté et en attente | GO en attente (brouillon) ; non lu | cou. | hub Paris | remplacer la preuve par R3 |
| R3 | FR-0005 | Saint-Dominique, 7e | https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/periscolaire-a-paris-une-famille-de-l-ecole-saint-dominique-somme-la-mairie-de-fournir-les-plannings-des-animateurs_8282189.html | 14/11/2026 ; fait 13/11 | lu intégralement | « ont engagé vendredi 13 novembre une "sommation interpellative" » ; « la famille va porter plainte pour "entrave à la justice" » | absent | absent du dépôt | NM | non détecté (probable) | cou. | fiche + hub Paris | proposer la mise à jour (§3.1) ; plainte = intention |
| R4 | FR-0005 | Saint-Dominique, 7e | https://www.cnews.fr/faits-divers/2026-11-14/periscolaire-paris-des-parents-deleves-de-lecole-saint-dominique-veulent | 14/11/2026 | inaccessible (403) | — | absent | absent | NM | doublon AFP de R3 | cou. | aucune (doublon) | ne pas citer comme source indépendante |
| R5 | FR-0005 | Saint-Dominique, 7e | Figaro 25/11 (…-libere-sous-bracelet-electronique-20261125) ; Le Point 24/11 (…HQRLEKYBGBHZLAFJAM27NA7Y5Q) | 24–25/11/2026 ; fait 24/11 | simple index | — | fait publié via 20 Minutes et Actu.fr | — | Déjà publié | doublon volontaire | — | aucune | aucune |
| R6 | FR-0005 / territoire | Paris | https://www.lefigaro.fr/actualite-france/periscolaire-a-paris-281-animateurs-suspendus-depuis-le-debut-de-l-annee-dont-108-pour-suspicion-de-violences-sexuelles-20261204 | 04/12/2026 | inaccessible | — | absent | absent | Source inaccessible | non lu | cou. | hub Paris (chiffres municipaux) ; fiche si Saint-Do cité | lecture manuelle (§6) |
| R7a | FR-0005 | Saint-Dominique, 7e | https://www.lemonde.fr/societe/article/2026/12/12/pourquoi-la-ville-de-paris-n-en-finit-pas-avec-le-scandale-des-violences-dans-le-periscolaire_6821114_3224.html | 12/12/2026 ; inspection jan.–nov. (selon brief) | inaccessible | — | absent | absent | Source inaccessible | non lu | cou. | fiche | lecture manuelle |
| R7b | FR-0008 | Boulard / Sarrette, 14e | idem R7a | 12/12/2026 | inaccessible | — | absent | absent | Source inaccessible | non lu | cou. | fiche 0008 si Boulard concerné ; sinon Discovery Sarrette | lecture manuelle ; ne pas transférer la suspension de Sarrette |
| R7c | Gutenberg | Gutenberg, 15e | idem R7a | 12/12/2026 ; faits mai, enquête nov. (selon brief) | inaccessible | — | absent | absent | Source inaccessible | non lu | cou. | Discovery | lecture manuelle |
| R8 | FR-0151 | Vandrezanne, 13e | https://www.sudradio.fr/sud-radio/periscolaire-a-paris-de-nouveaux-soupcons-de-violences-sexuelles | 03/12/2026 | simple index | — | absent | absent | NM | non détecté (premier signal, 5 jours avant la 1re source de la fiche) | cou. | aucune (repère de détection) | mesurer le délai de détection |
| R9 | FR-0151 | Vandrezanne, 13e | Le Parisien 07/12 (révélation, citée par l'AFP) | 07/12/2026 | inaccessible | — | absent | absent | Source inaccessible | non lu | cou. | aucune (R10/R11 suffisent) | aucune |
| R10 | FR-0151 | Vandrezanne, 13e | https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/une-quinzaine-de-plaintes-deposees-dans-une-ecole-parisienne-pour-des-faits-de-violence-sexuelle-dans-le-cadre-du-periscolaire_8320071.html | 08/12/2026 ; signalement 25/09, BPM nov. | lu intégralement | « à la suite d'un signalement du 25 septembre 2026 » ; « des auditions de mineurs ont lieu cette semaine » | absent | absent du dépôt ; Dot 10/12 NM | NM | non détecté ou non rattaché (probable) | cou. + doc. (D1) | fiche | correctif §3.2 |
| R11 | FR-0151 | Vandrezanne + centre de loisirs Tolbiac, 13e | https://www.ici.fr/ile-de-france/paris-75/paris/violences-dans-le-periscolaire-parisien-de-nouvelles-plaintes-dans-une-ecole-maternelle-du-13e-arrondissement-6315799 | 08/12/2026 | lu intégralement | IGVP, suspensions des « deux structures », BPM saisie en novembre (paraphrase ; citation exacte à reprendre au GO) | absent | absent du dépôt | NM | non détecté (probable) | cou. + doc. (D1) | fiche | correctif §3.2 ; alias Tolbiac |
| R12 | FR-0151 | Vandrezanne, 13e | https://www.lemonde.fr/societe/article/2026/12/08/violences-sexuelles-dans-le-periscolaire-une-quinzaine-de-plaintes-deposees-dans-une-ecole-parisienne-dont-certaines-pour-viol_6819486_3224.html | 08/12/2026 | inaccessible | — | absent | absent | Source inaccessible | non lu | cou. | aucune (R10/R11 suffisent) | aucune |
| R13 | FR-0151 | Vandrezanne, 13e | https://www.tf1info.fr/justice-faits-divers/paris-des-animateurs-d-une-ecole-maternelle-du-13-arrondissement-accuses-de-viol-agression-sexuelle-et-exhibition-2480677.html | 08/12/2026 | inaccessible (en session ; la fiche le dit « libre ») | — | source d'état ; IGVP sous « Situation judiciaire » | fiche approuvée | Déjà publié | mal traité | doc. (D1) | fiche | déplacer l'IGVP en mesures institutionnelles |
| R14 | FR-0151 | Vandrezanne, 13e | https://www.lefigaro.fr/actualite-france/periscolaire-a-paris-une-quinzaine-de-plaintes-notamment-pour-viols-deposees-dans-une-nouvelle-ecole-20261208 | 08/12/2026 | inaccessible (en session ; fiche : partiel) | — | source de la fiche | — | Déjà publié | — | — | fiche | aucune |
| R15 | FR-0151 | Vandrezanne, 13e | https://www.lepoint.fr/societe/jusquou-ont-ils-ete-une-mere-raconte-les-sevices-sexuels-subis-par-son-fils-dans-une-ecole-CJSGKJYMKFFIFIW5MNQI5BOETI/ | 10/12/2026 | simple index | — | absent | absent | NM | hors périmètre (témoignage individuel) | — | aucune | aucune (E5) |
| R16 | FR-0151 | Vandrezanne + Tolbiac, 13e | https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/temoignages-realiser-que-quelqu-un-a-brise-ton-enfant-c-est-impardonnable-la-colere-des-parents-apres-de-nouvelles-accusations-de-violences-sexuelles-dans-le-periscolaire-a-paris_8327787.html | 14/12/2026 (flux : 13/12 22:54 GMT) | lu intégralement | « Une quinzaine de plaintes ont été déposées ces dernières semaines » | matière « parole » vers la fiche 0151 | matiere | Déjà publié (parole) ; apport Tolbiac non projeté | non rattaché (alias absent) | doc. | fiche | utiliser pour l'alias Tolbiac |
| R17 | FR-0151 | Vandrezanne, 13e | https://www.rtl.fr/actu/justice-faits-divers/ca-nous-revolte-a-paris-la-colere-des-parents-apres-une-quinzaine-de-plaintes-pour-violences-sexuelles-dans-le-periscolaire-7900705137 | déc. 2026 | inaccessible (domaine refusé par l'outil) | — | absent | absent | Source inaccessible | non lu | cou. | aucune | aucune |
| R18 | Sarrette | Sarrette, 14e | https://www.lefigaro.fr/actualite-france/aujourd-hui-on-a-peur-de-deposer-nos-enfants-a-l-ecole-a-paris-un-animateur-periscolaire-suspendu-pour-soupcons-d-abus-sexuels-a-l-ecole-sarrette-20261210 | 10/12/2026 ; suspension 03/12 (index) | simple index | — | absent | absent du dépôt | NM | non lu / non détecté | cou. | Discovery (REVIEW) | lecture manuelle ; identifier laquelle des deux maternelles |
| R19 | Sarrette | Sarrette, 14e | https://www.leparisien.fr/paris-75/il-y-aura-toujours-des-signalements-limpuissance-de-la-ville-de-paris-apres-un-nouveau-scandale-a-lecole-sarrette-10-12-2026-K6WZKEJABFB6JMMWL6CBMIXNIQ.php | 10/12/2026 | simple index | — | absent | absent | NM | non lu / non détecté | cou. | Discovery (REVIEW) | lecture manuelle |
| R20 | Lamarck ? Sarrette ? | 2 maternelles non nommées dans l'index | https://www.leparisien.fr/paris-75/on-me-fait-mal-a-la-zezette-deux-nouvelles-maternelles-parisiennes-touchees-par-le-scandale-du-periscolaire-09-12-2026-27PNORWESRDSFGGIW2CHHMFS3Y.php | 09/12/2026 | simple index | — | absent | absent | Rattachement insuffisamment établi | non lu | cou. | à décider après lecture | lecture manuelle : quelles écoles |
| R21 | FR-0153 | Lamarck, 18e | https://www.lefigaro.fr/actualite-france/periscolaire-a-paris-deux-animateurs-de-l-ecole-lamarck-suspendus-une-plainte-deposee-pour-violences-physiques-et-sexuelles-20261209 | 09/12/2026 | inaccessible | — | source primaire de la fiche | fiche approuvée | Déjà publié | — | — | fiche | aucune |
| R22 | FR-0153 | Lamarck, 18e | https://www.lefigaro.fr/actualite-france/soupcons-de-violences-sexuelles-a-l-ecole-lamarck-a-paris-la-totalite-de-l-equipe-periscolaire-a-ete-remplacee-20261210 | 10/12/2026 | inaccessible | — | source de la fiche | — | Déjà publié | — | — | fiche | aucune |
| R23 | FR-0153 | Lamarck, 18e | NR 11/12 (…-1797007368) ; Sud Ouest 11/12 (…-31882027.php) ; Le Dauphiné 10/12 ; BFMTV 11/12 (…AD-202612110767) | 10–11/12/2026 | inaccessible (4) | — | sources de la fiche | — | Déjà publié | — | doc. (D4 : état sans source citée) | fiche | attacher la source « parquet » à l'état |
| R24 | FR-0153 | maternelle du 18e (école non nommée dans l'article) | https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/deux-agents-du-periscolaire-ont-ete-suspendus-pour-suspicion-de-violences-sexuelles-dans-une-ecole-parisienne-la-mairie-evoque-des-faits-d-une-extreme-gravite_8323341.html | 10/12/2026 ; plainte 12/06, identification 19/11 et 23/11 | lu intégralement | paraphrase : plainte contre X du 12 juin, faits jugés « d'une extrême gravité » par la Ville | absent | absent du dépôt | NM | non détecté (probable) | cou. | fiche | ajouter comme source lisible (rattachement à dire) |
| R25 | FR-0153 | Lamarck, 18e | Marie Claire via MSN (ar-AA2jvtpA) | 14/12/2026 | simple index | — | absent | absent | NM | hors périmètre (plainte future annoncée) | — | aucune | revoir à J+7 |
| R26 | FR-0012 | Saint-Jean-de-Passy, 16e | https://www.franceinfo.fr/societe/harcelement-sexuel/l-etablissement-catholique-stanislas-n-a-pas-tenu-compte-d-accusations-de-violences-sexuelles-visant-l-un-de-ses-professeurs-selon-mediapart_8274278.html | 09/11/2026 | lu intégralement | « Il a fait appel. » | événement « appel formé » | evenements.json | Déjà publié | — | — | fiche | aucune (rattachement vérifié) |
| R27 | territoire | Paris | https://www.lefigaro.fr/actualite-france/nouvelles-revelations-dysfonctionnements-de-la-mairie-le-scandale-sans-fin-du-periscolaire-a-paris-20261211 | 11/12/2026 | simple index | — | absent | absent | Source inaccessible | non lu | cou. | hub Paris | lecture optionnelle |
| A1 | FR-0005 / hub (antériorité) | Saint-Dominique, 7e | https://www.ici.fr/infos/faits-divers-justice/la-longue-histoire-des-failles-du-periscolaire-a-l-ecole-saint-dominique-a-paris-2480728 | 04/09/2026 ; plaintes 24–25/08 | lu intégralement | « Trois familles ont porté plainte les 24 et 25 août » | absent | absent du dépôt | NM | non détecté (probable) | cou. | hub Paris (plaintes visant des élus : portée Ville) | proposer au hub ; vérifier le recoupement avec le JDD du 11/10 |
| A2 | Alleray (antériorité) | Alleray, 15e | https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/info-radio-france-des-violences-sexuelles-signalees-dans-le-periscolaire-d-une-maternelle-du-15e-arrondissement-apres-une-premiere-alerte-en-septembre_8243788.html | 19/10/2026 ; signalement 22–23/09, suspension après le 09/10 | lu intégralement | « Rien n'est fait, rien n'est fait » (parole de parent, non réutilisable) | absent | absent du dépôt | NM | non détecté (probable) | cou. | Discovery | qualifier en Discovery (plainte, parquet saisi, enquête administrative) |
| A3 | Grands Champs, 2e dossier (antériorité) | Grands Champs, 20e | https://www.leparisien.fr/paris-75/paris-75020/paris-soupconne-de-violences-sexuelles-le-directeur-du-periscolaire-dune-ecole-interpelle-devant-parents-et-enfants-25-09-2026-P6L3G7CRURADVFHDMLALWVEPBI.php | 25/09/2026 | simple index | — | absent | absent du dépôt | NM | non détecté ou non rattaché | cou. | Discovery (REVIEW affaire sœur de 0003) | lecture manuelle ; ne pas fusionner avec 0003 (rôle « tiers ») |
| A4 | Gutenberg (antériorité) | Gutenberg, 15e | https://x.com/Paris_Liberte/status/2067253699034976513 | 17/06/2026 | simple index | — | absent | absent | NM | hors périmètre (message politique, non presse) | — | aucune (signal) | aucune |
| A5 | FR-0004 (antériorité) | Vigée-Lebrun, 15e | https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/scandale-des-violences-sexuelles-dans-le-periscolaire-un-animateur-d-une-ecole-du-15e-arrondissement-de-paris-condamne-a-un-an-de-prison-ferme_8193590.html | 15/09/2026 | non relu | — | absent (HOLD) | événement validé | Validé mais non publié | projection non publiée (HOLD CASE_GRANULARITY_REVIEW) | doc. (décision en attente depuis le 21/09) | fiche | trancher la granularité (F5-HOLD-PERIMETRE) |

---

## 6. Lecture manuelle par Adrien (aucune source lisible ne remplace)

| URL | Information précise recherchée |
|---|---|
| Le Monde 12/12 — https://www.lemonde.fr/societe/article/2026/12/12/pourquoi-la-ville-de-paris-n-en-finit-pas-avec-le-scandale-des-violences-dans-le-periscolaire_6821114_3224.html | (1) Saint-Dominique : extraits exacts sur la saisine de l'inspection (janvier ?), la fin du rapport (septembre ?) et la présentation (début novembre ?), et le nom de l'inspection (IGVP ou autre). (2) Boulard / Sarrette : quelle école est visée par l'inquiétude du parent, et texte exact de la réponse de la CASPE. (3) Gutenberg : maternelle ou élémentaire ; « enquête » administrative ou judiciaire ; date des faits signalés (mai) et du lancement (novembre). (4) Les Petits Parisiens et MeTooEcole : extraits exacts (lèvent les marqueurs de `paris.json`). |
| Le Figaro 04/12 — https://www.lefigaro.fr/actualite-france/periscolaire-a-paris-281-animateurs-suspendus-depuis-le-debut-de-l-annee-dont-108-pour-suspicion-de-violences-sexuelles-20261204 | Saint-Dominique est-il cité ? Si oui, pour quel fait (plannings remis ou non, plainte déposée ou non) ? Chiffres municipaux du 04/12 (pour le hub). |
| Le Figaro 10/12 (Sarrette) — URL en R18 | Adresse ou dénomination exacte de l'école Sarrette (laquelle des deux maternelles) ; date de suspension (03/12) ; saisine du parquet (article 40) ; mention éventuelle d'une affaire antérieure dans la même école ; Boulard est-il cité ? |
| Le Parisien 10/12 (Sarrette) — URL en R19 | Même identification de l'école ; réunion des familles (date) ; décision ou mesure annoncée. |
| Le Parisien 09/12 — URL en R20 | Les deux maternelles concernées (noms, arrondissements). |
| Le Parisien 25/09 (Grands Champs) — URL en A3 | Procédure distincte de FR-0003 ? Rôle, date, suite (garde à vue, mise en examen). |

Non nécessaires, car une source lisible remplace :
- Le Parisien 13/11 → franceinfo 14/11 ;
- Le Parisien 07/12 et Le Monde 08/12 → ICI et franceinfo 08/12 ;
- CNEWS 14/11 → franceinfo 14/11.

---

## 7. Exports internes à demander (lecture seule)

1. **File Discovery**, candidats créés entre le 01/11 et le 14/12 avec département = Paris : URL, établissement, statut (en attente, rejeté, validé), motif de rejet, date. Permet de trancher les 10 lignes NM, notamment Sarrette, Gutenberg, Alleray et Grands Champs.
2. **File Maintenance et propositions de mise à jour** pour les 24 affaires Paris : URL proposées, statut, motif de rejet, date du GO, date d'application. Concerne en particulier 0005 (franceinfo 14/11) et 0151 (ICI et franceinfo 08/12).
3. **Propositions Telegram en attente**, avec empreinte, affaire, date d'envoi et réponse : 0151 `262e2a0845e4557b`, 0153 `a44f7a483618fdc7`, POC-10 (`d5f9a519` selon la mémoire projet).
4. **Table `sources` en base** pour les affaires Paris, avec l'état de lecture : URL vues puis rejetées ou non lues.
5. **Registre Dot, version 36 (14/12)**, lignes Paris : rapprochement avec les éléments de Dot du 10/12 sur 0151 (parquet, alias Tolbiac, périmètre), les plannings de Saint-Dominique, la motion FCPE du 28/11, le point du 04/12 et Les Petits Parisiens.
6. **Journal de veille** (requêtes exécutées et résultats bruts, 01/11–14/12) pour les termes Sarrette, Gutenberg, Alleray, Tolbiac et Grands Champs. Permet de distinguer « non détecté » de « détecté, non rattaché ».
7. **Régénérer `maintenance-report.json`**, aujourd'hui figé au 15/09, ou en demander l'export du jour.

---

## 8. Accès bloqués et points à arbitrer

**Accès bloqués en session :**
- lemonde.fr, leparisien.fr, lefigaro.fr, tf1info.fr, ledauphine.com, sudouest.fr, lanouvellerepublique.fr : outil bloqué ;
- cnews.fr, lejdd.fr : HTTP 403 ;
- 20minutes.fr, actu.fr, bfmtv.com, rtl.fr : refusés par le filtre de domaines de la recherche.

Bing Actualités RSS a servi d'index : titres et descriptions seulement, jamais présentés comme lus.

**À arbitrer :**
1. **Sarrette** : laquelle des deux maternelles ? Une seule affaire, ou deux (« 2e depuis avril ») ? Ne pas fusionner avant lecture.
2. **Grands Champs** : un second dossier (directeur du périscolaire, 25/09) appelle-t-il une ligne distincte de FR-0003 ? E1 : REVIEW, affaires sœurs.
3. **FR-0153** : « 1 enfant » ou « plusieurs enfants », alors que le collectif rapporte plusieurs enfants ? C'est une déclaration attribuée.
4. **Alias Tolbiac** : un alias, ou un établissement « concerné » sur 0151 ? Le périmètre de suspension diffère selon les sources.
5. **Commission indépendante de la Ville** : la retirer de la fiche 0151 et la passer au hub Paris ?
6. **FR-0004** : HOLD posé depuis le 21/09 sans décision. Une condamnation validée reste invisible.
7. **Fonction identifiante** (« la responsable du périscolaire ») sur 0151 : formulation à arbitrer (E5).
