# Pilotage Growth & SEO — sousnosyeux.org

Sous-routine **bihebdomadaire (lundi et jeudi)** du pilote planifié `qgmc-pilote`, qui partage ses créneaux de 08:40 et la méthode d'analyse avec QGMC. SNY garde **son dépôt, ses données, ses secrets, ses permissions et sa doctrine** : aucune donnée, aucun fichier, aucune clé n'est partagé entre les deux projets. Ce fichier est la source de référence de la sous-routine.

Rythme et budget (décision d'Adrien du 26/12/2026 : « accélérer, 2 routines par semaine », motivée par les premières réactions des acteurs de terrain qu'il a sollicités) :
- lundi : passe de **mesure et de décision** (procédure du lundi) ;
- jeudi : passe d'**action** (procédure du jeudi) ;
- moins de **20 minutes** de pilotage par semaine pour Adrien sur SNY, en plus des 30 minutes consacrées à QGMC.

## Règles

1. **La doctrine éditoriale prime** (CLAUDE.md §4 ; méthodologie). On ne modifie jamais une fiche, un titre ou un wording pour répondre à une requête Google. Une évolution éditoriale suit le circuit habituel : proposition, GO, projection, vérification.
2. **Pas de nouvelle infrastructure.** Les mesures passent par le job `mesure-seo` de `sny-controle.yml` (lundi 06:30 UTC) et par `scripts/seo/audit-servi.mjs`. Le jeudi, la routine relance ce même workflow à la main avec `rapport_seul=true` : la mesure SEO tourne, mais aucun contrôle n'est exécuté et aucune alerte Telegram n'est possible. On n'ajoute ni dashboard, ni cron, ni secret, sauf décision d'Adrien.
3. **Indexation.** On n'utilise pas l'API Indexing de Google, qui est réservée aux offres d'emploi et aux diffusions en direct, et on n'automatise aucune soumission. La routine fournit une liste courte d'URL justifiées, qu'Adrien soumet à la main avec l'outil d'inspection d'URL de GSC.
4. **Données personnelles.** Les requêtes de recherche peuvent contenir des noms de personnes. Elles n'apparaissent donc jamais en clair dans un fichier versionné, un résumé de CI ou un rapport, puisque le dépôt est public. On publie seulement des décomptes, et les pages concernées, qui sont déjà publiques.
5. **Distinguer** dans chaque rapport ce qui est **mesuré**, ce qui est **estimé** et ce qui est **indisponible**.
6. **Au plus 3 actions et 2 décisions SNY par passe**, soit 6 actions par semaine (4 décisions au total dans le dossier commun de chaque créneau). Le silence d'Adrien ne vaut jamais accord.
7. **Autorisations.** La routine peut préparer des diffs, ouvrir des PR et faire des vérifications en lecture. Elle ne peut pas, sans GO d'Adrien : fusionner, publier, envoyer un message, modifier un compte externe (GSC, Bing, Cloudflare, réseaux) ou ajouter un secret.
8. **Veille thématique des acteurs (Muse) : matière et relations.** Décision d'Adrien du 26/12/2026 : la veille ne porte pas sur SousNosYeux, mais sur **ce que disent les acteurs du thème** (associations, collectifs, professionnels, élus). Elle sert à trois choses.
   - **Base.** La veille Instagram de Muse est dans le dépôt privé `06adretn11/sny-muse-inbox` : un fichier `instagram/AAAA-MM-JJ.md` par jour, lu en lecture seule. À chaque passe, la routine lit les fichiers parus depuis la passe précédente.
   - **1. Matière éditoriale.** Les publications d'acteurs alimentent :
     - l'enrichissement des fiches : c'est le circuit Muse → Maintenance (`scripts/lib/muse-inbox.mjs`, pistes à qualifier, veille d'affaire), que la routine ne double pas ;
     - l'enrichissement des pages existantes ;
     - la création de pages de demande générique (stratégie, étape 3), à partir des positions générales et des mesures institutionnelles.

     Une publication Instagram est une **piste**, jamais une source suffisante. Tout fait passe par la doctrine (CLAUDE.md §4) et le circuit habituel : proposition, GO, projection, vérification. Une position d'acteur se cite comme telle (« selon … »).
   - **2. Matière pour les réseaux sociaux.** La routine propose des posts qui s'appuient sur une page SNY et citent ou mentionnent l'acteur dont la publication les a inspirés. Elle ne publie rien : chaque post est soumis au GO d'Adrien, réseau par réseau.
   - **3. Base de relations influentes.** La routine tient une carte des acteurs du thème, classés selon leur activité et leur proximité avec les sujets de SNY. Elle repère qui relaie qui et qui serait un premier relais naturel des posts d'Adrien. Elle prépare un message par destinataire, avec la page visée. Elle n'envoie rien : chaque prise de contact est un GO individuel d'Adrien, sur le message et le destinataire exacts.
   - **Confidentialité.** La carte des relations et les messages restent hors des dépôts, dans `C:\dev\qgmc-scratch\sny-muse\`. Le dépôt SNY étant public, il ne reçoit que des **décomptes** : comptes suivis et actifs, publications lues, pistes produites, relais sollicités, réponses, relais obtenus. Aucun compte, aucune synthèse, aucun permalien, aucun nom de personne ni aucune coordonnée n'y est versionné. La routine n'écrit jamais dans `sny-muse-inbox`.
   - **Prérequis.** Le circuit Muse → Maintenance n'est pas raccordé au 26/12 : il faut fusionner #257, créer le secret `SNY_MUSE_INBOX_TOKEN` (lecture seule, limité à `sny-muse-inbox`), puis fusionner #261 (rattrapage depuis le 11/12). La routine lit la veille avec l'accès `gh` du poste et n'en dépend pas.

## Procédure du lundi

1. **Mesurer.**
   - `gh run list -R 06adretn11/sousnosyeux --workflow sny-controle.yml --limit 1`, puis `gh run view <id> -R 06adretn11/sousnosyeux --log` et lire le job `mesure-seo`. GSC donne 7 j contre 7 j, 28 j contre 28 j, les pages d'entrée, les sitemaps et la couverture d'indexation.
   - Localement, dans un worktree de `origin/main` : `NODE_TLS_REJECT_UNAUTHORIZED=0 node scripts/seo/audit-servi.mjs`, l'audit technique du site servi (le proxy du poste impose cette variable).
   - Relais : rechercher `"sousnosyeux.org"` sur le web, hors github.com, pour repérer de nouveaux domaines référents.
   - Veille thématique Muse (`sny-muse-inbox`, fichiers parus depuis la passe précédente) : ce que disent les acteurs du thème, comme matière éditoriale, matière pour les réseaux sociaux et carte des relations (règle 8).
2. **Diagnostiquer.** Comparer avec la ligne précédente du journal des KPI. Repérer les pages non indexées à potentiel, les pages à impressions dont le CTR est faible, les défauts techniques avérés, le maillage interne, les affaires dont l'intérêt monte et les relais possibles.
3. **Agir.** Choisir au plus 3 actions, classées selon le rapport entre impact probable et effort. Préparer les diffs et les PR.
4. **Restituer.**
   - Écrire la section SNY du dossier du lundi, qui contient : 3 résultats au plus, le tableau des KPI, les freins, les actions faites avec leurs preuves, les actions proposées, 2 décisions au plus, les coûts et les blocages.
   - La copier dans `docs/seo/rapports/AAAA-Sxx.md` via une PR documentaire `ops/seo-rapport-AAAA-Sxx` sur ce dépôt.
   - Ajouter une ligne au journal des KPI ci-dessous.
   - Le rapport QGMC ne contient qu'un renvoi d'une ligne vers ce rapport.

## Procédure du jeudi

Passe d'action. Elle ne remplace pas la mesure du lundi et n'ajoute pas de ligne au journal des KPI.

1. **Mesure de contrôle.**
   - `gh workflow run sny-controle.yml -R 06adretn11/sousnosyeux -f rapport_seul=true`, puis lire le job `mesure-seo` de ce run. Les fenêtres GSC sont glissantes : on les compare au lundi en le disant (« jeudi, 7 j glissants »).
   - Audit local et recherche de relais, comme le lundi.
   - Veille thématique Muse (`sny-muse-inbox`) depuis le lundi (règle 8).
2. **Suivre les décisions du lundi.** Vérifier en ligne ce qui a été mergé ou publié depuis, vérifier les URL soumises à la main, constater ce qui attend encore un GO.
3. **Agir.** Au plus 3 actions nouvelles, en priorité :
   - les pages de demande générique et les pages territoriales qui peuvent citer des acteurs de terrain (stratégie, étape 3) ;
   - les posts pour les réseaux sociaux tirés de la veille thématique, et les messages aux relais influents, un par destinataire, avec la page visée (GO d'Adrien par réseau et par destinataire) ;
   - les défauts techniques ou d'indexation avérés.
4. **Restituer.** Section « SNY — Growth & SEO (jeudi) » du dossier du jeudi : actions faites avec leurs preuves, décisions (2 au plus), blocages. Copie dans `docs/seo/rapports/AAAA-Sxx-jeudi.md` via une PR documentaire `ops/seo-rapport-AAAA-Sxx-jeudi`. Le rapport QGMC ne contient qu'un renvoi d'une ligne.

## Stratégie d'impressions (décisions d'Adrien du 14/12/2026)

1. **Moteur principal : l'offre.** Les impressions suivent les fiches indexées. Le rythme de publication reste éditorial, pas SEO.
2. **Carte de la demande anonymisée (étape 1, décidée).** Chaque lundi, le job `mesure-seo` classe les requêtes en 5 segments : générique, territoire, établissement, marque, non classée (`scripts/seo/lib/carte-demande.mjs`). Il publie seulement des décomptes, les pages concernées et des termes du vocabulaire fixe ou des lieux tirés des fiches publiques. Une requête n'est jamais écrite, et le test `test-carte-demande.mjs` le garde. Usage : choisir les pages territoriales à ouvrir et les sujets génériques de l'étape 3.
3. **Pages de demande générique (étape 3, retenue dans la stratégie de développement du site).** Il s'agit de pages sans nom ni lieu, qui répondent aux recherches génériques : quoi faire face à un soupçon, comment signaler, comment se déroule une affaire (plainte, enquête, jugement). Elles s'appuient sur des sources officielles et peuvent **citer des acteurs de terrain** (associations, collectifs), sur le modèle du bloc « acteurs de terrain » des fiches, dans l'espoir de relais. Chaque page passe par le circuit éditorial habituel (proposition, GO, projection, vérification) et respecte CLAUDE.md §4. Volumes : les requêtes de la GSC (segment générique), et le Keyword Planner dans les conditions ci-dessous.
4. **Estimation de la demande (décision d'Adrien du 18/12/2026).** Le Keyword Planner du compte Google Ads de QGMC peut servir à estimer un potentiel de recherche pour SNY. Le compte n'est utilisé que pour ces estimations, sans campagne. Conditions :
   - lecture seule, exécutée hors des deux dépôts ;
   - aucun secret, fichier ni donnée de QGMC n'est copié dans ce dépôt ;
   - seuls des agrégats sont publiés : sommes, tranches et nombre de requêtes. Une requête contenant un nom n'est jamais écrite ;
   - Google Ads masque ou réduit les volumes des thèmes sensibles (violences, agressions) : ces volumes sont des planchers, pas des mesures.
5. **Autorité.** Le 14/12, Adrien confirme que la référence Wikidata vers une fiche SNY **n'a pas été posée par le projet** : c'est un signal extérieur. Aucune démarche de lien n'est engagée sans GO éditorial.

## Journal des KPI

Légende : `n.d.` = indisponible (accès manquant) ; `~` = estimation.

| Semaine | Clics 7 j | Impr. 7 j | CTR | Pos. | Indexées / sitemap | URL sitemap | Domaines référents tiers | Défauts techniques servis |
|---|---|---|---|---|---|---|---|---|
| 2026-S49 (baseline, 04/12) | n.d. | n.d. | n.d. | n.d. | n.d. (~0 visible sur le web) | 82 (72 fiches, 6 Hubs, 3 pages, accueil) | 0 identifié | 0 bloquant ; 58 titres > 65 car. ; 9 pages sans JSON-LD |
| 2026-S49 (1re lecture GSC, 05/12 ; 26/11 → 02/12) | 3 (préc. 0) | 40 (préc. 4) | 7,5 % | 16,7 | 48/82 (59 %) : 26 inconnues de Google, 8 découvertes non indexées | 82 | 0 identifié | idem |
| 2026-S50 (07/12 ; 28/11 → 04/12, run 47776454511) | 4 (préc. 0) | 47 (préc. 10) | 8,5 % | 15,6 | 60/82 (73 %) : 17 inconnues de Google, 5 découvertes non indexées | 82 | 0 identifié | 0 bloquant ; 58 titres > 65 car. ; 9 pages sans JSON-LD (inchangé) |
| 2026-S51 (14/12 ; 05/12 → 11/12, run 49243919477) | 7 (préc. 4) | 154 (préc. 47) | 4,5 % | 21,3 | 78/83 (94 %) : 4 inconnues de Google (pages territoriales), 1 découverte non indexée | 83 | 1 (wikidata.org, référence non éditoriale) | 0 bloquant ; 59 titres > 65 car. ; 9 pages sans JSON-LD (PR #212) |
| 2026-S52 (22/12 ; 12/12 → 18/12, run 50839486323, job annulé à 10 min après la lecture GSC) | 7 (préc. 7) | 121 (préc. 154) | 5,8 % | 12,0 | 89/92 (97 %) : 2 inconnues de Google, 1 découverte non indexée | 92 | 0 nouveau identifié (recherche web : résultats GitHub seulement) | 0 bloquant ; 65 titres > 65 car. ; 0 page sans JSON-LD |
| 2026-S53 (28/12 ; 19/12 → 25/12, run 52264450395, lancement manuel `rapport_seul`) | 13 (préc. 7) | 163 (préc. 121) | 8,0 % | 16,6 | 92/92 (100 %) | 92 | 0 nouveau identifié | 0 bloquant ; 65 titres > 65 car. ; 0 page sans JSON-LD |

## Accès

| Mesure | Accès | État au 04/12/2026 |
|---|---|---|
| Search Console | Compte de service propre à SNY, en lecture seule, dans le secret `GSC_SERVICE_ACCOUNT_JSON` du dépôt SNY | **Opérationnel depuis le 05/12** : propriété `https://sousnosyeux.org/`, accès restreint, sitemap lu par Google le 05/12 sans erreur (run 47490193545) |
| Bing Webmaster | Import depuis GSC | Non fait (facultatif) |
| Trafic et canaux (social, référents) | Cloudflare Web Analytics, sans cookie | Absent du site. Le jeton Cloudflare existant ne couvre que les scripts Workers |
| Clics vers les comptes sociaux | — | Non mesurable : le site ne contient aucun lien vers les comptes sociaux |
| Audit technique | `scripts/seo/audit-servi.mjs` (public, sans secret) | Opérationnel |
