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
