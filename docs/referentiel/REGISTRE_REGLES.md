# Registre exécutable des règles

> Généré par `node scripts/referentiel/registre.mjs ecrire` depuis `scripts/referentiel/registre-source.mjs`. Ne pas éditer à la main.
> Une décision reste **ouverte** tant qu’elle n’est pas « vérifiée » (contenu servi ou diffusé contrôlé). « Testée » = tests locaux et CI ; aucune n’est déclarée en production sans preuve.

| Règle | Entrée | Divergence | Mode | Surfaces | Cycle | Tests (banc) | Preuve de production |
|---|---|---|---|---|---|---|---|
| E1/C | E1-RATTACHEMENT-SANS-ETABLISSEMENT | D1 | deterministe | maintenance, discovery, fiche | testee | 2 script(s) · B09, B10 | — |
| E1/C | E1-PERIMETRE-ACCUEIL-DOMICILE | PER-04 (non implémentée avant le 05/12) | deterministe | discovery, carte | testee | 0 script(s) · B11 | — |
| E1/C | E1-SCORE-PREMIERE-ADMISSION | D7 | parametrable | carte | testee | 2 script(s) · B13 | — |
| E2/C,F,H | E2-ACCES-LECTURE-PARTIELLE | D2 | parametrable | fiche, maintenance, hub, site, social | testee | 4 script(s) · B05, B06, B07, B08 | — |
| E3/C,F | E3-ETAT-CARTE-NON-VETO | D4 | deterministe | fiche, maintenance | testee | 1 script(s) · B01, B02, B03, B04 | — |
| E3/F | E3-PRECISION-DES-DATES | D9 | deterministe | fiche | testee | 2 script(s) · B16 | — |
| E4/F | E4-REALISATION-D-UNE-ANNONCE | AUCUN_EVENEMENT_JUDICIAIRE | deterministe | fiche, maintenance | testee | 2 script(s) · B14 | — |
| E5/C,F,H,S | E5-PROTECTION-DES-PERSONNES | D5 · arbitrage A1 | deterministe | fiche, hub, social, site | testee | 1 script(s) · B18 | — |
| E5/S | E5-ROLE-ADMIS-SOCIAL | D8 | deterministe | social | testee | 1 script(s) | — |
| F1/H | F1-HUB-ABSENCE-DE-BLOC | D6 | deterministe | hub | testee | 2 script(s) · B17 | — |
| F5/C,F,H,S | F5-HOLD-PERIMETRE | D3 | parametrable | carte, etat, fiche, hub, social, enrichissement | testee | 2 script(s) · B12 | — |
| F5/F | F5-APPROUVE-JAMAIS-PERDU | — | deterministe | fiche | deployee | 1 script(s) · B15 | PR 161 (c058564) fusionnée ; réconciliation proposée FR-2026-0144 / FR-2026-0046 (journal 28/11) |
| T3/S | T3-ISOLEMENT-SOCIAL-WEB | D10 | deterministe | social, site | testee | 1 script(s) · B19 | — |
| T4/C,F,H,S | T4-MOTIF-EXPLIQUE | — | deterministe | fiche, maintenance, site | testee | 1 script(s) · B20 | — |
| E2/C,F,H | E2-PERTINENCE-ET-SENS | — | semantique | fiche, hub | deployee | 1 script(s) | contrôle hebdomadaire sny-controle (lecture des fiches servies) ; non entièrement assertable par construction |

## Détail

### E1-RATTACHEMENT-SANS-ETABLISSEMENT (E1)

- **Décision** (ID-01, PER-02, PER-05, 2026-12-01) : Commune obligatoire par défaut ; le nom de l’établissement ne l’est pas dans certains cas, notamment les petites communes ; si trop flou = REVIEW ; nom ou arrondissement si grande ville.
- **Comportement attendu** : Affaire non nommée + éléments concordants (commune associée au rôle, département, rôle, marqueur judiciaire) → rattachement DOUTEUX arbitré par un humain, jamais une preuve automatique ; affaire nommée absente de l’article → NON_RATTACHABLE (Discovery : voisine → REVIEW).
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/etat-affaire.mjs`, `scripts/lib/preuve-claim.mjs`, `scripts/lib/resolver.mjs`, `scripts/lib/fiche-sources.mjs`
- **Contrôles** : rattacher() → DOUTEUX ; preuve-claim : RATTACHEMENT_SANS_ETABLISSEMENT_A_ARBITRER
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-routage.mjs`, `scripts/qa/test-resolver.mjs`, B09, B10
- **Cycle** : testee · empreinte 0d4e08c98c27 (évaluée le 2026-12-05)

