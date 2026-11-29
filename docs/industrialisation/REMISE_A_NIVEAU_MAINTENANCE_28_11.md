# Remise à niveau de la maintenance — 28/11/2026 (état vérifié, causes, correctifs)

Point de départ : mandat du 28/11 (dossier de preuves préparé hors environnement). Tout ce qui suit a été **relu dans Neon, les journaux GitHub et le site servi** le 28/11 vers 14 h 30–16 h UTC, sur `main` = 3b9c838 (PR 172).

## 0. Synthèse courante — 29/11/2026, fin de passe (FAIT AUTORITÉ)

> Les sections 1 à 7 sont **historiques** (28/11) : elles contiennent des diagnostics depuis corrigés (§2-C retiré, §3 infirmé, §5 et §7-5 remplacés). Le §8 détaille la passe de finition, le §9 le contrôle du passage du temps, le §10 le libellé des Hubs (29/11) ; cette synthèse résume l'état de référence. Extraction Neon de référence : 2026-11-28T20:33Z (compléments du 29/11 : propositions des 5 matières non publiées). Site relu le 28/11 vers 20 h 45 UTC.
>
> **Références exactes** : `main` = `22d4073` (inchangé au 29/11). Code vérifié précédent = `6a47de7` (QA_PASSED, CI « Workers Builds » verte). Passe du 29/11 = `fd55613` (QA_PASSED, §9-5) ; libellé des Hubs = `bcd7f1e` (QA_PASSED, §10-3) — **dernier commit de code de la PR**. **Fusion et déploiement : non effectués** (refus du contrôle de permissions, non retenté) — aucun effet de cette PR n'est observé en production.

### 0-1. Problème de départ et périmètre traité

| Famille | Exemples démontrés |
|---|---|
| Informations manquées | Le Perreux : reprises AFP (Le Figaro, Le Dauphiné) qui nomment Germaine-Sablon, rejetées au rattachement ; verdict « sans preuve » masquant les articles suivants |
| Décisions non appliquées | FR-0146 : GO d'état appliqué à la carte, fiche jamais régénérée ; FR-0113 et POC-07 : GO de fiche du 03/11 jamais écrits dans leur Hub |
| Versions perdues | FR-0144 (1e785e7f) et FR-0046 (40d68f41) : deux GO concurrents sur la même base, une seule version servie |
| Incohérences de contenu | « suite inconnue » malgré une audience annoncée (FR-0144) ; « aucun acte au-delà de l'enquête » malgré une garde à vue (FR-0133) ; « audience annoncée » sans audience à venir (FR-0149) ; échéances relatives périmées présentées comme futures |
| Défauts de contrôle | réanalyses identiques (encarts tournants) ; repli de veille bloqué par des résultats anciens ; faux `STATUT_CONTRADICTOIRE` (FR-0032) ; cadence de `sny-maj-fiches` ~2 passages/jour |

### 0-2. Classes de défaillance

| Classe | Cause démontrée | Réalisation et apport | Protection | Preuve | État réel | Reste précis |
|---|---|---|---|---|---|---|
| Commune à article | « au Perreux » ≠ « Le Perreux-sur-Marne » au rattachement et au filtre de repli | reconnaissance sans article ; établissement toujours exigé | test-recherche-veille 13-14 | rejeu réel : Figaro / Dauphiné `OK` | poussé | passage `sny-cycle` réel |
| Mémoire « sans preuve » | verdict masquant 7 j, même avec matière nouvelle ou filtre corrigé | réessai sur article du jour de l'essai ou plus récent ; réexamen ciblé versionné (`data/reexamens-cibles.json`, 4 affaires) | tests 15, 18 (passage suivant sans doublon) | dry-run réel FR-0148 : 3 claims réexaminés | poussé | passage réel puis rejeu |
| Repli de veille | 3 résultats anciens suffisaient à ne jamais relancer | fenêtre de dates pour les affaires actives | test 16 | — | poussé | — |
| Réanalyses identiques | encarts « autres actualités » dans le corps extrait | empreinte stable pour réutiliser l'analyse | test 17 | 8 empreintes Actu.fr expliquées | poussé | compteur « analyses réutilisées » |
| État appliqué ≠ fiche | aucune voie après un STATE_CHANGE appliqué | `selectionnerEcartsEtat` | test-fiche-maj | sélection réelle : FR-0146 seule | poussé | proposition + GO |
| Versions concurrentes | « supplantée » = simple ligne de journal | détection, alerte unique, réconciliation par VERSION (nouveau conflit traité, refus conservé) | test-fiche-maj (2 conflits, 24 h) | sélection réelle : FR-0144, FR-0046 | poussé | 2 propositions + GO |
| GO de fiche non appliqué dans un Hub | promotion refusant tout dossier de Hub ; contrat `hub-application` jamais appelé | promotion via le contrat (contenu exact, base exacte, concurrence refusée, contrôle final, déjà appliqué = rien) ; publication embarque les Hubs | test-acquis, test-appliquer-hubs, test-fiche-priorite | simulation réelle : FR-0113, POC-07 promouvables | poussé | 1er `sny-clics` après fusion + site |
| Inconnues déduites contredites | la fusion avec la version approuvée gardait l'ancienne phrase dérivée | recalcul sur le déroulé fusionné, dans les deux sens | test-acquis | 64 dossiers : FR-0133, FR-0144, FR-0149 | poussé | propositions + GO |
| Dates d'audience | horizon fixe (14 j) : « lundi prochain » du 21/11 encore « à venir » le 28/11 | échéance calculée depuis la date de l'article (lecture la plus proche) ; échéance non établie ou passée → inconnue explicite, annonce conservée et attribuée, jamais « tenue » | test-generer-fiche (cas 21/11 → 23/11) | — | poussé (`6a47de7`) | — |
| **Échéance passée sans matière nouvelle** (29/11, §9) | aucun déclencheur ne relisait une fiche servie dont l'audience annoncée devient passée ; et la relecture faisait d'une **annonce** passée une « **Audience tenue** » ; « À venir : », « Prochaine étape · à venir » et la synthèse restaient de la version approuvée ; une rectification de la seule phrase dérivée était jugée « sans changement substantiel », donc jamais proposée | sélection `selectionnerEcheancesPassees` dans la maintenance des fiches existante (calcul pur à chaque passage ; relecture seulement en cas d'écart ; clé `echeance:<empreinte servie>`) ; annonce antérieure ≠ procès tenu ; présentation « à venir » retirée à la fusion ; rectification motivée admise comme `--correction` | test-echeance-passee (7, horloge contrôlée 6/12 → 8/12 → rejeu) | sélection réelle au 29/11 : FR-0144, FR-0149 (au 8/12 : FR-0144 aussi pour « À venir ») | poussé (`fd55613`) | 1er passage réel après fusion → candidates → GO |
| **Libellé de finalité des Hubs** (29/11, §10) | la carte et la phrase d'état appliquaient la règle de finalité, mais le libellé partagé des Hubs et de la fiche sans bloc de situation (`STATUT_LABELS`) affichait « Condamnation non définitive » sur la seule valeur stockée — **servi** sur le Hub Seine-Maritime (FR-0041), avec le chip « retenu par jugement non définitif » | règle unique `finaliteNonEtablie` (lib/etat-wording) réutilisée par la carte, la phrase d'état et `libelleStatut` (Hubs, fiche, Paris 11e) ; chip des faits du Hub aligné sur la fiche ; aucun statut ni donnée modifiés | test-wording-proces (+10 contrôles) | build local avant/après : Seine-Maritime « Condamnation · retenu par jugement » ; libellés « non définitif » restants tous fondés (finalité validée ou appel) | poussé (`bcd7f1e`) | build déployé après fusion |
| Audience renvoyée (Montauban) | audience renvoyée comptée comme procès tenu | `RENVOYEE` | test-generer-fiche | — | poussé | génération réelle `designee` |
| Procès en appel annoncé | « sera rejugé » non reconnu | motif étendu | test-prochain-acte (chaîne complète) | essai contrôlé | poussé | — |
| Procédures confondues (FR-0032) | classement 2022 (plainte antérieure, rouverte) contre condamnation 2025 | antériorité = marque **et** date antérieure à une autre issue datée | tests négatifs | source relue (BFM DICI 21/06/2025) | poussé | — |
| Cadence | `sny-maj-fiches` ~2 passages/jour | `workflow_run` sur `sny-clics` (30 min) | test-acteurs-terrain | `sny-clics` relancé toutes les 30 min sur `main` (observé 28/11) | poussé | 1er déclenchement automatique après fusion |
| ~~Matière acceptée sans voie~~ | **diagnostic faux** | **règle retirée** : 23 régénérations et autant de GO redondants évités | test-fiche-maj | 65/73 déjà servies (POC-05 en ligne : 12 paroles) | poussé (retrait) | — |

### 0-3. Diagnostics corrigés et travail retiré

- **Matière acceptée** : 73 analyses retenues un temps → 65 déjà servies par la projection, 1 sans libellé public, 7 relevant d'autres voies (tableau 0-4). La régénération est supprimée ; elle ne doit pas être réintroduite.
- **Le Perreux** : la recherche trouvait l'article ; la doctrine « article sans l'établissement » n'avait pas d'objet.
- **Inventaire** : 63 fiches / 5 Hubs exact ; mon « 50 / 2 » venait d'un périmètre incomplet.
- **FR-0032** : pas d'arbitrage, deux procédures.
- **FR-0137 / FR-0142** : faux positifs évités (audiences passées sans date, annonce dépassée par une étape datée).

### 0-4. Les huit matières acceptées hors projection

| Proposition | Affaire | Nature | Destination | Issue réelle |
|---|---|---|---|---|
| d2e2484d | FR-0012 | appel | événement `voie_de_recours` | **intégrée** : événement appliqué, « appel » présent sur la fiche servie |
| b7a50039 | FR-0133 | appel | événement `voie_de_recours` | **intégrée** (idem) |
| f64ef713 | FR-0046 | appel | événement `voie_de_recours` | **intégrée** (idem) |
| 83d53331 | FR-0133 | mobilisation annoncée, portée territoire « Caen » (ici, 07/10/2026) | aucune : Rots n'est pas dans « Caen » (pas de fiche) ; aucun Hub publié ne couvre le Calvados | **exclusion voulue, conservée en mémoire** — reprise automatique si un Hub contenant Caen est publié (voir règle ci-dessous) |
| 56564685 | FR-0029 | rassemblement d'enseignants annoncé, territoire « Matignon » (ici) | aucune : « Matignon » n'est ni Chauny ni un territoire de Hub résoluble (échec fermé) | **exclusion voulue, conservée** ; ne sera projetée par aucun Hub départemental. Réserve : l'URL rattachée (`ici.fr/hauts-de-france/aisne-02/chauny`) est une page de rubrique, pas un article — à ne pas réutiliser comme preuve |
| b9d70794 | FR-0146 | rassemblement de parents tenu le 06/11 (ToutMontpellier.fr), portée territoire **sans territoire nommé** | aucune : territoire absent → échec fermé partout (fiche et Hub) | **conservée, jamais projetée en l'état**, même si un Hub Hérault est publié ; reprise seulement par un fait corrigé (territoire ou portée nommés par la source) passé par une nouvelle proposition et un GO |
| b4c410a5 | FR-0146 | rassemblement annoncé (Actu.fr, 20/11), portée territoire sans territoire nommé | aucune (idem) | **conservée, jamais projetée en l'état** (idem) |
| dfcc5c1c | FR-0005 | inspection générale de la Ville de Paris (saisie le 30/01) : conclusions présentées aux familles ; type `mesure_institutionnelle`, **aucun libellé public** (Le Figaro, 06/11/2026) | aucune | **maintenue en attente, motif écrit** : l'accès libre et intégral à l'article n'a pas pu être vérifié (récupération refusée le 29/11 ; l'analyse n'en a lu que trois phrases d'ouverture) — principe « contenu non vérifié = non publiable ». Prochaine action, si la lecture libre est confirmée : matière rédigée dans `data/fiches-enrichissements/FR-2026-0005.json` puis `sny-maj-fiches enrichir=true` → mise à jour proposée pour GO. Aucun libellé inventé |

