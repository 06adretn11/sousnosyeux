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
- action : Reprise ciblée de la fiche avec la source municipale : entrée FR-2026-0115 ajoutée à data/fiches-sources-extra.json (PR du référentiel), puis workflow sny-maj-fiches avec case=FR-2026-0115 et regenerer=true. Contrôle de la candidate : réunion dite tenue, fermeture du centre toujours non confirmée, aucun autre acquis perdu.
- statut : en_correction
- resultat : Source versionnée ajoutée ; reprise ciblée à déclencher après fusion, puis GO de la MISE À JOUR sur Telegram.
- mis_a_jour_le : 2026-12-05

### RM-20261123-02 · Tarnos — avenant n° 1 à la délégation de service public (10/11)
- emetteur : Dot, passe du 23/11/2026
- recu_le : 2026-11-23
- objet : FR-2026-0115
- observation : La fiche dit encore que l'avenant « sera soumis au vote du prochain Conseil municipal » (Sud Ouest, 24/09). L'index municipal liste, à la séance du 10/11/2026, le point 06 « Adoption de l'avenant n°1 ». Le PDF de la délibération est un scan sans texte exploitable ; l'article Sud Ouest du 12/11 n'a été vu que par une revue de presse qui en reproduit l'introduction.
- preuves : https://www.ville-tarnos.fr/ma-mairie/conseil-municipal/seances-et-deliberations/ (index municipal, lu le 05/12 : séance du 10/11, point 06 « Adoption de l'avenant n°1 »)
- type : preuve_insuffisante
- regle : E2/E3
- action : Ne pas publier « adopté » sur la seule ligne d'index (ordre du jour ou délibération adoptée ? doute de sens → corroboration, E2). Retrouver une source lisible : article Sud Ouest du 12/11 lu directement, compte rendu de séance ou délibération texte. Puis même circuit que RM-20261123-01. Signature et application restent non établies ; aucun effet sur l'état judiciaire.
- statut : qualifiee
- mis_a_jour_le : 2026-12-05

### RM-20261126-03 · Tarnos — communiqué du parquet de Dax (actes d'enquête chiffrés)
- emetteur : Dot, passe du 26/11/2026 (« Compléments documentaires distincts »)
- recu_le : 2026-11-26
- objet : FR-2026-0115
- observation : Communiqué du parquet du 9/11, cité par L'Est Républicain le 10/11 : nombre d'auditions de responsables légaux et de mineurs, avec examens médico-légaux. Ce sont des actes d'enquête, pas un nombre de victimes ni un changement d'état. La fiche cite déjà Sud Ouest du 9/11, mais seulement par son adresse.
- preuves : https://www.estrepublicain.fr/faits-divers-justice/2026/11/10/violences-sexuelles-sur-mineurs-malgre-l-affaire-lyhanna-le-fleau-persistant-des-refus-de-plaintes (corps non relu par SNY)
- type : regle_restrictive_ou_ambigue
- regle : E5/E2
- action : Arbitrage A1 (référentiel §7) : E5 du 01/12 admet des nombres établis et utiles, mais le code retire depuis le 04/12 tout décompte au rendu (PR 189) et bloque NOMBRE_ENFANTS_DANS_LA_FICHE. Rien n'est publié avant cet arbitrage. Ensuite seulement, relire le corps de l'article (E2) et formuler les actes sans laisser croire à un nombre de victimes.
- statut : attente_arbitrage
- mis_a_jour_le : 2026-12-05

### RM-20261123-04 · Landes — audition du collectif de parents de Tarnos au Sénat (03/09)
- emetteur : Dot, passe du 23/11/2026 (« Pistes documentaires distinctes »)
- recu_le : 2026-11-23
- objet : hub:landes
- observation : Le rapport du Sénat liste l'audition du collectif des parents du centre de loisirs le 03/09/2026. Seule la présence est établie ; le contenu de l'audition n'est pas publié. Absent de la fiche et du Hub.
- preuves : https://extranet.senat.fr/rap/r26-073/r26-073_mono.html (liste des personnes entendues)
- type : apport_documentaire
- regle : E2/E4/H
- action : Complément de Hub (contexte territorial, mobilisation publique) préparé avant GO : preparer-hub.mjs landes --maj. Ne rien attribuer de l'audition elle-même ; aucun effet sur l'état. À coordonner avec le chantier Hubs en cours (autre conversation) : ne pas préparer en parallèle.
- statut : qualifiee
- mis_a_jour_le : 2026-12-05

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
- statut : qualifiee
- mis_a_jour_le : 2026-12-05

