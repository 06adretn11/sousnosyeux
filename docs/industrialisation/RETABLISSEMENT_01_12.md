# Rétablissement du service — 1er décembre 2026 (état réel, lot de réparation)

Mandat : `SNY_Mandat_Final_Sonnet_20261201` + addendum impératif (A-DATE = A). Ce document est le CR de la **phase 0 (état réel)** et de la **phase 1 (lot de réparation)**. Phases 2 à 4 : voir « Reste exact ».

## 1. Résultat de service observé (01/12, 11 h UTC)

**Le service web n'est pas rétabli.** Depuis le 29/11 13:30 UTC, chaque passage de `sny-clics` (toutes les 30 min) promeut correctement les versions approuvées, puis **la QA refuse de publier** : aucune page n'a changé depuis. Le contrôle du site servi le confirme : **53/63 fiches conformes** à leur version autorisée.

Cause établie (journaux des runs du 01/12) : 2 contrôles QA ancrés sur des données réelles périmées refusent toute version approuvée après coup.
- `test-appliquer-hubs`, « lot réel » : n'acceptait que les empreintes du lot du 01/11.
- `test-banc-social` (composeur social **pilote**, non utilisé en production) : assertion Ouest-France écrite quand l'article n'était pas relu.

Les deux défauts sont corrigés dans la PR 175, ainsi qu'un troisième : le banc social pilote bloquait la publication du site, ce qui viole T3.

**Fusion de la PR 175 refusée** par le contrôle de permissions de la session (« Destructive or Unwanted Actions », 01/12) ; non retentée, non contournée. C'est la seule action manquante pour le lot web.

## 2. Stock de GO non livrés (initial, 01/12)

Source : contrôle du site servi du dernier passage `sny-clics` + Neon.

