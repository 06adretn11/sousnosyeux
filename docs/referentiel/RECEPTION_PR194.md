# Réception fonctionnelle de la PR 194 — 07/12/2026

> Dossier de réception avant fusion. Rien n'est fusionné, la migration 030 n'est pas appliquée.
> Données réelles : rapport exécuté en CI sur la branche (job `sny-controle`, option `rapport_seul`, lecture seule, aucun Telegram), 07/12 vers 20 h 11 UTC.
> Dépôt public : comptes et identifiants d'affaires seulement, aucun extrait.

## 0. Ce que la réception a changé (corrections de fiabilité, pas de fonctionnalités)

Le premier rapport réel était **faux sur trois points**. Une revue faite avec lui aurait mal orienté Adrien.

| Constat sur le premier rapport réel | Cause | Correction |
|---|---|---|
| Hubs : « 27 852 détectés » | Le journal écrit une ligne `diag:<territoire>` à chaque changement d'instantané | Compte des **territoires distincts : 66** |
| GO : « 119 décisions non appliquées » | Un ACCEPT d'enrichissement (paroles attribuées) n'écrit **aucun événement par conception** | Seuls les changements d'état acceptés sans événement comptent : **1 réel** (PARIS-006, 10 j). Les 118 autres sont affichés à part |
| Qualité : « 45 constats » présentés comme l'état actuel | Ce sont des alertes historiques du 04/12, déjà corrigées. Le contrôle du jour donne **0 constat sur 72 fiches servies** | La section E affiche d'abord le contrôle du jour, puis l'historique daté |
| Identifiants de GO (`5aa7ec2d`) inexploitables | Clé de proposition seule | Chaque identifiant est relié à son affaire et à sa nature (lecture seule) |
| Cockpit : onglet « Rapport » illisible (markdown brut) | Tableaux affichés en texte | Rendu des titres, listes et tableaux, plus un mode d'emploi en tête |

Deux autres points ont été corrigés pendant la réception :
- **Build du site cassé par la PR 194.** Le premier passage du check `sny-qa-pr` l'a révélé : les paramètres étaient lus par chemin relatif dans un module empaqueté par Vite. Corrigé (import JSON). Sans ce check, la fusion aurait cassé le déploiement de `main`.
- **Fusion de `main`** (PR 196 et 199 fusionnées entre-temps) : 5 conflits résolus (§6).

## 1. Premier rapport du lundi A–G (données réelles)

Fichier complet : `.cache/rapport-2026-12-07.md` sur le poste (non versionné), et résumé du job CI sur la branche.

**A. Exécution de la doctrine**
- 113 décisions couvertes (§3).
- Registre : 22 règles, aucune vérifiée en production. Aucun écart.
- Banc : 22/22. Mutations : 9/9 familles détectées.
- 12 hypothèses d'implémentation à confirmer.

**B. Entonnoir (7 jours)**

| Flux | Amont | Proposées | Approuvées | Publiées | Stock ouvert |
|---|---|---|---|---|---|
| Discovery | 116 signaux, 107 écartés, 9 en attente de recoupement | 0 | 1 | 16 (candidates du stock publiées sur GO) | 0 |
| Maintenance | 104 propositions, 84 qualifiées | 48 | 25 | 4 | 37 |
| Premières fiches | 16 | 10 | 9 | n/m | 3 |
| Mises à jour de fiches | — | 7 | 7 | n/m | 1 |
| Hubs | 66 territoires | 3 | 0 | n/m | 0 |
| Social | — | 18 | 11 | 6 (6 vérifiés) | 0 |

**C. Motifs de non-publication** : refus éditorial 11, preuve insuffisante 6, échec externe 2, incident technique 1. Faux rejets possibles (règle restrictive) : 0.