### RM-20261123-07 · Bordeaux-Gironde — sensibilisation d'agents (L'Échoppe, 21/11)
- emetteur : Dot, passe du 23/11/2026
- recu_le : 2026-11-23
- objet : hub:bordeaux-gironde
- observation : L'Échoppe cite une sensibilisation d'agents ; à distinguer d'une mesure seulement annoncée et d'un rôle auprès d'une famille. Rattachement à une affaire non établi. Absent du Hub.
- preuves : https://echoppe33.fr/a-bordeaux-le-chu-a-recu-trois-fois-plus-d-enfants-en-danger-qu-en-2025-2026-11-21/
- type : apport_documentaire
- regle : E1/E3/H
- action : Relire le passage (E2), puis complément de contexte territorial du Hub si la réalisation est établie (E3 : annonce ≠ réalisation). Chantier Hubs.
- statut : qualifiee
- mis_a_jour_le : 2026-12-05

### RM-20261123-08 · Bordeaux-Gironde — Mérignac, chartes contre les violences (délibération du 16/11)
- emetteur : Dot, passes du 23 et 26/11/2026 (« Réserve territoriale à réexaminer »)
- recu_le : 2026-11-23
- objet : hub:bordeaux-gironde
- observation : Délibération 2026_174 votée le 16/11 : autorisation de signer deux chartes (signature effective non prouvée). Point municipal du 19/11 : plan à soumettre au conseil au premier semestre 2027 ; cellule sous 48 h envisagée. Aucune affaire publiée rattachée ; le Hub ne mentionne pas Mérignac.
- preuves : https://www.merignac.com/sites/default/files/2026-11/174_chartes-contre-violences.pdf ; https://www.merignac.com/merignac-se-mobilise-contre-les-violences-faites-aux-enfants
- type : apport_documentaire
- regle : E1/E3/H
- action : Complément de contexte territorial possible si le Hub couvre la prévention municipale sans affaire (E1 : sinon conserver sans publier). Formuler les annonces comme annonces. Chantier Hubs.
- statut : qualifiee
- mis_a_jour_le : 2026-12-05

