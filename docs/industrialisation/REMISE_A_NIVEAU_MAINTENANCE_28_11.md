# Remise à niveau de la maintenance — 28/11/2026 (état vérifié, causes, correctifs)

Point de départ : mandat du 28/11 (dossier de preuves préparé hors environnement). Tout ce qui suit a été **relu dans Neon, les journaux GitHub et le site servi** le 28/11 vers 14 h 30–16 h UTC, sur `main` = 3b9c838 (PR 172).

## 1. Cibles internes — état réel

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

**29 décisions de l'export** : 29/29 retrouvées, portée intacte (24 ACCEPT, 4 REJECT, 1 REVIEW). Aucun refus ni aucune revue n'est devenu une acceptation. 18 des ACCEPT sont des enrichissements sans écriture (§2-C).

## 2. Causes démontrées et correctifs (PR « fix/maintenance-ecart-etat-fiche »)

**A. État appliqué, fiche jamais régénérée.** `proposer-mises-a-jour-fiches` ne lisait que les analyses ENRICHMENT (la source du 20/11 était en plus déjà listée : `SOURCE_DEJA_DANS_LA_FICHE`). `proposer-premieres-fiches` écarte les affaires déjà dotées d'une fiche. → `selectionnerEcartsEtat` : fiche approuvée ≠ carte, avec un événement appliqué portant l'état de la carte ⇒ régénération avec l'article de l'événement, avant les enrichissements. Une proposition faite n'est jamais refaite ; un blocage est réévalué après 24 h. Sur données réelles : **1 affaire, FR-2026-0146**.

**B. Montauban : audience renvoyée lue comme procès (hypothèse forte, à confirmer par la relance).** Les sources AFP rapportent une audience correctionnelle d'une procédure distincte, **renvoyée** au 1/12. Le compositeur comptait toute audience de jugement datée et passée comme « procès tenu » (rang 4 > mise en examen ⇒ refus). → Une audience renvoyée, reportée ou ajournée n'est plus un procès tenu ; « renvoyé devant le tribunal » (ordonnance de renvoi) n'est pas visé.

**C. Matière acceptée sans voie vers la fiche.** Un GO sur une parole ou une réaction n'écrit rien (la matière reste dans `state_proposals.facts`), et la mise à jour de fiche l'écartait comme `AUCUN_EVENEMENT_JUDICIAIRE`. → Une analyse **acceptée par l'éditeur** (décideur humain) déclenche une version candidate, même si sa source est déjà listée. Sur données réelles : **73 analyses, 23 affaires**, traitées à 2 par passage. Le GO de la parole n'approuve pas la fiche : chaque version repasse par sa propre proposition. Le plafond d'envoi existant (10/jour) protège des rafales.

**D. Cadence réelle.** `sny-maj-fiches` (cron horaire) : ~2 passages/jour mesurés. → `workflow_run` sur sny-clics (cœur de rythme du Worker, 30 min).

**E. Reprise ciblée.** Il n'existait aucune voie pour remettre en cohérence une fiche approuvée (GO perdu, inconnues contredites, source apportée par un humain). → Entrée `regenerer` + `case` dans sny-maj-fiches : générateur et gardes habituels, `data/fiches-sources-extra.json`, proposition Telegram (jamais publiée).

## 3. Le Perreux 0148 — cause amont

> **Diagnostic ci-dessous INFIRMÉ le 28/11 au soir (voir §7-1).** La recherche trouvait la reprise du Figaro ; le Dauphiné nomme bien Germaine-Sablon et les Thillards. La perte venait du filtre de rattachement (« au Perreux » ≠ « Le Perreux-sur-Marne ») et de la mémoire `SANS_PREUVE`. La « question de doctrine » n'a plus d'objet.

`case_checks` : la requête de veille est ancrée sur `"Germaine-Sablon"`. ~~La dépêche AFP du 27/11 (Le Figaro, Le Dauphiné) n'apparaît dans aucun passage.~~ Le repli « commune + rôle » existe, mais ne tourne que si les requêtes principales ne ramènent **rien**, et la lecture exige que la page nomme l'établissement (garde-fou délibéré contre les faux rattachements). Les titres vus (Le Parisien, Citoyens.com du 19/11, Seven Radio) ont produit des claims `SANS_PREUVE`, jamais de proposition, tandis que l'article Actu.fr du 13/11 a été réanalysé 10 fois. **Action prise** : les 3 références du dossier sont versionnées dans `data/fiches-sources-extra.json`, pour une reprise `regenerer`. **Résiduel** : élargir la détection aux articles qui ne nomment pas l'école est un choix de doctrine de rattachement, à trancher.

## 4. File d'attente (state_proposals, 60 jours, 28/11)

Sans décision : 165 ENRICHMENT envoyées, 29 jamais envoyées, 77 NO_CHANGE (non envoyées, normal), 45 AMBIGUOUS, 18 STATE_CHANGE (§5), 34 écartées avec motif. ACCEPT : 102 ENRICHMENT (dont 73 désormais repris, cf. §2-C), 10 STATE_CHANGE. REJECT : 16 (conservés). 7 doublons FR-0144 « mise en examen → procès » (même audience du 7/12) sont parqués, `info` sans message : jamais affichés à Adrien ; inapplicables par contrat.

