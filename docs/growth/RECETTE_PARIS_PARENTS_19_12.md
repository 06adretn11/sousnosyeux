# Recette — Hub Paris et page Ressources parents (19/12/2026)

Branche `fix/recette-paris-parents` (depuis origin/main 1fc42f3b). Rien de commité, rien de publié, aucune sollicitation externe.
Rendu contrôlé sur le build local (`npm run build:drafts`, aperçu localhost:4420), sur ordinateur (pane de bureau) et sur mobile (375 × 812).

## Verdict

**Prêt pour la validation finale d'Adrien, à deux réserves près qu'il faut lever avant toute sollicitation large :**
1. **GO-034 et GO-035.** Elles corrigent les arrondissements de FR-2026-0151 et FR-2026-0153, et le nombre d'enfants de FR-2026-0153. Tant qu'elles ne sont pas appliquées, le hub affiche « 2 arrondissements non précisés » et « 10 arrondissements » au lieu de 12.
2. **Les défauts des fiches Vandrezanne et Lamarck** ne sont pas traités dans ce lot (voir §3). Un acteur qui clique depuis le hub tomberait dessus.

## 1. Contributions attribuées aux acteurs : exhaustivité et exactitude

| Acteur | État | Preuve |
|---|---|---|
| SOS Périscolaire | Portrait enrichi, 4 actions datées (30/05, 01/07, 06/07, 18/12), lien « Ses propositions ». Chiffres : 643 signalements dans 76 départements au 18/12, présentés comme données déclaratives | RMC 18/12 (libre), audition Sénat 1/07 |
| MeTooEcole | Présentation, pacte du 12/01/2027, plainte collective (page lue le 19/12, sans date), action Spillebout du 19/11. **Visibilité retirée** (source payante) | metooecole.org, audition Sénat 1/07 |
| Innocence en Danger | Citation « permanent, quasi annuel » rapprochée de l'art. 20-9 (« au minimum une fois par an »), **sans causalité** ; communiqué neutralisé (il n'existe qu'en image) | Public Sénat (libre), Sénat TA n°53 |
| FCPE Paris | Motion, retour dans le thème Formation | fcpe75.org (anti-bot, lien à vérifier à la main) |
| Collectif Saint-Dominique | Propos attribués par « Selon le collectif » ; le compte Instagram reste `a_verifier` | audition Sénat 3/09 |
| OSE | Devenu portrait complet ; « plus de 2 500 appels » au 11/12 (le chiffre de 2 800 a été perdu, voir H6) | Tenoua 11/12 (libre), audition 7/09 |
| Petits Parisiens | **Retiré** (seule source payante) | journal H6 |

**Suivi des propositions (`#suivi`) : 7 thèmes.** Chacun donne la proposition datée et attribuée, puis ses suites, typées (loi adoptée, décision, annonce…) et sourcées, puis « ce qui reste à vérifier ». Une note dit en clair que la proximité dans le temps entre une demande et une décision « ne signifie pas que l'une a causé l'autre ». Les tests interdisent les formulations causales (« grâce à », « a obtenu ») et les verbes « en vigueur » ou « promulguée » : la loi n'est pas promulguée et aucune saisine du Conseil constitutionnel n'a été vue.

**Texte du 17/12 vérifié sur le texte définitif** (Sénat, TA n°53) :
- art. 20-9 : contrôle « au minimum une fois par an » et attestation ;
- art. 20-10 : fichier des interdictions ;
- L.551-3 : identité et fonction des intervenants communiquées aux parents ;
- L.551-2 : sanctions transmises au préfet ;
- sanction pénale de 2 ans et 30 000 € ;
- application au plus tard le 1er septembre 2028, avec une liste d'activités fixée par décret.

## 2. Sources et comptes sociaux

- **Arbitrage H6 appliqué.** Plus aucun lien payant ni « accès partiel » n'est servi sur les deux pages.
  - Une garde dans `scripts/lib/pages-editoriales.mjs` refuse désormais toute source payante sans accès libre établi. Le test l'injecte exprès pour vérifier qu'elle bloque.
  - Substitutions, retraits et pertes d'information sont consignés dans `docs/growth/JOURNAL_H6_19_12.md`. Pertes principales : 2 800 → 2 500 appels, 36 contrôles, plateforme sécurisée, visibilité MeTooEcole, Petits Parisiens.