**Règle de périmètre appliquée aux mobilisations** (`scripts/lib/destinations.mjs`, en-tête et `destinationsDe`) : une information de portée « territoire » ne va sur une fiche que si la commune de l'affaire est contenue dans le territoire nommé par la source, et sur un Hub que si ce Hub est **publié** et que son périmètre contient ce territoire (échec fermé si le territoire est inconnu) ; sinon « l'information reste en mémoire (affaire sans fiche, territoire sans Hub), aucune page créée ». La projection (`project-evenements`, à chaque `sny-clics`) recalcule ces destinations : si un Hub couvrant le territoire est publié plus tard (avec son propre GO de Hub), la mobilisation y apparaît **sans nouveau GO sur le fait**. Aucun Hub n'est créé pour faire disparaître ces exceptions. Ces cinq éléments ne sont **ni publiés ni perdus**.

### 0-5. Résultats métier par affaire

| Affaire | Situation | Issue |
|---|---|---|
| FR-0113 (Bordeaux-Gironde), POC-07 (Paris 11e) | GO du 03/11 jamais appliqué | **GO existant réappliqué** au 1er `sny-clics` après fusion (simulation réelle) — non observé |
| FR-0146 Montpellier | fiche « enquête », carte « mise en examen » | candidate générée au 1er `sny-maj-fiches` → GO |
| FR-0144 Saint-Aubin, FR-0046 Rezé | versions perdues | candidates réconciliées → GO (FR-0144 : inconnue recalculée ; après le 7/12 la même candidate unique porte aussi l'échéance passée) |
| FR-0149 Beauvais | « audience annoncée » sans audience à venir | **déclencheur automatique désormais** (échéance, §9) : candidate au 1er `sny-maj-fiches` après fusion → GO ; plus de reprise manuelle nécessaire (vérifier avant tout dispatch) |
| FR-0133 Rots | inconnue « aucun acte au-delà de l'enquête » contredite | reprise `regenerer` après fusion (inconnue non dérivée de l'échéance : pas de déclencheur automatique) ; la candidate est désormais admise même si cette rectification est le seul changement (§9-3) → GO |
| FR-0148 Le Perreux | reprise AFP manquée | réexamen au prochain `sny-cycle` (simulation : 3 claims, Figaro candidat) ; `regenerer` disponible |
| FR-0150 Montauban | 5 refus | `designee` après fusion : confirmation de la cause |
| FR-0032 Gap | mises à jour bloquées | débloquées (fiche servie déjà juste) |
| POC-05 (Hub Paris 11e) | matière acceptée | **déjà servie** sur fiche et Hub (vérifié) |
| FR-0004, PARIS-006 | décisions éditoriales | §8-6 (attente humaine) |

### 0-6. Tests et preuves

Exécutés localement sur la branche : QA complète `scripts/qa/run-all.mjs` = **QA_PASSED** (avant chaque commit) ; tests ciblés : test-recherche-veille (25), test-fiche-maj (30), test-acquis (21), test-generer-fiche (99), test-prochain-acte (7), test-fiche-approbation (20), test-fiche-priorite (29), test-appliquer-hubs (10), **test-echeance-passee (7, 29/11)**, **test-wording-proces (+10 contrôles, 29/11)** ; build local du site (`astro build`, 75 pages) avant et après le correctif de libellé. Simulations réelles **en lecture seule** : sélection des mises à jour, promotion (`--depuis-propositions` sans `--ecrire`), dry-run du cycle sur FR-0148, rejeu des 64 dossiers servis. Observation publique : sitemap (63 / 5), fiches POC-05, FR-0012, FR-0133, FR-0046, Hub Paris 11e. CI de la PR : contrôle « Workers Builds » (seul contrôle configuré). **Non exécuté** : tout effet en production (fusion refusée).

### 0-7. Apports pour l'utilisateur

- **Déjà observé** : aucune régénération redondante ni GO inutile ne sera demandé pour la matière acceptée (retrait) ; les chiffres et le périmètre sont réconciliés.
- **Attendu après fusion (non observé)** : deux GO oubliés publiés sans nouvelle validation (FR-0113, POC-07) ; Montpellier, Saint-Aubin, Rezé, Rots, Beauvais remis en cohérence par des candidates soumises à GO ; Le Perreux retrouvé par la veille ; toute perte de version ou d'application signalée une fois ; une fiche dont l'audience annoncée passe sans article nouveau proposée à la correction **une seule fois**, sans jamais affirmer que l'audience s'est tenue ; des mises à jour de fiches toutes les 30 min au lieu de ~2 par jour, sans clic ; un Hub qui n'affirme plus « non définitive » quand la finalité n'est pas documentée (Seine-Maritime : effet visible au premier build déployé). Tant qu'une candidate attend un GO, la fiche servie reste l'ancienne version : elle n'est pas « corrigée ».
- **Couverture non délivrée (assumée)** : 4 mobilisations sans destination publique et 1 fait sans libellé (FR-0005), tableau 0-4.
- **Sollicitations Telegram** : uniquement des candidates à décision (une par affaire) et des alertes uniques par objet ; aucune relance d'un refus.

### 0-8. Reste à faire

