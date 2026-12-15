# Transmission du 15/12/2026 — audit documentaire Paris (PR 218)

Origine : registre Dot v36 (passes des 09–14/12 et complément Adrien / ChatGPT du 14/12) et audit SNY du 15/12 (docs/growth/AUDIT_DOCUMENTAIRE_PARIS_15_12.md).
Entrée au registre par `node scripts/remontees.mjs ajouter docs/growth/SNY_remontees_2026-12-15_paris.md` (plan, puis `--ecrire`). Aucune fiche n'est modifiée ici :
chaque correction passe par son circuit existant et son GO. Pages publiques relues le 15/12 après les publications du jour (main 00f789b).

### REMONTEE · Vandrezanne — « Situation judiciaire » décrit l'enquête administrative de la Ville
- emetteur : Dot, passe du 10/12/2026 (rappel 14/12) ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0151
- observation : La fiche servie place sous « Situation judiciaire · Enquête » l'enquête administrative confiée à l'Inspection générale de la Ville. Selon le parquet cité par l'AFP et ICI le 08/12, l'enquête pénale suit un signalement du 25/09, d'abord confiée au commissariat, puis à la brigade de protection des mineurs en novembre. L'enquête de l'Inspection générale est une mesure administrative distincte (et distincte de la commission Garapon). Aucune mise en examen établie.
- preuves : https://www.ici.fr/ile-de-france/paris-75/paris/violences-dans-le-periscolaire-parisien-de-nouvelles-plaintes-dans-une-ecole-maternelle-du-13e-arrondissement-6315799 (ICI, 08/12/2026, lu en entier) ; https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/une-quinzaine-de-plaintes-deposees-dans-une-ecole-parisienne-pour-des-faits-de-violence-sexuelle-dans-le-cadre-du-periscolaire_8320071.html (franceinfo, 08/12/2026, lu en entier) ; https://sousnosyeux.org/affaires/fr-2026-0151/ (page servie)
- type : erreur_factuelle_editoriale
- regle : E3/E2
- action : Reprise ciblée : sources ajoutées à data/fiches-sources-extra.json puis sny-maj-fiches case=FR-2026-0151 regenerer=true. Contrôle de la candidate : situation judiciaire = procédure du parquet ; enquête de la Ville en mesure institutionnelle ; aucun acquis perdu. Remplace la proposition antérieure 262e2a0845e4557b si elle est encore ouverte.
- statut : recue

### REMONTEE · Vandrezanne — périmètre : centre de loisirs Tolbiac et neuf agents sur deux structures
- emetteur : Dot, passes des 09 et 10/12/2026 ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0151
- observation : La fiche rapporte la suspension de neuf agents « de l'école Vandrezanne ». Selon le courrier de la direction des affaires scolaires du 07/12 lu par l'AFP, et selon ICI, les suspensions ou retraits couvrent les deux structures (école et centre de loisirs Tolbiac), sans ventilation. Tolbiac est un alias de la même procédure, pas une seconde affaire. Ne pas additionner agents, signalements et plaintes.
- preuves : https://www.ici.fr/ile-de-france/paris-75/paris/violences-dans-le-periscolaire-parisien-de-nouvelles-plaintes-dans-une-ecole-maternelle-du-13e-arrondissement-6315799 (ICI, 08/12/2026, lu en entier) ; https://www.rtl.fr/actu/justice-faits-divers/ca-nous-revolte-a-paris-la-colere-des-parents-apres-une-quinzaine-de-plaintes-pour-violences-sexuelles-dans-le-periscolaire-7900705137 (RTL, 08/12/2026, lu par Dot, non lu par SNY)
- type : erreur_factuelle_editoriale
- regle : E1/E2
- action : Même reprise ciblée que la remontée précédente (une seule régénération). Contrôle : « neuf agents sur les deux structures » ; Tolbiac nommé comme lieu de la même procédure.
- statut : recue

