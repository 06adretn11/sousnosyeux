# Rapprochement Paris : registre Dot v36 et dépôt — 15/12/2026 (lecture seule)

**Périmètre.** Lecture seule des fichiers versionnés du worktree `growth-paris` et du registre Dot v36 (`SNY_Dot_Suivi_acteurs_et_echanges (1).md`, cité « Dot l.N »). Aucun `.env` lu, aucune base interrogée, aucun script exécuté hors calculs locaux sur les JSON du dépôt, aucun envoi. Ce fichier est la seule écriture.

Les éléments du Monde du 12/12, du Parisien du 04/12 et de la motion FCPE ont été lus par ChatGPT et transmis par Adrien le 15/12. SNY ne les a pas lus. Ils sont marqués **[transmis]**.

**Instantané.** HEAD `b818e65`, qui fusionne `origin/main` (`00f789b`, 15/12 07:05 UTC). `data/cases.json` porte `generated_at: 2026-12-15` : 89 affaires, dont 24 à Paris.

Pendant la rédaction, d'autres modifications **non commitées** sont apparues dans le worktree :
- `docs/referentiel/REMONTEES.md` : remontées RM-20261215-01 à 11 ;
- `docs/growth/SNY_remontees_2026-12-15_paris.md` ;
- `data/fiches-sources-extra.json` : ajouts sur 0151 et 0005 ;
- `data/pages-editoriales/paris.json`.

Elles sont citées comme « en cours, non commité ».

### Corrections à l'audit du matin (`AUDIT_DOCUMENTAIRE_PARIS_15_12.md`)

| # | L'audit disait | Le dépôt montre | Preuve |
|---|---|---|---|
| C1 | FR-2026-0004 : HOLD, « aucune surface » | **Gelée sur la carte.** Le point, l'état « enquête » et les 2 sources du 20/03 restent publics. Pas de fiche. L'événement du 15/09 figure dans l'artefact public `evenements.json`. | `data/cases.json` (entrée FR-2026-0004) ; `scripts/project-public.mjs:263-273` (« HOLD = GEL, jamais retrait ») ; `data/evenements.json:35-47` |
| C2 | 0151 et 0153 : point au centre de Paris | **Point corrigé le 15/12.** La commune reste « Paris », sans arrondissement. | commits `4c58e50` (0153 : 48.890872, 2.335815) et `e5312c6` (0151 : 48.827859, 2.353154) |
| C3 | « proposition existante `262e2a0845e4557b` » (0151) | C'était l'**empreinte de la fiche approuvée précédente**. Elle est remplacée le 15/12 par la fiche `cbfe9165872341c5`. | `data/evenements.json` → `fiches_approuvees.FR-2026-0151` ; `docs/industrialisation/fiches-generees/versions/FR-2026-0151-*.md` |
| C4 | R24 (franceinfo 10/12, Lamarck) : apports « absents du dépôt » | **Seule l'URL est absente.** Les apports figurent déjà dans le dossier servi, attribués à d'autres titres : plainte contre X du 12/06, alerte d'avril, identification les 19/11 et 23/11, saisine du parquet par la Ville. | `data/hub-matiere/isoles.json`, dossier FR-2026-0153, `deroule` |
| C5 | R16 (franceinfo 13–14/12) : apport Tolbiac non projeté | **Publiée le 15/12** comme source de la fiche 0151 (« France Info 2026-12-13 »), sans mention de Tolbiac. | `data/cases.json` FR-2026-0151 ; `00f789b` |
| C6 | Lignes de `paris.json` (l. 245, l. 281) | Fichier réécrit : les numéros de ligne ne valent plus. | `data/pages-editoriales/paris.json` |

---

## A. Éléments prioritaires : Dot, dépôt, statut

Statuts : vocabulaire imposé. « non établi » signifie que l'état interne ne se prouve pas sans les journaux ou la base.

**Scripts de lecture seule cités** (code lu, non exécuté) :
- **[ED]** `node scripts/etat-decisions.mjs --depuis 2026-09-01 --json`
  - Lecture seule : `scripts/etat-decisions.mjs:3,13`.
  - Couvre les propositions **envoyées sur Telegram** : Maintenance (`state_proposals`) et Discovery (`new_case_proposals`), via la jointure `telegram_envois`, l. 47-57 et 81-86.
  - Donne : EN ATTENTE, ENREGISTRÉE, APPLIQUÉE, PUBLICATION.
- **[RE]** `node scripts/rejeu-ecartees.mjs --sortie <fichier hors dépôt>.json`
  - SELECT uniquement : l. 7.
  - Couvre les propositions de Maintenance **écartées par le notifieur**, jamais envoyées.
- **[RH]** `node scripts/referentiel/rapport-hebdo.mjs --depuis-ci`
  - Rapport du lundi. Mesures en SELECT par `scripts/referentiel/mesures-production.mjs:4`.
  - Comptes et identifiants seulement.
- **Aucun script existant** ne cherche un établissement par son nom dans `discovery_signaux` (migration `017_discovery_quotidien.sql:16-25` : `titre`, `media`, `published`, `statut` ∈ baseline/ecarte/attente/propose/expire, `motif`, `proposal_id`). Le contrôle « non détecté » contre « détecté puis écarté » demande donc un SELECT ad hoc, à faire valider avant exécution.