### E1-PERIMETRE-ACCUEIL-DOMICILE (E1)

- **Décision** (PER-04, 2026-12-01) : Faire rentrer d’autres types d’affaires est une décision éditoriale structurante = conserver ces affaires en base sans publier à ce stade.
- **Comportement attendu** : Accueil à domicile : conservé en base, jamais de « VALIDER ET PUBLIER » ni de publication.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/publication-gates.mjs`, `scripts/lib/qualifier-signal.mjs`
- **Contrôles** : evaluerPublication : hors périmètre (PER-04)
- **Instructions agent/LLM** : aucune concernée
- **Tests** : B11
- **Cycle** : testee · empreinte 54b0c4827fa3 (évaluée le 2026-12-05)

### E1-SCORE-PREMIERE-ADMISSION (E1)

- **Décision** (PER-01, 2026-12-01) : Score minimal 8/10 ; cinq critères booléens de 2 points ; le score vaut pour la première admission.
- **Comportement attendu** : Le seuil s’applique à l’entrée sur la carte ; une affaire déjà servie n’en sort que par un retrait (statut, revue « retirer », HOLD = gel).
- **Mode** : parametrable — contrôle pur dont la valeur vit dans data/parametres-editoriaux.json
- **Composants** : `scripts/project-public.mjs`, `scripts/lib/publication-gates.mjs`, `scripts/qa/check-projection.mjs`
- **Contrôles** : projeter({admises}) ; check-projection C / H bis
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-publication.mjs`, `scripts/qa/test-publication-autonome.mjs`, B13
- **Cycle** : testee · empreinte 87d192eaed7b (évaluée le 2026-12-05)

### E2-ACCES-LECTURE-PARTIELLE (E2)

- **Décision** (SRC-04, SRC-05, SRC-06, HUB-01, 2026-12-01) : Une lecture partielle qui donne une information complète est légitime ; en cas de doute, corroborer par une autre source ou ne pas utiliser ; une source payante lisible en partie peut être utilisée et citée dans les fiches et Hubs.
- **Comportement attendu** : Paywall ≠ veto ; lecture partielle exploitable ; jamais un passage non lu (média payant sans mur reconnu = inaccessible) ; le lien payant reste exclu du seul social.
- **Mode** : parametrable — contrôle pur dont la valeur vit dans data/parametres-editoriaux.json
- **Composants** : `data/parametres-editoriaux.json`, `scripts/lib/parametres.mjs`, `scripts/lib/fiche-sources.mjs`, `scripts/lib/fiche-composer.mjs`, `scripts/lib/fiche-miseajour.mjs`, `scripts/lib/fiche-page.mjs`, `scripts/lib/hub-brouillon.mjs`, `scripts/lib/hub-publication.mjs`, `web/src/lib/territoires.ts`, `scripts/lib/social-editorial.mjs`
- **Contrôles** : classerAcces() ; exploitable() ; payantExclu(media, surface)
- **Instructions agent/LLM** : scripts/lib/fiche-extraction.mjs (SYSTEME : seul le texte transmis est lu ; citation littérale)
- **Tests** : `scripts/qa/test-fiche-maj.mjs`, `scripts/qa/test-hub-et-pistes.mjs`, `scripts/qa/test-hub-publication.mjs`, `scripts/qa/test-maj-17-11.mjs`, B05, B06, B07, B08
- **Cycle** : testee · empreinte 929ac1539161 (évaluée le 2026-12-05)

### E3-ETAT-CARTE-NON-VETO (E3)

- **Décision** (JUD-02, JUD-03, 2026-12-01) : Cet état stocké ne devient pas un veto contre l’information nouvelle.
- **Comportement attendu** : État plus avancé établi par une preuve citée → fiche proposable à l’état des sources (point majeur), transition proposée à la Maintenance ; contradiction de même rang ou état sans citation → bloqué.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/fiche-composer.mjs`, `scripts/proposer-premieres-fiches.mjs`, `scripts/proposer-mises-a-jour-fiches.mjs`
- **Contrôles** : composer : ETAT_CARTE_EN_RETARD / ETAT_CARTE_PERIME_OU_CONTREDIT
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-generer-fiche.mjs`, B01, B02, B03, B04
- **Cycle** : testee · empreinte af13f9453f25 (évaluée le 2026-12-05)

### E3-PRECISION-DES-DATES (E3)

