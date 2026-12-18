# Circuit éditorial — recette du 18/12/2026

Branche `feat/circuit-editorial` (depuis `origin/main` d47bf8c4). Mise en œuvre du mandat « Industrialisation du circuit éditorial » sur la base de l’audit du 18/12. L’étude n’est pas refaite : on vérifie les écarts avec main et on apporte ce que l’audit ne pouvait pas voir (journaux, Neon, dépôt Muse).
Aucune notification réelle, aucune publication pendant la recette. Les rendus Telegram sont dans [CIRCUIT_EDITORIAL_SIMULATIONS_18_12.md](CIRCUIT_EDITORIAL_SIMULATIONS_18_12.md).

## 1. Cause des 36 rappels (confirmée)

| Preuve | Constat |
|---|---|
| `telegram_journal` (Neon, lecture seule) | 36 lignes `dossier:paris-11e:<id>`, résultat `dossier_a_examiner`, envoyées le 18/12 à 17:32 UTC. Ce sont les 36 identifiants de l’audit. |
| Run sny-clics **50350133858** (dispatch, 17:30:43Z, SHA 120ab069 = fusion PR #218) | La projection écrit la ligne à 17:32:05Z. Le passage suivant (50353698748, 17:50Z) n’émet rien, car chaque clé n’est envoyée qu’une fois. |
| Commit 32235a03 (17/12) | Il passe le dossier Paris en statut `publie`. `dossiersAExaminer` ne s’ouvre qu’aux dossiers publiés : toute la matière validée depuis octobre devient candidate d’un coup. |
| Rejeu (code de main + Neon réel) | Exactement 36 faits, tous validés entre le 18/10 et le 07/12. C’est donc du stock, pas de la matière nouvelle. |

Cause : à sa mise en service, le rappel brut unitaire (`texteADossier`, un message par fait, sans tri ni bouton) a repris tout le stock du dossier publié.

## 2. Ce qui change

### Lot 1 — flux éditorial des dossiers

- **Instruction au lieu du rappel** : `scripts/lib/instruction-dossier.mjs` (pur) et `instruction-neon.mjs` (branchement).
  - Regroupement : un même locuteur, avec la même citation le même jour, ne compte que pour une position. Un même libellé avec une autre source reste distinct.
  - Chaque groupe reçoit un statut et un motif.
  - Une proposition n’est créée que si la source originale a été relue et la citation retrouvée.
- **Stock traité à part** : `instruction_depuis` est fixé par dossier, à 17:32:05Z pour paris-11e.
  - Un seul rapport consolidé est journalisé par ensemble de faits du stock.
  - Les propositions passent par la file existante, avec un plafond de 3 par passage : pas d’avalanche.
- **Aucune perte, aucun doublon** :
  - `dedup_key = dossier:<slug>:<empreinte du passage>`.
  - Les décisions antérieures sur un fait (VALIDATE / REVIEW / REJECT, ou en attente) sont lues et jamais rouvertes.
- **Mêmes boutons** : VALIDATE / REVIEW / REJECT sur les callbacks `sny:NC`. Le Worker est inchangé.
- **Après VALIDATE**, l’étape `appliquer-editorial.mjs` s’exécute dans sny-clics, après la projection et avant la QA.
  - Elle ajoute le passage exact à sa section.
  - La chaîne existante suit : QA → `--controle-final` → `publier-projection.sh` → build → `verifier-site --dossiers` (lecture de chaque passage dans la page servie) → « Publié et vérifié ».
  - La proposition n’est close (`applied_at`) qu’une fois le passage lu sur main.
- **Gardes** :
  - Une proposition n’est pas envoyée si le dossier n’est plus publié, si le passage y figure déjà ou si sa section a disparu.
  - `appliquer-nouvelles-affaires` ne traite jamais une proposition éditoriale comme une affaire.
  - Une section disparue entre la proposition et le GO produit une alerte unique, sans écriture forcée.

**Contenu et destinations de chaque décision**

| Bouton | Effet | Destination |
|---|---|---|
| VALIDATE (dossier) | Ajoute ce passage, et lui seul (empreinte affichée), à la section nommée. Une section « nouvelle » est créée avec ce seul passage. | `data/hub-matiere/<slug>.json` → page du dossier. Fiches, Hubs et réseaux sociaux inchangés. |
| REVIEW | Rien n’est écrit. La proposition reste en `REVIEW_REQUIRED` et n’est jamais renvoyée à l’identique. | — |
| REJECT | Rien n’est écrit. La proposition est close et n’est pas relancée sans fait nouveau. | — |
| VALIDATE (opportunité) | Rédige un brouillon d’article versionné. | `docs/editorial/brouillons/<sujet>-<empreinte>.md`, sans route, post ni sitemap. |

### Lot 2 — Acteurs de terrain

Même composant (`ActeurTerrain.astro`), même contrat (`validerActeurs`) et même circuit d’enrichissement, avec quatre changements :

- `fusionnerActeurs` : un patch s’ajoute au bloc approuvé au lieu de le remplacer. Rien n’est retiré, aucun point n’est dupliqué et aucune clé de source n’est écrasée. Le patch réel de FR-2026-0048 (25 points) est idempotent.
- `enrichir-fiche --acteurs-memoire` : la matière validée en mémoire (paroles de collectifs, publications d’acteurs) est versée au bloc d’une fiche.
  - Dry run sur POC-05 : 1 acteur, 2 points, version b0d36ead → d6293ae7.
  - Le circuit existant (aperçu, GO) suit.
- `parolesHorsActeurs` : une parole dont toutes les sources sont des documents de l’acteur n’est plus répétée dans « Paroles et réactions ».
- Le titre passe au pluriel quand la fiche compte plusieurs acteurs.

Distinctions conservées :
- document d’acteur (`categorie: document_acteur`) ;
- parole rapportée par la presse (« Selon <média> … Position attribuée … elle n’établit pas un fait ») ;
- fait établi (chronologie de la fiche).

### Lot 3 — Opportunités de création éditoriale

- `scripts/lib/opportunites.mjs` et le CLI `scripts/proposer-opportunites.mjs` exploitent les signaux Muse `POSITION_GENERALE` et `ANNONCE_TRANSVERSALE_A_EXAMINER`, plus `SIGNAL_AFFAIRE_POSSIBLE` et `PISTE_A_QUALIFIER` quand ils ne sont pas rattachés.
- Les signaux sont regroupés par sujet, avec une expression précise (jamais « la loi » seule).
- Une carte exige au moins deux acteurs distincts, chacun avec une identité vérifiée au registre et un post original lu. Un repartage ou un second post du même compte ne compte pas comme une voix supplémentaire.
- VALIDATE produit un brouillon qui porte en tête son empreinte : le GO de publication ne vaudra que pour ce texte.
- **Premier cas, « loi intégrale »** : l’expression n’apparaît dans aucun fichier Muse du 11 au 18/12.
  - La matière réelle porte sur le projet de loi relatif à la protection des enfants, adopté par le Sénat le 17/12 (imprescriptibilité, appel à saisir le Conseil constitutionnel).
  - Comptes concernés : mouv_enfants, arnaud_gallais, enfantbleu_lyon, metooecole, intouchables2027.
  - Résultat : 0 acteur prouvé sur 5. Quatre comptes sont absents du registre ; metooecole y figure mais n’est pas vérifié. Le jeton du dépôt Muse est absent des secrets. **Aucune carte n’est envoyée**, ce qui est le comportement attendu.

## 3. Preuves

| Contrôle | Résultat |
|---|---|
| Instruction sur les 36 faits réels (fixture `scripts/qa/fixtures/dossier-paris-36-faits-18-12.json`, particuliers pseudonymisés) | 34 groupes. Répartition : 3 proposables · 5 déjà dans le dossier · 12 fiche seulement · 2 acteurs de terrain · 11 attribution insuffisante · 2 temporalité à vérifier · 1 trop générique. |
| `project-evenements --diff --instruction-a-blanc` sur Neon réel (SNY_DRY, sans jeton Telegram) | 3 propositions, les 3 sources relues et citations retrouvées. Projection inchangée. Rien écrit. |
| `scripts/qa/test-circuit-editorial.mjs` (nouveau, bloquant) | 33 contrôles OK : positif, rejets, rejeu, double clic, échec transitoire, GO concurrents, section disparue, absence de publication non autorisée, opportunités, acteurs de terrain, vérification du site servi. |
| `run-all.mjs` | **QA_PASSED**. Aucun bloquant web ou commun, porte sociale ouverte. Les constats « corpus réel » (R5 relaxes, R9 doublon 0028/0055) sont non bloquants et identiques sur main. |
| Bout en bout local : 3 passages appliqués → `astro build` → `ecartsDossierPur` sur `web/dist/territoires/paris/periscolaire/index.html` | 0 écart, les 3 passages rendus, la section nouvelle rendue. Contre-épreuve : un passage retiré de la page produit 1 écart. Le fichier de données est restauré à l’identique. |
| Builds public et brouillons (`SNY_DRAFTS=1`) | OK (109 pages en brouillons). |
| Défaut trouvé par le test de rejeu | La clé du rapport de stock incluait les statuts. Un fait proposé, devenu « déjà décidé » au passage suivant, aurait relancé un second rapport. La clé est désormais fondée sur les seuls identifiants. |

## 4. Écarts avec l’audit et la check-list

1. **Rachida Dati (3 reprises regroupées en 1)** : classée « attribution insuffisante », car la qualité extraite (« qui… ») n’est pas une fonction. L’audit la voyait candidate au dossier. Il faut compléter la qualité ou trancher (arbitrage A3).
2. **Propos d’avocats (2 faits)** : classés « fiche seulement » (propos d’avocat sur son dossier). L’audit les jugeait candidats. Même arbitrage.
3. **Muse en CI** : non activé. Le jeton `SNY_MUSE_INBOX_TOKEN` est absent des secrets et le test `test-muse-inbox` exige un GO pour l’activer. Le CLI `proposer-opportunites` est prêt, mais n’est branché sur aucun workflow.
4. **Mesures de production** : les 36 rappels du 18/12 sont exclus de « dossiers sans suite 14 j », pour éviter une fausse alerte au 01/01. Le suivi passe par les propositions `dossier_maj`.
5. Les recettes « clic réel → page servie » ne sont pas jouées en production, puisque la recette n’autorise ni envoi ni publication. La chaîne est couverte par les tests de source du workflow et par la vérification `ecartsDossierPur`.

## 5. Ce qui se passera à la fusion

Au premier passage de sny-clics après la fusion, la projection instruit le stock et journalise **un** rapport (« instruction du stock »). Elle insère 3 propositions, que la file envoie au passage suivant (plafond 3). Rien d’autre n’est envoyé et le dossier en ligne ne change qu’après un VALIDATE.

## 6. Arbitrages pour Adrien (minimum)

- **A1 — Muse en CI** : créer un jeton GitHub à grain fin, en lecture seule sur `sny-muse-inbox`, et l’ajouter comme secret `SNY_MUSE_INBOX_TOKEN`. Puis donner le GO d’activation.
- **A2 — Registre** : vérifier l’identité des comptes (mouv_enfants, arnaud_gallais, enfantbleu_lyon, metooecole, intouchables2027) dans `data/associations-watchlist.json`. Sans cela, aucune carte « loi » n’est possible.
- **A3 — Éditorial** : la parole de Rachida Dati et les propos d’avocats doivent-ils pouvoir entrer au dossier Paris ? Par défaut, ils restent sur les fiches.
