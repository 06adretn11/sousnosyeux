# Pilote des contributions — protocole

But : tester les vrais boutons Telegram et toute la chaîne d'intégration sur **deux contributions**, avant l'activation générale.

État au 1er janvier 2027 : **actif** depuis le 31/12/2026, jusqu'au 08/01/2027 inclus. Premier passage conforme : 3 messages envoyés, puis validés par Adrien. REVIEW reste à tester : voir « Test complémentaire ».

## Périmètre

| Référence | Contribution | Destination | Clé du message | Ce qu'elle teste |
|---|---|---|---|---|
| `46c61fad` | Rassemblement du 18 décembre, établi par la presse | Page Paris | `58e342f8` | VALIDATE, puis double clic |
| `46c61fad` | La même | Fiche FR-2026-0151 | `aa3a82aa` | Deuxième destination, décidée séparément |
| `fb55291f` | Emmanuel Grégoire, demande d'obligation légale | Page Paris | `2031dee0` | REVIEW, correction réelle, nouveau VALIDATE |

**Condition pour `fb55291f`** : compte @emmanuel_gregoire authentifié. Validé par Adrien le 31/12/2026.

**`46c61fad` ne dépend d'aucun compte Instagram** : le texte repose sur un article de presse lu en entier. Il avait été repéré par un compte dont le titulaire n'est pas établi ; rien de ce compte n'est repris.

