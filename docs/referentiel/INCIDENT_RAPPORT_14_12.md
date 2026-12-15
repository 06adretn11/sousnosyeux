# Incident : rapport du lundi 14/12/2026 non reçu — diagnostic (15/12/2026)

Lecture seule. Aucune écriture en base, aucun accès Neon hors des passages CI existants, aucun message envoyé. Les preuves sont des passages GitHub Actions (`gh run list` / `gh run view` / journaux de job) et des fichiers du dépôt à `origin/main` (00f789b).

## 1. Conclusion

**Catégorie : absence de mécanisme de notification**, aggravée par un défaut de **programmation** (cron GitHub non tenu).

- Le rapport du 14/12 **a été produit**, et avec des données fraîches. Le passage manuel du 14/12 à 08:25 UTC sur `main` contient le rapport A–H complet, avec les mesures de production du jour.
- Ce rapport n'a été **transmis nulle part**. Le dispositif écrit dans le résumé du job GitHub, et rien d'autre : ni Telegram, ni courriel, ni fichier versionné. C'est voulu et écrit dans le code : « pas de nouveau digest, pas de message Telegram » (à `origin/main` 00f789b : `scripts/referentiel/rapport-hebdo.mjs:5`, `.github/workflows/sny-controle.yml:44-45`). La lecture reposait sur une « routine de pilotage du lundi » et sur un agent lancé pendant la revue (`docs/referentiel/RECEPTION_PR194.md:264-265`). Aucun des deux n'envoie quoi que ce soit à Adrien.
- **Aucune alerte n'était possible**, pour trois raisons :
  1. Aucun envoi n'existe, donc aucun échec d'envoi n'est détectable.
  2. L'étape `node … | tee` tourne sous `bash -e` sans `pipefail`. C'est le shell par défaut de GitHub quand `shell:` n'est pas précisé. Un plantage du rapport laissait donc l'étape **verte**.
  3. GitHub ne signale ni un cron en retard ni un cron sauté.
- En plus, le **cron du lundi n'a pas tourné le lundi**. Le passage planifié de la semaine a démarré le **mardi 15/12 à 02:23 UTC**, soit environ 20 h après le créneau de 06:30 UTC. Le même jour, aucun workflow planifié du dépôt n'a tourné.

## 2. La chaîne, maillon par maillon

| Maillon | Ce qui était prévu | Ce qui s'est passé le 14/12 | Preuve |
|---|---|---|---|
| Programmation | `cron: '30 6 * * 1'`, en UTC (07:30 à Paris en hiver) | Aucun passage planifié le 14/12. Le passage `schedule` de la semaine (49446344851) démarre le **15/12 à 02:23:33 UTC** | `sny-controle.yml:9` (à 761bcd5 et e8999ef) ; `gh run list --workflow sny-controle.yml` |
| Cron GitHub du dépôt ce jour-là | `sny-cycle` toutes les 30 min de 06 à 17 h ; `sny-discovery` de même ; `sny-maj-fiches` toutes les heures | **Aucun passage planifié le 14/12** : `sny-cycle` 13/12 21:49 puis 15/12 01:59 ; `sny-discovery` 13/12 19:52 puis 14/12 22:26 ; `sny-maj-fiches` 13/12 22:18 puis 15/12 02:47 | `gh run list --event schedule` (3 workflows) |
| Antécédent | — | 07/12 : passage planifié à 19:59 UTC, soit 13,5 h de retard. Ce passage ne contenait pas encore l'étape du rapport : la PR 194 a été fusionnée le soir | run 47906158025 (étapes listées) |
| Génération | Étape « Rapport d'exécution éditoriale » du job `controle` | **Produit 3 fois**, sans aucun échec : 14/12 08:25 UTC (manuel, `main`, e8999ef, `rapport_seul`) ; 14/12 09:29 UTC (manuel, branche `seo/carte-demande-anonymisee`, 772141c) ; 15/12 02:23 UTC (planifié, `main`, 761bcd5) | runs 49243919477, 49254630855, 49446344851 : toutes les étapes `success` |
| Déclenchement manuel | — | Les deux passages du 14/12 ont été lancés par le compte `06adretn11` (`workflow_dispatch`). Le rapport du lundi n'existe ce jour-là que **grâce à ce déclenchement manuel** | `gh api …/runs/49243919477` : actor, event |
| Fraîcheur des données | Mesures Neon lues pendant le passage | 08:25 : `mesure_le` = 2026-12-14T08:25:29Z ; 15/12 : 2026-12-15T02:23:55Z. Le contrôle du jour (section E) a été **sauté** à 08:25 (`rapport_seul`) ; à 02:23 le 15/12 : 0 constat, 74 pages lues. Données du dépôt : celles du commit du passage | journaux des jobs 151496946805 et 152208386499 (blocs `MESURES:DEBUT`) |
| Stockage | Résumé du job (`$GITHUB_STEP_SUMMARY`) | Le rapport n'existe que là, et dans le journal du job (durée de rétention de GitHub). Il n'est ni versionné ni archivé | `sny-controle.yml:48` (00f789b) |
| Canal de transmission | **Aucun.** Lecture « Actions → sny-controle → dernier passage » ou cockpit local `--depuis-ci` | Rien n'a été poussé vers Adrien | `RECEPTION_PR194.md:264-265` ; `rapport-hebdo.mjs:5` (00f789b) |
| Notification envoyée | Aucune (choix du 05/12) | **Aucune** | absence de tout appel Telegram dans l'étape ; le job ne détient pas d'autre canal |
| Alerte d'absence | Aucune | Aucune : (1) rien à surveiller ; (2) `\| tee` sans `pipefail` masque un échec de génération ; (3) un cron en retard n'alerte pas | `sny-controle.yml:48` ; shell par défaut GitHub `bash -e {0}` |