**D. GO**
- 113 clics reçus, 45 décisions appliquées.
- **3 échecs** : `4ced5882`, `270ff864` ; le troisième n'est pas identifiable (pas d'`update_id`).
- Abandonnés : n/m tant que la migration 030 n'est pas appliquée.
- **1 décision réellement non appliquée : PARIS-006** (changement d'état accepté il y a 10 jours, pas de HOLD).

**E. Qualité**
- Contrôle du jour : 0 constat, 72 fiches servies lues.
- Échantillon de fiches acceptées : FR-2026-0061, 0036, 0042, 0048, 0028. Aucune anomalie détectée par les gardes ; relecture humaine du sens recommandée.

**F. Amélioration continue** : 16 remontées, dont 14 ouvertes (la plus ancienne date de 14 jours).

**G. Décisions attendues** : voir §4.

**Limites historiques de journalisation (données manquantes)**
- **Publication et vérification des fiches et des Hubs** : ce sont des commits Git, rien n'est écrit en base. Non mesurable depuis Neon.
- **Social** : les candidats du relais ne sont jamais stockés. Les étapes détecté / qualifié / écarté ne sont pas mesurables.
- **GO abandonnés** : non journalisables avant la migration 030 (le message ⛔ part bien sur Telegram).
- **Constats de qualité** :
  - le journal ne garde que les alertes de sûreté servies ;
  - l'affaire concernée n'est journalisée que depuis ce lot ;
  - les 45 alertes du 04/12 n'ont pas d'affaire.
- **Journal antérieur au 05/12** : 8 lignes de fiches n'ont pas d'identifiant d'affaire.
- **Motifs Discovery** : en texte libre, non classés.
- **Une seule semaine mesurée** : aucune tendance avant le lundi suivant.

## 2. Cockpit : consulter et utiliser

Pour générer le cockpit en local, ouvrir un terminal dans le dossier de travail (`sny-worktrees/referentiel`) et lancer :

```powershell
node scripts/referentiel/rapport-hebdo.mjs --mesures .cache/mesures.json --html .cache/cockpit.html
```

Ouvrir ensuite `.cache/cockpit.html` dans le navigateur (double-clic). Le fichier est ignoré par git et jamais publié ; la génération est refusée en CI.

Les mesures (`.cache/mesures.json`) sont le bloc JSON en bas du résumé du job `sny-controle` du lundi. Sans mesures, toutes les valeurs de production affichent « n/m ».

| Onglet | Usage |
|---|---|
| **Rapport du lundi** | Le mode d'emploi est en tête, suivi des sections A à G. C'est le seul onglet nécessaire chaque semaine. |
| **Décisions attendues** | La section G détaillée : question, recommandation, conséquences et exemples pour chaque décision. |
| **Couverture** | Les 113 décisions. Filtre par statut et recherche libre (ID, note). |
| **Règles** | Les 22 règles exécutées. Pour chacune : décision, comportement attendu, hypothèses, exemples du banc, preuves (CI / déploiement / production), impact d'un changement, volumes. |
| **Remontées** | Les remontées Dot et internes, avec leur statut. |

**Transmettre une décision ou une correction** :
1. Onglet Règles, puis « Transmettre une décision » sur la règle concernée.
2. Remplacer `<écrire ici…>` par la décision et un exemple.
3. Cliquer sur **Copier** et coller le bloc dans la conversation de travail (ou dans Telegram).

L'agent l'enregistre avec `node scripts/remontees.mjs ajouter <fichier> --ecrire`. Le bloc est qualifié et routé automatiquement. Testé à blanc le 07/12 : la remontée RM-20261207-01 a été routée vers « PR corrective + scénario au banc ». Pour une décision de la section G, une phrase suffit (« G3 : confirmé »).

## 3. Couverture des 113 décisions (après fusion de `main`)

| Statut | Nombre | Lecture |
|---|---|---|
| Couverte (registre exécutable, testée) | 47 | Exécutée et gardée par un test qui échoue si elle change |
| Exécutée non enregistrée | 30 | Le code l'applique, sans entrée de registre (garde d'empreinte absente) |
| Partielle | 20 | Une partie manque (liste ci-dessous) |
| Jugement éditorial | 6 | Relecture humaine, pas de test déterministe complet : TXT-03, TXT-09, OPS-01, SRC-10, ULT-02, ULT-17 |
| Arbitrage ou contradiction | 7 | TXT-05, TXT-07, DST-04, ETH-02, ETH-03, ULT-07, ULT-16 (= A1, A5 et les trois décisions « à instruire ») |
| Documentée non implémentée | 1 | TXT-06 (contrôle des comptes ou listes de sources dans les inconnues) |
| Remplacée | 2 | DST-05 et DST-07, remplacées par ULT-03 (§6) |

