# Doctrine sociale du 11/12/2026 — intégration A–F, preuves et écarts

> Décisions A–F : **GO d'Adrien du 11/12/2026** (intégration dans une seule PR). Le texte de la doctrine est reproduit à l'annexe ci-dessous.
> Registre : `E3-SOCIAL-DATES` (A, E), `E3-SOCIAL-PROCES-ET-STATUTS` (B, C), `E4-SOCIAL-FRAICHEUR` (D, F) ; couverture `ULT-18` ; référentiel v1.2 (§3 profil S, §7).
> Périmètre respecté : aucune modification de Maintenance ni de Discovery, aucune migration, aucune lecture Neon supplémentaire, aucun monitoring nouveau, aucun backfill, aucune publication.

## 1. Règles remplacées explicitement

| Ancienne règle | Remplacée par | Où |
|---|---|---|
| SOC-NON-DATE « silence » (revue PR 207, 10/12) : un fait sans date propre n'est jamais proposé | A : fait situé par la date de l'information, jamais par un jour inventé | `registre-source.mjs` (décision attendue retirée), référentiel §7, `test-relais-social` I9 réécrit |
| Arbitrage procès du 03/12 : « toute information sur un procès fait l'objet d'une proposition » | B : toute matière significative **évaluée** ; ouverture et verdict prioritaires ; le reste selon l'apport ; ni proposition quotidienne automatique, ni veto « statut inchangé » | `social-editorial.mjs` (`typeEtapeRelayee`), référentiel §3 |
| Libellés d'évolution « remise en liberté le {date} » (produisaient « le » vide sans date) | « {quand} » : « le 8 décembre 2026 », « en décembre 2026 », « (information datée du …) » | `LIBELLES.evolution`, liste blanche de `verifierPost` |
| Motif « acte hors des étapes relayées » | « acte hors de la règle de relais (détention / liberté, procès, audience, appel, renvoi) » | `relais-social.mjs` (`evaluerCandidat`) |

## 2. Preuve par décision

