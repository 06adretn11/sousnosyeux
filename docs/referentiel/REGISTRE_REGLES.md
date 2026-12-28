# Registre exécutable des règles

> Généré par `node scripts/referentiel/registre.mjs ecrire` depuis `scripts/referentiel/registre-source.mjs`. Ne pas éditer à la main.
> Une décision reste **ouverte** tant qu’elle n’est pas « vérifiée » (contenu servi ou diffusé contrôlé). « Testée » = tests locaux et CI ; aucune n’est déclarée en production sans preuve.

| Règle | Entrée | Divergence | Mode | Surfaces | Cycle | Tests (banc) | Preuve de production |
|---|---|---|---|---|---|---|---|
| E1/C | E1-RATTACHEMENT-SANS-ETABLISSEMENT | D1 | deterministe | maintenance, discovery, fiche | testee_local | 2 script(s) · B09, B10 | — |
| E1/C | E1-PERIMETRE-ACCUEIL-DOMICILE | PER-04 (non implémentée avant le 05/12) | deterministe | discovery, carte | testee_local | 0 script(s) · B11 | — |
| E1/C | E1-SCORE-PREMIERE-ADMISSION | D7 | parametrable | carte | testee_local | 2 script(s) · B13 | — |
| E2/C,F,H | E2-ACCES-LECTURE-PARTIELLE | D2 | parametrable | fiche, maintenance, hub, site, social | testee_local | 4 script(s) · B05, B06, B07, B08 | — |
| E3/C,F | E3-ETAT-CARTE-NON-VETO | D4 | deterministe | fiche, maintenance | testee_local | 1 script(s) · B01, B02, B03, B04 | — |
| E3/F | E3-PRECISION-DES-DATES | D9 | deterministe | fiche | testee_local | 2 script(s) · B16 | — |
| E4/F | E4-REALISATION-D-UNE-ANNONCE | AUCUN_EVENEMENT_JUDICIAIRE | deterministe | fiche, maintenance | testee_local | 2 script(s) · B14 | — |
| E5/C,F,H,S | E5-PROTECTION-DES-PERSONNES | D5 · arbitrage A1 | deterministe | fiche, hub, social, site | testee_local | 1 script(s) · B18 | — |
| E5/S | E5-ROLE-ADMIS-SOCIAL | D8 | deterministe | social | testee_local | 1 script(s) · B21 | — |
| F1/H | F1-HUB-ABSENCE-DE-BLOC | D6 | deterministe | hub | testee_local | 3 script(s) · B17 | — |
| F5/C,F,H,S | F5-HOLD-PERIMETRE | D3 | parametrable | carte, etat, fiche, hub, social, enrichissement | testee_local | 3 script(s) · B12, B22 | — |
| F5/F | F5-APPROUVE-JAMAIS-PERDU | — | deterministe | fiche | deployee | 1 script(s) · B15 | — |
| T3/S | T3-ISOLEMENT-SOCIAL-WEB | D10 | deterministe | social, site | testee_local | 1 script(s) · B19 | — |
| T4/C,F,H,S | T4-MOTIF-EXPLIQUE | — | deterministe | fiche, maintenance, site | testee_local | 1 script(s) · B20 | — |
| E2/C,F,H | E2-PERTINENCE-ET-SENS | — | semantique | fiche, hub | deployee | 1 script(s) | — |
| F2/C,F,S | F2-SENS-DES-BOUTONS | — | deterministe | discovery, fiche, social | deployee | 4 script(s) | — |
| T1/F,H | T1-VERSION-AUTORISEE | — | deterministe | fiche, hub | deployee | 4 script(s) | — |
| E3/C,F | E3-PROCEDURE-JUDICIAIRE | — | deterministe | fiche, carte, etat | deployee | 4 script(s) | — |
| F1/F,H | F1-DESTINATIONS | — | deterministe | fiche, hub | deployee | 3 script(s) | — |
| E2/C,F,H,S | E2-ATTRIBUTION-ET-PORTEE | — | deterministe | fiche, hub, social | deployee | 3 script(s) | — |
| E4/F | E4-ACQUIS-CONSERVES | — | deterministe | fiche | deployee | 2 script(s) | — |
| E5/C | E5-ADRESSE-PERSONNELLE | — | deterministe | carte | deployee | 1 script(s) | — |
| E3/S | E3-SOCIAL-DATES | SOC-NON-DATE (tranché) | redactionnel | social | testee_local | 3 script(s) | — |
| E3/S | E3-SOCIAL-PROCES-ET-STATUTS | arbitrage du 03/12 (remplacé) | deterministe | social | testee_local | 2 script(s) | — |
| E4/S | E4-SOCIAL-FRAICHEUR | — | deterministe | social | testee_local | 3 script(s) | — |
| E4/S | E4-SOCIAL-FOND-PERENNE | — | deterministe | social | testee_local | 2 script(s) | — |
| E4/S | E4-SOCIAL-PAUSES | — | deterministe | social | testee_local | 3 script(s) | — |