Exclues : `c6a68502` (compte non établi) et `59f30583` (l'article demande un second GO, sur son empreinte).

## Ce que fait le mode « pilote »

- Seules les références nommées, déjà rédigées et relues, sont envoyées. Cinq au plus.
- Un clic sur toute autre contribution ne décide rien.
- Rien ne part vers Discovery. La collecte reste en simulation.
- L'ancien envoi groupé continue pour le reste, sans emporter les références du pilote.
- À la date de fin, le pilote revient seul en simulation. Les décisions prises sont conservées.
- Fichier mal rempli, liste vide ou trop longue : simulation.

## Préalables

Voir l'ordre de fusion dans la description des PR : matière d'abord, moteur ensuite, activation en dernier, chacune sur GO.

La PR d'activation ne change que `data/contributions-activation.json`. Durée : le temps de deux cycles, des décisions et de la première intégration. **Dix jours au plus** : au-delà, retour automatique en simulation.

## Déroulé

| Étape | Qui | Action | Résultat attendu |
|---|---|---|---|
| 1 | Cycle quotidien (vers 6 h 30 UTC) | Envoi | 3 messages, pas un de plus. Journal : `contributions [pilote]`, `3 proposition(s) envoyée(s)` |
| 2 | Adrien | Lire chaque message, ouvrir la source et la destination | Le texte est celui de l'aperçu |
| 3 | Adrien | `58e342f8` : VALIDATE, puis VALIDATE encore | « Texte retenu », puis « Déjà enregistrée » |
| 4 | Adrien | `2031dee0` : REVIEW, choisir une correction, VALIDATE sur le nouveau message | Un nouveau message arrive. L'ancien répond « remplacée » |
| 5 | Adrien | `aa3a82aa` : VALIDATE ou REJECT, au choix | Décision séparée de l'étape 3 |
| 6 | Cycle du lendemain | Aucun rappel | 0 message du pilote |
| 7 | Sur GO | Lancer à la main le workflow `sny-integrer-contributions` | Une PR contenant seulement les textes validés |
| 8 | Adrien | Lire la PR, la fusionner | Publication |
| 9 | Session | Contrôler les pages, le rapport et la mémoire | Texte servi identique au texte validé |

REJECT n'est pas demandé : il est vérifié sur des données isolées (`scripts/qa/test-contributions-editoriales.mjs`), jamais sur une contribution pertinente.

## Test complémentaire : REVIEW (janvier 2027)

`2031dee0` a été validé directement le 01/01/2027. Sa décision est enregistrée : REVIEW ne peut plus y être testé. Une troisième contribution est donc ajoutée, `ddb1e4ac` (Centre Boris-Cyrulnik, page Paris).

**Correction réelle à faire** : la page mentionne déjà l'inauguration du 20 novembre. La seconde phrase la répète ; la première, avec les chiffres, suffit.

**Fusion de la PR : après le passage du 02/01**, pour que le contrôle anti-doublons des trois premiers messages reste lisible.

| Étape | Action | Résultat attendu |
|---|---|---|
| 1 | Premier cycle après la fusion | 1 message, clé `b8949cd3`. Les trois premiers ne repartent pas |
| 2 | REVIEW | Un message liste les corrections possibles |
| 3 | « ✂️ Garder la 1re phrase seule » | Un nouveau message, clé `00a17257`, sans la seconde phrase |
| 4 | VALIDATE sur l'ancien message | « remplacée », aucune décision |
| 5 | VALIDATE sur le nouveau | « Texte retenu ». Rien n'est publié |
| 6 | Cycle suivant | 0 message du pilote |

**Limite connue** : ce bouton raccourcit le texte mais garde les précisions, même si elles portent sur la phrase retirée. Sans effet ici, car la précision porte sur les chiffres. À corriger avant l'activation générale.

## Critères de réussite

- 3 messages envoyés, aucun doublon après deux cycles.
- Chaque clic reçoit une réponse et laisse une seule décision.
- La PR d'intégration contient exactement les textes validés, corrections comprises.
- Rien n'est publié avant la fusion.
- Aucune autre page ne change ; aucun titre transmis à Discovery ; la maintenance des affaires passe comme la veille.

Un seul critère manqué : retour en `simulation` et diagnostic avant toute suite.

## Retour arrière

| Moment | Action |
|---|---|
| Avant la fusion de la PR d'intégration | `mode: "simulation"`. Rien n'est publié |
| Après publication | `node scripts/integrer-contributions.mjs --retirer <référence> --motif "…" --ecrire`, puis PR. La trace est conservée |

## Préserver le stock, sans le traiter

Deux réglages indépendants :

| Réglage | Effet | Mode |
|---|---|---|
| `stock_depuis: "2026-12-11"` | Les publications Muse depuis cette date restent éligibles, quelle que soit la date d'activation | tous |
| `reprise_depuis` | Relit l'archive et propose | `actif` seulement, sur GO |

- **Le stock est l'archive privée de Muse.** Ses fichiers ne sont jamais réécrits. Chaque cycle vérifie qu'aucun jour ne manque et le dit au journal : `Stock Muse depuis le 2026-12-11 : 20/20 jour(s) conservé(s)`. Un seul appel, en lecture ; aucun contenu n'est lu.
- **La reprise avance par tranches de sept jours d'archive et par cycle.** Plus de limite à 31 jours : une activation en mars ne perd rien. La position atteinte est mémorisée ; une panne reprend au même endroit.
- **Pas de doublon.** Une instruction déjà en mémoire n'est jamais écrasée. Paroles déjà proposées, témoignages écartés et signaux remis à une affaire ne sont pas rouverts.
- **Pas d'avalanche.** Quatre messages au plus par jour, regroupement par événement.
- **Rien n'est publié** sans VALIDATE, puis intégration.

Limites :

- La reprise ne couvre que Muse. Une piste venue d'un site suivi et déjà notifiée a perdu son extrait (minimisation prévue par la migration 028) ; il faut rouvrir sa page.
- Elle repose sur le résumé de Muse. Les vidéos déjà reçues restent donc « lecture incomplète ».

## Note de sécurité

- **Objet** : envoyer et décider quelques propositions éditoriales. **Emplacement** : GitHub Actions, dépôt public.
- **Démarrage** : aucun nouveau déclencheur. Le cycle quotidien existant lit le fichier d'activation.
- **Accès** : Neon et Telegram, avec les secrets existants. Aucun droit nouveau, aucune migration.
- **Données** : le texte proposé, la source publique et la décision. Aucun texte de Muse n'est écrit dans les journaux.
