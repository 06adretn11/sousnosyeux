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
> **HISTORIQUE — NON APPLICABLE.** DST-05 / DST-07 sont remplacées par **ULT-03 (05/12)** : un dossier ne reçoit que dans un bloc existant, sinon blocage explicite ; une navigation ne reçoit rien. Le mandat ci-dessous est conservé pour la traçabilité.

Mandat (historique) : l'absence de bloc devient un travail de préparation avant le GO (DST-05, DST-07, HUB-03).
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

## 3 bis. Correction des divergences — PR 194, 05/12/2026 (NON fusionnée : rien n'est en production)

Chaque ligne est une entrée du registre exécutable (`REGISTRE_REGLES.md`) avec tests positifs et négatifs et scénario du banc permanent (`scripts/qa/test-banc-reference.mjs`).

| | Décision appliquée | Code | Cycle |
|---|---|---|---|
| D1 | ID-01/PER-02/PER-05 : établissement non nommé → `DOUTEUX` (arbitrage), jamais `OK` ; nommé et absent de l'article → inchangé (voisine) ; Paris/Lyon/Marseille sans arrondissement → non rattachable | `etat-affaire.mjs`, `preuve-claim.mjs` | testée |
| D2 | SRC-04/05/06, HUB-01 : payant ≠ veto ; lecture partielle (≥ 250 car.) admise ; paramètres communs `data/parametres-editoriaux.json` ; lien payant exclu du social | `parametres.mjs` + 9 consommateurs | testée |
| D3 | GO-07 : hold limité à son périmètre (`carte`, `etat`, `fiche`, `hub`, `social`, `enrichissement`) ; périmètre absent ou invalide = tout (fermé) | `holds.mjs` + 18 consommateurs, `fiche.ts`, `territoires.ts` | testée |
| D4 | JUD-02/03 : état des sources plus avancé ET cité → affiché sur la fiche, point d'attention `ETAT_CARTE_EN_RETARD` ; contradiction ou état sans citation → bloqué | `fiche-composer.mjs` | testée |
| D5 | **maintenue** : protection des décomptes (arbitrage A1 ouvert) | `garde-publique.mjs` | arbitrage |
| D6 | *(historique, remplacé par ULT-03 le 05/12 : bloc absent → blocage nommé)* DST-05/07 : bloc Hub absent → `nouveau_bloc` proposé, jamais refus | `destinations.mjs`, `hub-matiere.ts` | testée |
| D7 | PER-01 : seuil 8/10 à la PREMIÈRE admission ; une affaire déjà publiée ne sort pas de la carte par re-score | `project-public.mjs`, `check-projection.mjs` | testée |
| D8 | ETH-01/HUB-02/TXT-08 : rôle admis dans les posts ; fonction unique → point d'attention ; prénom + initiale bloqué | `social-editorial.mjs`, `instagram-visuel.mjs` | testée |
| D9 | DAT-01..04 : précision de date de la source conservée (événement / approximative / article) | `enrichissement.mjs`, `fiche-rendu.mjs` | testée |
| D10 | T3 : QA par composant ; un échec social ferme la diffusion, pas la publication web | `run-all.mjs`, workflows clics/telegram/diffusion | testée |
| PER-04 | décidée, jamais codée : accueil à domicile conservé en base, jamais publié (aucune affaire publiée touchée) | `publication-gates.mjs` | testée |
| AUCUN_EVENEMENT_JUDICIAIRE | n'écarte plus une source qui RÉALISE une annonce servie (Tarnos) | `fiche-miseajour.mjs` | testée |

**Effets visibles après fusion** : 4 liens payants redeviennent visibles (FR-2026-0006, 0016, 0026, POC-05) ; empreinte du brouillon de Hub Paris 11e possiblement modifiée ; Tarnos (FR-2026-0115) à régénérer par `sny-maj-fiches` (case, regenerer=true).