## Détail

### E1-RATTACHEMENT-SANS-ETABLISSEMENT (E1)

- **Décision** (ID-01, PER-02, PER-05, 2026-12-01) : Commune obligatoire par défaut ; le nom de l’établissement ne l’est pas dans certains cas, notamment les petites communes ; si trop flou = REVIEW ; nom ou arrondissement si grande ville.
- **Comportement attendu** : Affaire non nommée + éléments concordants (commune associée au rôle, département, rôle, marqueur judiciaire) → rattachement DOUTEUX arbitré par un humain, jamais une preuve automatique ; affaire nommée absente de l’article → NON_RATTACHABLE (Discovery : voisine → REVIEW).
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/etat-affaire.mjs`, `scripts/lib/preuve-claim.mjs`, `scripts/lib/resolver.mjs`, `scripts/lib/fiche-sources.mjs`
- **Contrôles** : rattacher() → DOUTEUX ; preuve-claim : RATTACHEMENT_SANS_ETABLISSEMENT_A_ARBITRER
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-routage.mjs`, `scripts/qa/test-resolver.mjs`, B09, B10
- **Cycle** : testee_local · empreinte f48d3d6c1750 (évaluée le 2026-12-05)

### E1-PERIMETRE-ACCUEIL-DOMICILE (E1)

- **Décision** (PER-04, 2026-12-01) : Faire rentrer d’autres types d’affaires est une décision éditoriale structurante = conserver ces affaires en base sans publier à ce stade.
- **Comportement attendu** : Accueil à domicile : conservé en base, jamais de « VALIDER ET PUBLIER » ni de publication.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/publication-gates.mjs`, `scripts/lib/qualifier-signal.mjs`
- **Contrôles** : evaluerPublication : hors périmètre (PER-04)
- **Instructions agent/LLM** : aucune concernée
- **Tests** : B11
- **Cycle** : testee_local · empreinte 54b0c4827fa3 (évaluée le 2026-12-05)

### E1-SCORE-PREMIERE-ADMISSION (E1)

- **Décision** (PER-01, 2026-12-01) : Score minimal 8/10 ; cinq critères booléens de 2 points ; le score vaut pour la première admission.
- **Comportement attendu** : Le seuil s’applique à l’entrée sur la carte ; une affaire déjà servie n’en sort que par un retrait (statut, revue « retirer », HOLD = gel).
- **Mode** : parametrable — contrôle pur dont la valeur vit dans data/parametres-editoriaux.json
- **Composants** : `scripts/project-public.mjs`, `scripts/lib/publication-gates.mjs`, `scripts/qa/check-projection.mjs`
- **Contrôles** : projeter({admises}) ; check-projection C / H bis
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-publication.mjs`, `scripts/qa/test-publication-autonome.mjs`, B13
- **Cycle** : testee_local · empreinte 87d192eaed7b (évaluée le 2026-12-05)

### E2-ACCES-LECTURE-PARTIELLE (E2)