**Partielles (20)**, regroupées par effet :
- **Maintenance judiciaire.**
  - JUD-02 : la transition de carte n'est pas transmise à la Maintenance.
  - JUD-03 / VER-03 : des issues contraires bloquent, mais aucune demande d'arbitrage n'est envoyée.
  - JUD-04 / DAT-05 / SEL-03 : recherche ciblée J / J+1 / J+7 non câblée.
  - JUD-08 : le retrait après relaxe définitive n'est pas automatisé.
  - DAT-03 : `acte-procedural` exige encore un jour complet.
- **Messages GO.**
  - GO-01 / DEP-05 : plusieurs messages au lieu d'un message unique.
  - GO-04 : le GO de fiche ne change pas la carte.
  - VER-04 : délai de 12 h au lieu de 1 par jour.
- **Production.**
  - SEL-01 / SEL-02 : un écart carte/fiche donne une proposition, pas une alerte de production.
  - VER-05 : aucun journal d'erreurs dédié.
  - QA-01 : la hiérarchie tests ↔ règles ne couvre que 22 entrées.
- **Divers.**
  - ID-02 : HOLD FR-0004 non requalifié.
  - TXT-02 : pas de seuil de similarité.
  - DEP-06 : une matière sans destination est encore proposée.
  - SRC-11 : pas d'exclusion générale des blogs et réseaux.

**Contradictoires (7)** : ce sont exactement les arbitrages du §4. Aucune protection n'a été modifiée tant qu'ils restent ouverts.

## 4. Arbitrages : exemples, alternatives, recommandation

| | Question | Exemple réel | Alternatives | Recommandation |
|---|---|---|---|---|
| **A1** | Nombres exacts (enfants, plaintes, auditions) : la décision E5 du 01/12 (« non bannis par principe ») ou le retrait des décomptes du 04/12 ? | RM-20261126-03, Tarnos : un communiqué du parquet donne un nombre d'auditions | (a) Confirmer le retrait : aucun code à changer, le texte E5 est aligné. (b) E5 du 01/12 : nombres admis au cas par cas dans le texte soumis au GO ; la garde et B18 sont à réécrire | **(a)**. C'est le plus protecteur, déjà en production, et le contrôle du jour trouve 0 décompte servi. |
| **A5** | Digest quotidien à 18 h ? | RM-20261205-05 | (a) Non : la section C du lundi couvre les matières écartées et les faux rejets. (b) Oui : une notification par jour en plus | **(a)**. Vous avez demandé de ne pas multiplier les notifications Telegram. |
| **TXT-05** | Recalcul des « inconnues » procédurales : dangereux ? | FR-2026-0144, jugement annoncé le 07/12. Le 08/12, « une audience est annoncée ; son issue est inconnue » devient « une étape avait été annoncée, sa date est passée ; sa tenue et son issue ne sont pas documentées » | (a) Garder : 3 phrases fermées, aucun fait créé. (b) Figer la phrase approuvée : la fiche affirmerait une audience à venir déjà passée | **(a)**. Le recalcul empêche d'affirmer ce qui n'est plus vrai ; il n'invente rien. |
| **TXT-07** | « A_REVOIR n'existe pas » | FR-2026-0115 : candidate proposable avec un point majeur `ETAT_CARTE_EN_RETARD` | (a) Garder : une candidate avec un point d'attention vous est présentée, jamais publiée sans GO. (b) Supprimer : ces candidates ne vous seraient plus montrées | **(a)**, éventuellement renommé « à vérifier avant GO ». |
| **DST-04** | « La projection exige un libellé public » : que veut dire la règle ? | `matiere-validee.mjs` : une matière acceptée sans phrase publique rédigée | (a) Garder : sans phrase publique rédigée et relue, rien ne s'affiche. (b) Supprimer : la matière s'afficherait sans phrase relue, ou pas du tout | **(a)**. C'est une garde : seule une phrase rédigée devient publique. |

