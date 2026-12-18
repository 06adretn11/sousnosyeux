# PR 218 — Réponse aux arbitrages du 15/12/2026

PR non fusionnée. Les deux pages et le dossier restent sous garde brouillon/GO. Rien n'est publié, contacté ou envoyé. Aucune fiche ni aucun état judiciaire n'a été modifié.

Livrables associés :
- `docs/growth/SOURCES_HUB_PARIS_15_12.md` : sources par mesure, par acteur, jalons et extraits ;
- `docs/growth/AUDIT_DOCUMENTAIRE_PARIS_15_12.md` : audit P1, inventaire, matrice, défauts de doctrine.

---

## 1. Architecture et maillage définitifs

Deux objets complémentaires, plus la page Paris 11e conservée :

| Objet | Rôle | Source de la matière |
|---|---|---|
| Hub `/territoires/paris/` | Porte d'entrée Paris : mesures et retours des acteurs, collectifs, débats, ressources, toutes les affaires de Paris intra-muros | `data/pages-editoriales/paris.json` + lecture du dossier + `cases.json` |
| Dossier « Violences dans le périscolaire parisien » `/territoires/paris/periscolaire/` | Récit détaillé : chronologie, réponses institutionnelles, rôles des acteurs, affaires rattachées | `data/hub-matiere/paris-11e.json` → `dossier_editorial` (inchangé) |
| Page Paris 11e `/territoires/paris-11e/` | **Conservée telle quelle** : contenu documentaire, affaires du 11e (dont Lagon FR-2026-0016), liens entrants | inchangée |
| Dossier Saint-Dominique/Volontaires `/territoires/paris-7e-15e/` | Conservé | inchangé |

L'arbitrage du 14/12 (le dossier « remplace » `/territoires/paris-11e/`) est **révisé** : le dossier a désormais sa propre URL et ne remplace plus aucune page.

### Table des URL

| URL actuelle (prod) | URL cible | Contenu | Migration |
|---|---|---|---|
| `/territoires/paris-11e/` | inchangée | Page Paris 11e | Aucune. La page reste servie avant et après le GO du dossier. Lien ajouté vers le hub (si servi). |
| — (dossier en brouillon : `/brouillons/territoires/dossier-paris-11e/`) | `/territoires/paris/periscolaire/` | Dossier périscolaire parisien | Créée au GO du dossier (`statut: 'publie'`). Pas de redirection : l'URL n'a jamais été publique. |
| — | `/territoires/paris/` | Hub transversal | Créée au GO du hub (`paris.json` → `statut: 'publie'`). |
| — | `/ressources/parents/` | Ressources parents | Créée au GO de la page, **indépendant** du hub. |
| `/territoires/paris-7e-15e/` | inchangée | Dossier Saint-Dominique/Volontaires | Aucune. |
| `/affaires/<id>/` (16 fiches du dossier) | inchangées | Fiches | Au GO du dossier, un lien `/territoires/paris/periscolaire/#<id>` s'ajoute. Le lien vers `/territoires/paris-11e/` est conservé. |

### Maillage

- **Hub →** dossier (sous la chronologie et dans « Pages liées »), Paris 11e, 7e/15e, ressources parents, fiches.
- **Dossier →** hub (« Sources et dossiers liés »).
- **Paris 11e →** hub (sous le titre).
- **Index territoires →** dossier.
- **Fiches →** dossier.

Chaque lien n'apparaît que si sa cible est servie : aucun lien public vers une page non publiée.

### Adaptations techniques (sans refonte)

- **URL du dossier.** `cheminDossier(slug)` dans `scripts/lib/qualification-hubs.mjs` est la seule fonction qui calcule l'URL d'un dossier. Elle est utilisée par la fiche, le dossier, l'index, la nouvelle route `web/src/pages/territoires/paris/[dossier].astro` et le message de Maintenance (`destinations.mjs`, PR 196).
- **Garde « orphelines ».** Elle est mutualisée dans `web/src/lib/dossiers.ts`. Elle ne s'applique pas à un dossier qui a sa propre route, puisque la page Paris 11e garde sa matière : aucune affaire ne disparaît.
- **Référentiel unique.** Les réponses institutionnelles sont lues par le hub dans le dossier : il n'en existe qu'une copie, celle que la Maintenance tient à jour.