- **Décision** (SRC-04, SRC-05, SRC-06, HUB-01, 2026-12-01) : Une lecture partielle qui donne une information complète est légitime ; en cas de doute, corroborer par une autre source ou ne pas utiliser ; une source payante lisible en partie peut être utilisée et citée dans les fiches et Hubs.
- **Comportement attendu** : Paywall ≠ veto ; lecture partielle exploitable ; jamais un passage non lu (média payant sans mur reconnu = inaccessible) ; le lien payant reste exclu du seul social.
- **Mode** : parametrable — contrôle pur dont la valeur vit dans data/parametres-editoriaux.json
- **Composants** : `data/parametres-editoriaux.json`, `scripts/lib/parametres.mjs`, `scripts/lib/fiche-sources.mjs`, `scripts/lib/fiche-composer.mjs`, `scripts/lib/fiche-miseajour.mjs`, `scripts/lib/fiche-page.mjs`, `scripts/lib/hub-brouillon.mjs`, `scripts/lib/hub-publication.mjs`, `web/src/lib/territoires.ts`, `scripts/lib/social-editorial.mjs`
- **Contrôles** : classerAcces() ; exploitable() ; payantExclu(media, surface)
- **Instructions agent/LLM** : scripts/lib/fiche-extraction.mjs (SYSTEME : seul le texte transmis est lu ; citation littérale)
- **Tests** : `scripts/qa/test-fiche-maj.mjs`, `scripts/qa/test-hub-et-pistes.mjs`, `scripts/qa/test-hub-publication.mjs`, `scripts/qa/test-maj-17-11.mjs`, B05, B06, B07, B08
- **Cycle** : testee_local · empreinte 4d8c91cae2e2 (évaluée le 2026-12-05)

### E3-ETAT-CARTE-NON-VETO (E3)

- **Décision** (JUD-02, JUD-03, 2026-12-01) : Cet état stocké ne devient pas un veto contre l’information nouvelle.
- **Comportement attendu** : État plus avancé établi par une preuve citée → fiche proposable à l’état des sources (point majeur), transition proposée à la Maintenance ; contradiction de même rang ou état sans citation → bloqué.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/fiche-composer.mjs`, `scripts/proposer-premieres-fiches.mjs`, `scripts/proposer-mises-a-jour-fiches.mjs`
- **Contrôles** : composer : ETAT_CARTE_EN_RETARD / ETAT_CARTE_PERIME_OU_CONTREDIT
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-generer-fiche.mjs`, B01, B02, B03, B04
- **Cycle** : testee_local · empreinte af13f9453f25 (évaluée le 2026-12-05)

### E3-PRECISION-DES-DATES (E3)

- **Décision** (DAT-01, DAT-02, DAT-03, DAT-04, 2026-12-01) : Une date approximative suffit si la source et le statut procédural sont clairs ; une précision mensuelle ou une date de source peut apparaître sans bloquer.
- **Comportement attendu** : Date au jour, au mois ou à l’année selon la source ; date d’article jamais présentée comme date des faits ; date malformée refusée.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/enrichissement.mjs`, `scripts/lib/fiche-rendu.mjs`, `scripts/lib/chronologie.mjs`
- **Contrôles** : problemeDate()
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-precision-dates-enrichissement.mjs`, `scripts/qa/test-acteurs-terrain.mjs`, B16
- **Cycle** : testee_local · empreinte 5c6367ae3fc5 (évaluée le 2026-12-05)

### E4-REALISATION-D-UNE-ANNONCE (E4)

- **Décision** (E3/E4 (mandat 01/12) ; remontée RM-20261123-01, 2026-12-05) : Une page publique devenue inexacte par le temps (annonce réalisée) doit être mise à jour.
- **Comportement attendu** : Réalisation étayée d’une mesure que la fiche dit « annoncée » → mise à jour de fiche ; une réaction ou une mesure nouvelle reste servie par la projection, sans nouvelle version.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/fiche-miseajour.mjs`
- **Contrôles** : realiseUneAnnonce()
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-fiche-maj.mjs`, `scripts/qa/test-maj-17-11.mjs`, B14
- **Cycle** : testee_local · empreinte 5b1c8c41c825 (évaluée le 2026-12-05)

### E5-PROTECTION-DES-PERSONNES (E5)