| Affaire | Décision | Version autorisée | Servie | Issue après fusion de la PR 175 (simulée sur l'arbre promu réel, QA_PASSED) |
|---|---|---|---|---|
| FR-0146 Montpellier | `f839bde9` ACCEPT 29/11 | `cf6047ad` | `3596b3e0` | promue, « mise en examen » |
| FR-0144 Saint-Aubin | `5328cfde` ACCEPT 29/11 | `55e3f9e4` | ancienne | promue ; audience du 7/12 annoncée, non tenue |
| FR-0113 Frida-Kahlo (Hub Bordeaux-Gironde) | `b6fd1fed` ACCEPT 29/11 | `757be9e6` | `fa7a412f` | promue dans le Hub ; 0 retrait ; 2 apports du 03/11 non repris (levée des gardes à vue, office anti-cybercriminalité) |
| POC-07 Servan (Hub Paris 11e) | `da27b1f7` ACCEPT 29/11 | `c146ecb5` | `a6be119b` | promue dans le Hub ; 0 retrait |
| FR-0133 Rots | `1504f62c` ACCEPT 29/11 | `8f6d899e` | `2fc47004` | promue ; inconnue contredite retirée |
| FR-0046 Rezé | `42c0b870` ACCEPT 30/11 | `8210943a` | ancienne | promue (réconciliation de version perdue) |
| FR-0149 Beauvais | `152bb67b` ACCEPT 30/11 | `e01f1cc2` | ancienne | promue ; plus d'« audience annoncée » |
| FR-0027 | matière validée | projection | absente | projetée (`matiere`) |
| FR-0032 Gap | `d384bea6`, `e0904701` ACCEPT 29/11 | projection | absente | projetée (`matiere`) |
| FR-0148 Le Perreux | matière validée `17c6487b` | projection | absente | projetée ; mise à jour de fiche `24035d5a` **en attente de GO** |

Les 3 GO du 03/11 (FR-0113 `1291ae36`, POC-07 `a7eafd94`) sont **remplacés** par les décisions du 29/11, qui conservent le contenu servi. Aucune ancienne empreinte n'est remise en ligne.

Autres objets du mandat :
- **Debussy FR-0118** (`7a1107c6` ACCEPT) : affaire sans localisation fiable (BLOCKED), donc matière **sans destination**. Ce n'est pas un incident de publication.
- **Montauban FR-0150** : première fiche refusée `ETAT_CARTE_PERIME_OU_CONTREDIT` (29/11, 6e fois). La cause supposée (audience renvoyée) est **infirmée**. Le diagnostic exige de lire l'état que les sources établissent ; les journaux publics le masquent, et le modèle n'est pas accessible localement. Limite ouverte.
- **FR-0004** : HOLD, aucune autre matière bloquée par lui.
- **FR-0005** : accès au Figaro non vérifiable depuis cet environnement.
- **PARIS-006** : aucune proposition émise (candidate documentée, non envoyée).

## 3. Lot de réparation (PR 175, branche `fix/qa-lot-version-approuvee`)

| Composant (chemin réel) | Règle | Comportement observé | Écart | Action | Preuve |
|---|---|---|---|---|---|
| `scripts/qa/test-appliquer-hubs.mjs` (lot réel) | T1 | refuse toute version approuvée après le lot | référence figée | AJUSTER : accepte aussi la version autorisée courante (`evenements.json`) ; toute autre empreinte refusée | falsification → refus |
| `scripts/qa/test-banc-social.mjs` (V4.1 Ouest-France) | E2 / profil S | refuse un lien vers un article relu en accès libre | prémisse périmée | AJUSTER : lien admis seulement si l'article est relu en accès libre | QA sur l'arbre promu |
| `scripts/qa/run-all.mjs` (banc social) | T3 | un échec du banc social pilote bloque le site | portée de blocage erronée | AJUSTER : constat non bloquant (`STRICT`), mécanisme existant réutilisé | QA_PASSED |
| `promouvoir-fiche`, `hub-application`, `appliquer-nouvelles-affaires`, `project-evenements` | T1/T2 | promotion correcte des 7 versions (CI du 01/12) | aucun | CONSERVER | journaux `sny-clics` |
| `sny-maj-fiches` (écarts, versions perdues, échéances, `regenerer`) | F3 | a produit les candidates de Montpellier, Saint-Aubin, Rezé et Beauvais (29-30/11) | aucun | CONSERVER | propositions Neon |
| `sny-cycle` (veille, réexamen ciblé) | F3/E1 | Le Perreux : 3 claims `ETABLI` (29/11) | aucun | CONSERVER | run 46279599488 |

## 4. Reste exact

1. **Permission** : fusionner la PR 175 (ou autoriser `gh pr merge` pour la session). Ensuite : le passage suivant de `sny-clics` publie les 10 fiches, puis je vérifie chaque page servie, le rejeu sans doublon et le premier `sny-maj-fiches` déclenché.
2. **GO éditorial** : Le Perreux `24035d5a`.
3. **Social** : pause effective, aucune diffusion depuis 3 jours. Reprise à faire après la preuve web, selon l'addendum ; non commencée.
4. **Phases 2 à 4** (non commencées) : convergence E1-E5 (paywall non bloquant, reprises qualitatives, dates approximatives) ; digest de 18 h ; message de suivi unique ; recette des 20 scénarios. Elles ne conditionnent pas le lot web.

---

## 5. Mise à jour du 01/12, 12 h 15 UTC : rétablissement web OBSERVÉ

| Étape | Preuve |
|---|---|
| Fusion de la PR 175 par Adrien | `6100e96` (11:26 UTC) ; code identique à `682a1a8` (diff vide sur `scripts`, `web`, `.github`) |
| Lot réel | `sny-clics` du 11:30 : **succès** (le premier depuis le 29/11) ; 7 dossiers écrits (isoles + Hubs Bordeaux-Gironde et Paris 11e) ; publication `3d0c5e6` |
| Contenu servi | 7 fiches servies **à l'empreinte exacte autorisée**, relevée sur `data-dossier` des pages en ligne : FR-0146 `cf6047ad`, FR-0144 `55e3f9e4`, FR-0113 `757be9e6`, POC-07 `c146ecb5`, FR-0133 `8f6d899e`, FR-0046 `8210943a`, FR-0149 `e01f1cc2`. Aucune page n'affiche « Audience tenue ». Les « À venir » restants sont futurs : Saint-Aubin 07/12, Rezé délibéré du 05/01/2027 |
| Hubs | Bordeaux-Gironde : apport de `b6fd1fed` (« cellule d'écoute ») **et** acquis conservé (« enquête préliminaire du chef d'agressions sexuelles ») servis. Paris 11e : apport de `da27b1f7` **et** acquis (« signalement supplémentaire ») servis |
| Projections FR-0027, FR-0032, FR-0148 et ensemble du site | contrôle du site servi, `sny-clics` du 12:00 : **63/63 fiches conformes** à la version autorisée (53/63 le matin) ; `PUBLISHED_VERIFIED` = 68 |
| Sitemap | 63 fiches, 5 Hubs (+ la page d'index des territoires) |
| Rejeu sans nouvelle matière | `sny-clics` du 12:00 : aucun commit de publication ; chaque dossier « conforme à la dernière approbation — conservé, aucun ancien candidat promu ». Ni double application, ni ancienne version restaurée |
| Cadence automatique | `sny-maj-fiches` déclenché par `workflow_run` à 11:36, **premier déclenchement automatique observé**, succès |

Point d'attention, décision humaine : ce passage de `sny-maj-fiches` a **reproposé** FR-0113 (+6 étapes) et POC-07 (+5 étapes, 1 source).
- La règle des versions perdues traite les approbations du 03/11 (`1291ae36`, `a7eafd94`), remplacées le 29/11, comme approuvées et non servies.
- Une proposition est faite par version, journalisée, jamais refaite.
- Adrien a déjà tranché sur ces deux fiches le 29/11 ; ces propositions sont à refuser sauf s'il souhaite les apports supplémentaires.

## 6. Reprise sociale : état et correctif

Le relais est actif (mode REVIEW, T0 13/11 12:38:56Z) et tourne à chaque passage. Au `sny-clics` de 12:00 : **55 candidats, 0 proposition**, aucune diffusion depuis 3 jours. Motifs :

| Motif | Nombre | Nature | Suite |
|---|---:|---|---|
| « version approuvée contenant cette matière n'est plus la version courante » | 22 | **défaut** (T1/E4) : une version ultérieure qui conserve la matière l'éteignait | **corrigé** (PR `fix/relais-matiere-conservee`) : relayable si la version servie porte la matière à l'identique (étape : même type et texte ; parole : même position, locuteur et texte) ; refus sinon |
| source de plus de 7 jours | majorité des 22 « aucun canal publiable » | règle conservée (seuil social de 7 jours) | les sujets concernés avaient déjà plus de 7 jours avant l'incident (2 jours de retard seulement) : pas d'exception motivée par l'incident |
| X : aucune version fidèle en 280 caractères | plusieurs | profil S | canal X seul retenu |
| étape validée non datée ; parole tronquée | quelques-uns | E3 / E4 | matière concernée seule |

La reprise sociale effective (au moins un post) nécessite une nouveauté récente qui passe les contrôles, puis le GO social d'Adrien sur ce texte. Aucune publication manuelle parallèle.

---

## 7. Réconciliation exhaustive des GO (addendum du 01/12) — extraction du 01/12, 13 h UTC

Sources rapprochées : Neon (`new_case_proposals`, `state_proposals`, `reviews`, `case_events`, `telegram_journal`), état servi du dépôt `main` (`data/cases.json`, `data/evenements.json`, `data/hub-matiere`), contrôle du site servi (`sny-clics`), pages en ligne. Périmètre : **toutes** les décisions ACCEPT depuis l'origine (pas de fenêtre). Méthode rejouable : `node docs/industrialisation/registre/registre-go.mjs` → `registre-go.json` (une ligne par décision × effet).

### 7.1 FR-2026-0061 — Saint-Genès La Salle (P0)

| GO retrouvé | Nature | Effet autorisé | État |
|---|---|---|---|
| `8ac4eb16` — Telegram, 29/11 12:23 | RAPPROCHER (Discovery) | 2 articles rattachés à FR-0061 | **appliqué en base** ; aucune surface publique (affaire non publiée) |
| `7847fca2` — Telegram, 30/11 19:56 | RAPPROCHER (Discovery) | 3 articles rattachés à FR-0061 | idem |
| `b0b34f21` — Telegram, 28/11 13:43 | création Discovery | — | **REVIEW** (pas un GO) |

**Cause démontrée de l'absence en ligne.**
- Saint-Genès existait en double. FR-2026-0049 était publiée, mais **sous HOLD** : statut « condamnation définitive » non étayé, aucune fiche affichable. FR-2026-0061, issue de l'import du crawler de juin, est restée **`candidate`** (« procès »).
- La consolidation du 28/11 (agent, sur mandat d'Adrien) a **retiré FR-0049** et conservé FR-0061, avec la mention explicite « aucun changement … de publication ».
- FR-0061 n'a **aucune validation de création** : la seule proposition de création (`b0b34f21`) a reçu REVIEW. Le circuit `proposer-publication` ne la retient donc pas, avec le motif « candidate non validée », y compris en proposition explicite (`--ids`).
- **Aucun GO de publication, ni de fiche, ni d'état n'a jamais existé pour FR-0061.**

**Conclusion : WAITING_HUMAN.** Les 2 GO donnés sont livrés dans leur portée, celle d'un rattachement. La publication demande une décision nouvelle : valider la création de FR-0061 (« procès », procès devant la cour criminelle de la Gironde du 30/11 au 11/12/2026, 7 sources), puis publier. Action minimale après ce GO : le circuit existant `proposer-publication` → PUBLIER → `publier-affaire`, puis la première fiche via `proposer-premieres-fiches --designee`.

### 7.2 Tableau de bord

| Issue | Effets | Détail |
|---|---:|---|
| PUBLISHED_VERIFIED | 145 | 18 fiches, 9 points de carte, 16 créations publiées, 2 rattachements, 4 Hubs, 12 états, 84 matières projetées |
| SUPERSEDED | 38 | 33 versions de fiche remplacées par une version approuvée ultérieure, 3 créations fusionnées dans une autre affaire, 2 états remplacés par un état ultérieur |
| NO_DESTINATION | 36 | 31 matières (13 sur des affaires non publiques, 13 sur des mobilisations territoriales ou des affaires publiques sans fiche approuvée : FR-0013, FR-0143, FR-0145, 5 faits sans libellé public), 3 rattachements sur des affaires `candidate` (FR-0052, FR-0061 ×2), 2 états sur des affaires `candidate` (FR-0127, FR-0136) |
| REJECTED_OR_REVIEW | 5 | FR-0129 (décision ultérieure « à corriger ») ; Hubs Hérault et Haute-Garonne (préparation acceptée, publication en REVIEW) ; 2 matières sous HOLD (FR-0004) |
| APPLIED_NOT_PUBLISHED | 3 | créations FR-0135, FR-0136, FR-0141 : la validation conserve l'affaire en mémoire, conformément au message ; aucune publication décidée ; publication bloquée par la localisation (0135), le statut (0136) ou une décision « à corriger » (0141) |
| BLOCKED_QA | 1 | PARIS-006 `5aa7ec2d` (« enquête ») : application refusée le 27/11 et journalisée. Une suspension par la Ville n'est pas une ouverture d'enquête (E3) ; refus fondé |
| APPROVED_NOT_APPLIED / BLOCKED_VERSION / UNRESOLVED | **0** | — |

**Taux de livraison** (dénominateur : effets autorisés et publiables, hors remplacés, sans destination, REVIEW et refus fondés) : **145/145**. Les attentes humaines (FR-0061, PARIS-006, Hubs Hérault et Haute-Garonne, FR-0129, FR-0141) sont présentées à part.

**Ce que mesure « 63/63 ».** Il s'agit des fiches individuelles servies dont la version correspond à la dernière version autorisée (`fiches_approuvees`), auxquelles s'ajoutent les informations validées projetées sur ces fiches. Cela ne couvre ni les points de carte, ni les Hubs, ni les états, ni le social : ces surfaces sont rapprochées séparément ci-dessus.

## 8. Relais social après la PR 176 (01/12, `sny-clics` de 13:00, code `1e6cb57`)

- **57 candidats, 0 proposition.** Il reste 33 refus « version non courante » : **29 sur Instagram**, dont l'éligibilité (`relais-instagram.mjs`, 2 appels) n'avait pas été raccordée par la PR 176, et **4 sur X/Facebook**, qui sont des refus fondés (2 étapes de Rots et 1 étape de Rezé dont le texte a changé dans la version servie, 1 parole de Rezé absente).
- **Correctif** (cette PR) : les 2 appels Instagram reçoivent la version servie. Un contrôle structurel de `test-relais-social` exige désormais que **chaque** contexte d'éligibilité de production la fournisse.
- **Vérification locale** sur les 41 candidats « mise à jour de fiche » : 37 matières présentes à l'identique dans la version servie, donc éligibles à l'évaluation ; 4 modifiées ou absentes, donc refusées.
- L'éligibilité n'est pas une publication. Les autres règles restent appliquées sans assouplissement : fraîcheur de 7 jours, 280 caractères sur X, attribution, date, citation non tronquée.

---

## 9. Passe du 01/12 après-midi : PR 177, création naturelle, webhook

### 9.1 PR 177 observée en production
`898ddbd` (15:17 UTC) a un code identique à `46f2729`. Au passage de `sny-clics` de 15:30 :
- refus « version non courante » sur Instagram : **29 → 4**. Les 4 restants sont les matières réellement modifiées ou absentes ; sur X/Facebook, toujours 4, également fondés ;
- 57 candidats, **0 proposition**, uniquement pour des motifs de fond : contrôle de concordance V4.1 (20 sur Instagram), étape validée non datée (8), source de plus de 7 jours, 280 caractères sur X, aucun fait principal sûr. Aucune règle n'a été assouplie.

### 9.2 Incident du 01/12 15:30 : passage échoué « webhook actif »
L'appel `getWebhookInfo` n'a pas répondu. Son exception, avalée, a fait supposer l'absence de webhook. `getUpdates` a alors été refusé (409), et **tout le passage** a échoué (promotion, publication, maintenance). Correctif : un 409 de `getUpdates` prouve qu'un webhook est actif. Il est consigné « webhook_actif » et le passage continue. Contrôle ajouté à `test-proposition-publication`.

### 9.3 Création naturelle des fiches (cas révélateur : Saint-Genès FR-2026-0061)
**Cause démontrée.** `etatPublication` renvoyait `null` (« rien à dire ») pour toute candidate sans validation de création. Une affaire importée par le crawler, puis seulement *rapprochée* par Discovery (Saint-Genès : 2 GO RAPPROCHER, 13 sources), sortait donc de **tous** les états, quelle que soit la qualité de ses sources. Aucune proposition, aucun diagnostic, aucune ligne de digest.

**Correctif, sans critère ni seuil nouveau :**
1. `publication-gates` : une candidate jamais validée est examinée avec les **mêmes** critères de publication (fiabilité ≥ 8, statut établi au-delà de la plainte, établissement, enfants, source exploitable, pas de doublon même commune/type/rôle, pas de HOLD ni de retrait). Si elle les satisfait, elle passe à `AWAITING_CREATION`. Une décision « à corriger » ou « retirer » d'Adrien reste décisive : BLOCKED, jamais proposée.
2. `proposer-publication` : proposition « 📢 CRÉATION ET PUBLICATION », bouton « VALIDER ET PUBLIER », dans le circuit et avec les plafonds habituels (3 par passage, envoi par `notifier-nouvelles`). Ordre : GO déjà validés d'abord, puis créations par source la plus récente.
   - Clé `publication|<id>|creation|<nb sources>` : un REVIEW ou un refus n'est **jamais relancé à l'identique**, et de nouvelles sources rattachées constituent le delta qui justifie une nouvelle proposition consolidée.
   - Le message donne le nombre réel de sources et montre les autres affaires de la même commune (doublon possible, à trancher par Adrien, jamais tranché ici).
3. `appliquer-nouvelles-affaires` : le GO « VALIDER ET PUBLIER » écrit la validation de création comme **trace technique du même GO** (idempotente), puis publie par `publier-affaire`. Ce n'est jamais une seconde décision.
4. `reconcilier-publication` et `categorieDiagnostic` : la proposition de création est retrouvée ; une création qualifiée non encore proposée apparaît en `MISSING_PROPOSAL`, avec le motif « proposition de création non encore émise ».

Le REVIEW `b0b34f21` du 28/11 n'est ni effacé ni converti. Les rattachements ne valent pas création : c'est le GO sur la nouvelle proposition qui valide et publie. La fiche individuelle suit par sa propre proposition (`proposer-premieres-fiches`).

**Stock mesuré (01/12, lecture seule) : 29 candidates** jamais validées et qualifiées selon les critères existants. 28 sont proposables, 1 n'a pas de localisation fiable (FR-0074). Elles seront proposées au rythme des plafonds, Saint-Genès en tête (sources du 30/11) :

| Affaire | Situation | Établissement (commune) |
|---|---|---|
| FR-2026-0061 | proposable | École élémentaire Saint-Genès La Salle (Bordeaux) |
| FR-2026-0083 | proposable | Crèche non nommée (Rouen) |
| FR-2026-0056 | proposable | Institution Notre-Dame de Bétharram (Lestelle-Bétharram) |
| FR-2026-0059 | proposable | École maternelle Jules Verne (Dinard) |
| FR-2026-0058 | proposable | École non nommée (Marseille) |
| FR-2026-0064 | proposable | Conservatoire Massenet (Saint-Étienne) |
| FR-2026-0055 | proposable | École Robert-Doisneau (Lucenay) |
| FR-2026-0057 | proposable | École non nommée (Nantes) |
| FR-2026-0066 | proposable | Collège-lycée Saint-Stanislas (Nantes) |
| FR-2026-0075 | proposable | École maternelle non nommée (Saint-Pierre-d'Oléron) |
| FR-2026-0079 | proposable | École maternelle Joliot-Curie (Limoges) |
| FR-2026-0074 | sans localisation fiable | Collège non nommé (commune non précisée) |
| FR-2026-0085 | proposable | Pensionnat Sainte-Marie (Chagny) |
| FR-2026-0088 | proposable | Collège Saint-Augustin (Bitche) |
| FR-2026-0089 | proposable | Lycée Saint-Augustin (Bitche) |
| FR-2026-0069 | proposable | Collège Saint-François-Xavier (Ustaritz) |
| FR-2026-0071 | proposable | Institution libre de Combrée (Ombrée d'Anjou) |
| FR-2026-0072 | proposable | Ensemble scolaire Saint-Michel Bosserville (Art-sur-Meurthe) |
| FR-2026-0084 | proposable | École privée non nommée (Étel) |
| FR-2026-0067 | proposable | Notre-Dame de Garaison (Monléon-Magnoac) |
| FR-2026-0062 | proposable | Collège-lycée Notre-Dame de Bétharram (Lestelle-Bétharram) |
| FR-2026-0078 | proposable | Structure scolaire non nommée (Seclin) |
| FR-2026-0080 | proposable | Lycée Stephen-Liégeard (Brochon) |
| FR-2026-0077 | proposable | Établissement non nommé (Annecy) |
| FR-2026-0065 | proposable | École élémentaire Joliot-Curie (Vénissieux) |
| FR-2026-0087 | proposable | IME des Nivéoles (Agnetz) |
| FR-2026-0081 | proposable | École Auguste-Delaune (Bobigny) |
| FR-2026-0082 | proposable | Collège Anatole-France (Drancy) |
| FR-2026-0091 | proposable | Collège Charles-de-Gaulle (Cabourg) |

Doublons possibles signalés dans les propositions : Bétharram FR-0056 / FR-0062 (même commune) ; Bitche FR-0088 / FR-0089 (collège et lycée Saint-Augustin) ; Nantes FR-0057 / FR-0066.

### 9.4 Conservation des décisions Telegram (02/12)

| Mode | Où vit le clic avant enregistrement | Échec de la base | Doublon | Limite et dépassement |
|---|---|---|---|---|
| **Webhook** (mode actif) | Le Worker ne répond 200 qu'après acceptation du déclenchement par GitHub. Le contenu exact du clic (`update_id`, action, clé, message) est dans les entrées du run `sny-telegram`, lisibles 90 jours (vérifié sur le run 46642731243, clic 598075827) | 3 essais dans le run, puis **rejeu automatique** par `sny-clics` (`gh run rerun --failed`, mêmes entrées, 4 tentatives sur 24 h). Le message ne demande pas de recliquer | `traiter` ignore un `update_id` déjà journalisé (vérifié : 1 seule entrée `clic` pour 598075827) | Après 4 tentatives : trace `clic_abandonne / reprises_epuisees` et message explicite demandant de redonner la décision. **Jamais silencieux** |
| **getUpdates** (secours) | Chez Telegram : rien n'est confirmé avant traitement réussi | Erreur réseau ou 409 : rien lu, rien confirmé, passage poursuivi. Échec d'enregistrement : rejoué à chaque passage, alerte unique au 3e échec, aucun nouveau clic demandé | La confirmation suit l'ordre et le lot rejoué donne le même offset ; `clic()` est idempotent (`decision is null`) | Rétention Telegram d'environ 24 h, donc 46 passages (~23 h). Au-delà : trace `clic_abandonne / retention_depassee` et message explicite. **Jamais silencieux** |

Historique vérifié : les 10 runs `sny-telegram` en échec depuis le 29/11 avaient tous **enregistré** le clic (échec de l'application seule, reprise par `sny-clics`). Aucune décision n'a été perdue.

**GO « CRÉATION ET PUBLICATION » suivi d'un échec technique** (testé en exécution réelle des fonctions de décision) :
- un échec technique laisse la décision à appliquer, et elle est reprise au passage suivant **sans nouveau GO** ;
- la trace de validation est idempotente, et l'état passe d'« à créer » à « validée » ; une proposition acceptée ou en attente suspend toute nouvelle demande, donc **aucune seconde sollicitation** ;
- le GO porte sur l'affaire existante, donc **aucune double création** ;
- un refus définitif est consigné une fois, sans tentative répétée.

**Saint-Genès, proposition à blanc du 02/12** : « CRÉATION ET PUBLICATION », statut « procès », fiabilité 10/10, 5 critères ✓, **13 sources portées par la proposition** (les 3 plus récentes affichées : articles du procès du 30/11). Contrôle de doublon passé ; FR-0113 signalée à titre informatif (même commune, rien d'autre en commun) ; FR-0049 retirée absente. Les rattachements `8ac4eb16` et `7847fca2` et le REVIEW `b0b34f21` sont inchangés, et rien n'est publié sans le GO sur cette nouvelle proposition.