### REMONTEE · Vandrezanne — commune sans arrondissement dans les données
- emetteur : audit SNY du 15/12/2026
- recu_le : 2026-12-15
- objet : FR-2026-0151
- observation : data/cases.json porte la commune « Paris » sans arrondissement. Le point de carte a été corrigé au 40 rue Vandrezanne (PR 219, commit 59978e1), mais l'affaire reste rangée « arrondissement non précisé » dans les vues par arrondissement et le hub Paris.
- preuves : https://www.ici.fr/ile-de-france/paris-75/paris/violences-dans-le-periscolaire-parisien-de-nouvelles-plaintes-dans-une-ecole-maternelle-du-13e-arrondissement-6315799 (ICI, 08/12/2026, lu en entier : 13e arrondissement) ; data/cases.json
- type : erreur_factuelle_editoriale
- regle : E1
- action : Donnée en base : commune « Paris 13e » par migration supabase/migrations/NNN_*.sql et workflow sny-correction-donnees (confirmation GO-NNN). Aucun effet sur l'état judiciaire.
- statut : recue

### REMONTEE · Lamarck — commune sans arrondissement dans les données
- emetteur : audit SNY du 15/12/2026
- recu_le : 2026-12-15
- objet : FR-2026-0153
- observation : data/cases.json porte la commune « Paris » sans arrondissement ; le point de carte a été corrigé (PR 219). La fiche elle-même situe l'école dans le 18e arrondissement.
- preuves : https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/deux-agents-du-periscolaire-ont-ete-suspendus-pour-suspicion-de-violences-sexuelles-dans-une-ecole-parisienne-la-mairie-evoque-des-faits-d-une-extreme-gravite_8323341.html (franceinfo, 10/12/2026, lu en entier) ; https://sousnosyeux.org/affaires/fr-2026-0153/ (page servie)
- type : erreur_factuelle_editoriale
- regle : E1
- action : Même migration que FR-2026-0151 (commune « Paris 18e »), confirmation GO-NNN.
- statut : recue

### REMONTEE · Lamarck — confirmation nominative du parquet à vérifier ; état sans source
- emetteur : Dot, réserve du 14/12/2026 ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0153
- observation : La fiche écrit « selon le parquet de Paris, la brigade de protection des mineurs enquête … à l'école maternelle Lamarck ». La déclaration du parquet du 11/12 reprise par BFMTV vise « une école maternelle du 18e » ; le rapprochement avec Lamarck est plausible mais fait par les médias. Par ailleurs l'état « enquête » de data/cases.json n'a aucune source attachée. Arbitrer aussi la mention « 1 enfant » face aux déclarations du collectif.
- preuves : https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/deux-agents-du-periscolaire-ont-ete-suspendus-pour-suspicion-de-violences-sexuelles-dans-une-ecole-parisienne-la-mairie-evoque-des-faits-d-une-extreme-gravite_8323341.html (franceinfo, 10/12/2026, lu en entier) ; https://sousnosyeux.org/affaires/fr-2026-0153/ (page servie)
- type : preuve_insuffisante
- regle : E2/E3
- action : Relire la source originale de la déclaration du parquet (E2). Si le parquet ne nomme pas l'école : reprise ciblée (sny-maj-fiches case=FR-2026-0153) avec l'attribution « selon BFMTV, qui rapproche… ». Source d'état à attacher par migration GO-NNN. Aucun changement d'état.
- statut : recue