## 5. Arbitrages restants (préparés, non décidés)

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
| 6 | Matière acceptée sans voie vers la fiche (PR 173) | analyse acceptée par l'éditeur → version candidate ; **une candidate par affaire** (écart, réconciliation, enrichissements réunis) | 23 affaires, 2 par passage | test-fiche-maj | sélection réelle : 23 retenues | P | §7-4 |
| 7 | **Versions concurrentes** : deux GO sur deux candidates de même base, une seule servie, l'autre « supplantée » en simple ligne de journal | `versionsApprouveesPerdues` → alerte unique + candidate réconciliée (nouveau GO), apports non repris nommés ; jamais refaite | **FR-0144** (1e785e7f) et **FR-0046** (40d68f41 : 6 étapes perdues le 19/11, jamais signalées) | test-fiche-maj (symétrie, chaîne linéaire, consolidation = échec fermé) | sélection réelle : ces 2 affaires sur 26 | P | D, 2 propositions, GO |
| 8 | **Inconnues contredites** : la fusion gardait « suite inconnue » de la version approuvée et jetait la phrase recalculée ; « aucun acte au-delà de l'enquête » malgré une garde à vue | `conserverAcquis` recalcule les inconnues déduites sur le déroulé fusionné (remplacement / retrait motivé, visibles dans la mise à jour) ; étape « annoncée » = datée à venir, ou au futur dans un article de moins de 30 j | FR-0144, FR-0133 (seules touchées sur 50 fiches servies ; 0137 / 0142 = faux positifs évités) | test-acquis, test-generer-fiche | rejeu sur les 50 dossiers servis | P | D, GO |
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
| ENRICHMENT sans décision | 155 | 38,5 | 58,3 | envoyées ou retenues par le plafond (10/j) ; la voie fiche (classe 6) les reprend par affaire |
| ENRICHMENT écartées (motif écrit) | 15 | 4,1 | 5,1 | jamais montrées |
| ENRICHMENT ACCEPT / REVIEW | 7 / 5 | 14,3 / 8,5 | 49 / 11 | ACCEPT → classe 6 ; REVIEW = attente humaine |
| AMBIGUOUS sans décision | 46 | 32,6 | 58,2 | attente humaine (rattachement) |
| NO_CHANGE | 77 (+1 REJECT) | 27,5 | 58,3 | normal, jamais envoyées |
| STATE_CHANGE ACCEPT / REJECT / REVIEW | 10 / 1 / 3 | 36 / 51 / 45 | — | décidées |
| STATE_CHANGE sans décision | 18 | 17,9 | 46,4 | qualifiées ci-dessous |

STATE_CHANGE sans décision : 7 × FR-0144 « mise en examen → procès » (même audience du 7/12, inapplicables) ; 2 × FR-0004 (doublons de décisions déjà ACCEPT, HOLD) ; 2 × FR-0136 (candidate, envoyées le 12/10 : **attente humaine de 47 j**) ; 1 × FR-0013 (cible vide, envoyée) ; 3 × PARIS-001 et 4 × POC-10 (cible vide, **jamais envoyées** : pas un changement d'état). Rien n'est renvoyé en masse.

**Parole suivie** : `e074d4f8` (FR-0148, acceptée) est retenue dans le groupe FR-0148 de la sélection réelle ; la candidate la portera sous « Paroles et réactions ». Aucun Hub servi ne contient FR-0148 (Hubs servis : Paris 11e, Landes) : rien à propager. Candidate observable après le passage réel.

### 7-5. Arbitrages préparés

1. **FR-0004 (HOLD granularité)** — la condamnation du 15/09/2026 est déjà ACCEPTÉE deux fois (87a90d03, a2e36cea), mais le HOLD empêche toute écriture ; 2 doublons non décidés (19d0f3f5, a3c164be). **A (recommandée)** scinder : nouvelle affaire « animateur condamné le 15/09/2026, faits 2022-2024 » portant la condamnation, FR-0004 reste « enquête » pour les interpellations de mars 2026 ; **B** lever le HOLD et appliquer à FR-0004 (risque d'attribuer une condamnation à trois personnes) ; **C** statu quo.
2. **PARIS-006 `5aa7ec2d`** — le GO porte sur un fait typé suspension ; la même source (20 Minutes, 31/07/2025) écrit « L'enquête de police et l'enquête administrative devront… ». **A** préparer une proposition « plainte → enquête » sur cette citation (nouveau GO) ; **B** garder « plainte ».
3. **Le Perreux** — la question de doctrine « article sans l'établissement » **tombe** : les reprises nomment l'école ; le défaut était technique (classe 1).
4. **FR-0032** — plus d'arbitrage : la « contradiction » était deux procédures (classe 11).