- **Décision** (ETH-01, HUB-02 ; PR 189 (04/12) ; A1 ouvert, 2026-12-04) : Pas de noms de victimes ou d’accusés ; protection actuelle des décomptes maintenue jusqu’à clarification des décisions contradictoires sur les nombres.
- **Comportement attendu** : Nom, initiale, âge, nombre exact d’enfants : jamais publiés (rendu, projection, social).
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/garde-publique.mjs`, `scripts/lib/fiche-extraction.mjs`, `scripts/lib/fiche-composer.mjs`, `scripts/lib/social-editorial.mjs`, `scripts/controle-productions.mjs`
- **Contrôles** : decompte() ; NOMBRE_ENFANTS_DANS_LA_FICHE ; NOM_MIS_EN_CAUSE_DANS_LA_FICHE
- **Instructions agent/LLM** : scripts/lib/fiche-extraction.mjs (SYSTEME §5 PROTECTION) ; docs/prompt_crawler.md
- **Tests** : `scripts/qa/test-generer-fiche.mjs`, B18
- **Cycle** : testee_local · empreinte 0bf31de18116 (évaluée le 2026-12-05)

### E5-ROLE-ADMIS-SOCIAL (E5)

- **Décision** (ETH-01, HUB-02, TXT-08, 2026-12-01) : Protection juridique = ne pas donner de noms des accusés/victimes, le reste ok ; une fonction unique peut déclencher un avertissement de revue sans empêcher le GO.
- **Comportement attendu** : Rôle admis dans les posts ; fonction unique identifiante → point de REVUE visible, pas un blocage ; noms, initiales, âges, décomptes toujours bloqués.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/social-editorial.mjs`, `scripts/lib/instagram-visuel.mjs`
- **Contrôles** : gardes() : REVUE_FONCTION_UNIQUE
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-banc-social.mjs`, B21
- **Cycle** : testee_local · empreinte 6d450fc121ac (évaluée le 2026-12-05)

### F1-HUB-ABSENCE-DE-BLOC (F1)

- **Décision** (ULT-03 (remplace DST-05, DST-07), 2026-12-05) : Un fait propre à une affaire n’est jamais présenté comme commun ; un dossier éditorial reçoit une information dans un bloc existant, sinon elle est à examiner ; une navigation territoriale ne reçoit rien d’elle-même.
- **Comportement attendu** : Dossier sans bloc adapté : blocage nommé (« aucun bloc existant… revue ciblée »), validation conservée, aucun GO redemandé ; jamais de bloc créé d’office ; navigation : rien.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/destinations.mjs`, `scripts/lib/qualification-hubs.mjs`
- **Contrôles** : destinationsDe : bloques
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-destinations.mjs`, `scripts/qa/test-confirmation-enrichissement.mjs`, `scripts/qa/test-dossiers-editoriaux.mjs`, B17
- **Cycle** : testee_local · empreinte 19c0853c391b (évaluée le 2026-12-07)

### F5-HOLD-PERIMETRE (F5)

- **Décision** (GO-07, 2026-12-01) : Un hold ou un REVIEW n’empêche pas des mises en production de modifications passées ; il ne suspend que la matière soumise à approbation sur la décision.
- **Comportement attendu** : Chaque HOLD porte un périmètre explicite ; chaque composant ne lit que les HOLD de sa surface ; sans périmètre : toutes surfaces (échec fermé).
- **Mode** : parametrable — contrôle pur dont la valeur vit dans data/parametres-editoriaux.json
- **Composants** : `data/publication-holds.json`, `scripts/lib/holds.mjs`, `web/src/lib/fiche.ts`, `web/src/lib/territoires.ts`
- **Contrôles** : holdsPour(surface)
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-fiche-approbation.mjs`, `scripts/qa/test-echeance-passee.mjs`, `scripts/qa/test-acquis.mjs`, B12, B22
- **Cycle** : testee_local · empreinte c79911b601f5 (évaluée le 2026-12-05)

### F5-APPROUVE-JAMAIS-PERDU (F5)

- **Décision** (GO (audit 28/11), 2026-11-28) : Ce qui est approuvé ne disparaît pas sans être nommé.
- **Comportement attendu** : Version approuvée non servie de la même lignée → réconciliation proposée ; jamais sans base connue.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/fiche-miseajour.mjs`
- **Contrôles** : versionsApprouveesPerdues()
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-fiche-maj.mjs`, B15
- **Cycle** : deployee · empreinte 1cfaf2c03b51 (évaluée le 2026-12-05)

### T3-ISOLEMENT-SOCIAL-WEB (T3)