- **Décision** (DAT-01, DAT-02, DAT-03, DAT-04, 2026-12-01) : Une date approximative suffit si la source et le statut procédural sont clairs ; une précision mensuelle ou une date de source peut apparaître sans bloquer.
- **Comportement attendu** : Date au jour, au mois ou à l’année selon la source ; date d’article jamais présentée comme date des faits ; date malformée refusée.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/enrichissement.mjs`, `scripts/lib/fiche-rendu.mjs`, `scripts/lib/chronologie.mjs`
- **Contrôles** : problemeDate()
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-precision-dates-enrichissement.mjs`, `scripts/qa/test-acteurs-terrain.mjs`, B16
- **Cycle** : testee · empreinte 5c6367ae3fc5 (évaluée le 2026-12-05)

### E4-REALISATION-D-UNE-ANNONCE (E4)

- **Décision** (E3/E4 (mandat 01/12) ; remontée RM-20261123-01, 2026-12-05) : Une page publique devenue inexacte par le temps (annonce réalisée) doit être mise à jour.
- **Comportement attendu** : Réalisation étayée d’une mesure que la fiche dit « annoncée » → mise à jour de fiche ; une réaction ou une mesure nouvelle reste servie par la projection, sans nouvelle version.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/fiche-miseajour.mjs`
- **Contrôles** : realiseUneAnnonce()
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-fiche-maj.mjs`, `scripts/qa/test-maj-17-11.mjs`, B14
- **Cycle** : testee · empreinte 5b1c8c41c825 (évaluée le 2026-12-05)

### E5-PROTECTION-DES-PERSONNES (E5)

- **Décision** (ETH-01, HUB-02 ; PR 189 (04/12) ; A1 ouvert, 2026-12-04) : Pas de noms de victimes ou d’accusés ; protection actuelle des décomptes maintenue jusqu’à clarification des décisions contradictoires sur les nombres.
- **Comportement attendu** : Nom, initiale, âge, nombre exact d’enfants : jamais publiés (rendu, projection, social).
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/garde-publique.mjs`, `scripts/lib/fiche-extraction.mjs`, `scripts/lib/fiche-composer.mjs`, `scripts/lib/social-editorial.mjs`, `scripts/controle-productions.mjs`
- **Contrôles** : decompte() ; NOMBRE_ENFANTS_DANS_LA_FICHE ; NOM_MIS_EN_CAUSE_DANS_LA_FICHE
- **Instructions agent/LLM** : scripts/lib/fiche-extraction.mjs (SYSTEME §5 PROTECTION) ; docs/prompt_crawler.md
- **Tests** : `scripts/qa/test-generer-fiche.mjs`, B18
- **Cycle** : testee · empreinte 60c25a3da3a4 (évaluée le 2026-12-05)

### E5-ROLE-ADMIS-SOCIAL (E5)

- **Décision** (ETH-01, HUB-02, TXT-08, 2026-12-01) : Protection juridique = ne pas donner de noms des accusés/victimes, le reste ok ; une fonction unique peut déclencher un avertissement de revue sans empêcher le GO.
- **Comportement attendu** : Rôle admis dans les posts ; fonction unique identifiante → point de REVUE visible, pas un blocage ; noms, initiales, âges, décomptes toujours bloqués.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/social-editorial.mjs`, `scripts/lib/instagram-visuel.mjs`
- **Contrôles** : gardes() : REVUE_FONCTION_UNIQUE
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-banc-social.mjs`
- **Cycle** : testee · empreinte 6d450fc121ac (évaluée le 2026-12-05)

### F1-HUB-ABSENCE-DE-BLOC (F1)

- **Décision** (DST-05, DST-07, 2026-12-01) : Une absence de bloc dédié ne peut pas être la raison d’un rejet ; un GO pour enrichir un Hub doit engendrer une publication.
- **Comportement attendu** : Sans bloc adapté : nouveau bloc préparé, visible dans la proposition avant le GO, créé à la projection.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/destinations.mjs`, `web/src/lib/hub-matiere.ts`
- **Contrôles** : destinationsDe : nouveau_bloc
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-hub-nouveau-bloc.mjs`, `scripts/qa/test-destinations.mjs`, B17
- **Cycle** : testee · empreinte b86d9bc63c04 (évaluée le 2026-12-05)

### F5-HOLD-PERIMETRE (F5)

- **Décision** (GO-07, 2026-12-01) : Un hold ou un REVIEW n’empêche pas des mises en production de modifications passées ; il ne suspend que la matière soumise à approbation sur la décision.
- **Comportement attendu** : Chaque HOLD porte un périmètre explicite ; chaque composant ne lit que les HOLD de sa surface ; sans périmètre : toutes surfaces (échec fermé).
- **Mode** : parametrable — contrôle pur dont la valeur vit dans data/parametres-editoriaux.json
- **Composants** : `data/publication-holds.json`, `scripts/lib/holds.mjs`, `web/src/lib/fiche.ts`, `web/src/lib/territoires.ts`
- **Contrôles** : holdsPour(surface)
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-fiche-approbation.mjs`, `scripts/qa/test-echeance-passee.mjs`, B12
- **Cycle** : testee · empreinte affd3cad8172 (évaluée le 2026-12-05)
- **Résiduel** : Exception « GO antérieur au HOLD appliqué malgré le HOLD » non codée : aucun GO antérieur non appliqué connu sur FR-2026-0004 (à confirmer par le registre GO en CI).

