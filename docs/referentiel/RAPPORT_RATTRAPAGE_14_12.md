# Rapport du lundi 14/12/2026 — RATTRAPAGE (produit le 15/12/2026, lecture seule)

Ce rapport remplace celui qu'Adrien n'a pas reçu (diagnostic : `docs/referentiel/INCIDENT_RAPPORT_14_12.md`). Il a été produit par le même script (`scripts/referentiel/rapport-hebdo.mjs`), dans sa version de cette PR (sections A–I). Aucune requête n'a été faite sur Neon.

## Provenance et limites (à lire avant les chiffres)

| Élément | Source | Date des données | Écart avec « l'état du 14/12 » |
|---|---|---|---|
| Sections B, C, D (flux, motifs, GO), mesures du rapport | Bloc `MESURES` du passage CI **49243919477** (sny-controle, `main`, e8999ef, déclenchement manuel) | **14/12/2026 08:25:29 UTC** | Aucun : c'est l'état du lundi matin |
| Section E — contrôle du jour | Pas exécuté le 14/12 (`rapport_seul`). Dernier contrôle réel : passage planifié **49446344851** | 15/12 02:23 UTC : **0 constat (sûreté 0, édito 0), 74 pages de fiche lues, 0 nouveau défaut servi** | L'état du 14/12 n'est pas reconstituable ; c'est celui de la nuit suivante |
| Section E — échantillon relu | Tirage de la semaine, fiches servies du dépôt | 15/12 (dépôt à 00f789b) | Le tirage dépend du jour : l'échantillon diffère de celui du 14/12 |
| Sections A, H — registre, couverture, banc | Dépôt à `origin/main` 00f789b, plus cette PR | 15/12 | Changements de doctrine sur 7 jours glissants, calculés le 15/12 |
| Section F — remontées | `docs/referentiel/REMONTEES.md` lu sur **`origin/feat/growth-parents-paris` @ 17aac75** (PR 218, **non fusionnée**, lue sans fusion) | 15/12 | Inclut les 11 remontées RM-20261215-01 à 11, absentes de `main` : le rapport du 14/12 ne pouvait pas les compter |
| Section G — HOLD | `data/publication-holds.json`, `data/cases.json`, `data/evenements.json` à 00f789b ; décisions de cette PR | 15/12 | Les HOLD n'ont pas changé depuis le 26/11 (`maj` du fichier). Leur ancienneté est comptée au 15/12 : +1 jour par rapport au 14/12 |
| Section I — couverture documentaire | Mêmes mesures du 14/12, plus le registre ci-dessus | 14/12 et 15/12 | Section nouvelle : aucun rapport antérieur ne la contenait, donc pas de point de comparaison |

**Limites.**
- La ligne de titre indique « semaine du 2026-12-15 » : c'est la date du calcul, pas celle des mesures. Les mesures datent du 14/12.
- Le passage du 15/12 à 02:23 donne déjà un état plus récent. Ses différences avec le 14/12 sont détaillées dans le diagnostic, §2 : Discovery 80 signaux au lieu de 71 ; clics reçus 71 au lieu de 66 ; Lamarck (FR-2026-0153) apparaît dans les premières fiches.
- « n/m » signifie non mesuré, jamais zéro.

## Suivi des remontées RM-20261215-01 à 11 (PR 218, non fusionnée)

Étapes : **enregistrée → qualifiée → proposée → validée → publiée**. La colonne « où le lire » renvoie aux sections A–H du rapport, selon la correspondance de `docs/growth/RECONCILIATION_PARIS_DOT_15_12.md` §D (même branche).