- **Décision** (mandat 01/12 (T3), 2026-12-01) : Un post défaillant n’arrête pas une fiche valide.
- **Comportement attendu** : Échec social → porte sociale fermée, publication web non affectée ; défaut commun → les deux.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/qa/run-all.mjs`, `.github/workflows/sny-clics.yml`, `.github/workflows/sny-telegram.yml`, `.github/workflows/sny-diffusion.yml`
- **Contrôles** : portes() ; run-all --composant social
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-qa-composants.mjs`, B19
- **Cycle** : testee_local · empreinte bee23af50906 (évaluée le 2026-12-05)

### T4-MOTIF-EXPLIQUE (T4)

- **Décision** (mandat 01/12 (T4) ; référentiel 05/12, 2026-12-05) : Un motif opaque ne suffit plus : tout refus dit sa règle, sa classe et la correction attendue ; un incident technique n’est jamais présenté comme un refus.
- **Comportement attendu** : Tout code de blocage a une explication (motifs.mjs) ; messages Telegram enrichis sans notification supplémentaire.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/motifs.mjs`, `scripts/proposer-premieres-fiches.mjs`, `scripts/proposer-mises-a-jour-fiches.mjs`, `scripts/verifier-site.mjs`
- **Contrôles** : expliquer() ; lignesMotifs()
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-referentiel.mjs`, B20
- **Cycle** : testee_local · empreinte 746df64946ff (évaluée le 2026-12-05)

### E2-PERTINENCE-ET-SENS (E2)

- **Décision** (SRC-02, ID-03 (mandat 01/12), 2026-12-01) : Une information n’entre que si la source la rapporte sur CETTE affaire, attribuée et citée.
- **Comportement attendu** : Pertinence et sens jugés par le modèle puis par l’humain avant tout GO ; contrôlés a posteriori par le contrôle hebdomadaire.
- **Mode** : semantique — jugement du modèle ou de l’humain (pertinence, sens) : évalué par relecture et contrôle hebdomadaire, jamais déclaré entièrement assertable
- **Composants** : `scripts/lib/fiche-extraction.mjs`, `scripts/controle-productions.mjs`
- **Contrôles** : citation littérale vérifiée (extractionValide) ; GO humain
- **Instructions agent/LLM** : scripts/lib/fiche-extraction.mjs (SYSTEME)
- **Tests** : `scripts/qa/test-generer-fiche.mjs`
- **Cycle** : deployee · empreinte ea4d187fad14 (évaluée le 2026-12-05)

### F2-SENS-DES-BOUTONS (F2)

- **Décision** (PER-06, PER-07, GO-05, GO-06, ULT-13, 2026-12-01) : RAPPROCHER ajoute des sources sans modifier l’état ni publier ; CRÉER crée une candidate distincte, non publiée ; REVIEW laisse l’objet de côté sans écriture publique et conserve la source ou la proposition ; REJECT conserve la version publique actuelle ; un GO web n’est pas un GO social.
- **Comportement attendu** : Chaque bouton n’a que l’effet qu’il annonce ; aucune publication ni diffusion par un bouton qui ne la nomme pas.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/discovery-messages.mjs`, `scripts/lib/publication-gates.mjs`, `scripts/lib/relais-social.mjs`
- **Contrôles** : messages de proposition ; evaluerPublication
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-boucle.mjs`, `scripts/qa/test-publication-autonome.mjs`, `scripts/qa/test-fiche-maj.mjs`, `scripts/qa/test-relais-social.mjs`
- **Cycle** : deployee · empreinte 4c546dcb43e1 (évaluée le 2026-12-05)

### T1-VERSION-AUTORISEE (T1)

- **Décision** (GO-02, VER-02, QA-02, QA-03, 2026-12-01) : APPROUVER autorise une version précise identifiée par son empreinte ; la base de départ doit être le dossier actuel ; la base est dynamique (plusieurs travaux en parallèle) ; une version non autorisée n’est jamais servie mais peut être retravaillée (REVIEW).
- **Comportement attendu** : Seule l’empreinte approuvée est promue, sur sa base ; une version plus récente autorisée n’est pas écrasée ; une version non autorisée reste hors ligne.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/promouvoir-fiche.mjs`, `scripts/lib/fiche-page.mjs`, `scripts/lib/hub-application.mjs`
- **Contrôles** : decider() ; verifierLigneHub()
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-fiche-priorite.mjs`, `scripts/qa/test-fiche-approbation.mjs`, `scripts/qa/test-appliquer-hubs.mjs`, `scripts/qa/test-acquis.mjs`
- **Cycle** : deployee · empreinte 1bf8a731da96 (évaluée le 2026-12-05)