| Élément | Remontée Dot (date · ligne) | Ce que montre le dépôt | Statut | État interne : contrôle exact · script |
|---|---|---|---|---|
| **Sarrette (14e)** | 11/12 · l.630 : Figaro 10/12, suspension le 03/12, courriel DASCO le 07/12, deux maternelles Sarrette. 14/12 · l.675 : Le Parisien 10/12, « pas une nouvelle remontée si déjà en file ». **Remontée ouverte.** | Absent de tous les fichiers versionnés. En cours, non commité : RM-20261215-10 (`recue`). | Source inaccessible (Figaro et Le Parisien bloqués pour SNY ; Dot n'a lu que la partie publique) | **non établi.** `discovery_signaux` avec `titre ILIKE '%Sarrette%'` et `published` ≥ 2026-12-01 → `statut`, `motif`, `proposal_id` ; puis `new_case_proposals.decision` / `attach_case_id`. Aucun script existant pour la recherche par titre ; [ED] ne montre la piste que si une proposition a été envoyée. |
| **Gutenberg (15e)** | 14/12 · l.676 : Le Monde 12/12, enquête lancée en novembre pour des faits signalés en mai ; nature et établissement à confirmer ; PV du 28/09 non relu. Seule mention Dot. | Absent. RM-20261215-10. Passage **[transmis]** : nature (administrative ou judiciaire), maternelle ou élémentaire et rattachement inconnus. | Rattachement insuffisamment établi | **non établi.** Même contrôle `discovery_signaux` (`'%Gutenberg%'`, depuis le 01/05). Aucun script existant. |
| **Lamarck FR-2026-0153 (18e)** | 10/12 · l.614 (Discovery : Figaro 09/12, Le Parisien 09/12) ; 11/12 · l.629 (équipe remplacée, absence possible jusqu'au 18/12) ; 14/12 · l.659 (réserve : le parquet n'a pas confirmé nommément) ; l.677. | **Publiée le 14/12** : fiche `a44f7a483618fdc7`, 6 sources (09–11/12), dossier servi dans `isoles.json`. L'équipe remplacée et l'absence jusqu'au 18/12 sont déjà dans la fiche. La fiche écrit « Selon le parquet de Paris… à l'école maternelle Lamarck » (NR, BFMTV en complément). `etat.sources: []` ; 2 événements `source: null`. RM-20261215-04 et 05 (en cours). | Déjà publié (fiche) · réserve du 14/12 : Rattachement insuffisamment établi | Lire la source d'origine de la déclaration du parquet du 11/12 : nomme-t-elle l'école ? Côté interne, `state_proposals` avec `case_id='FR-2026-0153'` (décision, `applied_event_id`) → [ED]. Le double RAPPROCHER du 14/12 est documenté dans `scripts/consolider-rapprochement.mjs:10`. |
| **Alleray (15e)** | **Aucune mention dans Dot v36** : grep « Alleray » sans résultat. | Absent. RM-20261215-10. La source franceinfo du 19/10 a été lue intégralement par l'audit (ligne A2). | **non établi** | `discovery_signaux` avec `titre ILIKE '%15e%'` ou `'%Alleray%'` entre le 15/10 et le 25/10 : franceinfo ne nommait pas l'école dans son titre. Aucun script existant. |
| **Grands Champs, second dossier (20e)** | **Aucune mention dans Dot v36.** | Absent. RM-20261215-09 (`recue`). FR-2026-0003 a le rôle « tiers » : une autre procédure jusqu'à preuve du contraire. | Source inaccessible (Le Parisien du 25/09, vu dans l'index seulement) | **non établi.** `discovery_signaux` (`'%Grands%Champs%'` ou `'%20e%'`, depuis le 20/09) puis `new_case_proposals` (`attach_case_id = 'FR-2026-0003'` ?). Aucun script existant ; [ED] pour les propositions envoyées. |
| **Saint-Dominique FR-2026-0005 (7e)** | 05/12 · l.509 : Figaro 04/12, rapport demandé par le maire et plannings corrigés annoncés. 07/12 · l.563 (plainte commune du 13/10, PR 196) ; l.569 (collectif). 14/12 · l.669 : Le Parisien 13/11 + Le Monde 12/12. | Fiche `8c6c1329726519ea`, 15 sources jusqu'au 25/11. Événement `75f344cd` « contrôle ou inspection annoncé » (Figaro 06/11). Sommation du 13/11 : franceinfo 14/11 ajoutée dans `fiches-sources-extra.json` (en cours, non commité), RM-06 et RM-07 `qualifiee`. **Figaro 04/12 absent du dépôt** et sans remontée RM. | Sommation / inspection : Détecté et en attente. Alerte Dot du 05/12 (Figaro 04/12) : Source inaccessible, **remontée ouverte non consignée** dans `REMONTEES.md`. | Reprise `sny-maj-fiches` (RM-06/07) : elle passera par un GO, non lancée. Côté interne, `state_proposals` (`case_id='FR-2026-0005'`, articles du 13/11 au 14/12) → [ED] puis [RE] pour les écartées. |
| **Vandrezanne FR-2026-0151 (13e)** | 04/12 · l.496 (Le Parisien et Sud Radio du 03/12) ; 05/12 · l.518 ; 07/12 · l.565 ; 09/12 · l.595 (AFP : parquet, BPM, alias Tolbiac) ; 10/12 · l.609 (3 correctifs) ; 13/12 · l.652 ; 14/12 · l.670 (« correctif existant à suivre »). **Remontée ouverte.** | Fiche `cbfe9165872341c5` (15/12). Désormais présents : commissariat, puis BPM en novembre (Le Dauphiné). **Toujours faux** : la « Situation judiciaire » repose sur l'enquête administrative de l'IGVP (`isoles.json`, `situation.decision`, meta « Ville de Paris ») ; les agents suspendus sont rapportés à la seule école ; pas de Tolbiac ; commune « Paris ». RM-01, 02 et 03 `qualifiee` (en cours). | Correctif 10/12 (2) parquet et BPM : Déjà publié. Correctifs (1) Tolbiac, (3) deux structures, IGVP : Détecté et en attente. | Reprise ciblée RM-01/02 (sources ICI et franceinfo du 08/12 dans `fiches-sources-extra.json`, non commité). Côté interne, `state_proposals` avec `case_id='FR-2026-0151'` → [ED]. |
| **Boulard FR-2026-0008 (14e)** | 14/12 · l.671 : Le Monde 12/12, interpellation de parents le 07/07 (Sarrette et Boulard), réponse de la CASPE deux jours plus tard (badges). | Fiche `f7554f0a677855ca`, sources du 11/03 uniquement. Aucune trace de « badge ». RM-20261215-08 `qualifiee`. | Source inaccessible (passage lu par Dot et **[transmis]**, non lu par SNY) | Lecture du passage par Adrien (`AUDIT…:257`). Aucun contrôle interne utile tant que l'extrait n'est pas lu. |
| **Saint-Benoît (6e)** | 09/12 · l.597 : texte du maire du 6e, mis à jour le 07/12 ; nature de l'enquête inconnue ; « ne pas publier sur cette seule source ». **Remontée ouverte.** | Absent de tous les fichiers. **Absent des RM-20261215.** | **non établi** | `discovery_signaux` (`'%Saint-Beno%'` ou `'%6e%'`, depuis le 01/06). Aucun script existant. À ajouter au registre des remontées (`remontees.mjs ajouter`). |
| **Réserve Paris 18e** | 14/12 · l.659 : déclaration du parquet du 11/12 sur une maternelle du 18e ; le rapprochement avec Lamarck est plausible. | La fiche 0153 écrit l'attribution nominative au parquet. BFMTV titre « une école maternelle du nord de Paris » (`cases.json`). RM-05. | Rattachement insuffisamment établi | Voir Lamarck : relire la source d'origine. |
| **FR-2026-0004 Vigée-Lebrun (15e)** | Non citée par Dot. | Voir §B. | Validé mais non publié | Statut des GO `87a90d03` et `a2e36cea` → [ED] (`REMISE_A_NIVEAU_MAINTENANCE_28_11.md:296`). |