**Résiduels connus (non corrigés ici)** : exception GO-07 « hold posé après un GO » non codée ; un échec de QA sociale suspend aussi les rétractations et ne lève qu'un avertissement ; défaut de composition S13 Montpellier (X > 280 caractères, Facebook cite CNEWS sans le nommer) ; la règle prénom + initiale peut viser « Charles V. » ; nouveau bloc de Hub vivant au rendu seulement ; build Astro non exécuté localement (CI) ; ligne « paywall » de CLAUDE.md §3 périmée (non modifiée sans GO d'Adrien).

**Preuve de régression** (locale, 05/12) : neutraliser la condition D4 de `fiche-composer.mjs` → `banc de référence : 19/20 — RÉGRESSION sur B01 (composants : web)`, sortie 1 ; condition restaurée → 20/20.

## 3 ter. Finalisation de la maîtrise d'exécution — PR 194, 05/12/2026 (suite, NON fusionnée)

**Couverture exhaustive** (`scripts/referentiel/couverture-source.mjs`, testée) : 113 décisions (les 96 du 01/12 + 17 ultérieures ULT-xx) → couvertes par le registre 48 · exécutées non enregistrées 28 · partielles 20 · jugement éditorial 5 · arbitrage 8 · documentées non implémentées 4. Aucune règle par décision : 22 entrées de registre (7 ajoutées pour des comportements déjà en production : sens des boutons, version autorisée, procédure judiciaire, destinations, attribution, acquis, adresse personnelle).

**Fidélité** : les seuils et conditions techniques à effet éditorial sont déclarés comme `hypotheses` (paramètre / hypothèse) dans le registre et entrent dans l'empreinte — les modifier exige une réévaluation, comme une décision. Seuil 250/600 caractères, grandes villes, marqueur d'anonymat, création de bloc Hub au rendu, détection de décompte et faux positif « Charles V. » : hypothèses à confirmer (décision attendue HYPOTHESES). Méthodologie publique alignée sur la règle de finalité ; CLAUDE.md aligné sur PER-01/D7, SRC-04/05/06, HUB-01/02 (§4 inchangé : A1 ouvert) ; test social aligné sur SRC-05.

**Exception GO-07 corrigée** : un GO antérieur à la pose d'un HOLD fiche est promu ; postérieur, le jour même ou date illisible → HOLD (B22, fermé par défaut).

**Statuts honnêtes** : cycle `testee_local → testee_ci → deployee → verifiee`, preuve exigée à chaque marche ; `verifiee` exige une occasion réelle `{objet, le, constat}`. Aucune règle n'est `verifiee`.

**Garanties** : banc 22/22 ; `test-banc-mutations.mjs` : 9 familles de régression injectées, 9 détectées ; nouveau check de PR `sny-qa-pr` (run-all web + social, mutations, build Astro) — jusqu'ici la PR n'avait aucun check.

**Trou d'observabilité réel trouvé** : la contrainte `telegram_journal_kind_check` refuse `clic_abandonne` et `alerte` → les GO abandonnés disparaissaient silencieusement et la déduplication des alertes ne marchait pas. Avertissement CI désormais visible ; migration 030 prête, **non appliquée (GO-030)**.

**Rapport du lundi A–G** (`rapport-hebdo.mjs`, job `sny-controle`, option `rapport_seul` sans contrôle ni Telegram) + mesures Neon lecture seule (`mesures-production.mjs`) ; donnée indisponible = « n/m », jamais 0 ; échantillon hebdomadaire de fiches ACCEPTÉES contrôlé (0 anomalie E5 sur 73 fiches servies au 05/12).