### E3-PROCEDURE-JUDICIAIRE (E3)

- **Décision** (JUD-05, JUD-06, JUD-07, ULT-05, ULT-06, 2026-12-01) : Une audience renvoyée, reportée ou ajournée n’est pas un procès tenu ; le caractère définitif non documenté ne vaut pas condamnation non définitive (règle de finalité unique) ; un appel est un statut à un moment donné et une étape du processus : il ne disparaît pas.
- **Comportement attendu** : État et wording de procédure exacts : pas de procès tenu sur un renvoi, pas de « non définitive » sans appel ou finalité documentés, appel conservé dans le déroulé.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/acte-procedural.mjs`, `web/src/lib/etat-wording.ts`, `scripts/lib/fiche-composer.mjs`
- **Contrôles** : acte procédural ; finaliteNonEtablie()
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-acte-procedural.mjs`, `scripts/qa/test-wording-proces.mjs`, `scripts/qa/test-generer-fiche.mjs`, `scripts/qa/test-echeance-passee.mjs`
- **Cycle** : deployee · empreinte fc98f737504b (évaluée le 2026-12-05)

### F1-DESTINATIONS (F1)

- **Décision** (DST-01, DST-02, DST-03, 2026-12-01) : Une matière acceptée s’affiche sur une fiche approuvée sans régénération complète ; sans fiche approuvée ni Hub publié, elle est validée et conservée sans modification publique ; une information de territoire se projette si un Hub publié couvre ce territoire.
- **Comportement attendu** : Chaque matière acceptée va à sa destination publique existante, sinon reste en mémoire ; jamais perdue, jamais publiée ailleurs.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/destinations.mjs`
- **Contrôles** : destinationsDe()
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-destinations.mjs`, `scripts/qa/test-hub-et-pistes.mjs`, `scripts/qa/test-confirmation-enrichissement.mjs`
- **Cycle** : deployee · empreinte cd68b173a6ea (évaluée le 2026-12-05)

### E2-ATTRIBUTION-ET-PORTEE (E2)

- **Décision** (SRC-08, SRC-12, 2026-12-01) : Les faits et paroles sont présentés avec attribution, source et date ou précision de date (règle maîtresse) ; une publication officielle d’organisme prouve sa déclaration, pas les faits dénoncés.
- **Comportement attendu** : Aucune phrase publique sans attribution ; une déclaration d’organisme est dite comme déclaration.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/paroles-attribuees.mjs`
- **Contrôles** : paroles attribuées
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-paroles-attribuees.mjs`, `scripts/qa/test-chronologie.mjs`, `scripts/qa/test-declaration-organisme.mjs`
- **Cycle** : deployee · empreinte e37b067cd58e (évaluée le 2026-12-05)

### E4-ACQUIS-CONSERVES (E4)

- **Décision** (TXT-01, SRC-03, 2026-12-01) : Les étapes, sources et positions approuvées absentes de la relecture sont conservées : pas de remise en cause de l’historique d’une fiche approuvée sauf information nouvelle ; une source approuvée conservée n’est pas présentée comme relue.
- **Comportement attendu** : Une relecture n’efface rien d’approuvé ; la nature de lecture d’une source reste exacte.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/fiche-acquis.mjs`
- **Contrôles** : conserverAcquis()
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-acquis.mjs`, `scripts/qa/test-maj-17-11.mjs`
- **Cycle** : deployee · empreinte 5e8c99a901b1 (évaluée le 2026-12-05)

### E5-ADRESSE-PERSONNELLE (E5)

