# Cartographie des contrôles exécutés et diagnostic des divergences

**Version 1.0 — 05/12/2026**, sur `origin/main` 1b5fabe. Relevé en lecture du code (chemins vérifiés), rattaché au cadre du
[référentiel](REFERENTIEL_EDITORIAL.md). Portée du blocage : **M** matière · **A** affaire · **P** post/canal · **D** déploiement.
Profils : **C** carte · **F** fiche · **H** Hub · **S** social. Les explications lisibles des codes vivent dans `scripts/lib/motifs.mjs`.

> **Aucune divergence n'est résolue ici.** Le code reste tel quel tant qu'Adrien n'a pas tranché (liste d'arbitrages, référentiel §7) :
> aucun garde-fou n'est assoupli en silence.

## 1. Où s'exécutent les contrôles

| Étape | Points d'entrée | Workflow |
|---|---|---|
| Veille et preuve (Maintenance) | `scripts/maintenance-cycle.mjs`, `lib/routage-veille.mjs`, `lib/preuve-claim.mjs`, `lib/etat-affaire.mjs` | `sny-cycle` |
| Découverte (nouvelles affaires) | `scripts/discovery-quotidien.mjs`, `lib/publication-gates.mjs` | `sny-discovery` |
| Génération et proposition de fiche | `scripts/generer-fiche.mjs`, `lib/fiche-composer.mjs`, `lib/fiche-extraction.mjs`, `lib/fiche-sources.mjs`, `lib/fiche-miseajour.mjs`, `scripts/proposer-*.mjs` | `sny-maj-fiches` |
| Décision, promotion, Hubs | `scripts/promouvoir-fiche.mjs`, `lib/hub-application.mjs`, `lib/destinations.mjs`, `scripts/project-evenements.mjs` | `sny-clics`, `sny-telegram` |
| QA avant publication | `scripts/qa/run-all.mjs` (un passage pour tout le lot) | `sny-clics`, `sny-telegram` |
| Projection et vérification | `scripts/project-public.mjs`, `scripts/verifier-site.mjs`, `scripts/controle-productions.mjs` | `sny-clics`, `sny-controle` |
| Social | `lib/relais-social.mjs`, `lib/social-editorial.mjs`, `lib/diffusion-sociale.mjs`, `scripts/diffuser-social.mjs` | `sny-diffusion` |

## 2. Contrôles bloquants, par règle parente

