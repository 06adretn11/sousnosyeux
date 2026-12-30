# Pilote des contributions — protocole

But : tester les vrais boutons Telegram et toute la chaîne d'intégration sur **deux contributions**, avant l'activation générale.

État au 30 décembre 2026 : préparé, **non activé**. Le fichier `data/contributions-activation.json` reste en `simulation`.

## Périmètre

| Référence | Contribution | Destination | Clé du message | Ce qu'elle teste |
|---|---|---|---|---|
| `fb55291f` | Emmanuel Grégoire, demande d'obligation légale | Page Paris | `2031dee0` | REVIEW, puis VALIDATE sur la version corrigée |
| `46c61fad` | Du bruit pour les enfants, rassemblement | Page Paris | `f6da68d0` | VALIDATE direct |
| `46c61fad` | La même | Fiche FR-2026-0151 | `b06e080a` | Deuxième destination, décidée séparément |

Exclues de cette première étape :

- `c6a68502` (Les Petits Parisiens) : le compte n'est pas confirmé ;
- `59f30583` (article sur la loi) : l'article demande un second GO, sur son empreinte. Deuxième étape.

## Ce que fait le mode « pilote »

- Seules les références nommées, déjà rédigées et relues, sont envoyées. Cinq au plus.
- Un clic sur toute autre contribution ne décide rien.
- Rien ne part vers Discovery. La collecte reste en simulation.
- L'ancien envoi groupé continue pour le reste, sans emporter les références du pilote.
- À la date de fin, le pilote revient seul en simulation. Les décisions prises sont conservées.
- Fichier mal rempli, liste vide ou trop longue : simulation.

## Préalables

1. PR 283 fusionnée : elle contient les textes rédigés. Sans elle, le pilote n'envoie rien et le dit au journal.
2. PR du mode pilote fusionnée.
3. GO sur la modification suivante de `data/contributions-activation.json`, dans une PR séparée :

```json
"mode": "pilote",
"refs": ["fb55291f", "46c61fad"],
"jusqu_au": "AAAA-MM-JJ",
"go": "Adrien Etienne, AAAA-MM-JJ, pilote sur deux contributions"
```

Durée conseillée : dix jours.

## Déroulé

| Étape | Qui | Action | Résultat attendu |
|---|---|---|---|
| 1 | Cycle quotidien (vers 6 h 30 UTC) | Envoi | 3 messages, pas un de plus. Journal : `contributions [pilote]`, `3 proposition(s) envoyée(s)` |
| 2 | Adrien | Lire chaque message, ouvrir la source et la destination | Le texte est celui de l'aperçu |
| 3 | Adrien | `f6da68d0` : VALIDATE, puis VALIDATE encore | « Texte retenu », puis « Déjà enregistrée » |
| 4 | Adrien | `2031dee0` : REVIEW, choisir une correction, VALIDATE sur le nouveau message | Un nouveau message arrive. L'ancien répond « remplacée » |
| 5 | Adrien | `b06e080a` : VALIDATE ou REJECT, au choix | Décision séparée de l'étape 3 |
| 6 | Cycle du lendemain | Aucun rappel | 0 message du pilote |
| 7 | Sur GO | Lancer à la main le workflow `sny-integrer-contributions` | Une PR contenant seulement les textes validés |
| 8 | Adrien | Lire la PR, la fusionner | Publication |
| 9 | Session | Contrôler les pages, le rapport et la mémoire | Texte servi identique au texte validé |

REJECT n'est définitif que pour la machine : la proposition ne revient pas, sauf nouvelle rédaction. Ne l'utiliser que sur un texte réellement refusé.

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

## Ensuite : activation générale

Deuxième étape : `59f30583`, avec GO sur l'empreinte de l'article. Puis le mode `actif`, avec deux dates :

- `depuis` : le jour de l'activation. Les pistes plus anciennes ne sont pas traitées en silence ;
- `reprise_depuis` : la date à partir de laquelle l'archive Muse est **relue une fois**.

### Pourquoi la reprise est nécessaire

La simulation ne consomme rien. Trois mécanismes plus anciens auraient pourtant empêché une reprise :

1. **Positions générales.** Le premier tri les met de côté et les marque « lues ». Le moteur en retiendrait 19, mais ne les rouvrirait jamais.
2. **Date d'activation.** Toute piste antérieure à `depuis` est comptée, non traitée.
3. **Ancien envoi groupé.** Il efface l'extrait d'une piste une fois notifiée : elle ne peut plus être instruite depuis la base.

La reprise relit les textes dans l'archive privée. Elle ne concerne que les positions écartées et les pistes. Paroles déjà proposées, témoignages écartés et signaux déjà remis à une affaire ne sont pas rouverts.

### Mesure sur l'archive réelle (20 jours, 77 publications)

| | Sans reprise | Avec reprise |
|---|---|---|
| Publications relues | 0 | 74 |
| Pistes connues du moteur | 20 | 39 |
| Pistes laissées hors activation | 11 | 0 |
| Messages d'arbitrage | 5 | 19 |

Les 19 messages arriveraient par quatre au plus par jour.

### Limites de la reprise

- 31 jours au plus. Une activation après le 10 janvier 2027 perdrait les publications du 11 décembre, puis un jour de plus par jour d'attente.
- Elle ne couvre que Muse. Une piste venue d'un site suivi et déjà notifiée a perdu son extrait ; il faut rouvrir sa page.
- Elle repose sur le résumé de Muse, non sur la publication complète.

## Note de sécurité

- **Objet** : envoyer et décider quelques propositions éditoriales. **Emplacement** : GitHub Actions, dépôt public.
- **Démarrage** : aucun nouveau déclencheur. Le cycle quotidien existant lit le fichier d'activation.
- **Accès** : Neon et Telegram, avec les secrets existants. Aucun droit nouveau, aucune migration.
- **Données** : le texte proposé, la source publique et la décision. Aucun texte de Muse n'est écrit dans les journaux.