---

## 2. Hub et dossier : doublons, complémentarités, manques

| Matière | Dossier | Hub (avant, 14/12) | Décision 15/12 |
|---|---|---|---|
| Plan du 14/04/2026 | réponse « décision » | jalon recopié | **Doublon supprimé.** Le hub lit le dossier. |
| Commission Garapon (installation 01/07) | réponse « mise en œuvre » | jalon recopié | **Doublon supprimé.** |
| Rapport du Sénat (25 recommandations) | réponse « recommandation » | jalon recopié | **Doublon supprimé.** |
| Suspensions du 09/06 (132 dont 52) | réponse | — | Lue par le hub. |
| Tableau de bord municipal (16/10), convention citoyenne | — | jalons | Propres au hub. |
| Point d'étape du 04/12 (281 dont 108) | — | jalon, non lu | **Complété** : sourcé par France 3 et ICI, lus intégralement. |
| Projet budgétaire 2026 DFA–DRH 55 | — | jalon, non lu | **Complété** : projet lu, chiffres ajoutés, mention « non voté », à mettre à jour après la séance. |
| Retours des collectifs par mesure | — (le dossier décrit des rôles) | 6 retours sur 8, tous non relus | **Cœur du hub** : 26 retours attribués, dont 16 publiables (§4). |
| Acteurs | rôles, sans chronologie | apports datés | Complémentaires. Test : aucun champ `role` dans le hub. |
| Affaires | rattachées au dossier | toutes les affaires de Paris, calculées | Complémentaires : le hub ne recopie rien, il calcule depuis `cases.json`. |
| Prises de parole d'élus | — | section débats | Propres au hub. Section toujours retirée du rendu public (§4). |

**Manques du dossier** relevés par l'audit (correctifs proposés, non appliqués) :
- les événements du 03/11 et du 13/11 à Saint-Dominique ;
- Vandrezanne et Lamarck, dont l'arrondissement n'est pas renseigné.

Voir l'audit, §3 et §4.

---

## 3. Audit Paris et diagnostic des écarts

Le détail est dans `AUDIT_DOCUMENTAIRE_PARIS_15_12.md`. L'audit a été mené sans accès à la base, sur le dépôt versionné et le web public.

- **Affaires :** 24 à Paris, dont 22 avec une fiche publique.
  - FR-0016 n'existe que sur la carte.
  - FR-0004 est sous HOLD depuis le 21/09, sans décision.
- **Statuts des 29 apports de la fenêtre 01/11–14/12 :**
  - 9 déjà publiés ;
  - 1 détecté et en attente ;
  - 10 non publiés, état interne non mesurable sans export ;
  - 1 rattachement insuffisant ;
  - 8 sources inaccessibles.
- **Défauts de couverture :** 4 pistes hors carte n'apparaissent dans aucun fichier versionné (Sarrette, Gutenberg, Alleray, second dossier Grands Champs). 19 URL sur 31 sont inconnues du dépôt.
- **Défauts dans l'application de la doctrine (7), dont :**
  - FR-0151 : l'enquête administrative est présentée comme une procédure judiciaire ;
  - FR-0151 et FR-0153 : arrondissement absent, point placé au centre de Paris ;
  - FR-0005 : un événement « annoncé » est en réalité réalisé ;
  - FR-0153 : événements sans source.
- **Non mesurable :** le rapprochement avec le registre de Dot v36. Seule la copie du 26/11 est sur le poste. **À fournir par Adrien.**

---

## 4. Enrichissement du hub (`data/pages-editoriales/paris.json`)

Règles appliquées :
- prise de parole attribuée à un acteur nommé ;
- paraphrase, sans extrait entre guillemets tant qu'il n'est pas relu mot à mot ;
- témoignages anonymes et positions syndicales exclus, conformément à CLAUDE.md §3 (SUPAP-FSU et SNADEM-UNSA sont documentés dans les sources mais pas repris) ;
- transcription tierce, index seul ou média d'opinion : marqué `a_verifier`.