**Cockpit** : `node scripts/referentiel/rapport-hebdo.mjs --html .cache/cockpit.html` — couverture filtrable, règles (décision, attendu, hypothèses, exemples du banc, preuves, impact d'un changement, volumes), décisions attendues, remontées ; bloc « ### REMONTEE » pré-rempli par règle pour transmettre une décision sans toucher au code. Refusé en CI et hors chemin ignoré par git.

**Boucle Dot** : envoi hebdomadaire groupé (texte de mandat dans `FORMAT_TRANSMISSION_DOT.md`), qualification et routage automatiques à l'entrée (jamais de clôture automatique) ; rejeu sur l'historique : 9/9 remontées ouvertes routées vers le même circuit que la revue humaine (cas historiques, pas des transmissions effectives).

**Résiduels** : rétractations suspendues par un échec de QA sociale ; S13 Montpellier ; J/J+1/J+7 non câblés (JUD-04, DAT-05, SEL-03) ; 20 décisions partielles listées dans la couverture ; ULT-01/02/04 vivent dans la PR 196 ; tension ULT-03 / `destinations.mjs`.

**Vérifications après fusion, règle par règle** : la CI de `main` passe chaque entrée en `testee_ci` (preuve = run) ; chaque entrée ne devient `verifiee` qu'à sa première occasion réelle contrôlée (objet, date, constat) — F5-HOLD au prochain GO sur une affaire en HOLD, E5 à chaque échantillon du lundi, E2 à la prochaine source partielle, F1-HUB au prochain bloc créé, etc. (colonne « Preuves » du cockpit).

## 3 quater. Dossiers éditoriaux : deux points intégrés au chantier (GO d'Adrien du 07/12/2026, à câbler dans le rapport du lundi, sans nouvelle routine)

La PR 196 est fusionnée (main a564f3b). Le mécanisme est en place : un dossier publié ne reçoit rien automatiquement. Une information pertinente pour le lien (`destinations.mjs` → `dossiersAExaminer`) produit une proposition dans le message de décision, puis un rappel unique après validation (`telegram_journal`, kind `application`, résultat `dossier_a_examiner`, clé `dossier:<slug>:<id>`). La mise à jour est ensuite rédigée sur une branche, et la fusion vaut GO.

1. **Monitoring des propositions de mise à jour des dossiers.** On lit les traces existantes, sans nouvelle table ni notification.

   | Section du rapport | Ce qu'on mesure | Source |
   |---|---|---|
   | **B. Entonnoir** | Propositions émises par dossier (rappels `dossier_a_examiner` de la semaine) | `telegram_journal` |
   | **E. Pertinence** | Part des propositions suivies d'une rédaction (commit sur `data/hub-matiere/<slug>.json` → `dossier_editorial`) ou laissées à la fiche | `git log` |
   | **D. Exécution des GO** | Mise à jour rédigée → fusionnée → servie : présence du texte sur `/territoires/<slug>/` après déploiement | — |
   | **G. Décisions attendues** | Propositions de plus de 14 jours sans suite | — |

2. **Contrôle des modifications directes de `data/hub-matiere`.** Une modification du dossier d'une fiche approuvée faite hors du circuit (`fiches-generees` → APPROUVER → `promouvoir-fiche`) retire la fiche publique. La projection échoue alors fermé et journalise seulement « fiche approuvée mais dossier modifié depuis… NON publique ».
   - **À câbler** : un contrôle QA bloquant en PR (`sny-qa-pr`). Il compare `hashDossier` de chaque fiche de `evenements.json.fiches_approuvees` avec son dossier dans la branche. Un écart sans empreinte approuvée correspondante est un échec explicite, qui cite la fiche et le circuit à utiliser.
   - **Dans le rapport du lundi, section A** : le nombre de fiches approuvées non servies pour ce motif.
   - **État au 07/12** : 0 écart (POC-10 et FR-2026-0005 servies à l'empreinte approuvée).

## 4. Comportement observé, en écho

| Observation (journaux, registre GO, pages servies) | Divergence |
|---|---|
| Montauban FR-0150 : première fiche refusée 6 fois `ETAT_CARTE_PERIME_OU_CONTREDIT`, cause restée inconnue de l'éditeur (RETABLISSEMENT_01_12 §2) | D4 + opacité (corrigée le 05/12) |
| Tarnos FR-0115 : fiche « annoncée, sans confirmation » alors que la Ville confirme la réunion ; aucun circuit n'a repris la remontée du 23/11 (registre RM-20261123-01) | absence de boucle de remontée (corrigée : registre) ; `AUCUN_EVENEMENT_JUDICIAIRE` écarte ce type de source du circuit automatique |
| FR-0005 : « accès au Figaro non vérifiable » (RETABLISSEMENT_01_12 §2) | D2 |
| Décomptes retirés au rendu le 04/12 malgré E5 du 01/12 | D5 |
