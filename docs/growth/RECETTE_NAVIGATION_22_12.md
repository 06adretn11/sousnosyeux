# Recette — navigation, mobile et découvrabilité (22/12/2026)

Mandat : `SNY_02_Navigation_SEO.md` (base auditée `e572192f`). L'archive annoncée (`02_Site.md` + `SNY_navigation.patch`) n'était pas présente sur le poste : le correctif a été **réécrit sur `origin/main` (`b9a07cc9`)** à partir du mandat, avec l'architecture retenue Carte · Territoires · Parents · Comprendre. Entre le 20/12 et le 22/12, main n'a reçu aucun changement de navigation (seulement des publications de fiches et la clôture de la veille).

Tout ce qui suit est **local** (build public sans `SNY_DRAFTS`), sauf mention « production ».

## 1. Défaut reproduit et corrigé

Mesure automatique (iframes à la taille exacte, polices chargées) : rectangles de chaque commande de l'en-tête, chevauchements, éléments hors de la fenêtre **même masqués** (`overflow-x: hidden` de la carte), menu ouvert / dernier lien / Échap.

| Largeur | Avant (main) | Après |
|---|---|---|
| 320 | OK (contact masqué) | OK |
| 360–390 | **Bouton Menu hors écran** (droite à 404 px) | OK — logo + Menu |
| 412–719 | OK, Articles + contact + Menu serrés | OK — logo + Menu |
| 720–1080 | **En-tête déborde** jusqu'à 883 / 1 004 / 1 141 / 1 217 px, masqué par la carte | OK — compact jusqu'à 959, en ligne dès 960 |
| 1280, 1440 | OK | OK |

Largeurs mesurées : 320, 359, 360, 375, 390, 412, 719, 720, 768, 800, 844×390, 879, 880, 959, 960, 1024, 1080, 1280, 1440. **Après : 0 débordement, 0 chevauchement.** Les 92 pages du sitemap, à 320 et 768 px avec tous les `<details>` ouverts : **0 débordement** (un défaut trouvé et corrigé sur `/territoires/paris/` à 320 px : grilles `minmax(19rem, 1fr)` → `minmax(min(19rem, 100%), 1fr)`, CSS seule).

Comportement retenu :
- **Compact (< 960 px)** : logo + Menu. Panneau = 4 parcours, puis Le projet, Méthodologie, Mentions légales, Nous contacter, réseaux. Hauteur bornée à l'écran (`100dvh` − en-tête − zone sûre), défilement interne : à 844×390 le panneau défile et le dernier lien est atteignable. `aria-expanded`, Échap (focus rendu au bouton, vérifié), clic extérieur, sortie au clavier.
- **Large (≥ 960 px)** : 4 parcours + Nous contacter + réseaux + Menu, qui n'ouvre alors que Le projet, Méthodologie, Mentions légales. Ajouté avant fusion : sur la carte en desktop, « Le projet » n'était plus qu'au pied de page, sous la ligne de flottaison et à **191 tabulations** ; il est désormais à 1 tabulation du bouton. Seuil mesuré : à 960 px il reste 92 px libres ; zoom 200 % sur 1280 px = 640 px → compact.
- Le bandeau social de 41 px sous l'en-tête est supprimé (les réseaux sont dans le panneau) ; `index.astro` ne le mesure plus (`--above-map-h`, ResizeObserver inchangé pour la bande d'info et les filtres).
- Le seuil vit **seulement en CSS** (plus de `matchMedia` dupliqué) : le même bouton et le même panneau servent aux deux formats.
- Pied de page : même source de liens (4 parcours + secondaire), retour à la ligne autorisé (il était `nowrap` dès 720 px).

## 2. Parcours (URL inchangées)

| Entrée | URL | Rôle |
|---|---|---|
| Carte | `/` | Localiser une affaire, ouvrir sa fiche. Ancres et liens directs inchangés (148 ancres internes vérifiées). |
| Territoires | `/territoires/` | Chercher par lieu. Paris (`/territoires/paris/`) et Paris 11e restent deux entrées distinctes (inchangé). |
| Parents | `/ressources/parents/` | Agir : `#preparer`, `#parler`, `#vers-qui` (inchangé). |
| Comprendre | `/articles/` | **Sommaire des lectures** : chaque entrée porte son périmètre (« Article · national », « Dossier local · Paris ») et la question traitée. Articles : liste dynamique du registre. Dossiers : publiés seulement (GO consigné), chacun une fois ; Paris 7e/15e (`a_valider`) n'apparaît pas. Encadré distinct vers les trois parcours Parents (libellés approuvés de la page Parents). |

Introductions et liens réciproques des deux pages parisiennes : **déjà présents** sur main (`#approfondir` ↔ « Ce dossier approfondit la page… »), aucun texte approuvé modifié. Fil de l'article : « Comprendre » au lieu de « Articles ».

## 3. Défaut corrigé en passant : meta description de l'article loi

La v3 de l'article ouvre sur une note en italique (« *Article mis à jour le 19 décembre 2026… ») que l'extracteur prenait pour le chapô : c'était la **meta description servie en production** et la ligne affichée dans le sommaire. L'extracteur ignore désormais un paragraphe entièrement en italique ; la description devient la première phrase réelle (« Le Parlement a définitivement adopté, le 17 décembre 2026, … »). Le corps figé, l'empreinte et le registre sont inchangés.

## 4. Découvrabilité (local)

