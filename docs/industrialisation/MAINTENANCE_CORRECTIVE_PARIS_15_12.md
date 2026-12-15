# Chantier B — Maintenance corrective Paris (15/12/2026) — réception PR 221

> Chantier séparé de la PR 218 (Growth), qu'il ne retarde pas. Point de départ : les remontées RM-20261215-01 à 11 du registre de la PR 218
> (**non fusionnée**, lue sans modification). **Rien n'est fusionné, publié, écrit en base ni envoyé sur Telegram par cette PR.**
> Format demandé par Adrien : contrôles réalisés · preuves · réserves · décisions réellement attendues (§1). Le détail suit (§2 à §7).

## 0. Exécution après les arbitrages d'Adrien (15/12, soir)

Arbitrages reçus (transmis par la session Growth, mots d'Adrien) :
- **D1** : fusion après CI verte sur le dernier SHA.
- **D2** : GO-034.
- **D3** : GO-035.
- **D4** : favorable ; la requête exacte est à présenter avant exécution.
- **D5** : GO des trois reprises, validation finale sur Telegram.
- **D6** : GO du retrait de la fonction.
- **D7** : ne pas abandonner Le Monde, chercher les recoupements, ne demander que les passages précis.
- Ne jamais clore une remontée faute d'accès temporaire à sa source.

| Décision | Exécution | Preuve | État |
|---|---|---|---|
| D1 | PR 221 fusionnée après CI verte (qa + Workers Builds) sur `520d68b8` | merge `3055e4fe` | ✅ fait |
| D2 | `sny-correction-donnees`, 034, `ecrire=true`, `GO-034` | — | ⛔ **bloqué** : la permission d'écrire en production a été refusée à l'agent. À lancer par Adrien (Actions → sny-correction-donnees), ou à autoriser. |
| D3 | **Suspendu par l'agent** : la 035 (« non précisé ») reposait sur une recherche incomplète ; une source a été trouvée après la recommandation (§3.4 bis). | — | ⏳ Nouvelle recommandation : **036 « plusieurs enfants »** (cette PR) ; la 035, jamais appliquée, est retirée. |
| D4 | Requête présentée à nouveau, non exécutée (§5). | — | ⏳ Accord sur la requête exacte |
| D5 | Reprise FR-0151 lancée (run 49605697417). FR-0005 suit : le groupe de concurrence ne garde qu'un passage en attente. FR-0153 après cette PR, qui apporte la source ICI du 10/12. | runs | ⏳ en cours |
| D6 | Contrôle n° 5 de la candidate FR-0151 (§3.1). | — | ⏳ au contrôle de la candidate |
| D7 | Le Monde ouvert : mur de paiement (≈ 11 % lisible, aucun des trois passages) ; recoupements cherchés (§3.5). | — | ⏳ 3 passages précis demandés à Adrien |

## 1. Réception — synthèse

**Contrôles réalisés (15/12)**
- Relecture intégrale de : BFMTV/AFP du 11/12 (Lamarck), franceinfo du 10/12 (Lamarck), ICI du 08/12 et franceinfo du 08/12 (Vandrezanne),
  franceinfo/AFP du 14/11 (Saint-Dominique). Fiches servies relues : FR-0151 `cbfe9165`, FR-0153 `a44f7a48`.
- Migrations 034 et 035 passées aux garde-fous de `scripts/lib/correction-donnees.mjs` (conformes). Plan CI de la 034 exécuté en lecture seule
  (état AVANT en base relevé) ; plan CI de la 035 en lecture seule également (§4.2).
- Schéma Discovery vérifié dans les migrations 016, 017, 019 et 020. Requête rédigée, **non exécutée**.
- QA complète : `QA_PASSED`. Les 5 ❌ viennent du banc social non bloquant, que cette PR ne touche pas.

**Décisions réellement attendues d'Adrien** (chacune avec ma recommandation)

| # | Décision | Recommandation | Fondement |
|---|---|---|---|
| D-1 | Fusionner la PR 221 | **Oui** | Sans fusion, aucune reprise ni migration ne peut partir : les workflows lisent `main`. |
| D-2 | `GO-034` : arrondissements | **Oui** | ICI et franceinfo situent les écoles dans le 13e et le 18e ; seul `commune` change (§4.1). |
| D-3 | `GO-035` : FR-0153, enfants « non précisé » | **Oui** | Aucune source n'établit ni « 1 » ni « plusieurs » (§3.4). |
| D-4 | Accord sur la requête Discovery exacte (§5) | **Oui** | Lecture seule, aucune colonne sensible, aucun export. |
| D-5 | Après fusion, autoriser le lancement des 3 reprises ciblées (0151, 0005, 0153). Chacune reviendra sur Telegram pour APPROUVER. | **Oui** | Les points de contrôle de chaque candidate sont en §3 ; je relis chaque candidate avant ton clic. |
| D-6 | FR-0151 : formulation de la plainte de la Ville « contre l'ancienne directrice du périscolaire » | **Retirer la fonction** : « la Ville a déposé une plainte pour non-dénonciation » | Une fonction unique de l'établissement peut identifier une personne (E5, signalé `FONCTION_IDENTIFIANTE` majeur sur la version servie). |
| D-7 | Le Monde du 12/12 (RM-07, RM-08) | **Le lire toi-même** ou renoncer à ces apports | Passage non accessible à SNY (mur de paiement) : sans lecture, ni les dates du 30/01 et de septembre, ni le passage Boulard ne sont utilisés (E2). |

**Réserves restantes**
- Le générateur peut reproduire les défauts relevés : chaque candidate est contrôlée point par point (§3). Si un point manque, la candidate
  repart en REVIEW, jamais en APPROUVER.
- La source de l'état « enquête » de FR-0153 (bloc `etat.sources` vide) ne peut pas être ajoutée par migration : elle vit dans `case_events`/`articles`,
  tables que le circuit de correction n'admet pas (`cases`, `sources`, `reviews` seulement). Circuit prévu : le pont fiche → carte, qui propose l'état
  avec sa source après l'approbation de la reprise de FR-0153. À défaut, le manque est consigné (RM-05).
- Les entrées RM-20261215-* du registre n'existent que sur la branche de la PR 218. Le suivi vit au §2 et sera reporté dans
  `docs/referentiel/REMONTEES.md` après la fusion de la PR 218.

## 2. Suivi des 11 remontées

Étapes : **E** enregistrement · **Q** qualification · **P** proposition (candidate, migration ou requête prête) · **V** validation (GO ou clic d'Adrien) · **Pub** publication vérifiée (page servie relue). Une remontée est close sur preuve de publication **ou** sur motif explicite.

| RM | Objet | E | Q | P | V | Pub | Statut | Prochaine étape réelle |
|---|---|---|---|---|---|---|---|---|
| 01 | FR-0151 « Situation judiciaire » = enquête de la Ville | ✅ 15/12 | ✅ E3/E2 | ⏳ sources dans la PR ; contrôle §3.1 | — | — | `en_correction` | D-1 → reprise → APPROUVER → page relue |
| 02 | FR-0151 : Tolbiac, neuf agents sur deux structures | ✅ | ✅ E1/E2 | ⏳ même reprise (ICI établit les deux structures) | — | — | `en_correction` | idem 01 |
| 03 | FR-0151 commune sans arrondissement | ✅ | ✅ requalifiée : donnée en base | ✅ migration 034, plan CI fait | ⏳ D-2 | — | `attente_go` | GO-034 → `data/cases.json` + page relus |
| 04 | FR-0153 commune sans arrondissement | ✅ | ✅ requalifiée : donnée en base | ✅ migration 034, plan CI fait | ⏳ D-2 | — | `attente_go` | idem 03 |
| 05 | FR-0153 : attribution au parquet ; état sans source ; « 1 enfant » | ✅ | ✅ E2 **tranché par lecture** (§3.2, §3.4) | ✅ migration 036 (remplace 035, §3.4 bis) ; ⏳ reprise | ⏳ GO-036, D-5 | — | `en_correction` | fusion de la PR de suivi → GO-036 ; reprise → APPROUVER ; source d'état par le pont (réserve §1) |
| 06 | FR-0005 : sommation du 13/11, plainte annoncée | ✅ | ✅ requalifiée : reprise ciblée (source nouvelle lue) | ⏳ source dans la PR ; contrôle §3.3 | — | — | `en_correction` | D-1 → reprise → APPROUVER |
| 07 | FR-0005 : inspection restituée début novembre | ✅ | ✅ E4/E2 | ⏳ même reprise | — | — | `en_correction` | idem 06 ; dates du Monde seulement après D-7 |
| 08 | FR-0008 Boulard, interpellation du 7 juillet | ✅ | ✅ E2/E1 | — | ⏳ D-7 | — | `qualifiee` — en attente de vérification (source à accès restreint, aucun recoupement, §3.5) | passage précis demandé à Adrien ; jamais clos faute d'accès |
| 09 | Grands Champs, second dossier | ✅ | ✅ E1, affaire sœur (jamais fusionnée avec FR-0003) | ✅ requête §5 | ⏳ D-4 | — | `qualifiee` | lecture → file existante ou revue Discovery |
| 10 | Sarrette, Gutenberg, Alleray | ✅ | ✅ requalifiée : Discovery, une piste à la fois | ✅ requête §5 | ⏳ D-4 | — | `qualifiee` | idem 09 ; Sarrette ≠ Boulard |
| 11 | Plan sanitaires 2027 | ✅ | ✅ E2/E4 | — | — | — | `qualifiee` | hors de ce chantier : complément du Hub Paris après le vote (15–18/12) et lecture de la p. 43 |

## 3. Propositions de reprise ciblée (à lancer après D-1 et D-5)

### 3.1 FR-2026-0151 — Vandrezanne (RM-01, RM-02)

`sny-maj-fiches` : `case=FR-2026-0151`, `regenerer=true`. Version de départ : `cbfe9165`, approuvée et servie le 15/12 (07:05, commit 00f789b).
Sources ajoutées : ICI (08/12) et franceinfo (08/12).

Ce que disent les sources (relecture du 15/12) :
- **Procédure du parquet** (ICI, franceinfo) : enquête confiée au commissariat d'arrondissement après un signalement du 25/09/2026, puis
  confiée en novembre à la brigade de protection des mineurs ; auditions de mineurs en cours ; ni mise en examen ni garde à vue mentionnées.
- **Inspection générale de la Ville** (ICI ; tf1info déjà rattachée) : enquête administrative confiée par la Ville — c'est une mesure
  institutionnelle, pas la situation judiciaire.
- **Tolbiac** : seule ICI le nomme. Elle rapporte que les neuf agents suspendus ou retirés étaient employés à l'école Vandrezanne **et** au centre de
  loisirs Tolbiac, sans ventilation. franceinfo écrit « de l'école Vandrezanne » : la formulation la plus précise est celle d'ICI, à elle attribuée.
- **Plainte de la Ville pour non-dénonciation** (ICI, franceinfo) : visant l'ancienne directrice du périscolaire → voir D-6.

**Contrôle de la candidate (tous requis, sinon REVIEW) :**
1. « Situation judiciaire » = procédure du parquet (25/09 → commissariat → BPM en novembre) ; aucune mise en examen.
2. L'IGVP figure uniquement en mesure institutionnelle.
3. Tolbiac est nommé comme lieu de la **même** procédure, selon ICI.
4. Neuf agents « employés à l'école Vandrezanne et au centre de loisirs Tolbiac », selon ICI ; agents, signalements et plaintes ne sont pas additionnés.
5. La plainte pour non-dénonciation n'est pas rattachée à une fonction unique (D-6).
6. Aucun acquis perdu sans motif ; état de la carte inchangé (« enquête ») ; aucun nombre d'enfants.

### 3.1 bis Candidate FR-0151 `c03834868adfe6ba` (15/12, run 49605697417) — contrôle : **REVIEW, ne pas APPROUVER**

| Contrôle | Résultat |
|---|---|
| 1. Situation judiciaire = procédure du parquet | ❌ toujours « Enquête (Ville de Paris) : enquête administrative de l'IGVP » |
| 2. IGVP en mesure institutionnelle seulement | ❌ (même étape) |
| 3. Tolbiac nommé (ICI) | ❌ absent |
| 4. Neuf agents sur les deux structures | ❌ « de l'école Vandrezanne » (Le Dauphiné, franceinfo) |
| 5. Pas de fonction unique (D6) | ❌ « la responsable » et « l'ancienne directrice du périscolaire » (garde `FONCTION_IDENTIFIANTE` majeur, non retirée) |
| 6. Acquis, état, aucun nombre | ✅ état « enquête » ; ICI ajoutée et utilisée (procédure du 25/09 au commissariat) |

**Cause (structurelle)** : `scripts/lib/fiche-acquis.mjs` reconduit toute étape de la version approuvée que la relecture ne reproduit pas ; seule la
garde de sensibilité (`GARDE_SENSIBILITE`) en retire. L'étape approuvée « Enquête (Ville de Paris) » reste donc la situation judiciaire, et une fonction
signalée `FONCTION_IDENTIFIANTE` n'est pas retirée. **La reprise ciblée ne peut pas corriger une étape approuvée mal classée.** Le corriger
demande un circuit qui n'existe pas (retrait ou reclassement motivé d'une étape approuvée, décidé par l'éditeur) : c'est un élargissement fonctionnel,
non engagé (consigne d'Adrien). Décision attendue : ouvrir ce correctif dans une PR dédiée après clôture des réceptions, ou accepter le défaut d'ici là.

> **⚠ Constat du 15/12, 17:55** : cette candidate a été **approuvée sur Telegram** (commit dda8f618, `evenements.json` → `c03834868adfe6ba`), avant la
> transmission de ce contrôle. Elle est servie. Écart avec D6 : elle **ajoute** « l'ancienne directrice du périscolaire de l'établissement » (en plus
> de « la responsable »). Décision demandée à Adrien : HOLD de surface de la fiche (`data/publication-holds.json`) jusqu'au correctif, ou défaut accepté.
> RM-01 et RM-02 restent ouvertes : publication faite, mais résolution non effective.

### 3.3 bis Candidate FR-0005 `1ce9bf5c9d046d9f` (15/12, run 49607379180) — contrôle : **APPROUVER recommandé**

| Contrôle | Résultat |
|---|---|
| 1. Sommation datée du 13/11 | ✅ « vendredi 13 novembre », selon franceinfo |
| 2. Plainte pour entrave au conditionnel | ➖ absente (rien d'affirmé : pas d'écart) |
| 3. Réponse de la Ville attribuée | ✅ engagement de transmettre des plannings vérifiés (« mesure annoncée ») ; Dasco reconnaît des erreurs dans les premiers plannings |
| 4. IGVP restituée début novembre | ✅ « début novembre, la Ville a rendu compte aux parents d'une enquête diligentée par l'IGVP » |
| 5. Aucune date tirée du Monde | ✅ |
| 6. Pas de confusion avec la procédure pénale ; état inchangé | ✅ état « mise en examen » ; les étapes de la procédure (24/11, cour d'appel) sont distinctes |
| 7. Aucun nouveau nombre d'enfants | ✅ ; les nombres d'agents (neuf suspendus, seize gardes à vue) sont des acquis déjà servis |

23 étapes approuvées sont conservées et rien n'est retiré. Le point majeur signalé (dates divergentes 7 mai 2025 / 29 janvier 2026 pour une mesure de la Ville) existait déjà.

### 3.2 FR-2026-0153 — Lamarck (RM-05) : passage BFMTV et recommandation

Source : BFMTV avec AFP, 11/12/2026 ([article](https://www.bfmtv.com/police-justice/une-enquete-pour-agressions-sexuelles-en-cours-dans-une-ecole-maternelle-du-nord-de-paris_AD-202612110767.html)),
lu en entier le 15/12. Le texte distingue trois locuteurs :

| Locuteur | Ce qu'il dit (paraphrase fidèle) | Nomme Lamarck ? |
|---|---|---|
| **Parquet de Paris** (vendredi 11/12) | La BPM enquête sur des agressions sexuelles présumées dans « une école maternelle du 18e », dite aussi « du nord de la capitale », où deux agents du périscolaire ont été suspendus. Chefs : agression sexuelle sur mineur de 15 ans, après une plainte de juin 2026 suivie de plusieurs signalements de novembre 2026. | **Non** |
| **Collectif SOS périscolaire et Ville de Paris** (jeudi 10/12) | Deux agents suspendus pour suspicion de violences sexuelles envers des enfants de l'école maternelle Lamarck (18e) ; plaintes déposées. Collectif : plainte contre X du 12/06, une autre le 09/12, une troisième à venir. Ville : alerte d'une famille en avril, identification des deux agents les 19 et 23/11 par l'enfant, saisine de la procureure. | **Oui** |
| **Rédaction (BFM/AFP)** | Le lien entre l'école du parquet et Lamarck se fait par juxtaposition : mêmes faits (deux agents suspendus, 18e), même jour. | — |

franceinfo du 10/12 ne nomme pas l'école et ne cite pas le parquet.

**Conclusion.** Le rapprochement est solide : même arrondissement, mêmes deux agents suspendus, mêmes dates, et c'est la Ville elle-même qui nomme Lamarck. Mais la phrase de la fiche servie « Selon le parquet de Paris, la BPM enquête … à l'école maternelle Lamarck » prête au parquet un nom qu'il n'a pas donné (E2/E3).

**Recommandation** : reprise ciblée `sny-maj-fiches case=FR-2026-0153 regenerer=true` (aucune source nouvelle ; BFMTV est déjà rattachée).
**Contrôle de la candidate :**
1. Parquet : « une enquête … dans une école maternelle du 18e », sans nom.
2. Le nom Lamarck est attribué à la Ville et au collectif.
3. Aucun décompte d'enfants.
4. État inchangé (« enquête »).

Si la phrase nominative au nom du parquet subsiste : REVIEW.

### 3.3 FR-2026-0005 — Saint-Dominique (RM-06, RM-07)

`sny-maj-fiches` : `case=FR-2026-0005`, `regenerer=true`. Source ajoutée : franceinfo/AFP du 14/11/2026, relue le 15/12. Elle établit :
- une sommation interpellative délivrée le vendredi 13/11 par des parents (via leur avocate) pour obtenir les plannings des animateurs ;
- une plainte pour entrave **envisagée** par la famille : aucun dépôt établi ;
- la réponse de la Ville : les éléments demandés ont été transmis aux enquêteurs ; des plannings vérifiés sont promis aux familles ;
- l'enquête de l'IGVP, présentée aux parents début novembre (la date de saisine n'est pas donnée) ;
- ces démarches portent sur l'accès aux documents, distinct de la procédure pénale.

**Contrôle de la candidate :**
1. Sommation datée du 13/11.
2. Plainte au conditionnel.
3. Réponse de la Ville attribuée.
4. IGVP « présentée aux parents début novembre », plus « annoncée ».
5. Aucune date tirée du Monde sans D-7.
6. Pas de confusion avec la procédure pénale ; état « mise en examen » inchangé.
7. Aucun nombre d'animateurs ou d'enfants repris (arbitrage A1 provisoire).

### 3.4 FR-2026-0153 — « 1 enfant » ou « plusieurs enfants » (RM-05)

Valeurs possibles du champ public : `1 enfant` · `plusieurs enfants` · `non précisé` (enum `enfants_concernes_public`). Aucune n'écrit un nombre.

| Élément (source) | Indique |
|---|---|
| Ville : alerte d'une famille en avril ; identification des deux agents par « l'enfant » (BFMTV/AFP) | un enfant identifié |
| Le Figaro du 09/12 (partiel, déjà dans la fiche) : une enfant s'est confiée à ses parents | un enfant |
| Parquet : « une plainte de juin 2026, suivie de plusieurs signalements de novembre » | aucun décompte ; les signalements de novembre peuvent venir du suivi du même enfant (la Ville parle de signalements « complémentaires ») |
| Collectif : une autre plainte le 09/12, une troisième à venir | plaintes supplémentaires, **sans dire** qu'elles concernent d'autres enfants |
| « violences sexuelles envers des enfants » (Ville, collectif) | formule générale, pas un décompte |

> **⚠ Recommandation REMPLACÉE le 15/12 au soir** : voir §3.4 bis (ICI du 10/12 → « plusieurs enfants », migration 036). Texte d'origine conservé pour trace.

**Recommandation d'origine : `non précisé`** (migration 035, D-3).
- « 1 enfant » risque de sous-déclarer : des plaintes supplémentaires existent, d'origine non précisée.
- « plusieurs enfants » serait une inférence à partir du nombre de plaintes, rejetée par E5.
- Compatibilité avec les règles existantes :
  - aucun nombre n'est écrit ;
  - la protection maximale de l'arbitrage A1 (retrait des décomptes) est respectée ;
  - la valeur figure déjà dans le principe éditorial « 1 enfant / plusieurs enfants / non précisé ».
- La phrase de chronologie « une enfant … s'est confiée à ses parents » reste : c'est un fait rapporté, pas un décompte.

### 3.4 bis FR-2026-0153 — correction de la recommandation D-3 (15/12, soir)

Source trouvée après la recommandation « non précisé » : **ICI, 10/12/2026** (lu en entier ; informations recueillies par l'AFP).
- Selon le collectif SOS périscolaire, cinq enfants de cette école du 18e ont parlé, « à des degrés divers » ; la Ville parle d'un enfant.
- Le Dauphiné Libéré (10/12) en tire « au moins cinq enfants » dans son chapeau. Il n'a pas été lu en entier : le domaine est inaccessible depuis le poste.

**Nouvelle recommandation : « plusieurs enfants »** (migration 036, GO-036).
- L'information est rapportée par une source publique attribuée (le collectif, via l'AFP) et concorde avec les plaintes multiples : ce n'est plus une déduction.
- Aucun nombre n'est écrit (A1).
- Dans la fiche, elle est attribuée au collectif, jamais présentée comme établie par l'enquête.

En conséquence :
- ICI du 10/12 est ajoutée à `data/fiches-sources-extra.json` pour la reprise de FR-0153 ;
- la migration 035 (« non précisé »), jamais appliquée, est retirée : le GO-035 n'a plus d'objet.

Contrôle supplémentaire de la candidate FR-0153 : « selon le collectif SOS périscolaire, plusieurs enfants ont parlé », sans nombre.

### 3.5 Le Monde du 12/12 — recoupements (D7)

Article ouvert le 15/12 : réservé aux abonnés, environ 11 % lisible (chapeau et deux premiers paragraphes), aucun des trois passages utiles.
Recoupements cherchés sur Bing Actualités, requêtes sans guillemets :

| Apport transmis | Recoupement trouvé | Passage précis à demander à Adrien |
|---|---|---|
| RM-07 · IGVP Saint-Dominique : saisie le 30/01, rapport terminé en septembre, présenté début novembre | Présentation aux parents début novembre : confirmée par franceinfo du 14/11 (lu). Le Parisien du 04/11 titre sur les conclusions de « l'enquête interne », que les parents jugent « une mascarade » (inaccessible). **Rien ne recoupe la saisine du 30/01 ni l'achèvement en septembre.** | Le passage qui donne la date de saisine et la fin du rapport, avec la phrase qui dit qui les rapporte (Ville, IGVP ou journaliste) |
| RM-08 · Boulard/Sarrette : interpellation de parents le 07/07 (badge, affichage), réponse de la CASPE deux jours plus tard | **Aucun** (requête « Sarrette Boulard badge trombinoscope CASPE » sans résultat) | Le passage sur l'interpellation du 07/07 et la réponse de la CASPE : quelles écoles, qui interpelle, ce que répond la CASPE |
| RM-10 · Gutenberg (15e) : enquête lancée en novembre pour des faits signalés en mai | **Aucun** article ne nomme Gutenberg. L'Opinion (19/10) parle d'une école du 15e non nommée — probablement Alleray (cf. franceinfo du 19/10). | Le passage sur Gutenberg : nature de l'enquête (administrative ou judiciaire), maternelle ou élémentaire, rôle visé |

Ces trois remontées restent **ouvertes, en attente de vérification**. Motif : source à accès restreint. Elles ne sont jamais closes faute d'accès.

## 4. Migrations (non appliquées)

### 4.1 034 — arrondissements (RM-03, RM-04)

- Instructions :
  - 2 mises à jour `cases.commune`, gardées par la valeur actuelle `Paris` ;
  - 2 revues « [Correction 2026-12-15] GO-034 … », que `publier-evolutions.mjs` sélectionne pour projeter la carte ;
  - ni DELETE, ni DROP, ni ALTER ; `publication_status` n'est jamais assigné.
- Garde-fous : CONFORME (4 instructions : 2 UPDATE, 2 INSERT). Seule la confirmation `GO-034` est acceptée.
- Plan CI en lecture seule, exécuté sur la branche le 15/12 : runs [49547183279](https://github.com/06adretn11/sousnosyeux/actions/runs/49547183279) et [49547192080](https://github.com/06adretn11/sousnosyeux/actions/runs/49547192080), « plan seulement (aucune écriture) ».

| Affaire | Champ | AVANT (base, plan CI) | APRÈS attendu | Inchangés (relevés AVANT) |
|---|---|---|---|---|
| FR-2026-0151 | commune | `Paris` | `Paris 13e` | rôle animateur périscolaire · type mixte · statut enquête · faits allégué · enfants plusieurs enfants · publiée · fiabilité 10 · 6 sources |
| FR-2026-0153 | commune | `Paris` | `Paris 18e` | rôle animateur périscolaire · type violences sexuelles · statut enquête · faits allégué · enfants 1 enfant (voir 035) · publiée · fiabilité 10 · 6 sources |

Effet public après GO-034 :
1. au passage suivant de `sny-clics`, `data/cases.json` porte les deux arrondissements (commit « publication: évolution validée par l'éditeur ») ;
2. les deux affaires quittent « arrondissement non précisé » dans les vues par arrondissement et le Hub Paris ;
3. le point de carte ne change pas (déjà corrigé par la PR 219).

### 4.2 035 — FR-0153, enfants « non précisé » (RM-05)

- 1 mise à jour gardée (`1 enfant` → `non précisé`) et 1 revue « [Correction 2026-12-15] GO-035 … ».
- Garde-fous : CONFORME. Seule la confirmation `GO-035` est acceptée.

| Affaire | Champ | AVANT (base, plan CI 034) | APRÈS attendu |
|---|---|---|---|
| FR-2026-0153 | enfants_concernes_public | `1 enfant` | `non précisé` |

Plan CI de la 035 en lecture seule, exécuté le 15/12 : run [49592201457](https://github.com/06adretn11/sousnosyeux/actions/runs/49592201457).
Résultat : 2 instructions (1 UPDATE, 1 INSERT), AVANT `enfants=1 enfant`, autres champs identiques à ceux du plan 034, « plan seulement (aucune écriture) ».

> **⚠ 035 retirée le 15/12 au soir, jamais appliquée** (le plan ci-dessus n'a rien écrit). Remplacée par la 036.

### 4.3 036 — FR-0153, enfants « plusieurs enfants » (RM-05, remplace 035)

- 1 mise à jour gardée (`1 enfant` → `plusieurs enfants`) et 1 revue « [Correction 2026-12-15] GO-036 … ». Garde-fous : voir la PR de suivi.

| Affaire | Champ | AVANT (base, plans CI 034/035) | APRÈS attendu |
|---|---|---|---|
| FR-2026-0153 | enfants_concernes_public | `1 enfant` | `plusieurs enfants` |

**Ordre d'application** : 034 (`GO-034`) puis 036 (`GO-036`), depuis `main` (workflow `sny-correction-donnees`, `ecrire=true`).

## 5. Requête Discovery exacte (lecture seule, non exécutée — D-4)

Tables (schéma vérifié) :
- `discovery_signaux` (migration 017) ;
- `new_case_proposals` (migrations 016, 019, 020).

Jeu d'alias `paris-15-12` :
- `%sarrette%` (couvre « rue Sarrette ») ;
- `%gutenberg%` ;
- `%alleray%` ;
- `%grands%champs%` ;
- plus toute proposition rattachée à FR-2026-0003.

Exécution par `scripts/lire-discovery-alias.mjs`, en **une transaction READ ONLY**. Paramètres : `$1` = les motifs, `$2` = les libellés.

```sql
select left(s.cle, 12) as cle_courte,
       (select l from unnest($2::text[], $1::text[]) as a(l, m)
         where lower(s.titre || ' ' || coalesce(s.urls::text, '')) like a.m limit 1) as alias,
       s.media, s.published::text as publie_le, s.first_seen::date::text as vu_le, s.statut,
       left(coalesce(s.motif, ''), 80) as motif,
       left(coalesce(s.proposal_id::text, ''), 8) as proposition
  from discovery_signaux s
 where lower(s.titre || ' ' || coalesce(s.urls::text, '')) like any ($1::text[])
 order by s.first_seen desc
 limit 50;

select left(p.proposal_id::text, 8) as proposition,
       (select l from unnest($2::text[], $1::text[]) as a(l, m)
         where lower(p.dedup_key || ' ' || p.payload::text) like a.m limit 1) as alias,
       p.recommendation, p.action, p.decision::text as decision, p.decided_at::date::text as decidee_le,
       p.attach_case_id, p.created_case_id, p.applied_at::date::text as appliquee_le, p.created_at::date::text as creee_le,
       p.payload->>'commune' as commune, p.payload->>'etablissement' as etablissement
  from new_case_proposals p
 where lower(p.dedup_key || ' ' || p.payload::text) like any ($1::text[])
    or p.attach_case_id = 'FR-2026-0003'
 order by p.created_at desc
 limit 50;
```

**Lecture minimale** (les journaux CI sont publics) :
- jamais affichés : titre, URL, payload complet, `decided_by`, `decision_comment`, clé complète ;
- titre, URL et payload servent **uniquement au filtre** ;
- aucun export, aucun fichier écrit, 50 lignes au plus par table.

**Exécution après accord** : workflow `sny-lecture-discovery`, déclenché à la main avec `jeu=paris-15-12`, `contents: read`. Il ne peut tourner qu'après la fusion (D-1).

**Lecture des résultats** (une piste à la fois) :
- piste présente dans la file → on suit la file existante ;
- piste écartée → on lit le motif avant de rouvrir ;
- piste absente → lecture manuelle de la source, puis revue Discovery.

Jamais de fiche créée directement.

## 6. Ordre d'exécution après autorisation

1. Fusion de la PR 221 (D-1).
2. `sny-correction-donnees` : 034 avec `GO-034` (D-2), puis 035 avec `GO-035` (D-3). Relecture de `data/cases.json` et des pages servies après `sny-clics`.
3. `sny-maj-fiches` : 0151, puis 0005, puis 0153, une à la fois (D-5). Je contrôle chaque candidate (§3) avant ton APPROUVER, puis je relis la page servie.
4. `sny-lecture-discovery` (D-4).
5. Report des statuts dans `REMONTEES.md` après la fusion de la PR 218 ; clôture de chaque RM avec l'URL servie, le commit ou le motif.

## 7. Journal

- 15/12 matin : worktree depuis `origin/main` (00f789b) ; remontées lues (PR 218 non modifiée) ; migration 034 et requête Discovery préparées ;
  QA `QA_PASSED` ; plan CI de la 034 en lecture seule.
- 15/12 après-midi : réception d'Adrien (vérifier puis recommander). Relu en entier :
  - BFMTV/AFP 11/12 : le parquet ne nomme pas Lamarck ;
  - ICI et franceinfo 08/12 : Tolbiac seulement chez ICI ;
  - franceinfo 14/11 : sommation, IGVP présentée début novembre.

  Migration 035 préparée. Arbitrages abstraits remplacés par des recommandations (§1).
- 15/12 soir : arbitrages D1–D7 reçus.
  - PR 221 fusionnée (3055e4fe) ; reprise FR-0151 lancée (run 49605697417).
  - GO-034 refusé à l'agent par sa permission d'écriture en production : à lancer par Adrien.
  - D3 suspendu : ICI du 10/12 (collectif, via l'AFP) établit « plusieurs enfants » ; 035 retirée, 036 préparée.
  - Le Monde inaccessible : trois passages précis demandés (§3.5).
