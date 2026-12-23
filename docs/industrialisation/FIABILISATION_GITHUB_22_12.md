# Fiabilisation des workflows GitHub — exécutions réelles du 13 au 22/12/2026

Mandat : `SNY_01_GitHub.md` (20/12). Référence de départ `e572192f` ; `main` vérifié à `b9a07cc9` (22/12 07:51 UTC).
Déjà traité depuis le 20/12, non refait ici : **PR 248** (`mesure-seo` annulée à 10 min le 21/12, ouverte, non fusionnée).

## Méthode

- **2 198 runs** collectés par l'API GitHub, jour par jour (la recherche plafonne à 1 000), du 13/12 00:00 Paris au 22/12 ≈ 14:00 Paris.
- Pour chaque run non vert : jobs, première étape fautive et extrait de log (logs publics, compteurs seulement).
- Pour chaque clic Telegram non appliqué : premier passage ultérieur qui l'a réellement appliqué.
- Pour le cycle et la discovery : passage productif jour par jour (étape « A. » exécutée, « Z. » consignée).
- Lecture seule : aucune écriture Neon, aucun clic, aucun renvoi, aucune relance.
- Une seule expérience CI, sans secret ni effet (branche jetable `test/concurrence-job`, supprimée).

## Tableau incident / preuve / impact / reprise / reliquat

