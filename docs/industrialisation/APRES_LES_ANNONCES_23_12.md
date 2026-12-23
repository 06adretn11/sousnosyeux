# Après les annonces — évolution éditoriale et graphique des propositions sociales (23/12/2026)

Branche `feat/apres-les-annonces` (depuis `main` 0f3206d8). **Rien n'est fusionné, déployé, appliqué en base ni publié.** Ce document est la restitution de la mission : il sépare ce qui est **démontré** (tests, rendus réels), **simulé** (matière réelle, sans base), **à vérifier après déploiement** et ce qui relève d'un **choix éditorial** à trancher par Adrien.

Question directrice : « Qu'est-ce qui a réellement changé pour les enfants dans mon école ? » — posée sur un ton interrogatif, jamais au-delà de ce qu'une source publique établit.

---

## A. Diagnostic du circuit réel (avant)

| Couche | Constat | Nature |
|---|---|---|
| Qualification | Le relais ne voyait que l'actualité judiciaire (`new_case` / `case_update`). Toute la matière validée de la page Paris (tableau des engagements, suivi des propositions, prises de parole, contacts) était **invisible** au social. | qualification |
| Base | Les contraintes CHECK `type_event in ('new_case','case_update')` (025/026) interdisent d'enregistrer autre chose. | transmission |
| Composition | Un seul visuel `ig-v1` portrait, **joint tel quel à X** (recadré en 16:9 par X). Pas de famille graphique hors actualité, aucune question, aucun tampon. | composition |
| Pause | Aucun mécanisme de jour de pause : un GO donné le 23/12 pouvait partir le 24 ou le 25. | transmission |
| Telegram | Ni « pourquoi aujourd'hui », ni angle, ni apport SNY, ni distinction nouveau/reprise. | composition |
| Plafonds | Pas de plafond global injustifié : pare-feu par affaire (1/jour par thème), Instagram 3 par passage (report simple). **Aucun changement** apporté. | — |

Les critères de publication des fiches **n'ont pas été touchés** (consigne §3).

## B. Écarts entre la demande et le livrable

| Demande | Livré | Écart / raison |
|---|---|---|
| Angles A–I, structure accroche → fait attribué → apport SNY → question → renvoi → invitation | Oui (`apres-annonces.mjs`), contrôleur indépendant de résidu (tout mot hors segment validé ou liste fermée est refusé) | — |
| Mix fond 50/25/25 | Appliqué en priorité souple dans la sélection | Sur la matière actuelle, **100 % analyse** : ressources et acteurs sont pris par Muse (voir F). |
| Premier commentaire Facebook | Composé et montré dans Telegram, **hors GO** | Le client Buffer du dépôt ne publie pas de commentaire : à poster à la main. Pas de nouvelle intégration (consigne). |
| Reel 10–15 s | Storyboard 13 s + 3 écrans 1080×1920 rendus | Montage vidéo non reconstruit (consigne §9). |
| Cadence 8–12/semaine/réseau | Pare-feu fond 2/réseau/jour, espacement 4 h par réseau | Le fond seul ne l'atteint pas sur la matière actuelle (voir F) : le volume dépend de la matière nouvelle. |
| Collectif du Perreux | **Rien** : aucune donnée, aucune automatisation, aucune inférence | Garde **générique** `sensible` / `accord_diffusion` (vaut pour tout acteur), test 18c. |

## C. Changements