| Règle | Code ou contrôle exact | Fichier | Portée | Test | Écart |
|---|---|---|---|---|---|
| **E1** | `W1_AUTRE_LOCALITE`, `W2_AUTRE_ETABLISSEMENT`, `C1_SYNTHESE`, `C2_HORS_SUJET`, `C3_SANS_VOCABULAIRE_DU_DOSSIER` | `lib/routage-veille.mjs` | M | `test-routage` | conforme |
| E1 | `NON_RATTACHABLE` sans établissement → `NE_NOMME_PAS_ETABLISSEMENT_ET_COMMUNE` → `SANS_PREUVE` | `lib/etat-affaire.mjs`, `lib/preuve-claim.mjs`, `maintenance-cycle.mjs` | M | `test-routage` | **D1** |
| E1 | `RATTACHEMENT_DOUTEUX_JAMAIS_ARBITRE`, `AFFAIRE_SOEUR_JAMAIS_ARBITREE` → REVIEW | `maintenance-cycle.mjs` | M | — | conforme (arbitrage) |
| E1 · C | `evaluerPublication` : « établissement absent », HOLD, score < 8, statut non établi | `lib/publication-gates.mjs` | A | `test-publication`, `test-proposition-publication` | **D1**, **D7** |
| **E2** | suffisance de preuve (citation, acte, date, moteur) ; `SOURCES_LUES_NON_SUFFISANTES` | `lib/routage-veille.mjs`, `maintenance-cycle.mjs` | M | `test-routage` | conforme |
| E2 | `SOURCE_PAYANTE` (liste `MEDIAS_PAYANTS`) ; `ECART_ETAT_SANS_SOURCE_LISIBLE` | `lib/fiche-miseajour.mjs` | M / A | `test-fiche-maj`, `test-maj-17-11` | **D2** |
| E2 · F | `AUCUNE_SOURCE_LISIBLE_ET_PERTINENTE` (sources `acces = libre`, corps ≥ 600 caractères) | `lib/fiche-composer.mjs`, `lib/fiche-sources.mjs` | A | `test-generer-fiche` | **D2** |
| E2 · S | « article non lu en entier… source insuffisante » ; `ACCES_CONSTATE` sans `partiel` ; source payante jamais liée | `lib/relais-social.mjs`, `lib/social-editorial.mjs` | P | `test-relais-social`, `test-banc-social` (non bloquant) | **D2** |
| **E3** | `H1_STADE_ANTERIEUR` ; mémoire `SANS_PREUVE` 7 jours sauf article nouveau | `lib/routage-veille.mjs` | M | `test-routage`, `test-recherche-veille` | conforme (F3) |
| E3 | `DATE_NON_ECRITE_DANS_LA_SOURCE`, `APPEL_NON_ETABLI_PAR_ACTE`, `FINALITE_NON_ETABLIE_PAR_LE_TEXTE`, `ISSUE_AU_CONDITIONNEL` | `lib/fiche-extraction.mjs` | M | `test-generer-fiche` | conforme |
| E3 · F | `STATUT_CONTRADICTOIRE` | `lib/fiche-composer.mjs` | A | `test-generer-fiche` | portée : affaire entière (mandat : assertion et projections dépendantes) |
| E3 · F | `ETAT_NON_ETAYE` (relaxe ou définitif non lus ; état de rang ≥ 3 non lu) | `lib/fiche-composer.mjs` | A | `test-generer-fiche` | conforme (JUD-08) |
| E3 · C/F | `ETAT_CARTE_PERIME_OU_CONTREDIT` | `lib/fiche-composer.mjs` | A | `test-generer-fiche`, `test-echeance-passee` | **D4** |
| E3 · F | enrichissement rédigé : date au jour exigée | `lib/enrichissement.mjs` | M | `test-acteurs-terrain` | **D9** |
| E3 · S | statut relaxe / classement / non précisé jamais diffusé | `lib/relais-social.mjs`, `lib/social-editorial.mjs` | P | `test-diffusion-sociale` | à challenger : JUD-08 prévoit un examen éditorial |
| **E4** | `PAS_D_ENRICHISSEMENT` ; relecture sans apport → aucune proposition | `lib/fiche-composer.mjs`, `scripts/proposer-mises-a-jour-fiches.mjs` | A | `test-generer-fiche` | conforme |
| E4 | `AUCUN_EVENEMENT_JUDICIAIRE` (pas de mise à jour sans acte de procédure) | `lib/fiche-miseajour.mjs` | M | `test-fiche-maj` | à challenger ; contourné par `enrichir` / `regenerer` |
| **E5** | `NOM_MIS_EN_CAUSE_DANS_LA_FICHE` (après anonymisation) | `lib/fiche-composer.mjs` | A | `test-generer-fiche` | conforme |
| E5 | `NOMBRE_ENFANTS_DANS_LA_FICHE`, `AGE_ENFANT_…`, `AGE_MIS_EN_CAUSE_…` ; écartés `NOMBRE_EXACT_ENFANTS`, `AGE_*` ; décomptes retirés au rendu | `lib/fiche-composer.mjs`, `lib/fiche-extraction.mjs`, `lib/garde-publique.mjs`, `lib/destinations.mjs` | A / M | `test-generer-fiche` | **D5** |
| E5 · S | `gardes()` : nombre, âge, parenté, rôle exact, fonction unique | `lib/social-editorial.mjs` | P | `test-banc-social` (non bloquant) | **D5**, **D8** |
| E5 | contrôle hebdomadaire des productions (sûreté / édito) | `scripts/controle-productions.mjs` | aucun blocage | — | **D5** |
| **F2** · S | pare-feu : 1 post judiciaire + 1 parole par jour et par canal | `lib/relais-social.mjs` | P | `test-relais-social` | conforme |
| F2 · C | `NO_GO` (aucun GO postérieur à l'activation) | `lib/publication-gates.mjs` | A | `test-publication-autonome` | conforme |
| **F3** | `REFUSEE_PAR_L_EDITEUR`, `INVALIDEE_PAR_DECISION_MACHINE` (refus non rejoué) | `lib/fiche-miseajour.mjs` | M | `test-fiche-maj` | conforme |
| **F5** | `HOLD` (`data/publication-holds.json`) | ~20 scripts, dont `fiche-composer`, `promouvoir-fiche`, `fiche-miseajour`, `destinations`, `relais-social`, `enrichir-fiche` | A, toutes surfaces | `test-fiche-priorite`, `test-fiche-maj` | **D3** |
| **F1** · H | « aucun bloc existant ne peut accueillir cette information… — revue ciblée » | `lib/destinations.mjs` | M | `test-destinations` | **D6** |
| **T1** | `EMPREINTE_NON_CONFORME`, `AUCUNE_APPROBATION`, `EMPREINTE_APPROUVEE_DIFFERENTE`, `SUPPLANTEE_PAR_AUTORISATION_PLUS_RECENTE`, `BASE_PERIMEE`, `base_hash` de l'enrichissement | `lib/promouvoir-fiche.mjs`, `lib/enrichissement.mjs` | A | `test-fiche-priorite`, `test-acquis`, `test-enrichissement` | conforme |
| T1/T2 · H | `MODIFICATION_CONCURRENTE_DU_DOSSIER_DU_HUB`, `EMPREINTE_FINALE_DIFFERENTE_DU_MANIFESTE`, `DEJA_PROMUE` | `lib/hub-application.mjs`, `lib/promouvoir-fiche.mjs` | ligne de Hub | `test-appliquer-hubs` | conforme (isolé) |
| **T3** | `QA_CHRONOLOGIE` (cette fiche seulement) | `lib/promouvoir-fiche.mjs` | A | `test-fiche-priorite` | conforme |
| T3 | `run-all` : tout test `bloquant: true` en échec | `scripts/qa/run-all.mjs` | D | — | **D10** |
| T3/T4 | G10 : champ interne ou secret dans un artefact public | `scripts/qa/check-public-surface.mjs` | D | lui-même | conforme (cause commune) |
| **T4** | `SOURCE_ACCESS_BLOCKED`, `MODELE_TIMEOUT` (motif technique conservé) | `maintenance-cycle.mjs` | M | — | conforme |
| T4 · S | version servie ≠ approuvée ; fiche non servie en 200 | `lib/relais-social.mjs` | P | `test-relais-social` | conforme |
| T4 | écart après 12 essais | `scripts/verifier-site.mjs` | message | `test-referentiel` | corrigé le 05/12 (cause dite selon l'écart) |
| hors circuit | `R1_information_interdite`, `R2_enfants_non_generalise`, `R4_aucune_source_accessible` | `scripts/qa/lib/rules.mjs` | aucun en CI (`check-corpus` non bloquant ; `build-hubs` manuel) | `self-test` | ancienne doctrine encodée, sans effet en production |

**Identifiants locaux, à ne pas confondre avec le cadre :**
- `R1`–`R10` = règles de corpus de `scripts/qa/lib/rules.mjs` (« doctrine R5 » = statut et relaxe) ; ce ne sont pas des règles de génération.
- `S01`–`S14` = scénarios du corpus de test social, pas des contrôles.
- `A1`–`A6` = arbitrages du pilote social (A6 : dérogation de rôle pour FR-2026-0149).
- `E1`–`E5` de [HUBS_PILOTES_1.md](../industrialisation/HUBS_PILOTES_1.md) = **exceptions numérotées du 29/10** (PARIS-009, Tarnos…), **collision de nom** avec les règles E1–E5 : à lire « HP-E1… ».

## 3. Divergences avérées (doctrine écrite ≠ code exécuté)

Doctrine de référence : mandat du 01/12 (cadre E/F/T, décisions d'Adrien sur les 96 entrées). « Écrite » = mandat, `methodologie.astro`, CLAUDE.md §4.

**D1 — Établissement exigé pour rattacher une preuve et publier une carte (E1, profil C).**
Mandat : « le nom de l'établissement peut manquer » ; profil C : pas de veto automatique (PER-02, PER-05, ID-01).
Code : `lib/etat-affaire.mjs` « Sans l'établissement, aucun rattachement » → `NON_RATTACHABLE` ; `lib/publication-gates.mjs` « établissement absent ».
Effet : une source qui nomme commune et rôle sans l'établissement n'est jamais preuve ; une affaire sans établissement n'entre pas sur la carte.

**D2 — Paywall et lecture partielle encore traités comme un veto (E2, « décision acquise »).**
Mandat : « le paywall ou la lecture partielle n'est plus un veto » (SRC-04 à SRC-06, HUB-01).
Code : liste en dur `MEDIAS_PAYANTS = ['Mediapart', 'Libération']` dans `lib/fiche-page.mjs`, `lib/hub-brouillon.mjs`, `web/src/lib/territoires.ts` (et importée par `lib/fiche-miseajour.mjs`) ; `SOURCE_PAYANTE` ; corps < 600 caractères = « pas une source lisible » (`lib/fiche-sources.mjs`) ; social : accès `partiel` exclu (`lib/relais-social.mjs`, `lib/social-editorial.mjs`).
Doctrine écrite ancienne encore en vigueur : CLAUDE.md §3 « Paywall dans les hubs : ne jamais mentionner les articles payants ».

**D3 — HOLD global sur l'affaire entière (F5).**
Mandat : une exception ou un HOLD porte sur une matière/page précise, « aucun effet général implicite » ; FR-0004 n'est pas une interdiction générale (GO-07).
Code : `data/publication-holds.json` gèle FR-2026-0004 et FR-2026-0049 sur toutes les surfaces (fiche, promotion, mise à jour, faits de Hub, social, enrichissement).

**D4 — L'état stocké de la carte fait veto à une source récente (E3, profil C).**
Mandat : « cet état stocké ne devient pas un veto contre l'information nouvelle » (JUD-02, JUD-03) ; le motif opaque ne suffit plus (T4).
Code : `lib/fiche-composer.mjs` bloque la fiche (`ETAT_CARTE_PERIME_OU_CONTREDIT`) quand les sources établissent un état plus avancé **ou de même rang** ; la `proposition_etat` calculée n'est transmise à aucun circuit (elle n'est que rendue dans l'aperçu).
Corrigé le 05/12 : le message dit désormais l'état lu, la règle et l'action. Le blocage lui-même est inchangé.

**D5 — Nombres et âges : deux décisions contradictoires.**
Mandat du 01/12 (E5) : « les nombres exacts et les précisions factuelles utiles ne sont plus bannis par principe » (ETH-02, ETH-03).
Code : `NOMBRE_ENFANTS_DANS_LA_FICHE` bloque la fiche entière ; et **le 04/12** (PR 189, « demande d'Adrien » selon `scripts/controle-productions.mjs`), les décomptes sont retirés au rendu et à la projection. `methodologie.astro` et CLAUDE.md §4 disent encore « aucun nombre exact d'enfants ».
La décision la plus récente (04/12) re-durcit ce que le 01/12 assouplissait : **arbitrage A1**.

**D6 — Absence de bloc Hub = matière non intégrée (F1, profil H).**
Mandat : l'absence de bloc devient un travail de préparation avant le GO (DST-05, DST-07, HUB-03).
Code : `lib/destinations.mjs` « aucun bloc existant ne peut accueillir cette information… — revue ciblée », sans préparation d'insertion.

**D7 — Score réimposé après la première entrée (profil C).**
Mandat : le score 8/10 vaut pour la première admission seulement (PER-01).
Code : `scripts/project-public.mjs` sélectionne `publiée and fiabilite_info_10 >= 8` à chaque projection ; `lib/publication-gates.mjs` « fiabilité < 8 : jamais projetée ». Non vérifié : qu'un critère puisse baisser avec le temps.

**D8 — Rôle exact interdit dans les posts (E5, profil S).**
Mandat : « un rôle ou une fonction explicite ne déclenche pas une interdiction automatique » (ETH-01, HUB-02, TXT-08).
Code : `lib/social-editorial.mjs` refuse le « rôle exact de la fiche », sauf liste fermée A6 (`FR-2026-0149`).

**D9 — Date approximative refusée dans un enrichissement rédigé (E3).**
Mandat : « une date approximative suffit lorsque la source et l'acte sont clairs » (DAT-01 à DAT-04).
Code : `lib/enrichissement.mjs` exige `AAAA-MM-JJ` et `date_nature = evenement`.

**D10 — Six tests sociaux bloquent la publication web du lot (T3).**
Mandat : « un post défaillant n'arrête pas une fiche valide ».
Code : `scripts/qa/run-all.mjs` — `test-relais-social`, `test-relais-instagram`, `test-parole-x`, `test-diffuser-script`, `test-buffer-sonde`, `test-diffusion-sociale` sont `bloquant: true`. Ce sont des tests de code (pas de données) : l'écart ne joue qu'en cas de régression du code social, mais il est réel.

## 4. Comportement observé, en écho

| Observation (journaux, registre GO, pages servies) | Divergence |
|---|---|
| Montauban FR-0150 : première fiche refusée 6 fois `ETAT_CARTE_PERIME_OU_CONTREDIT`, cause restée inconnue de l'éditeur (RETABLISSEMENT_01_12 §2) | D4 + opacité (corrigée le 05/12) |
| Tarnos FR-0115 : fiche « annoncée, sans confirmation » alors que la Ville confirme la réunion ; aucun circuit n'a repris la remontée du 23/11 (registre RM-20261123-01) | absence de boucle de remontée (corrigée : registre) ; `AUCUN_EVENEMENT_JUDICIAIRE` écarte ce type de source du circuit automatique |
| FR-0005 : « accès au Figaro non vérifiable » (RETABLISSEMENT_01_12 §2) | D2 |
| Décomptes retirés au rendu le 04/12 malgré E5 du 01/12 | D5 |