| Remontée | Objet | Type | Étape au 15/12 | Prochaine étape et circuit | Où le lire dans le rapport |
|---|---|---|---|---|---|
| RM-20261215-01 | FR-2026-0151 | erreur factuelle (situation judiciaire = enquête de la Ville) | **qualifiée** | proposition : `sny-maj-fiches` FR-2026-0151 `regenerer` → GO Telegram | F (registre) → B `mises_a_jour.proposees` → D (GO) → B `publiees` |
| RM-20261215-02 | FR-2026-0151 | erreur factuelle (Tolbiac, neuf agents sur deux structures) | **qualifiée** | même régénération que 01 (une seule) | idem 01 |
| RM-20261215-03 | FR-2026-0151 | erreur factuelle (commune sans arrondissement) | **qualifiée** | migration de commune « Paris 13e » via `sny-correction-donnees`, confirmation GO-NNN | F → G (décision de migration) → D |
| RM-20261215-04 | FR-2026-0153 | erreur factuelle (commune sans arrondissement) | **qualifiée** | même migration (« Paris 18e ») | F → G → D |
| RM-20261215-05 | FR-2026-0153 | preuve insuffisante (attribution au parquet ; état sans source) | **qualifiée** | relecture de la source du parquet (E2), puis reprise ciblée ; source d'état par migration | F → G (arbitrage de l'attribution) → D |
| RM-20261215-06 | FR-2026-0005 | apport documentaire (sommation du 13/11) | **qualifiée** | `sny-maj-fiches` FR-2026-0005 → GO | F → B `mises_a_jour` → D |
| RM-20261215-07 | FR-2026-0005 | fiche périmée (inspection réalisée, pas seulement annoncée) | **qualifiée** | même reprise que 06 ; dates du 30/01 et de septembre **seulement après lecture du Monde par Adrien** | F → G (lecture d'Adrien) → B → D |
| RM-20261215-08 | FR-2026-0008 | preuve insuffisante (passage du Monde lu par Dot, pas par SNY) | **qualifiée** | lecture du passage par Adrien, puis étape d'acteur ou retour au hub Paris | F → G (lecture d'Adrien) |
| RM-20261215-09 | FR-2026-0003 | à qualifier (second dossier Grands Champs) | **enregistrée** | vérifier la file Discovery par alias, puis revue Discovery (affaire sœur), jamais de fusion avec 0003 | F → B `discovery` (detectees / ids) |
| RM-20261215-10 | hub:paris-11e | à qualifier (Sarrette, Gutenberg, Alleray) | **enregistrée** | Discovery, une piste à la fois, par alias | F → B `discovery` |
| RM-20261215-11 | hub:paris-11e | apport documentaire (ligne budgétaire 2027) | **qualifiée** | `preparer-hub paris-11e --maj` **après le vote du Conseil de Paris (15–18/12)** → GO | F → B `hubs.proposees` → D |

**Bilan au 15/12 :** 2 enregistrées · 9 qualifiées · 0 proposée · 0 validée · 0 publiée.
- **Aucune des 11 n'a atteint la proposition.** RECONC §C dit la reprise de 01 « en cours », mais aucune proposition n'est observable dans les mesures du 14/12.
- **Écarts relevés par RECONC, sans remontée** :
  - l'anomalie D5 (portée Ville de la « commission indépendante » sur 0151) ;
  - 4 sujets Dot encore ouverts : Figaro 04/12 Saint-Dominique, Saint-Benoît, « 36 contrôles », motion FCPE.
- **Ces 11 remontées n'entreront dans la section F du rapport du lundi qu'après la fusion de la PR 218** : le rapport lit `REMONTEES.md` sur `main`.

---

## Rapport éditorial — semaine du 2026-12-15

Doctrine 50a3e02e34 · mesures de production du 2026-12-14

### A. Exécution de la doctrine

- **Couverture des décisions** : 114 (dont 18 ultérieures au 01/12) — couverte 48 · executee_non_enregistree 34 · partielle 20 · jugement 6 · arbitrage 3 · remplacee 2 · documentee_non_implementee 1
- **Registre** : 25 règles · cycle testee_local 16 · deployee 9 · 25 non vérifiées en production · conforme (aucune décision modifiée sans réévaluation)
- **Banc de référence** : 22/22
- **Hypothèses d’implémentation à effet éditorial** (non confirmées) : 16 — marqueur d’affaire anonyme = établissement « non nommé » / « non précisé » dans la fiche ; lecture partielle exploitable = ≥ 250 caractères de corps (min_corps_partiel) ; lecture libre = ≥ 600 caractères sans mur détecté (min_corps_libre)
- **Changements de doctrine (7 j)** : 57e1423 2026-12-11 fix(social): recette ciblée avant fusion — dates partielles, plus-que-parfait, republication ; d49bfa6 2026-12-11 feat(social): doctrine sociale du 11/12 (A–F) — dates, procès, statuts, première mise en ligne, fraîcheur ; fc88484 2026-12-10 fix(social): vérifications avant fusion — captation par matière, fidélité des coupes, bilan exclusif

### B. Entonnoir éditorial (flux de la semaine · stock antérieur ouvert)

| Flux (unité) | detectees | qualifiees | ecartees | proposees | approuvees | publiees | verifiees | stock ouvert | identifiants |
|---|---|---|---|---|---|---|---|---|---|
| discovery (signal → proposition) | 71 | 11 | 53 | 5 | 4 | 1 | n/m | 0 | 88dcd094, d8a9b741, 711cde76, 53e9bd23, 534896bf |
| maintenance (proposition) | 76 | 62 | 30 | 37 | 25 | 11 | n/m | 59 | FR-2026-0005, FR-2026-0055, FR-2026-0061, FR-2026-0066, FR-2026-0128 |
| premieres_fiches (affaire) | 1 | n/m | 0 | 1 | 1 | n/m | n/m | 4 | FR-2026-0151 |
| mises_a_jour (affaire) | 5 | n/m | 0 | 6 | 5 | n/m | n/m | 1 | FR-2026-0144, FR-2026-0137, FR-2026-0055, FR-2026-0148, FR-2026-0061 |
| hubs (diagnostic → proposition) | 66 | n/m | 0 | 1 | 0 | n/m | n/m | 1 | ca15cec6 |
| social (matière → post) | 112 | 17 | 77 | 12 | 9 | 9 | 9 | 0 | FR-2026-0061, FR-2026-0137, FR-2026-0144, FR-2026-0151 |
| dossiers éditoriaux (proposition à examiner) | aucune proposition |||||||| — |