### F5-APPROUVE-JAMAIS-PERDU (F5)

- **Décision** (GO (audit 28/11), 2026-11-28) : Ce qui est approuvé ne disparaît pas sans être nommé.
- **Comportement attendu** : Version approuvée non servie de la même lignée → réconciliation proposée ; jamais sans base connue.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/fiche-miseajour.mjs`
- **Contrôles** : versionsApprouveesPerdues()
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-fiche-maj.mjs`, B15
- **Cycle** : deployee — preuve : PR 161 (c058564) fusionnée ; réconciliation proposée FR-2026-0144 / FR-2026-0046 (journal 28/11) · empreinte 1cfaf2c03b51 (évaluée le 2026-12-05)

### T3-ISOLEMENT-SOCIAL-WEB (T3)

- **Décision** (mandat 01/12 (T3), 2026-12-01) : Un post défaillant n’arrête pas une fiche valide.
- **Comportement attendu** : Échec social → porte sociale fermée, publication web non affectée ; défaut commun → les deux.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/qa/run-all.mjs`, `.github/workflows/sny-clics.yml`, `.github/workflows/sny-telegram.yml`, `.github/workflows/sny-diffusion.yml`
- **Contrôles** : portes() ; run-all --composant social
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-qa-composants.mjs`, B19
- **Cycle** : testee · empreinte bee23af50906 (évaluée le 2026-12-05)

### T4-MOTIF-EXPLIQUE (T4)

- **Décision** (mandat 01/12 (T4) ; référentiel 05/12, 2026-12-05) : Un motif opaque ne suffit plus : tout refus dit sa règle, sa classe et la correction attendue ; un incident technique n’est jamais présenté comme un refus.
- **Comportement attendu** : Tout code de blocage a une explication (motifs.mjs) ; messages Telegram enrichis sans notification supplémentaire.
- **Mode** : deterministe — contrôle pur, assertable par test
- **Composants** : `scripts/lib/motifs.mjs`, `scripts/proposer-premieres-fiches.mjs`, `scripts/proposer-mises-a-jour-fiches.mjs`, `scripts/verifier-site.mjs`
- **Contrôles** : expliquer() ; lignesMotifs()
- **Instructions agent/LLM** : aucune concernée
- **Tests** : `scripts/qa/test-referentiel.mjs`, B20
- **Cycle** : testee · empreinte 746df64946ff (évaluée le 2026-12-05)

### E2-PERTINENCE-ET-SENS (E2)

- **Décision** (SRC-02, ID-03 (mandat 01/12), 2026-12-01) : Une information n’entre que si la source la rapporte sur CETTE affaire, attribuée et citée.
- **Comportement attendu** : Pertinence et sens jugés par le modèle puis par l’humain avant tout GO ; contrôlés a posteriori par le contrôle hebdomadaire.
- **Mode** : semantique — jugement du modèle ou de l’humain (pertinence, sens) : évalué par relecture et contrôle hebdomadaire, jamais déclaré entièrement assertable
- **Composants** : `scripts/lib/fiche-extraction.mjs`, `scripts/controle-productions.mjs`
- **Contrôles** : citation littérale vérifiée (extractionValide) ; GO humain
- **Instructions agent/LLM** : scripts/lib/fiche-extraction.mjs (SYSTEME)
- **Tests** : `scripts/qa/test-generer-fiche.mjs`
- **Cycle** : deployee — preuve : contrôle hebdomadaire sny-controle (lecture des fiches servies) ; non entièrement assertable par construction · empreinte ea4d187fad14 (évaluée le 2026-12-05)