- **Chiffres DFA retirés** (hors H6) : 15 agents, 4 + 4, 35 EJE, 11 agents. Motif : délibération introuvable.
- **Liens externes : 65 URL uniques testées.**
  - 56 répondent 200.
  - 9 renvoient une page anti-robot : fcpe75 ×2, ose-france ×3 et metooecole ×2 en 503 ; timefrance ×2 en 403. On ne contourne pas ces pages. **Il faut les ouvrir à la main dans un navigateur.**
- **Comptes sociaux :**
  - SNY : comptes de `Social.astro`, vérifiés le 04/12.
  - MeTooEcole : déclarés dans la watchlist.
  - SOS : Instagram corroboré.
  - PNE : Instagram lié depuis son site.
  - IED : comptes inchangés, sans preuve consignée.
  - Saint-Do : Instagram toujours `a_verifier`, donc non servi.

## 3. Cohérence avec les fiches affaires

- La liste est calculée depuis `data/cases.json`, sans copie. Elle se divise en deux groupes : 17 affaires visant un animateur périscolaire et 6 autres affaires (autres rôles et autres structures). Le premier chiffre-clé le dit explicitement.
- **Non conforme tant que GO-034/035 n'est pas appliqué** : 2 affaires apparaissent en « arrondissement non précisé ».
- **Hors lot, toujours ouvert :**
  - fiches Vandrezanne et Lamarck : « Situation judiciaire » mélange l'administratif et le judiciaire, et « Stéphane Larue » est affiché comme nom de média ;
  - la chronologie de Lamarck reste à corriger ;
  - le jalon « 15 octobre rapport adopté » vient de `paris-11e.json` et n'a pas été modifié.

## 4. Lisibilité et intérêt pour les parents

**Page Parents : 3 parcours, accessibles dès le premier écran sur mobile.** Elle fait 10,1 écrans sur mobile et ne déborde pas horizontalement. Les 3 ancres fonctionnent.
- **Préparer un échange** : 5 thèmes de questions, une fiche imprimable (bouton testé, le style d'impression s'applique) et un modèle de mail avec bouton de copie.
- **Parler avec son enfant** : BD de prévention (5–10 ans environ), à proposer à la structure.
- **Vers qui se tourner** : contacts par situation (17/112, 119, Ville de Paris et OSE pour le périscolaire, IED pour le juridique).

**Hub Paris : environ 16,5 écrans sur mobile** (17 en production aujourd'hui). Le contenu a pourtant beaucoup augmenté : il tient grâce aux sections repliables. L'objectif de 8 écrans ou moins fixé par la revue **n'est pas atteint**. Pour y arriver, il faudrait sortir le suivi des propositions et les acteurs dans des pages filles.

## 5. Promesse éditoriale et incitations à suivre SNY

- **Hub :**
  - le chapô pose la question « après les affaires, qu'est-ce qui change ? » ;
  - une ligne « Mis à jour le … » est datée ;
  - le bloc « Depuis la dernière mise à jour » liste 4 faits datés et sourcés ;
  - un encart « Suivre SNY » apparaît en haut et en bas ;
  - un journal des modifications est visible.
- **Page Parents :**
  - un encart « Suivre SNY » apparaît en haut et en bas ;
  - un lien renvoie vers le hub Paris.
- **La raison de s'abonner est claire.** SNY suit dans le temps ce que deviennent les demandes des collectifs. Personne d'autre ne publie ce suivi sourcé.
- **Limite :** cette promesse engage à mettre à jour régulièrement le bloc « Depuis la dernière mise à jour ». S'il n'est pas mis à jour, il se retourne contre la page.

## Tests

- `node scripts/qa/test-pages-editoriales.mjs` : 28 contrôles OK. Ils incluent H6, le suivi des propositions, « aucune perte de matière » et Titon.
- `npm run build:drafts` : 109 pages générées.
- Build par défaut : 91 pages.
- `test-pages-editoriales` : 27 contrôles OK. Le 28e porte sur le rendu des brouillons, absent du build par défaut.
- G10 : PASSED. Son premier échec venait seulement des brouillons laissés par le build de recette.
- QA complète (`run-all.mjs`) : tous les contrôles web et communs passent, sauf G10 avant le build par défaut.
  - Le seul échec restant est « Diffusion sociale — le vrai script en processus ». Cause : `ERR_MODULE_NOT_FOUND`, parce que ce worktree n'a pas de `node_modules` à la racine. C'est l'environnement local, pas ce lot, qui ne touche pas au relais social.
  - La CI fera foi.