### RM-20261123-09 · Rezé — publication du collectif Les Voix de Nos Enfants (20/06/2019)
- emetteur : Dot, passe du 23/11/2026 (« Réserve généraliste »)
- recu_le : 2026-11-23
- objet : FR-2026-0046
- observation : Mise à jour publiée par le collectif de parents le 20/06/2019 (demande d'intervention de psychologues dans les écoles). Source d'acteur, pas de presse ; absente de la fiche.
- preuves : https://www.mypetition.org/petition/enfants/intervention-psychologues-ecoles-suite-aux-suspicions/65083/actualite/9709
- type : apport_documentaire
- regle : E2/E4/E5
- action : Lire la page (E2) ; si l'apport est utile, matière data/fiches-enrichissements/FR-2026-0046.json (étape « courrier » attribuée « Le collectif… » ou bloc Acteur de terrain), puis sny-maj-fiches case + enrichir. Vérifier qu'aucun nom ni décompte n'y figure (E5).
- statut : qualifiee
- mis_a_jour_le : 2026-12-05

### RM-20261126-10 · Vic-la-Gardiole — accueil des familles par France Victimes annoncé (2025)
- emetteur : Dot, passe du 26/11/2026
- recu_le : 2026-11-26
- objet : FR-2026-0027
- observation : L'AFP (31/07/2025) rapporte qu'un accueil des familles par France Victimes était prévu en mairie, selon un gendarme. C'est une annonce, pas une réalisation ; disponibilité actuelle non établie. Les indications judiciaires d'Occitanie Tribune divergent de la dépêche : ne pas les reprendre. Ne pas confondre avec France Victimes 16 (Soyaux).
- preuves : https://www.lagazettefrance.fr/article/herault-une-assistante-d-ecole-maternelle-ecrouee-pour-viols-et-agressions-sexuelles
- type : apport_documentaire
- regle : E3/E2/F
- action : Bloc « Acteur de terrain » rédigé comme annonce attribuée (data/fiches-enrichissements/FR-2026-0027.json, sny-maj-fiches case + enrichir), ou attendre la réponse de France Victimes 34 au message préparé par Dot, qui dirait l'aide réellement disponible.
- statut : qualifiee
- mis_a_jour_le : 2026-12-05

### RM-20261205-01 · Refus de fiche réduit à un code ; incident technique présenté comme un refus
- emetteur : audit du référentiel éditorial, 05/12/2026
- recu_le : 2026-12-05
- objet : composant:scripts/proposer-premieres-fiches.mjs
- observation : « Première fiche non proposée » ne donnait que des codes (ETAT_CARTE_PERIME_OU_CONTREDIT…), avec une action fausse pour un écart d'état, et une seule alerte par affaire pour toujours. « Mise à jour de fiche non proposée » ne donnait que « BLOQUE ». « ERREUR DE GÉNÉRATION » arrivait dans le gabarit d'un refus.
- preuves : scripts/proposer-premieres-fiches.mjs ; scripts/proposer-mises-a-jour-fiches.mjs ; scripts/lib/prevenir.mjs
- type : erreur_technique
- regle : T4/F4
- action : Table unique scripts/lib/motifs.mjs (règle, classe, cause, correction) utilisée par les deux messages existants ; état lu dit (libellés fermés et média) ; incident technique nommé comme tel ; clé d'alerte incluant les codes. Aucune nouvelle notification.
- statut : en_correction
- resultat : Corrigé dans la PR du référentiel (QA : test-referentiel). À vérifier au premier message réel après fusion.
- mis_a_jour_le : 2026-12-05

### RM-20261205-02 · Vérification du site : cause devinée
- emetteur : audit du référentiel éditorial, 05/12/2026
- recu_le : 2026-12-05
- objet : composant:scripts/verifier-site.mjs
- observation : Tout écart après 12 essais était annoncé « Le build Cloudflare est peut-être en retard », y compris un site injoignable ou un contenu non conforme.
- preuves : scripts/verifier-site.mjs
- type : erreur_technique
- regle : T4
- action : Motif choisi selon l'écart réel (injoignable/HTTP = échec externe ; sinon contenu différent, aucun « Publié »).
- statut : en_correction
- resultat : Corrigé dans la PR du référentiel. À vérifier au prochain écart réel.
- mis_a_jour_le : 2026-12-05

### RM-20261205-03 · Échecs Buffer sans classe ni action ; lien d'aide Buffer perdu
- emetteur : audit du référentiel éditorial, 05/12/2026
- recu_le : 2026-12-05
- objet : composant:scripts/lib/diffusion-sociale.mjs
- observation : Le motif Buffer réel passe (PR 187/190) mais sans classe ni action ; supportUrl est demandé (lib/buffer.mjs) puis abandonné (lib/diffusion-sociale.mjs) ; les exceptions techniques du relais (lib/relais-social.mjs) ne vont qu'au journal de la CI.
- preuves : scripts/lib/diffusion-sociale.mjs ; scripts/lib/diffusion-flux.mjs ; scripts/lib/relais-social.mjs ; scripts/lib/buffer.mjs
- type : echec_publication_externe
- regle : T4/S
- action : Ajouter « échec de publication externe — vérifier ou reconnecter le canal dans Buffer ; relance par la liste versionnée » aux trois gabarits existants, avec expliquer() de scripts/lib/motifs.mjs. Fichiers du relais social travaillés par une autre conversation : non modifiés ici, à reprendre par elle.
- statut : qualifiee
- mis_a_jour_le : 2026-12-05

### RM-20261205-04 · Échec d'un workflow planifié sans message
- emetteur : audit du référentiel éditorial, 05/12/2026
- recu_le : 2026-12-05
- objet : composant:.github/workflows/sny-clics.yml
- observation : Seul sny-telegram.yml prévient en cas d'échec (étape if: failure() vers scripts/alerte-clic.mjs). sny-clics.yml exécute QA, publication et vérification toutes les 30 minutes sans alerte ; sny-cycle et sny-discovery ne laissent qu'un compteur en base.
- preuves : .github/workflows/sny-telegram.yml ; .github/workflows/sny-clics.yml ; scripts/garde-quotidien.mjs
- type : erreur_technique
- regle : T4/F4
- action : Réutiliser l'étape existante node scripts/alerte-clic.mjs dans sny-clics.yml (même message, déjà dédoublonné sur 6 h). Changement de workflow de production : PR dédiée, après fusion de celle-ci.
- statut : qualifiee
- mis_a_jour_le : 2026-12-05

### RM-20261205-05 · Digest des éléments écartés (F6) inexistant
- emetteur : audit du référentiel éditorial, 05/12/2026
- recu_le : 2026-12-05
- objet : composant:scripts/maintenance-cycle.mjs
- observation : Le mandat du 01/12 propose un digest quotidien (18 h) des non-propositions, reports et incidents. Il n'existe pas : les non-propositions sociales (SILENCE) et celles de la maintenance (data/maintenance-funnel.json) n'atteignent jamais Adrien ; les classes « preuve insuffisante » et « règle trop restrictive » restent invisibles.
- preuves : scripts/lib/relais-social.mjs ; scripts/maintenance-cycle.mjs ; docs/industrialisation/RETABLISSEMENT_01_12.md
- type : decision_humaine_manquante
- regle : F6
- action : Arbitrage A5 (référentiel §7) : la valeur 18 h est une proposition opérationnelle, jamais décidée. En attendant, `node scripts/remontees.mjs etat` donne le point des remontées sans notification.
- statut : attente_arbitrage
- mis_a_jour_le : 2026-12-05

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