| Thème | Retours publiables / total |
|---|---|
| Contrôle des structures | 2 / 4 |
| Contrôles au recrutement | 3 / 4 |
| Badge et trombinoscope | 2 / 3 |
| Information et restitution | 4 / 6 |
| Formation et effectifs | 1 / 2 |
| Signalement et accompagnement | 2 / 4 |
| Prévention et organisation | 0 / 1 |
| Évaluation | 2 / 2 |

- **Nouvelle garde (bloquante).** Un GO du hub est refusé si moins de la moitié des thèmes ont un retour publiable. C'est la traduction de « ne pas considérer le hub comme prêt tant que la colonne des retours reste presque vide ».
- **Valorisation des collectifs.** Petits héros de Saint-Do, SOS Périscolaire, MeTooEcole et Innocence en Danger ont des fiches réécrites avec des apports datés et sourcés.
  - FCPE Paris reste `a_verifier`, sa motion n'ayant pas été lue.
  - Les Petits Parisiens restent `a_verifier` : introuvables.
- **Débats.** Interventions sourcées pour E. Grégoire, A.-C. Boux, I. de Raguenel, S. Nouri et V. Spillebout. La proposition de loi est explicitement distinguée du droit en vigueur. La section reste **hors rendu public** jusqu'à ton arbitrage sur la pluralité et à la confirmation des extraits du 18/11.
- **Nouveaux jalons.** Audition de Saint-Do (03/09), sommation (13/11), Conseil du 18/11 (à confirmer), Carte Pro Enfance (19/11), projet de loi national (09/12, non promulgué), rapport de la MIE au plus tard le 20/12 (à confirmer).
- **Toujours non publiables :**
  - les 36 contrôles ;
  - la « plateforme de restitution » ;
  - les extraits Polyfact ;
  - le chiffre attribué au Monde.

---

## 5. Ressources parents

- **Texte.** « 26 critères, dont quatre que le guide présente comme obligatoires ».
- **Protéger nos enfants.** Nom et site conservés. L'exception (aucun compte social vérifié) est justifiée dans le lot du 14/12.
- **GO indépendant du hub.** Fichier, route et clé distincts (`ressources-parents`). Un test vérifie que chaque page se publie seule.

---

## 6. Lecture manuelle par Adrien (ciblée)

**P1, nécessaire au GO du hub :**
1. Le Monde du 12/12 (URL dans SOURCES §D1) :
   - chiffre et verbe des contrôles ;
   - extraits sur MeTooEcole et Les Petits Parisiens ;
   - pour l'audit : Saint-Dominique, Sarrette/Boulard, Gutenberg.