1. **Fusion de la PR 173** (bloquée par le contrôle de permissions) — puis les vérifications du §8-7.
2. **FR-0004** et **PARIS-006** : décisions préparées au §8-6.
3. Contrôles récurrents actifs après fusion : `sny-clics` (promotion, contrôle du site servi), `sny-cycle` (veille, preuve, réexamens), `sny-maj-fiches` (écarts, réconciliations, **échéances passées**) ; signaux : `version-perdue:*`, `maj-fiche-bloquee:*`, `fiche-bloquee:*` (une fois par objet) ; journal `maj-fiche:echeance:*` (une sollicitation par version servie).
4. **FR-0005** : vérifier l'accès libre à l'article du Figaro avant toute matière rédigée (tableau 0-4).

## 1. Cibles internes — état réel (HISTORIQUE, 28/11)

| Cible | Objet résolu | État vérifié | Lecture |
|---|---|---|---|
| INT-001 Montpellier 0146 | `0c289b64` STATE_CHANGE enquête → mise en examen | ACCEPT 27/11 14:31, **appliqué** (événement 27/11 14:36) ; carte « mise en examen » ; fiche approuvée `3596b3e0…` (13/11) « enquête » | Rupture AVAL démontrée (§2-A) |
| INT-002 POC-05 | `f260ef64` | ACCEPT, application « conservee » 27/11 22:46 : rattachée à l'événement voie_de_recours du 08/07 déjà en base | Clos |
| INT-003 PARIS-006 | `5aa7ec2d` plainte → enquête | ACCEPT 27/11 14:22, application « bloquee » : le fait porté est une suspension | **Arbitrage** (le GO ne se transpose pas à un autre objet) |
| INT-004 Copello 0047 | `aca4236d` (fiche) | ACCEPT 27/11 20:56, approuvée et **servie** (hash `0ace6409ea155c94`) ; parole de Me Bucquet affichée « Date non établie » | Clos : aucune fausse date au 10/03 |
| INT-005 Saint-Aubin 0144 | `1e785e7f` (`ad1a2572…`) et `cd40fe3a` (`411b737c…`), même base | Deux GO le 27/11 ; seul `411b737c` est servi ; inconnues servies : « la suite de la procédure est inconnue » alors que le déroulé annonce le jugement du 7/12 | Perte de la rectification 1e785e7f ; version composée = **nouveau GO** (reprise `regenerer`) |
| INT-006 0144 audience | `0d374909` | écartée NON_PORTE_PAR_LE_CONTRAT ; audience du 7/12 **présente** dans le déroulé servi (« À venir ») | Information non perdue |
| INT-007 Montauban 0150 | `premiere-fiche:FR-2026-0150` | 5 refus `ETAT_CARTE_PERIME_OU_CONTREDIT` (21/11 15:04 → 27/11 01:15 UTC = 02 h 15 Paris) + 1 erreur de génération ; aucune proposition de fiche en base | §2-B |
| INT-009 Rots `0bb10e79` | REJECT Adrien 27/11 21:00 | Refus humain conservé | Clos |
| INT-010 `265d30bc` | écartée RATTACHEMENT_ERRONE_ARTICLE_SANS_LIEN | Exclusion conservée | Clos |
| PUB-002 Lingolsheim 0139 | carte servie, `data/cases.json`, Neon | « enquête » partout ; **jamais** « mise en examen » dans les 55 versions de `cases.json` ; aucun STATE_CHANGE | Constat infirmé, rien à aligner |

**29 décisions de l'export** : 29/29 retrouvées, portée intacte (24 ACCEPT, 4 REJECT, 1 REVIEW). Aucun refus ni aucune revue n'est devenu une acceptation. ~~18 des ACCEPT sont des enrichissements sans écriture (§2-C).~~ **Infirmé le 29/11 (§0, §8-3 bis)** : ces enrichissements acceptés sont servis par la projection `matiere`.

## 2. Causes démontrées et correctifs (PR « fix/maintenance-ecart-etat-fiche »)

**A. État appliqué, fiche jamais régénérée.** `proposer-mises-a-jour-fiches` ne lisait que les analyses ENRICHMENT (la source du 20/11 était en plus déjà listée : `SOURCE_DEJA_DANS_LA_FICHE`). `proposer-premieres-fiches` écarte les affaires déjà dotées d'une fiche. → `selectionnerEcartsEtat` : fiche approuvée ≠ carte, avec un événement appliqué portant l'état de la carte ⇒ régénération avec l'article de l'événement, avant les enrichissements. Une proposition faite n'est jamais refaite ; un blocage est réévalué après 24 h. Sur données réelles : **1 affaire, FR-2026-0146**.

**B. Montauban : audience renvoyée lue comme procès (hypothèse forte, à confirmer par la relance).** Les sources AFP rapportent une audience correctionnelle d'une procédure distincte, **renvoyée** au 1/12. Le compositeur comptait toute audience de jugement datée et passée comme « procès tenu » (rang 4 > mise en examen ⇒ refus). → Une audience renvoyée, reportée ou ajournée n'est plus un procès tenu ; « renvoyé devant le tribunal » (ordonnance de renvoi) n'est pas visé.

> **§2-C RETIRÉ le 29/11 — diagnostic faux, règle supprimée du code (voir §0 et §8-3 bis).** Des 73 analyses : 65 déjà servies par la projection, 1 sans libellé public, 7 relevant d'autres voies. Conservé ci-dessous pour traçabilité uniquement.

~~**C. Matière acceptée sans voie vers la fiche.**~~ Un GO sur une parole ou une réaction n'écrit rien (la matière reste dans `state_proposals.facts`), et la mise à jour de fiche l'écartait comme `AUCUN_EVENEMENT_JUDICIAIRE`. → Une analyse **acceptée par l'éditeur** (décideur humain) déclenche une version candidate, même si sa source est déjà listée. Sur données réelles : **73 analyses, 23 affaires**, traitées à 2 par passage. Le GO de la parole n'approuve pas la fiche : chaque version repasse par sa propre proposition. Le plafond d'envoi existant (10/jour) protège des rafales.

**D. Cadence réelle.** `sny-maj-fiches` (cron horaire) : ~2 passages/jour mesurés. → `workflow_run` sur sny-clics (cœur de rythme du Worker, 30 min).

**E. Reprise ciblée.** Il n'existait aucune voie pour remettre en cohérence une fiche approuvée (GO perdu, inconnues contredites, source apportée par un humain). → Entrée `regenerer` + `case` dans sny-maj-fiches : générateur et gardes habituels, `data/fiches-sources-extra.json`, proposition Telegram (jamais publiée).

## 3. Le Perreux 0148 — cause amont

> **Diagnostic ci-dessous INFIRMÉ le 28/11 au soir (voir §7-1).** La recherche trouvait la reprise du Figaro ; le Dauphiné nomme bien Germaine-Sablon et les Thillards. La perte venait du filtre de rattachement (« au Perreux » ≠ « Le Perreux-sur-Marne ») et de la mémoire `SANS_PREUVE`. La « question de doctrine » n'a plus d'objet.

`case_checks` : la requête de veille est ancrée sur `"Germaine-Sablon"`. ~~La dépêche AFP du 27/11 (Le Figaro, Le Dauphiné) n'apparaît dans aucun passage.~~ Le repli « commune + rôle » existe, mais ne tourne que si les requêtes principales ne ramènent **rien**, et la lecture exige que la page nomme l'établissement (garde-fou délibéré contre les faux rattachements). Les titres vus (Le Parisien, Citoyens.com du 19/11, Seven Radio) ont produit des claims `SANS_PREUVE`, jamais de proposition, tandis que l'article Actu.fr du 13/11 a été réanalysé 10 fois. **Action prise** : les 3 références du dossier sont versionnées dans `data/fiches-sources-extra.json`, pour une reprise `regenerer`. **Résiduel** : élargir la détection aux articles qui ne nomment pas l'école est un choix de doctrine de rattachement, à trancher.

## 4. File d'attente (state_proposals, 60 jours, 28/11)

Sans décision : 165 ENRICHMENT envoyées, 29 jamais envoyées, 77 NO_CHANGE (non envoyées, normal), 45 AMBIGUOUS, 18 STATE_CHANGE (§5), 34 écartées avec motif. ACCEPT : 102 ENRICHMENT (dont 73 désormais repris, cf. §2-C), 10 STATE_CHANGE. REJECT : 16 (conservés). 7 doublons FR-0144 « mise en examen → procès » (même audience du 7/12) sont parqués, `info` sans message : jamais affichés à Adrien ; inapplicables par contrat.

## 5. Arbitrages restants — HISTORIQUE (matin du 28/11, caducs : voir §8-6)

> Conservé pour traçabilité. 1 et 2 sont remplacés par des candidates complètes (§8-6) ; 3 et 4 n'ont plus d'objet (§7-1, §8-2). Les chiffres du §4 sont aussi remplacés par l'extraction horodatée du §8-3.

