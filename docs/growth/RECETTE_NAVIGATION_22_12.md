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
| 720–1080 | **En-tête déborde** jusqu'à 883 / 1 004 / 1 141 / 1 217 px, masqué par la carte | OK — compact jusqu'à 879, en ligne dès 880 |
| 1280, 1440 | OK | OK |

Largeurs mesurées : 320, 359, 360, 375, 390, 412, 719, 720, 768, 800, 844×390, 879, 880, 959, 960, 1024, 1080, 1280, 1440. **Après : 0 débordement, 0 chevauchement.** Les 92 pages du sitemap, à 320 et 768 px avec tous les `<details>` ouverts : **0 débordement** (un défaut trouvé et corrigé sur `/territoires/paris/` à 320 px : grilles `minmax(19rem, 1fr)` → `minmax(min(19rem, 100%), 1fr)`, CSS seule).

Comportement retenu :
- **Compact (< 880 px)** : logo + Menu. Panneau = 4 parcours, puis Le projet, Méthodologie, Mentions légales, Nous contacter, réseaux. Hauteur bornée à l'écran (`100dvh` − en-tête − zone sûre), défilement interne : à 844×390 le panneau défile et le dernier lien est atteignable. `aria-expanded`, Échap (focus rendu au bouton, vérifié), clic extérieur, sortie au clavier, fermeture au passage en large.
- **Large (≥ 880 px)** : 4 parcours + Nous contacter + réseaux. Seuil mesuré : à 880 px il reste 84 px libres (marge pour une taille de texte agrandie) ; zoom 200 % sur 1280 px = 640 px → compact.
- Le bandeau social de 41 px sous l'en-tête est supprimé (les réseaux sont dans le panneau) ; `index.astro` ne le mesure plus (`--above-map-h`, ResizeObserver inchangé pour la bande d'info et les filtres).
- Le seuil vit **seulement en CSS** : le script ferme le panneau quand le bouton n'est plus affiché (plus de `matchMedia` dupliqué).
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

Anomalie notée, non traitée (préexistante, sans effet) : le build journalise « HTML introuvable : 1 » pour le sitemap (même valeur sur main).

## 5. Production et Search Console

- `scripts/seo/audit-servi.mjs` sur la production (22/12, 12:49 UTC) : 92 URL, 92 en 200, 0 non indexable servie, 0 orpheline, 0 page sans JSON-LD, profondeur max 2. 65 titres > 65 caractères (doctrine D-01, hors mandat).
- Search Console : pas d'accès direct depuis ce poste (secrets en CI seulement, non utilisés). Lecture du rapport hebdomadaire S52 (PR 249, mesure GSC du run 50839486323, 21/12) : **89/92 indexées** ; hors index : `/territoires/landes/`, `/affaires/fr-2026-0157/` (inconnues), `/articles/` (**découverte, non indexée** — page de 94 mots à l'époque ; le sommaire Comprendre l'enrichit). **Canonique retenue par URL : inconnue** (non exposée par le rapport). Impressions/clics 7 j : 121 / 7 (12–18/12) contre 154 / 7 (05–11/12).
- Le job `mesure-seo` échoue par délai : correctif en PR 248 (non doublé ici).

## 6. Captures

`docs/growth/navigation-22-12/` — avant (main) / après, carte et Comprendre, à 375×812, 390×844, 844×390, 1024×768, plus le menu ouvert. Capturées par émulation DevTools (la capture headless simple rognait les largeurs < 500 px).

## 7. Décisions résiduelles

1. **Mise en ligne** : fusion de la PR (déploiement automatique). Après déploiement : relire les pages servies, refaire les parcours, puis feu vert technique par URL pour la campagne.
2. **`/articles/` dans la Search Console** : après déploiement, demander son indexation (geste manuel, 1 min) — page désormais substantielle.
3. Titres > 65 caractères : reste un arbitrage de doctrine (D-01).
