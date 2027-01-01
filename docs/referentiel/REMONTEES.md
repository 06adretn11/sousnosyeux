# Registre des remontées — SNY

> **Une remontée n'est ni une source vérifiée ni une autorisation de publier.** Elle ouvre un diagnostic rattaché à une règle existante
> (E1–E5, F1–F6, T1–T4, profils C/F/H/S — voir [REFERENTIEL_EDITORIAL.md](REFERENTIEL_EDITORIAL.md)). La correction passe par un circuit existant ;
> toute publication garde son GO.

## Comment s'en servir

| Étape | Qui | Quoi |
|---|---|---|
| 1. Transmission | Dot (ou relecteur) | Blocs `### REMONTEE` au [format de transmission](FORMAT_TRANSMISSION_DOT.md), copiés dans un fichier |
| 2. Entrée | agent SNY | `node scripts/remontees.mjs ajouter <fichier>` (plan) puis `--ecrire` : validation fermée, déduplication (même objet + mêmes URL), identifiant `RM-AAAAMMJJ-NN`, statut `recue` |
| 3. Diagnostic | agent SNY | Relire la page publique et la preuve (E2 : seulement le passage réellement lu) ; poser `type`, `regle`, `action` ; statut `qualifiee` |
| 4. Correction | agent SNY | Circuit existant selon le tableau ci-dessous ; statut `en_correction`, puis `attente_go` ou `attente_arbitrage` |
| 5. Vérification | agent SNY | Page servie relue ; `resultat` = URL et/ou commit ; statut `verifiee` (ou `deja_integree`, `non_retenue` avec motif, `doublon`) |
| Point | tous | `node scripts/remontees.mjs etat` (aucune notification) ; la QA exécute `valider` |

**Circuits de correction existants (aucun nouveau) :**

| Besoin | Circuit | Décision humaine |
|---|---|---|
| Fiche à remettre en cohérence avec une source nouvelle lue | source ajoutée à `data/fiches-sources-extra.json` → `sny-maj-fiches` (`case` + `regenerer`) | GO Telegram de la MISE À JOUR |
| Étape d'acteur (rencontre, courrier) ou bloc « Acteur de terrain » | `data/fiches-enrichissements/<ID>.json` → `sny-maj-fiches` (`case` + `enrichir`) | GO Telegram |
| Complément de Hub | `data/hub-matiere/<hub>.json` → `preparer-hub.mjs <hub> --maj` puis `--annoncer` | GO Telegram du Hub |
| Donnée en base (sources, état) | migration `supabase/migrations/NNN_*.sql` → workflow `sny-correction-donnees` | confirmation `GO-NNN` |
| Bug technique ou message | PR ordinaire, QA | fusion par Adrien |
| Règle trop restrictive ou ambiguë | ligne dans la liste d'arbitrages du référentiel (§7) | arbitrage d'Adrien ; jamais d'assouplissement silencieux |

Statuts : `recue` · `qualifiee` · `en_correction` · `attente_go` · `attente_arbitrage` · `verifiee` · `deja_integree` · `non_retenue` · `doublon`.
Types : `apport_documentaire` · `fiche_perimee` · `erreur_factuelle_editoriale` · `preuve_insuffisante` · `erreur_technique` · `regle_restrictive_ou_ambigue` · `decision_humaine_manquante` · `echec_publication_externe` · `a_qualifier`.

## Registre

### RM-20261123-01 · Tarnos — réunion publique du 15/07 tenue, fiche encore au conditionnel
- emetteur : Dot, passe du 23/11/2026 (registre SNY_Dot_Suivi_acteurs_et_echanges, « Corrections documentaires Tarnos »)
- recu_le : 2026-11-23
- objet : FR-2026-0115
- observation : La fiche affiche la réunion d'information du 15/07 comme « annoncée… sans confirmation dans les sources lues qu'elle a eu lieu » (Sud Ouest, 9/07), alors que la Ville, dans son point du 12/10, écrit que la réunion a été organisée en présence de familles et de la gendarmerie. La fiche cite déjà la Ville (ici, 7/10) disant avoir « organisé plusieurs réunions publiques » : incohérence interne. La tenue de la réunion ne confirme pas la fermeture du centre (ligne distincte, à conserver).
- preuves : https://www.ville-tarnos.fr/actualites/les-actions-de-la-municipalite-a-la-suite-de-laffaire-du-centre-de-loisirs/ (Ville de Tarnos, 12/10/2026, lu le 05/12 : « Le 15 juillet 2026, la Ville a organisé une réunion publique en présence de familles, de la gendarmerie… ») ; https://sousnosyeux.org/affaires/fr-2026-0115/ (page servie relue le 05/12)
- type : fiche_perimee
- regle : E3/F
- action : [arbitrage 26/12] La reprise passe par la matière d'enrichissement FR-2026-0115 (plan 05f44d68 → d362869b), qui remplace le regenerer : la réunion du 15/07 devient une étape tenue (source Ville du 12/10), l'étape « annoncée » est retirée. GO : sny-maj-fiches case=FR-2026-0115 enrichir=true. · avant : [instruction 23/12] Toujours servi au conditionnel (page relue le 23/12). La source Ville du 12/10 est dans data/fiches-sources-extra.json depuis le 05/12, mais la reprise n'a jamais été déclenchée. Communiqué du 17/07 ajouté le 23/12 (RM-20261207-01). GO : dispatch sny-maj-fiches case=FR-2026-0…
- statut : en_correction
- resultat : Source versionnée ajoutée ; reprise ciblée à déclencher après fusion, puis GO de la MISE À JOUR sur Telegram.
- mis_a_jour_le : 2026-12-26

### RM-20261123-02 · Tarnos — avenant n° 1 à la délégation de service public (10/11)
- emetteur : Dot, passe du 23/11/2026
- recu_le : 2026-11-23
- objet : FR-2026-0115
- observation : La fiche dit encore que l'avenant « sera soumis au vote du prochain Conseil municipal » (Sud Ouest, 24/09). L'index municipal liste, à la séance du 10/11/2026, le point 06 « Adoption de l'avenant n°1 ». Le PDF de la délibération est un scan sans texte exploitable ; l'article Sud Ouest du 12/11 n'a été vu que par une revue de presse qui en reproduit l'introduction.
- preuves : https://www.ville-tarnos.fr/ma-mairie/conseil-municipal/seances-et-deliberations/ (index municipal, lu le 05/12 : séance du 10/11, point 06 « Adoption de l'avenant n°1 »)
- type : preuve_insuffisante
- regle : E2/E3
- action : [instruction 23/12] Rapprochée de RM-20261130-01 : une seule correction, instruite sous ce dernier identifiant. · avant : Ne pas publier « adopté » sur la seule ligne d'index (ordre du jour ou délibération adoptée ? doute de sens → corroboration, E2). Retrouver une source lisible : article Sud Ouest du 12/11 lu directement, compte rendu de séance ou délibération texte. Puis même circuit que RM-20261123-01. Signature et application restent non établies ; aucun effet sur l'état judiciaire.
- statut : doublon
- resultat : Même objet (avenant n° 1 voté le 10/11) que RM-20261130-01, qui porte la délibération elle-même ; l'historique (index municipal du 05/12, PDF scanné, article Sud Ouest non lu) est conservé ici. Instruit le 23/12.
- doublon_de : RM-20261130-01
- mis_a_jour_le : 2026-12-23

### RM-20261126-03 · Tarnos — communiqué du parquet de Dax (actes d'enquête chiffrés)
- emetteur : Dot, passe du 26/11/2026 (« Compléments documentaires distincts »)
- recu_le : 2026-11-26
- objet : FR-2026-0115
- observation : Communiqué du parquet du 9/11, cité par L'Est Républicain le 10/11 : nombre d'auditions de responsables légaux et de mineurs, avec examens médico-légaux. Ce sont des actes d'enquête, pas un nombre de victimes ni un changement d'état. La fiche cite déjà Sud Ouest du 9/11, mais seulement par son adresse.
- preuves : https://www.estrepublicain.fr/faits-divers-justice/2026/11/10/violences-sexuelles-sur-mineurs-malgre-l-affaire-lyhanna-le-fleau-persistant-des-refus-de-plaintes (corps non relu par SNY)
- type : regle_restrictive_ou_ambigue
- regle : E5/E2
- action : [arbitrage 26/12] Étape servie du parquet de Dax : aucun chiffre (vérifié). L'inconnue servie qui comptait les chefs de mise en examen est remplacée par une formulation sans nombre dans la matière FR-2026-0115 (plan d362869b). Résiduel non corrigeable par ce circuit : le slug de l'URL La Provence contient un nombre ; la source porte l'étape [4] et ne peut être retirée. · avant : [instruction 23/12] Inchangé : arbitrage d'Adrien sur les actes d'enquête chiffrés (E5). Page relue le 23/12 : le communiqué du parquet de Dax du 9/11 n'est pas repris ; ne pas l'intégrer avant l'arbitrage. · avant :…
- statut : en_correction
- mis_a_jour_le : 2026-12-26

