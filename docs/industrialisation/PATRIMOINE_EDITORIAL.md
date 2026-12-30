# Maintenance du patrimoine éditorial et des contributions

## Ce que fait le moteur

1. **Référentiel** (`scripts/lib/referentiel-editorial.mjs`). Il recense chaque contenu enrichissable à partir des données existantes : articles servis, pages éditoriales, dossiers, hubs approuvés. Un nouvel article ou hub y entre sans développement. Consultation : `node scripts/referentiel-editorial.mjs` (lecture seule).
2. **Découpage** (`unites-information.mjs`). Une publication est séparée en unités : parole propre, affirmation sur un tiers, annonce, piste judiciaire… Chacune a son niveau de preuve.
3. **Rattachement** (`rattachement-editorial.mjs`). Il repose sur des éléments nommés : loi, acteur, territoire, institution. Une simple ressemblance est signalée et ne suffit jamais. Aucun rattachement n'est publiable en l'état.
4. **Instruction et arbitrage** (`contributions.mjs`). Chaque contribution a un état, et l'éditeur n'est sollicité que lorsqu'il peut trancher.

## États

| État | Sens |
|---|---|
| Nouvelle | Pas encore instruite, un jour au plus |
| En attente de qualification | À instruire, ou revue demandée |
| Discovery en cours | Recherche de presse, ou articles transmis |
| Proposition prête | L'éditeur peut trancher |
| Intervention humaine | Une vérification manque |
| Validée, à intégrer | Retenue, contenu pas encore modifié |
| Traitée | Déjà publiée, doublon ou rejet |

« Notifiée » n'est pas un état : une notification ne vaut pas traitement.

## Arbitrage sur Telegram

Un message par contribution, quatre au plus par passage, sans rappel répété. Boutons : **Valider**, **À revoir**, **Autre destination** (s'il en existe une), **Rejeter**. Ils réutilisent un format que le Worker accepte déjà : aucun redéploiement.

Une instruction rédigée à la main (`data/contributions-instruites.json`) l'emporte sur l'automatique et rouvre l'arbitrage d'une piste déjà notifiée.

## Garde-fous

- Aucune affaire n'est créée. Seuls des **titres de presse** entrent dans la file de Discovery, qui applique ses contrôles.
- Valider ne publie rien.
- Une recherche en panne est consignée comme panne, jamais comme absence de résultat.
- Si le passage échoue, l'ancien envoi groupé prend le relais.

## Note de sécurité et RGPD

- **Exécution** : dans le passage GitHub Actions existant. Aucun nouveau déclencheur, service ou programme au démarrage.
- **Privilèges et secrets** : inchangés.
- **Réseau** : le passage de notification interroge désormais Bing Actualités, par noms de lieux ou d'établissements. Quatre enquêtes par passage au plus, deux requêtes chacune.
- **Stockage** : table `discovery_etat`, déjà en service, clés `contribution:*`. Aucune migration.
- **Minimisation** : la légende entière n'est jamais conservée. Les courts passages sont retirés après l'envoi. Les journaux ne portent que des comptes et des codes.
- **Point à connaître** : un nom propre cité dans une contribution peut servir de mot de recherche, et il est gardé dans l'instruction, en base privée.
- **Revue** : à faire relire si la recherche s'étend à d'autres sources ou à des personnes.

## Retour arrière

Annuler la PR rétablit l'envoi groupé. Les clés `contribution:*` restent alors en base sans effet.
