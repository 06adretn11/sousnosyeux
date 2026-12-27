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
- `scripts/lib/pauses-sociales.mjs` + `data/social-pauses.json` : 24/12, 25/12, 31/12, 01/01 (heure de Paris). Aucune proposition, aucun GO exécuté ; **un GO donné avant une pause n'est pas annulé par elle** (arbitrage du 26/12) : il attend, puis passe le recontrôle habituel ; la matière est réévaluée à la reprise.
- `scripts/lib/relais-fond.mjs` (**inerte** : `SNY_RELAIS_FOND=1` + migration 037) : proposition `type_event 'fond'`, `case_id 'territoire:paris'`, un bouton GO par réseau sur la même proposition, expiration 48 h, au plus 2 propositions ouvertes et 2 créées par jour (le surplus reste dans le stock, réexaminé au passage suivant) ; publication après **recontrôle complet** (matière identique, recomposition aux mêmes empreintes, image distante aux mêmes octets et dimensions), pare-feu 2/réseau/jour, espacement 4 h par réseau, même journal `diffusions_sociales`, même `diffuserCanal`.
- `supabase/migrations/037_relais_fond_type_event.sql` — **non appliquée** ; appliquée seulement par l'action manuelle `appliquer-migration-037` du workflow `sny-diffusion` (porte QA sociale d'abord), soit `diffuser-social.mjs --appliquer-migration --avec-037`.
- Workflow `sny-clics` : la variable GitHub `SNY_RELAIS_FOND` est transmise à l'étape du relais ; **absente ⇒ inerte**.
- `data/social-calendrier-muse.json` — donnée de **campagne** temporaire, avec un statut par sujet (prevue, proposee, reportee, diffusee, annulee, incertain) ; rien n'est codé dans le moteur.

**Doctrine**
- `REFERENTIEL_EDITORIAL.md` 1.4 / **P9** : le relais de fond est le **seul** moteur social autorisé à lire la matière publiée des pages pérennes ; P2 inchangé (le GO d'une page ne vaut jamais GO social). Garanties A–F inchangées. **GO d'Adrien du 26/12/2026** ; registre `E4-SOCIAL-FOND-PERENNE` et `E4-SOCIAL-PAUSES`.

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
- **Muse** : visibilité partielle (calendriers transmis, pas la programmation Buffer réelle). ~~Les CSV V1 contiennent des relances J+1/J+3 sur des jours de pause : à corriger côté Muse.~~ **Corrigé le 26/12 : erreur d'interprétation.** Les colonnes J+1/J+3 sont des **mesures de performance privées**, pas des publications (24/12 : 3 mesures, 31/12 : 6) ; aucune publication n'est prévue sur les 4 dates exclues ; aucune correction Muse n'est nécessaire.
- **GO pendant une pause** : ~~refermé à la reprise~~ **conservé** (arbitrage du 26/12) : il attend la reprise et passe le recontrôle complet ; seul un GO expiré, modifié ou devenu obsolète est refermé et reproposé.
- **Instagram** : la proposition de fond porte son propre bouton Instagram ; le circuit Instagram d'actualité ne lit jamais une ligne de fond.

## G. Choix éditoriaux à trancher (Adrien)

1. **P9** — **tranché le 26/12 : GO** (voir K).
2. **Ressources « intemporelles »** — **tranché le 26/12 : GO**, délais expérimentaux par nature (voir K).
3. **Tampon FAIT** : réservé à un statut écrit par la Ville, daté, périmètre non mixte. Aucun FAIT n'est apposé sur un statut rapporté par un tiers.

## H. Non-régression

Actualité : mêmes critères, mêmes pare-feux, même GO par réseau ; seuls changent le gabarit (N) et l'image X. Un GO donné sur `ig-v1` devient obsolète au passage `sny-v2` (l'empreinte inclut le gabarit) : **une proposition en attente au déploiement devra être reproposée**. Les circuits d'actualité excluent `type_event = 'fond'`. `diffuserCanal` n'a que trois appelants, tous REVIEW.

