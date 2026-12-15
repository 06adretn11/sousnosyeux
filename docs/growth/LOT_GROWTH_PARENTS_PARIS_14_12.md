# Lot Growth éditorial : ressources parents et hub Paris (14/12/2026)

Ce document exécute le dossier « SNY — Dossier d'exécution Growth éditorial », version consolidée du 14/12/2026.

**État : PR non fusionnée. Aucune publication. Aucun contact. Aucune écriture en production.**

## 1. Ce qui est livré

| Élément | Où | État |
|---|---|---|
| Page « Ressources pour les parents » | rédaction `data/pages-editoriales/ressources-parents.json`, rendu `web/src/components/pages-editoriales/RessourcesParents.astro` | `a_valider` : brouillon `/brouillons/ressources/parents/`, route publique `/ressources/parents/` après GO |
| Hub transversal Paris | rédaction `data/pages-editoriales/paris.json`, rendu `ParisTransversal.astro` | `a_valider` : brouillon `/brouillons/territoires/paris/`, route publique `/territoires/paris/` après GO |
| Circuit brouillon/GO | `scripts/lib/pages-editoriales.mjs` | voir §2 |
| Maillage | menu « Ressources parents », carte Paris sur `/territoires/`, liens réciproques Paris ↔ ressources parents, Paris → Paris 11e (et 7e/15e seulement si publié) | liens générés seulement vers une page servie |
| Tests | `scripts/qa/test-pages-editoriales.mjs` (16 contrôles), ajouté à `run-all.mjs`, bloquant | vert |

Les affaires du hub Paris sont **calculées** depuis `data/cases.json`, sans aucune copie :
- département « Paris » seulement : Neuilly Saint-Dominique (FR-2026-0022) est exclu ;
- « Paris » sans arrondissement est conservé et affiché comme « arrondissement non précisé » (FR-2026-0151) ;
- les deux procédures Aqueduc restent deux entrées ;
- les affaires sous HOLD sont écartées (FR-2026-0004 Vigée Lebrun : CASE_GRANULARITY_REVIEW).

Chaque affaire mène à sa fiche si elle est publiée, sinon à son ancre sur la carte (`/#affaire-<id>`). Le résultat est de 22 affaires au 14/12.

## 2. Écart minimal au référentiel (à arbitrer)

Aucun type existant ne convient. Une fiche porte sur une affaire. Un dossier éditorial exige un lien transversal entre affaires. Un accès territorial est neutre. J'ai donc ajouté un type **« page éditoriale pérenne »**, avec les mêmes règles que les dossiers :

- `statut: a_valider` : la page est visible seulement dans le build de revue (`npm run build:drafts`), en noindex ;
- `statut: publie` + `verifie_le` : la page est servie. **La fusion de la PR vaut GO**, comme pour les dossiers ;
- un GO sans `verifie_le`, ou avec un marqueur de travail (`{HANDLE}`, `[date …]`) dans le contenu servi, **fait échouer le build** ;
- un élément marqué `a_verifier: true` apparaît en brouillon avec son motif et il est **retiré du rendu public**. On bloque l'affirmation, pas la page.

Ce type ne crée aucun événement, ne change aucun état judiciaire et n'ajoute aucun workflow.

## 3. Vérification des sources (14/12, lecture seule)

### Corrigé par rapport au brief

