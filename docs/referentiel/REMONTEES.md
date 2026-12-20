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

### RM-20261215-01 · Vandrezanne — « Situation judiciaire » décrit l'enquête administrative de la Ville
- emetteur : Dot, passe du 10/12/2026 (rappel 14/12) ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0151
- observation : La fiche servie place sous « Situation judiciaire · Enquête » l'enquête administrative confiée à l'Inspection générale de la Ville. Selon le parquet cité par l'AFP et ICI le 08/12, l'enquête pénale suit un signalement du 25/09, d'abord confiée au commissariat, puis à la brigade de protection des mineurs en novembre. L'enquête de l'Inspection générale est une mesure administrative distincte (et distincte de la commission Garapon). Aucune mise en examen établie.
- preuves : https://www.ici.fr/ile-de-france/paris-75/paris/violences-dans-le-periscolaire-parisien-de-nouvelles-plaintes-dans-une-ecole-maternelle-du-13e-arrondissement-6315799 (ICI, 08/12/2026, lu en entier) ; https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/une-quinzaine-de-plaintes-deposees-dans-une-ecole-parisienne-pour-des-faits-de-violence-sexuelle-dans-le-cadre-du-periscolaire_8320071.html (franceinfo, 08/12/2026, lu en entier) ; https://sousnosyeux.org/affaires/fr-2026-0151/ (page servie)
- type : erreur_factuelle_editoriale
- regle : E3/E2
- action : [qualification automatique 2026-12-15] fiche : sny-maj-fiches case=FR-2026-0151 regenerer=true → GO Telegram ; si l’erreur a été diffusée : retrait social (diffuser-social) · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Reprise ciblée : sources ajoutées à data/fiches-sources-extra.json puis sny-maj-fiches case=FR-2026-0151 regenerer=true. Contrôle de la candidate : situation judiciaire = procédure du parquet ; enquête de la Ville en mesure institutionnelle ; aucun acquis perdu. Remplace la proposition antérieure 262e2a0845e4557b si elle est encore ouverte.
- statut : qualifiee
- mis_a_jour_le : 2026-12-15

### RM-20261215-02 · Vandrezanne — périmètre : centre de loisirs Tolbiac et neuf agents sur deux structures
- emetteur : Dot, passes des 09 et 10/12/2026 ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0151
- observation : La fiche rapporte la suspension de neuf agents « de l'école Vandrezanne ». Selon le courrier de la direction des affaires scolaires du 07/12 lu par l'AFP, et selon ICI, les suspensions ou retraits couvrent les deux structures (école et centre de loisirs Tolbiac), sans ventilation. Tolbiac est un alias de la même procédure, pas une seconde affaire. Ne pas additionner agents, signalements et plaintes.
- preuves : https://www.ici.fr/ile-de-france/paris-75/paris/violences-dans-le-periscolaire-parisien-de-nouvelles-plaintes-dans-une-ecole-maternelle-du-13e-arrondissement-6315799 (ICI, 08/12/2026, lu en entier) ; https://www.rtl.fr/actu/justice-faits-divers/ca-nous-revolte-a-paris-la-colere-des-parents-apres-une-quinzaine-de-plaintes-pour-violences-sexuelles-dans-le-periscolaire-7900705137 (RTL, 08/12/2026, lu par Dot, non lu par SNY)
- type : erreur_factuelle_editoriale
- regle : E1/E2
- action : [qualification automatique 2026-12-15] fiche : sny-maj-fiches case=FR-2026-0151 regenerer=true → GO Telegram ; si l’erreur a été diffusée : retrait social (diffuser-social) · affaire publiée ; preuve nouvelle pour la fiche ; preuve non lue par l’émetteur : relecture SNY obligatoire avant tout usage (E2) · suggestion de l’émetteur : Même reprise ciblée que la remontée précédente (une seule régénération). Contrôle : « neuf agents sur les deux structures » ; Tolbiac nommé comme lieu de la même procédure.
- statut : qualifiee
- mis_a_jour_le : 2026-12-15