Les autres décisions attendues (section G) :
- **GO-PR-194** : fusionner après lecture du check vert.
- **GO-030** : §5.
- **Hypothèses** : confirmer en bloc, sauf deux à regarder sur exemple, le seuil de lecture partielle à 250 caractères (FR-2026-0005) et l'exception GO-07 limitée à la fiche.

## 5. Migration 030

- **Problème.** La contrainte `telegram_journal_kind_check` (migration 019) refuse les kinds `clic_abandonne` et `alerte`, que le code écrit pourtant. `journaliser()` avale l'erreur, et un avertissement CI est visible depuis le 05/12.
- **Impact réel.**
  1. Un GO abandonné vous **est signalé** (⛔ sur Telegram), mais n'est **pas journalisé** : le rapport ne peut pas le compter (« abandonnés n/m »).
  2. La déduplication des alertes d'échec (6 h) ne fonctionne pas : la même alerte repart à chaque passage en échec.
- **Compatibilité.**
  - Additive : la nouvelle liste contient toutes les valeurs de 019.
  - Idempotente (`drop constraint if exists`, puis `add`). Aucune ligne modifiée ; aucun code à changer.
  - Retour arrière : rétablir la liste de 019, après avoir supprimé les lignes `clic_abandonne` / `alerte` écrites entre-temps.