Exploration des liens HTML depuis `/` : **92 pages atteintes = 92 URL du sitemap**, 0 hors sitemap, 0 non atteinte, 0 canonique divergente, aucun `noindex` sur les pages listées. Sitemap **identique** à celui de main (92 URL). `revue-parents` (noindex) et brouillons non atteints. Ni `X-Robots-Tag` dans `_headers` ni en production ; `robots.txt` autorise Googlebot.

| URL | H1 | Promesse | Prof. | Liens entrants hors nav |
|---|---|---|---|---|
| `/` | Affaires dans les lieux d'accueil des mineurs : la carte et les sources | Localiser une affaire | 0 | 83 |
| `/territoires/` | Dossiers et accès territoriaux | Chercher par lieu | 1 | 1 |
| `/territoires/paris/` | Périscolaire à Paris : après les affaires, qu'est-ce qui change ? | Mesures, collectifs, contacts à Paris | 2 | 4 |
| `/territoires/paris/periscolaire/` | Violences dans le périscolaire parisien : quelles réponses institutionnelles ? | Chronologie des réponses et sources | 2 | 20 |
| `/territoires/paris-11e/` | Comprendre les affaires du 11e arrondissement | Entrée géographique 11e | 2 | 9 |
| `/ressources/parents/` | Protection des enfants : des ressources pour les parents | Agir | 1 | 3 |
| `/articles/` | Comprendre : articles et dossiers | Sommaire des lectures | 1 | 1 |
| `/articles/loi-protection-des-enfants-2026/` | Protection des enfants : ce qui va changer… | Ce que prévoit le texte, calendrier | 2 | 1 |

Depuis la carte, hors ouverture du menu : lectures et Paris en **2 choix** (Comprendre → article / dossier ; Territoires → Paris).

« HTML introuvable : 1 » (présent sur main) : c'était la **404**, annoncée par Astro sous `404/` mais écrite en `404.html`. Elle sortait du sitemap **par absence** au lieu de sa règle. Corrigé avant fusion : la page est lue et exclue par règle. Journal final : `92 URL ; exclues : 2 (technique, noindex)`, aucune page introuvable ; les pages manquantes seraient désormais nommées.

## 5. Contrôle `Article` du test sitemap (non-assouplissement)

`test-sitemap-canonical` échouait sur main depuis la publication du 19/12 : le type `Article` de `/articles/<slug>/` n'était pas prévu. Il est admis **seulement** sur une page d'article indexable, avec une liste fermée de propriétés, `url` = `mainEntityOfPage` = canonical, `headline` = H1 servi, `description` = meta description, dates ISO, éditeur = SNY. Les contrôles communs (og:url = canonical, Open Graph, polices) s'appliquent avant et ne sont levés pour aucun type ; le contrôle canonique/sitemap/noindex est inchangé.

## 6. Mise en production (22/12/2026)

- **CI** : `sny-qa-pr` verte sur le SHA exact fusionné `62260777` (run 51067659537), après intégration de main (PR 248 et 251) ; `run-all` local : `QA_PASSED`. Fusion par `gh pr merge --match-head-commit`.
- **SHA déployé** : `8d10375d` (merge de la PR 250), build Cloudflare Workers réussi à 13:23:49Z. Assets `/_astro/*` servis identiques au build local du même arbre ; **HTML servi identique au build, octet pour octet : 92/92 pages**.
- **Contenus approuvés** : texte du `<main>` identique avant/après sur **90/92 pages** ; les 2 écarts sont voulus (`/articles/` refondue ; article loi : seul le fil « Articles » → « Comprendre » change, corps identique).
- **URL historiques** : formes sans barre finale → 307 vers la forme canonique (comportement Cloudflare inchangé) ; Paris 11e, dossier périscolaire, Parents, fiches → 200 ; page inexistante → 404.
- **SEO servi** (`audit-servi.mjs`, 13:25 UTC) : 92 URL, 92 en 200, 0 non indexable servie, 0 orpheline, 0 injoignable, H1 unique partout, 0 page sans JSON-LD. Exploration depuis `/` : 92/92 atteintes, 148 ancres OK, 0 canonique divergente ; Paris, dossier et article à profondeur 2. `robots.txt` : `User-agent: *` autorisé + `Sitemap` ; aucun `X-Robots-Tag`.
- **`/articles/`** : title « Comprendre : articles et dossiers — sousnosyeux », description alignée (articles nationaux + dossiers locaux). Article loi : meta description = première phrase réelle.
- **Navigation servie** (Carte, Territoires, Parents, Comprendre × 320, 390, 768, 1024, 1440 et 844×390) : 0 débordement, 0 chevauchement, rubrique active correcte, menu ouvert (11 liens en compact, 3 en large), dernier lien visible, défilement en paysage, Échap ferme et rend le focus — partout.
- **Search Console** : accès direct indisponible depuis ce poste. Dernière mesure (S52, 21/12) : 89/92 indexées ; `/articles/` découverte non indexée ; canonique retenue par URL **inconnue**. Effet de la refonte non mesurable avant le contrôle du lundi 28/12.

## 7. Captures

- `docs/growth/navigation-22-12/` — avant (main) / après en local, carte et Comprendre, 375×812, 390×844, 844×390, 1024×768, menu ouvert.
- `docs/growth/navigation-22-12/production/` — **production**, 4 parcours × 320, 390, 768, 1024, 1440, plus le menu ouvert sur la carte.

Émulation DevTools : la capture headless simple rognait les largeurs < 500 px.

## 8. Reste à faire

1. Search Console : demander l'indexation de `https://sousnosyeux.org/articles/` (geste manuel, 1 min).
2. Titres > 65 caractères : arbitrage de doctrine (D-01), hors mandat.
