# Contributions publiques et maintenance du patrimoine éditorial

Muse et les comptes suivis alimentent les fiches, les hubs, les pages et les articles. Le système prépare ; l'éditeur décide.

## Doctrine

- La publication originale d'un acteur **identifié** suffit à établir **ses** déclarations et annonces. L'absence de presse ne bloque pas.
- Quatre qualifications, affichées telles quelles : *Annoncé*, *Déclaré par l'acteur*, *Position de l'acteur*, *Confirmé par une autre source*.
- Une publication sociale n'établit jamais une étape judiciaire. Les passages sur une procédure ou un tiers sont retirés du texte et signalés.
- Témoignages et mises en cause : toujours en revue renforcée, jamais « prêts ».
- Une publication ancienne peut enrichir le site : la règle des 7 jours ne concerne que les réseaux sociaux.

## Parcours

1. **Lecture** : archive Muse et comptes suivis, inchangée.
2. **Pertinence** : lien avec les violences faites aux enfants dans les lieux d'accueil, ou avec les réponses à ces violences.
3. **Rédaction** : titre, catégorie, qualification et texte sont tirés du relevé de Muse, sans modèle de langage. Rien n'est ajouté.
4. **Rattachement** : par un élément nommé (affaire, loi, acteur, territoire, institution), jamais par simple ressemblance. Le référentiel des contenus est dérivé des données : un nouvel article ou hub y entre sans développement (`node scripts/referentiel-editorial.mjs`).
5. **Arbitrage** : un message Telegram par destination, avec le texte exact.
6. **Intégration** : `scripts/integrer-contributions.mjs`, ou le workflow manuel du même nom, ouvre une PR.
7. **Publication** : la fusion de cette PR. Un article exige en plus un GO sur son empreinte.

## Ce qui est automatique, ce qui est manuel

| Étape | Automatique | Manuel |
|---|---|---|
| Tri, texte, qualification, destination | Oui, en mode `actif` | Reprise des cas non rédigeables (légende brute, revue renforcée) |
| Confirmation d'un compte | Non | Oui, au registre `data/associations-watchlist.json` ou en validant |
| Regroupement des relais d'un même événement | Oui, si date et nature concordent | Sinon par `doublons` |
| Confirmation d'une annonce par la presse | Non | Oui, dans une instruction rédigée (`data/contributions-instruites.json`) |
| Correction demandée par REVIEW | Destination, qualification, première phrase seule | Correction libre, dictée en session |
| Ouverture de la PR d'intégration | Non : lancement du workflow | Fusion par l'éditeur |
| Retrait d'une entrée | Non | `--retirer <id> --motif "…"` |

## États

Nouvelle · En attente de qualification · Investigation Discovery · Qualifiée, en attente de destination · Proposition prête · Intervention humaine · Correction demandée · Validée, à intégrer · Publiée · Écartée · Traitée.

Chaque publication reçue figure dans un seul état. « Notifiée » n'en est pas un. Le rapport du lundi donne les compteurs, le stock restant et son ancienneté.

« En attente de destination » n'est pas un rejet : le rattachement est recalculé à chaque passage, sur le texte conservé.

## Où cela s'affiche

- **Fiche** : section « Actions et prises de parole publiques », après les faits et les suites judiciaires. Absente s'il n'y a rien à montrer. Le dossier approuvé et son empreinte ne changent pas.
- **Page Paris** : portrait de l'acteur, interventions des élus, ou courte liste « Autres actions ».
- **Hubs et dossiers** : groupe existant « Familles et associations » ou « institutions ».
- **Ressources** : carte dans la rubrique existante des ressources complémentaires.
- **Article** : une puce dans la section désignée, une ligne d'historique, une source.

Tout vient de `data/contributions-editoriales.json` : une entrée, plusieurs destinations. Pour voir les textes « à valider » : build de revue avec `SNY_APERCU_CONTRIBUTIONS=1`, jamais en production.

## Activation

`data/contributions-activation.json` :

| Mode | Effet |
|---|---|
| `inactif` | Rien. L'ancien envoi groupé continue |
| `simulation` | Compte et prépare. Aucune écriture, aucun envoi, aucune recherche. L'ancien envoi continue |
| `actif` | Propositions à boutons, à partir de la date `depuis` |

Un fichier absent ou mal formé vaut `inactif`. Le passage à `actif` demande le GO de l'éditeur. Les pistes antérieures à `depuis` restent au rapport ; seules les instructions rédigées les rouvrent, sauf `stock_historique: true`.

**Limite de la simulation.** Les positions générales que le moteur retiendrait sont comptées, mais Muse les note comme lues. Elles ne seront pas reprises à l'activation.

## Portée nationale

Trois piliers : documenter les affaires et leurs suites ; comprendre les mécanismes, institutions et ressources ; documenter les actions entreprises. Aucune page ni entrée de menu n'est créée. À réévaluer lorsque six contributions nationales qualifiées, d'au moins trois acteurs, attendent une destination.

## Limites connues

- Le texte vient du relevé de Muse. Une erreur de Muse s'y retrouve : le message demande d'ouvrir l'original.
- Le son des vidéos n'est pas transcrit.
- Le tri est lexical : une formulation inhabituelle peut être écartée. Les motifs restent consultables.
- Un même appel sans date commune peut donner deux propositions.
- Le bot ne lit pas les messages écrits.

## Sécurité et données personnelles

- **Exécution** : passages GitHub Actions existants. Un seul nouveau workflow, manuel, qui peut pousser une branche et ouvrir une PR. Rien au démarrage.
- **Privilèges** : ce workflow lit Neon, sans jamais y écrire, et n'a aucun accès à Telegram.
- **Réseau** : en mode `actif`, Bing Actualités par noms de lieux ou d'établissements ; quatre enquêtes par passage au plus.
- **Stockage** : table `discovery_etat` existante, clés `contribution:*`. Aucune migration, aucun redéploiement du Worker.
- **Minimisation** : la légende complète n'est pas conservée ; l'extrait est effacé après instruction. Les journaux ne portent que des comptes et des codes.
- **Point à connaître** : un nom propre cité peut servir de mot de recherche et reste en base privée. À faire relire si la recherche s'étend à des personnes.

## Retour arrière

1. Remettre `mode` à `inactif` : l'ancien circuit reprend au passage suivant.
2. Sinon, annuler la PR. Les clés `contribution:*` restent en base, sans effet.
3. Une entrée publiée se retire avec `--retirer` ; sa trace est conservée.
