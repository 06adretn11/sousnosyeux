# Dossiers éditoriaux — ce qui reste à valider (05/12/2026)

PR 196 (code + rédactions) et PR 195 (règle E1 du référentiel). Rien n'est publié tant que les GO ci-dessous ne sont pas donnés.

## 1. GO des deux dossiers

Relecture : `npm run build:drafts` (dossier `web/`), puis `/brouillons/territoires/dossier-paris-11e/` et `/brouillons/territoires/dossier-paris-7e-15e/`.

Le GO consiste à passer `dossier_editorial.statut` de `a_valider` à `publie` dans le fichier concerné, par un commit sur la branche :

| Dossier | Fichier | Condition préalable |
|---|---|---|
| Saint-Dominique (7e) et Volontaires (15e) | `data/hub-matiere/paris-7e-15e.json` | aucune. Nouvelle URL : `/territoires/paris-7e-15e/` |
| Violences dans le périscolaire parisien | `data/hub-matiere/paris-11e.json` | fiche du Lagon des Ours approuvée (§2). Sinon le build échoue volontairement, pour éviter que la matière de cette affaire disparaisse du site |

Après GO, le dossier Paris remplace la page actuelle `/territoires/paris-11e/` (URL conservée).

## 2. Fiche FR-2026-0016 — crèche Le Lagon des Ours (hors périmètre du dossier Paris)

Aujourd'hui, l'affaire n'est lisible en détail que sur la page Paris 11e. Il faut l'approuver par le circuit habituel :

```
node scripts/proposer-fiche.mjs FR-2026-0016 --ecrire
node scripts/telegram-v0.mjs nouvelle <8 premiers caractères du proposal_id>
```

À valider (simulation `--simuler`, empreinte `70bc6a5c3ef48f5c`) :

- **État** : plainte.
- **Synthèse** : selon Le Parisien (20 mars 2026), une plainte pour viol et plusieurs signalements visent un éducateur de jeunes enfants de la crèche, rattachée à l'association ABC Puériculture.
- **Déroulé** : 3 étapes datées et sourcées.
- **Inconnues** : 2.
- ⚠ **Lecture partielle** : l'article du Parisien est réservé aux abonnés après le début, ce que la fiche indique déjà. La seconde source en base est Mediapart, qui n'est pas citée.

### Source complémentaire en accès libre (recherche du 07/12) : REVIEW maintenu

**Trouvée et lue en entier** : *Les Pros de la petite enfance*, 24/03/2026, « Violences sexuelles en crèche : une affaire qui interroge les procédures de signalement ». L'article relaie l'enquête Mediapart du 19/03 et le communiqué du SNPPE du 20/03.

Ce que l'article confirme :
- une crèche associative parisienne d'ABC Puériculture ;
- un éducateur de jeunes enfants visé par plusieurs signalements de familles et une plainte ;
- des faits qui se seraient déroulés entre 2023 et 2025 ;
- une mise à pied conservatoire puis un licenciement ;
- une reprise d'activité par l'intérim dans d'autres établissements.

Il rapporte aussi la position de la DGCS : la situation « se situait en amont de toute mise en examen ».

**Limite** : l'article ne nomme ni la crèche ni l'arrondissement. L'identité avec FR-2026-0016 est très probable (même gestionnaire, même métier, signalements de 2023), mais elle n'est pas établie. Fdesouche a été écarté : c'est un agrégateur, pas une source de presse.

| Publiable (Le Parisien, lecture partielle signalée) | Non suffisamment établi |
|---|---|
| Une plainte pour viol et plusieurs signalements visent un éducateur de jeunes enfants de la crèche, rattachée à ABC Puériculture | La date de la plainte |
| Alerte de parents en février 2023, suspension et enquête interne | L'issue de l'enquête interne : Le Parisien parle d'une réintégration, *Les Pros* d'une mise à pied puis d'un licenciement. Les deux sont compatibles dans le temps, mais l'enchaînement n'est pas établi |
| Réunion exceptionnelle des parents en décembre 2025 | L'emploi par intérim : *Les Pros* ne nomme pas la crèche, donc rien ne l'attribue à FR-2026-0016 |
| — | Une suite judiciaire : aucune connue ; au 24/03, aucune mise en examen selon la DGCS |

La fiche en simulation n'est pas modifiée. À trancher par Adrien :
1. Approuver la fiche en l'état (une seule source, lue en partie, ce qui est signalé).
2. Ou attendre une source qui nomme la crèche. Le dossier Paris reste alors bloqué par la garde de build.

## 3. Fiche POC-10 — école Volontaires : mise à jour PRÉPARÉE dans le circuit habituel (non envoyée)

La candidate est dans `data/fiches-generees/POC-10.json` (dossier ignoré par Git), simulée avec `node scripts/proposer-fiche.mjs POC-10 --generee --simuler`. Empreinte proposée `f33b6f3ec7cbfde4` ; version publique `99673d401ef0fb4e`.

La version publique reste en ligne jusqu'à APPROUVER : le message le dit, et la promotion n'écrit `isoles.json` qu'après l'approbation.