### RM-20261215-03 · Vandrezanne — commune sans arrondissement dans les données
- emetteur : audit SNY du 15/12/2026
- recu_le : 2026-12-15
- objet : FR-2026-0151
- observation : data/cases.json porte la commune « Paris » sans arrondissement. Le point de carte a été corrigé au 40 rue Vandrezanne (PR 219, commit 59978e1), mais l'affaire reste rangée « arrondissement non précisé » dans les vues par arrondissement et le hub Paris.
- preuves : https://www.ici.fr/ile-de-france/paris-75/paris/violences-dans-le-periscolaire-parisien-de-nouvelles-plaintes-dans-une-ecole-maternelle-du-13e-arrondissement-6315799 (ICI, 08/12/2026, lu en entier : 13e arrondissement) ; data/cases.json
- type : erreur_factuelle_editoriale
- regle : E1
- action : [qualification automatique 2026-12-15] fiche : sny-maj-fiches case=FR-2026-0151 regenerer=true → GO Telegram ; si l’erreur a été diffusée : retrait social (diffuser-social) · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Donnée en base : commune « Paris 13e » par migration supabase/migrations/NNN_*.sql et workflow sny-correction-donnees (confirmation GO-NNN). Aucun effet sur l'état judiciaire.
- statut : qualifiee
- mis_a_jour_le : 2026-12-15

### RM-20261215-04 · Lamarck — commune sans arrondissement dans les données
- emetteur : audit SNY du 15/12/2026
- recu_le : 2026-12-15
- objet : FR-2026-0153
- observation : data/cases.json porte la commune « Paris » sans arrondissement ; le point de carte a été corrigé (PR 219). La fiche elle-même situe l'école dans le 18e arrondissement.
- preuves : https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/deux-agents-du-periscolaire-ont-ete-suspendus-pour-suspicion-de-violences-sexuelles-dans-une-ecole-parisienne-la-mairie-evoque-des-faits-d-une-extreme-gravite_8323341.html (franceinfo, 10/12/2026, lu en entier) ; https://sousnosyeux.org/affaires/fr-2026-0153/ (page servie)
- type : erreur_factuelle_editoriale
- regle : E1
- action : [qualification automatique 2026-12-15] fiche : sny-maj-fiches case=FR-2026-0153 regenerer=true → GO Telegram ; si l’erreur a été diffusée : retrait social (diffuser-social) · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Même migration que FR-2026-0151 (commune « Paris 18e »), confirmation GO-NNN.
- statut : qualifiee
- mis_a_jour_le : 2026-12-15

### RM-20261215-05 · Lamarck — confirmation nominative du parquet à vérifier ; état sans source
- emetteur : Dot, réserve du 14/12/2026 ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0153
- observation : La fiche écrit « selon le parquet de Paris, la brigade de protection des mineurs enquête … à l'école maternelle Lamarck ». La déclaration du parquet du 11/12 reprise par BFMTV vise « une école maternelle du 18e » ; le rapprochement avec Lamarck est plausible mais fait par les médias. Par ailleurs l'état « enquête » de data/cases.json n'a aucune source attachée. Arbitrer aussi la mention « 1 enfant » face aux déclarations du collectif.
- preuves : https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/deux-agents-du-periscolaire-ont-ete-suspendus-pour-suspicion-de-violences-sexuelles-dans-une-ecole-parisienne-la-mairie-evoque-des-faits-d-une-extreme-gravite_8323341.html (franceinfo, 10/12/2026, lu en entier) ; https://sousnosyeux.org/affaires/fr-2026-0153/ (page servie)
- type : preuve_insuffisante
- regle : E2/E3
- action : [qualification automatique 2026-12-15] Maintenance : revue de la preuve (E2) ; HOLD de surface (data/publication-holds.json) si l’information servie est en cause · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Relire la source originale de la déclaration du parquet (E2). Si le parquet ne nomme pas l'école : reprise ciblée (sny-maj-fiches case=FR-2026-0153) avec l'attribution « selon BFMTV, qui rapproche… ». Source d'état à attacher par migration GO-NNN. Aucun changement d'état.
- statut : qualifiee
- mis_a_jour_le : 2026-12-15