1. **FR-2026-0004** (HOLD) : 2 STATE_CHANGE « enquête → condamnation non définitive » (décision du 15/09/2026) envoyées, jamais décidées ; la carte dit « enquête ».
2. **PARIS-006 `5aa7ec2d`** : GO donné sur un objet typé « suspension » pour l'état « enquête » ; le GO ne vaut pas pour la transition.
3. **Doctrine de détection** (§3) : accepter un article qui nomme la commune et le rôle, sans l'établissement ?
4. **FR-2026-0032** (contradiction condamnation/classement) : non traité dans ce passage.

## 6. Relances prévues après fusion (aucune publication : chaque sortie est une proposition Telegram)

- sny-maj-fiches automatique : FR-2026-0146 (écart d'état), puis les 23 affaires à matière acceptée.
- `case=FR-2026-0150 designee=true` : première fiche Montauban (preuve de §2-B).
- `case=FR-2026-0144 regenerer=true` : version composée (rectification 1e785e7f + ajouts cd40fe3a).
- `case=FR-2026-0148 regenerer=true` : dépêche AFP du 27/11.
- `case=FR-2026-0133 regenerer=true` : inconnues contredites par le déroulé (PUB-003).

Diffusion sociale : bloquée tant que ces fiches ne sont pas approuvées et servies (relais REVIEW). Aucune voie manuelle utilisée.

---

## 7. Poursuite durable — 28/11 au soir (consigne « prévenir durablement »)

Base : `main` = 22d4073 (PR 174), branche rebasée sans conflit. États : **P** préparé (code + tests) · **D** déployé (sur `main`) · **R** rattrapage vérifié (contenu servi ou décision relue) · **O** fonctionnement récurrent observé (déclenchement automatique réel).

### 7-1. Le Perreux : ce qui s'est réellement passé (relu le 28/11, rejoué sans écriture)

| Étape | Constat | Preuve |
|---|---|---|
| Requêtes de veille | `"Germaine-Sablon" Le Perreux-sur-Marne` (avant + ouverte) **trouvent** Le Figaro 27/11 et Actu.fr 27/11 | rejeu RSS du 28/11 ; `case_checks` 27/11 16:59 : 11 résultats, 5 candidats |
| Routage → claim | claim `NON_QUALIFIE` 2026-11-27 (+ `SUSPENSION` 19/11) | `case_checks.vus` du 27/11 : verdict `SANS_PREUVE` |
| Recherche de preuve (Bing) | ouvre Le Figaro et sa vidéo ; Le Parisien 13/11 non rouvert (403 mémorisé le 14/11, réessai à 14 j) | rejeu `trouverSources` |
| Corps extrait | Le Figaro (3 347 c.) et Le Dauphiné (3 708 c.) **contiennent** « Germaine-Sablon » et « Thillards » | rejeu `lirePage` |
| **Filtre fautif** | `rattacher` : commune absente — le texte dit « **au** Perreux-sur-Marne », la fiche « **Le** Perreux-sur-Marne » → `NE_NOMME_PAS_ETABLISSEMENT_ET_COMMUNE` → 0 candidat → `SANS_PREUVE` (sortie muette dans les journaux) | rejeu : `DOUTEUX`, signaux sans commune |
| **Second verrou** | le verdict `SANS_PREUVE` masque 7 jours tout claim de même acte ± 3 j : le 28/11, Actu.fr 27/11 (lisible) n'est pas réessayé | entonnoir du 28/11 : 554 claims « déjà vérifiés » |
| Réanalyses Actu.fr 13/11 | 8 empreintes en 12 jours : l'extracteur garde les encarts « autres actualités » qui tournent | rejeu du corps ; `state_proposals` 14/11 → 26/11 |

Après correctif, rejeu réel sans écriture (`watch-updates --case` puis `maintenance-cycle --dry-run --sans-preuve`) : les claims Le Figaro 27/11 et Actu.fr 27/11 passent **à prouver** (le 19/11, sans matière nouvelle, reste masqué) ; `trouverSources` retient Le Figaro et Actu.fr comme candidates. La lecture par le modèle se fera au prochain passage réel.

### 7-2. Tableau par classe de défaillance

| # | Cause démontrée | Correction générale | Rattrapage | Protection | Preuve réelle | État | Reste à faire |
|---|---|---|---|---|---|---|---|
| 1 | Commune à article non reconnue (« au/du Perreux », « aux Mureaux ») : reprises rejetées au rattachement et au filtre de repli | `communePresente` + `racineCommune` : nom sans article, mot entier ; établissement toujours exigé | FR-0148 (communes concernées : 0021, 0099, 0106, 0148) | test-recherche-veille 13-14 | rejeu Figaro / Dauphiné : `OK` | P | D, puis O au premier sny-cycle |
| 2 | Mémoire `SANS_PREUVE` aveugle à la matière nouvelle (7 j) | `memoireFaitEcran` : réessai si un article du jour de l'essai ou plus récent ; borné | FR-0148 | test-recherche-veille 15 ; test-prochain-acte 2 | dry-run réel : 2 claims à prouver | P | O au sny-cycle |
| 3 | Repli de veille jamais relancé dès 3 résultats, même périmés | `rechercheMaigre` : affaire active → seuls les résultats de la fenêtre comptent ; affaire dormante inchangée (budget) | — | test-recherche-veille 16 | pas la cause pour 0148 | P | — |
| 4 | Réanalyses identiques (encarts tournants) | `empreinteStable` : réutilisation si la prose et les phrases sur l'affaire sont inchangées ; une vraie mise à jour relance | — | test-recherche-veille 17 | 8 empreintes Actu.fr expliquées | P | mesurer « analyses réutilisées » après déploiement |
| 5 | État appliqué, fiche jamais régénérée (PR 173) | `selectionnerEcartsEtat` | FR-0146 seule retenue | test-fiche-maj | sélection réelle | P | D, proposition, GO |
| 6 | ~~Matière acceptée sans voie vers la fiche (PR 173)~~ **DIAGNOSTIC RETIRÉ le 29/11 (§8-3 bis)** | analyse acceptée par l'éditeur → version candidate ; **une candidate par affaire** (écart, réconciliation, enrichissements réunis) | 23 affaires, 2 par passage | test-fiche-maj | sélection réelle : 23 retenues | P | §7-4 |
| 7 | **Versions concurrentes** : deux GO sur deux candidates de même base, une seule servie, l'autre « supplantée » en simple ligne de journal | `versionsApprouveesPerdues` → alerte unique + candidate réconciliée (nouveau GO), apports non repris nommés ; jamais refaite | **FR-0144** (1e785e7f) et **FR-0046** (40d68f41 : 6 étapes perdues le 19/11, jamais signalées) | test-fiche-maj (symétrie, chaîne linéaire, consolidation = échec fermé) | sélection réelle : ces 2 affaires sur 26 | P | D, 2 propositions, GO |
| 8 | **Inconnues contredites** : la fusion gardait « suite inconnue » de la version approuvée et jetait la phrase recalculée ; « aucun acte au-delà de l'enquête » malgré une garde à vue | `conserverAcquis` recalcule les inconnues déduites sur le déroulé fusionné (remplacement / retrait motivé, visibles dans la mise à jour) ; étape « annoncée » = datée à venir, ou au futur dans un article de moins de 30 j | FR-0144, FR-0133 (seules touchées — contrôle refait sur les 64 dossiers, Hubs compris, §8-3 ; 0137 / 0142 = faux positifs évités) | test-acquis, test-generer-fiche | rejeu sur les 50 dossiers servis | P | D, GO |
| 9 | Audience renvoyée lue comme procès tenu (Montauban, PR 173) | `RENVOYEE` dans le compositeur | FR-0150 | test-generer-fiche | — | P | **confirmer par la génération réelle** (`designee`) |
| 10 | Procès en appel annoncé non reconnu (« sera rejugé ») | `ANNONCE_AUDIENCE` | — (formule de Rezé) | **test-prochain-acte** : chaîne complète sur une affaire synthétique sans l'acte | essai contrôlé, aucun effet public | P | — |
| 11 | Deux procédures confondues : classement d'une plainte antérieure (2022) contre condamnation (2025) → `STATUT_CONTRADICTOIRE` à chaque relecture (FR-0032) | issue de classement marquée « antérieure / rouverte / premier signalement » exclue des issues (reste au déroulé) | FR-0032 débloquée | test-generer-fiche (Gap ; un vrai classement reste bloquant) | fiche servie relue : déjà juste | P | génération réelle au prochain enrichissement |
| 12 | Cadence (~2 passages/j) et reprise | `workflow_run` sur sny-clics (30 min) ; concurrence sans annulation ; journal écrit après génération ; poussée avec rebase ; « DÉJÀ PROPOSÉE » par empreinte | — | test-acteurs-terrain | — | P | O aux premiers `workflow_run` |

### 7-3. Réévaluation : clés réellement utilisées

| Situation | Clé | Résultat |
|---|---|---|
| Même matière, rien de neuf | `case_checks.vus` (titres) ; analyse (affaire, article, empreinte exacte OU stable, moteur) ; proposition `fiche|<id>|<hash>` | aucun doublon, aucune sollicitation |
| Nouveau fait sur une affaire déjà proposée | claim : article publié le jour de l'essai `SANS_PREUVE` ou après ; mise à jour : clé = identifiant d'analyse | réévaluation, candidate si nécessaire |
| Source, extraction ou filtre corrigés | `SANS_PREUVE` expire à 7 j ; 403 à 14 j ; écart d'état / réconciliation bloqués : 24 h | réexamen borné, jamais massif (554 claims mémorisés) |
| Refus humain | `REJECT` humain ; réconciliation proposée ou refusée (journal) | conservé, jamais relancé techniquement |
| Erreur transitoire | `bloquee` / `erreur` / `delai` ⇒ réessai après 24 h ; un délai de génération n'est jamais « traité » | reprise sans perte de décision |

### 7-4. File (state_proposals hors lignes « +reactions », 60 jours, 28/11 soir)

| Catégorie | n | âge médian (j) | âge max (j) | Lecture |
|---|---|---|---|---|
| ENRICHMENT sans décision | 155 | 38,5 | 58,3 | envoyées ou retenues par le plafond (10/j) ; **rectifié §8-3 : la voie fiche NE les reprend PAS** (elle ne prend que les analyses acceptées) |
| ENRICHMENT écartées (motif écrit) | 15 | 4,1 | 5,1 | jamais montrées |
| ENRICHMENT ACCEPT / REVIEW | 7 / 5 | 14,3 / 8,5 | 49 / 11 | ACCEPT → classe 6 ; REVIEW = attente humaine |
| AMBIGUOUS sans décision | 46 | 32,6 | 58,2 | attente humaine (rattachement) |
| NO_CHANGE | 77 (+1 REJECT) | 27,5 | 58,3 | normal, jamais envoyées |
| STATE_CHANGE ACCEPT / REJECT / REVIEW | 10 / 1 / 3 | 36 / 51 / 45 | — | décidées |
| STATE_CHANGE sans décision | 18 | 17,9 | 46,4 | qualifiées ci-dessous |

STATE_CHANGE sans décision : 7 × FR-0144 « mise en examen → procès » (même audience du 7/12, inapplicables) ; 1 × FR-0004 dans la fenêtre (a3c164be ; le doublon 19d0f3f5 date du 24/09, hors fenêtre — rectifié §8-3) ; 2 × FR-0136 (candidate, envoyées le 12/10 : **attente humaine de 47 j**) ; 1 × FR-0013 (cible vide, envoyée) ; 3 × PARIS-001 et 4 × POC-10 (cible vide, **jamais envoyées** : pas un changement d'état). Rien n'est renvoyé en masse.

**Parole suivie** : `e074d4f8` (FR-0148, acceptée) est retenue dans le groupe FR-0148 de la sélection réelle ; la candidate la portera sous « Paroles et réactions ». **Rectifié §8-4** : 5 Hubs sont servis, pas 2 ; le parcours Hub est suivi sur POC-05 (Paris 11e). Candidate observable après le passage réel.

### 7-5. Arbitrages préparés — HISTORIQUE (soir du 28/11, remplacés par §8-6)

1. **FR-0004 (HOLD granularité)** — la condamnation du 15/09/2026 est déjà ACCEPTÉE deux fois (87a90d03, a2e36cea), mais le HOLD empêche toute écriture ; 2 doublons non décidés (19d0f3f5, a3c164be). **A (recommandée)** scinder : nouvelle affaire « animateur condamné le 15/09/2026, faits 2022-2024 » portant la condamnation, FR-0004 reste « enquête » pour les interpellations de mars 2026 ; **B** lever le HOLD et appliquer à FR-0004 (risque d'attribuer une condamnation à trois personnes) ; **C** statu quo.
2. **PARIS-006 `5aa7ec2d`** — le GO porte sur un fait typé suspension ; la même source (20 Minutes, 31/07/2025) écrit « L'enquête de police et l'enquête administrative devront… ». **A** préparer une proposition « plainte → enquête » sur cette citation (nouveau GO) ; **B** garder « plainte ».
3. **Le Perreux** — la question de doctrine « article sans l'établissement » **tombe** : les reprises nomment l'école ; le défaut était technique (classe 1).
4. **FR-0032** — plus d'arbitrage : la « contradiction » était deux procédures (classe 11).

---

## 8. Passe de finition — 28/11, 20 h 30 UTC (état courant de référence)

`main` = 22d4073 (inchangé depuis le §7). PR 173 : fusionnable, non fusionnée (refus du contrôle de permissions, §8-7). Extraction Neon de référence : **2026-11-28T20:33:25Z**.

### 8-1. Réexamens (finition A)

| Situation | Mécanisme (existant, complété) | Preuve |
|---|---|---|
| Article ANCIEN rejeté, devenu exploitable après correction du filtre | `data/reexamens-cibles.json` (versionné, motivé, 4 affaires à commune à article) + mémoire de claim désormais **versionnée** (`…|SANS_PREUVE|routage-veille-0.3.0`) : pour une affaire listée, un `SANS_PREUVE` écrit par un routage antérieur ne fait plus écran, quelle que soit la date de l'article ; l'essai du code corrigé redevient la référence. Les 554 autres claims ne sont pas touchés. Compteur « réexamens ciblés » dans l'entonnoir. | test-recherche-veille 18 ; dry-run réel FR-0148 : **3** claims réexaminés, dont `SUSPENSION` 19/11 (Citoyens.com, article ancien) |
| Passage suivant sans changement | la mémoire versionnée masque de nouveau ; ETABLI / REVIEW jamais touchés ; affaire non listée inchangée | test-recherche-veille 18 |
| NOUVEAU conflit sur une affaire déjà réconciliée | « jamais refaite » = clé de la VERSION perdue (`concurrente:<hash>`), pas de l'affaire : `reconciliationsATraiter` (fonction pure extraite du script) | test-fiche-maj : 1er conflit réconcilié → passage inchangé = rien ; 2e conflit → seule la nouvelle version ; refus éditorial → jamais relancé ; bloqué → 24 h |

### 8-2. Dates et procédures (finition B)

- **Échéance relative dépassée** : « sera jugé lundi prochain » (article du 10/11, vu le 28/11) ou « demain » (article du 20/11) n'est plus une étape « à venir » ; l'annonce reste au déroulé, attribuée, sans devenir une audience tenue ni une décision. ~~Horizon : 2 j (demain), 14 j (autres formules relatives).~~ **Remplacé le 29/11** : l'horizon fixe ne prouvait rien (article du samedi 21/11 « lundi prochain », lu le 28/11 : encore « à venir »). L'échéance est désormais calculée depuis la **date de l'article** (`echeanceEtape`, lecture la plus proche : 21/11 → lundi 23/11 ; « le 7 décembre » → année de l'article) ; l'étape n'est « à venir » que si cette échéance n'est pas passée ; échéance passée ou non établie (« prochainement », sans date d'article) → inconnue explicite « une étape avait été annoncée … sa date n'est pas établie ou est passée ; sa tenue et son issue ne sont pas documentées » ; une annonce suivie d'une étape datée de même nature (audience → audience/décision ; déferrement → mise en examen/audience/décision) est dépassée. Même recalcul à la fusion des acquis, dans les deux sens. Rejeu sur les 64 dossiers servis au 29/11 : FR-0133, FR-0144 et **FR-0149** (Beauvais : « audience annoncée » servie à tort — la seule audience est la décision de détention passée). test-generer-fiche (cas 21/11), test-acquis. `acte-procedural` exigeait déjà une date en jour complet : inchangé.
- **FR-0032** : le mot ne décide plus seul — un classement n'est écarté que s'il porte une marque d'antériorité **et** une date (ou année écrite) strictement antérieure à une autre issue datée. Tests négatifs : mot sans date → contradiction ; classement postérieur → contradiction. **Source relue** (BFM DICI, 21/06/2025) : « ancienne plainte, déposée en avril 2022 … classée par le parquet en décembre 2022 avant d'être [rouverte] » — plainte antérieure, versée ensuite à la nouvelle procédure ; la condamnation du 26/11/2025 est l'issue de celle-ci.

### 8-3. Chiffres et périmètre réconciliés (finition C)

**STATE_CHANGE sans décision** : 27 au total ; 19 dans la fenêtre de 60 j hors `+reactions`, dont 1 écartée ⇒ **18** = FR-0144 ×7 + PARIS-001 ×3 + POC-10 ×4 + FR-0136 ×2 + FR-0004 ×1 (a3c164be) + FR-0013 ×1. Le « 2 × FR-0004 » du §7-4 était faux : 19d0f3f5 date du 24/09 (hors fenêtre), comme 7 autres lignes du 24/09 (814d9f6f, 72a4a977, 98f8e517, a72fed94, e187ec12, 8e54d33a, 012fa34e).

**Enrichissements** (unité = ligne `state_proposals`, une analyse d'un article pour une affaire ; les lignes `+reactions` portent les paroles / réactions) :

| Mesure | Fenêtre | Filtre | Valeur |
|---|---|---|---|
| voie fiche (règle de la PR 173, RETIRÉE §8-3 bis) : analyses retenues | 21 j (fenêtre de `proposer-mises-a-jour-fiches`) | ACCEPT humain, rattachement OK, fiche publique approuvée, hors HOLD, non déjà traitée | **73** analyses (70 `+reactions`) → **44** sources distinctes → **23** affaires |
| ACCEPT humain non retenues | 21 j | — | 19 : 17 sans fiche publique (voie « premières fiches »), 1 HOLD, 1 déjà traitée |
| ACCEPT humain | 60 j | **hors** `+reactions` | **7** (ce sont les 7 du §7-4 : filtre différent, pas une contradiction) |
| sans décision | 60 j | hors `+reactions`, non écartées | **155** — **non reprises** par la voie fiche (aucune n'est un événement judiciaire étayé) ; elles restent des attentes humaines ou des informations sans bouton |

**Corpus** : l'inventaire initial (**63 fiches, 5 Hubs**) est **juste**. Mon contrôle du §7 portait sur `isoles.json` seul (50 dossiers) et sur une liste de Hubs périmée. Réalité du 28/11 : 64 dossiers dans `data/hub-matiere` = 50 isolés + Paris 11e 8 + Landes 2 + Hautes-Alpes 2 + Bordeaux-Gironde 2 (Haute-Garonne, Hérault, Seine-Maritime, Somme : 0 dossier) ; `sitemap.xml` sert **63** `/affaires/` et **5** `/territoires/` (Bordeaux-Gironde, Hautes-Alpes, Landes, Paris 11e, Seine-Maritime). Seul dossier non servi en fiche : **FR-0016** (Hub Paris 11e) — aucune approbation de fiche (`fichesApprouvees`), page 404, cité dans le Hub : conforme. Publiées sans fiche : FR-0004, 0013, 0026, 0143, 0145, 0150. Contrôle des inconnues refait sur les **64** dossiers : **trois** fiches concernées — FR-0133, FR-0144 et FR-0149 (FR-0149 trouvée au rejeu du 29/11 avec le calcul d'échéance, cf. §8-2).

### 8-4. Destination Hub (finition D) — défaut trouvé et corrigé

Une mise à jour de fiche dont le dossier vit dans un Hub était générée, proposée, approuvée, puis **refusée par construction** à la promotion (`DOSSIER_DEJA_PRESENT_PAS_D_ECRASEMENT`) ; le contrat `lib/hub-application` (empreinte exacte, base = dossier actuel du Hub, refus si modification concurrente) n'était appelé par **aucun** script. Pertes réelles : **FR-0113** (`1291ae36`, Bordeaux-Gironde) et **POC-07** (`a7eafd94`, Paris 11e), approuvées le 03/11 sur la version servie, jamais appliquées. (FR-0114 `a78fdc19`, FR-0115 `af7a64e7`, POC-09 `c96821e7`, sans base, ont été remplacées par les versions de Hub approuvées ensuite : pas des pertes.)

Correction : `decider` applique le contrat de Hub ; `promouvoir-fiche` écrit le fichier du Hub ; `--controle-final` relit et restaure aussi les Hubs ; `publier-projection.sh` embarque les fichiers de Hub. Tests : test-acquis (Hub : base exacte, concurrence → BASE_PERIMEE, sans base → refus, déjà appliquée → rien) + test-appliquer-hubs. **Simulation réelle en lecture seule** : le prochain passage `sny-clics` après fusion **promeut FR-0113 et POC-07** (contenu exact des GO du 03/11, contrôle de chronologie passé) et refuse FR-0046 / FR-0144 (versions perdues : réconciliation).

Parcours de la matière acceptée vers le Hub, suivi sur **POC-05** (Hub Paris 11e) et **vérifié sur le site servi** : 13 matières acceptées (paroles de Me Royer, Me Kopp, #MeTooÉcole, parents sous pseudonyme ; BFMTV, franceinfo, Paris Match, L'Humanité). Le dossier `b0d36ead` n'en porte aucune, mais la projection `matiere` (14 entrées POC-05, destinations fiche + Hub `paris-11e`) les sert : `https://sousnosyeux.org/affaires/poc-05/` et `/territoires/paris-11e/` contiennent « Royer », « Kopp », « #MeToo », « lâcheté » (relu le 28/11 ~20 h 45 UTC). Attribution et source : celles de la proposition acceptée (`carteReponse` : locuteur, qualité, extrait entre guillemets, média). Aucune nouvelle version de fiche n'est nécessaire.

### 8-3 bis. Diagnostic de la PR 173 RETIRÉ (« matière acceptée sans voie vers la fiche »)

Le 28/11, j'ai conclu qu'un GO sur une parole « n'écrivait rien » et j'ai fait déclencher une version de fiche pour chaque matière acceptée. C'est faux : `project-evenements` (via `lib/matiere-validee`) projette toute décision ACCEPT portant un libellé public dans `data/evenements.json` (`matiere`, destinations calculées), et la fiche comme le Hub l'affichent (`matiereFiche`, `matiereHub`). Mesure : **65 des 73** analyses retenues sont déjà servies ; 1 sans libellé public ; 7 non projetées (4 rassemblements / mobilisations, 3 appels — voies propres : règles de destination et événements de recours). Conséquence corrigée : la voie fiche ne régénère plus pour une matière acceptée (retour au comportement d'origine), ce qui évite 23 candidates redondantes, autant de GO inutiles et un risque de double affichage. Les 18 « enrichissements acceptés sans effet » de l'audit initial avaient bien un effet public.

### 8-5. Tableau de clôture

| Classe | Correction générale | Protection | Preuve obtenue | État | Reste précis |
|---|---|---|---|---|---|
| Commune à article | rattachement + repli sans article | test-recherche-veille 13-14 | rejeu Figaro / Dauphiné `OK` | préparé | passage sny-cycle réel |
| Mémoire SANS_PREUVE | matière nouvelle + réexamen ciblé versionné | tests 15, 18 | dry-run réel : 3 claims réexaminés | préparé | passage réel, puis rejeu sans doublon |
| Repli sur résultats périmés | `rechercheMaigre` | test 16 | — | préparé | — |
| Réanalyses identiques | `empreinteStable` | test 17 | 8 empreintes expliquées | préparé | compteur « analyses réutilisées » |
| État appliqué ≠ fiche | `selectionnerEcartsEtat` | test-fiche-maj | sélection réelle FR-0146 | préparé | proposition + GO |
| ~~Matière acceptée sans voie~~ | **retiré** : la projection `matiere` sert déjà la matière acceptée (65/73) ; la voie fiche ne régénère plus pour elle | test-fiche-maj | site servi : POC-05 (12 paroles, fiche + Hub) | vérifié (servi) | 7 non projetées = rassemblements / appels, voies propres |
| Versions concurrentes | détection, alerte unique, réconciliation par version | test-fiche-maj (2 conflits) | sélection réelle FR-0144, FR-0046 | préparé | 2 propositions + GO |
| **Hub non appliqué** | contrat de Hub branché à la promotion et à la publication | test-acquis, test-appliquer-hubs | simulation réelle : FR-0113, POC-07 promouvables | préparé | passage sny-clics réel + site servi |
| Inconnues contredites | recalcul sur déroulé fusionné | test-acquis, test-generer-fiche | 64 dossiers : 0133, 0144, 0149 | préparé | propositions + GO |
| Dates relatives / audience au futur | échéance calculée depuis la date de l'article (plus d'horizon fixe) ; « sera rejugé » | test-generer-fiche, test-prochain-acte | cas du 21/11 → 23/11 ; essai enchaîné | préparé (`6a47de7`) | — |
| Échéance passée sans matière nouvelle | sélection par échéance dans la maintenance des fiches ; annonce passée ≠ audience tenue (§9) | test-echeance-passee | sélection réelle : 0144, 0149 | préparé (`fd55613`) | 1er passage réel + GO |
| Audience renvoyée (Montauban) | `RENVOYEE` | test-generer-fiche | — | préparé | génération réelle `designee` |
| Procédures confondues (FR-0032) | antériorité = marque + date antérieure | tests négatifs | source relue | préparé | — |
| Cadence / reprise | workflow_run sur sny-clics | test-acteurs-terrain | sny-clics tourne toutes les 30 min sur `main` (observé) ; sny-maj-fiches n'a pas encore ce déclencheur | préparé | **1er déclenchement automatique** après fusion |

### 8-6. Décisions éditoriales préparées (remplacent §5 et §7-5)

**FR-2026-0004 — École Vigée-Lebrun (Paris 15e)**
- **Statut actuel : HOLD maintenu, hors application.** Aucune option n'est appliquée automatiquement ; les GO 87a90d03 et a2e36cea (condamnation du 15/09/2026) restent conservés et rattachés à leur objet ; les doublons a3c164be et 19d0f3f5 ne sont pas renvoyés.
- **Sources exactes** : Le Parisien, 20/03/2026 — https://www.leparisien.fr/paris-75/paris-trois-hommes-dont-deux-animateurs-periscolaires-interpelles-pour-agressions-sexuelles-sur-douze-enfants-a-lecole-20-03-2026-JPKBOBEW5BBTZEMR6FDSHUOOVY.php (inaccessible : 403) ; CNEWS, 20/03/2026 — https://www.cnews.fr/faits-divers/2026-03-20/violences-sexuelles-dans-le-periscolaire-paris-trois-hommes-dont-deux ; franceinfo, 15/09/2026 — https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/scandale-des-violences-sexuelles-dans-le-periscolaire-un-animateur-d-une-ecole-du-15e-arrondissement-de-paris-condamne-a-un-an-de-prison-ferme_8193590.html ; RFI, 15/09/2026 — https://www.rfi.fr/fr/france/20260915-france-premi%C3%A8re-peine-de-prison-ferme-dans-le-scandale-du-p%C3%A9riscolaire-parisien (Le Dauphiné exclu : proposition a14de52e REFUSÉE).
- **Éléments de continuité** : CNEWS répartit les trois hommes interpellés entre trois écoles — « Dans une école du XVe arrondissement, neuf enfants âgés de 6 à 9 ans auraient été victimes d'agressions commises par un animateur » ; les deux autres concernent une maternelle du XXe et un établissement du Xe. franceinfo et RFI : « un ancien animateur de l'école Vigée-Lebrun » (XVe), faits de septembre 2022 à janvier 2024, neuf élèves de 5 à 10 ans ; franceinfo : « Suspendu dans un premier temps, il avait ensuite été licencié ». Concordent : arrondissement, rôle, nombre de victimes.
- **Incertitudes** : CNEWS ne nomme pas l'école — « école du XVe » = Vigée-Lebrun est une **déduction**, non une information sourcée ; Le Parisien (qui la nommait peut-être) est inaccessible ; les âges diffèrent (6-9 ans / 5-10 ans) ; aucune source ne dit que l'homme condamné est l'un des interpellés du 20/03. La carte FR-0004 a été créée à partir de la dépêche de mars (« trois hommes, douze enfants ») : elle agrège donc des faits d'autres écoles.
- **Candidate recommandée (A — recentrer, sous réserve)** : FR-0004 ne porte que l'animateur de l'école du XVe ; résumé neutre proposé : « Selon franceinfo et RFI (15 septembre 2026), un ancien animateur de l'école Vigée-Lebrun a été condamné ce jour-là en première instance par le tribunal correctionnel de Paris pour agressions sexuelles sur plusieurs enfants. Selon franceinfo, son avocat n'envisageait pas, à ce stade, de faire appel ; le caractère définitif actuel de la décision n'est pas documenté. » **Portée de la preuve** : condamnation en première instance ; caractère définitif actuel non documenté (la déclaration de l'avocat ne l'établit pas, et l'absence d'information n'établit pas non plus le caractère non définitif). **Expression dans le contrat** (corrigé le 29/11 ; l'équivalence « = définitif non établi » est retirée) : l'énumération `statut_judiciaire` n'a pas de valeur « finalité non documentée » ; la valeur stockée serait la catégorie technique « condamnation non définitive », **sans** finalité `non_definitive` validée. Avec ces données, l'affichage public calculé dit déjà la nuance : badge de carte « Condamné » (sans « non-déf. », `web/src/pages/index.astro:68`), phrase d'état « une condamnation a été prononcée » (`web/src/lib/etat-wording.ts:114`), ligne de fiche « Appel et caractère définitif non documentés » (compositeur). ~~Limite : le libellé des Hubs afficherait « Condamnation non définitive » sans condition.~~ **Corrigé le 29/11 (§10)** : le libellé des Hubs suit la même règle (« Condamnation »). Ce correctif d'affichage ne lève pas le HOLD et ne décide rien du périmètre. Aucun nouveau statut n'est créé. Mention de prudence : le lien avec les interpellations du 20/03 n'est pas établi par les sources. Enfants : « plusieurs enfants ». Levée du HOLD pour cette seule affaire, motif écrit. **Préalable demandé** : choisir le périmètre de la fiche. Ce choix ne prouve pas la continuité : même recentrée, la fiche ne présente pas les interpellations de mars et la condamnation de septembre comme une procédure unique, et la mention de prudence reste. Les sources, faits déjà approuvés et GO existants gardent leur portée.
- Option B — scinder : affaire « condamnation de Vigée-Lebrun du 15/09 » d'un côté ; FR-0004 « enquête » pour les interpellations de mars de l'autre — à retenir si la continuité n'est pas jugée suffisante.
- Option C — statu quo (HOLD maintenu ; la carte reste « enquête »).

**PARIS-006 — École maternelle Parmentier (Paris 11e)**
- Contexte relu (20 Minutes, 31/07/2025) : suspension conservatoire d'un animateur (Roquette et Parmentier) après une main courante du 18/07 ; « les parents ont porté plainte » ; la Mairie de Paris « promet » une enquête administrative et déclare : « L'enquête de police et l'enquête administrative devront permettre d'apporter les éléments de réponse sur la matérialité des faits ». C'est une déclaration prospective de la Ville, sans parquet ni date d'ouverture ; la fiche servie porte en outre, au **17/11/2025**, une plainte avec constitution de partie civile (étape plus récente).
- **Conclusion : pas de changement d'état** (l'ouverture d'une enquête n'est pas établie ; « plainte » reste exact). Le GO `5aa7ec2d` (suspension) ne se transpose pas.
- **Candidate prête (enrichissement attribué, aucun changement d'état ; carte non modifiée)** :
  - Source : 20 Minutes, publié le **1er août 2025** (date de l'URL ; base Neon : 31/07/2025 22:00 UTC) — https://www.20minutes.fr/paris/4166303-20250801-paris-mairie-empetree-nouvelle-affaire-animateur-scolaire-soupconne-violences-sexuelles
  - Contexte utile (même article) : main courante d'un parent le 18/07 ; suspension conservatoire « à effet immédiat » annoncée par le maire du 11e ; services départementaux informés « pour permettre à une éventuelle enquête administrative » ; la Mairie de Paris « promet » une enquête administrative sur la maternelle Parmentier ; « à ce stade, les faits signalés ne l'ont été que par un seul enfant », selon la Ville.
  - Ajout proposé (déroulé, type `fait_rapporte`, `date_nature: article` — la date de l'article n'est pas celle d'un acte) : « Selon 20 Minutes, la Mairie de Paris a déclaré que "l'enquête de police et l'enquête administrative devront permettre d'apporter les éléments de réponse sur la matérialité des faits". »
  - Delta complet : +1 étape au déroulé ; +1 référence (20 Minutes) si absente ; inconnues inchangées ; statut « plainte » inchangé ; aucune ligne « enquête ouverte ». Le futur de la déclaration ne prouve pas l'ouverture d'une enquête.
  - Voie : mise à jour de fiche proposée sur Telegram avec son aperçu, après fusion (dossier de Hub Paris 11e : écrite dans le Hub par le contrat vérifié). Décision attendue : GO sur cet ajout, ou refus.

### 8-7. Fusion, déploiement, observation

- Fusion : `gh pr merge 173 --squash` refusée deux fois par le contrôle de permissions (motif « Destructive or Unwanted Actions ») ; **non retentée**, non contournée ; aucun workflow lancé depuis la branche.
- Observé sur `main` le 28/11 : `sny-clics` relancé par le Worker toutes les 30 min sans clic humain (événements `workflow_dispatch` 18:00, 18:30 … 20:30 UTC, tous réussis) et `sny-cycle` déclenché derrière lui (sauté par la garde quotidienne après le passage de 15:37) ; `sny-maj-fiches` n’a tourné que 2 fois (planifié 00:42 et 15:50) — la cadence corrigée par la PR 173 n’est pas encore en service. Le déclencheur `workflow_run` de `sny-maj-fiches` et tout le code de la PR 173 : **non observables avant fusion**.
- Après fusion (dans l'ordre) : vérifier le commit et le build ; laisser passer un `sny-clics` (promotion FR-0113 / POC-07 → site servi) ; observer le premier `sny-maj-fiches` déclenché automatiquement (FR-0146, réconciliations FR-0144 / FR-0046) ; dispatcher `FR-2026-0150 designee=true`, `FR-2026-0148 regenerer=true`, `FR-2026-0133 regenerer=true` (FR-0144 est couverte par la réconciliation automatique et FR-0149 par la sélection d'échéance du §9 : pas de dispatch, sauf si le journal `maj-fiche:*` montre qu'aucun passage automatique ne les a traitées) ; observer le `sny-cycle` suivant pour FR-0148 (claims réexaminés → preuve → proposition) ; relancer une fois sans changement pour vérifier l'absence de doublon (journal `maj-fiche:*`, `version-perdue:*`).
- Diffusion sociale : inchangée (relais REVIEW, aucune voie manuelle) ; elle ne conditionne pas l'actualisation du site.

## 9. Passage du temps sans matière nouvelle — 29/11 (consigne de clôture)

### 9-1. Question et méthode

Même fiche, mêmes sources, même version : audience annoncée au **7 décembre** (article du 12/11), vue le **6** puis le **8 décembre**, sans article ni état nouveau. Horloge contrôlée (paramètre `aujourdhui`), circuit normal rejoué en local : sélection de la maintenance des fiches → relecture (compositeur + fusion des acquis) → admission de la proposition → rejeu. Aucune donnée réelle modifiée, aucun modèle appelé.

### 9-2. Constat avant correction (lecture du code, puis rejeu)

- **Aucun déclencheur** : la fiche publiée affiche les inconnues et la situation telles qu'approuvées (`FicheUnique.astro`, sans calcul à la date du jour ; le seul ajustement d'affichage existant vient d'une information validée, `hub-matiere.ts`). `proposer-mises-a-jour-fiches` ne connaissait que trois entrées (enrichissement récent, écart d'état, version perdue). Une fiche « audience à venir » le restait indéfiniment.
- **Le temps devenait une preuve** : relue le 8/12, la même fiche était composée « Situation judiciaire : **Audience tenue** · 7 décembre 2026 » (`procesTenu` acceptait toute audience datée passée au texte de jugement, y compris « sera jugé »).
- **Présentation périmée conservée** à la fusion des acquis : « À venir : … », « Prochaine étape · à venir · le procès n'a pas eu lieu », synthèse « ouvert ».
- **Correction jamais proposée** : une candidate dont la seule différence est la phrase dérivée était « sans changement substantiel » (`proposer-mises-a-jour-fiches`, `proposer-fiche`). Le même verrou aurait bloqué la reprise `regenerer` prévue pour FR-0133 et FR-0149.

### 9-3. Raccord minimal (aucun job, file, ni statut nouveaux)

| Élément | Changement |
|---|---|
| `lib/fiche-miseajour.mjs` | `selectionnerEcheancesPassees` : calcul pur sur les fiches servies — phrase dérivée servie ≠ celle du déroulé servi à la date du jour, ou étape « À venir : » datée passée ; HOLD et version non approuvée écartés ; clé `echeance:<empreinte servie>` (proposée / refusée / sans apport = jamais refaite ; blocage retenté après 24 h) |
| `proposer-mises-a-jour-fiches.mjs` | 4e entrée de sélection (après écarts d'état, réconciliations, enrichissements), fusionnée « une candidate par affaire », limite de 2 relectures par passage inchangée |
| `lib/fiche-composer.mjs` | `annonceAnterieure` : une audience datée connue seulement par une annonce au futur publiée avant sa date n'est jamais « tenue » ; suite « Audience annoncée le … · date passée · tenue et issue non documentées » |
| `lib/fiche-acquis.mjs` | « À venir : » retiré d'une étape approuvée dont la date est passée (texte attribué inchangé) ; suite « à venir » approuvée remplacée quand plus aucune audience n'est future ; `rectificationDerivee` |
| `proposer-fiche.mjs`, `proposer-mises-a-jour-fiches.mjs` | une rectification motivée de phrase dérivée est admise comme l'est déjà `--correction` |

### 9-4. Résultat (test-echeance-passee, 7 contrôles)

| Exigence de la consigne | Résultat |
|---|---|
| Ce qui provoque la réévaluation | la maintenance des fiches existante (`sny-maj-fiches`, à chaque fin de `sny-clics`, ~30 min) : calcul pur, relecture seulement en cas d'écart |
| L'échéance passée ne reste pas « future » | 6/12 : rien ; 8/12 : une relecture, candidate « étape non établie », sans « À venir » ni « Prochaine étape » |
| Ni tenue ni décision déduites | situation « Mise en examen » conservée, aucune décision ajoutée, état et carte inchangés, annonce conservée et attribuée ; non-régression : une audience **rapportée** après sa date (« a été jugé ») reste tenue |
| Pas de sollicitation identique | rejeu le 9/12 : `DEJA_TRAITEE` (proposée, sans changement, sans apport) ; après le GO : plus rien |
| Contrat éditorial | la correction est une **candidate** à GO ; la fiche servie reste l'ancienne version jusqu'au GO |

Sélection réelle en lecture seule sur les 64 fiches servies : au 29/11 → **FR-0144, FR-0149** ; au 8/12 → FR-0144 (phrase + « À venir » du 7/12), FR-0149. Aucune autre fiche.

**Statut : résolu dans le code et la QA, non observé en production** (dépend de la fusion).

### 9-5. Commit, contrôles

Code de la passe du 29/11 : **`fd55613`** (parent `6a47de7`). QA complète `scripts/qa/run-all.mjs` = **QA_PASSED** sur l'état commité (sans contournement TLS) ; poussé sans forçage. Les commits suivants ne modifient que ce dossier. La CI « Workers Builds » de la tête de PR est relevée dans la description de la PR 173. Une fusion par squash produira un autre hash : la correspondance se vérifie par l'arbre (`git diff fd55613 <commit fusionné> -- scripts/` vide, hors commits ultérieurs de `main`).

## 10. Libellé de finalité des Hubs — 29/11 (aval final)

### 10-1. Écart et règle réutilisée

La règle du contrat existait en deux copies (badge de carte `pages/index.astro`, phrase d'état `lib/etat-wording.ts`) : « non définitive » n'est affirmé que si un appel est en cours ou si la finalité `non_definitive` est validée. Le libellé partagé `STATUT_LABELS` (`lib/territoires.ts`), utilisé par le dossier de Hub, la fiche sans bloc de situation et le Hub Paris 11e, ne l'appliquait pas.

| Rendu | Avant | Après |
|---|---|---|
| Hub Seine-Maritime, FR-0041 (finalité non documentée) — **page publiée** | « Condamnation non définitive » · « retenu par jugement non définitif » | « Condamnation » · « retenu par jugement » (comme la fiche et la carte) |
| Finalité `non_definitive` validée (FR-0029, FR-0032) ou appel en cours (POC-05, FR-0046) | « non définitive » / « Condamné (non-déf.) » / « Appel — décision non définitive » | inchangé |
| Pastilles et filtres agrégés par statut (Hub Paris 11e) | « Condamnation non définitive » | « Condamnation » (vrai pour toutes les affaires du groupe) |

Réalisation : prédicat unique `finaliteNonEtablie` dans `lib/etat-wording.ts`, réutilisé par `phrasesEtat`, le badge de la carte et `libelleStatut` (`lib/territoires.ts`) ; chip des faits du dossier de Hub aligné sur l'expression déjà employée par `FicheUnique`. Aucun statut, aucune migration, aucune donnée ni décision éditoriale modifiée ; un `statut_libelle` rédigé et approuvé garde la priorité. Hors périmètre : la page de brouillon « porte 3 » (`pages/brouillons/hubs/[hub].astro`), jamais construite en public (`SNY_DRAFTS`).

### 10-2. Contrôles

- test-wording-proces : 10 contrôles ajoutés (règle : non documentée → neutre ; validée / appel → conservée ; autres statuts intacts ; carte, `libelleStatut`, `Dossier`, `FicheUnique`, `Paris11e` branchés sur la règle ; chip des faits sur fiche et Hub). Contrôles existants inchangés.
- Build local `astro build` (75 pages) avant / après : seules `territoires/seine-maritime/` (libellés) et `index.html` (nom de bundle) diffèrent ; aucun libellé « non définitif » restant sans finalité validée ni appel.
- FR-0004 : toujours sous HOLD, non rendue ; PARIS-006 : candidate et circuit inchangés.

### 10-3. Commit

Code : **`bcd7f1e`** (parent `6907bec`), QA complète `scripts/qa/run-all.mjs` = **QA_PASSED** sur l'état commité (sans contournement TLS) ; poussé sans forçage. Le commit suivant ne modifie que ce dossier. Correspondance après une fusion par squash : `git diff bcd7f1e <commit fusionné> -- scripts/ web/` vide, hors commits ultérieurs de `main`.