- **Relais social — matières** (qualification par passage, migration 033) : documentaire 73 · proposee 17 · attente 16 · non_pertinente 4 · technique 2 · qualification explicable 1 · silencieuses faute de date du fait (stock, arbitrage SOC-NON-DATE) 3
- **Relais social — propositions** : notifiées 9 · expirées sans notification 0 · taux de notification 1
- **Relais social — captation** (matières approuvées de la semaine qualifiées par le relais, clé par clé) : 8 attendue(s) · **non captée(s) 0** · taux 1 · actes mineurs hors règle (non attendus) 6 (maintenance 0/4, mise_a_jour_fiche 0/3, publication 0/1)

« n/m » = non mesurable aujourd’hui (voir trous d’observabilité), jamais zéro. Les colonnes detectees/qualifiees/ecartees comptent l’unité amont quand elle est indiquée (signal, territoire) ; « publiees » discovery = candidates (stock compris) publiées sur GO dans la semaine.

### C. Motifs de non-publication

- **Par classe** : refus_editorial 7
- **Codes les plus fréquents** : REFUS_EDITEUR 7
- **Faux rejets possibles** (classe « règle restrictive ») : 0 — à relire en priorité : une règle trop restrictive écarte des matières intéressantes

### D. Exécution des décisions humaines (GO)

- clics reçus (7 j) 66 · décisions appliquées (7 j) 28 · **échoués 0** · abandonnés 0 · obsolètes 0
- décisions enregistrées NON appliquées (stock total, toutes semaines) 1 — affaires ACCEPT 0 · affaires REJECT 0 · changements d’état ACCEPT 1 · dont antérieures à 7 j 1 · plus ancienne 16 j (hors enrichissements acceptés sans événement par conception : 128)
- diffusions sociales envoyées non vérifiées 0
- GO échoués (devenir) : —
- plus anciennes décisions non appliquées : 5aa7ec2d → PARIS-006 (etat)

### E. Qualité éditoriale

- **Contrôle du jour (site servi, propositions et posts des 3 derniers jours)** : n/m (contrôle non exécuté dans ce passage)
- Alertes de sûreté envoyées sur 7 j (historique, possiblement corrigées depuis) : 0 — —
- **Échantillon de contenus ACCEPTÉS relus par les gardes** (5/75 fiches servies) : FR-2026-0047, FR-2026-0048, FR-2026-0002, FR-2026-0148, POC-08 — aucune anomalie détectable par les gardes ; relecture humaine de ces fiches recommandée (sens, attribution)

### F. Amélioration continue (remontées Dot et autres)

- 27 remontées · **25 ouvertes** (plus ancienne 22 j) · qualifiee 18 · en_correction 3 · attente_arbitrage 2 · recue 2 · deja_integree 1 · non_retenue 1
- Mouvements de la semaine : 11 (0 closes) · récurrence par règle : E1 4 · E2/E3 2 · E1/E3/H 2 · T4/F4 2 · E3/F 1
- Par étape : enregistrée 2 · qualifiée 20 · proposée 3 · validée 0 · publiée 1 · écartée 1 — « validée » n’existe pas comme statut du registre : un GO se lit en section D, puis la remontée passe à « publiée et vérifiée ».
  - RM-20261123-01 · FR-2026-0115 · fiche_perimee · **proposée (correction préparée)** (depuis le 2026-12-05)
  - RM-20261123-02 · FR-2026-0115 · preuve_insuffisante · **qualifiée** (depuis le 2026-12-05)
  - RM-20261126-03 · FR-2026-0115 · regle_restrictive_ou_ambigue · **qualifiée — arbitrage d’Adrien attendu** (depuis le 2026-12-05)
  - RM-20261123-04 · hub:landes · apport_documentaire · **qualifiée** (depuis le 2026-12-05)
  - RM-20261123-06 · hub:paris-11e · apport_documentaire · **qualifiée** (depuis le 2026-12-05)
  - RM-20261123-07 · hub:bordeaux-gironde · apport_documentaire · **qualifiée** (depuis le 2026-12-05)
  - RM-20261123-08 · hub:bordeaux-gironde · apport_documentaire · **qualifiée** (depuis le 2026-12-05)
  - RM-20261123-09 · FR-2026-0046 · apport_documentaire · **qualifiée** (depuis le 2026-12-05)
  - RM-20261126-10 · FR-2026-0027 · apport_documentaire · **qualifiée** (depuis le 2026-12-05)
  - RM-20261205-01 · composant:scripts/proposer-premieres-fiches.mjs · erreur_technique · **proposée (correction préparée)** (depuis le 2026-12-05)
  - RM-20261205-02 · composant:scripts/verifier-site.mjs · erreur_technique · **proposée (correction préparée)** (depuis le 2026-12-05)
  - RM-20261205-03 · composant:scripts/lib/diffusion-sociale.mjs · echec_publication_externe · **qualifiée** (depuis le 2026-12-05)
  - RM-20261205-04 · composant:.github/workflows/sny-clics.yml · erreur_technique · **qualifiée** (depuis le 2026-12-05)
  - RM-20261205-05 · composant:scripts/maintenance-cycle.mjs · decision_humaine_manquante · **qualifiée — arbitrage d’Adrien attendu** (depuis le 2026-12-05)
  - RM-20261215-01 · FR-2026-0151 · erreur_factuelle_editoriale · **qualifiée** (depuis le 2026-12-15)
  - RM-20261215-02 · FR-2026-0151 · erreur_factuelle_editoriale · **qualifiée** (depuis le 2026-12-15)
  - RM-20261215-03 · FR-2026-0151 · erreur_factuelle_editoriale · **qualifiée** (depuis le 2026-12-15)
  - RM-20261215-04 · FR-2026-0153 · erreur_factuelle_editoriale · **qualifiée** (depuis le 2026-12-15)
  - RM-20261215-05 · FR-2026-0153 · preuve_insuffisante · **qualifiée** (depuis le 2026-12-15)
  - RM-20261215-06 · FR-2026-0005 · apport_documentaire · **qualifiée** (depuis le 2026-12-15)
  - RM-20261215-07 · FR-2026-0005 · fiche_perimee · **qualifiée** (depuis le 2026-12-15)
  - RM-20261215-08 · FR-2026-0008 · preuve_insuffisante · **qualifiée** (depuis le 2026-12-15)
  - RM-20261215-09 · FR-2026-0003 · a_qualifier · **enregistrée** (depuis le 2026-12-15)
  - RM-20261215-10 · hub:paris-11e · a_qualifier · **enregistrée** (depuis le 2026-12-15)
  - RM-20261215-11 · hub:paris-11e · apport_documentaire · **qualifiée** (depuis le 2026-12-15)