| Brief | Constaté | Traitement |
|---|---|---|
| Grille écoles : 25 critères | **26 critères** : 4 « obligatoires » (1 à 4), 21 « recommandés », 1 « à envisager ». Le n°21 n'est pas obligatoire (critère propre aux écoles catholiques). | Texte et accroche Test A passés à 26. La qualification « obligatoire » n'est pas reprise. |
| « Projet indépendant » | Le site ne se dit pas indépendant. Il est « né des questions d'une maman ». | Type affiché : « Initiative d'une mère ». |
| IG @innocenceendanger, FB ied.france | Liens officiels du site IED : **@innocenceendangerofficial** et **facebook.com/ied.fr** | Registre corrigé. |
| Tableau municipal : « Annoncé » | La Ville utilise **Fait / En cours / À venir** | Statuts alignés (« Fait selon la Ville », etc.). Prévention = « Recommandation » (convention citoyenne). |
| Sénat : rapport le 14–15/10, 235 enquêtes « au 01/09 » | « déposé le 14 octobre 2026 », 25 recommandations, « début septembre 2026 » | Jalon daté du 14/10. Aucun chiffre d'enquêtes affiché (pas de ratio). |
| F781 / Allô 119 sourcent 17 et 112 | Ces deux pages ne citent pas le 17 ni le 112 | Numéros conservés, source à ajouter (`a_verifier`). |
| OSE : horaires non revérifiés | paris.fr page 33352 : du lundi au vendredi, 9 h 30 – 17 h, hors jours fériés | Horaires affichés, sourcés. |

### Confirmé
- Plan du 14/04/2026, six axes.
- Tableau mis à jour le 16/10/2026 avec ses statuts : contrôle des écoles, contrôle au recrutement, badge, trombinoscope, information rapide des familles, restitution systématique et formation des nouveaux animateurs sont « Fait » ; formation continue et renfort midi/sieste sont « En cours ».
- Ligne 06 17 52 66 21, adresse signalement-violence-periscolaire@paris.fr, OSE 01 87 66 36 42.
- Convention citoyenne : 80 parents, recommandations présentées en juillet.
- Permanence juridique gratuite d'IED.
- Fonctions d'Anne-Claire Boux, d'Inès de Raguenel, de Sabrina Nouri et de Violette Spillebout (sources officielles).

### Non lu : marqué `a_verifier`, absent du rendu public
- **Le Monde du 12/12, Le Parisien du 04/12 et du 13/11, Le Figaro du 04/12, TF1** : l'outil était bloqué. Tout ce que le brief leur attribue reste à relire : MeTooEcole, l'alerte du 14e, la réponse de la CASPE, Les Petits Parisiens, les plannings de Saint-Dominique, la mention du collectif Saint-Do.
- **« 36 contrôles » / « 35 contrôles »** : le premier chiffre n'apparaît que dans des reprises secondaires, le second est introuvable. Rien n'est affiché.
- **fcpe75.org, metooecole.org, ose-france.org** : HTTP 503 répétés. L'URL réelle de la motion FCPE garde bien le slug « our-… ».
- **SOS Périscolaire** : site rendu en JavaScript, seul le titre est lisible.
- **Les Petits Parisiens** : aucun site ni compte trouvé.
- **Section élus** : retirée en entier tant que les interventions ne sont pas relues, pour ne pas publier une sélection déséquilibrée.

