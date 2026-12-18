# Régressions introduites directement sur `main` — constat et étude (18/12/2026)

> Remontée **RM-20261218-01** ([registre](../referentiel/REMONTEES.md)). Étude seulement : **rien n'est mis en œuvre** sans arbitrage d'Adrien.
> Correctif des six échecs constatés : PR 224.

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

## 4. Décision attendue

Retenir, ou non, chacune des trois pistes, ou les ajourner. Chaque piste retenue fera l'objet d'une PR dédiée, fusionnée par Adrien. Aucune modification de workflow de production n'est faite sans cet arbitrage.
