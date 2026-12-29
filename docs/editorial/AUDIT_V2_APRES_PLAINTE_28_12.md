# Audit et validation : page « Violences sur un enfant : que se passe-t-il après une plainte ou un signalement ? »

28 décembre 2026. Rien n'est publié. Empreinte soumise : `c776cdf6b01df8db`.
Texte : `docs/editorial/brouillons/apres-plainte-violences-enfant.md`. Matrice juridique : `docs/editorial/matrices/apres-plainte-violences-enfant.md`.

## A. Audit de la V1 (`46146f7454c129e7`)

**Erreurs juridiques, toutes corrigées**

| V1 | Droit lu | V2 |
|---|---|---|
| Vingt ans de prescription pour toute agression sexuelle sur mineur | 10 ans après la majorité en général, 20 ans dans certains cas (CPP 8) | Les deux délais sont distingués |
| Les deux ans d'enquête partent de la plainte ou du premier procès-verbal | Ils partent du premier acte visant une personne (CPP 75-3) | Corrigé, et limité à l'enquête préliminaire |
| Trois mois d'attente comptés depuis la plainte | Depuis la plainte ou sa copie adressée au procureur, en recommandé ou contre récépissé (CPP 85) | Corrigé, avec le geste à faire dès le départ |
| Témoin assisté : toujours des indices | Pas toujours (CPP 113-1, 113-2) | Définition refaite |
| Administrateur ad hoc : seulement si un parent est impliqué | Dès que les intérêts du mineur ne sont pas complètement protégés (CPP 706-50) | Corrigé |

**Manques.** Les premiers gestes, les mesures de protection selon l'employeur, l'attente et le classement, le rôle de la partie civile, les mots employés sur les fiches.

**Redondances et singularité.** La V1 suivait surtout l'ordre de la procédure, déjà expliqué par Service-Public.fr. Une citation isolée de SOS Périscolaire n'aidait pas la famille : retirée.

## B. Complémentarité éditoriale

93 pages servies par le site ont été lues le 28/12/2026.

| Contenu existant | Besoin couvert | Chevauchement avec la V1 | Apport inédit possible | Arbitrage |
|---|---|---|---|---|
| `/ressources/parents/` | Prévention, échange avec l'école, contacts | Numéros d'urgence | Que faire après une révélation | Garder deux pages, liens croisés |
| `/articles/loi-protection-des-enfants-2026/` | Ce que la loi votée change | Prescription | Le droit applicable aujourd'hui | Une phrase et un lien |
| `/territoires/paris/` et pages liées | Mesures, chiffres et contacts parisiens | Contacts | Procédure valable partout en France | Lien seulement |
| `/methodologie/` | Règles du site | Statuts | Ce qu'un statut veut dire et ne veut pas dire | Tableau de lecture, lien |
| Fiches d'affaires | Une affaire précise | Étapes | Deux mécanismes montrés par des cas sourcés | Deux exemples courts, liens |

**Pourquoi une URL nouvelle.** Aucune page du site n'explique la procédure nationale ni la protection pendant l'enquête. L'ajouter à `/ressources/parents/` mélangerait la prévention et l'urgence, sur une page déjà longue.

| Section de la V2 | Besoin de la famille | Déjà sur SNY | Valeur propre | Arbitrage |
|---|---|---|---|---|
| Par où commencer | Agir dans les premières heures | Numéros seulement | Cinq gestes, dans l'ordre | Garder |
| Deux parcours | Comprendre pourquoi un adulte est encore là | Non | Justice et protection côte à côte, un cas réel | Garder : cœur de la page |
| Alerte et plainte | Faire recevoir sa plainte | Non | Copie au procureur dès le départ | Garder |
| Enquête et enfant | Savoir comment l'enfant sera entendu | Non | Réponses courtes, limites comprises | Garder |
| Décisions de justice | Comprendre un classement, une relaxe | Statuts sans explication | Ce que la décision ne dit pas de l'enfant | Garder, sans le détail procédural |
| Protéger sans attendre | Obtenir une mesure | Mesures parisiennes seulement | Qui peut agir selon l'employeur, message prêt | Garder : apport principal |
| Quand rien n'avance | Sortir de l'attente | Prescription, côté loi à venir | Recours et pièges de délai | Garder |
| Lire une fiche | Ne pas mal interpréter le site | Règles, sans mode d'emploi | Propre à SNY | Garder |
| Accompagnement | Trouver de l'aide | Oui, dans `/ressources/parents/` | 116 006, absent de cette page | Réduire, renvoyer |

## D. Vérification juridique

La matrice donne, ligne par ligne, l'affirmation, la référence, les réserves et l'endroit de la page.

- **Lecture des codes.** Dans un miroir public du droit en vigueur, relevé du 26/12/2026. Légifrance bloque la lecture automatique : je ne l'ai pas contourné.
- **Loi sur la protection des enfants, votée le 17/12/2026.** Le 28/12, ni promulgation ni saisine du Conseil constitutionnel trouvées. À recontrôler le jour de la publication.

**À faire confirmer par un juriste, un avocat ou une association d'aide aux victimes**