- **Décision** (ETH-04, 2026-12-01) : Aucun point à une adresse personnelle ; repli territorial signalé.
- **Comportement attendu** : Accueil ou adresse personnelle : point au centre de la commune, repli signalé dans la proposition.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/publication-gates.mjs`
- **Contrôles** : evaluerPublication
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-publication-autonome.mjs`
- **Cycle** : deployee · empreinte e565758028b5 (évaluée le 2026-12-05)

### E3-SOCIAL-DATES (E3)

- **Décision** (Doctrine sociale 11/12 A, E (remplace SOC-NON-DATE « silence », 10/12), 2026-12-11) : Un fait sans date propre ou à date partielle est relayé si l’information significative est établie, la source datée et la nouveauté démontrée ; la date de l’information est dite explicitement ; aucun jour inventé, aucun libellé « le » vide ; une date relative n’est jamais reprise sans être résolue ; libellés et dates cohérents entre X, Facebook et Instagram.
- **Comportement attendu** : Jour connu → « le 8 décembre 2026 » ; mois seul → « en décembre 2026 » ; sans date du fait → « (information datée du <date de la source>) » ; ni date du fait ni date de source → bloqué ; « hier », « ce mardi » non résolus par une date écrite → bloqué.
- **Mode** : redactionnel — écriture (wording, attribution) : gabarits testés + relecture
- **Composants** : `scripts/lib/social-editorial.mjs`, `scripts/lib/relais-social.mjs`, `scripts/lib/relais-instagram.mjs`
- **Contrôles** : libelleEvolution() ; composerPilote : « événement validé non daté et source non datée » ; verifierPost : « aucune date relative non résolue »
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-doctrine-sociale.mjs`, `scripts/qa/test-relais-social.mjs`, `scripts/qa/test-relais-instagram.mjs`
- **Cycle** : testee_local · empreinte 449b9b627af6 (évaluée le 2026-12-11)

### E3-SOCIAL-PROCES-ET-STATUTS (E3)

- **Décision** (Doctrine sociale 11/12 B, C (B remplace l’arbitrage procès du 03/12), 2026-12-11) : Toute matière significative sur un procès est évaluée ; ouverture confirmée et verdict sont prioritaires ; réquisitions, dépositions et autres développements sont sélectionnés selon ce qu’ils apportent ; aucune proposition quotidienne automatique ; aucun veto parce que le statut n’a pas changé. Un changement de statut est relayé s’il progresse ; une étape reconnue suit la règle des actes ; une variation non significative est refusée et dite.
- **Comportement attendu** : Ouverture / verdict → P0 ; réquisitions, audience → P1 « selon l’apport » ; « encourt jusqu’à… » sans réquisition ni verdict → non relayé ; statut régressif portant un acte reconnu → acte ; statut non significatif → refus nommé.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/social-editorial.mjs`, `scripts/lib/relais-social.mjs`, `scripts/lib/relais-social-db.mjs`
- **Contrôles** : typeEtapeRelayee() ; prioriteMatiere() ; repartirEtats() ; evaluerCandidat : « acte hors de la règle de relais »
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-doctrine-sociale.mjs`, `scripts/qa/test-relais-social.mjs`
- **Cycle** : testee_local · empreinte 31e3b1941d74 (évaluée le 2026-12-11)

### E4-SOCIAL-FRAICHEUR (E4)

- **Décision** (Doctrine sociale 11/12 D, F ; arbitrage du 11/12 « première mise en ligne », 2026-12-11) : Trois horloges distinctes : actualité de la source, échéance judiciaire annoncée, première mise en ligne sur SNY ; une nouvelle fiche ancienne est annoncée comme ajout récent si sa première mise en ligne est prouvée, sinon attente explicable ; création, GO ou application ne valent pas publication servie ; un rappel d’un acte déjà connu n’est pas une nouveauté.
- **Comportement attendu** : Source < 7 j ou échéance à venir → actuel ; nouvelle fiche à source ancienne → « Nouvelle affaire ajoutée sur Sous nos yeux (information publiée par la presse le …) » si applied_at < 7 j et fiche servie, sinon « première mise en ligne non datée » ; rappel (« depuis », « déjà », acte du même type déjà daté ; plus-que-parfait seulement si une source plus ancienne rapporte le même acte) → non relayé ; plus-que-parfait sans source antérieure → réserve « nouveauté non démontrée » au GO.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/relais-social.mjs`, `scripts/lib/relais-social-db.mjs`, `scripts/lib/relais-instagram.mjs`, `scripts/lib/social-editorial.mjs`
- **Contrôles** : controlerFraicheurMatiere() ; rappelNonDate() ; horlogeDe() ; reservesTemps()
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-doctrine-sociale.mjs`, `scripts/qa/test-relais-social.mjs`, `scripts/qa/test-relais-instagram.mjs`
- **Cycle** : testee_local · empreinte 52bc20186e9a (évaluée le 2026-12-11)

### E4-SOCIAL-FOND-PERENNE (E4)

- **Décision** (P9 (référentiel 1.4) ; arbitrages d’Adrien du 26/12/2026 (reprises), 2026-12-26) : Le relais de fond peut lire les contenus pérennes publiés et validés, indépendamment de la publication automatique des pages ; cela ne modifie pas les critères de publication des fiches et ne vaut pas autorisation de diffusion sociale. Reformuler une ancienne actualité judiciaire reste interdit. Un contenu pratique, pédagogique ou institutionnel peut être reproposé après un délai expérimental compté depuis sa dernière diffusion effective sur chaque réseau : contacts 21 jours, conseils 21 jours, association 30 jours, méthodologie 30 jours, analyse institutionnelle 30 jours ou élément nouveau ; actualité judiciaire : évolution significative. Les délais sont des seuils, jamais des obligations ; une reprise à l’identique est permise quand la stabilité fait la valeur ; chaque reprise exige validité actuelle, contacts et liens vérifiés, publications et sujets Muse vérifiés, intérêt justifié et un nouveau GO par réseau.
- **Comportement attendu** : Page non publiée → aucun sujet ; élément a_verifier ou source acces → écarté ; délai non atteint sur un réseau → ce réseau n’a pas de bouton ; aucun réseau → motif avec la prochaine date ; parole/actualité → jamais sans évolution datée ; page vérifiée il y a > 90 j → aucune reprise ; Muse « diffusee » compte comme diffusion, statut inconnu → alerte, jamais supposé publié.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/apres-annonces.mjs`, `scripts/lib/relais-fond.mjs`, `scripts/diffuser-social.mjs`, `data/social-calendrier-muse.json`
- **Contrôles** : sujetsDepuisMatiere() ; qualifierSujet : délais de reprise et coordination Muse ; diffusionsFond() ; publierFond : réseau non éligible
- **Instructions agent/LLM** : docs/referentiel/REFERENTIEL_EDITORIAL.md (P9)
- **Tests** : `scripts/qa/test-apres-annonces.mjs`, `scripts/qa/test-pages-editoriales.mjs`
- **Cycle** : testee_local · empreinte 66cb2527d992 (évaluée le 2026-12-26)