### RM-20261215-06 · Saint-Dominique — sommation du 13/11 et plainte seulement annoncée
- emetteur : Dot, complément du 14/12/2026 ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0005
- observation : La fiche servie ne mentionne ni la sommation interpellative adressée le 13/11 par une famille pour obtenir les plannings des animateurs, ni la plainte pour entrave annoncée par son avocate (intention, aucun dépôt établi). La Ville répond avoir transmis aux enquêteurs l'ensemble des éléments demandés. Ne pas confondre avec la procédure visant les faits signalés dans l'école.
- preuves : https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/periscolaire-a-paris-une-famille-de-l-ecole-saint-dominique-somme-la-mairie-de-fournir-les-plannings-des-animateurs_8282189.html (franceinfo/AFP, 14/11/2026, lu en entier)
- type : apport_documentaire
- regle : E4/E3
- action : [qualification automatique 2026-12-15] fiche : matière data/fiches-enrichissements/FR-2026-0005.json puis sny-maj-fiches case={id} (enrichir) → GO Telegram · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Reprise ciblée : source ajoutée à data/fiches-sources-extra.json puis sny-maj-fiches case=FR-2026-0005 regenerer=true. Contrôle : sommation datée du 13/11 ; plainte au conditionnel ; réponse de la Ville attribuée.
- statut : qualifiee
- mis_a_jour_le : 2026-12-15

### RM-20261215-07 · Saint-Dominique — inspection générale : saisie, rapport et restitution réalisés
- emetteur : Dot, complément du 14/12/2026 ; passage du Monde transmis par Adrien le 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0005
- observation : La fiche présente l'inspection comme « annoncée » (événement du 06/11). Le Monde du 12/12 rapporte qu'elle a été saisie le 30 janvier, que son rapport a été terminé en septembre et présenté début novembre ; franceinfo du 14/11 confirme une présentation aux parents début novembre. Passage du Monde consulté par ChatGPT et transmis par Adrien, non lu directement par SNY.
- preuves : https://www.lemonde.fr/societe/article/2026/12/12/pourquoi-la-ville-de-paris-n-en-finit-pas-avec-le-scandale-des-violences-dans-le-periscolaire_6821114_3224.html (Le Monde, 12/12/2026, passage accessible, transmis) ; https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/periscolaire-a-paris-une-famille-de-l-ecole-saint-dominique-somme-la-mairie-de-fournir-les-plannings-des-animateurs_8282189.html (franceinfo, 14/11/2026, lu en entier)
- type : fiche_perimee
- regle : E4/E2
- action : [qualification automatique 2026-12-15] fiche : URL ajoutée à data/fiches-sources-extra.json puis sny-maj-fiches case=FR-2026-0005 regenerer=true → GO Telegram · affaire publiée ; preuve nouvelle pour la fiche · suggestion de l’émetteur : Même reprise ciblée que la remontée précédente. Requalifier l'annonce en réalisation (« restituée début novembre ») sur la foi de franceinfo ; les dates du 30/01 et de septembre seulement après relecture du Monde par Adrien.
- statut : qualifiee
- mis_a_jour_le : 2026-12-15

### RM-20261215-08 · Boulard — interpellation de parents du 7 juillet et réponse de la CASPE
- emetteur : Dot, complément du 14/12/2026
- recu_le : 2026-12-15
- objet : FR-2026-0008
- observation : Selon Dot, Le Monde du 12/12 rapporte une interpellation de parents le 7 juillet au sujet des écoles Sarrette et Boulard sur le badge et la visibilité de l'affichage, et une réponse de la CASPE deux jours plus tard. Absent de la fiche. C'est un retour sur l'application des mesures, pas un fait de la procédure ; ne pas attribuer à Boulard la suspension de décembre à Sarrette.
- preuves : https://www.lemonde.fr/societe/article/2026/12/12/pourquoi-la-ville-de-paris-n-en-finit-pas-avec-le-scandale-des-violences-dans-le-periscolaire_6821114_3224.html (Le Monde, 12/12/2026, passage lu par Dot, non lu par SNY)
- type : preuve_insuffisante
- regle : E2/E1
- action : [qualification automatique 2026-12-15] Maintenance : revue de la preuve (E2) ; HOLD de surface (data/publication-holds.json) si l’information servie est en cause · affaire publiée ; preuve nouvelle pour la fiche ; preuve non lue par l’émetteur : relecture SNY obligatoire avant tout usage (E2) · suggestion de l’émetteur : Lecture du passage par Adrien (périmètre exact des propos). Ensuite seulement : étape d'acteur via data/fiches-enrichissements/FR-2026-0008.json et sny-maj-fiches, ou retour transversal au hub Paris. Aucune nouvelle affaire.
- statut : qualifiee
- mis_a_jour_le : 2026-12-15