## I. À vérifier après déploiement

- Premier passage réel : deux photos dans Telegram (portrait puis X), X publié avec l'image 1600×900, Buffer accepte l'image paysage.
- Pause du 24/12 observée dans le journal (`pause éditoriale`).
- Fond (seulement après 037 + drapeau) : un message, trois boutons, un post par GO, espacement visible dans le journal.

## J. Recommandation de mise en production

Remplacée par K.6 (deux décisions séparées).

## K. Consolidation du 26/12/2026 (arbitrages d'Adrien)

### K.1 Arbitrages intégrés
| # | Arbitrage | Exécution | Preuve |
|---|---|---|---|
| 1 | P9 : GO | Référentiel 1.4 (P9 réécrit, GO daté), registre `E4-SOCIAL-FOND-PERENNE` ; la règle exécutée est vérifiée contre la règle écrite (le lecteur ne charge que `paris.json` et `ressources-parents.json`, statut `publie`). Aucun changement des critères de publication des fiches ; aucune autorisation de diffusion. | `test-pages-editoriales`, `test-registre-regles`, F1–F6 |
| 2 | Élargir la matière | Inventaire (K.2) ; `ressources-parents.json` lu **directement** (aucune lecture de HTML) : interlocuteurs (carte E), cinq questions, initiative présentée, BD de prévention, collectifs et associations. | F1–F9 |
| 3 | Reprises | `DELAIS_REPRISE_J` : contacts 21, conseils 21, association 30, méthodologie 30, analyse 30 (ou élément nouveau) ; actualité / parole : jamais sans évolution datée. Comptés depuis la dernière diffusion **effective** (journal `diffusions_sociales`, ou Muse « diffusee »), **réseau par réseau** ; seuils, jamais obligations ; reprise à l'identique (mêmes textes, mêmes cartes) ; page vérifiée il y a > 90 j ⇒ aucune reprise ; garde-fous rappelés dans Telegram ; un GO par réseau. | D1–D8, 13a–13b |
| 4 | Volume | « Une passe par jour » remplacée par : au plus 2 ouvertes et 2 créées par jour ; le surplus est **conservé** et réexaminé (jamais perdu). Simulations K.3. | E13, E13b |
| 5 | Pauses | Aucun GO annulé du seul fait d'une pause (trois relais) ; trace `NOTE_GO_PAUSE` ; recontrôle complet à la reprise ; aucun rattrapage. Correction de mon interprétation Muse (F). | 17b, E12–E12c |
| 6 | Muse | Statuts par sujet dans la donnée de campagne ; statut inconnu ou date passée non confirmée ⇒ opportunité **conservée** avec alerte de coordination ; « diffusee » ⇒ délai de reprise ; « annulee » ignorée ; rien de codé dans le moteur. | M1–M7 |
| 7 | Premier commentaire | Bloc Telegram « ✍️ À PUBLIER MANUELLEMENT (Muse) — premier commentaire Facebook », texte exact prêt à copier ; le contrôleur refuse un post Facebook qui renverrait « ci-dessous » / « en commentaire » hors de la phrase fixe. | E5b, F8 |
| 8 | Validation graphique | Galerie régénérée par le moteur modifié (K.4). | PDF + archive |
| 9 | Sûreté du déploiement | Numéro 036 pris par la PR 223 ⇒ migration renommée **037** ; rebase sur `main` ; contrôle « en vol » en lecture seule (K.5). | K.5 |
| 10 | QA | Suite complète sur le SHA final (K.7). | |

**Défauts trouvés pendant la consolidation et corrigés** : (1) un réseau jamais diffusé mais **sans format** (X sans variante ≤ 280) rendait un sujet « éligible » chaque jour — révélé par la simulation (37 « reprises » fantômes sur 27 jours) ; (2) la carte B (réponse chiffrée) attribuait en pied le chiffre à la source du **document**, pas à la sienne — révélé par la galerie ; (3) un détail « ou le 112 » produisait « 17. ou le 112 ».

