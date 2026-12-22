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
