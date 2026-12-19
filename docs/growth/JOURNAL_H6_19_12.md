# Journal documentaire — Arbitrage H6 (19/12/2026)

**Décision d'Adrien (19/12/2026)** : doctrine maintenue, **aucune exception** pour les articles payants dans les hubs et les pages Ressources. Pour chaque citation : (1) source primaire publique, (2) à défaut, source secondaire intégralement accessible confirmant précisément l'information, (3) sinon retrait de la page publique et trace ici. CLAUDE.md non modifié.

**Contrôle bloquant ajouté** : `scripts/lib/pages-editoriales.mjs` (`defautsPage`). Une source servie marquée `acces: 'partiel'`, ou issue d'un titre majoritairement payant (Le Parisien, Le Monde, Mediapart, Libération, L'Express, Le Point, L'Obs, Les Échos) sans `acces: 'libre'` explicite, fait échouer le build (échec fermé). Test : `scripts/qa/test-pages-editoriales.mjs` (« H6 »).

**Mécanisme de retrait** : l'élément reste dans `data/pages-editoriales/paris.json` avec `a_verifier: true` et un motif commençant par « Arbitrage H6 du 19/12/2026 ». Il est visible en brouillon et absent du rendu public. Rien n'est supprimé sans trace.

## 1. Substitutions (information conservée, source remplacée)

| Élément (hub Paris) | Source retirée | Source de substitution | Accès | Écart de contenu |
|---|---|---|---|---|
| Jalon 04/12 : 281 suspensions dont 108 | Le Parisien 04/12 (partiel) | France 3 04/12 + ICI 04/12 (déjà cités) | Libre | Précision ajoutée : « au 30 novembre » ; « violences sexistes et sexuelles » (formulation de France 3) |
| Jalon 04/12 : observatoire « associant des collectifs » | Le Parisien 04/12 | France 3 04/12 | Libre | « collectifs de parents d'élèves » ; « associations » retiré (non lu) |
| Évaluation : observatoire du périscolaire | Le Parisien 04/12 | France 3 04/12 | Libre | Idem |
| Signalement : retour de SOS Périscolaire | Le Parisien 04/12 (« amélioration de la remontée des signalements ») | RMC 18/12 | Libre | **Changement de sens** : aucune source libre ne parle d'« amélioration de la remontée des signalements ». RMC dit l'inverse sur un point (alertes qui « ne remontent pas à la hiérarchie »). Le retour publié suit RMC. |
| Portrait SOS Périscolaire (« reconnaît une amélioration… ») | Le Parisien 04/12 | France 3 04/12, RMC 18/12, sosperiscolaire.fr/revendications | Libre | Même correction de sens ; portrait enrichi (carte déclarative, cinq priorités, contributions du 30/05 et du 06/07) |
| Bilan de la ligne OSE | Le Parisien 16/12 (« 2 800 appels », jamais publié) | Tenoua 11/12 (entretien avec l'OSE) | Libre | **Perte** : 2 800 → « plus de 2 500 appels » (chiffre antérieur de 5 jours). À actualiser si l'OSE publie son bilan. |
| Plainte collective MeTooEcole | Lecture transmise (page en 503 au 15/12) | metooecole.org/plainte-collective (lue le 19/12) | Libre | Démarche pénale confirmée par le collectif ; date, qualification et personnes visées non précisées |
| Motion FCPE Paris | Lecture transmise (ChatGPT, 15/12) | fcpe75.org lue directement le 19/12 | Libre | Aucun ; mention « transmise » retirée |

## 2. Retraits (aucune source admissible)

| Élément retiré du public | Source unique | Recherche de substitution | Perte d'information |
|---|---|---|---|
| Contrôle des structures : « 36 contrôles inopinés depuis juillet » / « 35 contrôles juillet–décembre » | Le Parisien 04/12, Le Monde 12/12 (partiels) | France 3 04/12 : « renforcement des contrôles inopinés », sans chiffre. Seuls Boulevard Voltaire (média d'opinion, exclu) et Le Courrier de France (contenu généré, exclu) donnent 36. | Le seul ordre de grandeur public des contrôles. Remplacé dans « Des propositions aux suites » par « sans chiffre dans les sources libres consultées ». |
| Information des familles : annonce d'une « plateforme sécurisée » (04/12) | Le Parisien 04/12 | France 3 et paris.fr parlent de « communication / restitution des conclusions des enquêtes administratives », pas d'une plateforme | L'annonce d'un nouvel outil et son statut (annoncé, non mis en service) |
| Contrôle des structures : MeTooEcole sur le manque de visibilité (écoles contrôlées, problèmes, corrections) | Le Monde 12/12 | Aucune déclaration équivalente en source libre | Un retour du terrain ; la question ouverte du thème reste posée par SNY |
| Badge et trombinoscope : interpellation de la DASCO le 18/09 par Les Petits Parisiens | Le Monde 12/12 | Aucune trace de l'association, de son site ni de l'interpellation | Un retour du terrain |
| Portrait « Les Petits Parisiens » | Le Monde 12/12 | Idem | Un acteur (6 → 6 : remplacé par l'OSE, promue en portrait complet) |

## 3. Retraits hors H6, pour défaut de source lisible (même mécanisme)

| Élément | Motif |
|---|---|
| Contrôle des structures : 15 agents (service de contrôle et d'agrément), 4 auditeurs et 4 inspecteurs | Projet de délibération « 2026 DFA–DRH 55 » introuvable au 19/12 ; absent du communiqué du budget adopté. Seul indice indirect : « +8 IG » (SUPAP-FSU, syndicat, exclu par doctrine). |
| Formation et effectifs : 35 éducateurs de jeunes enfants, 11 agents pour l'école du périscolaire | Même délibération introuvable ; absents du communiqué |

Remplacés par les chiffres du communiqué du 15/12 (budget adopté) : 600 déprécarisations, 82 autorisations de recrutement à la DASCO, 200 transformations de postes REV en catégorie A, avec la mention « le détail par poste n'a pas été retrouvé en source publique lisible ».

## 4. Restant hors du public, inchangés (déjà « à vérifier » avant le 19/12)

Transcription Polyfact du Conseil de Paris du 18/11 (4 éléments), Ouest-France AFP 09/11 (huit collectifs), Europe 1 08/12 (I. de Raguenel), Boulevard Voltaire 10/12 (média d'opinion), échéance du rapport de la mission du Conseil de Paris, compte Instagram des Petits héros de Saint-Do.

## 5. Hors périmètre de cet arbitrage (signalé)

`data/hub-matiere/paris-11e.json` (page Paris 11e, autre page) cite Le Parisien 20/03/2026 en accès partiel sur la fiche de la crèche Lagon des Ours (FR-2026-0016). Ce n'est ni un hub transversal ni une page Ressources servie par ce lot, mais la doctrine s'y applique aussi : à traiter dans un lot dédié.

## 6. Ressources parents

Aucune source payante, avant comme après. Sources lues le 19/12 : protegernosenfants.fr (/, /choisir/ecole, /a-propos, /pif-gadget), ose-france.org, fcpe75.org, sosperiscolaire.fr/revendications, service-public.gouv.fr F781 et F33953, allo119.gouv.fr, paris.fr (tableau de bord, « à qui s'adresser »).