### K.2 Inventaire de la matière éditoriale
| Source | Structure | Matière exploitable | Priorité | Décision |
|---|---|---|---|---|
| `data/pages-editoriales/ressources-parents.json` (publie, vérifiée 19/12) | blocs typés : urgence, vers_qui (situations → contacts), themes (5), vedette, parler, complementaires | 6 sujets pérennes, sources librement lisibles, numéros vérifiés | 1 | **intégrée** |
| `data/pages-editoriales/paris.json` (publie) | tableau, suivi, cette_semaine, contacts | 17 sujets (inchangés) | — | déjà intégrée |
| `data/articles-publies.json` + `docs/editorial/publies/…/5bd8032aa69967bc.md` (loi, GO 20/12) | Markdown figé sous empreinte ; GO de publication sur CETTE empreinte | « L'essentiel en 30 secondes » | 2 | **non intégrée** : texte figé non structuré (exigerait un découpage Markdown) et sujet couvert par les vagues Muse ; à brancher via un champ structuré si souhaité |
| `data/hub-matiere/*.json` (paris-11e publie ; autres sans statut ou « a_valider ») | dossier_editorial, reponses | réponses institutionnelles et judiciaires d'un arrondissement | 3 | **non intégrée** : majoritairement judiciaire (protections de l'actualité) et redondante avec la page Paris ; les autres hubs ne sont pas publiés |
| `web/src/pages/methodologie.astro` | page Astro, sans donnée structurée | méthode SNY | 4 | **non intégrée** : aucune donnée source (il faudrait interpréter le HTML) ; délai « méthodologie 30 j » prêt si un JSON est créé |
| `data/chronologie-reperes.json` | reperes[30], paroles[2] | chronologies d'affaires | — | **exclue** : actualité judiciaire, relayée par le circuit d'actualité (aucune reformulation) |
| `data/associations-watchlist.json` | 31 organismes, règle « référencé ≠ partenaire » | veille | — | **exclue** comme matière : une présentation n'est publiée que si elle figure sur une page servie (c'est le cas des 3 organismes de la page parents) |

### K.3 Audit et simulations
Détail complet : `docs/industrialisation/APRES_LES_ANNONCES_SIMULATIONS_26_12.md` (sections A–E, audit sujet par sujet : origine, nature, angle, présence Muse, éligibilité au 26/12, motif exact, première proposition simulée, reprise suivante).
- **27 jours (23/12 → 18/01)** : **12** propositions de fond (8 nouvelles, 1 suivi, 3 reprises à l'identique), au lieu de 5 avant consolidation ; Ressources parents : 6 sur 12.
- **Jusqu'au 28/02/2027** : **46** propositions (37 reprises à l'identique) ; aucune n'est une reformulation d'actualité.
- **Doublons légitimes** : 9 sujets Paris + 2 sujets parents laissés aux sujets Muse (report ±3 j ou thème réservé) ; **restriction technique** : « conservé, 2 par jour » — sans perte (proposé les jours suivants).
- **Cible 8–12 / semaine / réseau** (A Muse + B fond) : **atteinte 1 semaine sur 10** (22/02), 3 à 8 les autres semaines. Le manque vient de la **matière**, pas d'un plafond. Le relais d'actualité (D : ≈ 2,3 événements réels qualifiables par semaine observés du 25/11 au 22/12) s'ajoute selon l'actualité ; rien n'est inventé après le 26/12.
- Variante sans mise à jour du calendrier Muse : 20 propositions sur 27 jours dont 10 avec alerte de coordination (opportunité conservée, jamais supposée publiée).

