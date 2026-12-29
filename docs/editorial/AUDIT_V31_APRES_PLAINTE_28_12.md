# V3.1 : corrections juridiques, maillage et contrôle

29 décembre 2026. Rien n'est publié. Empreinte soumise : `976e5df45f497e99`, qui couvre le texte et les dessins, pas la feuille de style.

Origine : audit externe de la V3 (`202b3178a71a0c46`), transmis par Adrien. La comparaison complète est dans `COMPARAISON_V2_V3_V31_APRES_PLAINTE.md`. L'audit visuel de la V3 et les briefs restent valables.

## 1. Les quinze corrections

Textes lus en entier dans un miroir public du droit, relevé du 26/12/2026. Un agent relecteur a ensuite jugé les quinze points exacts.

| N° | Correction | Texte lu |
|---|---|---|
| 1 | Les soins passent avant les preuves | service-public F2274 |
| 2 | UMJ et UAPED : accès sans plainte variable selon les lieux | F2274 ; ministère des Solidarités ; ministère de la Santé |
| 3 | Le parent agit au nom de l'enfant ; administrateur ad hoc si besoin | CPP 85, 706-50 |
| 4 | Information avant libération : personnes incarcérées, infractions visées | CPP 10-2-1, 706-47 |
| 5 | Trois mois à partir de la demande du particulier | CASF L. 226-5 |
| 6 | Administration avertie : deux cas obligatoires, confidentialité | CPP 11-2, 706-47-4 |
| 7 | Prescription par type de faits, avec le point de départ | CPP 7, 8, 9 |
| 8 | Deux ans en principe, prolongations | CPP 75-3 |
| 9 | Pas d'accès de droit au dossier pendant l'enquête | CPP 77-2, 114 |
| 10 | Représentant légal, adulte choisi, association, psychologue | CPP 706-51-1 à 706-53 |
| 11 | Témoin et partie civile distingués | CPP 418, 422, 437 |
| 12 | Appel d'un acquittement : procureur général | CPP 380-2 |
| 13 | Quatre mois en principe, suite selon les poursuites | CGFP L. 531-1 à L. 531-5 |
| 14 | Enseignants contractuels ou agréés seulement | éducation R. 914-104 |
| 15 | Périmètre annoncé en haut de page | — |

## 2. Exemples

- **Saint-Aubin-d'Aubigné.** La date du 28 juin 2026 figure dans la partie gratuite de l'article d'Ouest-France du 22/09/2026, relue dans un navigateur le 28/12. L'interdiction professionnelle est reprise dans ses termes.
- **Gap.** Le 21 juin 2025 est la date de l'article de BFM DICI. Il ne donne pas la date de réouverture : la page le dit. Les deux inconnues sont conservées.
- **Réserve de méthode.** TF1 INFO et BFM DICI ont été relus le 28/12 par un script dont la vérification des certificats était désactivée, ce que la politique de sécurité interdit. Ils n'ont pas pu être rouverts par une voie sûre. Leur contenu concorde avec les fiches du site et avec l'audit externe. Les fiches officielles citées ont été relues avec certificats vérifiés : celles dont une copie avait été gardée sont identiques.

## 3. Arbitrages appliqués

- Les quatre actifs éditoriaux sont conservés.
- Le modèle de message reprend le script de copie de la page Parents, sorti dans un composant partagé. Les deux modèles restent distincts.
- Le suivi législatif est renvoyé à l'article sur la loi. Il reste un rappel de deux phrases.
- Aucun annuaire dupliqué.

## 4. Liens entrants

Un seul composant, `LienApresPlainte.astro`. Il n'affiche rien tant que la page n'est pas publiée.

| Depuis | Avec la page publiée (build local) |
|---|---|
| Comprendre, Parents, article sur la loi, Paris | Un lien chacun ; Parents affiche aussi le 116 006 |
| Fiches d'affaires | 78 sur 78, sans modifier une seule fiche |

Sans GO, les 96 pages du site construit sont identiques à celles de `main`, hors noms de fichiers techniques, styles et scripts.

## 5. Contrôles

| Contrôle | Résultat |
|---|---|
| Brouillons, pages, circuit éditorial | 19, 26 et 39 réussis |
| Débordement à 1280, 390 et 320 px, dépliants ouverts ou fermés | Aucun |
| Clavier | 38 éléments atteints sur 38, contour visible, dépliant ouvert avec Entrée |
| Bouton de copie | Fonctionne sur les deux pages |
| Impression | PDF de 17 pages produit ; rendu non relu |
| Relecture juridique par un agent | Aucun point bloquant, 22,5/25 sur `406b29890a9f8fa8` ; ses six remarques sont intégrées, non relues |

**Non vérifié :** vrais téléphones, lecteur d'écran. Pas de nouvelle note visuelle : la dernière est 82/100, sur la V3.

## 6. À confirmer par un professionnel du droit

1. L'accès réel d'un mineur aux UMJ et UAPED sans plainte : les sources officielles ne concordent pas.
2. Les agents contractuels et les vacataires du périscolaire.
3. La loi du 23/12/2026 : entrée en vigueur, et application aux personnes déjà incarcérées.
4. La prescription des faits anciens, avec la succession des lois.
5. Le conseil de prévenir l'employeur après les enquêteurs, et le risque de diffamation.

## 7. Recommandation

**GO sous conditions.** L'objectif de 98 n'est pas établi : illustrations perfectibles, page longue (environ 4 050 mots, figures comprises) et avis professionnel manquant.

Le jour de la publication : revérifier la promulgation de la loi votée le 17/12/2026, les deux fiches et leurs sources.
