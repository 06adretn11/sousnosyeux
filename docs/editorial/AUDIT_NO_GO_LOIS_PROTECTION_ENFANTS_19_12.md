# Audit du NO GO éditorial du 19/12/2026 : article « lois protection des enfants »

> Réponse aux lots 1 à 4 du NO GO du 19/12/2026. **Rien n'est publié** : aucune route, aucun sitemap, aucun post social. Le brouillon **v3** (finalisation du 19/12, section 7) attend un GO humain sur son empreinte.
>
> **Mise à jour du 20/12/2026 : la v3 `5bd8032aa69967bc` est publiée à la même URL après GO publication (PR 245), vérifiée en production ; chantier de rédaction clos (section 11).**

## 1. Livrables

| Livrable | Fichier |
|---|---|
| Matrice juridique sourcée sur le **texte adopté n° 53** (38 dispositions : 28 retenues, 10 écartées avec motif ; v2 : 32/6) | `docs/editorial/matrices/lois-protection-des-enfants-2026.md` |
| Brouillon v3, six blocs, article vivant daté avec historique | `docs/editorial/brouillons/lois-protection-des-enfants-2026-df557b17591135ef.md` |
| **Empreinte du brouillon v3** | **`5bd8032aa69967bc`**, calculée sur tout le texte sous l'en-tête (fin de ligne LF), après les deux arbitrages du 19/12. Remplace `d9f7ad44bed44f9b` (premier arbitrage), `db19f7272df1e741` (v3 avant arbitrage), `baa9a00f6118fe71` (v3 avant intégration de la PR 236 et de SOS Périscolaire) et `c22acd72403e60e9` (v2), qui ne valent plus. |
| Contrôles génériques des brouillons + porte de publication | `scripts/lib/brouillon-article.mjs`, `scripts/sceller-brouillon.mjs` |
| Test bloquant (17 contrôles, rejeu de l'incident, réconciliation sur le texte adopté) | `scripts/qa/test-brouillons-articles.mjs` (inscrit dans `run-all.mjs`) |

## 2. Lot 4 : empreinte 474cb2e203bd2b69 → a5c7f0f7939b0862

### Constat (mesuré sur le fichier de main 6b5884a2)

| Empreinte | Ce qu'elle couvre réellement |
|---|---|
| `474cb2e203bd2b69` | Le corps de l'**ébauche automatique** produite par `redigerBrouillon` (commit 02806be9). C'est l'empreinte annoncée sur Telegram. |
| `a5c7f0f7939b0862` | **Seulement l'article** ajouté à la main sous l'ébauche (lignes 27 à 68 du corps), dans le commit f897dc35. C'est l'empreinte déclarée dans l'en-tête. |
| `ffbc70d265e89820` | Le **fichier entier** tel qu'il était sur main (ébauche + article). Ce texte n'a jamais été annoncé ni déclaré. |

Trois défauts se sont cumulés :

1. **Ajout au lieu de remplacement.** L'article a été écrit sous l'ébauche au lieu de la remplacer : deux titres, deux sections « Ce que disent les acteurs », la phrase-gabarit « Pour chaque texte : objet, étape législative… » restée dans le document de relecture.
2. **Empreinte partielle.** L'empreinte déclarée a été calculée sur l'article seul. Une modification de l'ébauche résiduelle n'aurait changé aucune empreinte : un GO sur `a5c7f0f7…` aurait couvert un fichier dont la moitié n'était pas scellée.
3. **Annonce découplée du fichier.** `appliquer-editorial.mjs` annonçait `b.empreinte`, recalculée depuis l'ébauche régénérée par `redigerBrouillon`, jamais lue dans le fichier présent sur main. L'annonce Telegram ne pouvait donc pas refléter une réécriture.

### Correction et démonstration

- **Une seule définition de l'empreinte** : sha-256 (16 caractères) de **tout** le texte sous l'en-tête, fins de ligne normalisées (`lireBrouillon`). Déclarée ≠ calculée : anomalie `EMPREINTE_DIVERGENTE`, bloquante en QA pour tout fichier du dépôt.
- **La porte de publication est la seule voie** : `autoriserPublication(texte, { go })` relit le fichier, **recalcule** l'empreinte et ne l'autorise que si elle est égale à celle du GO **et** que le brouillon ne présente aucune anomalie. L'empreinte déclarée et l'empreinte annoncée ne comptent pas.
- **Démontré par le test** (`test-brouillons-articles.mjs`, sections A et B) :
  - le fichier de l'incident est refusé avec `474cb2…`, `a5c7f0f7…` et même `ffbc70d2…` (ébauche, titre multiple, section dupliquée) ;
  - un seul caractère modifié après le GO entraîne un refus (« le texte relu n'est pas celui validé »), **même si l'en-tête est rescellé** ;
  - une ébauche automatique n'est jamais publiable, même avec sa propre empreinte ;
  - le même texte en fins de ligne Windows garde la même empreinte (pas de faux refus) ;
  - aucun fichier de `web/src`, `astro.config`, `relais-social` ni `telegram-v0` ne lit `docs/editorial` : **il n'existe aujourd'hui aucune voie de publication d'un brouillon**. La future voie devra appeler `autoriserPublication`.
- **Annonce corrigée** : l'annonce Telegram cite désormais l'empreinte **calculée sur le fichier de main** et l'état des contrôles (« non relisible en l'état : EBAUCHE… » le cas échéant), jamais « prêt pour GO » sur une ébauche.
- **Ébauche marquée** : `redigerBrouillon` inscrit `nature: ebauche`. Un article rédigé **remplace** l'ébauche (`nature: article`) puis est scellé par `node scripts/sceller-brouillon.mjs <fichier> --ecrire`, qui refuse de sceller tant qu'il reste une anomalie. Un brouillon présent sur main n'est jamais réécrit par une nouvelle ébauche (garde `existsSync`, vérifiée par le test).

## 3. Lot 4 : contrôles génériques du pipeline éditorial

`controlerBrouillon` (bloquant pour tout article, testé en section C) :

| Exigence du NO GO | Contrôle | Code |
|---|---|---|
| Absence de placeholders | phrases-gabarits de l'ébauche, `{VARIABLE}`, `[à compléter]`, `TODO`, URL tronquée par `...` ou `…` | `GABARIT` |
| Absence de sections dupliquées | titres de niveau 2 normalisés en double ; plus d'un titre de niveau 1 | `SECTION_DUPLIQUEE`, `TITRE_MULTIPLE` |
| Cohérence promesse / contenu | chaque bloc de `blocs_promis` existe et compte au moins 40 mots ; chaque terme du titre (écoles, crèches, périscolaire…) est traité au moins deux fois dans le corps | `PROMESSE` |
| Contrôle des réactions | `recherche_reactions_le` daté ; chaque réaction a un lien vers l'original et une date ; une absence doit être dite explicitement | `REACTIONS` |
| Exhaustivité de la recherche sur les sources | matrice déclarée et présente ; chaque disposition retenue est citée (ancre) ; chaque disposition écartée a son motif | `MATRICE` |
| Principes éditoriaux | décompte d'enfants, médias payants, lien vers une page de brouillon | `DECOMPTE_ENFANTS`, `MEDIA_EXCLU`, `LIEN_NON_PUBLIC` |

Ces contrôles **ne remplacent pas** la relecture humaine. Ils empêchent qu'un brouillon incomplet ou mal scellé lui soit présenté comme prêt.

## 4. Lot 2 : pourquoi les réactions existantes n'ont pas été détectées

Réactions officielles qui existaient avant la rédaction du brouillon : UNICEF France (9/12, déclaration d'Adeline Hazan) et CNAPE / UNICEF France / GEPSo (18/12, communiqué commun).

| Cause | Constat | Effet |
|---|---|---|
| **Source amont unique : Instagram via Muse** | `proposer-opportunites.mjs` ne lit que les fichiers Muse (publications Instagram). Les communiqués publiés sur les sites des organisations ne sont jamais lus. | Les deux réactions, publiées sur cnape.fr et unicef.fr, étaient hors du champ. |
| **Muse non branché en CI** | `SNY_MUSE_INBOX_TOKEN` absent : « dépôt Muse non lu ». La carte du 19/12 a été créée par la seule voie « actualité institutionnelle » (sources officielles relues). | Zéro signal d'acteur, donc « aucune réaction prouvée », mécaniquement. |
| **Registre des acteurs incomplet** | Les 26 organismes de `data/associations-watchlist.json` ne comptent ni la CNAPE, ni UNICEF France, ni le GEPSo, ni Be Brave France. | Même lue, leur publication aurait été écartée (« compte absent du registre »). |
| **Aucune relance après VALIDATE** | La carte est figée au clic ; aucune étape ne recherche les réactions publiées ensuite (CNAPE : le 18/12, après la carte). | Un brouillon ne peut pas s'enrichir de lui-même. |
| **Sites qui refusent les robots** | unicef.fr et Légifrance répondent 403 aux lectures automatisées. | La lecture de l'original passe par une lecture humaine (navigateur), consignée. |

**Règles de preuve inchangées** : chaque réaction du brouillon (v2 puis v3) a été **lue dans sa publication originale** (CNAPE et UNICEF France sur leurs sites) ou provient d'une **interview attribuée et datée** (Be Brave France, prise de parole directe sur franceinfo). Aucune réaction n'a été ajoutée sur la foi d'un résumé.

**Actions proposées (non faites, à décider)** :
1. Ajouter au registre, après vérification d'identité : CNAPE, UNICEF France, GEPSo, Be Brave France, Face à l'inceste. Cela modifie un fichier de données suivi : un GO est nécessaire.
2. Brancher la page « actualités » (`url_actualites`) de ces organismes sur la voie `--sources-suivies` existante, pour les sujets transversaux et pas seulement les affaires.
3. Ajouter une étape « relance des réactions » pour toute carte d'opportunité validée depuis moins de 30 jours. Elle **proposerait** des ajouts au brouillon, sans jamais les écrire seule.

## 5. Lot 1 : écarts corrigés par rapport au brouillon a5c7f0f7

- **Imprescriptibilité** : le brouillon v1 disait que le terme « ne figure pas sous cette forme » dans le texte de CMP et refusait toute affirmation. C'est **inexact** : l'article 11 bis A modifie l'article 7 du code de procédure pénale et rend imprescriptibles les viols sur mineurs (art. 222-23 à 222-26 du code pénal). Le rapport de la CMP (n° 233) et le compte rendu du Sénat du 17/12 le confirment.
- **Points ajoutés** : information des parents (L. 551-2) ; date limite du 1/09/2028 (art. 5, VIII) ; bascule des crèches dans le régime commun (suppression du dernier alinéa de L. 2324-1 CSP) ; précision « sanctions des deuxième ou troisième groupes » pour les vingt ans ; socle d'actes d'enquête et audition sous trois mois (706-47-5 CPP) ; information de la victime tous les six mois (10-7 CPP) ; information des employeurs par le parquet (706-47-4 CPP) ; référent et contrôles inopinés (L. 227-12 CASF) ; PPL : adulte référent, entretien dès la maternelle et régime transitoire jusqu'en 2032, information des parents quand un agent est écarté (L. 243-1), avocat et aide juridictionnelle, soins sans avance de frais, centres départementaux, signalement (226-14 CP, 52-3 CPP).
- **Point de vigilance relevé** : l'article 15 de la PPL modifie aussi l'article 7 du CPP. Le Sénat devra l'articuler avec l'imprescriptibilité votée.

## 6. Limites restantes, à lever avant GO

- **Article 112-2, 4° du code pénal** (application de l'imprescriptibilité aux faits anciens) : Légifrance oppose une vérification anti-robot, que nous ne contournons pas. La formule « lorsque les prescriptions ne sont pas acquises » n'est pas celle du code (PR 236). La v3 cite désormais le rapport d'information du Sénat n° 338, lu le 19/12 : la loi nouvelle « n'a pas d'effet sur les prescriptions déjà acquises ». Relecture humaine de l'article 112-2 sur Légifrance souhaitable.
- **Collectifs de parents et du périscolaire** : la v3 initiale affirmait n'en avoir trouvé aucune. La relance des réactions (PR de veille distincte) a trouvé le témoignage de la cofondatrice de SOS Périscolaire sur RMC le 18/12, lu dans l'original et ajouté. D'autres documents proposés par la relance (ici Lorraine 16/12, Dalloz Actualité 10/12) n'ont pas été lus.
- **Liens internes** conservés : `/territoires/paris/periscolaire/` et `/ressources/parents/` (HTTP 200 le 19/12). Aucun lien vers une fiche d'affaire individuelle, conformément à l'arbitrage.

## 7. Finalisation du 19/12 (GO finalisation et ouverture de PR — NO GO publication)

### Réconciliation juridique sur le texte adopté n° 53

- **Référence** : texte adopté n° 53 du 17/12/2026 (https://www.senat.fr/petite-loi-ameli/2026-2027/234.html). La page est un tableau de montage : les 552 passages barrés (anciennes formulations) ont été retirés avant lecture ; seul le texte adopté est cité.
- **Renumérotation** : CMP 5 → 13 ; 5 ter → 16 ; 5 quater → 17 ; 6 → 19 ; 9 → 37 ; 10 → 40 ; 11 → 41 ; 11 bis A → **42** ; 11 ter → 43 ; 13 → **46** ; 14 → **47** ; « art. 5, VIII » → **art. 13, XII**.
- **Concordance avec les points vérifiés indépendamment** : article 13 (contrôle d'honorabilité) ✓ ; article 13, XII (au plus tard le 1er septembre 2028) ✓ ; **L. 551-2** = transmission des sanctions au préfet (art. 13, VI, 2°) ✓ ; **L. 551-3** = information des parents (art. 47, 3°) ✓ ; article 42 (imprescriptibilité) ✓ ; article 47 (périscolaire) ✓. La v2 avait **inversé L. 551-2 et L. 551-3** : corrigé dans la matrice et l'article, et verrouillé par le test.
- **Amendements de la dernière lecture** (n° 1 à 13) : les n° 1, 8 et 9 touchent des lignes de la matrice (A4, A7) sans changer la mesure ni le calendrier décrits.
- **L. 533-6 CGFP** (vérifié par le relecteur) : l'article explique qu'il s'agit d'une **demande** de suppression, possible après dix ans, et non d'un effacement automatique ; la loi porte ce délai à vingt ans pour les sanctions liées à des violences sur enfants.
- **Imprescriptibilité et affaires anciennes** : l'article explique que la règle s'applique aux faits non encore prescrits à l'entrée en vigueur et qu'elle ne fait pas revivre des faits déjà prescrits (art. 112-2, 4° du code pénal), et renvoie vers un avocat ou une association d'aide aux victimes pour les cas anciens.
- **Compteurs** : le « 45 dispositions / 36 citées » d'un message de travail était faux (aucun comptage outillé). Seul fait foi l'analyseur `lireMatrice`, vérifié par le test : v2 = 38 lignes, 32 retenues, 6 écartées ; v3 = 38 lignes, **28 retenues, 10 écartées** (A4, C5, D3, D8 écartées pour éviter l'inventaire législatif ; A5 et D11 réintégrées par l'arbitrage du 19/12 ; motifs écrits dans la matrice).

### Réactions

- **CNCDH** : avis A-2026-10 adopté le 10/11/2026 sur la PPL « intégrale », lu dans son PDF original (32 pages, 32 recommandations). Retenus pour l'article : § 16 (entretien individuel salué, regret des quatre entretiens avant 2032, doute sur la faisabilité faute de médecine scolaire), recommandations 5 et 6 (prévention dès la scolarisation, formation des enseignants au repérage et au signalement), § 45 et recommandation 30 (réserve sur l'extension de la prolongation de prescription aux victimes majeures, article 15).
- **Classement** : trois sous-parties distinctes — avis institutionnel (CNCDH), réactions d'associations (CNAPE / UNICEF France / GEPSo ; UNICEF France), témoignages de collectifs (Be Brave France).
- **Be Brave France** : franceinfo restitue une **prise de parole directe** (« salue, mercredi 9 décembre, sur franceinfo Mié Kohiyama… », citations entre guillemets). L'article le dit ainsi (« Interrogée sur franceinfo »), et non comme une attribution indirecte.

### Calendrier de la PPL

- Dossier législatif du Sénat relu le 19/12 : « Discussion en séance publique les 18, 19, 20, 21 et (éventuellement) 22 janvier 2027 ». L'article dit : à partir du 18 janvier, jusqu'au 21, éventuellement le 22.

### Allègement éditorial

- 26 dispositions retenues au lieu de 32, regroupées par usage pour un parent (vérifications, périscolaire, école, victimes, mesures en discussion). Les numéros d'articles ne sont gardés que là où ils aident à vérifier ; le détail juridique est renvoyé aux sources.

## 8. Réconciliation avec les PR 234 et 235, fusionnées sur main pendant ce travail

Pendant la finalisation, deux PR d'une autre session ont été fusionnées sur main :

- **PR 234** (`27c55e5d`) : `empreinteBrouillon` (empreinte calculée sur le fichier lu) et annonce Telegram de **chaque version** de brouillon, aperçu épinglé au commit lu. **Conservée telle quelle.** Elle corrige le même défaut que `lireBrouillon` : le test vérifie que les deux fonctions donnent **la même empreinte** (fichier de l'incident, article, fins de ligne Windows). Ajout de cette PR : dans la boucle d'annonce, `controlerBrouillon` s'applique au fichier lu ; un brouillon non conforme (ébauche, gabarit, section en double, promesse, réactions, matrice) déclenche « Brouillon non relisible en l'état », **jamais** « prêt ».
- **PR 235** (`f3b38af5`) : « revue ciblée » de l'article, empreinte `b3e1e2ab30eff5b0`, titre « Crèches, écoles, périscolaire : ce que la nouvelle loi change pour protéger nos enfants ». Elle repose elle aussi sur le texte adopté n° 53, avec le bon ordre L. 551-2 / L. 551-3. Elle ne contient ni les six blocs demandés, ni les réactions (CNCDH, CNAPE / UNICEF France / GEPSo, Be Brave France), ni les mesures pour les victimes, ni la comparaison avec les crèches. Elle ne déclare ni `nature: article` ni matrice : les contrôles de cette PR la jugeraient non relisible.
- **Choix proposé dans cette PR** : la v3 (`5bd8032aa69967bc`) **remplace** les versions `b3e1e2ab…` (PR 235) et `fff7aaea…` (PR 236) dans le même fichier, conformément au GO de finalisation (titre, six blocs, réactions). Ce choix reste à arbitrer à la relecture.
- **Repris de la PR 235** : rien dans le texte, car le contenu juridique concorde. Sa source Légifrance pour l'article 112-2 (`LEGIARTI000006417182`) peut servir à la confirmation humaine demandée en section 6.

- **PR 236** (`2734da51`, fusionnée pendant l'ouverture de cette PR) : resource la règle des prescriptions acquises par le rapport d'information du Sénat n° 338 (2006-2007). **Reprise dans la v3** après relecture du rapport : même citation, même source, plus le lien Légifrance de l'article 112-2.

## 9. Arbitrage éditorial du 19/12/2026

La v3 de la PR 237 est retenue comme version de référence, en remplacement de la PR 236. Dix corrections ciblées ont été appliquées sans réécrire le reste ; leur liste et leurs sources figurent dans la matrice (section « Arbitrage éditorial du 19/12/2026 »). Les réactions des acteurs, dont SOS Périscolaire, sont conservées.

## 10. Second arbitrage du 19/12/2026 : coexistence de la version publique et du brouillon

La PR 240 a publié la version `fff7aaeaa56ea5be` (PR 236) à l'URL `/articles/loi-protection-des-enfants-2026/`. Elle n'est **ni dépubliée ni remplacée**.

- **Défaut corrigé** : la version publique et le brouillon partageaient le même fichier. Désormais, chaque version publiée est une copie figée `docs/editorial/publies/<slug>/<empreinte>.md`, et le site ne lit que ces copies (`web/src/lib/articles.ts` → `scripts/lib/articles-publies.mjs`). La copie `fff7aaeaa56ea5be.md` est identique, octet pour octet, au blob servi par la PR 240 (`3516e3e5`).
- **Garde-fous conservés** : l'empreinte de la version servie et de chaque version historisée est recalculée à chaque build ; tout écart fait échouer le build. Aucun ancien GO n'est réutilisable.
- **Bascule future** : après un GO distinct sur l'empreinte du brouillon, `basculerVersion` produit la nouvelle copie figée et déplace l'ancienne version dans l'historique ; le slug, donc l'URL, ne change pas.
- **Brouillon v3** : deux formulations corrigées (« les personnes exerçant les activités concernées auprès d'enfants » ; « ce fichier vise à empêcher qu'une interdiction prononcée dans un secteur soit ignorée dans un autre »), historique limité à la première publication. Empreinte `5bd8032aa69967bc`, **non publiée**.
- **Recette** : `scripts/qa/test-articles-publies.mjs` (8 contrôles) démontre les six propriétés demandées.

## 11. Publication de la v3 et clôture du chantier (20/12/2026)

- **GO publication** d'Adrien du 20/12/2026 sur l'empreinte exacte `5bd8032aa69967bc`.
- **Statut législatif revérifié avant publication** : loi adoptée définitivement le 17/12 ; dossier Sénat pjl25-911 arrêté à la petite loi ; « La loi en clair » annonce une promulgation sous 15 jours ; aucune promulgation ni saisine du Conseil constitutionnel trouvée dans la presse depuis le 17/12. « pas encore promulgué » reste exact.
- **PR 245** (fusion `d6568e8d`) : copie figée `docs/editorial/publies/loi-protection-des-enfants-2026/5bd8032aa69967bc.md` (corps identique au brouillon scellé), bascule du registre par `basculerVersion`, `fff7aaeaa56ea5be` historisée et intacte (blob `3516e3e5`). Métadonnées : `premiere_publication_le` 2026-12-19, `mis_en_ligne_le` 2026-12-20 ; page « publié le 19 décembre 2026 · mis à jour le 20 décembre 2026 » ; JSON-LD `datePublished` 2026-12-19, `dateModified` 2026-12-20.
- **Vérifié en production** après déploiement Workers (succès) :
  - page servie octet pour octet identique au build vérifié ; `data-empreinte` = `5bd8032aa69967bc` ; même URL ; canonical `https://sousnosyeux.org/articles/loi-protection-des-enfants-2026/` ;
  - sitemap inchangé (91 URL, mêmes deux URL d'articles, pas de lastmod) ; `/articles/` liste le nouveau titre ;
  - liens internes en 200 (dont `/territoires/paris/periscolaire/` et `/ressources/parents/`) ; sources en 200, sauf UNICEF (403 au script, page lue dans le navigateur : communiqué du 9/12) et Légifrance (vérification anti-robot, non contournée) ;
  - rendu mobile (375 px) : aucun débordement horizontal, liens longs repliés, historique présent.
- **Aucun relais social**, aucune notification externe.
- **Veille** : la PR 238 surveille désormais aussi les échéances citées par les articles publics, avec un seul signal par échéance (origines brouillon + public). Non fusionnée, attend un GO.
- **Chantier de rédaction clos.** Toute évolution future (promulgation, décrets, séance du Sénat du 18 janvier) = nouveau brouillon, nouvelle empreinte, nouveau GO, nouvelle bascule.