2. Le Parisien du 04/12 (point d'étape) : « 36 contrôles » (verbe, attribution) et la citation de SOS Périscolaire.
3. Motion FCPE Paris du 28/11 (fcpe75.org) : demandes exactes et réseaux officiels.
4. Vidéo du Conseil de Paris du 18/11 (vers 10 h 04–10 h 13) : réponse d'A.-C. Boux et votes des vœux 34, 23 et 29.
5. Ouest-France du 09/11 : liste des huit collectifs signataires et leurs demandes.
6. Comptes Instagram de SOS Périscolaire, MeTooEcole et Saint-Do : lien officiel depuis le site ou la pétition (titres seulement).

**P2, utile (retours supplémentaires) :**
7. Europe 1 du 08/12 (Raguenel) et du 09/12 (SOS Périscolaire).
8. Le Parisien du 14/12 (parents enquêteurs).
9. Le Figaro du 11/12.

**P3, audit des affaires (AUDIT §6) :**
10. Le Figaro du 04/12.
11. Le Figaro et Le Parisien du 10/12 (Sarrette).
12. Le Parisien du 09/12.
13. Le Parisien du 25/09 (Grands Champs).

---

## 7. Tests et vérifications

Voir la section « Recette du 15/12 » de la description de la PR : résultats QA, continuité du build, simulations de GO, aperçus.

## 8. Décisions qui te reviennent

1. **Débats :** la sélection actuelle (exécutif, Paris Liberté, Nouveau Paris populaire, une députée nationale) te convient-elle pour lever la garde ?
2. **FR-0004 sous HOLD :** une condamnation validée reste invisible depuis le 21/09.
3. **Correctifs FR-0151, 0153 et 0005 (audit §4) :** les passer par le circuit habituel de propositions ? Aucun n'est appliqué automatiquement.
4. **Registre de Dot v36 :** à déposer sur le poste pour le rapprochement.

*Décisions 1, 3 et 4 tranchées par Adrien l'après-midi du 15/12 (voir §9). La décision 2 est restée ouverte.*

---

## 9. Dernière passe du 15/12 (après-midi)

Détail :
- `RECONCILIATION_PARIS_DOT_15_12.md` : registre Dot v36, statuts, FR-0004, anomalies, couverture ;
- `SNY_remontees_2026-12-15_paris.md` : transmission des remontées.

### Hub Paris
- **Débats.** La section est préparée pour publication. Les interventions sont retenues pour leur apport documentaire, sans quota politique. Chacune est typée : déclaration, proposition, décision adoptée, mise en œuvre ou recommandation. Les extraits Polyfact restent hors rendu.
- **Passages transmis** (Le Parisien 04/12, Le Monde 12/12, motion FCPE) :
  - leur provenance est consignée (`lecture: "transmise"`) et signalée en revue, sans jamais les présenter comme une lecture SNY ;
  - les « 36 contrôles lancés » et les « 35 qui auraient été menés » sont présentés séparément, avec la réserve sur les contrôles achevés ;
  - la plateforme de restitution est présentée comme une annonce ;
  - la FCPE n'a qu'une entrée, dans Prévention et organisation.
- **Retours :** 20 publiables sur 24, au moins un dans chacun des 8 thèmes. Le seuil de 50 % est consigné comme garde expérimentale propre au hub Paris.
- **Projection indirecte.** Tant que le dossier périscolaire n'a pas son GO, le hub ne sert jamais ses réponses. Simulation du GO du hub et de la page parents, avec le dossier en brouillon :
  - 0 jalon du dossier dans le hub ;
  - 0 lien vers le dossier ;
  - dossier absent du sitemap ;
  - Paris 11e relie bien le hub ;
  - le menu affiche « Ressources parents ».

### Corrections et pistes, dans le circuit des remontées
Les remontées RM-20261215-01 à 11 sont entrées au registre (`docs/referentiel/REMONTEES.md`).

- **Sources versionnées** dans `data/fiches-sources-extra.json` :
  - FR-0151 : ICI et franceinfo du 08/12 ;
  - FR-0005 : franceinfo du 14/11.

  Aucun effet avant une reprise ciblée (`sny-maj-fiches`) puis le GO Telegram. Les fiches publiques restent inchangées jusque-là.
- **Commune sans arrondissement (FR-0151, FR-0153) :** migration à préparer dans `sny-correction-donnees` (GO-NNN). Les points de carte sont déjà corrigés (PR 219).
- **Lamarck :** l'attribution nominative au parquet est à vérifier (règle E2).
- **Pistes Discovery** (Sarrette, Gutenberg, Alleray, second dossier Grands Champs) : vérification par alias dans la file, puis revue. Aucune fiche créée.
- **FR-0004 :** HOLD maintenu. Aucun élément nouveau depuis le 28/11. Les options A, B et C sont dans `REMISE_A_NIVEAU_MAINTENANCE_28_11.md`. Ce HOLD est absent des décisions attendues du rapport du lundi.

### Lever l'incertitude interne (lecture seule)
- `scripts/etat-decisions.mjs` : propositions Telegram.
- `scripts/rejeu-ecartees.mjs` : propositions écartées par la Maintenance.
- `scripts/referentiel/rapport-hebdo.mjs --depuis-ci` : rapport du lundi, que le tableau de couverture doit alimenter.
- Aucun script existant ne cherche un établissement dans la file Discovery : une requête de lecture ad hoc est à valider par Adrien avant exécution.