- **État inchangé (« plainte »)**. Le passage à « mise en examen » est une décision distincte, à cause de la réserve ci-dessous.
- **Ajout au déroulé** (JDD, 11/10/2026, lu en entier) : « Selon le JDD (11 octobre 2026), un animateur affecté à l'école Volontaires en décembre 2025, après avoir exercé à l'école Saint-Dominique (7e arrondissement), "a ensuite été mis en examen et placé en détention provisoire" ; l'information judiciaire porte sur des faits qui auraient été commis dans les deux écoles. L'article ne dit pas si cette procédure correspond aux trois plaintes rapportées en mars 2026. »
- **Inconnues** :
  - « elles ne disent pas si une enquête est ouverte » devient « Selon le JDD (11 octobre 2026), une information judiciaire est ouverte et un animateur passé par les deux écoles a été mis en examen ; les sources lues ne disent pas explicitement que les trois plaintes rapportées en mars 2026 visent ce même animateur » ;
  - « 2 articles lus » devient « 3 articles lus (ELLE, Le Parisien, Le JDD) ».
- **Réserve** : aucune source lue ne dit explicitement que les trois plaintes de la fiche visent l'animateur déplacé. Le JDD le laisse penser (même école, même période).
- **Envoi** : par le circuit habituel des mises à jour, qui dépose d'abord l'aperçu `docs/industrialisation/fiches-generees/versions/POC-10-f33b6f3ec7cbfde4.md` sur main. Le message affiche « produite automatiquement » : la candidate a en réalité été rédigée avec assistance, à partir de l'article lu.

## 3 bis. Maintenance d'un dossier publié : circuit vérifié (07/12)

**Critère** : la pertinence pour le lien, tranchée par l'humain (`destinations.mjs` → `dossiersAExaminer`). Une proposition est produite pour :
- toute information sur une affaire rattachée (procédure, mesure d'une école, mobilisation, parole d'un avocat ou d'une institution), sauf le témoignage individuel, qui reste à la fiche ;
- toute information de portée territoriale contenue dans la zone du dossier.

Simulation de bout en bout sur données réelles, sans base ni envoi, fichiers restaurés :
1. Message de décision : chacun des 3 cas du mandat produit « proposition de mise à jour du dossier… rien n'est ajouté automatiquement ». Le témoignage va à la fiche seule.
2. Après validation : un rappel unique (`project-evenements`, clé `dossier:<slug>:<id>`), aucune insertion.
3. Préparation dans la section du dossier : visible dans `/brouillons/territoires/dossier-paris-7e-15e/`, absente du build public.
4. Après GO (`statut: publie`, fusion) : présente dans `/territoires/paris-7e-15e/`, et la fiche POC-10 affiche « Dossier lié ».

**Continuité des fiches** : pas d'anomalie dans le circuit. Seule une modification directe de `data/hub-matiere`, hors circuit et avant l'approbation, retire une fiche approuvée : la projection échoue fermé et la fiche devient « NON publique, nouvelle approbation requise ». Point pour le chantier de gouvernance : détecter cette modification directe en QA.

## 4. Vérifications faites pendant cette passe

| Point | Constat | Source |
|---|---|---|
| Plainte des familles du 12/10 | **Annoncée** (« sera déposée lundi »). Aucune source ne confirme le dépôt effectif | JDD, cabinet de l'avocat |
| Plan d'action de la Ville | Couvre le temps scolaire **et** le périscolaire ; ne mentionne pas les crèches | paris.fr (mise à jour du 12/06/2026) |
| Sénat | Mission d'information de la commission de la culture, dotée des prérogatives d'une commission d'enquête. Rapport « Protéger nos enfants : 25 mesures… » ; L'Essentiel lu | senat.fr |
| Le Parisien (10/03) | Non lisible ici (accès refusé) : retiré des dossiers, il reste sur la fiche | — |

## 5. Données SEO disponibles (GSC, run CI `sny-controle` du 05/12, 28 jours au 02/12)

| URL | Impressions | Clics | Position |
|---|---|---|---|
| `/territoires/` | 3 | 0 | 5,3 |
| `/territoires/paris-11e/` | 3 | 0 | 30,7 |
| Autres pages territoriales | absentes des 10 pages listées | — | — |

- Sur le site, 48 des 82 URL du sitemap sont indexées.
- Rapport S49 : `/territoires/paris-11e/` est la page la plus riche du site (7 286 mots, 8 liens entrants).
- Aucune donnée de liens entrants externes n'est disponible.

## 6. Ordre de fusion

1. **PR 195 → `feat/referentiel-editorial`** : documentation seule, sans effet sur `main`.
2. **PR 196 → `main`** : passage aux accès territoriaux neutres et maintenance sans accumulation, sans publier de dossier. Elle ne dépend pas du référentiel, et `main` ne contient aucune doctrine contraire.
3. **PR 194 → `main`** quand ses propres arbitrages seront tranchés. Elle apporte alors le référentiel avec la règle E1 déjà intégrée. Sa CI Cloudflare est en échec : à examiner dans son propre chantier.
4. **GO des dossiers** : d'abord 7e/15e ; Paris après la fiche du Lagon des Ours.