### REMONTEE · Saint-Dominique — sommation du 13/11 et plainte seulement annoncée
- emetteur : Dot, complément du 14/12/2026 ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0005
- observation : La fiche servie ne mentionne ni la sommation interpellative adressée le 13/11 par une famille pour obtenir les plannings des animateurs, ni la plainte pour entrave annoncée par son avocate (intention, aucun dépôt établi). La Ville répond avoir transmis aux enquêteurs l'ensemble des éléments demandés. Ne pas confondre avec la procédure visant les faits signalés dans l'école.
- preuves : https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/periscolaire-a-paris-une-famille-de-l-ecole-saint-dominique-somme-la-mairie-de-fournir-les-plannings-des-animateurs_8282189.html (franceinfo/AFP, 14/11/2026, lu en entier)
- type : apport_documentaire
- regle : E4/E3
- action : Reprise ciblée : source ajoutée à data/fiches-sources-extra.json puis sny-maj-fiches case=FR-2026-0005 regenerer=true. Contrôle : sommation datée du 13/11 ; plainte au conditionnel ; réponse de la Ville attribuée.
- statut : recue

### REMONTEE · Saint-Dominique — inspection générale : saisie, rapport et restitution réalisés
- emetteur : Dot, complément du 14/12/2026 ; passage du Monde transmis par Adrien le 15/12
- recu_le : 2026-12-15
- objet : FR-2026-0005
- observation : La fiche présente l'inspection comme « annoncée » (événement du 06/11). Le Monde du 12/12 rapporte qu'elle a été saisie le 30 janvier, que son rapport a été terminé en septembre et présenté début novembre ; franceinfo du 14/11 confirme une présentation aux parents début novembre. Passage du Monde consulté par ChatGPT et transmis par Adrien, non lu directement par SNY.
- preuves : https://www.lemonde.fr/societe/article/2026/12/12/pourquoi-la-ville-de-paris-n-en-finit-pas-avec-le-scandale-des-violences-dans-le-periscolaire_6821114_3224.html (Le Monde, 12/12/2026, passage accessible, transmis) ; https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/periscolaire-a-paris-une-famille-de-l-ecole-saint-dominique-somme-la-mairie-de-fournir-les-plannings-des-animateurs_8282189.html (franceinfo, 14/11/2026, lu en entier)
- type : fiche_perimee
- regle : E4/E2
- action : Même reprise ciblée que la remontée précédente. Requalifier l'annonce en réalisation (« restituée début novembre ») sur la foi de franceinfo ; les dates du 30/01 et de septembre seulement après relecture du Monde par Adrien.
- statut : recue

### REMONTEE · Boulard — interpellation de parents du 7 juillet et réponse de la CASPE
- emetteur : Dot, complément du 14/12/2026
- recu_le : 2026-12-15
- objet : FR-2026-0008
- observation : Selon Dot, Le Monde du 12/12 rapporte une interpellation de parents le 7 juillet au sujet des écoles Sarrette et Boulard sur le badge et la visibilité de l'affichage, et une réponse de la CASPE deux jours plus tard. Absent de la fiche. C'est un retour sur l'application des mesures, pas un fait de la procédure ; ne pas attribuer à Boulard la suspension de décembre à Sarrette.
- preuves : https://www.lemonde.fr/societe/article/2026/12/12/pourquoi-la-ville-de-paris-n-en-finit-pas-avec-le-scandale-des-violences-dans-le-periscolaire_6821114_3224.html (Le Monde, 12/12/2026, passage lu par Dot, non lu par SNY)
- type : preuve_insuffisante
- regle : E2/E1
- action : Lecture du passage par Adrien (périmètre exact des propos). Ensuite seulement : étape d'acteur via data/fiches-enrichissements/FR-2026-0008.json et sny-maj-fiches, ou retour transversal au hub Paris. Aucune nouvelle affaire.
- statut : recue