| | Implémentation | Recette (scripts/qa/test-doctrine-sociale.mjs) | Écart résiduel |
|---|---|---|---|
| **A** faits non datés | `libelleEvolution`, `quandFait` ; blocage seulement si ni date du fait ni date de source ; `controlerFraicheur` lit un fait au mois (référence = min(fin du mois, date de l'article)) | 01, 02, 13, 18 ; libellés sans « le » vide ; rejeu SOC-NON-DATE 56 → 55 refus de fraîcheur, 1 passage (source du 08/12) | corrigé avant fusion (§5) : un 1er du mois non corroboré s'écrit au mois, jamais comme un jour |
| **B** procès | `typeEtapeRelayee` (ouverture, verdict, réquisitions, audience ; « encourt » exclu) ; `prioriteMatiere` P0/P1/P2 affichée dans la proposition | 04, 05, 06, 07, 17, 23 | corrigé avant fusion (§5) : le plus-que-parfait seul n'est plus un rappel (0012, 0142) ; nouveauté non démontrée → réserve au GO |
| **C** statuts | `repartirEtats` : statut qui progresse → case_update ; étape reconnue → acte ; sinon refus nommé ; une seule requête `state_proposals` | 08, 20, 03, 23 | une décision d'état régressive postérieure à T0 portant un acte reconnu devient un acte (clé nouvelle, toujours soumise à la fraîcheur) |
| **D** première mise en ligne | `premiere_mise_en_ligne_at` = `min(new_case_proposals.applied_at)` (borne inférieure, mécanisme existant) + fiche servie (HTTP 200) ; en-tête « Nouvelle affaire ajoutée sur Sous nos yeux (information publiée par la presse le …) » | 09, 10, 10 bis, 11, 12 | l'instant exact de première diffusion n'est pas enregistré (aucune migration, sur instruction) : `applied_at` peut précéder le service réel ; sans `applied_at` : attente « première mise en ligne non datée » |
| **E** dates relatives, cohérence des réseaux | `RE_DATE_RELATIVE` exclue du contexte ; contrôle `verifierPost` « aucune date relative non résolue » (citations « » ignorées, « ce <jour> » résolu par une date écrite du même jour de semaine) ; Instagram applique la même décision (`controlerFraicheurMatiere`, `reservesTemps`) | 13, 19, 10 ; cohérence des trois réseaux | aucune réécriture automatique d'une date relative : non résolue → canal bloqué ; X souvent bloqué par la longueur en mode ajout (Facebook / Instagram passent) |
| **F** trois horloges | `controlerFraicheurMatiere` (source / annonce / ajout) ; `rappelNonDate` ; `horlogeDe` dans le message Telegram ; recontrôle au GO et à l'envoi inchangé | 14, 15, 21, 22, 24, 11 | **15** : une source nouvelle révélant un fait ancien n'a pas de chemin automatique (l'exception F5 ne lève que l'âge de la source) ; F3 J/J+1/J+7 reste non implémenté (Maintenance, hors périmètre) |

Contradiction ouverte (non arbitrée, sur instruction) : `ACCES_VALIDE` refuse une source partielle alors que D2 admet une lecture partielle probante — référentiel §7 **S1**, décision attendue `S1-ACCES-SOCIAL`. Scénario 16 : comportement actuel conservé et documenté, **pas un arbitrage validé**.

## 3. Rejeu avant / après (`scripts/qa/rejeu-doctrine-sociale.mjs`)

137 matières relayables (étapes de dossier des fiches approuvées). Avant = main 64d840c ; après = cette branche.

| Classe | Intrinsèque avant | Intrinsèque après | Opérationnel avant (11/12 08:23Z) | Opérationnel après |
|---|---|---|---|---|
| publiable (au moins un réseau) | 49 | 94 | 1 | 1 |
| documentaire (dont fraîcheur) | 82 | 30 | 130 | 123 |
| non pertinente | 5 | 12 | 5 | 12 |
| technique | 1 | 1 | 1 | 1 |

- **Intrinsèque** (temps neutralisé) : 49 → 94 matières composables (91 avant la recette ciblée ; +3 : réquisitions et audience au plus-que-parfait 0012, 0142, 0133), **0 régression** (aucune matière publiable avant ne l'est plus après).
- **Opérationnel** (horloge réelle) : aucune matière nouvellement publiable — **aucun backfill** ; 7 matières reclassées « rappel » (aucune nouveauté démontrée : « depuis », mois antérieur, acte unique déjà daté).
- Exemples de libellés nouveaux : « procès (information datée du 25 mars 2026) », « remise en liberté (information datée du 25 novembre 2026) », « audience en janvier 2026 ».

## 4. Écarts résiduels (récapitulatif)

1. Révélation d'un fait ancien par une source nouvelle : pas de chemin automatique (qualification humaine).
2. Dates partielles : un 1er du mois non corroboré est dit au mois (moins précis, jamais faux) ; un 1er janvier non corroboré n'est pas dit.
3. Instant exact de première diffusion non enregistré : `applied_at` = borne inférieure, + contrôle HTTP 200 au moment du passage.
4. `ACCES_VALIDE` / D2 : contradiction ouverte (§7 S1).
5. F3 J/J+1/J+7 : non implémenté (Maintenance, hors lot).
6. Dates relatives : blocage, jamais réécriture.
7. Plus-que-parfait sans source antérieure : nouveauté non démontrée, réserve au GO (jamais un rappel automatique).
8. X bloqué par la longueur en mode ajout.
9. Soyaux 0137 (08/12) : la matière approuvée par la Maintenance ne distingue pas la confirmation en appel de la remise du 02/12 → rappel ; **transféré au prochain chantier Maintenance** (§5.1).
10. Banc social non bloquant : 5 échecs **antérieurs** (identiques sur main 64d840c et en CI officielle), §5.5.
11. `applied_at` est aussi posé sur une publication refusée par les contrôles (`appliquer-nouvelles-affaires`) ou sur un rapprochement accepté vers la même affaire : la borne peut être trop ancienne (prudent : la fenêtre se ferme plus tôt, elle ne se rouvre jamais).
12. Le décompte « non datées » de `mesures-production.mjs` garde son libellé d'avant A (mesure inchangée : aucune lecture Neon nouvelle).

## 5. Recette ciblée avant fusion (PR 209, 11/12)

Cas exécutés par `test-doctrine-sociale` (section « Recette ciblée avant fusion », données réelles du dépôt).

**5.1 Soyaux 0137 — matière `acte:FR-2026-0137:acte-bd3c7a9e` (Charente Libre, 08/12).** Elle n'appartient pas au rejeu des 137 (c'est un **acte** de la Maintenance, pas une étape de fiche) : elle a été composée à part, au 11/12 08:23:36Z, avec le code de la branche.
- Contrôle temporel SOC-NON-DATE : **franchi** (source de 3 jours, aucun motif de temps).
- Premier blocage, **identique sur X, Facebook et Instagram** : « fait non daté déjà rapporté par une source du 2026-12-02 : aucune nouveauté démontrée (rappel) ».
- Cause : le libellé approuvé est « remise en liberté sous contrôle judiciaire », sans marqueur de confirmation en appel, alors que le dossier porte déjà la remise du 02/12 (ici) et l'appel du parquet. L'article du 08/12 (« reste libre ») relate vraisemblablement la confirmation en appel, mais la matière approuvée ne le dit pas.
- Décision : **aucune modification de la matière** pour débloquer le relais. Sujet transféré au prochain chantier Maintenance : distinguer remise initiale et confirmation en appel dans la qualification des actes. La fenêtre de fraîcheur de cette source expire le 15/12.

**5.2 Dates partielles.** `datePrecise` / `dateEtape` (relais-social) : un AAAA-MM-01 reprend la précision d'origine d'une étape du dossier de même source, sinon garde le jour seulement s'il est écrit dans le texte, sinon devient le mois ; un AAAA-01-01 non corroboré n'est pas dit (« information datée du … ») ; une date d'**article** portée par une étape n'est jamais la date du fait ; « approximative » au plus au mois. Message Telegram : un mois s'affiche « mai 2026 ». Aucune migration.

**5.3 Rappels et plus-que-parfait.** « avait / avaient » n'est plus un marqueur de rappel à lui seul. C'est un rappel seulement si une source **plus ancienne** du dossier rapporte le même acte. Sinon la matière est évaluée normalement, avec la réserve « fait rapporté au plus-que-parfait sans source antérieure au dossier : nouveauté non démontrée, à confirmer au GO ». 0012 (« la procureure avait requis… ») et 0142 (« le procureur avait requis… ») : plus de verdict de rappel, réserve présente, priorité P1.

**5.4 Première publication.** `premiere_mise_en_ligne_at` = `min(applied_at)` des décisions de **publication** (`new_case_proposals`). Une révision ou un nouveau GO de fiche (table `reviews`) n'entre pas dans le calcul ; `applied_at` n'est posé qu'une fois (`where applied_at is null`) ; le minimum ne peut que vieillir la borne. Ajouté : une affaire dont une décision de publication a été **appliquée avant T0** (toute clé `publication|<id>…`) n'est jamais une première mise en ligne (republication exclue).

**5.5 Corpus, scénarios, CI.**
- Les **137** matières du rejeu sont exactement la part `fiche_evolution` du corpus de **235** du rejeu A (PR 207) : 235 = 137 étapes de fiche + 73 new_case + 22 paroles (fiche_temoignage) + 2 actes + 1 changement de statut. Les 98 autres ne sont pas rejouées par ce script : new_case → scénarios 09 à 12 ; actes → 0137 (§5.1) et 0005 (source du 25/11, refusée par la fraîcheur) ; paroles → inchangées par la doctrine (tests `test-parole-x`) ; statut 0144 → scénarios C.
- Les **24 scénarios** : automatisés (01–14, 16–24 : décision de la machine assertée) ; **qualification humaine** : 15 (fait ancien révélé), sélection P1 « selon l'apport » (07, réserve plus-que-parfait) ; **limites** : 16 (accès partiel, S1 ouvert), 19 (X par longueur).
- **CI officielle** (run 48775132483, commit de la PR) : `qa` vert ; porte sociale « QA_SOCIAL_PASSED » ; `test-diffuser-script` **PASSED** (son échec local venait de l'absence de `node_modules` dans le worktree).
- **Banc social (non bloquant), 5 échecs antérieurs** — identiques sur main 64d840c, en local et en CI : S11 ×2 (X désormais composé et conforme, là où le banc attend un X bloqué faute de version courte distinguant « un professeur ») ; V4 (X de S01 crédite encore Ouest-France, non relu) ; S01/S02 X (objet de la procédure « pour … ») ; D1 (X de S01, qualification complète). Banc écrit le 05/12 sur données réelles, les fiches ont évolué depuis ; cause exacte non établie, hors du périmètre de ce lot. À traiter avec le banc social, pas dans la doctrine.

---

## Annexe — texte de la doctrine (11/12/2026)

## SNY — Politique éditoriale sociale consolidée et recette préparatoire

**Décisions d’Adrien : 11 décembre 2026 (A à F : GO).** Ce document est une proposition de consolidation à intégrer au profil S du référentiel normatif, pas un second règlement ni une modification de production. Analyse : snapshot du dépôt du 10/12 (`fad9e5f` selon l’audit précédent), extraction Sonnet sur `main 64d840c` (10/12), corpus SOC-NON-DATE de 56 entrées. Aucun accès Neon, aucun changement de code ni publication. Le code de la version post-207/208 n’est pas disponible localement : les points d’intégration sont à vérifier au commit réel.

### 1. Contrat du profil S

- Trois finalités : actualité significative, première mise en ligne d’une affaire sur SNY, matière éditoriale marquante.
- P0 : nouvelle affaire d’actualité, ouverture de procès confirmée, verdict, changement judiciaire réel, détention/liberté/décision d’appel significative. Proposition si éligible. P1 : réquisitions et apports d’audience significatifs, mesures de protection/institutionnelles, témoignages pertinents ; sélection selon l’apport. P2 : première fiche sur une affaire ancienne ; évaluation systématique, proposition si valeur éditoriale. Aucun quota.
- Évaluer la matière avant de composer ; ne pas confondre rejet éditorial, preuve insuffisante, impossibilité de composition et incident technique. Un refus par canal ne ferme pas les autres, sauf protection commune légitime.
- Conserver T0 par canal, matière approuvée et servie, statut fidèle, retenues liées à la protection des personnes, rattachement, contrôle documentaire, GO exact par canal, vérification à l’envoi, pare-feu, idempotence. Ne pas modifier ici la Maintenance, Discovery, les règles de périmètre ni les règles de preuve communes.

### 2. Arbitrages et rattachement au référentiel

| Décision | Rattachement | Contrat |
|---|---|---|
| A — Faits non datés | E3/S + E2/S | Date du fait nulle ou partielle admise si l’information significative est établie, source datée, et nouveauté démontrée. Mentionner explicitement date de l’information. Aucune invention de jour, aucun libellé « le » vide. |
| B — Procès | E3/S, E4/S, F3 | Une ouverture confirmée, une audience apportant de la matière, des réquisitions ou un verdict sont des actualités distinctes. Ne jamais déduire la tenue d’une annonce ou d’une date atteinte ; pas de post quotidien par défaut. |
| C — Statuts | E3/S + E4/S | Évolution effective ≠ alignement documentaire tardif. Une décision significative peut être relayée même sans progression du rang du statut. Conserver doctrine spécifique des issues favorables et des cas mixtes. |
| D — Première publication | E4/S + F2 | Évaluer chaque première mise en ligne effective après T0 ; qualifier l’ancienneté. « Nouvelle affaire ajoutée sur SousNosYeux » si sources anciennes. Jamais « nouvelle affaire judiciaire » pour un fait ancien. Pas de relance à chaque correction/version. |
| E — Composition | E2/S, E3/S, E5/S, T3 | Un fait majeur, compréhensible seul, attribué, réserves adaptées au statut, dates relatives résolues sur preuve ou reformulation contrôlée. Pas de troncature dangereuse, d'attribution ajoutée arbitrairement ni de texte non approuvé. |
| F — Fraîcheur | E3/S, E4/S, F5 | Trois horloges distinctes (source, échéance judiciaire confirmée, première mise en ligne). 7 jours pour actualité médiatique ; même durée proposée pour première mise en ligne, sans backfill. L’exception existante des annonces valides reste bornée par les garanties existantes. |

### 3. Décision de fraîcheur

1. Actualité médiatique : âge de la source probante de la matière < 7 jours et nouveauté réelle ; si date du fait absente, ne pas inventer, ne pas assimiler absence de date et absence de nouveauté. Une reprise sans nouvel apport reste exclue même si publiée aujourd’hui. Si la date connue est ancienne, distinguer révélation réellement nouvelle d’un simple rappel ; dater précisément ce qui est nouveau, pas l’acte ancien.
2. Procès / échéance : une annonce dont le terme est futur peut relever de la règle existante du 03/12. Une annonce passée seule ne prouve rien. Une ouverture attestée et un calendrier documenté peuvent justifier un post sur ce procès pendant sa période d’actualité, en disant ce qui a été confirmé (« s’est ouvert », « devait se poursuivre jusqu’au… » si seul le calendrier initial est connu). Ne pas affirmer « en cours » si la poursuite effective n’est pas établie. Une issue nouvelle l’emporte sur le rappel de l’ouverture. Aucun post quotidien automatique.
3. Nouvelle fiche ancienne : fenêtre de 7 jours proposée à partir de la première mise en ligne réellement servie, non de la création en base ni de la dernière révision. Si horodatage fiable absent, attente explicable ; aucun horodatage inventé. Préserver les T0 et la clé new_case par affaire/canal, pas de réouverture massive de l’historique.
4. Ne pas contourner les décisions de refus/expiration existantes. Seul un fait distinct, une proposition complémentaire autorisée par la doctrine actuelle ou un rattrapage nominatif conforme peut rouvrir le circuit. Vérifier la fraîcheur au GO et à l'envoi.

### 4. Cartographie technique (snapshot antérieur aux PR 207/208)

| Composant | Point d’attention |
|---|---|
| `scripts/lib/social-editorial.mjs` | `typeEtapeRelayee` classe parfois par mot-clé ; distinguer contexte et fait nouveau. `composerPilote` bloque sur `!evt.date` et `LIBELLES.evolution` insère `{date}` ; gérer gabarits explicites sans fausse date et conserver la sélection de phrases approuvées. Le vérificateur indépendant reconstruit les valeurs admises : adapter sa whitelist avec tests négatifs. |
| `scripts/lib/relais-social.mjs` | `controlerFraicheur` : source < 7j, écart source/fait, annonce ; partager la décision de fraîcheur entre canaux. `evaluerCandidat` : première publication, T0, statut, GO et version. `composerEvenement` : annonce dépassée, motif par canal, réévaluation à l'envoi. |
| `scripts/lib/relais-instagram.mjs` | Utilise `composerEvenement` puis contrôle fraîcheur ; mêmes horloges, libellé et visuel exacts, pas de divergence IG. |
| `scripts/lib/relais-social-db.mjs` | Le snapshot récupère déjà les affaires publiées après T0 par GO création/publication, même si créées avant T0. Réutiliser l'identifiant et le temps de publication appliquée/servie si fiable ; aucune nouvelle table par défaut. Vérifier que les versions de fiches ne régénèrent pas un même fait. |
| `scripts/lib/diffusion-sociale.mjs` | Vérifier les chemins réellement actifs vs ancien moteur ; `cleEvenement` historique par statut risque de confondre des actes différents. Ne pas modifier les clés des propositions historiques ; conserver les clés stables des matières introduites en 207/208. |
| Référentiel | Reporter A–F dans `docs/referentiel/REFERENTIEL_EDITORIAL.md` profil S, registre et tests associés ; documents historiques non normatifs en cas de conflit. E3 prévoit déjà précision au mois/repère article explicitement dit ; F3 prévoit J/J+1/J+7 mais indiquait non implémenté dans snapshot : sujet Maintenance à traiter séparément. |
| Reporting | Garder les mesures 033 et réconciliation par matière. Motifs explicites : nature de nouveauté, horloge choisie, non-daté admis, rappel ancien, preuve, composition, attente, doublon. Aucune nouvelle routine ni lecture Neon récurrente. |

### 5. Rejeu du corpus SOC-NON-DATE

Au 11/12/2026, 56 matières, 25 affaires, 40 URL distinctes. La fonction réelle `controlerFraicheur` du snapshot a été exécutée à `2026-12-11T08:23:36Z` avec `dateFait:null` et accès supposé valide pour isoler l'effet du temps : 55 refus de fraîcheur, 1 passage du contrôle temporel (0137, source 08/12). Ce n’est ni un rejeu du composeur corrigé ni une preuve d’éligibilité de bout en bout. L’accès réel, la nouveauté, les GO, la date du fait et la conformité de la rédaction n’ont pas été revérifiés dans la presse. Les catégories ci-dessous sont une revue éditoriale indicative à la date d’origine de la source, pas un nombre de posts attendus, et ne déclenchent aucun backfill.

- PRIORITE : 25 entrées portant potentiellement un fait majeur (avant déduplication et vérification de nouveauté).
- SELECTION : 16 entrées à examiner selon l'apport.
- CONTEXTE : 10 entrées ressemblant à un rappel/contexte, à conserver sans proposition automatique.
- VERIFICATION : 5 entrées nécessitant un examen de la temporalité ou du rattachement.

| N° | Clé de matière | Type | Source | Fraîcheur 11/12 | Revue historique | Justification |
|---:|---|---|---|---|---|---|
| 1 | `fiche_evolution:FR-2026-0001:etape-e03fe08b-4` | audience | Le Courrier des Stratèges, 2026-03-25 | 261 j : hors fenêtre | SELECTION | Annonce sans jour précis ; ne pas déduire la tenue. |
| 2 | `fiche_evolution:FR-2026-0001:etape-e03fe08b-6` | renvoi | Le Courrier des Stratèges, 2026-03-25 | 261 j : hors fenêtre | PRIORITE | Renvoi : vérifier nouveauté. |
| 3 | `acte:FR-2026-0005:acte-a1ad7484` | mesure_procédurale | Actu.fr, 2026-11-25 | 16 j : hors fenêtre | PRIORITE | Même décision que 4 ; fusion. |
| 4 | `fiche_evolution:FR-2026-0005:etape-8c6c1329-31` | fait_rapporte | 20 Minutes, 2026-11-25 | 16 j : hors fenêtre | PRIORITE | Même décision que 3 ; fusion. |
| 5 | `fiche_evolution:FR-2026-0012:etape-7fd0299f-0` | audience | Le Dauphiné Libéré, 2025-06-06 | 553 j : hors fenêtre | SELECTION | Réquisitions, pas jugement. |
| 6 | `fiche_evolution:FR-2026-0012:etape-7fd0299f-3` | appel | Le Dauphiné Libéré, 2025-06-06 | 553 j : hors fenêtre | SELECTION | Intention annoncée, pas appel accompli. |
| 7 | `fiche_evolution:FR-2026-0012:etape-7fd0299f-4` | appel | franceinfo, 2026-11-09 | 32 j : hors fenêtre | VERIFICATION | Article portant aussi sur un autre établissement ; rattachement et nouveauté à vérifier. |
| 8 | `fiche_evolution:FR-2026-0020:etape-b3b8afcf-4` | audience | Actu.fr, 2025-07-03 | 526 j : hors fenêtre | SELECTION | Réquisitions, pas peine prononcée. |
| 9 | `fiche_evolution:FR-2026-0033:etape-1dbb3dc3-5` | decision | Zinfos974, 2026-04-13 | 242 j : hors fenêtre | PRIORITE | Remise en liberté significative. |
| 10 | `fiche_evolution:FR-2026-0044:etape-f4c8088a-2` | audience | LyonMag, 2025-12-04 | 372 j : hors fenêtre | SELECTION | Réquisitions, pas condamnation. |
| 11 | `fiche_evolution:FR-2026-0045:etape-9f819ba3-6` | audience | Le Parisien, 2025-09-17 | 450 j : hors fenêtre | PRIORITE | Ouverture/tenue du procès à établir. |
| 12 | `fiche_evolution:FR-2026-0045:etape-9f819ba3-7` | fait_rapporte | Le Parisien, 2025-09-17 | 450 j : hors fenêtre | SELECTION | Apport d’audience à sélectionner ; ne pas isoler une reconnaissance partielle. |
| 13 | `fiche_evolution:FR-2026-0045:etape-9f819ba3-8` | audience | La Dépêche, 2025-09-17 | 450 j : hors fenêtre | SELECTION | Réquisitions, pas verdict. |
| 14 | `fiche_evolution:FR-2026-0045:etape-9f819ba3-10` | audience | Ouest-France, 2025-09-17 | 450 j : hors fenêtre | SELECTION | Contexte de publicité des débats, intérêt à apprécier. |
| 15 | `fiche_evolution:FR-2026-0045:etape-9f819ba3-11` | audience | Ouest-France, 2025-09-17 | 450 j : hors fenêtre | PRIORITE | Décision significative, phrase seule insuffisante : restituer les réquisitions et la décision. |
| 16 | `fiche_evolution:FR-2026-0046:etape-8210943a-22` | decision | France 3 Régions, 2026-04-23 | 232 j : hors fenêtre | PRIORITE | Décision de remise en liberté. |
| 17 | `fiche_evolution:FR-2026-0046:etape-8210943a-23` | appel | France 3 Régions, 2026-04-23 | 232 j : hors fenêtre | SELECTION | Annonce de procès, sans date certaine. |
| 18 | `fiche_evolution:FR-2026-0046:etape-8210943a-25` | appel | ICI, 2026-06-09 | 185 j : hors fenêtre | CONTEXTE | Appel rappelé ; vérifier apport éventuel. |
| 19 | `fiche_evolution:FR-2026-0046:etape-8210943a-26` | audience | ICI, 2026-06-09 | 185 j : hors fenêtre | CONTEXTE | Rappel du jugement de janvier. |
| 20 | `fiche_evolution:FR-2026-0046:etape-8210943a-28` | appel | ici, 2026-11-15 | 26 j : hors fenêtre | CONTEXTE | Rappel de l’appel et de la remise en liberté. |
| 21 | `fiche_evolution:FR-2026-0046:etape-8210943a-31` | decision | infos-media-nantes.fr, 2026-11-18 | 23 j : hors fenêtre | CONTEXTE | Rappel de la remise en liberté déjà rapportée en avril. |
| 22 | `fiche_evolution:FR-2026-0046:etape-8210943a-33` | contexte | infos-media-nantes.fr, 2026-11-18 | 23 j : hors fenêtre | CONTEXTE | Contexte du procès, pas nouvelle décision. |
| 23 | `fiche_evolution:FR-2026-0047:etape-0ace6409-6` | audience | Le Figaro, 2025-09-29 | 438 j : hors fenêtre | SELECTION | Annonce relative : ne pas inventer le jour. |
| 24 | `fiche_evolution:FR-2026-0048:etape-3f9487cd-11` | fait_rapporte | Le nouveau detective, 2026-04-14 | 241 j : hors fenêtre | PRIORITE | Même placement que 25/26 ; regrouper. |
| 25 | `fiche_evolution:FR-2026-0048:etape-3f9487cd-12` | fait_rapporte | Le nouveau detective, 2026-04-14 | 241 j : hors fenêtre | PRIORITE | Même placement que 24/26 ; regrouper. |
| 26 | `fiche_evolution:FR-2026-0048:etape-3f9487cd-14` | contexte | Le nouveau detective, 2026-04-14 | 241 j : hors fenêtre | PRIORITE | Même placement que 24/25 ; regrouper. |
| 27 | `fiche_evolution:FR-2026-0055:etape-31d78147-9` | fait_rapporte | RTL, 2026-04-30 | 225 j : hors fenêtre | CONTEXTE | État ancien depuis plus d’un an. |
| 28 | `fiche_evolution:FR-2026-0061:etape-b8cf15bc-15` | mesure_collectivite | RCF, 2026-11-23 | 18 j : hors fenêtre | SELECTION | Mesure d’écoute : intérêt institutionnel à apprécier, ne pas typer en audience. |
| 29 | `fiche_evolution:FR-2026-0061:etape-b8cf15bc-26` | audience | france3-regions.franceinfo, 2026-11-29 | 12 j : hors fenêtre | CONTEXTE | Peine encourue, pas réquisition ni jugement. |
| 30 | `fiche_evolution:FR-2026-0061:etape-b8cf15bc-33` | audience | ici, 2026-11-30 | 11 j : hors fenêtre | VERIFICATION | Deuxième jour vs source datée du jour d’ouverture : vérifier date de mise à jour et texte. |
| 31 | `fiche_evolution:FR-2026-0061:etape-b8cf15bc-34` | audience | ici, 2026-11-30 | 11 j : hors fenêtre | VERIFICATION | Mélange de temps et modalités du procès : vérifier ce qui est réalisé. |
| 32 | `fiche_evolution:FR-2026-0064:etape-d8e52131-4` | mise_en_examen | ICI, 2026-05-13 | 212 j : hors fenêtre | PRIORITE | Mise en examen/détention : vérifier nouveauté et précision des procédures. |
| 33 | `fiche_evolution:FR-2026-0072:etape-47176d39-4` | mise_en_examen | Le Dauphiné Libéré, 2025-04-05 | 615 j : hors fenêtre | CONTEXTE | Récapitulatif incluant une mesure de 2023. |
| 34 | `fiche_evolution:FR-2026-0079:etape-7fa43eec-0` | enquete | Alouette, 2025-12-01 | 375 j : hors fenêtre | PRIORITE | Même procédure que 35 ; regrouper. |
| 35 | `fiche_evolution:FR-2026-0079:etape-7fa43eec-2` | mise_en_examen | Alouette, 2025-12-01 | 375 j : hors fenêtre | PRIORITE | Même procédure que 34 ; regrouper. |
| 36 | `fiche_evolution:FR-2026-0115:etape-05f44d68-9` | decision | La Dépêche, 2026-09-04 | 98 j : hors fenêtre | PRIORITE | Date divergente ; si décision elle-même établie, information datable et incertitude conservée. |
| 37 | `fiche_evolution:FR-2026-0116:etape-16e455c2-8` | renvoi | Sud Ouest, 2026-09-29 | 73 j : hors fenêtre | SELECTION | Renvoi : annonce sans date d’audience. |
| 38 | `fiche_evolution:FR-2026-0123:etape-236939af-3` | audience | Le Parisien, 2026-02-11 | 303 j : hors fenêtre | SELECTION | Réquisition de détention, pas décision de détention. |
| 39 | `fiche_evolution:FR-2026-0133:etape-8f6d899e-26` | appel | ici, 2026-11-20 | 21 j : hors fenêtre | PRIORITE | Même appel que 41 ; regrouper. |
| 40 | `fiche_evolution:FR-2026-0133:etape-8f6d899e-42` | audience | ici, 2026-11-20 | 21 j : hors fenêtre | VERIFICATION | Annonce relative de décision : rechercher confirmation après échéance. |
| 41 | `fiche_evolution:FR-2026-0133:etape-8f6d899e-43` | appel | ici, 2026-11-20 | 21 j : hors fenêtre | PRIORITE | Même appel que 39 ; annonce distincte à qualifier. |
| 42 | `fiche_evolution:FR-2026-0133:etape-8f6d899e-45` | audience | Actu.fr, 2026-11-24 | 17 j : hors fenêtre | CONTEXTE | Rappel d’une demande de mise en examen non suivie. |
| 43 | `acte:FR-2026-0137:acte-bd3c7a9e` | mesure_procédurale | Charente Libre, 2026-12-08 | 3 j : dans fenêtre | PRIORITE | Seule source encore fraîche ; distinguer confirmation en appel du 8/12 de la remise initiale du 2/12 avant proposition. |
| 44 | `fiche_evolution:FR-2026-0137:etape-5f5e0937-14` | renvoi | Charente Libre, 2026-10-13 | 59 j : hors fenêtre | VERIFICATION | Annonce relative : normaliser sans déduire la réalisation. |
| 45 | `fiche_evolution:FR-2026-0137:etape-5f5e0937-46` | decision | ici, 2026-12-02 | 9 j : hors fenêtre | PRIORITE | Décision initiale de remise en liberté ; distincte de 43 si confirmation établie. |
| 46 | `fiche_evolution:FR-2026-0137:etape-5f5e0937-49` | appel | ici, 2026-12-02 | 9 j : hors fenêtre | PRIORITE | Appel du parquet ; distinct de 45, éventuellement même proposition éditoriale. |
| 47 | `fiche_evolution:FR-2026-0142:etape-e723564d-3` | audience | France 3, 2026-07-02 | 162 j : hors fenêtre | SELECTION | Réquisitions de détention, pas décision. |
| 48 | `fiche_evolution:FR-2026-0144:etape-58bf29b2-29` | mesure_etat | ici, 2026-11-12 | 29 j : hors fenêtre | PRIORITE | Même détention que 49/50 ; regrouper. |
| 49 | `fiche_evolution:FR-2026-0144:etape-58bf29b2-34` | decision | sweetfm, 2026-11-12 | 29 j : hors fenêtre | PRIORITE | Même détention que 48/50 ; regrouper. |
| 50 | `fiche_evolution:FR-2026-0144:etape-58bf29b2-35` | decision | ici, 2026-11-12 | 29 j : hors fenêtre | PRIORITE | Même détention que 48/49 ; regrouper. |
| 51 | `fiche_evolution:FR-2026-0149:etape-e01f1cc2-6` | audience | Le Bien Public, 2026-11-19 | 22 j : hors fenêtre | PRIORITE | Placement en détention, distinguer la décision des réquisitions. |
| 52 | `fiche_evolution:POC-02:etape-4f0b7548-5` | fait_rapporte | Le Parisien, 2025-12-17 | 359 j : hors fenêtre | CONTEXTE | État de contrôle judiciaire maintenu, pas acte nouveau établi. |
| 53 | `fiche_evolution:POC-02:etape-4f0b7548-7` | audience | Femme Actuelle, 2026-03-28 | 258 j : hors fenêtre | SELECTION | Déclaration de défense pendant procès : intérêt et contextualisation. |
| 54 | `fiche_evolution:POC-02:etape-4f0b7548-9` | appel | Femme Actuelle, 2026-03-28 | 258 j : hors fenêtre | SELECTION | Intention de faire appel, pas appel établi. |
| 55 | `fiche_evolution:POC-03:etape-30cb0578-5` | renvoi | Le Parisien, 2024-06-21 | 903 j : hors fenêtre | PRIORITE | Remise en liberté et convocation : distinguer décision et annonce. |
| 56 | `fiche_evolution:POC-03:etape-30cb0578-11` | appel | La Gazette en Yvelines, 2025-02-05 | 674 j : hors fenêtre | PRIORITE | Appel rapporté, vérifier nouveauté. |

### 6. Recette de qualification (attendus, pas tests de production exécutés)

| Cas | Attendu |
|---|---|
| Soyaux 0137, source 08/12, date du fait nulle, confirmation en appel vérifiée | Qualifier comme nouvelle décision, date de l’information explicite, proposition sur canaux conformes ; pas de date d’acte inventée. |
| Soyaux 0137, source 08/12 mais simple répétition de décision 02/12 | Silence pour absence de nouveauté, motif explicite. |
| Soyaux 0137, décision 02/12 et appel distinct | Pas de fusion des actes ; éventuel post combiné si pertinent à la date de source, déduplication par matière. |
| Saint-Genès 0061, ouverture confirmée 30/11, procès annoncé jusqu’au 10/12 | Dans la période documentée : évaluation du fait confirmé, sans affirmer une tenue continue non établie. Après le 10/12 : pas de post « en cours » sans preuve à jour. |
| Saint-Genès, verdict nouveau approuvé après proposition new_case expirée | Nouvelle matière, proposition prioritaire ; expiration antérieure sans effet sur la décision nouvelle. |
| Procès annoncé, date atteinte, aucune preuve de tenue | Silence/attente de source à jour. |
| Réquisitions 20 ans | Ne jamais les présenter comme une condamnation. |
| POC-10, statut rejoint un fait documenté il y a 60j | Silence, alignement ancien. |
| Nouvelle affaire récente approuvée, source récente, première publication récente | Proposition si tous contrôles passent. |
| Première fiche, fait ancien, publication il y a 2j, preuve et statut actuels validés, valeur éditoriale | Éligible à l’évaluation sous l’angle « nouvelle affaire ajoutée sur SousNosYeux » ; date ancienne clairement visible. |
| Même fiche révisée, publication initiale ancienne | Pas de remise à zéro de fraîcheur. |
| Fiche ancienne antérieure aux T0 | Pas de backfill. |
| Source datée mais « ce mercredi » repris dans phrase | Normaliser seulement si date établie ; sinon formulation prudente autorisée et contrôlée ou blocage composition. |
| Source fraîche racontant un fait ancien sans nouvel apport | Silence. |
| Source réellement nouvelle révélant un fait ancien significatif | Qualification selon la nouveauté de l'information, date ancienne explicitée ; pas d'actualité judiciaire inventée. |
| Source partielle suffisante selon E2/D2 | Respecter l'arbitrage de preuve applicable, pas de nouveau veto paywall. |
| Mise en liberté requise mais refusée | Pas de libellé « remise en liberté ». |
| Date du fait au mois seulement | Ne pas inventer le jour ; dater l'information si éligible, conserver précision d'origine. |
| Texte X impossible à composer fidèlement mais FB/IG conformes | Motif composition X et évaluation indépendante des autres réseaux. |
| Relaxe définitive / issue favorable mixte ou sous appel | Préserver le périmètre, le retrait et le REVIEW prévus au référentiel ; ne pas élargir automatiquement les statuts sociaux. |
| GO ancien sur texte modifié ou source devenue périmée | Refuser l’envoi, conserver l’identité exacte du GO. |
| Deux étapes de même affaire, même fait, plusieurs sources | Une matière canonique ; pas de doublon. |
| Deux actes distincts de même affaire et même statut | Deux matières qualifiées, pare-feu de fréquence conservé ; prioriser la plus significative si nécessaire. |
| Jeanne-d’Arc Rouen absent de la projection et traces | Ne pas créer un post social sans fiche approuvée ; traiter lors du prochain audit Discovery/Maintenance. |

### 7. Périmètre et limites

- L'extraction du 10/12 dit que Saint-Genès avait déjà une proposition `new_case` expirée et qu'aucune matière nouvelle n'a été intégrée depuis le 05/12 ; le problème de captation des réquisitions/verdict doit être traité en amont. Soyaux : nouvelle décision à qualifier précisément. Jeanne-d'Arc : aucune trace accessible ; état Neon non établi. Ces cas ne sont pas une liste de posts à forcer.
- La revue des 56 lignes ne couvre pas toutes les autres matières, les dates de première mise en ligne, ni tous les refus de composition ; les impacts globaux de D et B ne sont pas chiffrables à partir des exports seuls. Une comparaison intrinsèque/production sur le code post-PR208 sera la recette d'implémentation, pas une nouvelle enquête de doctrine.
- Aucun chantier Maintenance ni monitoring Neon supplémentaire. Le suivi de la consommation reste à faire via les captures d'Usage ; pas de garantie chiffrée de coût sans métriques.