Remontées Dot Paris **antérieures et toujours ouvertes**, sans entrée RM :
- l.509 : Figaro 04/12 (Saint-Dominique) ;
- l.597 : Saint-Benoît ;
- l.564 et l.682 : 36 contrôles lancés contre 35 menés. C'est déjà nuancé au hub Paris, `paris.json:204` : seulement traité, sans RM ;
- l.681 : motion FCPE. Présente au hub (`paris.json:116-123`) mais `a_verifier` (`ARBITRAGES_PR218_15_12.md:121`).

Les Petits Parisiens (l.652, 13/12) sont au hub (`paris.json`, acteur sans lien) : remontée traitée.

---

## B. FR-2026-0004 (HOLD) : constat, sans levée

| Rubrique | Contenu |
|---|---|
| Motif initial | `data/publication-holds.json:18-30` : « CASE_GRANULARITY_REVIEW ». Les sources de la fiche décrivent trois hommes interpellés en mars 2026 ; l'article de septembre décrit un seul homme condamné, pour des faits de 2022 à 2024. Rien ne permet de vérifier qu'il s'agit du même auteur : les deux sources d'origine sont inaccessibles. La ligne agrège peut-être plusieurs procédures. Posé le **21/09/2026** par Live Loop #1. Levée prévue : « décision humaine sur la granularité ». Périmètre : les 6 surfaces. Référence citée : `docs/industrialisation/LIVE_LOOP_1.md §6`, **absente de ce worktree**. |
| État public réel | **Gel**, pas retrait (`project-public.mjs:263-273`). Le point de carte reste, avec « enquête », « plusieurs enfants » et les sources Le Parisien et CNEWS du 20/03. Pourtant, CNEWS avait été jugée « contamination » et retirée de la fiche (`RATTACHEMENT_SOURCES_1.md:36`) : le gel la maintient sur la carte. Aucune fiche approuvée. L'événement `deefe35b` (condamnation du 15/09, franceinfo), « l'état global de la fiche reste inchangé », figure dans `data/evenements.json:35-47`. Son rendu sur une page n'est pas vérifié ici. |
| Décisions préparées | `REMISE_A_NIVEAU_MAINTENANCE_28_11.md:295-302` : A (recentrer sur l'animateur de Vigée-Lebrun, recommandée sous réserve), B (scinder en deux affaires), C (statu quo). Rappelé inchangé dans `REVUE_GLOBALE_STOCK_2.md:147,176` et `CLOTURE_LOT_01_11.md:24`. |
| Éléments nouveaux depuis le 28/11 | **Aucun.** Aucune source de la fenêtre 01/11–14/12 ne concerne Vigée-Lebrun (audit, ligne A5 « non relu »). Le passage **[transmis]** du Monde ne la cite pas. Le Parisien du 20/03 reste inaccessible (403). La levée ne dépend donc d'aucune preuve nouvelle : c'est un **arbitrage de périmètre** en attente depuis **85 jours**. |
| Preuves actuelles | franceinfo et RFI du 15/09 nomment « un ancien animateur de l'école Vigée-Lebrun » : condamnation en première instance ; suspendu puis licencié selon franceinfo. CNEWS du 20/03 ne nomme pas l'école : le lien avec Vigée-Lebrun est une **déduction** (`REMISE…:298-299`). Le caractère définitif n'est pas documenté. |
| Projection proposée (option A, si Adrien la retient) | Carte : « Condamné », sans « non définitif » (règle de finalité, `REMISE…:300`). Sources : franceinfo et RFI du 15/09 ; CNEWS retirée. Résumé : « Selon franceinfo et RFI (15 septembre 2026), un ancien animateur de l'école Vigée-Lebrun a été condamné en première instance par le tribunal correctionnel de Paris pour agressions sexuelles sur plusieurs enfants ; le caractère définitif de la décision n'est pas documenté. » Mention de prudence : le lien avec les interpellations du 20/03 n'est pas établi. Fiche : version « nouvelle » `d55af562c6f69a0b` à reprendre (`STOCK_RELECTURE_1.md:294-300`). |
| Mécanique de levée (pour mémoire) | Décision d'Adrien → entrée `levees` dans `publication-holds.json` (modèle FR-2026-0048, l. 9-14) → GO → `project-public.mjs`. **Non faite ici.** |
| Trou de gouvernance | Ce HOLD n'apparaît **pas** dans `DECISIONS_ATTENDUES` (`scripts/referentiel/registre-source.mjs:228-246`). La section G du rapport du lundi ne le présente donc jamais à Adrien. |

---

## C. Les 7 anomalies de doctrine (audit §4) requalifiées

Codes : `scripts/referentiel/registre-source.mjs`.

| # | Règle (code) | Exemple (état au 15/12) | Impact public | Cause : établie ou hypothèse | Correction proposée |
|---|---|---|---|---|---|
| D1 | `E3-PROCEDURE-JUDICIAIRE` (l. 148) ; `E2-ATTRIBUTION-ET-PORTEE` (l. 160) | 0151, fiche `cbfe9165872341c5` : `situation.decision` = enquête administrative de l'IGVP (meta « Ville de Paris »). La même IGVP figure aussi dans le déroulé, une fois comme fait et une fois comme « Mesure annoncée, sans confirmation ». **Persiste après la régénération du 15/12**, alors que la BPM est entrée au déroulé. | Le lecteur prend une enquête administrative pour l'état de la procédure pénale. | **Hypothèse.** L'événement d'état `enquête` porte la source TF1 (`evenements.json`, FR-2026-0151), qui contient les deux enquêtes ; le composeur retiendrait la phrase « enquête » sans distinguer administratif et pénal. Non vérifié dans le code. | RM-20261215-01 (reprise ciblée, en cours). Ajouter un cas au banc : enquête administrative ≠ situation judiciaire. |
| D2 | `E1` (décision ID-01 / PER-05 « nom ou arrondissement si grande ville », hypothèse portée par `E1-RATTACHEMENT-SANS-ETABLISSEMENT`, l. 29-39) | 0151 et 0153 : commune « Paris ». Point corrigé le 15/12 (C2) ; commune non corrigée. | Avant le 15/12 : point au centre de Paris. Aujourd'hui : « arrondissement inconnu » dans les vues du hub Paris (`scripts/lib/pages-editoriales.mjs:88`). Le 14/12, Lamarck a été bloquée comme doublon de Vandrezanne (`scripts/lib/publication-gates.mjs:60-61`). | **Établie** pour le point : `scripts/lib/geocoder-commune.mjs:14-23` ne reconnaît que « Paris NNe », donc « Paris » seul donne le centre de la commune. **Hypothèse** pour l'origine : aucune garde à la création ou à la publication n'exige l'arrondissement ; PER-05 n'est appliqué qu'au rattachement (`scripts/lib/etat-affaire.mjs:292-296`). | RM-03 et 04 (migration de commune, GO). Garde : commune « Paris / Lyon / Marseille » sans arrondissement → REVIEW avant publication. |
| D3 | `E4-REALISATION-D-UNE-ANNONCE` (l. 75) | 0005, événement `75f344cd` « contrôle ou inspection annoncé » (Figaro 06/11). Selon franceinfo du 14/11 (lu), la restitution a eu lieu début novembre. **[transmis]** : saisie le 30/01, rapport en septembre. | Une inspection réalisée et restituée est présentée comme seulement annoncée. | **Établie** : la source de réalisation (franceinfo 14/11) était absente du dépôt (`fiches-sources-extra.json` ne l'ajoute que maintenant, non commité). `realiseUneAnnonce()` ne pouvait donc pas se déclencher. Pourquoi la veille ne l'a pas captée : non établi. | RM-07. Dates du 30/01 et de septembre seulement après lecture du Monde par Adrien. |
| D4 | `E2-ATTRIBUTION-ET-PORTEE` | Événements Paris sans source : 4 sur 21 (0151 suspension ; 0153 suspension et enquête ; POC-09). État sans source : 0153, seule affaire Paris dans ce cas (1 sur 8 avec un état). | Faits de carte ou d'état sans source citée. Le dossier servi de 0153, lui, attribue la plupart des étapes. | **Hypothèse** : les événements du parcours RAPPROCHER ET PUBLIER du 14/12 (`scripts/lib/rapprocher-publier.mjs:4`) ne rattachent pas l'article à l'événement. Non vérifié. | RM-05 (source d'état par migration). Contrôle QA : aucun événement projeté avec `source: null`. |
| D5 | `F1-DESTINATIONS` (l. 154) | 0151 : événement « commission indépendante » daté du 16/10, de portée Ville (source Stéphane Larue, 08/12). | Le lecteur peut croire à une commission propre à l'école. | **Hypothèse** : la destination suit l'affaire de l'article source, pas la portée de la mesure. Plusieurs matières de `evenements.json` portent `portee: "établissement"` même pour des propos de portée Ville. | **Absent des RM-20261215** : à ajouter. Requalifier en portée territoire et destination hub Paris. |
| D6 | `E3-PROCEDURE-JUDICIAIRE` ; `E3-PRECISION-DES-DATES` (l. 70) | 0005 servie : titre « Mise en examen », texte = remise en liberté du 24/11 (Actu.fr) ; `inconnues` : « mise en examen : 22 mai 2026 / 24 novembre 2026 ». | Fausse divergence de date ; une mesure de sûreté est présentée comme la situation de la procédure. | **Hypothèse** : la phrase d'Actu.fr « sept mois après sa mise en examen… le mardi 24 novembre » est lue comme datant la mise en examen. Le texte servi le montre ; le mécanisme n'est pas vérifié. | Contrôle à ajouter à la reprise RM-06/07. Cas de banc : « X mois après sa mise en examen » ne date pas l'acte. |
| D7 | `T4-MOTIF-EXPLIQUE` (l. 125, traçabilité) | `data/maintenance-report.json` : `generated_at: 2026-09-15`. | Aucun impact public. Risque d'audit : l'audit du matin l'a jugé « inutilisable ». | **Établie** : ce fichier n'est produit que par `scripts/scan-maintenance.mjs:39`, un scanner d'observation de la porte 4 « sans scheduler » (l. 1-20). Ce n'est pas le compte rendu de la Maintenance réelle (`maintenance-cycle.mjs`, Neon). | Marquer le fichier comme obsolète. Pour la Maintenance, renvoyer à [RH] sections B et D (`sny-controle.yml:9,48`). Aucun moteur nouveau. |

**Observation hors liste (même famille que D1 et D4).** 0153 : « Selon le parquet de Paris, la BPM enquête… à l'école maternelle Lamarck ». La source citée est NR ; le titre de BFMTV dit « une école maternelle du nord de Paris ». Risque d'attribution nominative au parquet (Dot l.659). Couvert par RM-05.

---

## D. Couverture documentaire par affaire et par article

Légende des colonnes :
- **Détection** : présence de l'URL dans les fichiers versionnés du 15/12. La détection par la veille interne est « non établie » partout.
- **Lecture** : accès en session (audit du matin), **[transmis]** ou lu par Dot.
- **Publication** : cases.json, evenements.json ou dossier servi = publique ; `paris.json` = brouillon de hub.

| Affaire | Article pertinent identifié | Détection SNY connue | Lecture et rattachement | Qualification de l'apport | Proposition | Validation | Publication effective |
|---|---|---|---|---|---|---|---|
| 0005 | Figaro 06/11 (R1) | oui (`evenements.json`) | inaccessible ; rattaché | fait (mal qualifié : D3) | — | approuvé (événement) | oui, « annoncée » |
| 0005 | Le Parisien 13/11 (R2) | non (retiré de `paris.json`) | inaccessible ; lu par Dot (l.669) | doublon de R3 | — | — | non |
| 0005 | franceinfo 14/11 (R3) | oui, en cours (`fiches-sources-extra.json`, non commité ; `paris.json`) | lu intégralement ; rattaché | fait nouveau (sommation du 13/11) + correction (D3) | RM-06/07 | non | non (fiche) ; brouillon de hub |
| 0005 | CNEWS 14/11 (R4) | non | 403 | doublon AFP | — | — | non |
| 0005 | Figaro 04/12 (R6 ; Dot l.509) | non | inaccessible | fait nouveau possible | **aucune** (remontée ouverte) | — | non |
| 0005 | Le Monde 12/12 (R7a) | oui (`paris.json`, hub) | **[transmis]** | correction (dates de l'inspection) | RM-07 | non | brouillon de hub seulement |
| 0005 | ICI 04/09 (A1) | non | lu intégralement | source complémentaire (hub) | — | — | non |
| 0151 | Le Parisien 03/12 ; Sud Radio 03/12 (R8 ; Dot l.496) | non | index ; Dot (partie publique) | premier signal (5 jours avant la 1re source de la fiche) | — | — | non |
| 0151 | franceinfo 08/12 (R10) ; ICI 08/12 (R11) | oui, en cours (`fiches-sources-extra.json`, non commité) | lus intégralement ; rattachés | correction (D1, Tolbiac, deux structures) | RM-01/02 | non | non |
| 0151 | TF1 08/12 (R13) ; Figaro 08/12 (R14) | oui (`cases.json`, `isoles.json`) | rattachés | source d'état / fiche | — | fiche `cbfe9165…` | oui |
| 0151 | Le Dauphiné, Femme Actuelle, Stéphane Larue 08/12 | oui (`cases.json`) | rattachés | BPM et commissariat (correctif Dot 10/12, point 2) | — | fiche `cbfe9165…` | oui (15/12) |
| 0151 | franceinfo 13–14/12 (R16) | oui (`cases.json`) | lu intégralement ; rattaché | paroles ; Tolbiac non repris | — | fiche `cbfe9165…` | oui (15/12) |
| 0151 | Le Monde 08/12 (R12) ; RTL 08/12 (R17 ; Dot l.609) ; Le Point 10/12 (R15) | non | inaccessibles ; RTL lu par Dot | redondants ; R15 hors périmètre (E5) | — | — | non |
| 0153 | Figaro 09/12 et 10/12 (R21, R22 ; Dot l.614, l.629) | oui (`cases.json`, `isoles.json`) | inaccessibles en session ; rattachés | fiche | — | `a44f7a48…` | oui (14/12) |
| 0153 | NR, Sud Ouest, Le Dauphiné, BFMTV 10–11/12 (R23 ; Dot l.659) | oui (`cases.json`) | rattachés ; attribution au parquet discutée | état « enquête » | RM-05 | `a44f7a48…` | oui |
| 0153 | franceinfo 10/12 (R24) | URL non ; **apports oui** (C4) | lu intégralement ; rattachement par l'arrondissement et les dates | source lisible de remplacement | RM-04/05 la citent | — | apports oui, URL non |
| 0153 | Le Parisien 09/12 (R20 ; Dot l.614) | non | index | Rattachement insuffisamment établi (deux maternelles) | — | — | non |
| 0008 | Le Monde 12/12 (R7b ; Dot l.671) | oui (`paris.json`, pour d'autres acteurs) | **[transmis]** / Dot | retour sur l'application des mesures | RM-08 | non | non |
| 0012 | franceinfo 09/11 (R26) | oui | lu intégralement ; rattaché | appel | — | approuvé | oui |
| 0004 | franceinfo / RFI 15/09 (A5) | oui (`evenements.json`) | rattaché | condamnation | GO `87a90d03`, `a2e36cea` | événement validé | **non (HOLD)** |
| Sarrette | Figaro 10/12 (R18) ; Le Parisien 10/12 (R19) ; Dot l.630, l.675 | non | index ; Dot (partie publique) | Discovery | RM-10 (`recue`) | — | non |
| Gutenberg | Le Monde 12/12 (R7c ; Dot l.676) ; X 17/06 (A4, signal) | non | **[transmis]** | Discovery, rattachement à établir | RM-10 | — | non |
| Alleray | franceinfo 19/10 (A2) | non | lu intégralement | Discovery | RM-10 | — | non |
| Grands Champs, second dossier | Le Parisien 25/09 (A3) | non | index | Discovery (affaire sœur) | RM-09 | — | non |
| Saint-Benoît | page de la mairie du 6e, 07/12 (Dot l.597) | non | lu par Dot | Discovery, nature inconnue | **aucune** | — | non |
| Hub Paris | Le Parisien 04/12 (36 contrôles, plateforme ; Dot l.564) ; motion FCPE 28/11 (Dot l.417, l.510, l.681) | oui (`paris.json:204`, `:408`, `:116-123`) | **[transmis]** ; FCPE `a_verifier` | contexte Ville | — | non (brouillon) | brouillon de hub |

### Métriques calculables depuis le dépôt (15/12)

Calcul local sur `data/*.json`, sans base.

| Métrique | Valeur |
|---|---|
| Affaires Paris (cases.json) | 24 |
| Fiches approuvées | 22 / 24 (sans fiche : 0004 sous HOLD, 0016 en carte seule) |
| Affaires dont la dernière source date de plus de 6 mois (avant le 15/06/2026) | 12 / 24 (0002, 0004, 0008, 0016, 0023, PARIS-004, -006, -007, POC-04, -06, -07, -08) |
| Affaires avec une source datée dans la fenêtre 01/11–14/12 | 4 / 24 (0005, 0012, 0151, 0153) : 15 sources sur 94 |
| Commune sans arrondissement | 2 (0151, 0153) |
| Événements Paris projetés sans source | 4 / 21 |
| État projeté sans source | 1 / 8 (0153) |
| Lignes de la matrice de l'audit avec une URL complète (28) : présence dans `data/` | 8 publiées (cases, evenements, isoles : R1, R13, R14, R16, R21, R22, R26, A5) ; 3 en cours dans `fiches-sources-extra.json`, non commité (R3, R10, R11) ; 1 au brouillon du hub seulement (R7a) ; **16 absentes** (R2, R4, R6, R8, R12, R15, R17–R20, R24, R27, A1–A4) |
| Remontées Dot Paris (03–14/12) | 12 sujets distincts au registre Dot ; 11 RM-20261215 en cours, non commitées ; 4 sujets ouverts sans RM (l.509, l.597, l.564/682, l.681) |
| Délai entre remontée Dot et publication | 0151 : première remontée le 04/12 (l.496) ; Dot la constate publiée le 10/12 (l.609). 0153 : remontée le 10/12 (l.614) ; publiée le 14/12 (commit `756ffe6`) |

### Données non accessibles (et ce qu'il faudrait)

| Donnée | Pourquoi elle manque | Moyen (lecture seule) |
|---|---|---|
| Détection par la veille (signal vu, écarté, motif) | Table `discovery_signaux`, non versionnée | SELECT ad hoc par établissement et par fenêtre (aucun script existant) |
| Propositions de nouvelles affaires et de maintenance, décisions, application | `new_case_proposals`, `state_proposals`, `telegram_envois` | [ED] `--json` (envoyées) + [RE] (écartées non envoyées) |
| Flux et stock hebdomadaires, motifs de non-publication, GO non appliqués | Résumé du job CI, non versionné | [RH] `--depuis-ci` |
| État de lecture des sources en base | Table `sources` / `articles` | Aucun script dédié repéré |
| Journal des requêtes de veille | Non versionné | Aucun script existant |

### Reporting de gouvernance existant que ce tableau alimenterait

`scripts/referentiel/rapport-hebdo.mjs` : rapport éditorial hebdomadaire, sections A à H. Exécuté chaque lundi à 6 h 30 (`.github/workflows/sny-controle.yml:9`, `| tee -a "$GITHUB_STEP_SUMMARY"`, l. 48). Format : Markdown, avec les mesures brutes JSON entre `MESURES:DEBUT` et `MESURES:FIN`. Option `--html` : cockpit local.

| Colonne du tableau D | Section et champs du rapport du lundi |
|---|---|
| Détection SNY connue | **B. Entonnoir** : `flux.<type>.detectees` (+ `ids`) |
| Lecture et rattachement | **B** `qualifiees` / `ecartees` ; **C. Motifs de non-publication** |
| Proposition | **B** `proposees` ; **G** ligne 0 « propositions sans suite > 14 j » |
| Validation | **B** `approuvees` ; **D. GO** : `en_attente`, `ids_en_attente`, `echoues` |
| Publication effective | **B** `publiees` / `verifiees` |
| Remontées Dot | **F. Amélioration continue** : lit `docs/referentiel/REMONTEES.md` (`total`, `ouvertes`, `parStatut`, `parRegle`). RM-20261215-01 à 11 y entreront une fois commitées. |
| HOLD 0004 | **G. Décisions attendues** : ajouter une entrée à `DECISIONS_ATTENDUES` (donnée, pas un moteur) |

**Limite.** La section B compte par type de flux et par semaine, sans filtre par territoire ni par article. Le tableau par affaire reste une annexe d'audit. Seuls les identifiants d'affaires y sont rapprochables, via la colonne `ids`, qui en affiche 5 au plus.

---

## E. Comptes sociaux des acteurs parisiens : registre Dot et dépôt

| Acteur | Dot v36 : compte, plateforme et niveau de vérification | Dépôt (brouillons, liste de veille) | Divergence |
|---|---|---|---|
| **Innocence en Danger** | IG **@innocenceendanger** (l.634, 11/12). Compte « identifié dans son rapport » d'activité 2023 (p. 8). « Pas de flux Instagram ni de DM vérifiés. » Score 78/100. Aucun Facebook. | IG **@innocenceendangerofficial** et FB **facebook.com/ied.fr** (`paris.json:865-872`). « Liens sur innocenceendanger.org — CONFIRMÉ » (`LOT_GROWTH_PARENTS_PARIS_14_12.md:44,73`, qui écrit « Registre corrigé »). Liste de veille : site seulement (`associations-watchlist.json:222-257`). | **OUI, sur l'identifiant Instagram.** Le registre Dot v36 n'a pas été corrigé : l.634 garde @innocenceendanger. Preuves d'âge différent : rapport 2023 pour Dot, site actuel pour SNY. Il peut s'agir de deux comptes, ou d'un ancien identifiant. Vérifier depuis le pied de page du site, puis aligner le registre Dot. Le FB « ied.france » vient du brief, pas de Dot v36. |
| **MeTooEcole** | IG @MeTooEcole (instagram.com/metooecole), FB facebook.com/metooecole, X x.com/MeTooEcole (l.57-62, 23/11). « Identification documentaire, messagerie non vérifiée » (comptes listés sur Change.org). Proposé, non envoyé. | Liste de veille : X, IG et FB « déclarés par le collectif (indiqué à SNY le 23/11) », URL non ouvertes (`associations-watchlist.json:488-508`). IG **lisible** par Business Discovery le 26/11, 230 médias (l. 547-553). `paris.json:746` `a_verifier`. `SOURCES_HUB_PARIS_15_12.md:124` : preuve **moyenne** (pétition, index). | Identifiants concordants. **Divergence interne de niveau** : la liste de veille dit « déclaré par le collectif » et « lu », le brouillon et le lot disent « non confirmé ». Trancher une fois et propager. |
| **SOS Périscolaire** | IG @sosperiscolaire : « Instagram non lu » (l.13, 23/11), puis compte publié par la cofondatrice sur Reddit (l.66-71) : « identification documentaire, messagerie non vérifiée ». **Aucun Facebook.** | IG lu par Business Discovery le 23/11, lisible le 26/11 ; lien avec le site « probable, non démontré » (`associations-watchlist.json:678,687`). `SOURCES…:131` : IG + **FB facebook.com/sosperiscolaire**, preuve **moyenne** (métadonnées du site vues en extrait). `LOT…:76` : « aucun lien depuis le site ». `paris.json:839` `a_verifier`. | **Facebook présent seulement côté SNY**, d'après un extrait de moteur de recherche. **Contradiction interne** entre `SOURCES` (les métadonnées du site lient les comptes) et `LOT` (aucun lien depuis le site). IG concordant. |
| **Les Petits Héros de Saint-Do** | 07/12, l.569 : « aucun compte collectif FB/IG/X publiquement attribuable ». 14/12, l.693 : IG lespetitsherosdesaintdo **fourni par Adrien**, « à rapprocher… sans prétendre en avoir lu les posts ». | `paris.json:796-801` : lien IG **affiché** dans `liens` avec la mention « publications non lues ». `LOT…:77` : NON CONFIRMÉ (rattachement à vérifier). | Pas de divergence d'identifiant. **Risque** : le lien est déjà mis en forme dans un brouillon de hub, alors que Dot (07/12) n'a trouvé aucune attribution publique. Garder hors rendu tant que le rattachement n'est pas prouvé. |
| **FCPE Paris** | Aucun compte social (l.417, l.510, l.681 : motion seulement ; l.585, l.633 : post et commentaire FCPE non vérifiés). | Site fcpe75.org seulement (`paris.json:767-768` ; liste de veille l.260-288). `LOT…:79` : NON TROUVÉ. | Aucune. |
| **Protéger nos enfants** | Réserve généraliste, pas de compte (l.86, l.163). | Nom et site seulement ; exception à valider par Adrien (`LOT…:72,87`). | Aucune. |
| **OSE** | IG **@centre.boriscyrulnik_ose**, attribué par la page de l'OSE ; profil non accessible (l.286). DM **envoyé par Adrien le 27/11** (l.313, l.344). | `paris.json` (acteur OSE) : aucun lien social. `LOT…:79` : « NON TROUVÉ ». | **Oui.** Dot a un compte attribué et un échange en cours ; les brouillons SNY l'ignorent. |
| **Inès de Raguenel** | @inesderag (l.693, 14/12) : « piste », plateforme non précisée. | `LOT…:78` : @inesderag, « le compte existe ; les fiches paris.fr ne lient que la Ville » : NON CONFIRMÉ. Aucun lien dans `paris.json`. | Aucune sur l'identifiant ; non confirmé des deux côtés. |
| **Sabrina Nouri** | @sabrina.nouri.paris (l.693) : piste. | `LOT…:78` : @sabrina.nouri.paris, NON CONFIRMÉ. **`SOURCES…:73` : X x.com/sabrinanouri75**, publication non lue. | **OUI.** Deux identifiants : @sabrina.nouri.paris (Instagram probable) et @sabrinanouri75 (X). Plateformes à préciser, puis à attribuer depuis une source officielle. |
| **Violette Spillebout** | @vspillebout (l.693) ; l.48 : recherche X sans publication lisible. | `LOT…:74` : IG @vspillebout et FB facebook.com/Vspillebout, **CONFIRMÉ** par la fiche de l'Assemblée nationale (PA794486). | Aucune sur l'identifiant ; vérification plus forte côté SNY. |
| Hors liste demandée | Me Louis Cailliez, X @LouisCailliez_ (l.523, conseil de familles de Saint-Dominique et de Volontaires ; proposé, non envoyé) ; @collectifparents75.5et13 (l.600, piste non vérifiée) ; CFTC Ville de Paris (l.545). | Absents du dépôt. | Pour mémoire. |

---

*Aucune fiche, donnée, HOLD ni statut n'a été modifié. Aucun commit, aucun contact.*