### Écart de contenu entre les rapports du 14/12 et du 15/12 (preuve de fraîcheur)

Les sections B et D diffèrent sur une nuit, ce qui confirme que chaque passage relit la base. Exemples : Discovery 71 signaux le 14/12, 80 le 15/12 ; clics reçus sur 7 jours 66, puis 71. Dans les deux rapports : **1 décision enregistrée non appliquée** (5aa7ec2d → PARIS-006, 16 jours puis 17 jours) et **0 GO échoué**.

## 3. Ce qui n'est pas en cause

- **La génération** : 3 passages sur 3 ont réussi, et le banc a obtenu 22/22.
- **La qualité des données** : les mesures du jour ont été lues, et les trous d'observabilité sont déclarés comme d'habitude. Seule limite : à 08:25, le contrôle du jour n'a pas tourné (`rapport_seul`).

## 4. Risques voisins relevés (non corrigés ici)

- `--depuis-ci` prend le **dernier passage réussi, quelle que soit sa branche** (`rapport-hebdo.mjs:189` à 00f789b). Les mesures relisent la même base, mais le code qui les calcule peut être celui d'une branche. Le 14/12 à 09:29, un passage de branche aurait été retenu.
- La « sous-routine Growth & SEO » (`docs/seo/PILOTAGE_SEO.md`) dépend du même cron.

## 5. Correctif (cette PR, non fusionnée)

1. **Transmission** : une étape **« Transmettre le rapport à Adrien (ou alerter de son échec) »** (`scripts/referentiel/transmettre-rapport.mjs`). Elle envoie **un seul message Telegram par semaine**, extrait du rapport que le même passage vient de produire. Ce n'est pas un second rapport. Le message contient : les HOLD et décisions de la section G, la ligne GO de D, le contrôle E, les remontées F, la couverture I, et le lien vers le rapport complet.
2. **Alertes explicites** :
   - si le rapport est absent ou en échec, Adrien reçoit le message « ⚠️ Rapport du lundi NON produit » et le job échoue ;
   - si le message n'est pas parti, le job échoue, et GitHub prévient par courriel le propriétaire du workflow planifié ;
   - un passage en retard de plus de 3 h est signalé dans le message.
3. **Génération** : l'étape du rapport échoue désormais avec lui (fin du `| tee` sans `pipefail`).
4. **Programmation** :
   - le cron passe à `17 6 * * 1`, en dehors du créneau saturé de la demi-heure ;
   - le **cœur de rythme du Worker `sny-telegram`** (Cloudflare) déclenche aussi `sny-controle` le lundi à 06:17 UTC, avec `transmettre=true`. Ce Worker relance déjà `sny-clics` toutes les 30 min, précisément parce que le cron GitHub est irrégulier (`workers/telegram-webhook/worker.mjs`, commentaire « CŒUR DE RYTHME ») ;
   - la transmission vérifie, en lecture via l'API Actions, qu'aucun autre passage n'a déjà transmis le rapport depuis le lundi de la semaine (un essai en semaine ne supprime donc pas le rapport du lundi suivant). Le message part donc une fois, même si les deux déclencheurs tournent.
5. **Rien d'autre** : pas de nouveau rapport, pas d'autre notification, Muse et les workflows sociaux sont inchangés.

**Mise en service, sur GO d'Adrien :**
1. Fusion de la PR. Le cron GitHub et l'étape de transmission prennent effet au lundi suivant.
2. Redéploiement du Worker : `sny-webhook-admin`, action `deploy`. Sans ce redéploiement, seul le cron GitHub déclenche le lundi.

**Risque résiduel** : si ni le cron GitHub ni le Worker ne tournent, aucune alerte ne part. Un défaut de Cloudflare et de GitHub le même jour est jugé improbable, mais il n'est pas couvert.

## 6. Rattrapage

Voir `docs/referentiel/RAPPORT_RATTRAPAGE_14_12.md`. Il a été produit en lecture seule, à partir des mesures du passage du 14/12 à 08:25 UTC, avec un périmètre daté et des écarts explicites.