- Registre lu : origin/feat/growth-parents-paris @ 17aac75 : docs/referentiel/REMONTEES.md (PR 218, NON fusionnée, lue sans fusion)

### G. Décisions attendues d’Adrien (priorisées)

**HOLD actifs : 2** (plus ancien 85 j) — aucun n’est levé automatiquement ; la levée est une décision d’Adrien (entrée `levees` de data/publication-holds.json).

- **FR-2026-0004** (École Vigée Lebrun) · HOLD **85 j** (posé le 2026-09-21) · motif `CASE_GRANULARITY_REVIEW` · périmètre carte, etat, fiche, hub, social, enrichissement
  - Dernier état documenté : condamnation non définitive (décision, 2026-09-15, franceinfo) · État public : sur la carte : « enquête » · **Écart** : carte « enquête » ≠ documenté « condamnation non définitive » depuis le 2026-09-15
  - Décision attendue (HOLD-FR-2026-0004) : FR-2026-0004 (Vigée-Lebrun, Paris 15e) — granularité de l’affaire : recentrer (A), scinder (B) ou maintenir le statu quo (C) ? Préalable : choisir le périmètre de la fiche.
  - Décisions déjà VALIDÉES mais non exécutées à cause du HOLD : 87a90d03, a2e36cea
  - Option **A** (recommandée sous réserve) — recentrer FR-0004 sur l’ancien animateur de Vigée-Lebrun (franceinfo et RFI, 15/09) ; mention de prudence : le lien avec les interpellations du 20/03 n’est pas établi ; levée du HOLD pour cette seule affaire, motif écrit · *Carte* : badge « Condamné » (sans « non définitif ») ; sources franceinfo + RFI ; CNEWS retirée · *Fiche* : version d55af562c6f69a0b à reprendre puis GO ; « plusieurs enfants » · *Statut judiciaire affiché* : « une condamnation a été prononcée » ; ligne de fiche « Appel et caractère définitif non documentés » (finalité non validée)
  - Option **B** — scinder : nouvelle affaire « condamnation du 15/09 » ; FR-0004 garde les interpellations de mars · *Carte* : deux points au même établissement : « Condamné » (nouvelle) et « enquête » (FR-0004) ; même rôle « animateur » → exception explicite au dédoublonnage (établissement + commune + rôle) · *Fiche* : deux fiches à produire, chacune avec GO ; FR-0004 sans source lisible pour mars (Le Parisien 403) · *Statut judiciaire affiché* : « Condamné » pour l’une, « enquête » pour l’autre
  - Option **C** — statu quo : HOLD maintenu · *Carte* : inchangée : « enquête », sources du 20/03, dont CNEWS, écartée de la fiche comme « contamination » mais maintenue par le gel · *Fiche* : aucune · *Statut judiciaire affiché* : « enquête » — en retard sur la condamnation validée du 15/09
  - *Recommandation* : A, sous réserve (docs/industrialisation/REMISE_A_NIVEAU_MAINTENANCE_28_11.md §8-6). Aucun élément nouveau depuis le 28/11 : la levée ne dépend d’aucune preuve à venir, seulement de cet arbitrage. Le HOLD reste posé tant qu’Adrien n’a pas choisi.