1. Entrée en vigueur au 25/12/2026 de l'article 10-2-1 du CPP (loi n° 2026-1236) : déduite de la publication au Journal officiel du 24/12, faute de clause contraire trouvée.
2. Suspension des contractuels (décret n° 88-145, article 36 A) : lu par extraits.
3. Vacataires : règle non tranchée. La page renvoie à la mairie.
4. Lus dans le miroir par une seule personne, sans seconde lecture : CSP L. 2324-3, code du travail L. 1332-3, CGFP L. 531-3 à L. 531-5, CASF L. 226-6, CPP R. 155 et D. 47-9-1.

## E. Intégration minimale

- **Adresse :** `/articles/apres-plainte-violences-enfant/`, dans « Comprendre ». La page de liste se met à jour seule.
- **Publication, après GO :** copie figée dans `docs/editorial/publies/`, et une entrée dans `data/articles-publies.json`.
- **Titre de la page :** le titre H1, suivi de « — sousnosyeux ». Il est long : Google peut le couper.
- **Description :** les deux premières phrases de la page.
- **Liens sortants internes :** carte, deux fiches, article sur la loi, méthodologie, Paris, ressources pour les parents.
- **Liens entrants à ajouter (quatre, une phrase chacun) :** `/ressources/parents/`, avec le 116 006 ; l'article sur la loi, ce qui change son empreinte et demande un GO distinct ; `/methodologie/` ; `/territoires/paris/`.
- **Déjà dans cette PR :** le style des tableaux et des encadrés dans `web/src/pages/articles/[slug].astro`. Il s'appliquera aussi à l'article sur la loi dès la fusion. Le contrôle accepte un type `guide`, dispensé de section « réactions » avec un motif écrit.
- **Entretien :** relire à la promulgation de la loi, à chaque évolution des deux affaires citées, et au moins tous les six mois.

## F. Validation finale

**Contrôles exécutés le 28/12/2026**

| Contrôle | Résultat | Limite |
|---|---|---|
| Scellement et concordance texte / matrice | 18 contrôles sur 18 | Vérifie les ancrages, pas le droit |
| Pages éditoriales, circuit éditorial | 26 sur 26, 39 sur 39 | — |
| Suite complète de tests, en local | 93 étapes sur 95 | Lancée avant les dernières retouches du texte. `test-diffuser-script` échoue faute d'une dépendance sur ce poste. `check-corpus` donne 5 constats non bloquants, sur les fiches |
| Affichage mobile (375 px) | Aucun débordement, trois tableaux lisibles | Aperçu dans la mise en page du site, pas un build complet |
| Relecture juridique contradictoire | Aucun point bloquant | Par un agent, pas par un avocat |
| Relecture parent et complémentarité | Aucun point bloquant | Idem |

Les deux relectures portent sur `2d00e88aa5294d24`. Ensuite, seules quatre retouches de forme ont été faites, dont trois proposées par les relecteurs : le nom de l'adulte et celui de l'enfant à ne pas publier, « rester libre », la façon de trouver le SDJES ou la PMI. La quatrième retire le mot « cassation » d'un tableau.

**Note : 89 sur 100. L'objectif de 98 n'est pas atteint.**

| Critère | Note | Donnée par | Ce qui manque |
|---|---:|---|---|
| Rigueur juridique et sources | 22/25 | Relecteur juridique | Seconde lecture intégrale de certains textes ; loi de décembre non promulguée ; simplifications ; traçabilité de deux exemples |
| Valeur ajoutée et complémentarité | 23/25 | Relecteur parent | Quelques rappels communs avec Service-Public.fr ; lien depuis la page parents à créer |
| Utilité pour les familles | 19,5/20 | Relecteur parent | Aucun lien direct vers le service de chaque département |
| Lisibilité | 8/10 | Relecteur parent | Page longue et dense sur téléphone |
| Corpus et singularité | 8,5/10 | Relecteur parent | Deux affaires citées, aucun enseignement tiré de l'ensemble des fiches |
| SEO et intégration | 4/5 | Auteur | Titre long, liens entrants pas encore posés |
| Pérennité | 4/5 | Auteur | Loi à surveiller, deux affaires qui peuvent évoluer |

Quelques points se regagnent à la publication : liens entrants, contrôle de la loi, relecture sur Légifrance. Rien ne garantit que cela suffise pour atteindre 98.

**Arbitrages pris seul**

- Longueur : environ 2 850 mots, au-dessus des 1 800 à 2 300 indicatifs. Le surplus porte sur les mesures selon l'employeur et les pièges de délai.
- Exemples écartés : Mées (situation sans doute dépassée), Rezé (arrêt d'appel attendu le 05/01/2027), Belzunce et Saint-Dominique (sources insuffisantes), Orange (doublon).
- Aucun volume de recherche annoncé : il n'a pas été mesuré.

**Risques restants**

- La page ne traite pas la scolarité de l'enfant pendant l'enquête, ni la façon d'alerter les autres parents.
- La réouverture à Gap repose sur une seule source, citée comme telle.
- La fiche FR-2026-0117 ne dit pas que la personne conteste les faits : à compléter. La fiche FR-2026-0116 (Mées) est à réexaminer.

**Recommandation : GO sous conditions.** Aucun critère bloquant n'est ouvert à notre connaissance.

1. Le jour de la publication, revérifier la promulgation de la loi et l'état des deux affaires citées. Si un passage doit changer, l'empreinte change et le GO est redemandé.
2. Faire relire les quatre points de la partie D par un juriste ou une association d'aide aux victimes.
3. Poser les liens entrants en même temps que la page.