### RM-20261123-04 · Landes — audition du collectif de parents de Tarnos au Sénat (03/09)
- emetteur : Dot, passe du 23/11/2026 (« Pistes documentaires distinctes »)
- recu_le : 2026-11-23
- objet : hub:landes
- observation : Le rapport du Sénat liste l'audition du collectif des parents du centre de loisirs le 03/09/2026. Seule la présence est établie ; le contenu de l'audition n'est pas publié. Absent de la fiche et du Hub.
- preuves : https://extranet.senat.fr/rap/r26-073/r26-073_mono.html (liste des personnes entendues)
- type : apport_documentaire
- regle : E2/E4/H
- action : [instruction 23/12] Intégration proposée : complément de Hub (présence du collectif à l'audition du 03/09, contenu non publié, E2) dans data/hub-matiere/landes.json puis preparer-hub.mjs landes --maj. Matière non rédigée dans ce lot. Absent du Hub servi le 23/12. · avant : Complément de Hub (contexte territorial, mobilisation publique) préparé avant GO : preparer-hub.mjs landes --maj. Ne rien attribuer de l'audition elle-même ; aucun effet sur l'état. À coordonner avec le chantier Hubs en cours (autre conversation) : ne pas préparer en parallèle.
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261126-05 · Montpellier — mise en examen du 19/11 et contrôle judiciaire
- emetteur : Dot, passe du 26/11/2026
- recu_le : 2026-11-26
- objet : FR-2026-0146
- observation : Au contrôle de Dot (26/11), la fiche était libellée « Enquête » alors que le parquet confirmait une mise en examen le 19/11 et un contrôle judiciaire avec interdiction d'activité au contact de mineurs.
- preuves : https://www.leparisien.fr/faits-divers/montpellier-un-directeur-decole-maternelle-mis-en-examen-pour-viol-et-agression-sexuelle-sur-des-enfants-21-11-2026-PPQFNEAO5FDGVKAFBJEBQ5RNXU.php (AFP, 21/11/2026)
- type : fiche_perimee
- regle : E3/C
- action : Aucune : déjà traité par la Maintenance (GO de l'éditeur).
- statut : deja_integree
- resultat : Page servie relue le 05/12 : https://sousnosyeux.org/affaires/fr-2026-0146/ affiche « Mise en examen », « 19 novembre 2026 · Parquet de Montpellier » et le contrôle judiciaire avec interdiction d'exercer auprès de mineurs (événement ajouté par le commit 1522a04, 27/11).
- mis_a_jour_le : 2026-12-05

### RM-20261123-06 · Paris 11e — saisine du Défenseur des droits déclarée par des parents élus
- emetteur : Dot, passe du 23/11/2026
- recu_le : 2026-11-23
- objet : hub:paris-11e
- observation : Les auteurs d'une tribune du 28/01/2026 (parents élus de plusieurs écoles, dont Bullourde POC-06) déclarent avoir saisi le Défenseur des droits le 22/12/2025. Aucune réponse connue. Absent de la fiche POC-06 et du Hub Paris 11e.
- preuves : https://blogs.mediapart.fr/des-parents-elu-es-de-lecole-bullourde (billet du Club Mediapart : blog en accès libre, pas un article payant de la rédaction)
- type : apport_documentaire
- regle : E2/E1/H
- action : Complément de Hub, la déclaration étant commune à plusieurs écoles (E1 : pas une mise à jour de la seule fiche POC-06). Formulation attribuée (« selon les parents élus… ») ; aucune décision présentée (E2 : une déclaration prouve qu'elle a été faite). À coordonner avec le chantier Hubs en cours.
- statut : non_retenue
- resultat : Preuve insuffisante (instruction du 23/12) : saisine déclarée par les auteurs d'une tribune publiée sur un blog du Club Mediapart, sans article de presse ni confirmation du Défenseur des droits ; aucune réponse connue. Réouvrable sur une source de presse en accès libre.
- mis_a_jour_le : 2026-12-23

### RM-20261123-07 · Bordeaux-Gironde — sensibilisation d'agents (L'Échoppe, 21/11)
- emetteur : Dot, passe du 23/11/2026
- recu_le : 2026-11-23
- objet : hub:bordeaux-gironde
- observation : L'Échoppe cite une sensibilisation d'agents ; à distinguer d'une mesure seulement annoncée et d'un rôle auprès d'une famille. Rattachement à une affaire non établi. Absent du Hub.
- preuves : https://echoppe33.fr/a-bordeaux-le-chu-a-recu-trois-fois-plus-d-enfants-en-danger-qu-en-2025-2026-11-21/
- type : apport_documentaire
- regle : E1/E3/H
- action : Relire le passage (E2), puis complément de contexte territorial du Hub si la réalisation est établie (E3 : annonce ≠ réalisation). Chantier Hubs.
- statut : non_retenue
- resultat : Hors périmètre (instruction du 23/12) : sensibilisation d'agents rapportée par L'Échoppe sans rattachement à une affaire publiée ni à une structure d'accueil de mineurs. Absent du Hub servi le 23/12, à juste titre.
- mis_a_jour_le : 2026-12-23

### RM-20261123-08 · Bordeaux-Gironde — Mérignac, chartes contre les violences (délibération du 16/11)
- emetteur : Dot, passes du 23 et 26/11/2026 (« Réserve territoriale à réexaminer »)
- recu_le : 2026-11-23
- objet : hub:bordeaux-gironde
- observation : Délibération 2026_174 votée le 16/11 : autorisation de signer deux chartes (signature effective non prouvée). Point municipal du 19/11 : plan à soumettre au conseil au premier semestre 2027 ; cellule sous 48 h envisagée. Aucune affaire publiée rattachée ; le Hub ne mentionne pas Mérignac.
- preuves : https://www.merignac.com/sites/default/files/2026-11/174_chartes-contre-violences.pdf ; https://www.merignac.com/merignac-se-mobilise-contre-les-violences-faites-aux-enfants
- type : apport_documentaire
- regle : E1/E3/H
- action : Complément de contexte territorial possible si le Hub couvre la prévention municipale sans affaire (E1 : sinon conserver sans publier). Formuler les annonces comme annonces. Chantier Hubs.
- statut : non_retenue
- resultat : Hors périmètre (instruction du 23/12) : aucune affaire publiée rattachée à Mérignac ; la délibération 2026_174 autorise la signature de deux chartes, signature non prouvée. À rouvrir si une affaire de Mérignac est publiée.
- mis_a_jour_le : 2026-12-23

### RM-20261123-09 · Rezé — publication du collectif Les Voix de Nos Enfants (20/06/2019)
- emetteur : Dot, passe du 23/11/2026 (« Réserve généraliste »)
- recu_le : 2026-11-23
- objet : FR-2026-0046
- observation : Mise à jour publiée par le collectif de parents le 20/06/2019 (demande d'intervention de psychologues dans les écoles). Source d'acteur, pas de presse ; absente de la fiche.
- preuves : https://www.mypetition.org/petition/enfants/intervention-psychologues-ecoles-suite-aux-suspicions/65083/actualite/9709
- type : apport_documentaire
- regle : E2/E4/E5
- action : Lire la page (E2) ; si l'apport est utile, matière data/fiches-enrichissements/FR-2026-0046.json (étape « courrier » attribuée « Le collectif… » ou bloc Acteur de terrain), puis sny-maj-fiches case + enrichir. Vérifier qu'aucun nom ni décompte n'y figure (E5).
- statut : non_retenue
- resultat : Preuve insuffisante (instruction du 23/12) : mise à jour d'une pétition en ligne (2019), auteur non vérifiable, sans article de presse. La fiche FR-2026-0046 n'est pas modifiée.
- mis_a_jour_le : 2026-12-23

### RM-20261126-10 · Vic-la-Gardiole — accueil des familles par France Victimes annoncé (2025)
- emetteur : Dot, passe du 26/11/2026
- recu_le : 2026-11-26
- objet : FR-2026-0027
- observation : L'AFP (31/07/2025) rapporte qu'un accueil des familles par France Victimes était prévu en mairie, selon un gendarme. C'est une annonce, pas une réalisation ; disponibilité actuelle non établie. Les indications judiciaires d'Occitanie Tribune divergent de la dépêche : ne pas les reprendre. Ne pas confondre avec France Victimes 16 (Soyaux).
- preuves : https://www.lagazettefrance.fr/article/herault-une-assistante-d-ecole-maternelle-ecrouee-pour-viols-et-agressions-sexuelles
- type : apport_documentaire
- regle : E3/E2/F
- action : [instruction 23/12] Preuve à consolider : la dépêche AFP est lue via un site de reprise ; retrouver l'original ou une reprise de presse identifiée avant toute matière (mesure annoncée, réalisation non établie). Non intégrée. · avant : Bloc « Acteur de terrain » rédigé comme annonce attribuée (data/fiches-enrichissements/FR-2026-0027.json, sny-maj-fiches case + enrichir), ou attendre la réponse de France Victimes 34 au message préparé par Dot, qui dirait l'aide réellement disponible.
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261205-01 · Refus de fiche réduit à un code ; incident technique présenté comme un refus
- emetteur : audit du référentiel éditorial, 05/12/2026
- recu_le : 2026-12-05
- objet : composant:scripts/proposer-premieres-fiches.mjs
- observation : « Première fiche non proposée » ne donnait que des codes (ETAT_CARTE_PERIME_OU_CONTREDIT…), avec une action fausse pour un écart d'état, et une seule alerte par affaire pour toujours. « Mise à jour de fiche non proposée » ne donnait que « BLOQUE ». « ERREUR DE GÉNÉRATION » arrivait dans le gabarit d'un refus.
- preuves : scripts/proposer-premieres-fiches.mjs ; scripts/proposer-mises-a-jour-fiches.mjs ; scripts/lib/prevenir.mjs
- type : erreur_technique
- regle : T4/F4
- action : [instruction 23/12] Aucun commit sur proposer-premieres-fiches.mjs depuis le 05/12. Lié à la cause racine des 404 (15 affaires sur la carte sans fiche servie) : voir docs/industrialisation/INSTRUCTION_REMONTEES_23_12.md. Correction de code décrite, non appliquée (hors périmètre de ce lot). · avant : Table unique scripts/lib/motifs.mjs (règle, classe, cause, correction) utilisée par les deux messages existants ; état lu dit (libellés fermés et média) ; incident technique nommé comme tel ; clé d'alerte incluant les codes. Aucune nouvelle notification.
- statut : en_correction
- resultat : Corrigé dans la PR du référentiel (QA : test-referentiel). À vérifier au premier message réel après fusion.
- mis_a_jour_le : 2026-12-23

### RM-20261205-02 · Vérification du site : cause devinée
- emetteur : audit du référentiel éditorial, 05/12/2026
- recu_le : 2026-12-05
- objet : composant:scripts/verifier-site.mjs
- observation : Tout écart après 12 essais était annoncé « Le build Cloudflare est peut-être en retard », y compris un site injoignable ou un contenu non conforme.
- preuves : scripts/verifier-site.mjs
- type : erreur_technique
- regle : T4
- action : [instruction 23/12] Aucun commit sur verifier-site.mjs depuis le 05/12 : correction toujours à livrer (PR ordinaire). Hors périmètre de ce lot (code). · avant : Motif choisi selon l'écart réel (injoignable/HTTP = échec externe ; sinon contenu différent, aucun « Publié »).
- statut : en_correction
- resultat : Corrigé dans la PR du référentiel. À vérifier au prochain écart réel.
- mis_a_jour_le : 2026-12-23

### RM-20261205-03 · Échecs Buffer sans classe ni action ; lien d'aide Buffer perdu
- emetteur : audit du référentiel éditorial, 05/12/2026
- recu_le : 2026-12-05
- objet : composant:scripts/lib/diffusion-sociale.mjs
- observation : Le motif Buffer réel passe (PR 187/190) mais sans classe ni action ; supportUrl est demandé (lib/buffer.mjs) puis abandonné (lib/diffusion-sociale.mjs) ; les exceptions techniques du relais (lib/relais-social.mjs) ne vont qu'au journal de la CI.
- preuves : scripts/lib/diffusion-sociale.mjs ; scripts/lib/diffusion-flux.mjs ; scripts/lib/relais-social.mjs ; scripts/lib/buffer.mjs
- type : echec_publication_externe
- regle : T4/S
- action : [instruction 23/12] Hors périmètre de ce lot (code) : renvoyée à l'audit de maintenance. Aucun correctif identifié depuis le 05/12. · avant : Ajouter « échec de publication externe — vérifier ou reconnecter le canal dans Buffer ; relance par la liste versionnée » aux trois gabarits existants, avec expliquer() de scripts/lib/motifs.mjs. Fichiers du relais social travaillés par une autre conversation : non modifiés ici, à reprendre par elle.
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261205-04 · Échec d'un workflow planifié sans message
- emetteur : audit du référentiel éditorial, 05/12/2026
- recu_le : 2026-12-05
- objet : composant:.github/workflows/sny-clics.yml
- observation : Seul sny-telegram.yml prévient en cas d'échec (étape if: failure() vers scripts/alerte-clic.mjs). sny-clics.yml exécute QA, publication et vérification toutes les 30 minutes sans alerte ; sny-cycle et sny-discovery ne laissent qu'un compteur en base.
- preuves : .github/workflows/sny-telegram.yml ; .github/workflows/sny-clics.yml ; scripts/garde-quotidien.mjs
- type : erreur_technique
- regle : T4/F4
- action : [instruction 23/12] Hors périmètre de ce lot (workflow) : renvoyée à l'audit de maintenance. Aucun correctif identifié depuis le 05/12. · avant : Réutiliser l'étape existante node scripts/alerte-clic.mjs dans sny-clics.yml (même message, déjà dédoublonné sur 6 h). Changement de workflow de production : PR dédiée, après fusion de celle-ci.
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261205-05 · Digest des éléments écartés (F6) inexistant
- emetteur : audit du référentiel éditorial, 05/12/2026
- recu_le : 2026-12-05
- objet : composant:scripts/maintenance-cycle.mjs
- observation : Le mandat du 01/12 propose un digest quotidien (18 h) des non-propositions, reports et incidents. Il n'existe pas : les non-propositions sociales (SILENCE) et celles de la maintenance (data/maintenance-funnel.json) n'atteignent jamais Adrien ; les classes « preuve insuffisante » et « règle trop restrictive » restent invisibles.
- preuves : scripts/lib/relais-social.mjs ; scripts/maintenance-cycle.mjs ; docs/industrialisation/RETABLISSEMENT_01_12.md
- type : decision_humaine_manquante
- regle : F6
- action : [instruction 23/12] Inchangé : arbitrage d'Adrien (digest des non-propositions). Renvoyée à l'audit de maintenance (maintenance soustractive). · avant : Arbitrage A5 (référentiel §7) : la valeur 18 h est une proposition opérationnelle, jamais décidée. En attendant, `node scripts/remontees.mjs etat` donne le point des remontées sans notification.
- statut : attente_arbitrage
- mis_a_jour_le : 2026-12-23

### RM-20261126-11 · Montpellier — soutiens de la mobilisation des parents
- emetteur : Dot, passe du 26/11/2026
- recu_le : 2026-11-26
- objet : FR-2026-0146
- observation : Le Métropolitain précise que la Ligue Féminine 34 et le syndicat FO Ville/Métropole ont soutenu la mobilisation de parents. Absent de la fiche.
- preuves : https://app.e-metropolitain.fr/meteo-herault/i/7426353/soupcons-dagressions-sexuelles-dans-une-ecole-maternelle-de-montpellier-le-directeur-mis-en-examen (Métropolitain, 20/11/2026, passage accessible)
- type : preuve_insuffisante
- regle : E2/F
- action : Entrée par scripts/remontees.mjs le 05/12 (transmission d'essai reprenant la passe de Dot du 26/11). Diagnostic E2 : la page de preuve renvoie HTTP 404 le 05/12 ; aucun passage lisible, donc rien d'utilisable. Réouvrir seulement sur une source lisible (article du Métropolitain retrouvé, ou autre média) ; ensuite bloc « Acteur de terrain » attribué, sans tirer de la mention un rôle dans l'affaire.
- statut : non_retenue
- resultat : Non retenue le 05/12 : preuve inaccessible (HTTP 404). Aucune modification de la fiche FR-2026-0146.
- mis_a_jour_le : 2026-12-05

### RM-20261215-01 · Vandrezanne — « Situation judiciaire » décrit l'enquête administrative de la Ville
- emetteur : Dot, passe du 10/12/2026 (rappel 14/12) ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0151
- observation : La fiche servie place sous « Situation judiciaire · Enquête » l'enquête administrative confiée à l'Inspection générale de la Ville. Selon le parquet cité par l'AFP et ICI le 08/12, l'enquête pénale suit un signalement du 25/09, d'abord confiée au commissariat, puis à la brigade de protection des mineurs en novembre. L'enquête de l'Inspection générale est une mesure administrative distincte (et distincte de la commission Garapon). Aucune mise en examen établie.
- preuves : https://www.ici.fr/ile-de-france/paris-75/paris/violences-dans-le-periscolaire-parisien-de-nouvelles-plaintes-dans-une-ecole-maternelle-du-13e-arrondissement-6315799 (ICI, 08/12/2026, lu en entier) ; https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/une-quinzaine-de-plaintes-deposees-dans-une-ecole-parisienne-pour-des-faits-de-violence-sexuelle-dans-le-cadre-du-periscolaire_8320071.html (franceinfo, 08/12/2026, lu en entier) ; https://sousnosyeux.org/affaires/fr-2026-0151/ (page servie)
- type : erreur_factuelle_editoriale
- regle : E3/E2
- action : [qualification automatique 2026-12-15] fiche : sny-maj-fiches case=FR-2026-0151 regenerer=true → GO Telegram ; si l’erreur a été diffusée : retrait social (diffuser-social) · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Reprise ciblée : sources ajoutées à data/fiches-sources-extra.json puis sny-maj-fiches case=FR-2026-0151 regenerer=true. Contrôle de la candidate : situation judiciaire = procédure du parquet ; enquête de la Ville en mesure institutionnelle ; aucun acquis perdu. Remplace la proposition antérieure 262e2a0845e4557b si elle est encore ouverte.
- statut : deja_integree
- resultat : Page servie relue le 23/12 : https://sousnosyeux.org/affaires/fr-2026-0151/ — « Situation judiciaire · Enquête » cite désormais le parquet de Paris (via ICI) sur l'enquête pénale ouverte après le signalement ; l'enquête administrative n'y figure plus comme situation judiciaire (révision 0151 du 19-20/12, PR 239/242).
- mis_a_jour_le : 2026-12-23

### RM-20261215-02 · Vandrezanne — périmètre : centre de loisirs Tolbiac et neuf agents sur deux structures
- emetteur : Dot, passes des 09 et 10/12/2026 ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0151
- observation : La fiche rapporte la suspension de neuf agents « de l'école Vandrezanne ». Selon le courrier de la direction des affaires scolaires du 07/12 lu par l'AFP, et selon ICI, les suspensions ou retraits couvrent les deux structures (école et centre de loisirs Tolbiac), sans ventilation. Tolbiac est un alias de la même procédure, pas une seconde affaire. Ne pas additionner agents, signalements et plaintes.
- preuves : https://www.ici.fr/ile-de-france/paris-75/paris/violences-dans-le-periscolaire-parisien-de-nouvelles-plaintes-dans-une-ecole-maternelle-du-13e-arrondissement-6315799 (ICI, 08/12/2026, lu en entier) ; https://www.rtl.fr/actu/justice-faits-divers/ca-nous-revolte-a-paris-la-colere-des-parents-apres-une-quinzaine-de-plaintes-pour-violences-sexuelles-dans-le-periscolaire-7900705137 (RTL, 08/12/2026, lu par Dot, non lu par SNY)
- type : erreur_factuelle_editoriale
- regle : E1/E2
- action : [qualification automatique 2026-12-15] fiche : sny-maj-fiches case=FR-2026-0151 regenerer=true → GO Telegram ; si l’erreur a été diffusée : retrait social (diffuser-social) · affaire publiée ; preuve nouvelle pour la fiche ; preuve non lue par l’émetteur : relecture SNY obligatoire avant tout usage (E2) · suggestion de l’émetteur : Même reprise ciblée que la remontée précédente (une seule régénération). Contrôle : « neuf agents sur les deux structures » ; Tolbiac nommé comme lieu de la même procédure.
- statut : deja_integree
- resultat : Page servie relue le 23/12 : https://sousnosyeux.org/affaires/fr-2026-0151/ — la suspension est rapportée pour des agents « employés à l'école Vandrezanne et au centre de loisirs Tolbiac » (ICI), sans ventilation.
- mis_a_jour_le : 2026-12-23

### RM-20261215-03 · Vandrezanne — commune sans arrondissement dans les données
- emetteur : audit SNY du 15/12/2026
- recu_le : 2026-12-15
- objet : FR-2026-0151
- observation : data/cases.json porte la commune « Paris » sans arrondissement. Le point de carte a été corrigé au 40 rue Vandrezanne (PR 219, commit 59978e1), mais l'affaire reste rangée « arrondissement non précisé » dans les vues par arrondissement et le hub Paris.
- preuves : https://www.ici.fr/ile-de-france/paris-75/paris/violences-dans-le-periscolaire-parisien-de-nouvelles-plaintes-dans-une-ecole-maternelle-du-13e-arrondissement-6315799 (ICI, 08/12/2026, lu en entier : 13e arrondissement) ; data/cases.json
- type : erreur_factuelle_editoriale
- regle : E1
- action : [qualification automatique 2026-12-15] fiche : sny-maj-fiches case=FR-2026-0151 regenerer=true → GO Telegram ; si l’erreur a été diffusée : retrait social (diffuser-social) · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Donnée en base : commune « Paris 13e » par migration supabase/migrations/NNN_*.sql et workflow sny-correction-donnees (confirmation GO-NNN). Aucun effet sur l'état judiciaire.
- statut : deja_integree
- resultat : data/cases.json porte « Paris 13e » ; https://sousnosyeux.org/territoires/paris/ range l'affaire en « Paris 13e » (page relue le 23/12).
- mis_a_jour_le : 2026-12-23

### RM-20261215-04 · Lamarck — commune sans arrondissement dans les données
- emetteur : audit SNY du 15/12/2026
- recu_le : 2026-12-15
- objet : FR-2026-0153
- observation : data/cases.json porte la commune « Paris » sans arrondissement ; le point de carte a été corrigé (PR 219). La fiche elle-même situe l'école dans le 18e arrondissement.
- preuves : https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/deux-agents-du-periscolaire-ont-ete-suspendus-pour-suspicion-de-violences-sexuelles-dans-une-ecole-parisienne-la-mairie-evoque-des-faits-d-une-extreme-gravite_8323341.html (franceinfo, 10/12/2026, lu en entier) ; https://sousnosyeux.org/affaires/fr-2026-0153/ (page servie)
- type : erreur_factuelle_editoriale
- regle : E1
- action : [qualification automatique 2026-12-15] fiche : sny-maj-fiches case=FR-2026-0153 regenerer=true → GO Telegram ; si l’erreur a été diffusée : retrait social (diffuser-social) · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Même migration que FR-2026-0151 (commune « Paris 18e »), confirmation GO-NNN.
- statut : deja_integree
- resultat : data/cases.json porte « Paris 18e » ; https://sousnosyeux.org/territoires/paris/ range l'affaire en « Paris 18e » (page relue le 23/12).
- mis_a_jour_le : 2026-12-23

### RM-20261215-05 · Lamarck — confirmation nominative du parquet à vérifier ; état sans source
- emetteur : Dot, réserve du 14/12/2026 ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0153
- observation : La fiche écrit « selon le parquet de Paris, la brigade de protection des mineurs enquête … à l'école maternelle Lamarck ». La déclaration du parquet du 11/12 reprise par BFMTV vise « une école maternelle du 18e » ; le rapprochement avec Lamarck est plausible mais fait par les médias. Par ailleurs l'état « enquête » de data/cases.json n'a aucune source attachée. Arbitrer aussi la mention « 1 enfant » face aux déclarations du collectif.
- preuves : https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/deux-agents-du-periscolaire-ont-ete-suspendus-pour-suspicion-de-violences-sexuelles-dans-une-ecole-parisienne-la-mairie-evoque-des-faits-d-une-extreme-gravite_8323341.html (franceinfo, 10/12/2026, lu en entier) ; https://sousnosyeux.org/affaires/fr-2026-0153/ (page servie)
- type : preuve_insuffisante
- regle : E2/E3
- action : [qualification automatique 2026-12-15] Maintenance : revue de la preuve (E2) ; HOLD de surface (data/publication-holds.json) si l’information servie est en cause · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Relire la source originale de la déclaration du parquet (E2). Si le parquet ne nomme pas l'école : reprise ciblée (sny-maj-fiches case=FR-2026-0153) avec l'attribution « selon BFMTV, qui rapproche… ». Source d'état à attacher par migration GO-NNN. Aucun changement d'état.
- statut : deja_integree
- resultat : Page servie relue le 23/12 : https://sousnosyeux.org/affaires/fr-2026-0153/ — l'en-tête attribue au parquet de Paris (via BFMTV, 11/12) une enquête « dans une école maternelle du 18e arrondissement », sans lui attribuer le nom de l'école ; l'état « Enquête » est daté et sourcé.
- mis_a_jour_le : 2026-12-23

### RM-20261215-06 · Saint-Dominique — sommation du 13/11 et plainte seulement annoncée
- emetteur : Dot, complément du 14/12/2026 ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0005
- observation : La fiche servie ne mentionne ni la sommation interpellative adressée le 13/11 par une famille pour obtenir les plannings des animateurs, ni la plainte pour entrave annoncée par son avocate (intention, aucun dépôt établi). La Ville répond avoir transmis aux enquêteurs l'ensemble des éléments demandés. Ne pas confondre avec la procédure visant les faits signalés dans l'école.
- preuves : https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/periscolaire-a-paris-une-famille-de-l-ecole-saint-dominique-somme-la-mairie-de-fournir-les-plannings-des-animateurs_8282189.html (franceinfo/AFP, 14/11/2026, lu en entier)
- type : apport_documentaire
- regle : E4/E3
- action : [instruction 23/12] Absent de la page servie le 23/12. La dépêche franceinfo/AFP du 14/11 (lue le 23/12 : sommation interpellative, plainte seulement annoncée) est déjà dans data/fiches-sources-extra.json. GO : dispatch sny-maj-fiches case=FR-2026-0005 regenerer=true, puis GO Telegram. Ne pas présenter la plainte comme déposée. · avant : [qualification automatique 2026-12-15] fiche : matière data/fiches-enrichissements/FR-2026-0005.json puis sny-maj-fiches case={id} (enrichir) → GO Telegram · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Reprise ciblée : source…
- statut : en_correction
- mis_a_jour_le : 2026-12-23

### RM-20261215-07 · Saint-Dominique — inspection générale : saisie, rapport et restitution réalisés
- emetteur : Dot, complément du 14/12/2026 ; passage du Monde transmis par Adrien le 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0005
- observation : La fiche présente l'inspection comme « annoncée » (événement du 06/11). Le Monde du 12/12 rapporte qu'elle a été saisie le 30 janvier, que son rapport a été terminé en septembre et présenté début novembre ; franceinfo du 14/11 confirme une présentation aux parents début novembre. Passage du Monde consulté par ChatGPT et transmis par Adrien, non lu directement par SNY.
- preuves : https://www.lemonde.fr/societe/article/2026/12/12/pourquoi-la-ville-de-paris-n-en-finit-pas-avec-le-scandale-des-violences-dans-le-periscolaire_6821114_3224.html (Le Monde, 12/12/2026, passage accessible, transmis) ; https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/periscolaire-a-paris-une-famille-de-l-ecole-saint-dominique-somme-la-mairie-de-fournir-les-plannings-des-animateurs_8282189.html (franceinfo, 14/11/2026, lu en entier)
- type : fiche_perimee
- regle : E4/E2
- action : [instruction 23/12] Rattachée à la même reprise que RM-20261215-06 (franceinfo 14/11 : présentation aux parents début novembre). Le passage du Monde (12/12) n'est pas lu par SNY et l'article est payant : il n'est pas cité. Inspection toujours « annoncée » sur la page servie le 23/12. · avant : [qualification automatique 2026-12-15] fiche : URL ajoutée à data/fiches-sources-extra.json puis sny-maj-fiches case=FR-2026-0005 regenerer=true → GO Telegram · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Même reprise ciblée que la remontée précédente. Requalifier l'ann…
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261215-08 · Boulard — interpellation de parents du 7 juillet et réponse de la CASPE
- emetteur : Dot, complément du 14/12/2026
- recu_le : 2026-12-15
- objet : FR-2026-0008
- observation : Selon Dot, Le Monde du 12/12 rapporte une interpellation de parents le 7 juillet au sujet des écoles Sarrette et Boulard sur le badge et la visibilité de l'affichage, et une réponse de la CASPE deux jours plus tard. Absent de la fiche. C'est un retour sur l'application des mesures, pas un fait de la procédure ; ne pas attribuer à Boulard la suspension de décembre à Sarrette.
- preuves : https://www.lemonde.fr/societe/article/2026/12/12/pourquoi-la-ville-de-paris-n-en-finit-pas-avec-le-scandale-des-violences-dans-le-periscolaire_6821114_3224.html (Le Monde, 12/12/2026, passage lu par Dot, non lu par SNY)
- type : preuve_insuffisante
- regle : E2/E1
- action : [qualification automatique 2026-12-15] Maintenance : revue de la preuve (E2) ; HOLD de surface (data/publication-holds.json) si l’information servie est en cause · affaire publiée ; preuve nouvelle pour la fiche ; preuve non lue par l’émetteur : relecture SNY obligatoire avant tout usage (E2) · suggestion de l’émetteur : Lecture du passage par Adrien (périmètre exact des propos). Ensuite seulement : étape d'acteur via data/fiches-enrichissements/FR-2026-0008.json et sny-maj-fiches, ou retour transversal au hub Paris. Aucune nouvelle affaire.
- statut : non_retenue
- resultat : Preuve insuffisante (instruction du 23/12) : passage du Monde (12/12), article payant, lu par Dot seulement ; règle de vérifiabilité publique. Réouvrable sur une source en accès libre.
- mis_a_jour_le : 2026-12-23

### RM-20261215-09 · Grands Champs — second dossier (directeur du périscolaire, 25/09) à qualifier comme affaire sœur
- emetteur : audit SNY du 15/12/2026
- recu_le : 2026-12-15
- objet : FR-2026-0003
- observation : Le Parisien du 25/09 rapporte l'interpellation d'un directeur du périscolaire de l'école Grands Champs. Le rôle diffère de celui de FR-2026-0003 : par la règle de dédoublonnage (établissement + commune + rôle), ce serait une affaire distincte, pas une mise à jour de 0003. Absent des fichiers versionnés ; état de la file Discovery inconnu.
- preuves : https://www.leparisien.fr/paris-75/paris-75020/paris-soupconne-de-violences-sexuelles-le-directeur-du-periscolaire-dune-ecole-interpelle-devant-parents-et-enfants-25-09-2026-P6L3G7CRURADVFHDMLALWVEPBI.php (Le Parisien, 25/09/2026, non lu : index seulement)
- type : apport_documentaire
- regle : E1
- action : [qualification automatique 2026-12-15] circuit à déterminer · affaire publiée ; preuve nouvelle pour la fiche ; preuve non lue par l’émetteur : relecture SNY obligatoire avant tout usage (E2) · suggestion de l’émetteur : Discovery : vérifier dans la file (signaux et propositions de nouvelles affaires) par alias « Grands Champs », « 20e », « directeur du périscolaire ». Si absente, lecture manuelle puis passage en revue Discovery (affaire sœur). Ne jamais fusionner avec 0003 ni créer de fiche directement.
- statut : non_retenue
- resultat : Hors périmètre de la Maintenance (instruction du 23/12) : rôle différent (directeur du périscolaire), donc affaire distincte de FR-2026-0003 par la règle de dédoublonnage ; relève de la Discovery. Preuve non lue (Le Parisien, index seulement). Page https://sousnosyeux.org/affaires/fr-2026-0003/ inchangée.
- mis_a_jour_le : 2026-12-23

### RM-20261215-10 · Sarrette, Gutenberg, Alleray — trois pistes parisiennes hors carte
- emetteur : Dot, passes des 11 et 14/12/2026 ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : hub:paris-11e
- observation : Trois pistes absentes des fichiers versionnés : Sarrette (14e, suspension rapportée le 03/12 ; la mairie distingue deux maternelles Sarrette, ne pas deviner laquelle) ; Gutenberg (15e, selon Le Monde une enquête lancée en novembre pour des faits signalés en mai, nature et établissement exact à confirmer) ; Alleray (15e, maternelle, signalement fin septembre, franceinfo du 19/10 lu). Ne pas fusionner Sarrette avec Boulard.
- preuves : https://www.leparisien.fr/paris-75/il-y-aura-toujours-des-signalements-limpuissance-de-la-ville-de-paris-apres-un-nouveau-scandale-a-lecole-sarrette-10-12-2026-K6WZKEJABFB6JMMWL6CBMIXNIQ.php (Le Parisien, 10/12/2026, passage accessible lu par Dot) ; https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/info-radio-france-des-violences-sexuelles-signalees-dans-le-periscolaire-d-une-maternelle-du-15e-arrondissement-apres-une-premiere-alerte-en-septembre_8243788.html (franceinfo, 19/10/2026, lu en entier) ; https://www.lemonde.fr/societe/article/2026/12/12/pourquoi-la-ville-de-paris-n-en-finit-pas-avec-le-scandale-des-violences-dans-le-periscolaire_6821114_3224.html (Le Monde, passage transmis)
- type : apport_documentaire
- regle : E1
- action : [qualification automatique 2026-12-15] Hub : node scripts/preparer-hub.mjs paris-11e --maj → GO Telegram · — · suggestion de l’émetteur : Discovery, une piste à la fois : vérifier la file par alias (Sarrette, rue Sarrette, Gutenberg, Alleray, arrondissement) avant toute nouvelle recherche ; sinon revue Discovery. Aucune fiche créée directement ; destination hub Paris seulement après publication d'une affaire.
- statut : non_retenue
- resultat : Hors périmètre de la Maintenance (instruction du 23/12) : trois pistes d'affaires nouvelles, à instruire par la Discovery ; établissements exacts non établis (deux maternelles Sarrette). Aucune entrée en base dans ce lot.
- mis_a_jour_le : 2026-12-23

### RM-20261215-11 · Paris — plan sanitaires : ligne budgétaire 2027 (projet)
- emetteur : Dot, passe du 13/12/2026
- recu_le : 2026-12-15
- objet : hub:paris-11e
- observation : Le projet de budget primitif 2027 (annexe investissements, p. 43) prévoit 10 M€ en autorisations de programme pour le « Plan sanitaires » des affaires scolaires, soumis au Conseil de Paris des 15–18/12. Le dossier périscolaire relu cite le plan d'avril, pas cette ligne. Projet, pas dépense constatée ; distinct du budget d'emplois ; pas une enveloppe du seul 11e.
- preuves : https://cdn.paris.fr/paris/2026/12/10/20261209_budget_primitif_2027_ville_de_paris_investissements_localises-vXi2.PDF (Ville de Paris, 09/12/2026, p. 43, lu par Dot, non lu par SNY)
- type : apport_documentaire
- regle : E2/E4
- action : [instruction 23/12] Preuve à relire : PDF du budget primitif 2027 (p. 43) lu par Dot seulement ; ligne en projet, soumise au Conseil de Paris des 15–18/12, vote non vérifié. Intégration à la page Paris proposée après relecture et vote constaté ; absent de la page servie le 23/12. · avant : [qualification automatique 2026-12-15] Hub : node scripts/preparer-hub.mjs paris-11e --maj → GO Telegram · preuve non lue par l’émetteur : relecture SNY obligatoire avant tout usage (E2) · suggestion de l’émetteur : Complément de Hub (dossier_editorial.reponses, référentiel unique lu par le hub Paris) : pr…
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261218-01 · QA — régressions introduites directement sur main non détectées (constats invisibles, échec hérité attribué à une PR)
- emetteur : réception de la PR 218, 18/12/2026
- recu_le : 2026-12-18
- objet : composant:scripts/qa/run-all.mjs
- observation : Le 17/12, la CI de la PR 218 (pages éditoriales, sans lien avec le social) est rouge : test-format-abonnement échoue parce qu'une mise à jour de fiche validée sur main (FR-2026-0154, e722bfb9) a ajouté une source. main porte l'échec seul ; aucune QA ne tourne sur les commits du bot. sny-clics a bien fermé la porte sociale et alerté, mais sans dire quel commit ni que les PR ouvertes hériteraient de l'échec. Plus grave : cinq constats du banc social (non bloquant, T3) sont rouges depuis le 10/12 (3b088d8b, régression du composeur X) sans que personne ne les voie : un constat non bloquant n'est lu par aucun circuit.
- preuves : https://github.com/06adretn11/sousnosyeux/actions/runs/50083966256 (CI qa de la PR 218, 17/12, lu en entier) ; https://github.com/06adretn11/sousnosyeux/actions/runs/50266862016 (sny-clics du 18/12 : QA_SOCIAL_FAILED, alerte envoyée, lu en entier) ; https://github.com/06adretn11/sousnosyeux/pull/224 (correctif et analyse)
- type : erreur_technique
- regle : T4
- action : Échecs corrigés par la PR 224 (fusionnée le 18/12). GO d'Adrien du 18/12 sur les trois orientations, mises en œuvre par la PR 225 sans nouveau workflow : (1) constats du banc joints à l'alerte existante, jamais répétés sans constat nouveau ; (2) commits possibles situés : suspect principal, hypothèses ou cause indéterminée ; « établi » réservé à une reproduction avant/après (lecture GitHub, aucune base, pas de bisection) ; (3) sny-qa-pr dit « hérité de main » en cas d'échec. Banc maintenu non bloquant. Vérifier en production au premier constat réel.
- statut : deja_integree
- resultat : Correctif sur main : commits 6782d315 (régressions de main rendues visibles, GO du 18/12) et 299e2998 (attribution sur quatre niveaux). Comportement en CI non revérifié dans ce lot.
- mis_a_jour_le : 2026-12-23

### RM-20261218-02 · QA — distinguer tests fonctionnels sur données stables et contrôles de conformité sur le corpus réel
- emetteur : arbitrage d'Adrien sur RM-20261218-01, 18/12/2026
- recu_le : 2026-12-18
- objet : composant:scripts/qa/test-format-abonnement.mjs
- observation : Des tests fonctionnels du moteur social lisent le corpus réel (data/hub-matiere, data/cases.json). test-format-abonnement, bloquant, a échoué le 17/12 parce qu'une mise à jour de fiche validée (FR-2026-0154) a ajouté une source : le moteur n'avait pas changé. Le banc pilote mêle de même des assertions de comportement et des constats sur les fiches réelles. Un test fonctionnel doit porter sur des fixtures figées (il juge le code) ; un contrôle de conformité sur le corpus réel juge les données, dont la correction relève d'une décision humaine.
- preuves : https://github.com/06adretn11/sousnosyeux/commit/e722bfb9 (mise à jour de FR-2026-0154 du 17/12) ; https://github.com/06adretn11/sousnosyeux/pull/224 (échec n° 1 : test obsolète, réaligné sur la règle)
- type : regle_restrictive_ou_ambigue
- regle : T4
- action : [instruction 23/12] Hors périmètre de ce lot (code QA) : renvoyée à l'audit de maintenance. Pas de commit dédié identifié depuis le 18/12. · avant : Besoin inscrit, non développé. À instruire : inventaire des tests qui lisent le corpus réel, puis pour chacun fixture figée (fonctionnel, bloquant) ou contrôle de conformité (constat, non bloquant). Aucun test désactivé ni affaibli. PR dédiée après GO d'Adrien.
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261218-03 · Aqueduc — X du signalement « du 14 octobre » sans année (2025), lisible comme 2026
- emetteur : réception de la PR 224 (S11), 18/12/2026
- recu_le : 2026-12-18
- objet : FR-2026-0002
- observation : La fiche approuvée écrit « un signalement de parents […] a été fait le 14 octobre » (faits et un passage du déroulé), sans année ; un autre passage précise « 14 octobre 2025 ». Le X court composé depuis ce passage (banc S11, conforme depuis le 10/12) reprend « a été fait le 14 octobre (selon Le Figaro) » : publié en décembre 2026, il se lit comme 2026. La fonction (« un enseignant ») distingue bien cette procédure de celle des animateurs, sans élément identifiant au-delà de ce que la fiche publie déjà.
- preuves : https://www.lefigaro.fr/faits-divers/soupcons-de-violences-sexuelles-trois-enseignants-de-maternelle-a-paris-suspendus-20251107 (Le Figaro, 07/11/2025, source du passage)
- type : erreur_factuelle_editoriale
- regle : E3
- action : GO d'Adrien (18/12) : clé `corrections` du circuit d'enrichissement (lib/corrections-ciblees.mjs). Matière data/fiches-enrichissements/FR-2026-0002.json : « 14 octobre » → « 14 octobre 2025 » (faits, deroule[0].texte). Figaro lu le 18/12 (07/11/2025). « 16 octobre » (deroule[2], situation.suite) signalé, non corrigé. Après fusion : dispatch « enrichir », proposition Telegram, GO d'Adrien.
- resultat : CAPACITÉ LIVRÉE, vérifiée en production le 19/12 : PR 227 (5ed8b2da) + PR 228 (033bd735, message Telegram) ; proposition 3e4be5a4 reçue sans doublon, approuvée, promue en 98f3665f. Deux valeurs changées seulement (faits, deroule[0].texte → « 14 octobre 2025 »), empreinte ab9ef095d6882e3c → fc6efbc379ad53d5 ; https://sousnosyeux.org/affaires/fr-2026-0002/ corrigée ; état judiciaire inchangé (enquête) ; X recomposé avec 2025, rien envoyé ; rejeu sans proposition. AMBIGUÏTÉ RÉSIDUELLE non corrigée (arbitrage du 18/12, sans PR dédiée) : « 16 octobre » sans année (deroule[2], situation.suite), toujours servi. Règle intérimaire maintenue. Limite Telegram : RM-20261219-01.
- statut : verifiee
- mis_a_jour_le : 2026-12-19

### RM-20261219-01 · Telegram — proposition valide bloquée par la limite de 4096 caractères
- emetteur : premier cas de recette de RM-20261218-03 (FR-2026-0002), 18-19/12/2026
- recu_le : 2026-12-19
- objet : composant:scripts/lib/discovery-messages.mjs
- observation : La proposition 3e4be5a4 (correction ciblée FR-2026-0002) a été créée puis refusée par Telegram (« message is too long », 4 251 caractères) et retentée sans succès à chaque passage de sny-clics jusqu'à la PR 228. La PR 228 fait tenir le cas réel (3 800 caractères) : justification et source communes dites une fois, passages raccourcis par paliers avec « … » visible, modification exacte, justification et source jamais raccourcies. Limite résiduelle : plusieurs corrections aux justifications DISTINCTES et longues (ex. 2 × 500 caractères), ou une mise à jour dont les autres blocs sont déjà au plancher, peuvent encore dépasser 4096 caractères. Le refus est visible (« rien envoyé », journal du run) et retenté à chaque passage ; la proposition reste alors bloquée sans limite de temps, sans troncature silencieuse.
- preuves : https://github.com/06adretn11/sousnosyeux/actions/runs/50391382597 (refus du 18/12) ; https://github.com/06adretn11/sousnosyeux/pull/228 (correctif, fusionné en 033bd735)
- type : erreur_technique
- regle : F2/F4
- action : Besoin inscrit, non développé (arbitrage d'Adrien, 19/12). Cible à terme : aucune proposition valide ne reste indéfiniment bloquée pour une contrainte de mise en forme Telegram. Piste de repli à instruire : notification synthétique renvoyant vers l'aperçu complet de CETTE version (empreinte), sous réserve de préserver la qualité de la validation humaine (ce qui change, avant/après et justification restent consultables en entier avant le GO). PR dédiée seulement après GO d'Adrien.
- statut : deja_integree
- resultat : Correctifs sur main : 287f9cb9 (PR 228, correction ciblée sous la limite) puis 2ed5d36e (PR 242 : message de mise à jour jamais refusé pour longueur, retraits comptés). Instruit le 23/12.
- mis_a_jour_le : 2026-12-23

### RM-20261220-01 · Fiches — bloc Suite (lignes « mesure ») désaligné de la chronologie sur 22 fiches approuvées
- emetteur : agent SNY — contrôle de non-régression de la PR 241 (20/12/2026)
- recu_le : 2026-12-20
- objet : composant:scripts/lib/enrichissement.mjs
- observation : Sur 61 fiches approuvées avec un bloc Suite, 22 ont des lignes « Mesure institutionnelle / Mesure annoncée » différentes de ce que donne leur chronologie (lignesMesures, même règle que le composeur). 6 lignes sont PÉRIMÉES (texte absent de la chronologie approuvée) : POC-10 (Le Parisien 10/03, France Inter), FR-2026-0002 (Le Monde, réunion du 16 octobre), FR-2026-0005 (communication municipale, suspension), FR-2026-0144 (ICI, familles prévenues le 5 novembre), FR-2026-0146 (actu.fr, DASEN), FR-2026-0149 (parquet, suspension). Les 16 autres ne diffèrent que par la sélection ou l'ordre (ajouts d'étapes après approbation non répercutés), dont FR-2026-0024, d'abord comptée périmée puis reclassée : sa ligne, rédigée à la main, réunit deux étapes réelles. Cause : seule la révision rédigée recalcule le bloc Suite depuis la PR 241 ; les ajouts d'étapes, corrections ciblées et approbations antérieures ne le font pas.
- preuves : https://github.com/06adretn11/sousnosyeux/pull/241 (correctif limité aux révisions) ; contrôle local sur data/hub-matiere/isoles.json de main 657f6545 (20/12/2026)
- type : erreur_technique
- regle : T4
- action : [instruction 23/12] Correctif partiel sur main (be07b4ff, PR 241) : bloc Suite recalculé après une révision seulement. Les fiches approuvées avant restent désalignées tant qu'elles ne sont pas révisées ; FR-2026-0061 est couverte par la matière de ce lot. Le reste est renvoyé à l'audit de maintenance. · avant : [qualification automatique 2026-12-20] PR corrective + scénario au banc (scripts/qa/test-banc-reference.mjs) · — · suggestion de l’émetteur : Backlog de maintenance, hors périmètre de la livraison 0151/0153 (arbitrage d'Adrien, 20/12). Piste : recalculer les lignes « mesure » à chaque…
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261216-01 · Saint-Genès — détention provisoire au présent en tête de fiche après la condamnation
- emetteur : Dot, passe du 16/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-16
- objet : FR-2026-0061
- observation : La page servie le 23/12 affiche la condamnation du 10/12 et « Appel annoncé », mais garde en tête, classée « Mesure institutionnelle », la phrase « selon Sud Ouest, le mis en examen est toujours en détention provisoire malgré plusieurs demandes de remise en liberté » (article d'avril 2025), au présent. La même phrase figure aussi en « Mesure de l'État ». Après la décision du 10/12, cette ligne relève de l'historique judiciaire daté, pas de la situation actuelle ; elle laisse lire un statut de « mis en examen » dépassé.
- preuves : https://www.sudradio.fr/societe/viols-dans-une-ecole-catholique-lex-instituteur-condamne-a-20-ans-de-reclusion (Sud Radio, 10/12/2026, lu en entier par Dot) ; https://sousnosyeux.org/affaires/fr-2026-0061/ (page servie relue le 23/12)
- type : fiche_perimee
- regle : E3
- action : [instruction 23/12] Matière data/fiches-enrichissements/FR-2026-0061.json (révision : retrait des étapes 15 et 28, détention au présent antérieure au jugement), validée en plan : d92edd38f09a6d49 → 52214d7537c30400 ; bloc Suite recalculé. GO : fusion de la PR, puis dispatch sny-maj-fiches case=FR-2026-0061 enrichir, puis GO Telegram. · avant : [qualification automatique 2026-12-23] fiche : URL ajoutée à data/fiches-sources-extra.json puis sny-maj-fiches case=FR-2026-0061 regenerer=true → GO Telegram · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Retirer la lig…
- statut : en_correction
- mis_a_jour_le : 2026-12-23

### RM-20261218-04 · Soyaux — audience du 8 décembre toujours annoncée au futur, en triple
- emetteur : Dot, passe du 18/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-18
- objet : FR-2026-0137
- observation : La page servie le 23/12 affiche en tête « Évolution rapportée : selon ici, une audience est annoncée pour le 8 décembre afin d'étudier l'appel du parquet », et trois entrées de chronologie datées du 8/12 répètent la même annonce issue d'ici (2/12), dont deux au futur (« aura lieu », « doit se tenir »). Quinze jours après la date, ni la tenue ni l'issue ne sont documentées. Angers Info (3/12) distingue l'audience annoncée sur l'appel du parquet du rejet de la demande en urgence de suspendre la remise en liberté.
- preuves : https://my-angers.info/12/03/soyaux-linstituteur-soupconne-dagressions-sexuelles-remis-en-liberte/203344 (Angers Info, 03/12/2026, passage lu par Dot) ; https://sousnosyeux.org/affaires/fr-2026-0137/ (page servie relue le 23/12)
- type : fiche_perimee
- regle : E3
- action : [instruction 23/12] Matière FR-2026-0137.json (révision : 3 étapes du 8/12 → 1 au passé, issue non rapportée), validée en plan 55a7f154f8e2dd0b → 75f42d80ebc920a3. Issue de l'appel non trouvée en source primaire (ici 16/12 relu). Limite : la ligne « Évolution rapportée » de l'en-tête n'est pas recalculée par une révision. GO : fusion PR, dispatch enrichir, GO Telegram. · avant : [qualification automatique 2026-12-23] fiche : URL ajoutée à data/fiches-sources-extra.json puis sny-maj-fiches case=FR-2026-0137 regenerer=true → GO Telegram · affaire publiée ; preuve nouvelle pour la fiche · sugge…
- statut : en_correction
- mis_a_jour_le : 2026-12-23

### RM-20261216-02 · Étuz — en-tête « Enquête / Issue à documenter » alors que le volet violences est clôturé
- emetteur : Dot, passe du 16/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-16
- objet : FR-2026-0155
- observation : La page servie le 23/12 affiche en tête « Enquête » puis « Issue de la procédure à documenter ». La même fiche date pourtant la clôture de la procédure de 2025 pour violences au 28/01/2026, après paiement d'une contribution citoyenne (L'Est Républicain citant le parquet de Vesoul). L'enquête en cours porte sur la recherche des causes du décès, distincte ; le parquet indique qu'aucun lien n'est établi à ce stade. La carte affiche « Plainte – agression sexuelle ». Les deux procédures sont mêlées dans l'en-tête.
- preuves : https://www.estrepublicain.fr/faits-divers-justice/2026/12/15/mort-d-un-animateur-au-periscolaire-d-etuz-des-investigations-en-cours (L'Est Républicain, 15/12/2026, lu en entier par Dot) ; https://sousnosyeux.org/affaires/fr-2026-0155/ (page servie relue le 23/12)
- type : erreur_factuelle_editoriale
- regle : E3/E1
- action : [arbitrage 26/12] Matière etat du 23/12 abandonnée (elle aurait affiché « relaxe / non-lieu / classement »). Nouvelle matière FR-2026-0155 limitée aux inconnues (plan 1173e8ce → 4694b495) : deux procédures distinctes, la clôture du 28/01 par contribution citoyenne (alternative aux poursuites) et l'enquête sur les causes de la mort. Carte : la valeur servie « relaxe / non-lieu / classement » (« Classé / Relaxé ») est trompeuse ; aucune valeur exacte n'existe dans l'enum ; changement de code à arbitrer (docs/industrialisation/ARBITRAGES_26_12.md §1).
- statut : en_correction
- mis_a_jour_le : 2026-12-26

### RM-20261130-01 · Tarnos — avenant n° 1 voté le 10/11 : délibération officielle lisible (lève le blocage de RM-20261123-02)
- emetteur : Dot, passe du 30/11/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-11-30
- objet : FR-2026-0115
- observation : La page servie le 23/12 dit encore que l'avenant « sera soumis au vote du prochain Conseil municipal » (Sud Ouest, 24/09). La délibération officielle 2026-11-164, pages 1 à 3, établit le vote du 10/11/2026 (26 pour, 0 contre, 6 abstentions) et l'autorisation de signer l'avenant n° 1. Elle énonce des objectifs (encadrement et sécurité, information et signalement, communication, contrôle de la délégation) et renvoie à une annexe absente du PDF. Même sujet que RM-20261123-02 (bloquée faute de source lisible) : cette pièce lève ce blocage. Les dispositions détaillées évoquées par Dot le 29/11 (formation annuelle, bilan annuel des signalements, contrôles inopinés) ne sont PAS établies par ce texte (erratum Dot du 30/11).
- preuves : https://www.ville-tarnos.fr/wp-content/uploads/2026/11/06-Delegation-de-Service-Public-relative-a-la-gestion-et-a-lexploitation-de-laccueil-de-loisirs-sans-hebergement-%E2%80%93-Adoption-de-lavenant-n%C2%B01.pdf (Ville de Tarnos, délibération du 10/11/2026, p. 1–3 lues par Dot) ; https://sousnosyeux.org/affaires/fr-2026-0115/ (page servie relue le 23/12)
- type : fiche_perimee
- regle : E2/E3
- action : [arbitrage 26/12] PV du conseil du 10/11 (texte, ville-tarnos.fr/wp-content/uploads/2026/12/03-Proces-Verbal-10-11-2026.pdf, point 2026-11-164, p. 14-24) lu : avenant n° 1 approuvé (26 pour, 6 abstentions), maire autorisé à signer. Matière data/fiches-enrichissements/FR-2026-0115.json : retire « sera soumis au vote », ajoute le vote ; signature et application non affirmées. Plan 05f44d68 → d362869b. GO : sny-maj-fiches case=FR-2026-0115 enrichir=true puis clic Telegram. · avant : [instruction 23/12] Bloquée : la délibération 2026-11-164 est un PDF scanné (3 pages sans texte) — illisible par …
- statut : en_correction
- mis_a_jour_le : 2026-12-26

### RM-20261223-01 · La Bourboule — décision du 16/12 sans juridiction ni peine dans la synthèse
- emetteur : Dot, passe du 23/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-23
- objet : FR-2026-0157
- observation : La page servie le 23/12 résume la décision par « Selon 20 Minutes, une condamnation est rapportée », placée sous l'information datée du 18/12, sans juridiction, date ni peine. La Dépêche (16/12) et l'AFP reprise par TF1 Info (16/12) rapportent la décision du tribunal correctionnel de Toulouse du 16/12 : dix-huit mois d'emprisonnement. La fiche cite déjà La Dépêche du 16/12 pour l'audience. Aucun recours ni caractère définitif documenté.
- preuves : https://www.tf1info.fr/justice-faits-divers/toulouse-un-directeur-de-colonie-de-vacances-condamne-pour-agression-sexuelle-sur-un-enfant-de-5-ans-2483084.html (TF1 Info/AFP, 16/12/2026, lu par Dot) ; https://www.ladepeche.fr/2026/12/16/on-ne-ma-jamais-dit-que-ce-netait-pas-autorise-a-toulouse-le-directeur-de-colonie-condamne-a-18-mois-de-prison-pour-lagression-sexuelle-dun-enfant-de-5-ans-13707132.php (La Dépêche, 16/12/2026, lu par Dot) ; https://sousnosyeux.org/affaires/fr-2026-0157/ (page servie relue le 23/12)
- type : apport_documentaire
- regle : E2/E3
- action : [instruction 23/12] CORRECTION de la remontée : la peine est de 18 mois d'emprisonnement AVEC SURSIS (La Dépêche 16/12, déjà citée, relue le 23/12 ; TF1 Info idem). Matière FR-2026-0157.json : etat + étape datée du 16/12 (tribunal correctionnel de Toulouse, sursis, soins, FIJAIS), validée en plan 631c7fb6b680a5af → 2e22b574e4780818. GO : fusion PR, dispatch enrichir, GO Telegram. · avant : [qualification automatique 2026-12-23] fiche : matière data/fiches-enrichissements/FR-2026-0157.json puis sny-maj-fiches case={id} (enrichir) → GO Telegram · affaire publiée ; preuve nouvelle pour la fiche…
- statut : en_correction
- mis_a_jour_le : 2026-12-23

### RM-20261220-02 · Paris — puce du 17/12 : l'échéance 2028 attachée à l'information des parents
- emetteur : Dot, passe du 20/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-20
- objet : page:paris
- observation : Dans « Depuis la dernière mise à jour », la puce du 17/12 énumère le contrôle des antécédents puis « l'information des parents sur l'identité et la fonction des intervenants du périscolaire », et conclut « Application par décret, au plus tard le 1er septembre 2028 ». Dans le texte adopté, l'échéance du 1/09/2028 relève de l'article 13 (contrôles) ; l'information des titulaires de l'autorité parentale relève de l'article 47, distinct, sans date d'application publiée. L'article 47 vise certains accueils organisés par ou pour une collectivité le mercredi ou pendant les vacances, pas « les intervenants du périscolaire » en général. La chronologie plus bas de la même page réserve déjà 2028 aux contrôles : incohérence interne.
- preuves : https://www.senat.fr/petite-loi-ameli/2026-2027/234.html (Sénat, texte adopté, art. 13 et 47 lus par Dot) ; https://sousnosyeux.org/territoires/paris/ (page servie relue le 23/12)
- type : erreur_factuelle_editoriale
- regle : E2
- action : [instruction 23/12] Texte adopté relu (senat.fr, petite loi 234) : l'échéance du 1/09/2028 relève de l'art. 13 seul ; l'art. 47 n'a pas de date propre. CORRECTION de la remontée : l'art. 47 couvre bien le périscolaire (L. 551-3), étendu à certains accueils organisés par ou pour une collectivité, vacances comprises. Puce du 17/12 réécrite dans data/pages-editoriales/paris.json (QA 26/26). GO : fusion de la PR. · avant : [qualification automatique 2026-12-23] page éditoriale : data/pages-editoriales/paris.json — bloc concerné (cette_semaine, suivi, collectifs, maj, journal), PR contrôlée par s…
- statut : en_correction
- mis_a_jour_le : 2026-12-23

### RM-20261208-01 · Montauban — carte « Mis en examen », fiche introuvable, jugement du 1/12 sur un volet distinct
- emetteur : Dot, passe du 08/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-08
- objet : FR-2026-0150
- observation : La carte publique affiche le 23/12 une entrée « maternelle non nommée, Montauban, Mis en examen » ; l'URL /affaires/fr-2026-0150/ répond 404. Radio Totem (1/12) rapporte une condamnation en première instance à deux ans d'emprisonnement ferme avec incarcération immédiate d'un ancien animateur de maternelle pour détention d'images pédopornographiques, appel annoncé, dépôt non confirmé. Le même média rapporte que la jonction avec l'autre procédure a été refusée : le jugement porte donc sur un volet distinct, pas nécessairement sur l'objet de la fiche. France 3 (transmis par Adrien) non lu directement.
- preuves : https://www.radiototem.net/ancien-animateur-d-ecole-maternelle-deux-ans-de-prison-ferme-et-incarceration-immediate-pour-247-images-pedopornographiques (Radio Totem, 01/12/2026, lu par Dot) ; https://sousnosyeux.org/ (carte relue le 23/12)
- type : decision_humaine_manquante
- regle : E1/E3
- action : [arbitrage 26/12] Première fiche par sny-maj-fiches case=FR-2026-0150 designee=true (sources Neon : Le Figaro, France 24, InfOccitanie, Le Dauphiné, Ouest-France, 20-21/11, mise en examen). Aucun mécanisme d'exclusion de source : garde au clic, rejeter toute proposition qui attribue la décision du 1/12 ou l'audience renvoyée à la procédure de la maternelle. FR-2026-0150 n'est pas réservée dans la PR 259. · avant : [instruction 23/12] Radio Totem (1/12) relu : condamnation d'un ancien animateur pour détention d'images et tentative de corruption de mineur, procédure ouverte sur un signalement …
- statut : attente_go
- mis_a_jour_le : 2026-12-26

### RM-20261217-01 · Courbevoie — vœu du 7/12 et mission d'information du 14/12 ; fiche introuvable
- emetteur : Dot, passes des 15 et 17/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-17
- objet : FR-2026-0143
- observation : La carte publique affiche le 23/12 « Centre de loisirs Théophile Gautier, Courbevoie, Enquête » ; l'URL /affaires/fr-2026-0143/ répond 404. Délibération municipale signée du 7/12, p. 2–3 (lue par Dot) : vœu adopté (32 pour, 4 contre, 9 abstentions) demandant un plan municipal de protection des enfants, dont un interlocuteur municipal identifié pour chaque famille qui signale et une revue du recrutement et de la formation. Le Figaro (14/12, passage public) rapporte la validation par le conseil du 14/12 d'une mission d'information et d'évaluation sur le périscolaire. Ce sont des demandes et une mission, pas une mesure appliquée ; le lien direct avec l'enquête n'est pas établi par ces pièces.
- preuves : https://www.ville-courbevoie.fr/fileadmin/www.ville-courbevoie.fr/MEDIA/Publications_legales/Actes/Ville/Deliberation/2026/12/07_12_26_-_DEL_3_-_Voeu_elaboration_d_un_plan_municipal_de_protection_des_enfants.pdf (Ville de Courbevoie, 07/12/2026, p. 2–3 lues) ; https://www.lefigaro.fr/actualite-france/scandale-du-periscolaire-la-mairie-de-courbevoie-lance-une-mission-d-information-et-d-evaluation-20261214 (Le Figaro, 14/12/2026, passage accessible)
- type : apport_documentaire
- regle : E1/E3/E4
- action : [arbitrage 26/12] Le Figaro (14/12, lu) : « une enquête judiciaire est en cours » ; état « enquête » toujours exact ; mission d'information validée le 14/12 ; quatre animateurs suspendus (périmètre à vérifier, la fiche vise un animateur). Vœu du 7/12 : PDF scanné, non lu. Première fiche par sny-maj-fiches case=FR-2026-0143 designee=true ; compléments ensuite par enrichissement. · avant : [instruction 23/12] Le Figaro (14/12) relu : quatre animateurs suspendus depuis octobre, mission d'information validée le 14/12, enquête judiciaire en cours. Matière validée les 27/11 (107ce96e, 7e837dd9) pe…
- statut : attente_go
- mis_a_jour_le : 2026-12-26

### RM-20261218-05 · Chambray-lès-Tours — « quatre plaintes » en double et note de sources inexacte
- emetteur : Dot, passe du 18/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-18
- objet : FR-2026-0154
- observation : La page servie le 23/12 porte deux entrées qui répètent le même total attribué au parquet de Tours (« quatre plaintes en tout »), issues du même article d'ici (16/12). Seven Radio (17/12, lu) recoupe trois nouvelles plaintes. La note de pied indique « Le dossier ne repose que sur 2 articles lus (Actu.fr, La Nouvelle République) », alors que la fiche cite d'autres sources (ici, Seven Radio). La réunion municipale du 18/12 n'est rapportée que par un chapô indexé (La Nouvelle République, original non ouvert) : ne pas l'ajouter comme tenue.
- preuves : https://sevenradio.fr/2026/12/17/chambray-les-tours-de-nouvelles-plaintes-visant-un-ancien-stagiaire-decole-maternelle/ (Seven Radio, 17/12/2026, lu par Dot) ; https://sousnosyeux.org/affaires/fr-2026-0154/ (page servie relue le 23/12)
- type : erreur_factuelle_editoriale
- regle : E2/E4
- action : [instruction 23/12] Matière data/fiches-enrichissements/FR-2026-0154.json : retrait du doublon (étape 13), note de sources réécrite sans décompte inexact ; validée en plan c1f8382ca284d731 → 7fad90db9b6cafef (avec RM-20261216-03). GO : fusion PR, dispatch sny-maj-fiches case=FR-2026-0154 enrichir, GO Telegram. · avant : [qualification automatique 2026-12-23] fiche : sny-maj-fiches case=FR-2026-0154 regenerer=true → GO Telegram ; si l’erreur a été diffusée : retrait social (diffuser-social) · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Fusionner en un seul jal…
- statut : en_correction
- mis_a_jour_le : 2026-12-23

### RM-20261216-03 · Chambray-lès-Tours — fin du stage décidée par la Ville, fiche « mesures non documentées »
- emetteur : Dot, passe du 16/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-16
- objet : FR-2026-0154
- observation : La page servie le 23/12 indique « Mesures prises par l'établissement ou les autorités (suspension, procédure disciplinaire, accompagnement des familles) : non documentées dans les sources lues ». Seven Radio (11/12, article lu) rapporte que la Ville a mis fin au stage ; Seven Radio (12/12) mentionne une réunion d'information annoncée et une autre plainte rapportée par la Ville. L'arrêt du stage est une mesure de la collectivité attribuable ; la réunion n'est qu'annoncée.
- preuves : https://sevenradio.fr/2026/12/11/enquete-ouverte-apres-des-faits-graves-visant-un-ecolier-pres-de-tours/ (Seven Radio, 11/12/2026, lu par Dot) ; https://sevenradio.fr/2026/12/12/chambray-les-tours-un-mineur-en-stage-mis-en-examen-pour-atteinte-sexuelle-sur-une-ecoliere/ (Seven Radio, 12/12/2026, lu par Dot)
- type : apport_documentaire
- regle : E2/E3
- action : [instruction 23/12] Seven Radio (11/12) relu : la municipalité a mis fin au stage. Étape mesure_collectivite attribuée + inconnues réécrites dans la même matière que RM-20261218-05 (FR-2026-0154.json, validée en plan). Réunion d'information (12/12) non relue : non reprise. GO : fusion PR, dispatch enrichir, GO Telegram. · avant : [qualification automatique 2026-12-23] fiche : matière data/fiches-enrichissements/FR-2026-0154.json puis sny-maj-fiches case={id} (enrichir) → GO Telegram · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Ajouter « Selon Seven Radio, la…
- statut : en_correction
- mis_a_jour_le : 2026-12-23

### RM-20261217-02 · Vandrezanne — « Cette mère » et l'entrée sous pseudonyme : même personne, dates à distinguer
- emetteur : Dot, passe du 17/12/2026 (complément Adrien du 16/12 ; page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-17
- objet : FR-2026-0151
- observation : Le bloc « Paroles et réactions » de la page servie le 23/12 affiche encore « Cette mère · Septembre 2026 » séparément de l'entrée sous pseudonyme, toutes deux datées de septembre. L'extrait de Franceinfo (13/12) transmis par Adrien rattache les deux propos à la même mère. L'original intégral n'a pas été lu par Dot : la relecture humaine du passage est un préalable. La date de publication (13/12), la rentrée et le fait rapporté mi-novembre sont distincts.
- preuves : https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/temoignages-realiser-que-quelqu-un-a-brise-ton-enfant-c-est-impardonnable-la-colere-des-parents-apres-de-nouvelles-accusations-de-violences-sexuelles-dans-le-periscolaire-a-paris_8327787.html (Franceinfo, 13/12/2026, extrait transmis par Adrien, original non lu) ; https://sousnosyeux.org/affaires/fr-2026-0151/ (page servie relue le 23/12)
- type : preuve_insuffisante
- regle : E2/E5
- action : [arbitrage 26/12] Preuve lue en entier : franceinfo du 14/12 (« explique cette mère », puis « poursuit Cassandre » : même personne ; témoignage situé mi-novembre). Correction bloquée : la parole vit dans state_proposals (ACCEPT) et aucun circuit ne la modifie (sny-correction-donnees : cases, sources, reviews). Proposition non applicable : docs/industrialisation/propositions/037_fr_2026_0151_parole_doublon.sql.txt. · avant : [instruction 23/12] Original franceinfo (13/12) lu par SNY le 23/12 : « cette mère » est la mère citée sous pseudonyme, même personne ; la période « septembre 2026 » est …
- statut : attente_arbitrage
- mis_a_jour_le : 2026-12-26

### RM-20261223-02 · Vandrezanne — rassemblement du 18/12 réduit à « des parents ont tenu un rassemblement »
- emetteur : Dot, passe du 23/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-23
- objet : FR-2026-0151
- observation : La page servie le 23/12 résume l'événement par « Selon la presse, des parents ont tenu un rassemblement », sans date, lieu ni organisateur. L'AFP reprise par Le Figaro (18/12, lu par Dot) rapporte un rassemblement place d'Italie à l'appel des parents de Vandrezanne, près de 150 participants selon l'AFP, où le collectif des parents des 5e et 13e arrondissements a pris la parole ; RTL (18/12) recoupe le rassemblement.
- preuves : https://www.lefigaro.fr/actualite-france/violences-sexuelles-dans-le-periscolaire-a-paris-plus-d-une-centaine-de-parents-se-rassemblent-pour-clamer-leur-colere-et-denoncer-la-culture-du-deni-20261218 (Le Figaro/AFP, 18/12/2026, lu par Dot) ; https://www.rtl.fr/actu/justice-faits-divers/il-faut-arreter-les-discours-a-paris-la-colere-des-parents-face-aux-violences-sexuelles-dans-le-periscolaire-7900709098 (RTL, 18/12/2026, recoupement)
- type : apport_documentaire
- regle : E2/E4
- action : [instruction 23/12] Intégration proposée : étape de presse attribuée (rassemblement place d'Italie, 18/12, à l'appel des parents) dans data/fiches-enrichissements/FR-2026-0151.json, après lecture du Figaro/AFP par SNY ; sans décompte. Non rédigée dans ce lot. La page servie le 23/12 garde « des parents ont tenu un rassemblement ». · avant : [qualification automatique 2026-12-23] fiche : matière data/fiches-enrichissements/FR-2026-0151.json puis sny-maj-fiches case={id} (enrichir) → GO Telegram · affaire publiée ; 1/2 preuve(s) déjà citée(s) par la fiche : vérifier si l’élément y figure (déjà…
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261128-01 · Le Perreux-sur-Marne — retrait des équipes périscolaires le 18/11
- emetteur : Dot, passe du 28/11/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-11-28
- objet : FR-2026-0148
- observation : La page servie le 23/12 s'arrête au rassemblement et au droit de retrait individuel du 12/11 (Ouest-France, Actu.fr, 13/11). La dépêche AFP reprise par Le Figaro le 27/11 rapporte un retrait des équipes périscolaires le 18/11, à l'échelle de la commune, distinct du retrait individuel du 12/11. Absent de la fiche.
- preuves : https://www.lefigaro.fr/actualite-france/je-n-ai-jamais-vu-ca-vives-tensions-au-perreux-sur-marne-apres-des-soupcons-d-agressions-sexuelles-dans-le-periscolaire-20261127 (Le Figaro/AFP, 27/11/2026, lu par Dot) ; https://sousnosyeux.org/affaires/fr-2026-0148/ (page servie relue le 23/12)
- type : apport_documentaire
- regle : E2/E4
- action : [instruction 23/12] La dépêche AFP reprise par Le Figaro (27/11) est déjà dans data/fiches-sources-extra.json (FR-2026-0148), mais la reprise n'a pas été faite : absent de la page servie le 23/12. GO : dispatch sny-maj-fiches case=FR-2026-0148 regenerer=true, puis GO Telegram. Distinguer le retrait collectif du 18/11 du droit de retrait individuel du 12/11. · avant : [qualification automatique 2026-12-23] fiche : matière data/fiches-enrichissements/FR-2026-0148.json puis sny-maj-fiches case={id} (enrichir) → GO Telegram · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émet…
- statut : en_correction
- mis_a_jour_le : 2026-12-23

### RM-20261128-02 · Le Perreux-sur-Marne — engagements de la mairie rapportés le 27/11
- emetteur : Dot, passe du 28/11/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-11-28
- objet : FR-2026-0148
- observation : La même dépêche AFP du 27/11 rapporte des engagements de la mairie : renforcement des contrôles, amélioration de la formation aux violences sexistes et sexuelles, édition d'un guide. La fiche ne documente que l'aide psychologique annoncée. Engagements rapportés, exécution non vérifiée (calendrier, données de formation, parution du guide).
- preuves : https://www.lefigaro.fr/actualite-france/je-n-ai-jamais-vu-ca-vives-tensions-au-perreux-sur-marne-apres-des-soupcons-d-agressions-sexuelles-dans-le-periscolaire-20261127 (Le Figaro/AFP, 27/11/2026, lu par Dot)
- type : apport_documentaire
- regle : E2/E3
- action : [instruction 23/12] Même reprise que RM-20261128-01 (même dépêche, déjà en sources extra) : engagements rapportés, exécution non vérifiée. Absent de la page servie le 23/12. GO : dispatch regenerer FR-2026-0148. · avant : [qualification automatique 2026-12-23] fiche : matière data/fiches-enrichissements/FR-2026-0148.json puis sny-maj-fiches case={id} (enrichir) → GO Telegram · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Ajouter une entrée « Mesure annoncée, sans confirmation de sa réalisation » attribuée, datée du 27/11. Suivre la parution du guide.
- statut : en_correction
- mis_a_jour_le : 2026-12-23

### RM-20261128-03 · Beauvais — six familles reçues par la Ville et saisine du SDJES
- emetteur : Dot, passe du 28/11/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-11-28
- objet : FR-2026-0149
- observation : La page servie le 23/12 ne documente côté Ville que la suspension et le signalement. L'Observateur de Beauvais (20/11) rapporte que, selon la Ville, les familles à l'origine de signalements ont été reçues individuellement par la direction de la vie éducative et l'adjointe, et que la Ville a saisi le SDJES. Le même article date du 1er octobre la réception du signalement municipal par le parquet, à distinguer de la date d'ouverture de l'enquête.
- preuves : https://www.lobservateurdebeauvais.fr/animateur-periscolaire-enqupete-suspension-soutien/ (L'Observateur de Beauvais, 20/11/2026, lu par Dot) ; https://sousnosyeux.org/affaires/fr-2026-0149/ (page servie relue le 23/12)
- type : apport_documentaire
- regle : E2/E5
- action : [arbitrage 26/12] Le regenerer est remplacé par une matière d'enrichissement FR-2026-0149 (plan e01f1cc2 → 909e156e) : saisine du SDJES, familles reçues, numéro vert, référent, psychologue, sans nombre de familles ni nom de centre ; la source est retirée de data/fiches-sources-extra.json (elle nomme le centre et compte les familles). GO : sny-maj-fiches case=FR-2026-0149 enrichir=true. · avant : [instruction 23/12] L'Observateur de Beauvais (20/11) ajouté à data/fiches-sources-extra.json (FR-2026-0149), page lisible par le circuit (vérifié le 23/12). GO : dispatch sny-maj-fiches case=FR-2026…
- statut : en_correction
- mis_a_jour_le : 2026-12-26

### RM-20261128-04 · Beauvais — lieu d'exercice : centre L'Astuce
- emetteur : Dot, passe du 28/11/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-11-28
- objet : FR-2026-0149
- observation : La fiche désigne une « périscolaire non nommée ». L'Observateur de Beauvais (20/11) identifie L'Astuce comme lieu d'exercice de l'animateur ; le règlement intérieur municipal situe le centre L'Astuce à l'école Jules-Ferry. C'est le lieu d'exercice, pas le lieu des faits allégués, qui n'est pas établi.
- preuves : https://www.lobservateurdebeauvais.fr/animateur-periscolaire-enqupete-suspension-soutien/ (L'Observateur de Beauvais, 20/11/2026, lu par Dot) ; https://www.beauvaisis.fr/app/uploads/1/2025/08/A4_-_VIE_EDUCATIVE_-_Reglement_interieur_2025-2026-1-1.pdf (règlement intérieur, Ville de Beauvais)
- type : apport_documentaire
- regle : E1/E2
- action : [arbitrage 26/12] Décision appliquée : pas de migration ; la matière FR-2026-0149 indique « Lieu des faits allégués : non établi par les sources lues ». · avant : [instruction 23/12] Même source que RM-20261128-03. Nommer L'Astuce comme lieu d'exercice change le libellé de la carte (« périscolaire non nommée ») : décision de données (migration, GO) à arbitrer par Adrien ; le lieu des faits n'est pas établi. · avant : [qualification automatique 2026-12-23] fiche : matière data/fiches-enrichissements/FR-2026-0149.json puis sny-maj-fiches case={id} (enrichir) → GO Telegram · affaire publiée ; p…
- statut : non_retenue
- resultat : Arbitrage d'Adrien du 26/12 : le lieu des faits reste « non nommé ». Aucune matière préparée ne nomme le centre (vérifié : matière FR-2026-0149, data/fiches-sources-extra.json).
- mis_a_jour_le : 2026-12-26

### RM-20261129-01 · Bénézet — courrier d'une ancienne directrice de CLAE sur les visites de secteur, et réponse de la Ville
- emetteur : Dot, passe du 29/11/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-11-29
- objet : FR-2026-0048
- observation : Dans la partie publique de Mediacités (05/10), une ancienne directrice du CLAE Paul Bert conteste, dans un courrier du 28/05 aux parents de Bénézet, la régularité des visites des responsables de secteur et la présence des directions auprès des équipes ; la Ville conteste ce tableau et rappelle le rôle de contrôle des directions. Ni l'une ni l'autre position ne figure sur la page servie le 23/12. Original du courrier et traces de visites non consultés.
- preuves : https://www.mediacites.fr/enquete/toulouse/2026/10/05/periscolaire-toulousain-malgre-les-violences-la-mairie-ne-renforce-pas-les-equipes/ (Mediacités, 05/10/2026, partie publique lue par Dot)
- type : apport_documentaire
- regle : E2/E4
- action : [qualification automatique 2026-12-23] fiche : matière data/fiches-enrichissements/FR-2026-0048.json puis sny-maj-fiches case={id} (enrichir) → GO Telegram · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Présenter les deux positions ensemble, attribuées, sans nom de personne ni manquement établi sur un site. Ne pas reprendre la partie payante. Reprise ciblée sny-maj-fiches.
- statut : non_retenue
- resultat : Non retenue (instruction du 23/12) : Mediacités est un média payant ; seule la partie publique a été lue, et la règle de vérifiabilité publique écarte les articles payants. Courrier d'une ancienne directrice non publié par ailleurs.
- mis_a_jour_le : 2026-12-23

### RM-20261130-02 · Colombes — réservation obligatoire du soir et du mercredi à compter du 1er décembre
- emetteur : Dot, passe du 30/11/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-11-30
- objet : FR-2026-0124
- observation : Le portail Famille de la Ville (avis du 13/11) annonce l'ouverture des réservations le 16/11 et la réservation obligatoire du soir et du mercredi à compter du 1er décembre ; le magazine municipal de septembre rattache la démarche à une meilleure adaptation de l'encadrement. Absent de la page servie le 23/12. Mesure municipale générale, pas une mesure déclenchée par l'affaire ni un déploiement prouvé à l'école.
- preuves : https://portail-famille.colombes.fr/colombes/espace-citoyens/Actualites/IndexActusPubliques?idActu=133 (Ville de Colombes, 13/11/2026, lu par Dot) ; https://www.colombes.fr/app/uploads/1/2026/08/P1_56-COLOMBES-ACTUS-SEPT-5-BD.pdf (magazine municipal, septembre 2026, p. 17)
- type : apport_documentaire
- regle : E1/E3
- action : [qualification automatique 2026-12-23] fiche : matière data/fiches-enrichissements/FR-2026-0124.json puis sny-maj-fiches case={id} (enrichir) → GO Telegram · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Arbitrer le rattachement (E1 : mesure communale générale). Si retenu, ligne de contexte municipal distincte, sans lien causal avec l'affaire ni extension à l'accueil du matin.
- statut : non_retenue
- resultat : Hors périmètre (instruction du 23/12) : réservation obligatoire générale sur toute la commune ; aucune source ne la rattache à l'affaire FR-2026-0124. Page https://sousnosyeux.org/affaires/fr-2026-0124/ inchangée.
- mis_a_jour_le : 2026-12-23

### RM-20261203-01 · Alphonse-Baudin — recommandation de l'inspection municipale sur les comptes rendus de recadrage
- emetteur : Dot, passe du 03/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-03
- objet : POC-05
- observation : Le rapport du Sénat (14/10/2026) cite le rapport de l'inspection municipale transmis le 05/11/2025 : aucun compte rendu d'entretien de recadrage concernant les agents de l'école n'a été trouvé dans la circonscription 11/12, et l'inspection recommande de verser ces comptes rendus aux dossiers des agents. Absent de la page servie le 23/12.
- preuves : https://www.senat.fr/rap/r26-073/r26-0733.html (Sénat, rapport du 14/10/2026, lu par Dot) ; https://sousnosyeux.org/affaires/poc-05/ (page servie relue le 23/12)
- type : apport_documentaire
- regle : E2/E3
- action : [instruction 23/12] Rapport du Sénat relu le 23/12 : constat général sur l'absence de compte rendu des recadrages, mais les passages relus ne nomment pas l'école ; le rattachement à POC-05 reste à établir avant tout ajout aux sources extra. Non intégrée. · avant : [qualification automatique 2026-12-23] fiche : matière data/fiches-enrichissements/POC-05.json puis sny-maj-fiches case={id} (enrichir) → GO Telegram · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Ajouter un jalon attribué au rapport du Sénat citant l'inspection : constat et recommandation, sans preu…
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261203-02 · Tarnos — décision municipale de constitution de partie civile du 24/08
- emetteur : Dot, passe du 03/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-03
- objet : FR-2026-0115
- observation : La page servie le 23/12 date la constitution de partie civile de la confirmation du maire au conseil du 22/09. La décision municipale 2026-301 du 24/08, listée au registre du conseil (PV, p. 7), en est l'acte, distinct de la déclaration de septembre. Date de dépôt judiciaire non vérifiée. Le PV (p. 2) rapporte aussi, selon le maire, une assistance psychologique de l'Éducation nationale à la rentrée, distincte de l'aide financière municipale.
- preuves : https://www.ville-tarnos.fr/wp-content/uploads/2026/08/2026-301-Constitution-de-partie-civile-Faits-presumes-Centre-de-Loisirs.pdf (Ville de Tarnos, décision du 24/08/2026) ; https://www.ville-tarnos.fr/wp-content/uploads/2026/11/Proces-Verbal.pdf (PV du conseil, p. 2 et 7, lu par Dot)
- type : apport_documentaire
- regle : E2/E3
- action : [arbitrage 26/12] PV du conseil du 22/09 (texte, ville-tarnos.fr/wp-content/uploads/2026/11/Proces-Verbal.pdf) : la liste des décisions du maire porte « 301 24/08 Constitution de partie civile » au sujet du centre de loisirs ; le maire y dit s'être porté partie civile « dans le courant du mois d'août ». La décision 2026-301 elle-même est scannée (non lue). Étape datée du 24/08 dans la matière FR-2026-0115 (plan d362869b). · avant : [instruction 23/12] Rattachée à l'arbitrage Tarnos (RM-20261130-01) : décision municipale 2026-301 et PV en PDF, non relus par SNY ; même condition (relecture par…
- statut : en_correction
- mis_a_jour_le : 2026-12-26

### RM-20261207-01 · Tarnos — cellule médico-psychologique et permanences ADAVEM annoncées le 17/07
- emetteur : Dot, passe du 07/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-07
- objet : FR-2026-0115
- observation : Le communiqué municipal du 17/07 indique la ligne de la cellule d'urgence médico-psychologique active le 17 et annonce, avec l'ADAVEM JP 40, des permanences sur rendez-vous avec un psychologue clinicien en mairie dès le 18. Le bilan municipal du 12/10 dit que la Ville a organisé et financé entretiens et groupes de parole, sans bilan des permanences. Aucune mention de l'ADAVEM sur la page servie le 23/12.
- preuves : https://www.ville-tarnos.fr/actualites/communique/ (Ville de Tarnos, 17/07/2026, lu par Dot) ; https://www.ville-tarnos.fr/actualites/les-actions-de-la-municipalite-a-la-suite-de-laffaire-du-centre-de-loisirs/ (Ville de Tarnos, 12/10/2026)
- type : apport_documentaire
- regle : E2/E3
- action : [arbitrage 26/12] Intégré à la matière FR-2026-0115 (plan d362869b) : cellule médico-psychologique et permanences ADAVEM annoncées par le communiqué du 17/07 ; leur tenue n'est pas affirmée. · avant : [instruction 23/12] Communiqué municipal du 17/07 relu le 23/12 (permanences ADAVEM en mairie, sur rendez-vous) et ajouté à data/fiches-sources-extra.json (FR-2026-0115). Même reprise que RM-20261123-01 : dispatch regenerer FR-2026-0115, puis GO Telegram. Annonce ≠ réalisation. · avant : [qualification automatique 2026-12-23] fiche : matière data/fiches-enrichissements/FR-2026-0115.json puis sn…
- statut : en_correction
- mis_a_jour_le : 2026-12-26

### RM-20261203-03 · Paris 11e — ateliers « C'est MON corps ! » en périscolaire maternel (Mille Miettes)
- emetteur : Dot, passe du 03/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-03
- objet : hub:paris-11e
- observation : La Ville (page mise à jour le 02/12) indique que des ateliers de vie affective et relationnelle sont proposés depuis novembre en périscolaire maternel et nomme l'association Mille Miettes pour « C'est MON corps ! » à Paris Centre et dans les 11e et 12e. Le Conseil de Paris a attribué 24 072 € à l'association au titre de 2026 (délibération 2026 DSP 88, art. 4), sans preuve de versement. Ni le dossier Paris 11e ni la page Paris ne nomment l'association au 23/12.
- preuves : https://ws-paris-v4.paris.fr/pages/education-a-la-vie-affective-et-relationnelle-des-ateliers-pour-accompagner-votre-enfant-37384 (Ville de Paris, mise à jour du 02/12/2026, lu par Dot)
- type : apport_documentaire
- regle : E2/E3/H
- action : [instruction 23/12] Intégration proposée : complément du Hub Paris 11e (data/hub-matiere/paris-11e.json, preparer-hub --maj), source Ville de Paris à relire par SNY ; mesure proposée, fréquentation non établie. Absent du Hub servi le 23/12. Non rédigée dans ce lot. · avant : [qualification automatique 2026-12-23] Hub : node scripts/preparer-hub.mjs paris-11e --maj → GO Telegram · — · suggestion de l’émetteur : Complément de Hub : dispositif annoncé par la Ville, sans séance vérifiée à Baudin, Bullourde ou Parmentier. preparer-hub.mjs paris-11e --maj, GO avant publication.
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261204-01 · Paris 11e — formation des vacataires : 160 agents dans le 11e (Conseil de Paris, juillet)
- emetteur : Dot, passe du 04/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-04
- objet : hub:paris-11e
- observation : Au Conseil de Paris de juillet (débat DASCO 84), l'adjoint chargé du dossier indique que 160 agents ont été formés depuis février par l'Académie des vacataires dans le 11e. Absent du dossier Paris 11e servi le 23/12. À ne pas additionner ni soustraire avec les 216 vacataires de la circonscription 11e–12e (remontée suivante) : périmètres différents.
- preuves : https://a06-v7.apps.paris.fr/a06/jsp/site/Portal.jsp?fq=type%3AD%C3%A9bat&id_document=187476&items_per_page=20&page=ods-solr.display_document&query=2009+PP+3-7&sort_name=score&sort_order=asc&terms=2009+PP+3-7 (Conseil de Paris, débat de juillet 2026, lu par Dot)
- type : apport_documentaire
- regle : E2/H
- action : [instruction 23/12] Intégration proposée au Hub Paris 11e (même circuit que RM-20261203-03), preuve à relire par SNY. Ne jamais l'additionner aux 216 vacataires de RM-20261128-05 (périmètres différents). Absent du Hub servi le 23/12. · avant : [qualification automatique 2026-12-23] Hub : node scripts/preparer-hub.mjs paris-11e --maj → GO Telegram · — · suggestion de l’émetteur : Complément de Hub attribué, avec son périmètre (11e) et sa date ; pas de détail par école. preparer-hub.mjs paris-11e --maj.
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261128-05 · Paris 11e–12e — 216 vacataires formés et chargé de mission en poste (conseil du 12e, 29/09)
- emetteur : Dot, passe du 28/11/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-11-28
- objet : hub:paris-11e
- observation : Au conseil du 12e du 29/09 (Q122026-016, PV p. 156), l'adjointe chargée de l'éducation indique que 216 vacataires de la circonscription 11e–12e ont suivi la formation depuis février (sans dénominateur) et qu'un chargé de mission pour le suivi du plan et la relation aux familles a pris son poste à la rentrée ; sur quatre éducateurs de jeunes enfants prévus dans la circonscription, deux ETP concernent le 12e. Absent du dossier Paris 11e servi le 23/12.
- preuves : https://cdn.paris.fr/paris/2026/11/17/retranscription-pv-2026_09_29-ods-mfAO.pdf (conseil du 12e, 29/09/2026, p. 156, lu par Dot)
- type : apport_documentaire
- regle : E2/H
- action : [instruction 23/12] Intégration proposée au Hub Paris 11e, preuve (PV, p. 156) à relire par SNY ; sans dénominateur. Distincte de RM-20261204-01. Absent du Hub servi le 23/12. Non rédigée dans ce lot. · avant : [qualification automatique 2026-12-23] Hub : node scripts/preparer-hub.mjs paris-11e --maj → GO Telegram · — · suggestion de l’émetteur : Point d'étape attribué, périmètre circonscription 11e–12e, sans confirmer de prise de poste dans le 11e ni de déploiement complet. preparer-hub.mjs paris-11e --maj.
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261206-01 · Paris 10e — vœu demandant un tableau anonymisé des contrôles par école rejeté le 03/11
- emetteur : Dot, passe du 06/12/2026 (page relue par l'agent SNY le 23/12)
- recu_le : 2026-12-06
- objet : page:paris
- observation : Le tableau officiel des délibérations du conseil du 10e (03/11, p. 5) indique le rejet du vœu V10-2026-34 demandant un comité trimestriel et un tableau des contrôles et suites par école, accessible sous forme anonymisée. Concerne le suivi territorial autour d'Aqueduc et de Belzunce ; aucune trace sur ces fiches ni sur la page Paris au 23/12. Le rejet n'établit ni l'absence d'un autre suivi ni une mesure appliquée.
- preuves : https://cdn.paris.fr/paris/2026/11/10/ca-03-11-2026-tableau-des-deliberations-aorO.pdf (conseil du 10e, 03/11/2026, p. 5, lu par Dot) ; https://cdn.paris.fr/paris/2026/11/10/ca-03-11-2026-liste-des-deliberations_compressed-1-QlMv.pdf (texte du vœu, p. 67)
- type : apport_documentaire
- regle : E1/E2
- action : [instruction 23/12] Intégration proposée à la page Paris (data/pages-editoriales/paris.json) après relecture du tableau des délibérations (p. 5) par SNY : vœu rejeté le 03/11, demande et non décision. Absent de la page servie le 23/12. Non rédigée dans ce lot. · avant : [qualification automatique 2026-12-23] page éditoriale : data/pages-editoriales/paris.json — bloc concerné (cette_semaine, suivi, collectifs, maj, journal), PR contrôlée par scripts/qa/test-pages-editoriales.mjs → GO par la fusion · — · suggestion de l’émetteur : Jalon de portée d'arrondissement (E1 : pas une mise à jour des …
- statut : qualifiee
- mis_a_jour_le : 2026-12-23

### RM-20261230-01 · Contrôle des déclarations d'organisme — inconnue rattachée au mauvais organisme non détectée
- emetteur : contre-expertise de la PR 285, 30/12/2026
- recu_le : 2026-12-30
- objet : composant:scripts/qa/test-declaration-organisme.mjs
- observation : Le contrôle vérifie la présence et la cohérence des déclarations d'organisme, mais pas que l'inconnue ajustée vise bien l'organisme déclarant. Mutation N3 (inconnue réattribuée à un autre organisme) non détectée avant ni après la PR 285 (mutations N1, N2, N4, N5, N6 détectées dans les deux cas). Fragilité ancienne, sans effet observé sur une fiche publiée. Consignée sans chantier, sur arbitrage d'Adrien du 30/12.
- preuves : https://github.com/06adretn11/sousnosyeux/pull/285 (PR 285 fusionnée, 2d1a616f ; mutations rejouées hors dépôt, avant et après fusion)
- type : erreur_technique
- regle : T4
- action : [arbitrage 30/12] Consignée au registre des anomalies résiduelles, sans chantier : aucune correction à ce stade. À reprendre si une fiche publiée présente le cas, ou lors d'une prochaine évolution de ce contrôle (circuit alors : PR corrective + scénario au banc scripts/qa/test-banc-reference.mjs).
- statut : qualifiee
- mis_a_jour_le : 2026-12-30

### RM-20270101-01 · Projection de la carte — ordre des sources de trois affaires inversé à chaque publication
- emetteur : clôture de la maintenance sociale, 01/01/2027
- recu_le : 2027-01-01
- objet : composant:scripts/publier-evolutions.mjs
- observation : Dans data/cases.json, l'ordre de deux sources de FR-2026-0005, FR-2026-0115 et FR-2026-0144 s'inverse à chaque commit « publication: évolution validée par l'éditeur », puis se rétablit au suivant (4 occurrences du 30/12 au 01/01). Aucune donnée ne change : mêmes URL et mêmes dates. C'est du bruit de commit, sans effet sur la carte ni sur les fiches. Probable tri instable à égalité de clé.
- preuves : https://github.com/06adretn11/sousnosyeux/commit/36d5847a ; https://github.com/06adretn11/sousnosyeux/commit/7f2b5bc7
- type : erreur_technique
- regle : T4
- action : [qualification automatique 2027-01-01] PR corrective + scénario au banc (scripts/qa/test-banc-reference.mjs) · — · suggestion de l’émetteur : Aucune correction à ce stade (passage en fonctionnement nominal, 01/01). À reprendre lors d'une prochaine évolution de la projection.
- statut : qualifiee
- mis_a_jour_le : 2027-01-01

### RM-20270101-02 · Comparaison d'étapes — « 2 reformulées » annoncées pour FR-2026-0133 sans changement d'étape
- emetteur : clôture de la maintenance sociale, 01/01/2027
- recu_le : 2027-01-01
- objet : composant:scripts/lib/fiche-acquis.mjs
- observation : Pour la mise à jour de FR-2026-0133 (proposition 899e76c7, message Telegram n° 2600), le résumé de comparaison (comparerEtapes) annonce « 2 reformulées ». La relecture n'en montre aucune qui change le sens. Le message surestime donc le changement présenté à l'éditeur, sans effet sur la fiche approuvée et servie.
- preuves : https://sousnosyeux.org/affaires/fr-2026-0133/ (page servie relue le 01/01/2027, empreinte 0e4f681e9e55ec19)
- type : erreur_technique
- regle : T4
- action : [qualification automatique 2027-01-01] PR corrective + scénario au banc (scripts/qa/test-banc-reference.mjs) · — · suggestion de l’émetteur : Aucune correction à ce stade. À reprendre lors d'une prochaine évolution du message de mise à jour.
- statut : qualifiee
- mis_a_jour_le : 2027-01-01

### RM-20270101-03 · Telegram — récapitulatif des demandes actives et renvoi unitaire d'une proposition
- emetteur : clôture de la maintenance sociale, 01/01/2027
- recu_le : 2027-01-01
- objet : composant:.github/workflows/sny-reprise.yml
- observation : Les demandes encore ouvertes sont anciennes (n° 1330 du 30/11, 1802 du 07/12, 2118 du 15/12), et rien ne les rappelle dans Telegram. Amélioration ergonomique proposée le 01/01 : deux saisies facultatives de sny-reprise, « recap » (liste des propositions actives : affaire, empreinte, date, n° de message) et « renvoyer=<clé> » (renvoi unitaire sécurisé). Environ 170 lignes, non développées. Non indispensable : les décisions restent possibles sur les messages d'origine.
- preuves : https://github.com/06adretn11/sousnosyeux/blob/main/.github/workflows/sny-reprise.yml
- type : decision_humaine_manquante
- regle : F5
- action : [qualification automatique 2027-01-01] PR corrective + scénario au banc (scripts/qa/test-banc-reference.mjs) · — · suggestion de l’émetteur : Consignée sans développement (arbitrage d'Adrien du 01/01 : fonctionnement nominal). À reprendre en revue ultérieure.
- statut : qualifiee
- mis_a_jour_le : 2027-01-01