- **FR-2026-0049** (Ensemble Scolaire Privé Saint-Genes La Salle, Bordeaux) · HOLD **85 j** (posé le 2026-09-21) · motif `RETARD_DE_SYNCHRONISATION` · périmètre carte
  - Dernier état documenté : retirée en base le 28/11, consolidée dans FR-2026-0061 (docs/industrialisation/RETABLISSEMENT_01_12.md:110) — non revérifié en base le 15/12 · État public : absente de la carte · **Écart** : aucun (retirée en base, absente de la carte)
  - Décision attendue (HOLD-FR-2026-0049) : FR-2026-0049 (Saint-Genès La Salle, Bordeaux) — HOLD « carte » devenu sans objet ? L’affaire a été retirée en base le 28/11 et consolidée dans FR-2026-0061 (publiée).
  - *Recommandation* : Lever formellement le HOLD (entrée `levees`, motif : consolidation du 28/11) APRÈS lecture en base par un passage CI (aucune requête ad hoc), en adaptant les tests qui s’appuient sur ce HOLD réel (banc B12, test-publication-autonome).

1. **Nombres exacts (enfants, plaintes, auditions) : E5 du 01/12 (« non bannis par principe ») ou retrait des décomptes du 04/12 ?** — *Recommandation* : PROVISOIRE (07/12) : la protection actuelle (retrait des décomptes) reste appliquée, sans être définitivement arbitrée. À rouvrir sur exemples réels où un nombre serait utile. *Conséquences* : Tant que non tranché : aucun nombre exact publié ; ETH-02, ETH-03, ULT-07 restent « arbitrage ». Si E5 l’emporte : garde à assouplir au cas par cas, banc B18 à réécrire. *Exemples* : RM-20261126-03 (Tarnos, communiqué du parquet)
2. **Hypothèses d’implémentation à effet éditorial : à confirmer UNE PAR UNE, sur exemples (jamais en bloc) ?** — *Recommandation* : Les garder au registre (champ « hypotheses ») avec leur impact ; en présenter une ou deux par revue, en commençant par le seuil de lecture partielle (250 caractères) et l’exception GO-07 limitée à la fiche. *Conséquences* : Non validées : elles restent des hypothèses, réévaluées si leur valeur change ; aucune ne devient paramètre sans décision explicite. *Exemples* : FR-2026-0005 (Le Figaro, accès partiel)
2. **Relais social : ACCES_VALIDE refuse toute source « partielle » alors que D2 / A2 admet une lecture partielle probante — aligner le social sur D2, ou décider d’une exigence propre au social ?** — *Recommandation* : À TRAITER SÉPARÉMENT (instruction du 11/12) : comportement actuel conservé dans le lot doctrine sociale, mais il N’EST PAS un arbitrage validé. *Conséquences* : Tant que non tranché : une source partielle probante ne déclenche aucune proposition sociale (motif « article non lu en entier par SNY »). Si D2 s’applique : ACCES_VALIDE à élargir, lien payant toujours exclu du social. *Exemples* : FR-2026-0005 (Le Figaro, accès partiel)
3. **GO-03, GO-09, VER-01 (décisions du 01/12 prises « à expliciter ») : les confirmer une fois présentées sur exemple ?** — *Recommandation* : À présenter sur un exemple réel lors d’une revue du lundi ; le code garde le comportement actuel. *Conséquences* : Sans confirmation, rien n’est supprimé sur une décision non éclairée.

### H. Dette éditoriale priorisée (backlog)

1. **Cohérence état judiciaire carte / fiche** (qualité, sûreté juridique) — JUD-02 [partielle] Source récente citée l’emporte sur la fiche (ETAT_CARTE_EN_RETARD) ; la transition de CARTE n’est pas transmise à la Maintenance (« non appliquée ») ; alerte Telegram = m · GO-04 [partielle] Le GO de fiche rejoue la recomposition des Hubs ; l’état de CARTE n’est pas changé par ce GO (proposition d’état « non appliquée »). · SEL-01 [partielle] Écart carte/fiche → mise à jour proposée ; ni incident de production, ni relecture dédiée, ni chantier anti-récidive. · SEL-02 [partielle] Adrien veut une alerte de production, pas une réconciliation ; le code propose une réconciliation (au GO), sans alerte de production distincte.
2. **Relaxes définitives (retrait, diffusion)** (sûreté juridique) — JUD-08 [partielle] Écrit en méthodologie ; retrait après relaxe définitive non automatisé (décision humaine). Social : relaxe/classement jamais diffusés, sans l’examen prévu.
3. **Contradictions sans demande d’arbitrage** (qualité, exécution des décisions) — JUD-03 [partielle] Issues contraires → STATUT_CONTRADICTOIRE (fiche bloquée, motif dit) ; pas de demande d’arbitrage Telegram avec passages comparés ni de bouton. · VER-03 [partielle] Décision : 2 sources même période, statuts discordants → alerte Telegram avec sources. Code : blocage STATUT_CONTRADICTOIRE + motif, sans demande d’arbitrage dédiée.
4. **Recherches ciblées J / J+1 / J+7 autour d’une échéance** (perte de matière) — JUD-04 [partielle] Annoncée ≠ tenue exécuté. Recherches ciblées autour de la date : priorité R3 de scan-maintenance, script absent des workflows ; J/J+1/J+7 introuvable. · DAT-05 [partielle] Code : relecture unique par version servie, peut proposer une rectification sans source nouvelle (cf. ULT-05). Recherche ciblée demandée : non câblée en CI. · SEL-03 [partielle] Relecture à l’échéance faite ; la « nouvelle recherche ciblée » (F3 J/J+1/J+7) n’est trouvée nulle part ; scan-maintenance non câblé.
5. **Retirer un contenu erroné malgré un échec de QA sociale** (sûreté juridique) — ULT-11 [couverte] Un post défaillant n’arrête pas une fiche valide. Résiduel : un échec social suspend aussi les rétractations.

