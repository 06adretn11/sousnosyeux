# Neuf contributions instruites — 30 décembre 2026

Propositions soumises à arbitrage. **Aucune n'autorise une publication** : valider retient un enrichissement, le contenu ne change ensuite que par son circuit habituel.

## Rapprochement des chiffres « 4 sur 9 » et « 4 sur 5 »

| Passage | Envoyées | Restantes | Références |
|---|---|---|---|
| 29/12 (run 52453133946) | 4 | 5 | `46c61fad` `fb55291f` `432f1b26` `e548fd05` |
| 30/12 (run 52713161292) | 4 | 1 | `c6a68502` `59f30583` `5875689d` `393befae` |
| Reste | – | 1 | `3d1dc730` |

Il s'agit du même stock, vidé par lots de quatre. Les totaux viennent des journaux de CI ; la répartition des références est déduite de l'ordre d'envoi, la base de production n'ayant pas été lue.

**Stock.** 17 pistes issues de Muse, dont 16 notifiées, et aucune décision. Le rapport du 28/12 comptait 30 pistes ouvertes toutes origines, dont 22 notifiées entre le 26/11 et le 16/12.

**Pourquoi rien n'aboutissait.** Le message n'avait pas de bouton, la décision demandait de modifier un fichier JSON à la main, l'extrait était effacé à l'envoi, et seules deux destinations vagues existaient.

## Résultat par référence

| Réf. | Contribution | Résultat | Recommandation |
|---|---|---|---|
| `c6a68502` | Les Petits Parisiens, Observatoire du périscolaire | Texte prêt pour la page Paris | Confirmer le compte, puis valider |
| `59f30583` | Mouv'Enfants, Conseil constitutionnel | Brouillon d'article prêt | Valider |
| `5875689d` | Innocence en Danger, Riaumont | Transmise à Discovery | Attendre la proposition d'affaire |
| `393befae` | David Koubbi, projet d'observatoire | Rien à publier aujourd'hui | Garder ouverte |
| `46c61fad` | Du bruit pour les enfants, 18 décembre | Texte prêt pour la page Paris | Valider |
| `432f1b26` | Même appel, relayé en affiche | Doublon de `46c61fad` | Traitée avec lui |
| `fb55291f` | Emmanuel Grégoire, trombinoscope | Texte prêt pour la page Paris | Valider |
| `e548fd05` | Affiche de grève dans le 14e | Non confirmée | Rejeter |
| `3d1dc730` | Innocence en Danger rejoint MeTooEcole | Déjà dans la page Paris | Traitée |

Les textes proposés, éléments de rattachement et sources sont dans `data/contributions-instruites.json`. Les publications ont été vues sans connexion ; **le son des vidéos n'a pas été transcrit**.

### `c6a68502` — Observatoire du périscolaire

- **Établi** : l'association dit avoir participé ; son visuel porte la date du 1er décembre et la mention de la direction des affaires scolaires. La Ville a annoncé l'observatoire le 4 décembre (France 3, ICI).
- **Non établi** : la composition, les missions, les décisions. Aucune page institutionnelle ne confirme la séance du 1er décembre, qui précède l'annonce publique.
- **À faire** : confirmer que le compte est celui de l'association. Son portrait est masqué depuis l'arbitrage H6 du 19/12, faute de source libre ou primaire ; ce compte pourrait lever l'objection.
- **Confusion à éviter** : observatoireduperiscolaire.org est une initiative citoyenne indépendante.

### `59f30583` — Mouv'Enfants et le Conseil constitutionnel

- **Même loi, vérifiée** : la loi relative à la protection des enfants (pjl25-911), adoptée définitivement le 17 décembre.
- **Deux faits distincts** : un appel à saisir, le 14 décembre ; une saisine par plus de soixante députés, annoncée par le Sénat le 28. Aucun lien n'est affirmé entre les deux.
- **Non confirmé** : la tenue du rassemblement du 16 décembre.
- **Livré** : `docs/editorial/brouillons/loi-protection-des-enfants-2026-mobilisations.md`, empreinte `cb8abf09a151da1e`. La version servie reste `84049452bd13cda3`.

### `5875689d` — Riaumont, à Liévin

- **Établi par la presse** : le procès de six religieux pour violences volontaires sur mineurs a été renvoyé en juin 2027. Il n'a pas eu lieu.
- **Affaires existantes** : aucune ne correspond. La recherche automatique proposait POC-10 à tort (« Volontaires » lu dans « violences volontaires ») ; ce défaut est corrigé.
- **Non confirmé** : la constitution de partie civile de l'association, qu'elle seule annonce.
- **À ne pas fusionner** : la condamnation, frappée d'appel, d'un ancien responsable ; deux informations judiciaires ouvertes.
- **Suite** : trois articles entrent dans la file de Discovery, qui applique tous ses contrôles. Aucune affaire n'est créée ici. Sans décision sous 21 jours, la piste revient à l'éditeur.

### `393befae` — Projet d'observatoire national

- **Établi** : une intention, exprimée par l'avocat lui-même et reprise dans la presse juridique.
- **Non établi** : la création de l'observatoire et le soutien de l'Ordre. L'entretien complet n'a pas été retrouvé.
- **Rattachement** : national. Paris et Bétharram n'y sont que des exemples ; le hub Paris est donc écarté.
- **À reprendre si** l'observatoire est effectivement créé.

### `46c61fad` et `432f1b26` — Rassemblement du 18 décembre

- **Établi** : la tenue, place d'Italie, et les demandes des participants, d'après un article d'Entrevue lu en entier.
- **Limite** : une seule source lue. L'article de Blast n'était lisible que par son titre.

### `fb55291f` — Photo dans les trombinoscopes

- **Établi** : la parole du maire, dans sa légende.
- **À distinguer** : c'est une demande. La loi votée prévoit l'identité et la fonction des intervenants, pas leur photo.
- **Écarté** : son affirmation sur le renforcement des moyens, non vérifiée ici.

### `e548fd05` — Grève dans le 14e

Photo d'une affiche dont l'auteur est inconnu. Aucun article ni communiqué trouvé au 30 décembre, et pas de portée durable pour la page Paris.

### `3d1dc730` — Complément de plainte collective

L'action du 10 décembre figure déjà au portrait d'Innocence en Danger.

## Page nationale « mobilisations et réponses publiques »

**Recommandation : ne pas la créer maintenant.** Maquette : `docs/editorial/maquettes/mobilisations-nationales.html`.

- **Valeur possible** : montrer, demande par demande, qui la porte, ce que les institutions ont répondu et ce qui a changé. Aucune page du site ne le fait à l'échelle nationale.
- **Obstacle** : presque toute la matière nationale vérifiée porte sur la loi, et l'article la présente déjà. La page ferait doublon.
- **Seuil proposé pour la rouvrir** : trois demandes nationales distinctes, portées par au moins trois acteurs, dont une avec une réponse publique datée, et hors du seul périmètre de la loi.
- **En attendant** : l'article sur la loi accueille les mobilisations législatives, la page Paris les mobilisations parisiennes.