### REMONTEE · Grands Champs — second dossier (directeur du périscolaire, 25/09) à qualifier comme affaire sœur
- emetteur : audit SNY du 15/12/2026
- recu_le : 2026-12-15
- objet : FR-2026-0003
- observation : Le Parisien du 25/09 rapporte l'interpellation d'un directeur du périscolaire de l'école Grands Champs. Le rôle diffère de celui de FR-2026-0003 : par la règle de dédoublonnage (établissement + commune + rôle), ce serait une affaire distincte, pas une mise à jour de 0003. Absent des fichiers versionnés ; état de la file Discovery inconnu.
- preuves : https://www.leparisien.fr/paris-75/paris-75020/paris-soupconne-de-violences-sexuelles-le-directeur-du-periscolaire-dune-ecole-interpelle-devant-parents-et-enfants-25-09-2026-P6L3G7CRURADVFHDMLALWVEPBI.php (Le Parisien, 25/09/2026, non lu : index seulement)
- type : a_qualifier
- regle : E1
- action : Discovery : vérifier dans la file (signaux et propositions de nouvelles affaires) par alias « Grands Champs », « 20e », « directeur du périscolaire ». Si absente, lecture manuelle puis passage en revue Discovery (affaire sœur). Ne jamais fusionner avec 0003 ni créer de fiche directement.
- statut : recue

### REMONTEE · Sarrette, Gutenberg, Alleray — trois pistes parisiennes hors carte
- emetteur : Dot, passes des 11 et 14/12/2026 ; audit SNY du 15/12
- recu_le : 2026-12-15
- objet : hub:paris-11e
- observation : Trois pistes absentes des fichiers versionnés : Sarrette (14e, suspension rapportée le 03/12 ; la mairie distingue deux maternelles Sarrette, ne pas deviner laquelle) ; Gutenberg (15e, selon Le Monde une enquête lancée en novembre pour des faits signalés en mai, nature et établissement exact à confirmer) ; Alleray (15e, maternelle, signalement fin septembre, franceinfo du 19/10 lu). Ne pas fusionner Sarrette avec Boulard.
- preuves : https://www.leparisien.fr/paris-75/il-y-aura-toujours-des-signalements-limpuissance-de-la-ville-de-paris-apres-un-nouveau-scandale-a-lecole-sarrette-10-12-2026-K6WZKEJABFB6JMMWL6CBMIXNIQ.php (Le Parisien, 10/12/2026, passage accessible lu par Dot) ; https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/info-radio-france-des-violences-sexuelles-signalees-dans-le-periscolaire-d-une-maternelle-du-15e-arrondissement-apres-une-premiere-alerte-en-septembre_8243788.html (franceinfo, 19/10/2026, lu en entier) ; https://www.lemonde.fr/societe/article/2026/12/12/pourquoi-la-ville-de-paris-n-en-finit-pas-avec-le-scandale-des-violences-dans-le-periscolaire_6821114_3224.html (Le Monde, passage transmis)
- type : a_qualifier
- regle : E1
- action : Discovery, une piste à la fois : vérifier la file par alias (Sarrette, rue Sarrette, Gutenberg, Alleray, arrondissement) avant toute nouvelle recherche ; sinon revue Discovery. Aucune fiche créée directement ; destination hub Paris seulement après publication d'une affaire.
- statut : recue

### REMONTEE · Paris — plan sanitaires : ligne budgétaire 2027 (projet)
- emetteur : Dot, passe du 13/12/2026
- recu_le : 2026-12-15
- objet : hub:paris-11e
- observation : Le projet de budget primitif 2027 (annexe investissements, p. 43) prévoit 10 M€ en autorisations de programme pour le « Plan sanitaires » des affaires scolaires, soumis au Conseil de Paris des 15–18/12. Le dossier périscolaire relu cite le plan d'avril, pas cette ligne. Projet, pas dépense constatée ; distinct du budget d'emplois ; pas une enveloppe du seul 11e.
- preuves : https://cdn.paris.fr/paris/2026/12/10/20261209_budget_primitif_2027_ville_de_paris_investissements_localises-vXi2.PDF (Ville de Paris, 09/12/2026, p. 43, lu par Dot, non lu par SNY)
- type : apport_documentaire
- regle : E2/E4
- action : Complément de Hub (dossier_editorial.reponses, référentiel unique lu par le hub Paris) : preparer-hub.mjs paris-11e --maj après le vote, un seul jalon attribué, niveau « décision » seulement si le vote est confirmé.
- statut : recue
