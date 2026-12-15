# Réception PR 220 — Gouvernance du rapport du lundi (15/12/2026)

Réponse à la réception d'Adrien du 15/12. Rien n'est fusionné, publié ni envoyé. Aucun HOLD n'est levé.

## 1. Contrôles réalisés

| Point demandé | Contrôle | Résultat | Preuve |
|---|---|---|---|
| Programmation hebdomadaire effective | Cron GitHub `17 6 * * 1` et créneau du Worker `17 6 * * MON`, tous deux en UTC | **Lundi à 07:17, heure de Paris, en hiver ; 08:17 en été** (UTC+2 à partir du 28/03/2027). Le cron est en UTC : l'heure de Paris glisse d'une heure au changement d'heure | `sny-controle.yml`, `wrangler.jsonc` ; test `heureParis` (hiver 07:17, été 08:17) |
| Génération sur données réelles | Passage CI lancé sur la branche, en **lecture seule** (`rapport_seul`, sans transmission) | Succès. Rapport A–I complet, mesures Neon du 15/12, 142 lignes | run **49593861823** (commit 4bdaeff) ; étapes : rapport `success`, transmission `skipped` |
| Défaut trouvé par ce passage, puis corrigé | 1er passage réel (run 49591600139) : le rapport n'apparaissait plus dans le **journal** du job, alors que le cockpit `--depuis-ci` y relit les mesures | Corrigé (`cat rapport-hebdo.md`, commit 4bdaeff), puis vérifié : `--depuis-ci` relit les mesures du run 49593861823 | sortie locale : « mesures du passage sny-controle 49593861823 … → .cache/mesures.json » |
| Message Telegram exact | Message construit à partir du rapport du run 49593861823, avec `--essai` (rien n'est envoyé) | 3,4 k caractères (limite Telegram : 4 096) ; horodatage en heure de Paris | §4 ci-dessous |
| Accès simple au rapport complet et aux arbitrages | Le message contient les arbitrages : HOLD et écarts, 6 décisions, GO non appliqués, contrôle, remontées, couverture. Le rapport complet est derrière un lien vers le résumé du passage | Le résumé d'un passage d'un dépôt public s'ouvre **sans compte GitHub**. Réserve R2 | — |
| Alerte en cas d'échec de génération | Message « ⚠️ NON produit » et job rouge. Une entrée `essai_echec` permet de l'éprouver en réel | Vérifié en local (`--essai`, code 1). **Pas encore éprouvé en réel** (test T3) | test `messageEchec` |
| Alerte en cas d'échec de transmission | Si le message ne part pas, le job passe au rouge et GitHub envoie un courriel au propriétaire du workflow | Logique testée. **Non éprouvable en réel** sans casser un secret (R3) | `transmettre-rapport.mjs` |
| Pas de doublon si un run est rejoué | Avant l'envoi : recherche, via l'API Actions et en lecture, d'un passage de la **même semaine** dont l'étape de transmission a réussi | Logique testée. Fenêtre ramenée de « 5 jours » à « depuis le lundi », pour qu'un essai en semaine ne supprime pas le rapport du lundi suivant. Nom d'étape vérifié dans l'API réelle (`Transmettre le rapport à Adrien (ou alerter de son échec)`). **Pas encore éprouvé en réel** (test T2) | test de déduplication ; jobs du run 49593861823 |
| Compatibilité avec les notifications Telegram existantes | Même bot, même conversation, `prevenir()` existant | Le message n'a **ni bouton ni callback** : le Worker ignore tout ce qui n'est pas un clic de l'éditeur (`worker.mjs`, filtre `callback_query`). Rien n'est écrit dans `telegram_envois` : pas d'effet sur le plafond de 10 propositions par jour ni sur les clés de proposition. Le format HTML est celui des confirmations « Publié et vérifié » | `scripts/lib/prevenir.mjs` |
| Non-régression | QA complète | QA_PASSED. Seul échec : le contrôle social `ERR_MODULE_NOT_FOUND`, connu, dû au worktree sans `node_modules` | `scripts/qa/run-all.mjs` |

## 2. Test de bout en bout proposé (chaque envoi attend le GO d'Adrien)

Tous les passages ci-dessous partent de la branche `feat/gouvernance-rapport-hebdo`, avec `rapport_seul=true`. Ainsi, le contrôle des productions et ses alertes de sûreté ne tournent pas.

| Test | Déclenchement | Attendu | Messages reçus |
|---|---|---|---|
| T1 — réception | `transmettre=true` | 1 message « 📋 Rapport SNY du lundi » ; étape de transmission verte | **1** |
| T2 — rejeu | « Re-run » du passage T1 | journal : « rapport déjà transmis cette semaine par le passage … : aucun renvoi » | **0** |
| T3 — échec de génération | `transmettre=true`, `essai_echec=true` | 1 message « ⚠️ Rapport SNY du lundi NON produit » ; job **rouge** | **1** |
| T4 — Worker | après fusion **et** redéploiement (`sny-webhook-admin` → `deploy`) : observation du lundi 21/12 | un passage `workflow_dispatch` vers 07:17, heure de Paris, puis le cron GitHub (qui peut être en retard) ne renvoie rien | **1** |

Effet de bord connu : T1 étant passé dans la semaine du 14/12, aucun autre rapport ne sera transmis **cette semaine-là**. Celui du lundi 21/12 n'est pas affecté.

## 3. FR-2026-0004 et FR-2026-0049

### FR-2026-0004 — École Vigée-Lebrun, Paris 15e (HOLD depuis le 21/09, soit 85 jours au 15/12)

**Ce qui est public aujourd'hui** (`data/cases.json`, gelé par le HOLD) :
- carte : statut « enquête », faits « allégué », « plusieurs enfants » ;
- 2 sources, toutes deux du 20/03/2026 : Le Parisien (inaccessible, 403) et CNEWS ;
- **aucune fiche** : pas de page `/affaires/fr-2026-0004/`.

**Preuves disponibles :**
- **Le Parisien, 20/03** : « trois hommes… interpellés… douze enfants ». Inaccessible (403) : SNY ne l'a jamais lu.
- **CNEWS, 20/03** : répartit les trois interpellés entre trois écoles, dont « une école du XVe » (neuf enfants, un animateur). **Elle ne nomme pas l'école** : l'identifier à Vigée-Lebrun est une déduction.
- **franceinfo et RFI, 15/09** : « un ancien animateur de l'école Vigée-Lebrun » condamné en première instance par le tribunal correctionnel de Paris. Faits de 2022 à 2024, neuf élèves. Selon franceinfo, son avocat n'envisageait pas d'appel ; le caractère définitif n'est pas documenté.
- **En base** : événement `deefe35b` (condamnation du 15/09, validé) ; GO `87a90d03` et `a2e36cea` conservés, sans effet à cause du HOLD.
- **Aucune source qui établisse** que le condamné de septembre est l'un des interpellés de mars. Rien de nouveau depuis le 28/11.

**Options :**

| | A — recentrer (recommandée sous réserve) | B — scinder | C — statu quo |
|---|---|---|---|
| Périmètre | FR-0004 ne porte que l'ancien animateur de Vigée-Lebrun | nouvelle affaire « condamnation du 15/09 » ; FR-0004 garde les interpellations de mars | inchangé |
| Carte | badge « Condamné », **sans** « non définitif » ; sources franceinfo et RFI ; CNEWS retirée | deux points sur le même établissement : « Condamné » et « enquête » | « enquête », sources du 20/03, CNEWS comprise |
| Fiche | version `d55af562c6f69a0b` à reprendre, puis GO ; mention de prudence : « le lien avec les interpellations du 20/03 n'est pas établi » | deux fiches, chacune avec son GO ; FR-0004 sans source lisible pour mars | aucune |
| Statut judiciaire affiché | « une condamnation a été prononcée » ; ligne de fiche « Appel et caractère définitif non documentés » | « Condamné » pour l'une, « enquête » pour l'autre | « enquête », en retard sur une condamnation validée |
| Ce qui se passe ensuite | levée du HOLD pour cette seule affaire (entrée `levees`, motif écrit), puis GO, puis projection | exception explicite au dédoublonnage (même établissement, même rôle, même commune), puis Discovery et GO | les 2 GO restent gelés ; la question revient chaque lundi |
| Risque | présenter comme une seule affaire ce qui en est peut-être une autre (mitigé par la mention de prudence) | un point « enquête » appuyé sur des sources illisibles | information publique fausse par omission depuis le 15/09 |

### FR-2026-0049 — Saint-Genès La Salle, Bordeaux (HOLD « carte » depuis le 21/09)

**Éléments qui établissent que le HOLD est devenu sans objet :**
1. **La consolidation est documentée** : script `docs/industrialisation/consolidation-saint-genes-28-11.mjs`, sur mandat d'Adrien du 28/11 :
   - FR-0049 passe à « retirée » ;
   - Le Monde du 08/01 est réaffecté à FR-0061 ;
   - 5 articles sont rattachés à FR-0061 ;
   - la source Sud Ouest « directeur agenais » reste sous FR-0049, car elle concerne une autre affaire.

   `RETABLISSEMENT_01_12.md:109-110` confirme la consolidation.
2. **Les effets sont visibles dans l'artefact public** (`data/cases.json`) : FR-0061 est publiée (commit `1a504c92`, 02/12) et porte **Le Monde 08/01** ainsi que les 5 articles de la consolidation (Charente Libre, RCF, Sud Ouest 2025, Le Figaro 08/01, Le Monde 14/03). L'artefact ne peut tenir ces sources sous FR-0061 que si la consolidation a été écrite en base.
3. **FR-0049 est absente de l'artefact public.** Son HOLD ne porte que sur la carte, et il n'existe aucune fiche ni aucun événement projeté pour elle.

**Ce qui n'est pas encore prouvé** : le statut « retirée » de FR-0049 **en base aujourd'hui**. Aucun passage CI existant ne le journalise, et une lecture ad hoc de Neon demande l'accord d'Adrien. Un passage en lecture seule suffirait : `publication_status` et `statut_judiciaire` de FR-0049 et FR-0061.

**Avant la levée** :
- obtenir cette lecture (avec l'accord d'Adrien) ;
- adapter 2 tests qui s'appuient sur ce HOLD réel : banc B12 et `test-publication-autonome`.

Effet public de la levée : **aucun**.

## 4. Message Telegram tel qu'il serait reçu (run 49593861823, non envoyé)

Texte exact produit par `transmettre-rapport.mjs --essai` sur le rapport du run 49593861823 (3 441 caractères, balises HTML de Telegram), sans lien puisque l'essai est local :
- en-tête : semaine, heure de Paris, doctrine, date des mesures ;
- HOLD actifs (2), avec leur écart ;
- 6 décisions attendues ;
- GO non appliqués : 1 (`5aa7ec2d` → PARIS-006) ;
- contrôle du jour, remontées, 6 lignes de couverture.

En réel, la dernière ligne est le lien vers le rapport complet A–I.

```
📋 <b>Rapport SNY du lundi — semaine du 2026-12-15</b>
Produit le mardi 15/12 à 17:59 (heure de Paris) — passage déclenché à la demande. Doctrine 50a3e02e34 · mesures de production du 2026-12-15

<b>HOLD actifs (2)</b> — aucune levée automatique
• FR-2026-0004 (École Vigée Lebrun) · HOLD 85 j (posé le 2026-09-21) · motif CASE_GRANULARITY_REVIEW · périmètre carte, etat, fiche, hub, social, enric…
  écart : carte « enquête » ≠ documenté « condamnation non définitive » depuis le 2026-09-15
• FR-2026-0049 (Ensemble Scolaire Privé Saint-Genes La Salle, Bordeaux) · HOLD 85 j (posé le 2026-09-21) · motif RETARD_DE_SYNCHRONISATION · périmètre …
  écart : aucun (retirée en base, absente de la carte)

<b>Décisions attendues (6)</b>
• HOLD — FR-2026-0004 (Vigée-Lebrun, Paris 15e) — granularité de l’affaire : recentrer (A), scinder (B) ou maintenir le statu quo (C) ? Préalable : choisir le périmètre de la fiche.
• HOLD — FR-2026-0049 (Saint-Genès La Salle, Bordeaux) — HOLD « carte » devenu sans objet ? L’affaire a été retirée en base le 28/11 et consolidée dans FR-2026-0061 (publiée).
• Nombres exacts (enfants, plaintes, auditions) : E5 du 01/12 (« non bannis par principe ») ou retrait des décomptes du 04/12 ?
• Hypothèses d’implémentation à effet éditorial : à confirmer UNE PAR UNE, sur exemples (jamais en bloc) ?
• Relais social : ACCES_VALIDE refuse toute source « partielle » alors que D2 / A2 admet une lecture partielle probante — aligner le social sur D2, ou décider d’une exigence propre au social ?
• GO-03, GO-09, VER-01 (décisions du 01/12 prises « à expliciter ») : les confirmer une fois présentées sur exemple ?

<b>GO (D)</b> : décisions enregistrées NON appliquées (stock total, toutes semaines) 1 — affaires ACCEPT 0 · affaires REJECT 0 · changements d’état ACCEPT 1 · dont antérieures à 7 j 1 · plus ancienne 18 j (hors enri…
<b>Contrôle (E)</b> : Contrôle du jour (site servi, propositions et posts des 3 derniers jours) : n/m (contrôle non exécuté dans ce passage)
<b>Remontées (F)</b> : 16 remontées · 14 ouvertes (plus ancienne 22 j) · qualifiee 9 · en_correction 3 · attente_arbitrage 2 · deja_integree 1 · non_retenue 1

<b>Couverture (I)</b>
• Informations non détectées par la veille : non mesurable par construction (seule une source extérieure les révèle). Indicateur de substitution : 7 remontée(s) ouverte(s)…
• Détectées mais non qualifiées : discovery 8 · maintenance n/m · premieres_fiches n/m · mises_a_jour n/m · hubs n/m · social 18 (détectées − qualifiées − écartées, semain…
• Propositions rejetées, avec motif : motifs tracés REFUS_EDITEUR 7 ; propositions d’état refusées par Adrien 6 ; écartées avant proposition (signaux, analyses, matières) …
• Propositions en attente (stock ouvert) : maintenance 59 · premieres_fiches 4 · mises_a_jour 2 · hubs 1 · remontées proposées en attente : 3 (RM-20261123-01, RM-20261205-…
• Décisions validées mais non exécutées : GO enregistrés non appliqués 1 (5aa7ec2d → PARIS-006 (etat)) · validées mais gelées par un HOLD : 2 — 87a90d03 (FR-2026-0004, HOL…
• Informations publiées (semaine) : discovery 2 · maintenance 9 · premieres_fiches n/m · mises_a_jour n/m · hubs n/m · social 9 (vérifiées 9) · remontées publiées et vérif…
```

## 5. Réserves restantes

- **R1** : le Worker n'est pas déployé. Jusqu'au redéploiement, seul le cron GitHub déclenche le passage, et il a déjà pris 13 à 20 h de retard (07/12 et 14/12).
- **R2** : le rapport complet est derrière un lien GitHub (lisible sans compte, mais c'est GitHub). Le joindre au message Telegram demanderait un second envoi ou un document joint : ce choix revient à Adrien.
- **R3** : l'alerte d'échec de **transmission** n'est pas éprouvable en réel ; seule sa logique est testée.
- **R4** : si GitHub et Cloudflare manquent tous deux le créneau, aucune alerte ne part.
- **R5** : le rapport de rattrapage du 14/12 (`RAPPORT_RATTRAPAGE_14_12.md`) est un document de la PR. Le **message** Telegram de T1 serait construit sur les données du jour de l'essai, pas sur celles du 14/12.

## 6. Décisions attendues d'Adrien

1. **GO pour les essais T1, T2 et T3** : 2 messages Telegram au total, envoyés depuis la branche, sans fusion.
2. **Forme du rattrapage du 14/12** : remis dans la conversation (le document de la PR), ou reçu sur Telegram via T1 (données du jour de l'essai).
3. **Après les essais** : autoriser la fusion de la PR 220, puis le redéploiement du Worker.
4. **FR-2026-0004** : A, B ou C.
5. **FR-2026-0049** : autoriser la lecture en base en lecture seule, préalable à la levée.