### E4-SOCIAL-PAUSES (E4)

- **Décision** (Arbitrages d’Adrien des 23/12 et 26/12/2026 (pauses), 2026-12-26) : Les 24/12, 25/12, 31/12 et 01/01 : aucune diffusion publique ni prise de contact ; découverte, maintenance, qualification, préparation, génération des médias, revue privée et mesure continuent. Un GO antérieur à une pause n’est pas annulé du seul fait de la pause : il conserve les protections de validité, de fraîcheur, de durée de vie et d’identité ; expiré, modifié ou obsolète, il est reproposé ; aucun rattrapage automatique de publication.
- **Comportement attendu** : Jour de pause → aucune proposition sociale, aucun GO exécuté ; à la reprise, un GO encore valable suit le flux normal (recontrôle complet, espacement) ; un GO devenu obsolète est refermé pour ce motif, jamais pour la pause.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/pauses-sociales.mjs`, `data/social-pauses.json`, `scripts/lib/relais-social.mjs`, `scripts/lib/relais-instagram.mjs`, `scripts/lib/relais-fond.mjs`
- **Contrôles** : estJourDePause() ; NOTE_GO_PAUSE (trace, jamais invalidation)
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-apres-annonces.mjs`, `scripts/qa/test-relais-social.mjs`, `scripts/qa/test-relais-instagram.mjs`
- **Cycle** : testee_local · empreinte e289cf11143e (évaluée le 2026-12-26)