### RM-20261215-09 · Grands Champs — second dossier (directeur du périscolaire, 25/09) à qualifier comme affaire sœur
- emetteur : audit SNY du 15/12/2026
- recu_le : 2026-12-15
- objet : FR-2026-0003
- observation : Le Parisien du 25/09 rapporte l'interpellation d'un directeur du périscolaire de l'école Grands Champs. Le rôle diffère de celui de FR-2026-0003 : par la règle de dédoublonnage (établissement + commune + rôle), ce serait une affaire distincte, pas une mise à jour de 0003. Absent des fichiers versionnés ; état de la file Discovery inconnu.
- preuves : https://www.leparisien.fr/paris-75/paris-75020/paris-soupconne-de-violences-sexuelles-le-directeur-du-periscolaire-dune-ecole-interpelle-devant-parents-et-enfants-25-09-2026-P6L3G7CRURADVFHDMLALWVEPBI.php (Le Parisien, 25/09/2026, non lu : index seulement)
- type : a_qualifier
- regle : E1
- action : [qualification automatique 2026-12-15] circuit à déterminer · affaire publiée ; preuve nouvelle pour la fiche ; preuve non lue par l’émetteur : relecture SNY obligatoire avant tout usage (E2) · suggestion de l’émetteur : Discovery : vérifier dans la file (signaux et propositions de nouvelles affaires) par alias « Grands Champs », « 20e », « directeur du périscolaire ». Si absente, lecture manuelle puis passage en revue Discovery (affaire sœur). Ne jamais fusionner avec 0003 ni créer de fiche directement.
- statut : recue
- mis_a_jour_le : 2026-12-15

### RM-20261215-10 · Sarrette, Gutenberg, Alleray — trois pistes parisiennes hors carte
- emetteur : Dot, passes des 11 et 14/12/2026 ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : hub:paris-11e
- observation : Trois pistes absentes des fichiers versionnés : Sarrette (14e, suspension rapportée le 03/12 ; la mairie distingue deux maternelles Sarrette, ne pas deviner laquelle) ; Gutenberg (15e, selon Le Monde une enquête lancée en novembre pour des faits signalés en mai, nature et établissement exact à confirmer) ; Alleray (15e, maternelle, signalement fin septembre, franceinfo du 19/10 lu). Ne pas fusionner Sarrette avec Boulard.
- preuves : https://www.leparisien.fr/paris-75/il-y-aura-toujours-des-signalements-limpuissance-de-la-ville-de-paris-apres-un-nouveau-scandale-a-lecole-sarrette-10-12-2026-K6WZKEJABFB6JMMWL6CBMIXNIQ.php (Le Parisien, 10/12/2026, passage accessible lu par Dot) ; https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/info-radio-france-des-violences-sexuelles-signalees-dans-le-periscolaire-d-une-maternelle-du-15e-arrondissement-apres-une-premiere-alerte-en-septembre_8243788.html (franceinfo, 19/10/2026, lu en entier) ; https://www.lemonde.fr/societe/article/2026/12/12/pourquoi-la-ville-de-paris-n-en-finit-pas-avec-le-scandale-des-violences-dans-le-periscolaire_6821114_3224.html (Le Monde, passage transmis)
- type : a_qualifier
- regle : E1
- action : [qualification automatique 2026-12-15] Hub : node scripts/preparer-hub.mjs paris-11e --maj → GO Telegram · — · suggestion de l’émetteur : Discovery, une piste à la fois : vérifier la file par alias (Sarrette, rue Sarrette, Gutenberg, Alleray, arrondissement) avant toute nouvelle recherche ; sinon revue Discovery. Aucune fiche créée directement ; destination hub Paris seulement après publication d'une affaire.
- statut : recue
- mis_a_jour_le : 2026-12-15