**Éditorial (pur, testable)**
- `scripts/lib/apres-annonces.mjs` — sujets lus dans `data/pages-editoriales/paris.json` (éléments `a_verifier` et sources `acces`/`lecture` exclus) ; qualification (angle A–I, type, déclencheur, réponse qui remplace la question, absences contredites retirées **phrase par phrase**, reprise seulement avec un élément daté après la publication précédente, coordination Muse ±3 j, pause) ; composition Instagram/Facebook (≤ 2200, on retire des acteurs, jamais on ne coupe), X (≤ 280 pondérés, URL SNY seule, l'étape la plus récente seulement pour un suivi), premier commentaire, cartes, storyboard, présentation Telegram ; sélection du jour (1, une 2e seulement si autre famille, autre thème, aucune source récente commune, autre déclencheur).
- `scripts/lib/visuels-sny.mjs` — gabarit `sny-v2`, familles A–G + N (actualité), 7 illustrations recadrées des vagues (`scripts/assets/illustrations/`), tampon (FAIT / EN COURS seulement si la Ville l'écrit, périmètre non mixte, auteur et date), contrôle de débordement (jamais de texte coupé), typographie française (insécables).
- Budgets mesurés au rendu réel : pied ≤ 40 car. (portrait/Reel), ≤ 72 (paysage), sinon pied court « Dossier Paris · SousNosYeux » ; chronologie D raccourcie par ses étapes **les plus anciennes** (≤ 700 / 600 car.).

**Circuit (même chaîne, aucun dispositif nouveau)**
- Actualité : visuel `sny-v2` famille N ; **X reçoit sa composition 1600×900** (plus de recadrage) ; Telegram montre les deux visuels exacts et une ligne d'angle.
- `scripts/lib/pauses-sociales.mjs` + `data/social-pauses.json` : 24/12, 25/12, 31/12, 01/01 (heure de Paris). Aucune proposition, aucun GO exécuté ; un GO donné avant une pause est refermé à la reprise (nouveau GO nécessaire) ; la matière est réévaluée à la reprise.
- `scripts/lib/relais-fond.mjs` (**inerte** : `SNY_RELAIS_FOND=1` + migration 036) : proposition `type_event 'fond'`, `case_id 'territoire:paris'`, un bouton GO par réseau sur la même proposition, expiration 48 h, une passe par jour, jamais plus de 2 ouvertes ; publication après **recontrôle complet** (matière identique, recomposition aux mêmes empreintes, image distante aux mêmes octets et dimensions), pare-feu 2/réseau/jour, espacement 4 h par réseau, même journal `diffusions_sociales`, même `diffuserCanal`.
- `supabase/migrations/036_relais_fond_type_event.sql` — **non appliquée** ; appliquée seulement par l'action manuelle `appliquer-migration-036` du workflow `sny-diffusion` (porte QA sociale d'abord), soit `diffuser-social.mjs --appliquer-migration --avec-036`.
- Workflow `sny-clics` : la variable GitHub `SNY_RELAIS_FOND` est transmise à l'étape du relais ; **absente ⇒ inerte**.
- `data/social-calendrier-muse.json` — calendrier **prévisionnel** des vagues (visibilité partielle, voir I).

**Doctrine**
- `REFERENTIEL_EDITORIAL.md` 1.4 / **P9** : le relais de fond est le **seul** moteur social autorisé à lire la matière publiée des pages pérennes ; P2 inchangé (le GO d'une page ne vaut jamais GO social). Garanties A–F inchangées. **À valider à la fusion.**

## D. Recette — démontré

- **QA complète** : référence sur `main` = 93 étapes PASSED ; branche = **94 PASSED** (+ `test-apres-annonces`), 0 FAILED, `QA_PASSED`. Les 5 constats corpus préexistants (non bloquants) sont inchangés.
- **`test-apres-annonces.mjs` : 84/84**, dont les 20 cas de la mission (1–2 actualité judiciaire hors fond · 3 parole + relecture humaine · 4 fait sans bilan · 5 réponse positive documentée · 6 recrutement ≠ postes pourvus · 7 formation sans remplaçants · 8 proposition non adoptée · 9 absence ≠ inaction · 10 information dans une autre source · 11 question obsolète · 12 reprise pertinente · 13 reprise sans nouveau · 14 plusieurs actualités · 15 fond + actualité · 16 pause · 17 information pendant la pause · 18 acteur sensible · 19 GO ancien après changement de gabarit · 20 média différent ⇒ rien ne part), le circuit de bout en bout (E1–E13) et les cas limites (texte long, X, typographie, carte altérée, budgets).
- Tests existants alignés sur le nouveau contrat (deux photos, X avec son image) : `test-relais-social`, `test-relais-instagram`, `test-format-abonnement`.

**Défauts trouvés par la recette et corrigés** : « 200 postes autorisés » pris pour une réponse à « combien de postes **pourvus** ? » ; « violences **faites** aux enfants » lu comme un statut « fait » (tampon supprimé) ; absence contredite retirée segment entier ; empilement de propositions ; 4 cartes D refusées au rendu (pied trop long, chronologie trop haute) ; X d'un suivi qui publiait une étape ancienne ; ligne « illustration » inexacte ; département coupé à son trait d'union (famille N).

## E. Avant / après chiffré (simulé, matière réelle, aucune base)

| | Avant | Après |
|---|---|---|
| Sujets de fond proposables | 0 | 17 composés, 17 conformes au contrôleur, 16 avec X |
| Familles de cartes | 1 (`ig-v1`) | A ×7, D ×7, C, E, F (+ N pour l'actualité) |
| Visuel X | portrait recadré | 1600×900 composé |
| Jours de pause protégés | 0 | 4 |
| Propositions de fond du 23/12 au 18/01 (hypothèse haute : chaque proposition publiée) | 0 | **5** (23/12, 26, 27, 28, 29/12), puis **0** : la matière est épuisée sans reformulation ; 12 sujets laissés à Muse |

Galerie : **48 rendus réels** (4 avant, 44 après) — `PR/apres-les-annonces/SNY_Apres_les_annonces_galerie_mobile.pdf` et `SNY_Apres_les_annonces_medias.zip` (dossier local, non versionné).

## F. Limites

- **Volume** : sur la matière actuelle (vérifiée le 19/12), le fond produit 5 propositions puis s'arrête. C'est voulu (§11 : une reprise exige une information nouvelle) ; la cadence 8–12/semaine dépendra de la matière nouvelle (Dot, veille, mises à jour de la page) et de l'actualité.
- **Mix** : ressources et acteurs = 0 % sur la période, parce que Muse traite les contacts (26/12) et la parole (sujet 07). Voir la décision G2.
- **Premier commentaire** : non publié par le circuit (Buffer, client du dépôt).
- **Muse** : visibilité partielle (calendriers transmis, pas la programmation Buffer réelle). Les CSV V1 contiennent des relances J+1/J+3 calculées sur des jours de pause : **à corriger côté Muse**.
- **GO pendant une pause** : refermé à la reprise (prudence). Une proposition du 23/12 expire le 25/12 : sans GO le 23, elle est perdue et la matière est reproposée le 26.
- **Instagram** : la proposition de fond porte son propre bouton Instagram ; le circuit Instagram d'actualité ne lit jamais une ligne de fond.

## G. Choix éditoriaux à trancher (Adrien)

1. **P9** (lecture des pages pérennes par le relais de fond) — proposé, à valider à la fusion.
2. **Ressources « intemporelles »** : faut-il autoriser la reprise à l'identique d'une ressource pratique (contacts) après un délai, contrairement à §11 ? Non implémenté.
3. **Tampon FAIT** : réservé à un statut écrit par la Ville, daté, périmètre non mixte. Aucun FAIT n'est apposé sur un statut rapporté par un tiers.

## H. Non-régression

Actualité : mêmes critères, mêmes pare-feux, même GO par réseau ; seuls changent le gabarit (N) et l'image X. Un GO donné sur `ig-v1` devient obsolète au passage `sny-v2` (l'empreinte inclut le gabarit) : **une proposition en attente au déploiement devra être reproposée**. Les circuits d'actualité excluent `type_event = 'fond'`. `diffuserCanal` n'a que trois appelants, tous REVIEW.

## I. À vérifier après déploiement

- Premier passage réel : deux photos dans Telegram (portrait puis X), X publié avec l'image 1600×900, Buffer accepte l'image paysage.
- Pause du 24/12 observée dans le journal (`pause éditoriale`).
- Fond (seulement après 036 + drapeau) : un message, trois boutons, un post par GO, espacement visible dans le journal.

## J. Recommandation de mise en production

1. Fusionner la branche **sans** le drapeau : l'actualité passe en `sny-v2` + image X dédiée ; la pause protège le 24–25/12 et le 31/12–01/01. Prévenir que les GO en attente au moment du déploiement seront reproposés.
2. Après observation d'un passage réel : lancer l'action `appliquer-migration-036` (sny-diffusion), puis créer la variable GitHub `SNY_RELAIS_FOND = 1` — de préférence **après** la pause du 1er janvier.
3. Transmettre à Muse : jours de pause (relances V1), et le calendrier prévisionnel à tenir à jour dans `data/social-calendrier-muse.json`.

---
*Sécurité* : aucun secret, aucune donnée personnelle dans les journaux ou le code ; aucun accès réseau nouveau (rendu local, hébergement et Buffer existants) ; rien au démarrage ; aucune élévation de privilèges.