- **Exécution.** Après la fusion de la PR 194 (le fichier n'existe que sur la branche) :
  1. Workflow `sny-correction-donnees` sur `main`, fichier `030_journal_kinds_go_et_alertes.sql`, sans écriture : c'est le plan, en lecture seule.
  2. Même workflow avec `GO-030` et écriture.
- **Vérification.**
  1. Le SELECT de contrôle en fin de migration affiche la nouvelle définition.
  2. Le lundi suivant, la ligne D affiche « abandonnés 0 » (ou un nombre) au lieu de « n/m », et le trou d'observabilité `go.abandonnes` disparaît.

## 6. Coordination finale avec les PR 195 et 196

- **PR 195** : fusionnée dans la branche de la 194 (règle du dossier dans E1). Aucun conflit, registre conforme.
- **PR 200 (POC-10)** : fusionnée dans `main` pendant la réception. Deux conflits de plus, résolus dans 6fc45ea : HOLD par surface et contrôle de dates (194), plus l'état de carte rejoint par la fiche (`main`).
- **PR 196** : fusionnée dans `main`. La 194 avait 5 conflits avec `main`, tous résolus dans 0a22e20 :
  - `enrichissement.mjs` : clé d'étape de la 194 et étapes de presse de `main` ;
  - `project-evenements.mjs` et `telegram-v0.mjs` : HOLD fiche et hub (194), plus dossiers publiés (196).
- **Dossier éditorial ou accès territorial neutre** : c'est le seul point de fond. Il est tranché par une décision existante, sans nouvel arbitrage.
  - **Accès territorial neutre** (navigation) : ne reçoit **rien d'office**. Une information va sur la fiche de son affaire ; une information territoriale sans fiche reste en mémoire et vous est dite (ULT-02, `qualification-hubs.mjs`).
  - **Dossier éditorial** (liste fermée : `paris-11e`, `paris-7e-15e`) :
    - avant publication, il reçoit une information de portée territoriale dans un **bloc existant du même sens**, sinon **blocage nommé pour revue** ;
    - une fois publié, il ne reçoit plus rien automatiquement : la mise à jour est proposée et rédigée (ULT-03 et ULT-04, §3 quater).
  - La 194 portait DST-05 / DST-07 (01/12, « nouveau bloc préparé d'office »). Dans l'arbre fusionné, cette règle ne s'appliquait plus qu'aux dossiers non publiés, en contradiction avec **ULT-03 (05/12, plus récente)**. Application de la règle de lecture ULT-17 :
    - `destinations.mjs` produit un blocage nommé ;
    - les tests de `main` sont gardés ;
    - `test-hub-nouveau-bloc` est retiré ;
    - B17 est réécrit ;
    - l'entrée F1-HUB est réévaluée (empreinte 19c0853c391b) ;
    - DST-05 / DST-07 sont « remplacées ».
- **§3 quater** (votre GO du 07/12, ajouté par une autre conversation) : le monitoring des propositions de mise à jour des dossiers et le contrôle QA des modifications directes de `hub-matiere` **ne sont pas câblés dans cette PR**. C'est volontaire : la réception n'ajoute pas de fonctionnalité. À faire juste après la fusion ; le contrôle QA en premier, car il protège des fiches publiques.

## 7. Résiduels et vérifications post-fusion, par criticité

**Critique (avant ou juste après la fusion)**
1. Check `sny-qa-pr` vert sur la tête fusionnée : QA web, commune et sociale, mutations, build Astro.
2. `sny-maj-fiches` avec `case=FR-2026-0115` et `regenerer=true` (Tarnos) ; vérifier la page servie.
3. Quatre liens payants redeviennent visibles (FR-2026-0006, 0016, 0026, POC-05) : vérifier les pages servies.
4. **PARIS-006** : changement d'état accepté il y a 10 jours, non appliqué, sans HOLD. Lire le journal `appliquer-decisions` du prochain passage `sny-clics`.

**Important (semaine 1)**
5. GO-030 puis vérification (§5).
6. GO échoués `4ced5882` et `270ff864` : non reliés à une proposition d'affaire, d'état ou sociale. Ce sont probablement des empreintes de fiche ; retrouver le message Telegram correspondant.
7. Premier rapport du lundi sur `main` : section E « contrôle du jour » renseignée (et non « n/m »), hubs en territoires distincts.
8. Contrôle QA des modifications directes de `hub-matiere` (§3 quater, GO du 07/12).

**À suivre (règle par règle)**
- Chaque entrée du registre passe en `testee_ci` au premier passage de la QA sur `main` (preuve = numéro de run).
- Elle passe en `verifiee` seulement à sa **première occasion réelle contrôlée** (objet, date, constat). Par exemple :
  - F5-HOLD au prochain GO sur une affaire en HOLD ;
  - E2 à la prochaine source en lecture partielle ;
  - F1-HUB au prochain fait territorial pour un dossier ;
  - E5 à chaque échantillon du lundi.
- La colonne « Preuves » du cockpit donne l'état de chaque règle.

**Résiduels connus, non corrigés ici**
- Un échec de QA sociale suspend aussi les rétractations.
- S13 Montpellier.
- J / J+1 / J+7 non câblé.
- Les 20 décisions partielles du §3.
- « Charles V. » (hypothèse déclarée, fermée par défaut).

## 8. Simulation de la première revue (faite avec le cockpit et ce rapport)

| Étape | Ce que je fais | Temps |
|---|---|---|
| G | Lire et trancher 6 décisions (PR 194, 030, A1, hypothèses, A5, trois règles à instruire) | 15–20 min la première fois, puis 2–5 min les semaines suivantes |
| D | PARIS-006 non appliquée : ouvrir le message ; 2 GO échoués sans affaire : chercher dans Telegram | 5 min |
| E | Relire les 5 fiches de l'échantillon sur le site | 8–10 min |
| C + A + F | Survoler les motifs (0 faux rejet), le banc (22/22), les remontées (14 ouvertes, aucune nouvelle) | 3 min |
| **Total** | | **≈ 35 min la première fois, 15–20 min ensuite** |

**Décisions à prendre** : les 6 de la section G. Seules A1 et les hypothèses demandent réellement de la réflexion ; les autres ont une recommandation claire.

**Anomalies à examiner** :
- PARIS-006 ;
- les 2 GO échoués non reliés ;
- 37 propositions de maintenance en stock (la plus ancienne n'est pas datée dans le rapport) ;
- 14 remontées ouvertes, dont 2 en attente d'arbitrage.

**Ce qui manquerait encore à Adrien** :
1. Le lien direct vers la page de chaque affaire citée (il faut taper l'URL).
2. L'affaire des 2 GO échoués.
3. La publication et la vérification des fiches et Hubs, qui restent « n/m ».
4. Une comparaison avec la semaine précédente (disponible à partir du 14/12).
5. L'âge du stock de maintenance.

Aucun de ces manques n'empêche la revue. Le premier et le dernier peuvent se traiter en une ligne chacun si la revue le confirme.

**Utilité opérationnelle (auto-critique)**
- **Ce qui sert vraiment** :
  - la section G (décisions, recommandations, conséquences) ;
  - la ligne D (GO réellement non appliqués, avec l'affaire) ;
  - le contrôle du jour en E ;
  - le bloc « Transmettre » du cockpit.
- **Ce qui sert peu chaque semaine** : l'onglet Couverture (113 lignes) et les fiches de règles détaillées. Ce sont des outils de gouvernance quand une décision change, pas de revue hebdomadaire.
- **Le principal risque était la fiabilité des chiffres, pas leur absence.** Trois des chiffres du premier rapport réel étaient trompeurs (§0). Un tableau de bord faux est pire qu'un « n/m ». Chaque nouvelle mesure doit être confrontée une fois aux données réelles avant d'être crue.

## 9. Après fusion (07/12) et revue du lundi 14/12

**Exécuté le 07/12 (GO d'Adrien)**
- PR 194 fusionnée (8d69fb1), check `sny-qa-pr` vert sur la tête fusionnée ; `sny-clics` passé avec succès sur 8d69fb1.
- Migration 030 : garde fermée + dry run réel (PR 202, 1f8bbba) ; dry run conforme (0 ligne hors liste, transaction d'essai annulée, contrainte inchangée), puis écriture GO-030 : `clic_abandonne` et `alerte` admis, les 7 valeurs de 019 conservées, aucune ligne modifiée.
- Liens payants : visibles là où SRC-04 les admet (Libération sur les fiches FR-2026-0006 et POC-05, un lien sur la carte) ; FR-2026-0016 et 0026 n'ont pas de fiche ; aucun lien Mediapart servi.
- Territoires : 5 pages servies (Paris 11e en dossier ; Landes, Seine-Maritime, Bordeaux-Gironde, Hautes-Alpes en navigation), hubs approuvés inchangés.
- PARIS-006 : la proposition 5aa7ec2d (« plainte → enquête ») est refusée à l'application, car une suspension n'est jamais un état judiciaire (JUD-01). Les conditions d'autorisation ne sont pas réunies : rien n'est forcé ; il faut une source qui dit « enquête ».
- Tarnos (FR-2026-0115) : `sny-maj-fiches` relancé (case, regenerer=true) → proposition sur Telegram, jamais publiée sans APPROUVER.

**Revue du lundi : déroulé (aucune commande pour Adrien)**
1. 06 h 30 : `sny-controle` publie le rapport A–H dans le résumé du passage (Actions → sny-controle → dernier passage).
2. Pendant la revue, l'agent génère le cockpit : `node scripts/referentiel/rapport-hebdo.mjs --depuis-ci --html .cache/cockpit.html`. Les mesures sont celles du dernier passage réussi ; aucun accès Neon sur le poste.
3. **Dot** : Adrien colle les blocs `### REMONTEE` de la semaine (format `FORMAT_TRANSMISSION_DOT.md`) dans la session. L'agent lance `node scripts/remontees.mjs ajouter <fichier>` (plan, puis `--ecrire`) ; la section F du rapport suivant les compte.
4. Ordre de lecture : G (décisions), D (GO non appliqués, devenir des échecs), E (contrôle du jour), H (dette priorisée), puis B / C.
5. Une règle ne change de cycle que sur preuve réelle (page servie, passage, journal). Une semaine de déploiement ne vaut jamais « vérifiée ».
6. Comparaison hebdomadaire : à partir du 14/12, chaque rapport est comparé au précédent. Une absence de mesure (« n/m ») n'est jamais lue comme une absence de problème.