### RM-20261215-11 · Paris — plan sanitaires : ligne budgétaire 2027 (projet)
- emetteur : Dot, passe du 13/12/2026
- recu_le : 2026-12-15
- objet : hub:paris-11e
- observation : Le projet de budget primitif 2027 (annexe investissements, p. 43) prévoit 10 M€ en autorisations de programme pour le « Plan sanitaires » des affaires scolaires, soumis au Conseil de Paris des 15–18/12. Le dossier périscolaire relu cite le plan d'avril, pas cette ligne. Projet, pas dépense constatée ; distinct du budget d'emplois ; pas une enveloppe du seul 11e.
- preuves : https://cdn.paris.fr/paris/2026/12/10/20261209_budget_primitif_2027_ville_de_paris_investissements_localises-vXi2.PDF (Ville de Paris, 09/12/2026, p. 43, lu par Dot, non lu par SNY)
- type : apport_documentaire
- regle : E2/E4
- action : [qualification automatique 2026-12-15] Hub : node scripts/preparer-hub.mjs paris-11e --maj → GO Telegram · preuve non lue par l’émetteur : relecture SNY obligatoire avant tout usage (E2) · suggestion de l’émetteur : Complément de Hub (dossier_editorial.reponses, référentiel unique lu par le hub Paris) : preparer-hub.mjs paris-11e --maj après le vote, un seul jalon attribué, niveau « décision » seulement si le vote est confirmé.
- statut : qualifiee
- mis_a_jour_le : 2026-12-15

### RM-20261218-01 · QA — régressions introduites directement sur main non détectées (constats invisibles, échec hérité attribué à une PR)
- emetteur : réception de la PR 218, 18/12/2026
- recu_le : 2026-12-18
- objet : composant:scripts/qa/run-all.mjs
- observation : Le 17/12, la CI de la PR 218 (pages éditoriales, sans lien avec le social) est rouge : test-format-abonnement échoue parce qu'une mise à jour de fiche validée sur main (FR-2026-0154, e722bfb9) a ajouté une source. main porte l'échec seul ; aucune QA ne tourne sur les commits du bot. sny-clics a bien fermé la porte sociale et alerté, mais sans dire quel commit ni que les PR ouvertes hériteraient de l'échec. Plus grave : cinq constats du banc social (non bloquant, T3) sont rouges depuis le 10/12 (3b088d8b, régression du composeur X) sans que personne ne les voie : un constat non bloquant n'est lu par aucun circuit.
- preuves : https://github.com/06adretn11/sousnosyeux/actions/runs/50083966256 (CI qa de la PR 218, 17/12, lu en entier) ; https://github.com/06adretn11/sousnosyeux/actions/runs/50266862016 (sny-clics du 18/12 : QA_SOCIAL_FAILED, alerte envoyée, lu en entier) ; https://github.com/06adretn11/sousnosyeux/pull/224 (correctif et analyse)
- type : erreur_technique
- regle : T4
- action : Échecs corrigés par la PR 224 (fusionnée le 18/12). GO d'Adrien du 18/12 sur les trois orientations, mises en œuvre par la PR 225 sans nouveau workflow : (1) constats du banc joints à l'alerte existante, jamais répétés sans constat nouveau ; (2) commits possibles situés : suspect principal, hypothèses ou cause indéterminée ; « établi » réservé à une reproduction avant/après (lecture GitHub, aucune base, pas de bisection) ; (3) sny-qa-pr dit « hérité de main » en cas d'échec. Banc maintenu non bloquant. Vérifier en production au premier constat réel.
- statut : en_correction
- mis_a_jour_le : 2026-12-18