| # | Incident | Preuve | Impact | Reprise | Reliquat |
|---|---|---|---|---|---|
| 1 | **Discovery du 13/12 : aucun passage productif** | Run [49093552159](https://github.com/06adretn11/sousnosyeux/actions/runs/49093552159), en attente derrière le cycle depuis 09:36:15 UTC. Annulé à 10:00:45 par le `sny-clics` du cœur de rythme (10:00:43), même groupe `sny-telegram`. Le seul autre créneau (19:52) était hors fenêtre. | Fenêtre de 7 jours et dédoublonnage persistant : la presse du 13/12 a été lue le 14/12. **8 qualifications non faites** (plafond 8 par passage). | Passage du 14/12 16:17 ([49332877889](https://github.com/06adretn11/sousnosyeux/actions/runs/49332877889)). | Les 8 qualifications sont restées dans la file « reportées » (40 à 56 par jour). Rien de perdu en base. |
| 2 | **Maintenance du 15/12 : aucun passage productif** | Run [49545389197](https://github.com/06adretn11/sousnosyeux/actions/runs/49545389197) annulé à 13:00:46 par le `sny-clics` de 13:00:43. Run [49609746085](https://github.com/06adretn11/sousnosyeux/actions/runs/49609746085) annulé à 18:01:42 dans une rafale d'annulations en chaîne. Créneau de 01:59 hors fenêtre. | Veille presse : fenêtre de 45 jours, donc rattrapée le 16/12. Instagram : 6 comptes sur 6, **0 historique non couvert** le 16/12. | Passage du 16/12 17:20 ([49857849414](https://github.com/06adretn11/sousnosyeux/actions/runs/49857849414)), bilan complet. | 1 jour de retard sur les propositions de maintenance. Aucune perte établie. |
| 3 | Mécanisme commun : runs « vides » qui évincent du travail réel | 16/12 17:30 UTC : un relais `sny-cycle` qui allait être sauté (`sny-clics` annulé) a pris la place d'attente et annulé le `sny-clics` réel [49860002122](https://github.com/06adretn11/sousnosyeux/actions/runs/49860002122). La `concurrency` est déclarée au niveau du workflow. | Annulations en chaîne (9 discovery, 8 cycle sur la période). | Corrigé par cette PR. | — |
| 4 | 38 `sny-telegram` annulés et 1 en échec | `enregistrer=success` sur **39/39**. Seul `appliquer` a été remplacé (conçu ainsi depuis le 26/11). | **0 GO perdu.** | Chaque clic a été appliqué par un passage ultérieur réussi en **2 à 17 min** (détail dans les journaux d'audit). | — |
| 5 | QA bloquante sur main, 19/12 de 09:31 à 11:36 UTC (5 passages `sny-clics`) | `QA_FAILED` : « Dossiers éditoriaux » et « Circuit éditorial » ([50471040621](https://github.com/06adretn11/sousnosyeux/actions/runs/50471040621)). | Publication d'un passage de dossier validé retenue 2 h 30. | PR 232 (11:50 UTC), puis publication `02806be9` à 12:03 UTC. | — |
| 6 | « Contrôler le site réellement servi » rouge, deux fois | 17/12 21:06 : FR-2026-0117 « site injoignable » ([50157456084](https://github.com/06adretn11/sousnosyeux/actions/runs/50157456084)). 21/12 12:20 : FR-2026-0157 `PENDING_DEPLOYMENT` 4 s après l'étape 8 verte ([50798706080](https://github.com/06adretn11/sousnosyeux/actions/runs/50798706080)). | Aucun : rouge voulu, le passage suivant réessaie. | Vert à 21:32 le 17/12 et à 12:25 le 21/12. | — |
| 7 | `sny-maj-fiches` manuel refusé, 19/12 20:04 | `REFUS : la matière a été rédigée pour la version c0383486…, la version approuvée est e4a067d4…` ([50533524409](https://github.com/06adretn11/sousnosyeux/actions/runs/50533524409)). | Aucun : le garde-fou a joué son rôle. | PR 242, matière 0151 refaite. | — |
| 8 | `sny-controle` du 21/12 : `mesure-seo` annulée | Job `controle` vert, `mesure-seo` annulé à 10 min ([50839486323](https://github.com/06adretn11/sousnosyeux/actions/runs/50839486323)). | Rapport SEO du lundi non produit par le run planifié. | **PR 248** (ouverte). | Fusion de la PR 248, puis observation du prochain contrôle. |
| 9 | Planificateur GitHub | Créneaux livrés : `sny-clics` 32 sur ≈ 460, `sny-cycle` 17 sur ≈ 230. Contrôle hebdomadaire du 14/12 livré le 15/12 à 02:23 UTC, celui du 21/12 à 15:54 UTC. | Compensé par le cœur de rythme du Worker et par le relais corrigé ici. | — | — |

Échecs `sny-qa-pr` (3) : branches de PR, sans effet sur la production.

## Cause et correctif (cette PR)

Le relais `workflow_run` du cycle et de la discovery ne valait que pour les `sny-clics` **planifiés**, environ 3 par jour (règle du 07/10). Le cœur de rythme du Worker, qui lance `sny-clics` toutes les 30 min depuis le 27/11, n'a jamais relayé ces deux workflows. Un jour donné, il ne restait donc qu'une ou deux occasions de faire le passage quotidien. Chacune pouvait être remplacée dans le groupe `sny-telegram`, puisque GitHub n'y garde qu'un run en attente.

1. **Relais de chaque `sny-clics` réussi.** Le cycle et la discovery ont désormais environ 28 occasions par jour dans la fenêtre de 05h à 19h UTC.
2. **Garde GitHub sans Neon** : `garde-passage.mjs quotidien`. Elle saute le relais seulement quand le garde-fou quotidien (Neon) le sauterait à coup sûr : passage déjà consigné (« Z. » réussi aujourd'hui) ou hors fenêtre. En cas de doute (API en panne, historique tronqué), elle laisse décider le garde-fou Neon, qui reste l'autorité. Résultat : moins de réveils de Neon qu'avant, car les créneaux planifiés à vide ne le sollicitent plus non plus.
3. **Groupe `sny-telegram` porté par le job de travail**, et non plus par le workflow. Un relais sauté n'entre plus dans le groupe et ne remplace plus le run en attente. Vérifié par une expérience CI le 22/12 : le job sauté laisse l'attente servie, le témoin non sauté l'évince.
4. **`garde-passage.mjs clics`** : un relais dont le job de travail a été sauté en entier (aucune étape « A. ») compte comme « sans travail ». Sans ce point, chaque relais aurait rendu complet le `sny-clics` suivant et réveillé Neon toutes les 30 min. Prouvé : le scénario échoue avec la garde de `main` et passe avec celle de la branche.

Non modifiés : règles éditoriales, garde-fou quotidien, plafonds, secrets, planification, Worker, `sny-clics`.

Rejeu de la garde sur l'historique **réel** (API GitHub, lecture seule) : 5 décisions sur 5 conformes.
- Cycle du 15/12 à 13:07 et 18:31 : « travaille ».
- Discovery du 15/12 à 13:07 : « déjà consigné (49545389155) ».
- Discovery du 13/12 à 10:07 : « travaille ».
- Cycle du 13/12 à 10:07 : « déjà consigné (49093552157) ».

## Verdict par flux

| Flux | Verdict |
|---|---|
| Telegram (clics), application des GO | Sain. 39 clics enregistrés, 39 appliqués en 17 min au plus. Aucune perte. |
| Publication / site servi | Sain. Un retard de 2 h 30 le 19/12 (QA), rattrapé. Deux contrôles rouges transitoires, rattrapés en 5 et 26 min. |
| Cycle (maintenance + veille Instagram) | **Défaut démontré, corrigé ici.** 9 jours sur 10. Le 15/12 a été rattrapé le 16/12, sans perte de contenu (fenêtres de 45 jours ; Instagram sans trou). |
| Discovery | **Défaut démontré, corrigé ici.** 9 jours sur 10. Le 13/12 a été rattrapé le 14/12. La file reste saturée (plafond de 8 par passage). |
| Veille Instagram (ingestion planifiée) | Saine. 6 comptes sur 6 à chaque passage, 0 historique non couvert. 20 publications écartées par passage. Le pilote manuel `sny-pilote-instagram` n'a pas tourné, c'est normal. |
| Diffusion, pilote Instagram, reprise, webhook | Aucun run sur la période (déclenchement manuel uniquement). |
| `sny-controle` | Job `controle` sain. `mesure-seo` est traité par la PR 248. |
| QA de PR | Saine. Les échecs concernent des branches de PR. |

## Reliquats hors périmètre (aucune action ici)

- **Discovery saturée** : 30 à 56 histoires reportées chaque jour, la plus délaissée sans examen depuis environ 20 jours. Relever le plafond de 8 est un arbitrage de coût et de charge éditoriale.
- **Sources suivies** : 9 à 10 issues `ECHEC` à chaque passage, de façon constante. Les logs publics ne donnent que les compteurs ; la cause n'est pas établie ici.
- **Mails de notification** : non rapprochés. Les traces GitHub suffisent à couvrir toute la période.

Les deux premiers reliquats sont traités par la suite du 23/12 ci-dessous.

## Suite et clôture (23/12/2026)

Arbitrages d'Adrien du 22/12 (GO conditionnel de fusion de la PR 251) et du 23/12 (GO correctifs, puis clôture). Le chantier est **clos** le 23/12.

### PR 251 et PR 248 : vérifiées en production, closes

- **PR 251.**
  - Le 22/12, de 13:35 à 14:30 UTC, les relais et la planification ont répondu « déjà consigné », travail sauté, Neon non sollicité. Le battement sny-clics de 14:30 a sauté (« rien de nouveau ») : un relais sauté ne le réveille plus.
  - Le 23/12, cycle et Discovery ont été consignés à 05:01 UTC, dès l'ouverture de la fenêtre. Le bilan du cycle est « complet », aucune étape n'a échoué. La nuit, toutes les gardes ont sauté sans requête.
- **`queue: max`** : disponible, mais écartée. Un job en attente avec `queue` est quand même évincé par un nouveau job sans `queue` (démontré par un essai). Il faudrait la poser sur les ~10 workflows du groupe `sny-telegram`.
- **PR 248.** `sny-controle`, déclenché le 23/12 avec `rapport_seul=true` (lecture seule, aucune alerte possible) : `mesure-seo` a tourné en 2 min 46 (annulé à 10 min le 21/12), `GSC_LECTURE_OK`, 91/92 URL du sitemap indexées.

### Discovery (PR 254, main 19158943)

**Mesuré du 14 au 22/12, plafond 8 :**
- au moins 11 candidats neufs par jour occupaient les 8 places ;
- aucun dossier en attente n'était réexaminé, et 20 ont expiré sans réexamen ;
- un neuf reporté n'était consigné nulle part et pouvait sortir de la fenêtre de 7 jours sans trace.

**Correctif :**
- plafond **16** ;
- un neuf reporté est consigné `attente`, jamais examiné (`last_checked` nul), avec sa clé, sa première détection et sa provenance — aucune migration ;
- les signaux jamais examinés passent par ordre de détection ;
- **4 places sont réservées** aux dossiers déjà examinés ;
- critères éditoriaux et expiration (21 jours) **inchangés** ;
- compteurs ajoutés au journal (ligne `file :`) : stock, jamais examinés, ancienneté, réexamens faits, reportés consignés, expirés sans aucun examen.

**Reprise (`sny-discovery`, `reprise_saturation`)**, plan à blanc puis exécution le 23/12 (run 51286005608) :

| Catégorie | Résultat |
|---|---|
| Expirés depuis le 14/12, réexaminés | **20 signaux** (titres), formant **19 histoires** : deux titres de la même histoire ont été qualifiés ensemble et partagent son issue. Les 19 histoires ont été évaluées : 15 restent en attente de recoupement, 4 sont écartées, 0 proposition. Coût : 0,028 $. |
| Réconciliation au niveau des signaux | **16 signaux en attente + 4 écartés = 20.** Les 16 ont été ré-expirés au sous-passage suivant, après leur examen, selon la règle des 21 jours. Preuve : ce sous-passage compte 16 expirés pour un stock initial de 46, identique au plan de 08:20, où la plus ancienne détection datait de 20,8 jours et où il n'y avait aucun expiré. Les 16 expirés sont donc tous des signaux repris, et « 0 expiré sans aucun examen ». |
| Candidats historiques jamais consignés | 4, retrouvés dans la presse du 23/11 au 17/12 (Google, 119 à 129 titres relus), consignés « reportés ». Le passage à blanc qui a suivi sur main les examine en premier. |
| Contrôle du plafond 16 sur les données réelles | Passage à blanc, run 51287628622 : 16 histoires évaluées (4 reportés, 10 réexamens, 2 neufs) ; le plus délaissé est passé de 20,6 à 13,1 jours sans examen. |

**Inconnues résiduelles (non reprises, arbitrage du 23/12) :**
- **47 expirations du 23/11 au 11/12**, antérieures à la période mesurée : on ne peut pas établir si elles ont été réexaminées. Elles ne sont pas reprises à ce stade.
- **Candidats que seul Bing fournissait** : Bing ne cherche pas dans le passé.
- **Éventuel reste au-delà du plafond de résultats de Google** sur la fenêtre passée.

### Sources suivies (PR 254)

- **Suspension de veille** : champ `suspendu: { depuis, motif }` au registre (`data/associations-watchlist.json`). La page n'est plus lue et elle est comptée `SUSPENDU`, jamais `ECHEC`. **Suspendre n'est pas retirer** : aucune ressource éditoriale publiée n'est modifiée.
- **Lien mort** : un document d'index qui répond 404/410 deux cycles de suite devient `LIEN_MORT` et n'est plus relu. Un document rattaché à une affaire reste relu, car son retrait est une information.

| Source | Décision (approuvée le 23/12) | Veille conservée |
|---|---|---|
| FCPE Paris | 2 documents morts sortent de la veille (`LIEN_MORT`) | Les deux rubriques |
| ADAVEM JP40 (Landes) | 3 pages suspendues : le domaine n'a plus d'adresse IP. Les annuaires officiels indiquent toujours adavem40.fr ; le domaine de messagerie adavemjp40.fr ne sert aucun site. | Fiche France Victimes |
| Paris Aide aux Victimes | Page suspendue tant que le HTTPS est en panne côté serveur ; jamais de repli en HTTP | Fiche France Victimes |
| MeTooEcole | 2 pages suspendues : le blocage anti-robot en CI est respecté, jamais contourné | Instagram (quotidien) et recherche presse quotidienne sur le collectif. Muse ne collecte qu'Instagram et n'est pas raccordé : il n'ajoute rien. Aucune tâche manuelle. |
| SOS Périscolaire | Page suspendue : application JavaScript, aucun texte lisible | Instagram (quotidien) |

**Essai à blanc sur main** (run 51286068010) :
- `ECHEC` 9 → 0 ;
- `SUSPENDU` 7, `LIEN_MORT` 2 ;
- 38 → 29 requêtes par passage ;
- « AUCUNE écriture » en base.

**Réactivation** : retirer `suspendu` de la page au registre (par exemple quand le HTTPS de PAV est rétabli).

### Suite convenue

- **Revue des sept passages productifs du 24 au 30/12** : lecture des lignes `file :` et `qualification :` de Discovery, et des issues des sources suivies dans le bilan du cycle.
- D'ici là, **aucun nouveau développement ni monitoring spécifique**, sauf incident avéré. Tout nouvel arbitrage sur le plafond attend cette revue.
