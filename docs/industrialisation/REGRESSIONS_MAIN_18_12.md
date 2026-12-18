# Régressions introduites directement sur `main` — constat et étude (18/12/2026)

> Remontée **RM-20261218-01** ([registre](../referentiel/REMONTEES.md)). Correctif des six échecs constatés : PR 224, fusionnée le 18/12.
> **GO d'Adrien du 18/12 sur les trois orientations** : mises en œuvre par la PR 225 (voir §5).

## 1. Ce qui s'est passé

| Date | Commit sur `main` | Effet | Qui l'a vu |
|---|---|---|---|
| 10/12 | `3b088d8b` (PR 207, « X court ») | 5 assertions du banc social en échec (S01, S11) : le X de S01 perd la procédure et sa qualification complète | **Personne** : le banc est non bloquant (T3, 01/12) et un constat non bloquant n'est lu par aucun circuit |
| 17/12 08:11 | `e722bfb9` (bot, mise à jour validée de FR-2026-0154) | `test-format-abonnement` (bloquant social) en échec | `sny-clics` : porte sociale fermée, relais sauté, alerte Telegram « Porte sociale fermée » (sans commit en cause) |
| 17/12 15:06 | — | CI de la PR 218 (pages éditoriales) rouge sur un échec qu'elle n'a pas introduit | Découvert en réception, par un rejeu manuel sur `main` |

`main` reçoit deux sortes d'écritures sans passer par `sny-qa-pr` :
- les **commits du bot**, publications et mises à jour validées, soit 29 commits du 15/12 au 18/12 ;
- les **fusions de PR**, dont chacune était verte seule mais qui ne sont jamais rejouées ensemble.

## 2. Ce qui existe déjà (à réutiliser)

| Contrôle existant | Où | Couvre | Ne couvre pas |
|---|---|---|---|
| QA web avant publication | `sny-clics`, `sny-telegram` (`run-all`) | bloquants web et commun, avant chaque commit du bot | composant social (T3, voulu) |
| Porte sociale + alerte | `sny-clics`, `sny-telegram` (`run-all --composant social`, `alerte-porte-sociale.mjs`, dédoublonnage 6 h par cause dans `telegram_journal`) | bloquants social, à chaque passage | constats non bloquants ; commit en cause ; effet sur les PR ouvertes |
| QA de PR | `sny-qa-pr` (ref de fusion, `fetch-depth: 2`) | tout, sur la PR fusionnée avec `main` | ne dit pas si l'échec vient de la PR ou de `main` |

## 3. Pistes (sans nouveau workflow, sans nouveau type de notification)

1. **Constats non bloquants rendus visibles.** L'étape d'alerte de la porte sociale de `sny-clics` lirait aussi, dans le même journal, les lignes « constat » des étapes non bloquantes. Un constat **nouveau** serait joint au même message, avec le même dédoublonnage par cause sur 6 h. L'étape devrait alors s'exécuter aussi quand la porte passe et que le journal contient un constat. Coût : nul (le journal existe déjà). Notifications : une par cause nouvelle, jamais une par passage.
2. **Commit en cause dans l'alerte.** À chaque porte ouverte, consigner le SHA dans `telegram_journal`, qui sert déjà au dédoublonnage. L'alerte de fermeture nommerait alors les commits écoulés depuis ce SHA, avec les affaires concernées tirées des messages `publication: … (FR-…)`. Coût : une ligne en base par passage vert. Option moins coûteuse : une ligne seulement au changement d'état.
3. **Échec hérité signalé en PR.** Dans `sny-qa-pr`, **seulement si une étape échoue**, rejouer les scripts en échec sur `HEAD^1`, la base, déjà disponible grâce à `fetch-depth: 2`. Écrire ensuite au résumé du check « échec hérité de main » ou « échec introduit par la PR ». Coût : aucun quand la PR est verte ; quelques dizaines de secondes en cas d'échec. Notifications : aucune.

Écartées :
- **Un workflow QA sur chaque push de `main` :** il double les exécutions, 29 commits du bot en trois jours, pour une information que `sny-clics` produit déjà.
- **Rendre le banc bloquant :** cela reviendrait sur T3, qui avait bloqué la publication du site deux jours le 29/11.

## 4. Décision d'Adrien (18/12/2026)

GO sur les trois orientations, regroupées dans la PR 225 avec l'étude :
- conserver le dédoublonnage des alertes ;
- éviter toute notification répétitive sans information nouvelle ;
- maintenir provisoirement le banc pilote non bloquant ;
- inscrire au référentiel le besoin de distinguer les tests fonctionnels sur données stables des contrôles de conformité sur le corpus réel. C'est fait en **RM-20261218-02** : besoin qualifié, rien n'est développé.

## 5. Mise en œuvre (PR 225)

| Orientation | Ce qui change | Ce qui ne change pas |
|---|---|---|
| 1. Constats visibles | `run-all` écrit `constats=true` quand une étape non bloquante échoue. L'étape d'alerte de `sny-clics` et de `sny-telegram` s'exécute alors aussi quand la porte passe, avec un message d'information « Constats du banc social ». La clé `banc-constats:<signature>` n'est renvoyée qu'après 30 jours ; une assertion nouvelle donne une clé nouvelle. | Porte fermée : même message, même clé `porte-sociale:`, même rappel toutes les 6 h. Le relais reste conditionné à la seule porte. Le banc reste non bloquant. |
| 2. Commits possibles | Quand le message part, et seulement à ce moment-là, lecture de l'historique GitHub du même workflow : on remonte au dernier passage où la QA a tourné sans que l'alerte parte, puis on compare son SHA avec la tête. Quatre niveaux (arbitrage du 18/12, un seul commit n'est pas une preuve de causalité) : **commit responsable établi**, seulement après une reproduction avant/après faite par un humain, que l'alerte ne rend jamais ; **suspect principal**, un seul commit dans l'intervalle ; **hypothèses**, plusieurs commits, au plus 5 listés ; **cause indéterminée**, aucun commit ou aucun passage de référence. Contexte absent : rien n'est ajouté. | Aucune écriture en base, aucune bisection automatique. Pas de ligne par passage vert, contrairement à la piste initiale. Aucune lecture en cas de doublon. |
| 3. Hérité de main | `sny-qa-pr`, seulement en cas d'échec : `scripts/qa/echec-herite.mjs` rejoue `run-all` sur `HEAD^1`, puis écrit au résumé du check, étape par étape, « introduit par la PR », « hérité de main » ou « corrigé par la PR ». | Informatif : le script sort toujours 0, et le check reste rouge par ses propres étapes. Aucun coût quand la PR est verte. |

Test bloquant ajouté à `run-all` : `scripts/qa/test-regressions-qa.mjs`. Il vérifie la lecture des journaux, le dédoublonnage, la distinction entre preuve et hypothèse, l'API GitHub simulée, la comparaison avec la base et le câblage. Il vérifie aussi que le banc reste non bloquant, que le relais dépend de la seule porte et qu'aucun nouveau workflow n'a été ajouté.

Vérifié sur le vrai journal de la CI rouge du 17/12 : l'alerte y aurait nommé le format abonnement en échec, le banc en constat et les assertions S01/S11.
