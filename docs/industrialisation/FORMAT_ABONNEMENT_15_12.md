# Format social expérimental « abonnement » — 15/12/2026

**Décision d'Adrien (15/12/2026)**, après le Reel Lamarck : 1 099 vues Facebook, 30 interactions, **0 abonnement** ; visionnage moyen 4 s, complétion 7,3 %, décrochage à 5 s. Objectif prioritaire : convertir des spectateurs non abonnés.

Premier test : **FR-2026-0154**, école maternelle Maryse Bastié, Chambray-lès-Tours. **Rien n'est publié sans GO, réseau par réseau.**

## 1. Ce qui change (affaires listées seulement)

Périmètre : `data/social-format-abonnement.json` (aujourd'hui, FR-2026-0154 seule). Toute autre affaire est composée **exactement** comme avant (test : 12 affaires comparées, textes et empreintes de visuel identiques).

| Demande | Mise en œuvre |
|---|---|
| Titre éditorial avant la localisation | Titre issu d'une **table fixe** (type d'affaire × structure), seulement pour des faits **allégués** : « Atteinte sexuelle présumée en maternelle ». En tête de la légende Facebook / Instagram et du visuel. Pas de titre calculable ⇒ format standard. |
| Densité du visuel fortement réduite | Nouveau gabarit `ig-abo-v1` : titre, lieu, statut, **2 ou 3 jalons**, réserve, appel à s'abonner, source. Plus aucune phrase longue de la fiche sur l'image (corps ×0,95 contre ×0,76). |
| Deux ou trois informations essentielles | Jalons = étapes du **dossier approuvé**, libellé fixe par type (signalement, plainte, enquête, mise en examen, contrôle judiciaire, détention provisoire), **date écrite de l'étape** (jamais inventée), extrait **exact** éventuel (l'interdiction), média de la source. |
| Qualifications, attributions, sources, présomption d'innocence | Inchangées dans la légende (phrases approuvées à l'identique). Sur l'image : « Selon <média> » par jalon, réserve et ligne « Source » obligatoires. Contrôleur indépendant `verifierVisuelAbonnement`. |
| Ordre des légendes (ajustement du 15/12 au soir) | Titre · « Nouvelle affaire recensée » → localisation → **appel à s'abonner** → faits attribués → réserve → « Source : <média>, <date>. » → lien de la fiche. Le **lien direct de l'article** n'est plus dans le post Facebook : il est dans le premier commentaire (la ligne « Source » nomme et date le média, comme sur Instagram ; l'adresse reste vérifiée par le contrôleur). Visuel inchangé (même empreinte). |
| CTA d'abonnement avec promesse concrète | Visuel : « Abonnez-vous pour suivre les suites de cette affaire. » Légende : « … : Sous nos yeux relaie les évolutions documentées par la presse. » Pas de promesse d'exhaustivité ni de notification. |
| La fiche reste la documentation détaillée | Lien de la fiche inchangé (Facebook), « sousnosyeux.org » (Instagram). |
| Nouvelle affaire recensée ≠ faits récents | En-tête du visuel « Nouvelle affaire recensée » et ligne « Nouvelle affaire recensée par Sous nos yeux. » ; les jalons portent les dates des faits et de la procédure. |
| X | **Hors du test** (motif nommé dans la proposition) : aucun contournement du blocage X. |

Garanties inchangées : vérification de la fiche servie, fraîcheur (< 7 j), pare-feu, GO par réseau, empreinte du visuel et du texte couverte par le GO, recontrôle avant envoi, expiration sans GO : rien n'est publié (une expiration n'est pas un refus explicite ; voir la ligne G du référentiel). Le gabarit fait partie de l'empreinte : un GO donné sur l'ancien format ne vaut pas pour le nouveau.

## 2. Remplacement de la proposition `c3a989dd`