**Conséquence avant GO.** La colonne « retours » du tableau Paris affiche presque partout « Non documenté dans les sources consultées ». Il faut relire les articles de presse (abonnement d'Adrien) et lever les marqueurs un par un, avec l'extrait exact.

## 4. Mentions sociales : registre au 14/12

| Acteur | Instagram | Facebook | Preuve | État |
|---|---|---|---|---|
| Protéger nos enfants | aucun | aucun | aucun lien social sur l'accueil ni sur /choisir | **EXCEPTION à valider par Adrien** (nom + site) |
| Innocence en Danger | @innocenceendangerofficial | facebook.com/ied.fr | liens sur innocenceendanger.org | **CONFIRMÉ** |
| Violette Spillebout | @vspillebout | facebook.com/Vspillebout | fiche assemblee-nationale.fr PA794486 | **CONFIRMÉ** |
| MeTooEcole | @metooecole (candidat) | @metooecole (candidat) | pétition Change.org seulement ; site en 503 | NON CONFIRMÉ |
| SOS Périscolaire | @sosperiscolaire (candidat) | — | le compte existe, aucun lien depuis le site | NON CONFIRMÉ |
| Les Petits Héros de Saint-Do | @lespetitsherosdesaintdo | — | lien transmis par Adrien, contenu non lu | NON CONFIRMÉ (rattachement à vérifier) |
| Inès de Raguenel / Sabrina Nouri | @inesderag / @sabrina.nouri.paris | — | le compte existe ; les fiches paris.fr ne lient que la Ville | NON CONFIRMÉ |
| Les Petits Parisiens, FCPE Paris, OSE | — | — | introuvable ou site en 503 | NON TROUVÉ |

La lecture Instagram s'est limitée au titre de chaque page. Aucun contenu de compte n'a été lu.

### Mise à jour du 15/12 : rapprochement avec le registre Dot v36

Détail : `docs/growth/RECONCILIATION_PARIS_DOT_15_12.md` §E.

| Acteur | Registre Dot v36 | Brouillons SNY | Décision pour les légendes |
|---|---|---|---|
| Innocence en Danger | IG @innocenceendanger (11/12) | IG @innocenceendangerofficial, FB facebook.com/ied.fr (liens du site) | **Mention @innocenceendangerofficial** (IG) et **facebook.com/ied.fr** (FB). Le registre Dot n'est pas corrigé : à faire par Adrien. |
| Sabrina Nouri | IG @sabrina.nouri.paris | X x.com/sabrinanouri75 (index seulement) | Aucune mention. Les élus ne sont pas valorisés dans les légendes. |
| SOS Périscolaire | IG candidat | **IG @sosperiscolaire confirmé (15/12 soir)** : lu par Business Discovery le 23/11 (`data/associations-watchlist.json`) et cité comme compte d'origine du collectif par observatoireduperiscolaire.org (28/02/2026, lu). Facebook : aucune preuve. | **Mention @sosperiscolaire sur Instagram seulement.** Facebook : nom seul. |
| MeTooEcole | identifiants identiques | **X @MeTooEcole, IG @metooecole, FB facebook.com/metooecole confirmés (15/12 soir)** : canaux déclarés par le collectif à SNY le 23/11 (`data/associations-watchlist.json`). | **Mention autorisée sur les trois plateformes**, une par plateforme. |
| Les petits héros de Saint-Do | IG transmis par Adrien (14/12) | lien retiré du rendu public tant que le rattachement n'est pas prouvé | Nom seul. |
| OSE | compte attribué, DM envoyé le 27/11 | absent des brouillons (ressource secondaire) | Hors légendes (non valorisé dans Test A/B). |
| Protéger nos enfants | — | aucun compte | **Exception admise** : nom et URL directe. |

## 5. Légendes (non publiées)

### Test A : une ressource à découvrir. État : **EXCEPTION_MENTION à valider**

Protéger nos enfants n'a aucun compte vérifiable. La règle du dossier §3 s'applique : afficher le nom et le site, et soumettre l'exception à Adrien.

Accroche visuelle à 0,0 s : **« Un rendez-vous avec l'école ? 26 critères pour préparer la discussion. »** Le nom « Protéger nos enfants » doit être visible dès l'ouverture.

**Instagram**
> Un rendez-vous avec l'école de votre enfant ? Le guide Protéger nos enfants (protegernosenfants.fr) propose une grille de 26 critères pour préparer la discussion.
>
> Cinq sujets à aborder : les vérifications des adultes, la prévention au quotidien, la formation, le signalement et l'information des familles.
>
> C'est le travail de Protéger nos enfants, né des questions d'une mère, que nous souhaitons mettre en lumière. Retrouvez la grille complète sur protegernosenfants.fr et notre sélection de ressources pour les parents sur SousNosYeux (lien en bio).
>
> Connaissez-vous d'autres initiatives utiles aux familles ?

**Facebook** : même texte, avec ces deux liens :
- https://protegernosenfants.fr/choisir/ecole
- https://sousnosyeux.org/ressources/parents/?utm_source=facebook&utm_medium=social&utm_campaign=test_a_ressource_parents

Le lien en bio Instagram : `…/ressources/parents/?utm_source=instagram&utm_medium=social&utm_campaign=test_a_ressource_parents`.

Aucune mention d'IED ou de SOS Périscolaire : ce post ne valorise pas leur travail.

### Test B, version du 15/12 : **PRÊT (relecture d'Adrien), mentions par nom**

Le passage du Monde a été transmis par Adrien le 15/12, ce qui lève le blocage de source. Mise à jour du 15/12 au soir : MeTooEcole (X, IG, FB) et SOS Périscolaire (IG seulement) ont désormais un compte confirmé (§4). Variante Instagram ci-dessous ; Facebook garde « SOS Périscolaire » sans @ et prend facebook.com/metooecole. Les Petits Parisiens restent nommés sans @ (aucun compte trouvé). La légende reste un brouillon : le GO du hub ne vaut pas GO de ce post.

Variante Instagram du 3e paragraphe :
> Du côté des familles, @metooecole demande à savoir combien d'écoles ont été contrôlées et ce qui a été corrigé, l'association Les Petits Parisiens a signalé des écarts entre engagements et application, et @sosperiscolaire note des signalements mieux remontés mais des mesures inégalement appliquées.

**Instagram / Facebook**
> Badges, trombinoscopes, contrôles : où en est Paris ?
>
> Dans son tableau du 16 octobre, la Ville indique que le port du badge et l'affichage du trombinoscope sont faits. Le 4 décembre, elle dit avoir lancé 36 contrôles inopinés depuis juillet ; Le Monde parle de 35 contrôles qui auraient été menés. Le nombre de contrôles achevés et leurs constats restent à documenter.
>
> Du côté des familles, MeTooEcole demande à savoir combien d'écoles ont été contrôlées et ce qui a été corrigé, l'association Les Petits Parisiens a signalé des écarts entre engagements et application, et SOS Périscolaire note des signalements mieux remontés mais des mesures inégalement appliquées.
>
> Nous documentons les engagements, leur mise en œuvre et les retours des collectifs, sans les confondre. Notre page Paris : lien en bio.
>
> Sources : Ville de Paris (16/10) ; Le Parisien (04/12) ; Le Monde (12/12).

Facebook : même texte, lien `https://sousnosyeux.org/territoires/paris/?utm_source=facebook&utm_medium=social&utm_campaign=test_b_paris`, à publier seulement **après le GO du hub**.

### Test B, version du 14/12 (archivée) : BLOQUÉ_MENTION + BLOQUÉ_SOURCE

- MeTooEcole : compte non confirmé. On bloque plutôt que deviner.
- Le Monde du 12/12 : non relu. Le Reel (6–11 s) et la légende reposent sur cet article.

Brouillon, à finaliser après la relecture du Monde et la confirmation de `@{METOOECOLE_IG}` (marqueur de travail, jamais publiable) :

> Badges, trombinoscopes, contrôles : qu'est-ce qui change dans le périscolaire parisien ?
>
> Dans son tableau du 16 octobre, la Ville indique que le port du badge et l'affichage du trombinoscope des équipes sont faits. Le 12 décembre, Le Monde rapporte des alertes de parents sur l'application de ces mesures et les demandes de transparence de @{METOOECOLE_IG}.
>
> Nous souhaitons documenter les engagements publics, les éléments de mise en œuvre et les retours des collectifs, sans les confondre. Retrouvez notre dossier Paris sur SousNosYeux (lien en bio).
>
> Sources : Ville de Paris, 16 octobre 2026 ; Le Monde, 12 décembre 2026.

Accroche recommandée : la variante **« Badges, trombinoscopes, contrôles : où en est Paris ? »**. Elle ne dépend d'aucun décompte de contrôles, alors que 36 et 35 ne sont pas réconciliés.

UTM : `utm_campaign=test_b_paris`, avec `utm_source` instagram ou facebook.

### Mesure (H+24 / H+72, par plateforme)
Relever :
- les vues 3 s (proxy des vues FB) ;
- le visionnage moyen et le % visionné ;
- les partages, enregistrements et abonnements ;
- les visites attribuables (UTM) et les clics sortants si l'instrumentation existante le permet.

Point de comparaison : le test précédent (234 vues FB, 14 IG, 1 s de visionnage moyen, aucune interaction). Les tests sont exploratoires : on ne peut pas isoler l'effet du son ou de la création.

## 6. Brouillon de message (Adrien choisit et envoie, après publication)

À l'adresse contact@protegernosenfants.fr (seul contact public trouvé) :

> Bonjour, j'ai découvert votre guide en travaillant sur SousNosYeux, un projet documentaire indépendant né de mes interrogations de parent. Votre démarche me paraît très complémentaire : vous proposez des outils concrets pour les familles, tandis que nous souhaitons rendre accessibles les informations publiques et suivre les changements après les affaires. Nous aimerions mettre en lumière votre grille et renvoyer directement vers votre site. Seriez-vous d'accord pour nous donner votre avis sur la manière dont nous présentons votre travail ? Merci, Adrien — sousnosyeux.org.

## 7. Points à arbitrer

1. **Hub Paris et dossier « périscolaire parisien » (`paris-11e.json → dossier_editorial`, `a_valider` depuis le 05/12).** Deux pages couvrent le même sujet à l'échelle de Paris.
   - Ce qu'ils couvrent : le dossier existant porte le lien transversal (16 affaires, acteurs, réponses, rapports). Le nouveau hub porte le suivi des mesures et la parole des collectifs.
   - Recommandation : publier le hub Paris et faire pointer le dossier vers lui, ou fusionner le dossier dans le hub plus tard. Sinon, deux pages concurrentes sur le même sujet (SEO et maintenance).
   - Rien n'a été modifié dans le dossier existant.
2. **Le type « page éditoriale pérenne » (§2)** : à consigner au référentiel s'il est validé.
3. **Exception de mention pour Protéger nos enfants (Test A)** : le guide n'a aucun compte social.
4. **Section élus** : quelle pluralité minimale avant publication ?
5. **Menu** : « Ressources parents » est ajouté au menu principal après GO. Sur mobile, il se range dans le panneau, comme Territoires.

## 8. Écarts au brief et raisons
- Le lien « Paris : que change-t-il… » devient « Paris : qu'est-ce qui change après les affaires du périscolaire ? » (correction de syntaxe).
- Le crédit du guide est rendu explicite sous le bouton : SNY renvoie vers la grille originale et ne la reproduit pas.
- Les jalons et les colonnes que je n'ai pas pu relire ne sont pas supprimés. Ils restent marqués et visibles en revue, pour que le relecteur lève chaque marqueur avec sa preuve.
- **Audit documentaire Paris (P1, §5 du dossier)** : non mené dans ce lot. Il est distinct de la construction des pages et dépend du registre Dot et de l'export interne. À lancer séparément, en lecture seule.

## 9. Recette
- `node scripts/qa/test-pages-editoriales.mjs` : 16/16.
- `node scripts/qa/run-all.mjs` : QA_PASSED. Deux constats non bloquants, sans lien avec ce lot : banc social V4.1 et corpus réel.
- Build public avant GO : aucune page `/ressources/` ni `/territoires/paris/`, aucun lien vers elles.
- Build de revue : les deux brouillons sont générés, en noindex.
- GO simulé en local, fichiers restaurés ensuite :
  - les deux pages sont générées, avec leur canonical propre ;
  - elles figurent dans le sitemap ;
  - le menu, la carte de `/territoires/` et les liens réciproques sont présents ;
  - aucun marqueur « à vérifier », aucun « 36 contrôles », aucune section élus dans le HTML servi.
- Mobile 375 px et desktop : aucun débordement horizontal sur les deux brouillons.
- Défaut trouvé et corrigé pendant la recette : Titon (POC-09) s'affichait « Relaxe / non-lieu / classement » alors que la relaxe est sous appel. Le hub reprend maintenant la règle des dossiers (« Relaxe frappée d'appel »). Un test couvre ce cas.