### RM-20261218-02 · QA — distinguer tests fonctionnels sur données stables et contrôles de conformité sur le corpus réel
- emetteur : arbitrage d'Adrien sur RM-20261218-01, 18/12/2026
- recu_le : 2026-12-18
- objet : composant:scripts/qa/test-format-abonnement.mjs
- observation : Des tests fonctionnels du moteur social lisent le corpus réel (data/hub-matiere, data/cases.json). test-format-abonnement, bloquant, a échoué le 17/12 parce qu'une mise à jour de fiche validée (FR-2026-0154) a ajouté une source : le moteur n'avait pas changé. Le banc pilote mêle de même des assertions de comportement et des constats sur les fiches réelles. Un test fonctionnel doit porter sur des fixtures figées (il juge le code) ; un contrôle de conformité sur le corpus réel juge les données, dont la correction relève d'une décision humaine.
- preuves : https://github.com/06adretn11/sousnosyeux/commit/e722bfb9 (mise à jour de FR-2026-0154 du 17/12) ; https://github.com/06adretn11/sousnosyeux/pull/224 (échec n° 1 : test obsolète, réaligné sur la règle)
- type : regle_restrictive_ou_ambigue
- regle : T4
- action : Besoin inscrit, non développé. À instruire : inventaire des tests qui lisent le corpus réel, puis pour chacun fixture figée (fonctionnel, bloquant) ou contrôle de conformité (constat, non bloquant). Aucun test désactivé ni affaibli. PR dédiée après GO d'Adrien.
- statut : qualifiee
- mis_a_jour_le : 2026-12-18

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
- resultat : 20/12/2026 — 2e cas (révision FR-2026-0153, proposition ad929656, sans ajout) traité par la PR 242 (GO d'Adrien, fusion 657f6545) : paliers ultimes raccourcissant motifs et inconnues (« … » visible), « + N autre(s) retrait(s) », aperçu complet lié ; 0151 et 0153 envoyées (messages 2330 et 2331, run 50628381840). Reste ouvert : corrections ciblées aux justifications distinctes et longues.
- statut : qualifiee
- mis_a_jour_le : 2026-12-20

### RM-20261220-01 · Fiches — bloc Suite (lignes « mesure ») désaligné de la chronologie sur 22 fiches approuvées
- emetteur : agent SNY — contrôle de non-régression de la PR 241 (20/12/2026)
- recu_le : 2026-12-20
- objet : composant:scripts/lib/enrichissement.mjs
- observation : Sur 61 fiches approuvées avec un bloc Suite, 22 ont des lignes « Mesure institutionnelle / Mesure annoncée » différentes de ce que donne leur chronologie (lignesMesures, même règle que le composeur). 6 lignes sont PÉRIMÉES (texte absent de la chronologie approuvée) : POC-10 (Le Parisien 10/03, France Inter), FR-2026-0002 (Le Monde, réunion du 16 octobre), FR-2026-0005 (communication municipale, suspension), FR-2026-0144 (ICI, familles prévenues le 5 novembre), FR-2026-0146 (actu.fr, DASEN), FR-2026-0149 (parquet, suspension). Les 16 autres ne diffèrent que par la sélection ou l'ordre (ajouts d'étapes après approbation non répercutés), dont FR-2026-0024, d'abord comptée périmée puis reclassée : sa ligne, rédigée à la main, réunit deux étapes réelles. Cause : seule la révision rédigée recalcule le bloc Suite depuis la PR 241 ; les ajouts d'étapes, corrections ciblées et approbations antérieures ne le font pas.
- preuves : https://github.com/06adretn11/sousnosyeux/pull/241 (correctif limité aux révisions) ; contrôle local sur data/hub-matiere/isoles.json de main 657f6545 (20/12/2026)
- type : erreur_technique
- regle : T4
- action : [qualification automatique 2026-12-20] PR corrective + scénario au banc (scripts/qa/test-banc-reference.mjs) · — · suggestion de l’émetteur : Backlog de maintenance, hors périmètre de la livraison 0151/0153 (arbitrage d'Adrien, 20/12). Piste : recalculer les lignes « mesure » à chaque enrichissement (pas seulement en révision), puis traiter les 6 lignes périmées par le circuit enrichir (une proposition Telegram par fiche, GO d'Adrien). Aucune fiche modifiée à ce stade.
- statut : qualifiee
- mis_a_jour_le : 2026-12-20