Défaut trouvé : la liste `data/relais-reproposer.json` ne remplaçait plus rien, car toute proposition récente porte le drapeau « commun » et était prise pour la remplaçante. Correctif : une proposition **d'origine encore ouverte et jamais décidée** est remplacée quand l'événement est nommé ; une remplaçante (`#commun:`) ne l'est jamais (pas de boucle) ; une proposition décidée bloque toute reproposition (tests H20b–H20e).

`new_case|FR-2026-0154` est ajouté à la liste. Au premier passage du relais après fusion : `c3a989dd` (et sa ligne Instagram) refermées « remplacee », **sans décision** ; une proposition commune Facebook + Instagram envoyée sur Telegram avec le nouveau visuel ; boutons GO Facebook / GO Instagram.

**Décision prise sur un seul réseau** (tests K0–K5, `test-relais-instagram`) : si l'ancienne proposition a reçu un GO **ou** un refus sur Facebook **ou** sur Instagram, **rien n'est remplacé** : la décision reste enregistrée et intacte, le réseau décidé n'est jamais reproposé, l'autre réseau garde son ancienne proposition (qui expire d'elle-même) et aucun post ne part sans GO. Conséquence : **ne cliquer aucun bouton de `c3a989dd`** avant la fusion, sinon le remplacement n'aura pas lieu.

⚠️ **Délai** : une proposition vit 48 h — `c3a989dd` expire le 17/12 à 14 h 49. Si `c3a989dd` expire avant la fusion, rien n'est publié et rien n'est reproposé automatiquement (il faudrait alors une exception explicite). [Note du 31/12/2026 : une expiration n'est pas un refus explicite ; sa suite est fixée par la ligne G du référentiel.] La source date du 11/12 : la fenêtre de fraîcheur de 7 jours se ferme le 18/12.

## 3. Vérification des sources originales (15/12, lues en accès libre)

| Jalon | Actu.fr (11/12, 17 h 55) | La Nouvelle République (11/12, 18 h 04) |
|---|---|---|
| 23 novembre : signalement | Procureure saisie d'un signalement de la DASEN d'Indre-et-Loire le 23 novembre 2026 | Faits signalés le jour même (23/11), procureure saisie |
| 25 novembre : mise en examen | Déféré le 25/11, mis en examen « le jour même » (atteinte sexuelle et exhibition sexuelle sur mineure de 15 ans) | Déféré le 25/11, mis en examen (atteinte sexuelle sur mineure de moins de 15 ans, exhibition sexuelle) |
| Contrôle judiciaire | Rapporté, **non daté** ; interdictions : écoles maternelles, garderies, centres de loisirs, activité au contact de mineurs ; soins | Rapporté, **non daté** ; interdiction de se rendre dans des lieux fréquentés par des mineurs |

Concordance complète avec la fiche approuvée (empreinte `75c272ebf9704590`). Le visuel attribue les trois jalons à La Nouvelle République (même média que le statut affiché) et ne date pas le contrôle judiciaire.

## 4. Relecture des livrables Muse (dossier du 15/12)

Chronologie du Reel **confirmée** par les deux articles. Points à corriger avant toute production :

1. **Post 4:5 de Muse** : « 25 novembre 2026 : mise en examen. » puis « Placement sous contrôle judiciaire. » juste dessous — se lit comme si le contrôle judiciaire était daté du 25/11. Aucune source ne le date. Le visuel du composeur sépare les deux jalons ; c'est celui-ci qui part dans la proposition Telegram.
2. **Légendes Muse** : « un adolescent a été mis en examen » — la fiche approuvée ne qualifie pas le mis en cause par son âge et dit « le mis en cause » (les gardes écartent l'âge des personnes) ; « adolescent » n'est pas dans la matière approuvée. À reprendre dans la voix off et la légende du Reel.
3. **Premier commentaire** : le circuit (Buffer) ne publie pas de commentaire. La proposition Telegram Facebook contient désormais un bloc « Premier commentaire à déposer après publication », prêt à copier : fiche SNY (`utm_content=fr-2026-0154_premier_commentaire`), puis La Nouvelle République, puis Actu.fr — uniquement des sources approuvées de la fiche, lues en accès libre, la source du post en premier. Dépôt **manuel** une fois le post vérifié (épingler si possible) ; hors GO et hors empreinte ; aucune automatisation. Les adresses des deux articles contiennent des âges (pas le texte du post) ; même tolérance que l'arbitrage A2.
4. **Reel** : non produit par le composeur. Il suit le circuit d'autorisation de Muse ; écran 2 conforme si la mention « contrôle judiciaire » reste sans date.

## 5. Mesure (brief Muse)

Relevés **séparés par plateforme (Facebook, Instagram) et par format (post statique, Reel)**, à H+9 (comparaison avec Lamarck), J+1, J+3 et J+7. Une métrique indisponible est notée « non disponible », jamais 0. Les interactions connues de l'entourage sont signalées à part, sans inventer de décompte organique net.

| Famille | Indicateur | Post | Reel |
|---|---|---|---|
| **Conversion (KPI directeur)** | Abonnements attribués / 1 000 spectateurs | ✓ | ✓ |
| Conversion (diagnostic) | Visites du profil / spectateurs ; abonnements / visites du profil (si attribution cohérente) | ✓ | ✓ |
| Audience | Vues, spectateurs / portée | ✓ | ✓ |
| **Rétention vidéo** | Durée moyenne de visionnage (s) | — | ✓ |
| | Pourcentage moyen visionné | — | ✓ |
| | Vues à 3 secondes (nombre et part des vues) | — | ✓ |
| | Taux de complétion | — | ✓ |
| | Rétention à 5 secondes | — | ✓ |
| | Point de décrochage principal (seconde, écran du storyboard concerné) | — | ✓ |
| Engagement | Réactions par type (colère ≠ adhésion), likes, commentaires, partages, enregistrements | ✓ | ✓ |
| Trafic | Clics, sessions UTM (`utm_content` du post, du Reel, et `…_premier_commentaire`) | ✓ | ✓ |

Ordre de lecture : abonnements pour 1 000 spectateurs, puis rétention (3 s, 5 s, décrochage), puis likes et partages. Référence Lamarck (Facebook, H+9) : 4 s de visionnage moyen, 34 % de la durée, 7,3 % de complétion, décrochage principal à 5 s, 0 abonnement. Pas de conclusion causale sur un seul Reel ; revue après 10 Reels avec décision de conserver, modifier ou abandonner chaque variante de promesse. Généraliser le format exige une décision explicite après revue.

## 6. Fichiers

- `scripts/lib/format-abonnement.mjs` (nouveau) : titre, jalons, spécification, contrôleur, gabarit HTML, texte alternatif.
- `scripts/lib/social-editorial.mjs` : gabarits `titre_abo`, `recensee_abo`, `accroche_abo`, `cta_abo` ; titre ajouté aux valeurs autorisées.
- `scripts/lib/relais-social.mjs` : format appliqué aux affaires listées, X hors test, correctif de reproposition.
- `scripts/lib/relais-instagram.mjs`, `scripts/lib/instagram-visuel.mjs` : gabarit porté par la spécification (`gabaritDe`).
- `scripts/diffuser-social.mjs` : lecture de `data/social-format-abonnement.json`.
- `data/social-format-abonnement.json`, `data/relais-reproposer.json`.
- `scripts/qa/test-format-abonnement.mjs` (nouveau, inscrit dans `run-all` ; dont le premier commentaire), `scripts/qa/test-relais-social.mjs` (H20b–H20e), `scripts/qa/test-relais-instagram.mjs` (K0–K5 : décision sur un seul réseau).
- Visuels : `docs/industrialisation/format-abonnement/` (avant / après).

QA : test-format-abonnement, test-relais-social, test-relais-instagram, test-doctrine-sociale, test-diffusion-sociale au vert. Le banc social garde ses 5 échecs préexistants (S11 ×2, V4, S01/S02 X, D1), inchangés.