- **Autres partielles** (10) : ID-02, DAT-03, TXT-02, GO-01, VER-04, VER-05, QA-01, DEP-05, DEP-06, SRC-11
- **Décidées non implémentées** : TXT-06
- **Exécutées hors registre** (34) — à enregistrer quand une preuve réelle existe, sans promotion au calendrier : PER-03, SRC-07, SRC-09, JUD-01, DAT-06, TXT-04, TXT-05, TXT-07, GO-03, GO-08, GO-09, VER-01, DST-04, DST-06, SEL-04, SEL-05, SEL-06, SEL-07, SEL-08, QA-04, QA-05, DEP-01, DEP-02, DEP-03, DEP-04, MAP-01, DAT-07, ULT-01, ULT-04, ULT-08, ULT-09, ULT-14, ULT-15, ULT-16
- **Hypothèses non validées** (16, jamais en bloc) : E1-RATTACHEMENT-SANS-ETABLISSEMENT · marqueur d’affaire anonyme ; E2-ACCES-LECTURE-PARTIELLE · lecture partielle exploitable ; E2-ACCES-LECTURE-PARTIELLE · lecture libre ; E2-ACCES-LECTURE-PARTIELLE · média payant sans marqueur de mur reconnu ; E2-ACCES-LECTURE-PARTIELLE · liste des médias payants ; E5-PROTECTION-DES-PERSONNES · détection d’un décompte ; E5-PROTECTION-DES-PERSONNES · prénom + initiale ; F1-HUB-ABSENCE-DE-BLOC · bloc « approprié » ; F5-HOLD-PERIMETRE · HOLD sans périmètre ou périmètre illisible ; F5-HOLD-PERIMETRE · exception GO-07 (version approuvée avant la pose du HOLD) ; F5-HOLD-PERIMETRE · approbation le jour même de la pose du HOLD ; E3-SOCIAL-DATES · date partielle en base ; E3-SOCIAL-DATES · date relative résolue ; E3-SOCIAL-PROCES-ET-STATUTS · priorité ; E4-SOCIAL-FRAICHEUR · date de première mise en ligne ; E4-SOCIAL-FRAICHEUR · rappel non daté

### I. Couverture documentaire (suivi progressif)

Chaîne : **enregistrement → qualification → proposition → validation → publication**. Une information n’avance d’une étape que sur preuve ; « n/m » = non mesuré, jamais zéro.

1. **Informations non détectées par la veille** : non mesurable par construction (seule une source extérieure les révèle). Indicateur de substitution : **12** remontée(s) ouverte(s) apportant une information absente des pages (apport, fiche périmée, à qualifier) — RM-20261123-01 (FR-2026-0115), RM-20261123-04 (hub:landes), RM-20261123-06 (hub:paris-11e), RM-20261123-07 (hub:bordeaux-gironde), RM-20261123-08 (hub:bordeaux-gironde), RM-20261123-09 (FR-2026-0046), RM-20261126-10 (FR-2026-0027), RM-20261215-06 (FR-2026-0005).
2. **Détectées mais non qualifiées** : discovery 7 · maintenance n/m · premieres_fiches n/m · mises_a_jour n/m · hubs n/m · social 18 (détectées − qualifiées − écartées, semaine) · remontées seulement enregistrées : **2** (RM-20261215-09, RM-20261215-10).
3. **Propositions rejetées, avec motif** : motifs tracés REFUS_EDITEUR 7 ; propositions d’état refusées par Adrien 6 ; écartées avant proposition (signaux, analyses, matières) 160 · remontées écartées (7 j) : aucune.
4. **Propositions en attente** (stock ouvert) : maintenance 59 · premieres_fiches 4 · mises_a_jour 1 · hubs 1 · remontées proposées en attente : **3** (RM-20261123-01, RM-20261205-01, RM-20261205-02).
5. **Décisions validées mais non exécutées** : GO enregistrés non appliqués 1 (5aa7ec2d → PARIS-006 (etat)) · validées mais gelées par un HOLD : **2** — 87a90d03 (FR-2026-0004, HOLD), a2e36cea (FR-2026-0004, HOLD).
6. **Informations publiées** (semaine) : discovery 1 · maintenance 11 · premieres_fiches n/m · mises_a_jour n/m · hubs n/m · social 9 (vérifiées 9) · remontées publiées et vérifiées (7 j) : 0.