### K.4 Galerie de validation
`PR/apres-les-annonces/` (dossier local, non versionné) : `SNY_Apres_les_annonces_galerie_mobile.pdf` et `SNY_Apres_les_annonces_medias.zip` — **71 rendus du moteur modifié + 4 « avant » (ig-v1) + 5 références Muse = 80 fichiers**, 34 sections : actualité judiciaire (N, avant/après), dossier Paris (tampon FAIT, question ouverte, chronologie D, écrans de Reel), Ressources parents (E, initiative, BD, collectifs), réponse obtenue (B) et reprise contextualisée (G) **sur matière fictive de recette**, X paysage, textes longs (longueur affichée), premier commentaire, comparaison côte à côte avec les vagues Muse.
**45 / 48** : au premier rendu du 23/12, 45 « après » + 4 « avant » ; le correctif « X d'un suivi = étape la plus récente » a rendu le X de `suivi/controle-annuel` non composable (aucune variante ≤ 280 avec cette étape) : 44 + 4 = **48** au rapport. Aucun rendu n'a été retiré à la main.

### K.5 Sûreté du déploiement
- `main` à jour (c58cc0d6) ; branche rebasée sans conflit. PR ouvertes touchant les mêmes fichiers : 259 et 220 (`run-all.mjs` : conflit trivial d'une ligne), 258 (une ligne de `paris.json`), 210 (`relais-social.mjs`), 257 (`muse-inbox.mjs` : autre notion de « Muse », sans lien), 255 (docs). **036 est pris par la PR 223** ⇒ notre migration est **037** (additive : ajoute la valeur `fond` à deux contraintes).
- **Sans moteur de fond et sans migration**, la nouvelle charte fonctionne : `proposerFond`/`publierFond` s'arrêtent sans `SNY_RELAIS_FOND=1` (E1) ou sans 037 (`fondPossible()`, E2) ; l'actualité n'en dépend pas (appel isolé en try/catch).
- **En vol au déploiement** : aucune lecture de Neon n'est possible depuis le poste (secrets GitHub). Contrôle **lecture seule** ajouté à l'action `etat` (`diffuser-social.mjs --etat` : section « en vol », par type et gabarit, aucun contenu). À lancer **avant fusion** sur la branche : `gh workflow run sny-diffusion.yml --ref feat/apres-les-annonces -f action=etat`. Un GO sur visuel ig-v1 n'est jamais publié avec un autre visuel : refermé au recontrôle **avec alerte Telegram** et reproposé en sny-v2 si l'événement reste éligible — aucune perte silencieuse.
- **Désactivation** : supprimer la variable GitHub `SNY_RELAIS_FOND` (effet au passage suivant ; les GO de fond en attente restent en base, non exécutés). **Retour arrière** : `git revert` du commit de fusion ; la migration 037 peut rester (elle n'ajoute qu'une valeur permise) ; les propositions sny-v2 en vol seraient alors refermées au recontrôle (empreinte) et reproposées en ig-v1.

### K.6 Deux décisions séparées
- **(a) GO fusion** de la nouvelle charte sny-v2 (actualité N + X paysage), des pauses (GO conservés), du contrôle « en vol », et du code de fond **inerte**. Préalable recommandé : lancer l'action `etat` sur la branche (K.5).
- **(b) GO activation du moteur de fond** : action `appliquer-migration-037` (sny-diffusion), puis variable `SNY_RELAIS_FOND = 1` — à décider après (a) et l'observation d'un passage réel ; mettre à jour les statuts Muse au fil des vagues.

### K.7 Contre-recette indépendante du 27/12

**Collisions graphiques (bloquant, corrigé à la source).** Deux cartes portrait en collision ont été constatées dans les PNG originaux : la loupe sur le texte explicatif de « contrôles au recrutement », et les adultes sur celui de « formation et effectifs ».
- *Cause* : dans la famille A, l'illustration avait `max-height:100%` dans une boîte sans hauteur définie. Elle gardait donc sa taille naturelle et débordait sur le texte suivant. Le contrôle mesurait l'image elle-même, pas l'espace qui lui était réservé, et le débordement de hauteur ne voyait rien.
- *Correctif générique* (`scripts/lib/visuels-sny.mjs`) : l'illustration est dessinée **dans** sa boîte (`position:absolute`, `object-fit:scale-down`), réduite si nécessaire, jamais agrandie au-delà de l'original.
- *Contrôle de chevauchement* : une carte n'est acceptée que si aucun bloc visible n'en chevauche un autre ni ne sort de sa zone. Sont contrôlés le titre, le tampon (boîte non pivotée), l'illustration telle que dessinée, les textes, la bande, le kicker de l'en-tête face au logo, et le pied (débordement). Ce contrôle s'ajoute aux contrôles de hauteur et de largeur.
- *Paliers et repli* : les paliers de corps sont inchangés (au plus petit, 0,72). Si rien ne tient avec l'illustration, la carte passe en **disposition de secours typographique** (illustration retirée, `fit.secours`). Si rien ne tient encore, elle est **refusée** : aucun visuel, jamais de texte coupé. Aucune exception par sujet.
- *Tests* : `test-apres-annonces.mjs` section V, en rendu réel quand Chrome est présent, donc en CI. V1 et V2 vérifient la structure. V3 vérifie que les deux cartes constatées sont acceptées sans secours avec un corps ≥ 0,85. V4 vérifie qu'un texte remonté sur l'illustration, invisible aux contrôles de hauteur et de largeur, déclenche le secours. V5 vérifie qu'un chevauchement qui persiste conduit au refus. V6 vérifie qu'un titre trop long est refusé.
- *Galerie régénérée* (71 rendus du moteur, portrait, détail, paysage X et Reel) : aucun refus, aucune disposition de secours. Les rendus modifiés sont listés dans la restitution.

**Repropositions Instagram au passage ig-v1 → sny-v2 (établi par tests, aucun changement de code).** Voir `test-relais-instagram.mjs` section L. Une proposition « d'avant la fusion » y porte une identité ig-v1, comme en base.

| Cas | 1er passage après fusion | Passage suivant |
|---|---|---|
| L1. ig-v1 ouverte, sans décision | rien de nouveau (attend le clic) | idem |
| L2. expirée **avant** la fusion | **une** reproposition sny-v2, sans décision | rien ; si elle expire à son tour, jamais reproposée |
| L3. expirée **après** la fusion | ouverte : rien ; après expiration : **une** reproposition sny-v2 | rien |
| L4. refusée (REFUS) | jamais reproposée | jamais |
| L5. déjà publiée | jamais reproposée, aucune seconde publication | idem |
| L6. GO donné, non exécuté | GO refermé « obsolète » avec alerte, aucun post | reproposition sny-v2 sans décision ; l'ancien GO, même rejoué, ne vaut jamais pour elle |
| L7. source de plus de 7 jours | silence | silence |

L'instant de l'expiration est indifférent : laisser expirer avant la fusion n'évite **pas** la reproposition unique. Seul un **REFUS** l'évite. *Correction* : le contrôle du 26/12 affirmait le contraire, à tort. Ce comportement est conforme à l'arbitrage du 27/12 : une reproposition unique pour une proposition sans décision restée éligible, le refus respecté, pas de publication dupliquée, et un ancien GO qui n'autorise jamais un nouveau visuel.

**Accroche sociale (diagnostic seulement, non implémenté).** Le titre d'une carte de fond reprend la `question` de la page, rédigée pour le web. Elle cumule souvent plusieurs questions : recrutement (3), formation et effectifs (3), information des familles, prévention et organisation.
- *Piste* : un champ facultatif `accroche_sociale` par thème ou item, dans `paris.json` et `ressources-parents.json`, rédigé et approuvé avec la page.
- *Usage* : le moteur le prendrait en priorité pour le titre, à défaut la question actuelle. L'accroche entrerait dans l'empreinte du sujet, ce qui provoquerait une reprise « modifiée » et invaliderait tout GO antérieur.
- *Contrôles* : une seule question terminée par « ? », sans chiffre ni fait absent des segments, autorisée par le contrôleur au même titre que les libellés.
- *Coût* : une vingtaine de lignes dans `apres-annonces.mjs` et des tests. Aucune infrastructure, aucune réécriture automatique.

---
*Sécurité* : aucun secret, aucune donnée personnelle dans les journaux ou le code ; aucun accès réseau nouveau (rendu local, hébergement et Buffer existants) ; rien au démarrage ; aucune élévation de privilèges.
