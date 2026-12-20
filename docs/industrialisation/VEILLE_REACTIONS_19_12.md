# Veille des réactions et des échéances — corrections génériques après le NO GO du 19/12/2026

## Pourquoi

La relecture de l'article « lois protection des enfants » a révélé trois réactions publiées et non détectées :
- le communiqué commun CNAPE / UNICEF France / GEPSo du 18/12 ;
- la réaction d'UNICEF du 9/12 ;
- l'avis de la CNCDH du 10/11.

Quatre causes, chacune générique :

| Cause | Correction |
|---|---|
| Les organisations auteures de ces réactions n'étaient pas dans le registre des acteurs | Ajout de CNAPE, GEPSo, UNICEF France, CNCDH et Be Brave France dans `data/associations-watchlist.json`, lus par `--sources-suivies` |
| Aucune recherche n'était relancée entre le GO rédaction et la relecture | `scripts/relancer-reactions.mjs` + `data/sujets-suivis.json` |
| Muse n'a rien remonté | `scripts/diagnostic-muse.mjs` : aucun workflow ne fournit le jeton, donc Muse n'est jamais lu en CI |
| Le calendrier cité par l'article n'était suivi par aucun outil | `scripts/suivre-echeances-legislatives.mjs` + `data/echeances-legislatives.json` |

## Usage

```
node scripts/relancer-reactions.mjs --sujet lois-protection-enfants-2026
node scripts/diagnostic-muse.mjs
node scripts/suivre-echeances-legislatives.mjs            # ou --le AAAA-MM-JJ pour simuler
```

Quand les lancer :
- **la relance**, après chaque GO rédaction et juste avant la relecture finale ;
- **les échéances**, à chaque relecture et après chaque date du calendrier.

## Garanties (vérifiées par `scripts/qa/test-veille-reactions.mjs`)

- **Aucune écriture.** Les scripts ne publient rien et n'écrivent ni dans un brouillon, ni en base, ni dans Telegram. Ils *proposent* des documents à lire.
- **Un échec n'est pas une absence.** Un flux illisible, une recherche en panne ou un **flux lisible mais périmé** (cas réel : le flux RSS de la CNCDH s'arrête en 2025) devient un incident. La couverture est alors déclarée PARTIELLE et conclure « pas de réaction » est interdit.
- **Filtres de la relance :**
  - les URL déjà citées par le brouillon, les documents sans date et ceux hors fenêtre sont écartés et comptés ;
  - les médias payants exclus par la ligne éditoriale (Mediapart, Libération) sont écartés.
- **Muse :** le diagnostic ne rapporte que la présence du jeton (oui/non), jamais sa valeur ni le contenu privé des fichiers. Raccorder le jeton dans un workflow reste un GO humain (`CIRCUIT_EDITORIAL_18_12.md` §7).
- **Échéances :**
  - une échéance passée n'a jamais d'issue déduite : elle reste « à vérifier » jusqu'à ce qu'une issue soit renseignée à la main, avec sa source ;
  - un brouillon qui cite encore une échéance passée est signalé « à revoir ».

## Premier passage réel (19/12/2026)

La relance sur le sujet `lois-protection-enfants-2026` propose une trentaine de documents à lire, dont des réactions absentes de l'article :
- le collectif SOS Périscolaire sur RMC, le 18/12 ;
- l'entretien sur ici Lorraine, le 16/12 ;
- Dalloz Actualité, le 10/12.

Ces documents n'ont **pas** été lus ni ajoutés. Leur lecture relève de la relecture éditoriale.

À lire à la main, faute de flux : GEPSo, UNICEF France, Be Brave France et Innocence en Danger.

## Fusion, recette et clôture (20/12/2026)

- **GO fusion** d'Adrien du 20/12/2026. PR 238 rebasée sur main, CI verte (qa + Workers Builds) sur le SHA final `66db6937`, fusionnée en `f65648cb` (fusion verrouillée sur ce SHA). Ajout du même jour : les échéances citées par les **articles publics** (version servie) sont surveillées avec les brouillons, un seul signal par échéance.
- **Déploiement** : Workers Builds en succès. **Contenus publics inchangés** : les 93 URL (sitemap, robots.txt et toutes les pages du sitemap) ont la même empreinte sha256 avant et après le déploiement.
- **Premier passage réel depuis main** (20/12, lecture seule, rien écrit) :
  - `suivre-echeances-legislatives` : 4 échéances, aucune passée ; séance du Sénat à J-29 ; 0 texte à revoir ;
  - `diagnostic-muse` : **NON_RACCORDE** (sny-clics lirait Muse si le jeton était fourni ; aucun workflow ne le fournit) ;
  - `relancer-reactions` : 25 documents à lire (dont 1 via le flux CNAPE), couverture PARTIELLE ; à lire à la main : GEPSo, UNICEF France, CNCDH, Be Brave France, Innocence en Danger.

### Ce qui tourne automatiquement, ce qui reste manuel

| Mécanisme | Exécution | Où |
|---|---|---|
| Veille des affaires publiées (Google News) | automatique, quotidienne | `sny-cycle` → `watch-updates.mjs` |
| Publications des organismes suivis (registre `associations-watchlist.json`) | automatique, quotidienne — **inclut désormais** les pages CNAPE (flux RSS), GEPSo et CNCDH ajoutées par la PR 238 | `sny-cycle` → `maintenance-cycle.mjs --sources-suivies` |
| Identité vérifiée des acteurs pour les opportunités éditoriales | automatique (même registre, 5 organismes ajoutés) | `sny-clics` → `proposer-opportunites.mjs` |
| Relance des réactions d'un sujet | **manuelle** — après chaque GO rédaction et avant relecture finale | `node scripts/relancer-reactions.mjs --sujet <id>` |
| Échéances législatives (brouillons + articles publics) | **manuelle** | `node scripts/suivre-echeances-legislatives.mjs` |
| Diagnostic Muse | **manuel** ; Muse jamais lu en CI | `node scripts/diagnostic-muse.mjs` |

### Raccordement minimal possible (non réalisé, sans nouveau développement)

1. **Échéances** : une étape dans `sny-controle` (lundi, `contents: read`) : `node scripts/suivre-echeances-legislatives.mjs | tee -a "$GITHUB_STEP_SUMMARY"`. Hors ligne, sans secret, code de sortie toujours 0. Limite : le rapport reste dans le résumé du run ; une alerte Telegram serait un développement.
2. **Relance des réactions** : reste déclenchée par un GO rédaction (événement, pas calendrier). Au plus, une étape hebdomadaire `--sans-recherche` (flux des organismes seulement) dans `sny-controle`.
3. **Muse** : fournir `SNY_MUSE_INBOX_TOKEN` à l'étape de `sny-clics` qui le lit — **GO humain requis**, procédure `docs/industrialisation/CIRCUIT_EDITORIAL_18_12.md` §7.

### Points ouverts
- **Diagnostic Muse : NON_RACCORDE.**
- Raccordements 1 à 3 ci-dessus : à décider.
- Flux manquants (GEPSo, UNICEF France, CNCDH, Be Brave France, Innocence en Danger) : lecture manuelle.
- Article loi : l'écart « mis à jour le 19 » (texte) / « le 20 » (page) sera corrigé à la prochaine mise à jour éditoriale.

**Chantier de développement clos.**