### Trous d’observabilité

- discovery.verifiees : aucune vérification de la page servie n’est consignée par affaire en base (verifier-site ne journalise pas) — non mesurable
- discovery : detectees/qualifiees/ecartees comptent des SIGNAUX (titres) selon leur statut ACTUEL, pas des propositions ; discovery_signaux.motif est un texte libre, pas un code du référentiel (non classé)
- maintenance.publiees = décision ACCEPT appliquée en base (state_proposals.applied_event_id) ; la page servie n’est pas vérifiée par affaire — maintenance.verifiees non mesurable
- premieres_fiches.qualifiees : pas d’étape de qualification distincte — la génération aboutit directement à « proposée » ou « bloquée » (journal premiere-fiche:/maj-fiche:) — non mesurable
- premieres_fiches.publiees / verifiees : la promotion écrit data/hub-matiere/isoles.json dans Git (promouvoir-fiche.mjs), rien en base — non mesurable depuis Neon
- mises_a_jour.qualifiees : pas d’étape de qualification distincte — la génération aboutit directement à « proposée » ou « bloquée » (journal premiere-fiche:/maj-fiche:) — non mesurable
- mises_a_jour.publiees / verifiees : la promotion écrit data/hub-matiere/isoles.json dans Git (promouvoir-fiche.mjs), rien en base — non mesurable depuis Neon
- hubs.qualifiees : pas d’étape distincte entre diagnostic et proposition — non mesurable
- hubs.publiees / verifiees : la publication d’un Hub est un commit Git (applied_at = GO enregistré, pas page servie) — non mesurable depuis Neon
- social.taux_capture : unité = matière approuvée (clé d’événement reconstruite) ; « captée » = cette clé qualifiée après l’approbation, quelle qu’en soit la classe. Limites : un acte Maintenance absorbé par une étape de fiche du même type compte capté si une étape de fiche de l’affaire est qualifiée ; une mise à jour de fiche compte captée si une étape de SA version est qualifiée ; les témoignages ajoutés ne sont pas reconstruits (non attendus)
- go.en_attente compte TOUTES les décisions enregistrées non appliquées (flux + stock) ; go.non_verifies = diffusions sociales envoyées non vérifiées (les fiches et Hubs vérifiés en ligne ne sont pas tracés en base)
- qualite.recidives : controle-productions ne journalise une clé qu’une fois (contrôle « deja » avant insertion) ; une récidive n’écrit rien — non mesurable depuis le journal
- … +1

<details><summary>Mesures brutes (JSON)</summary>

