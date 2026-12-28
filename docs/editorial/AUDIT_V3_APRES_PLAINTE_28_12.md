# V3 : audit visuel, direction artistique et contrôle

28 décembre 2026. Rien n'est publié. Empreinte soumise : `202b3178a71a0c46`. Elle couvre le texte et les dessins : chaque image porte dans son nom l'empreinte de son contenu, et un test le vérifie. Elle ne couvre pas la feuille de style.

L'audit éditorial, la complémentarité et le plan d'intégration restent ceux de `AUDIT_V2_APRES_PLAINTE_28_12.md`. Les briefs sont dans `BRIEFS_ILLUSTRATIONS_APRES_PLAINTE.md`.

## 1. Audit visuel de la V2

| Constat | Réponse de la V3 |
|---|---|
| Trois tableaux, des listes, aucun dessin | Un tableau conservé et replié, trois infographies, des dessins |
| Texte courant à 14,4 px | 16,5 px |
| Titres de section proches du texte | Titres en Playfair, filet rouge, sommaire numéroté |
| Numéros d'urgence noyés dans une phrase | Bandeau à trois lignes, numéros à toucher |
| Exemples fondus dans les paragraphes | Fiches encadrées, avec frise datée et réserve |

## 2. Direction artistique

**Ce qui existait déjà.** Papier, encre et rouge ; Playfair Display, DM Sans et DM Mono ; filets fins ; sommaire numéroté de la page Paris ; bandeau d'urgence de la page parents ; frise des fiches ; dessins tramés réservés jusqu'ici aux réseaux.

**Parti pris : deux encres, deux parcours.** Le noir dit la justice, le rouge dit la protection.

**Limite respectée.** La charte interdit de représenter un enfant ou une victime. Les dessins montrent des lieux et des objets.

**Futurs standards possibles, sans refonte engagée :** la fiche d'exemple avec frise, le lexique à deux colonnes, le bandeau d'urgence, le bloc « L'essentiel ».

## 3. Éléments graphiques

| Élément | Nature | État |
|---|---|---|
| Ouverture, audition, attente | SVG originaux, faits par l'agent | En place, remplaçables (briefs) |
| Sept pictogrammes de lieux | SVG originaux, faits par l'agent | En place ; cloche et badge à repenser |
| Deux parcours, qui peut protéger, votre situation | Infographies en HTML | En place |
| Saint-Aubin-d'Aubigné, Gap | Fiches d'exemple | En place |
| Téléphone, avion en papier | Dessins existants de la charte | Réutilisés, convertis en WebP |

Les infographies sont en HTML et non en SVG : le texte s'adapte au téléphone, se sélectionne et reste couvert par l'empreinte.

## 4. Contrôle

| Contrôle | Résultat | Limite |
|---|---|---|
| Titre, description, neuf sections, liens de la V2 | Identiques, aucun lien perdu | Comparaison automatique |
| Phrases de la V2 | 232 sur 292 reprises mot pour mot | Les 60 autres sont condensées, déplacées ou mises en figure. Personne ne les a comparées une à une à la V2 : le relecteur juridique a relu les passages modifiés de la V3 |
| Build Astro complet, en local, avec la page | Réussi | — |
| Débordement à 1280, 390 et 320 px, dépliants ouverts ou fermés | Aucun | Navigateur simulé |
| Images et ancres internes | Toutes valides | — |
| Poids | 77 Ko d'images, 14 Ko de HTML, aucun JavaScript ajouté | Compression estimée, non mesurée en ligne |
| Tests des brouillons, pages, circuit | 19, 26 et 39 réussis | Sur la version finale |
| Suite complète en local | 93 étapes sur 95 | Le texte a changé pendant ce passage : la CI fait foi. Deux échecs déjà vus avec la V2 : dépendance absente sur ce poste, constats non bloquants sur les fiches |

**Erreur juridique corrigée, présente dans la V2.** La page annonçait au moins six ans pour agir après des violences physiques. Certaines violences légères sont des contraventions, prescrites en un an (CPP 9 ; code pénal R. 624-1 et R. 625-1).

**Relectures, par deux agents et non par des professionnels, sur `f7085bf6f01a7778`**

- Juridique : aucun point bloquant, 22/25. Le relecteur a ramené la V2 à 21.
- Visuelle : aucun point bloquant, 82/100, contre 71 au premier passage.

Leurs huit dernières remarques ont été intégrées ensuite. Ils n'ont pas relu la version finale.

## 5. Ce qui manque pour 98

- **Illustrations :** trois factures différentes cohabitent. Selon le relecteur, dépasser 88 environ demande un illustrateur.
- **Longueur :** environ 3 600 mots, textes des figures compris. Trois sections restent surtout du texte.
- **Sept cadres** encore proches d'un formulaire.

**Non vérifié :** vrais téléphones, lecteur d'écran, clavier, impression, temps de chargement réel.

**Recommandation : GO sous conditions**, les mêmes que pour la V2 : loi et deux affaires à revérifier le jour même, points juridiques à faire relire par un professionnel, liens entrants posés en même temps.
