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

## 3. Fiche POC-10 — école Volontaires : actualisation proposée (non appliquée)

La modification de `data/hub-matiere/isoles.json` n'est pas faite : elle changerait l'empreinte de la fiche approuvée et retirerait la page jusqu'à une nouvelle approbation. Elle est à faire par le circuit de mise à jour des fiches.

- **Élément nouveau** : selon le JDD du 11/10/2026 (article lu en entier), l'animateur déplacé de Saint-Dominique vers Volontaires le 15/12/2025 « a ensuite été mis en examen et placé en détention provisoire ». L'information judiciaire porte sur des faits qui auraient été commis dans les deux écoles. Deux familles de Volontaires avaient porté plainte avant février 2026.
- **Actualisation proposée** :
  - état « plainte » → « mise en examen » ;
  - ajout d'une étape au déroulé, avec la source JDD ;
  - remplacement de l'inconnue « elles ne disent pas si une enquête judiciaire est ouverte ».
- **Réserve à trancher** : la fiche rapporte « trois plaintes visant un animateur de Volontaires » (ELLE, Le Parisien, mars 2026). Aucune source lue ne dit explicitement que c'est le même animateur que celui déplacé. Le JDD le laisse fortement penser (même école, même classe, même période).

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