<!-- MESURES:DEBUT -->
```json
{"fenetre":"7 jours","mesure_le":"2026-12-14T08:25:29.418Z","flux":{"discovery":{"unite":"proposition","detectees":71,"qualifiees":11,"ecartees":53,"proposees":5,"approuvees":4,"publiees":1,"verifiees":null,"stock_ouvert":0,"ids":["88dcd094","d8a9b741","711cde76","53e9bd23","534896bf","FR-2026-0151"],"unite_amont":"signal (detectees, qualifiees, ecartees)","refusees":0,"en_attente_recoupement":7},"maintenance":{"unite":"proposition","detectees":76,"qualifiees":62,"ecartees":30,"proposees":37,"approuvees":25,"publiees":11,"verifiees":null,"stock_ouvert":59,"ids":["FR-2026-0005","FR-2026-0055","FR-2026-0061","FR-2026-0066","FR-2026-0128","FR-2026-0137","FR-2026-0144","FR-2026-0148","FR-2026-0151","FR-2026-0152"],"refusees":6,"acces_bloque":0},"premieres_fiches":{"unite":"affaire","detectees":1,"qualifiees":null,"ecartees":0,"proposees":1,"approuvees":1,"publiees":null,"verifiees":null,"stock_ouvert":4,"ids":["FR-2026-0151"],"refusees":0,"incidents":0},"mises_a_jour":{"unite":"affaire","detectees":5,"qualifiees":null,"ecartees":0,"proposees":6,"approuvees":5,"publiees":null,"verifiees":null,"stock_ouvert":1,"ids":["FR-2026-0144","FR-2026-0137","FR-2026-0055","FR-2026-0148","FR-2026-0061","POC-10","FR-2026-0115"],"refusees":1,"incidents":0},"hubs":{"unite":"proposition","detectees":66,"qualifiees":null,"ecartees":0,"proposees":1,"approuvees":0,"publiees":null,"verifiees":null,"stock_ouvert":1,"ids":["ca15cec6"],"unite_amont":"diagnostic de territoire (detectees)","refusees":0,"incidents":0},"social":{"unite":"post","detectees":112,"qualifiees":17,"ecartees":77,"proposees":12,"approuvees":9,"publiees":9,"verifiees":9,"stock_ouvert":0,"ids":["FR-2026-0061","FR-2026-0137","FR-2026-0144","FR-2026-0151"],"unite_amont":"matière éditoriale (detectees, qualifiees, ecartees, par_classe)","unite_propositions":"proposition Telegram (notifiees, expirees_non_notifiees, taux_notification)","refusees":0,"obsoletes":0,"expirees":3,"echecs":0,"stock_propositions":0,"par_classe":{"attente":16,"proposee":17,"documentaire":73,"non_pertinente":4,"technique":2},"non_datees":3,"taux_qualification_explicable":1,"notifiees":9,"expirees_non_notifiees":0,"taux_notification":1,"unite_captation":"approbation éditoriale de la fenêtre (affaire × origine) attendue dans la qualification sociale","captation_attendues":8,"captation_manquantes":0,"taux_capture":1,"captation_par_origine":{"maintenance":{"attendues":4,"manquantes":0},"mise_a_jour_fiche":{"attendues":3,"manquantes":0},"publication":{"attendues":1,"manquantes":0}},"ids_non_captees":[],"captation_hors_doctrine":6}},"go":{"recus":66,"enregistres":63,"appliques":28,"en_attente":1,"echoues":0,"abandonnes":0,"non_verifies":0,"obsoletes":0,"autres":0,"ids_echoues":[],"ids_en_attente":["5aa7ec2d"],"echecs_detail":[],"en_attente_detail":{"affaires_accept":0,"affaires_reject":0,"etats_accept":1,"enrichissements_sans_evenement":128,"anterieurs_7j":1,"age_max_jours":16},"affaires":{"5aa7ec2d":"PARIS-006 (etat)"}},"motifs":{"par_code":{"REFUS_EDITEUR":7},"par_classe":{"refus_editorial":7},"sources":["telegram_journal.details","state_proposals.analysis_action","décisions REJECT/REFUS humaines","diffusions_sociales.etat=echec"]},"qualite":{"constats":0,"par_regle":{},"recidives":null,"ids":[]},"dossiers":{},"trous":["discovery.verifiees : aucune vérification de la page servie n’est consignée par affaire en base (verifier-site ne journalise pas) — non mesurable","discovery : detectees/qualifiees/ecartees comptent des SIGNAUX (titres) selon leur statut ACTUEL, pas des propositions ; discovery_signaux.motif est un texte libre, pas un code du référentiel (non classé)","maintenance.publiees = décision ACCEPT appliquée en base (state_proposals.applied_event_id) ; la page servie n’est pas vérifiée par affaire — maintenance.verifiees non mesurable","premieres_fiches.qualifiees : pas d’étape de qualification distincte — la génération aboutit directement à « proposée » ou « bloquée » (journal premiere-fiche:/maj-fiche:) — non mesurable","premieres_fiches.publiees / verifiees : la promotion écrit data/hub-matiere/isoles.json dans Git (promouvoir-fiche.mjs), rien en base — non mesurable depuis Neon","mises_a_jour.qualifiees : pas d’étape de qualification distincte — la génération aboutit directement à « proposée » ou « bloquée » (journal premiere-fiche:/maj-fiche:) — non mesurable","mises_a_jour.publiees / verifiees : la promotion écrit data/hub-matiere/isoles.json dans Git (promouvoir-fiche.mjs), rien en base — non mesurable depuis Neon","hubs.qualifiees : pas d’étape distincte entre diagnostic et proposition — non mesurable","hubs.publiees / verifiees : la publication d’un Hub est un commit Git (applied_at = GO enregistré, pas page servie) — non mesurable depuis Neon","social.taux_capture : unité = matière approuvée (clé d’événement reconstruite) ; « captée » = cette clé qualifiée après l’approbation, quelle qu’en soit la classe. Limites : un acte Maintenance absorbé par une étape de fiche du même type compte capté si une étape de fiche de l’affaire est qualifiée ; une mise à jour de fiche compte captée si une étape de SA version est qualifiée ; les témoignages ajoutés ne sont pas reconstruits (non attendus)","go.en_attente compte TOUTES les décisions enregistrées non appliquées (flux + stock) ; go.non_verifies = diffusions sociales envoyées non vérifiées (les fiches et Hubs vérifiés en ligne ne sont pas tracés en base)","qualite.recidives : controle-productions ne journalise une clé qu’une fois (contrôle « deja » avant insertion) ; une récidive n’écrit rien — non mesurable depuis le journal","qualite : seuls les défauts de SÛRETÉ visibles sur le site, dont l’alerte Telegram est partie, sont journalisés ; les constats édito et hors site ne vont qu’au résumé du job"]}
```
<!-- MESURES:FIN -->
</details>
