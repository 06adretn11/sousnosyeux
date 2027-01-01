// =====================================================================
// scripts/qa/run-all.mjs
//
// Enchaîne les contrôles QA dans l'ordre imposé par QA_GATES_V0 §3.5 :
// d'abord ce qui protège d'un dommage irréversible (fuite, donnée
// interdite), ensuite ce qui protège d'une erreur corrigeable.
//
// Usage :
//   node scripts/qa/run-all.mjs                       porte WEB (publication du site) : tout est exécuté, seul un échec bloquant
//                                                     « web » ou « commun » fait échouer ; un échec social est signalé, jamais un veto web
//   node scripts/qa/run-all.mjs --composant social    porte SOCIALE (avant toute diffusion) : étapes « social » + « commun »
//   node scripts/qa/run-all.mjs --composant web       étapes « web » + « commun » seulement
//   node scripts/qa/run-all.mjs --strict              (échoue aussi sur le corpus réel et le banc social)
//
// T3 / D10 (mandat du 01/12, exécuté le 05/12) : « un post défaillant n'arrête pas une fiche valide » ; « isoler les échecs sociaux et web, sauf défaut
// réellement commun » ; « une régression ne bloque que le composant concerné ». Chaque étape porte un `composant` : 'web' (défaut), 'social', 'commun'.
// Sous GitHub Actions (GITHUB_OUTPUT), écrit web_ok=true|false et social_ok=true|false.
// Simulation d'échec (tests, exercices) : SNY_QA_SIMULER_ECHEC=<script>[,<script>] (nom de fichier sans chemin) — l'étape est comptée EN ÉCHEC sans être
// exécutée. Ne peut que faire échouer, jamais réussir (échec fermé).
// =====================================================================

import { appendFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const STRICT = process.argv.includes('--strict');

export const COMPOSANTS = Object.freeze(['web', 'social', 'commun']);
export const composantDe = (e) => e.composant ?? 'web';

export const ETAPES = [
  {
    nom: 'Accès directs (ancres du suivi, des cinq questions, des modèles), lien de contexte des fiches parisiennes, suites de la semaine, alertes de relecture',
    script: 'scripts/qa/test-acces-directs.mjs',
    bloquant: true,
  },
  {
    nom: 'Isolation des composants QA (D10/T3) — un échec social ne bloque pas le web, un échec web ou commun bloque, la porte sociale protège la diffusion',
    script: 'scripts/qa/test-qa-composants.mjs',
    composant: 'commun',
    bloquant: true,
  },
  {
    nom: 'G10 — surface publique (fuite de champ interne, secret, prototype)',
    script: 'scripts/qa/check-public-surface.mjs',
    bloquant: true,
  },
  {
    nom: 'Auto-test des règles (chaque règle sait échouer)',
    script: 'scripts/qa/self-test.mjs',
    bloquant: true,
  },
  {
    nom: 'Cycles d’entretien simulés (idempotence, résolution, contradiction)',
    script: 'scripts/qa/run-cycles.mjs',
    bloquant: true,
  },
  {
    nom: 'Routage de la veille — contre-exemples (le titre décide où regarder, jamais ce qui est vrai)',
    script: 'scripts/qa/test-routage.mjs',
    bloquant: true,
  },
  {
    nom: 'Sens des actes — négation, portée, rappel (« n’a pas été mis en examen » n’est pas une mise en examen)',
    script: 'scripts/qa/test-negation-actes.mjs',
    bloquant: true,
  },
  {
    nom: 'Actes procéduraux sans changement de statut — fait décidable, libellé fermé, dates, déduplication au niveau du fait, aucun faux fait',
    script: 'scripts/qa/test-acte-procedural.mjs',
    bloquant: true,
  },
  {
    nom: 'Revue contradictoire du 23/11 — refus, négations de sujet, auteur et date d’un appel, présentation au juge, discours rapporté, famille de faits, destinations',
    script: 'scripts/qa/test-faux-faits-revue.mjs',
    bloquant: true,
  },
  {
    nom: 'Article à deux établissements voisins (cas BFMTV du 10/07) — « annonce de la relaxe » ≠ annonce du rassemblement, fait de territoire déjà consigné pour la voisine, acte de l’autre école',
    script: 'scripts/qa/test-article-multi-affaires.mjs',
    bloquant: true,
  },
  {
    nom: 'Paroles attribuées d’une source lue — locuteur et anonymat tels qu’écrits, rattachement, extrait littéral, identité, aucune proposition artificielle (cas BFMTV)',
    script: 'scripts/qa/test-paroles-attribuees.mjs',
    bloquant: true,
  },
  {
    nom: 'Règle opérationnelle du fait incertain — aucun fait inscrit comme établi, signal conservé (« Il a fait appel », acte nié, envisagé, rappelé)',
    script: 'scripts/qa/test-signaux-actes.mjs',
    bloquant: true,
  },
  {
    nom: 'Garde-fou quotidien — fenêtre, passage du jour, reprise plafonnée à 3 passages incomplets par jour (fonction pure)',
    script: 'scripts/qa/test-reprise-bornee.mjs',
    bloquant: true,
  },
  {
    nom: 'Recherche de la veille — repli ciblé, échec ≠ flux vide ≠ résultats, reprise bornée, disjoncteur (faux fetch)',
    script: 'scripts/qa/test-recherche-veille.mjs',
    bloquant: true,
  },
  {
    nom: 'Prochain recours / prochaine audience — chaîne enchaînée sur une affaire synthétique sans l’acte (veille → claim → preuve → qualification → application → fiche)',
    script: 'scripts/qa/test-prochain-acte.mjs',
    bloquant: true,
  },
  {
    nom: 'Passage d’une échéance sans matière nouvelle — horloge contrôlée : ni « à venir » périmé, ni tenue déduite, une seule sollicitation par version servie',
    script: 'scripts/qa/test-echeance-passee.mjs',
    bloquant: true,
  },
  {
    nom: 'Péremption des blocs « Situation » et « Suite » (simulation) — 24 cas qualifiés figés + cas indépendants : contradiction, synthèse dépassée, date insuffisante, identité incertaine, complément',
    script: 'scripts/qa/test-peremption-resume.mjs',
    bloquant: true,
  },
  {
    nom: 'Sources suivies — publications d’organismes (attribution, rattachement par le texte, mémoire, échecs visibles)',
    script: 'scripts/qa/test-sources-suivies.mjs',
    bloquant: true,
  },
  {
    nom: 'Veille des sujets (NO GO du 19/12) — relance des réactions après GO rédaction, flux périmé ≠ « aucune réaction », diagnostic Muse sans jeton affiché, échéances législatives (réseau SIMULÉ)',
    script: 'scripts/qa/test-veille-reactions.mjs',
    bloquant: true,
  },
  {
    nom: 'Business Discovery Instagram — requête bornée, panne d’accès ≠ vide, aucun jeton en sortie (réponses SIMULÉES)',
    script: 'scripts/qa/test-business-discovery.mjs',
    bloquant: true,
  },
  {
    nom: 'Sonde Business Discovery — plafond d’appels cumulé, arrêt sur panne d’accès, identité vérifiée avant lecture, aucun jeton écrit (fetch SIMULÉ)',
    script: 'scripts/qa/test-sonde-business-discovery.mjs',
    bloquant: true,
  },
  {
    nom: 'Pilote Instagram de la veille — budget d’appels par cycle, dédoublonnage par identifiant, historique non couvert dit, panne d’accès ≠ rien de nouveau, témoignages anonymes écartés, rattachement par le texte seul, jamais activé (publications SIMULÉES)',
    script: 'scripts/qa/test-veille-instagram.mjs',
    bloquant: true,
  },
  {
    nom: 'Archive Muse (dépôt privé, lecture seule) — Markdown v1 fail-closed, commit/blob/sha256 consignés, original lu avant toute proposition, parole littérale rattachée à la fiche (ENRICHMENT, aucun statut), repartage = une source, compte non vérifié = piste, rejeu sans doublon, rendu avant/après GO ; jamais activé (fixtures SYNTHÉTIQUES)',
    script: 'scripts/qa/test-muse-inbox.mjs',
    bloquant: true,
  },
  {
    nom: 'Alias propre d’établissement (FR-2026-0115) — une structure, une affaire ; signal « rattachement à confirmer » examinable (jamais une affaire forcée) ; contre-exemples de faux rattachements ; hors périmètre erronés (légendes FICTIVES)',
    script: 'scripts/qa/test-alias-etablissements.mjs',
    bloquant: true,
  },
  {
    nom: 'Contributions éditoriales : référentiel dérivé, unités d’information, rattachement par dimensions, enquête Discovery, états et arbitrage',
    script: 'scripts/qa/test-contributions-editoriales.mjs',
    bloquant: true,
  },
  {
    nom: 'Pistes à qualifier (comptes suivis) — une signature seule ne déclenche rien, la déclaration du texte oui ; aucune affaire, aucune fiche ; UNE notification groupée ; table absente tolérée ; pilote inactif (légendes FICTIVES)',
    script: 'scripts/qa/test-pistes-a-qualifier.mjs',
    bloquant: true,
  },
  {
    nom: 'Déclarations d’organismes — information décidable (fait structuré, libellé fermé, attribution), continuité d’une proposition, application et projection (jamais sans ACCEPT, jamais sous HOLD)',
    script: 'scripts/qa/test-declaration-organisme.mjs',
    bloquant: true,
  },
  {
    nom: 'Wording « procès » — audience annoncée ≠ procès tenu',
    script: 'scripts/qa/test-wording-proces.mjs',
    bloquant: true,
  },
  {
    nom: 'Lexique du filtre — « agressée sexuellement » reconnu, « violent » ne déclenche pas « viol »',
    script: 'scripts/qa/test-lexique.mjs',
    bloquant: true,
  },
  {
    nom: 'Discovery quotidien — vérification des extractions, familles de dépêches, messages Telegram',
    script: 'scripts/qa/test-discovery.mjs',
    bloquant: true,
  },
  {
    nom: 'Une affaire, une décision (Discovery) · réponses publiques et dates écrites (Maintenance)',
    script: 'scripts/qa/test-unite-decision.mjs',
    bloquant: true,
  },
  {
    nom: 'Signaux réunis avant d’être décidés · un voisin sans indice positif n’est pas un candidat · trois états d’identité · ancien bouton inerte (fixtures synthétiques)',
    script: 'scripts/qa/test-rapprochement-signaux.mjs',
    bloquant: true,
  },
  {
    nom: 'Une décision humaine, une suite · doctrine judiciaire (stade établi par les citations) · « VALIDER ET PUBLIER » · aucun deuxième GO',
    script: 'scripts/qa/test-une-decision.mjs',
    bloquant: true,
  },
  {
    nom: 'Enrichissement multi-surfaces — faits (pas articles) comparés à la mémoire, mobilisation, mesure territoriale à date relative, une information lue par fiche et Hub',
    script: 'scripts/qa/test-enrichissement.mjs',
    bloquant: true,
  },
  {
    nom: 'Courrier : émetteur, destinataire et état vérifiés ensemble — « courrier adressé aux parents » par une administration n’est jamais une lettre des parents (cas du 31/12)',
    script: 'scripts/qa/test-emetteur-courrier.mjs',
    bloquant: true,
  },
  {
    nom: 'Alternative aux poursuites — statut générique ni condamnation ni relaxe : carte, filtres, fiche, Hubs, méthodologie, migrations 038/039, matière Étuz',
    script: 'scripts/qa/test-alternative-poursuites.mjs',
    bloquant: true,
  },
  {
    nom: 'Cohérence statut affiché ↔ décision actuelle (arbitrage du 30/12) — moteur sur fixture 0155 et cas synthétiques ; fiches réelles : bloc de nature opposée bloquant, contradiction probable listée (alerte majeure avant approbation, jamais un veto)',
    script: 'scripts/qa/test-coherence-judiciaire.mjs',
    bloquant: true,
  },
  {
    nom: 'Nouveau Hub actionnable (PRÉPARER LE HUB → dossier consultable, rejeu sans doublon, rien publié) · « À lire aussi » = piste, jamais preuve (article lié, date, portée)',
    script: 'scripts/qa/test-hub-et-pistes.mjs',
    bloquant: true,
  },
  {
    nom: 'Hubs futurs sans agent — matière composée (jamais inventée), GO « PUBLIER LE HUB » sur l’empreinte, projection, parcours raccordé aux workflows',
    script: 'scripts/qa/test-hub-publication.mjs',
    bloquant: true,
  },
  {
    nom: 'Dossiers éditoriaux — lien transversal documenté ou navigation neutre ; aucun fait d’une affaire présenté comme commun ; GO consigné avant toute publication',
    script: 'scripts/qa/test-dossiers-editoriaux.mjs',
    bloquant: true,
  },
  {
    nom: 'Mise à jour d’une fiche publiée par un événement judiciaire sans changement de statut — sélection, changements vs version publique, message « mise à jour », promotion après clic, contenu servi vérifié',
    script: 'scripts/qa/test-fiche-maj.mjs',
    bloquant: true,
  },
  {
    nom: 'Une relecture enrichit les acquis, elle ne les remplace pas — fusion avec la version approuvée, diff sans faux retrait, message de mise à jour, empreinte et clic, faits territoriaux (6 cas réels rejoués)',
    script: 'scripts/qa/test-acquis.mjs',
    bloquant: true,
  },
  {
    nom: 'Détecteur de noms (30/12) — fiche : point MAJEUR NOM_POSSIBLE non bloquant, visible dans un message long ; social : blocage au seul niveau « forte » (textes, légende, visuel, texte alternatif, premier commentaire), « revue » signalé ; jamais la valeur détectée (noms inventés) — PAS une garantie exhaustive',
    script: 'scripts/qa/test-detecteur-noms.mjs',
    composant: 'commun',
    bloquant: true,
  },
  {
    nom: 'Information validée → pages existantes — destinations calculées (fiche approuvée, Hub publié), portée jamais devinée, rien d’exposé hors pages publiques',
    script: 'scripts/qa/test-destinations.mjs',
    bloquant: true,
  },
  {
    nom: 'Confirmation d’un enrichissement — message selon l’issue réelle (conservé · publié et vérifié avec URL · bloqué avec motif) ; nouvelle affaire inchangée',
    script: 'scripts/qa/test-confirmation-enrichissement.mjs',
    bloquant: true,
  },
  {
    nom: 'Fermer la boucle — clics Telegram, rapprochements (géographie, sources), événements institutionnels, un fait = un événement',
    script: 'scripts/qa/test-boucle.mjs',
    bloquant: true,
  },
  {
    nom: 'Règle A (reprise d’un fait judiciaire par ≥ 3 éditeurs dont une référence) · bloc qualité du message Discovery · réexamen à 7 jours · confirmation signée du recoupement',
    script: 'scripts/qa/test-recoupement-reprise.mjs',
    bloquant: true,
  },
  {
    nom: 'Une affaire, un rapprochement · RAPPROCHER ET PUBLIER (état cité + GO en un clic) · doublon : deux établissements nommés différents ne se bloquent pas ; rejeu Lamarck',
    script: 'scripts/qa/test-rapprocher-publier.mjs',
    bloquant: true,
  },
  {
    nom: 'Recherche complémentaire — une affaire repérée par un seul article est corroborée par une recherche par établissement et commune (sans fenêtre de dates) ; rejeu Saint-Genès',
    script: 'scripts/qa/test-recherche-complementaire.mjs',
    bloquant: true,
  },
  {
    nom: 'Fait déjà publié — un fait que la fiche porte déjà n’est pas une information à décider (au plus, une source à rattacher) ; rejeu Rots',
    script: 'scripts/qa/test-fait-deja-publie.mjs',
    bloquant: true,
  },
  {
    nom: 'Résolveur — départage par les sources et la chronologie (plusieurs candidates ≠ ambiguïté tant qu’on ne les a pas comparées)',
    script: 'scripts/qa/test-departage.mjs',
    bloquant: true,
  },
  {
    nom: 'Fiabilité de la chaîne (27/11) — cœur de rythme, reprise automatique bornée, alertes non répétées, demandes inapplicables retirées sans perte',
    script: 'scripts/qa/test-fiabilite-27-11.mjs',
    bloquant: true,
  },
  {
    nom: 'Sobriété Neon (10/12) — passage sauté seulement si rien n’a pu changer (doute ⇒ complet) ; lecture ciblée des dossiers sans changer aucun plan',
    script: 'scripts/qa/test-sobriete-neon.mjs',
    bloquant: true,
  },
  {
    nom: 'Avant envoi — ce qui ne peut pas aboutir n’est jamais soumis à décision (contrat d’application, parole sans date, création périmée, mises à jour concurrentes)',
    script: 'scripts/qa/test-preflight-envoi.mjs',
    bloquant: true,
  },
  {
    nom: 'Audit du 26/11 — rattachement douteux dit dans le message (adresse ≠ phrase citée)',
    script: 'scripts/qa/test-audit-26-11.mjs',
    bloquant: true,
  },
  {
    nom: 'Alerte de clic — une erreur secondaire après une application réussie n’est pas l’échec de la décision',
    script: 'scripts/qa/test-alerte-clic.mjs',
    bloquant: true,
  },
  {
    nom: 'Lot 16/11 — accusé d’une approbation de page d’affaire publique, mise à jour décidable d’un Hub publié, câblage des workflows',
    script: 'scripts/qa/test-lot-16-11.mjs',
    bloquant: true,
  },
  {
    nom: 'Projection des évolutions — affaire absente de l’artefact ≠ échec ; non projetable sur le site = conflit à arbitrer',
    script: 'scripts/qa/test-classer-projection.mjs',
    bloquant: true,
  },
  {
    nom: 'Publication autonome — garde-fous (HOLD, REVIEW, à corriger, doublon, sources) et point de carte jamais inventé',
    script: 'scripts/qa/test-publication.mjs',
    bloquant: true,
  },
  {
    nom: 'Publication autonome — intégration (GO → publication ; HOLD/sans GO/arriéré → rien ; concurrence ; build en échec ; workflows)',
    script: 'scripts/qa/test-publication-autonome.mjs',
    bloquant: true,
  },
  {
    nom: 'Correction ciblée d’un passage approuvé (RM-20261218-03) — segment exact et unique, champs textuels seulement (jamais date structurée, attribution ni état), intégrité du reste, refus total, idempotence, message avant/après justifié et sourcé',
    script: 'scripts/qa/test-correction-ciblee.mjs',
    bloquant: true,
  },
  {
    nom: 'Révision rédigée d’une fiche approuvée (19/12/2026) — retraits et remplacements d’étapes motivés, source non admissible retirée partout, état judiciaire aligné sur la carte, intégrité du reste, refus total',
    script: 'scripts/qa/test-revision-redigee.mjs',
    bloquant: true,
  },
  {
    nom: 'Anonymisation de l’acteur d’une réaction (30/12/2026) — cible par index et empreinte de réaction, version vérifiée, dérivation stricte (aucune identité substituée), citations/dates/sources intactes, rejeu sans effet, admission, message sans l’ancien nom',
    script: 'scripts/qa/test-anonymisation-reactions.mjs',
    bloquant: true,
  },
  {
    nom: 'Acteur de terrain — bloc attribué, jamais un fait ni une source de l’affaire ; enrichissement rédigé appliqué à UNE version approuvée (refus si périmée) ; empreinte, message, rendu, workflow',
    script: 'scripts/qa/test-acteurs-terrain.mjs',
    bloquant: true,
  },
  {
    nom: 'Circuit éditorial (18/12) — instruction des dossiers (36 faits réels : regroupement, statuts, stock à part, rejeu, échec transitoire, double clic, GO concurrents), opportunités Muse (preuve, repartages, brouillon jamais publié), acteurs de terrain sans perte ni doublon',
    script: 'scripts/qa/test-circuit-editorial.mjs',
    bloquant: true,
  },
  {
    nom: 'Brouillons d’articles (NO GO du 19/12) — empreinte calculée sur tout le texte, GO lié à cette empreinte, ébauche jamais publiable, aucun gabarit ni section en double, promesse tenue, réactions datées et sourcées, matrice juridique couverte',
    script: 'scripts/qa/test-brouillons-articles.mjs',
    bloquant: true,
  },
  {
    nom: 'Articles publiés (arbitrage du 19/12) — versions figées indépendantes des brouillons : brouillon modifiable sans casser le build, version publique identique, brouillon non validé jamais servi, altération bloquante, bascule par nouveau GO sans changement d’URL, historique conservé',
    script: 'scripts/qa/test-articles-publies.mjs',
    bloquant: true,
  },
  {
    nom: 'Carte de la demande SEO — segments et décomptes seulement ; aucune requête de recherche ne sort dans le résumé public',
    script: 'scripts/qa/test-carte-demande.mjs',
    bloquant: true,
  },
  {
    nom: 'Première fiche d’une affaire DÉSIGNÉE — hors périmètre du relais seulement ; HOLD, retrait, fiche approuvée, proposition en attente toujours contrôlés ; aucune publication',
    script: 'scripts/qa/test-premiere-fiche-designee.mjs',
    bloquant: true,
  },
  {
    nom: 'Correction de données (CI) — fermé par défaut : fichier de migration nommé, GO-NNN, insert/update gardés, jamais delete/drop/publication_status ; 029 acceptée',
    script: 'scripts/qa/test-correction-donnees.mjs',
    bloquant: true,
  },
  {
    nom: 'Neutralisation d’un fait ACCEPT erroné — décision conservée, exclu de toute surface (fiche, Hub, dossier, social, case_events, mise à jour de fiche), toujours connu de l’anti-doublon, écrit seulement par une correction épinglée',
    script: 'scripts/qa/test-neutralisation-fait.mjs',
    bloquant: true,
  },
  {
    nom: 'Pont fiche → carte — une fiche approuvée en avance sur la carte (décision citée) fait partir une proposition d’état applicable, ou une alerte ; jamais d’application, jamais de régénération à reculons',
    script: 'scripts/qa/test-pont-etat.mjs',
    bloquant: true,
  },
  {
    nom: 'Telegram PUBLIER — GO explicite via publier-affaire, REJECT conserve, REVIEW ne publie rien, localisation jamais inventée',
    script: 'scripts/qa/test-proposition-publication.mjs',
    bloquant: true,
  },
  {
    nom: 'Fiches individuelles — une seule mémoire (liens d’événements, réactions attribuées, rien de privé)',
    script: 'scripts/qa/test-fiches.mjs',
    bloquant: true,
  },
  {
    nom: 'Fiche individuelle — pas de page sans approbation (empreinte du dossier), APPROUVER ≠ PUBLIER, prise de parole sans effet sur l’état',
    script: 'scripts/qa/test-fiche-approbation.mjs',
    bloquant: true,
  },
  {
    nom: 'Priorité des approbations de fiche — une approbation supplantée ne remplace jamais le contenu autorisé le plus récent (sélection, GO de lot, retrait/HOLD, relecture, abandon sur push refusé)',
    script: 'scripts/qa/test-fiche-priorite.mjs',
    bloquant: true,
  },
  {
    nom: 'Accueil — H1 visible, vrais liens vers les fiches publiées, ancres stables /#affaire-<id> sans popup à l’arrivée',
    script: 'scripts/qa/test-accueil-liens-ancres.mjs',
    bloquant: true,
  },
  {
    nom: 'JSON dans le HTML — une donnée ne ferme jamais la balise <script> (échappement commun), JSON.parse la restitue à l’identique',
    script: 'scripts/qa/test-json-script.mjs',
    bloquant: true,
  },
  {
    nom: 'Chronologie des fiches — repère temporel (date d’événement ≠ date de publication), ordre croissant du Déroulé, des Paroles et des Sources, couverture du corpus, aucune perte (`--dist web/dist` : HTML produit)',
    script: 'scripts/qa/test-chronologie.mjs',
    bloquant: true,
  },
  {
    nom: 'Couverture en fiches — affaire de la carte sans fiche : rattrapage éligible quel que soit l’âge des sources (fraîcheur ≠ éligibilité), plafond 1/24 h, refus et désaccords d’état jamais en boucle, constat au rapport hebdomadaire, aucun lien vers une fiche non générée',
    script: 'scripts/qa/test-couverture-fiches.mjs',
    bloquant: true,
  },
  {
    nom: 'Sitemap et canonicals — population = pages générées indexables (jamais le catalogue), exclusions motivées, canonical propre à chaque page, déclaration dans robots.txt',
    script: 'scripts/qa/test-sitemap-canonical.mjs',
    bloquant: true,
  },
  {
    nom: 'Génération des fiches — gardes d’extraction (citation entière, date écrite, quantités, issue, nom, nombre d’enfants, appel/finalité), état contredit ou non étayé ⇒ jamais READY, proposition Telegram',
    script: 'scripts/qa/test-generer-fiche.mjs',
    bloquant: true,
  },
  {
    nom: 'Application d’une version finale de fiche à un dossier de Hub — empreinte exacte, refus sur modification concurrente, cumul de lignes, exception sans effet sur le contenu public, lot réel cohérent',
    script: 'scripts/qa/test-appliquer-hubs.mjs',
    bloquant: true,
  },
  {
    nom: 'Diagnostic territorial — évolue avec la mémoire, aucune notification sans changement',
    script: 'scripts/qa/test-diagnostic.mjs',
    bloquant: true,
  },
  {
    nom: 'Diffusion sociale (Buffer) — éligibilité, messages, idempotence, réconciliation, retrait, secrets (mocks : aucune publication)',
    script: 'scripts/qa/test-diffusion-sociale.mjs',
    composant: 'social',
    bloquant: true,
  },
  {
    nom: 'Relais social REVIEW — anti-backfill (T0, fraîcheur, exclusions), GO social un clic, identité immuable, retraits, timeouts, coupe-circuit, aucun contournement (mocks : aucune publication)',
    script: 'scripts/qa/test-relais-social.mjs',
    composant: 'social',
    bloquant: true,
  },
  {
    nom: 'Relais social REVIEW — canal Instagram : légende et visuel dérivés de la matière approuvée, GO Instagram indépendant, image à empreinte immuable, anti-backfill, un seul post, retraits (mocks : aucun navigateur, aucune publication)',
    script: 'scripts/qa/test-relais-instagram.mjs',
    composant: 'social',
    bloquant: true,
  },
  {
    nom: 'Format social expérimental « abonnement » (15/12) — titre avant le lieu, jalons du dossier approuvé, appel à s’abonner, X hors test, altérations refusées, affaires non listées inchangées (données réelles : aucune base, aucune publication)',
    script: 'scripts/qa/test-format-abonnement.mjs',
    composant: 'social',
    bloquant: true,
  },
  {
    nom: 'Après les annonces (23/12) — 20 cas de la mission : angles A–I, réponse qui remplace la question, absences, reprises, pause, acteur sensible, Muse, circuit de fond de bout en bout (GO par réseau, recontrôle, média identique) ; essai à sec sur la matière Paris réelle (doubles : aucune base, aucune publication)',
    script: 'scripts/qa/test-apres-annonces.mjs',
    composant: 'social',
    bloquant: true,
  },
  {
    nom: 'Maintenance sociale éditoriale (28/12) — établissement sans valeur technique, fonction éditoriale (décidée / demandée / niée / autre personne / annoncée), Agde, Lamarck, Le Perreux, Tarnos, 0157, Soyaux, 15 garde-fous, lecture éditoriale Telegram, accroche sociale hors empreinte (lecture seule)',
    script: 'scripts/qa/test-maintenance-sociale.mjs',
    composant: 'social',
    bloquant: true,
  },
  {
    nom: 'Relais social — doctrine du 11/12 (A–F) : 24 scénarios de recette, cohérence X / Facebook / Instagram, rejeu temporel SOC-NON-DATE (fixtures : aucune base, aucune publication)',
    script: 'scripts/qa/test-doctrine-sociale.mjs',
    composant: 'social',
    bloquant: true,
  },
  {
    nom: 'Relais social REVIEW — format X standard des prises de parole : « lieu : acteur évoque … », Source / adresse / A suivre sur SNY, évocation approuvée pour la citation exacte (jamais de paraphrase machine), Facebook inchangé',
    script: 'scripts/qa/test-parole-x.mjs',
    composant: 'social',
    bloquant: true,
  },
  {
    nom: 'Diffusion sociale — le vrai script en processus (coupe-circuit : aucun appel sortant sans mode REVIEW, T0 vérifié, tables présentes)',
    script: 'scripts/qa/test-diffuser-script.mjs',
    composant: 'social',
    bloquant: true,
  },
  {
    nom: 'Diffusion sociale — la sonde de schéma Buffer sait échouer (filtre de dates, enums, erreurs typées, statuts) : introspection simulée',
    script: 'scripts/qa/test-buffer-sonde.mjs',
    composant: 'social',
    bloquant: true,
  },
  {
    nom: 'Pilote éditorial social (V4.1) — banc d’essai : fait avant procédure, déclarations, concordance des sources, affaire réconciliée (Montpellier), pare-feux documentaires, traçabilité, sécurité des personnes, corpus réel, aucun chemin Buffer',
    script: 'scripts/qa/test-banc-social.mjs',
    composant: 'social',
    // T3 (mandat du 01/12) : un contrôle social en échec ne bloque pas le web. Ce banc évalue le composeur PILOTE (non utilisé en production :
    // assertion 0 du banc) sur le corpus réel ; le 29/11 il a bloqué toute publication du site pendant 2 jours. Échec = constat signalé, jamais un veto web.
    bloquant: STRICT,
    note: 'Non bloquant pour la publication du site (T3) : banc du composeur social pilote, sur données réelles ; un échec est un constat à traiter côté social.',
  },
  {
    nom: 'Incidents du 12/11 — une affaire = une fiche (garde à la création, rejeu, concurrence, séparation, revue) · recommandations ≠ article · une décision = une portée, des destinations dites fait par fait',
    script: 'scripts/qa/test-incident-12-11.mjs',
    bloquant: true,
  },
  {
    nom: 'Retours « À revoir » du 17/11 — jour de semaine d’un fait annoncé · « fermer » de page ≠ fermeture de structure · reprise ciblée après revue (une affaire, une fois, rien approuvé) · transmission de tous les articles du lot · ancienne proposition inerte',
    script: 'scripts/qa/test-maj-17-11.mjs',
    bloquant: true,
  },
  {
    nom: 'Enrichissement rédigé — précision de date conforme à la source (D9, E3)',
    script: 'scripts/qa/test-precision-dates-enrichissement.mjs',
    bloquant: true,
  },
  {
    nom: 'Résolveur Discovery — affaire anonyme : repli DOUTEUX jamais OK ; affaire nommée absente : voisine (E1, D1). N’était exécuté par aucune QA avant le registre du 05/12',
    script: 'scripts/qa/test-resolver.mjs',
    bloquant: true,
  },
  {
    nom: 'Registre exécutable des règles — décision modifiée sans réévaluation détectée (analyse d’impact), cycle de vie honnête, instructions LLM conformes',
    script: 'scripts/qa/test-registre-regles.mjs',
    bloquant: true,
    composant: 'commun',
  },
  {
    nom: 'Mesures de production du rapport du lundi — lecture seule, indisponible ≠ zéro, identifiants assainis, trous déclarés',
    script: 'scripts/qa/test-mesures-production.mjs',
    bloquant: true,
    composant: 'commun',
  },
  {
    nom: 'Banc de référence permanent — cas réels (Montauban, Tarnos, Camaret, Rezé, FR-0005, HOLD, social) contre la doctrine E/F/T',
    script: 'scripts/qa/test-banc-reference.mjs',
    bloquant: true,
  },
  {
    nom: 'Référentiel éditorial — tout code de blocage expliqué (règle E/F/T, classe, correction) ; incident ≠ refus ; registre des remontées conforme et dédoublonné',
    script: 'scripts/qa/test-referentiel.mjs',
    bloquant: true,
  },
  {
    nom: 'Pages éditoriales (ressources parents, hub Paris) — servies seulement après GO daté, affirmations non vérifiées retirées du public, périmètre Paris intra-muros, aucun lien vers une page non servie',
    script: 'scripts/qa/test-pages-editoriales.mjs',
    bloquant: true,
  },
  {
    nom: 'Régressions de main rendues visibles (RM-20261218-01) — constats non bloquants joints à l’alerte existante et dédoublonnés, commits possibles (suspect principal, hypothèses, cause indéterminée — jamais « établi » automatiquement), échec de PR hérité de main ; banc pilote toujours non bloquant',
    script: 'scripts/qa/test-regressions-qa.mjs',
    bloquant: true,
  },
  {
    nom: 'Corpus réel (data/cases.json)',
    script: 'scripts/qa/check-corpus.mjs',
    bloquant: STRICT,
    note: 'Non bloquant par défaut : les constats portent sur des données réelles publiées, '
      + 'dont la correction est réservée à une décision humaine.',
  },
];

// ---------------------------------------------------------------------
// LOGIQUE DES PORTES — fonctions PURES (testées par scripts/qa/test-qa-composants.mjs, sans lancer aucune étape).
// ---------------------------------------------------------------------
/** Composants dont un échec bloquant ferme la porte : web ← web + commun ; social ← social + commun. */
const PORTEE = Object.freeze({ web: ['web', 'commun'], social: ['social', 'commun'] });

/** `--composant <x>` lu dans argv : null (défaut = porte web, tout exécuté), 'web' ou 'social'. Valeur inconnue ou absente ⇒ erreur (échec fermé). */
export function lireComposant(argv) {
  const i = argv.indexOf('--composant');
  if (i < 0) return { composant: null };
  const v = argv[i + 1];
  return v === 'web' || v === 'social' ? { composant: v } : { erreur: `--composant attend « web » ou « social » (reçu : ${v ?? 'rien'})` };
}

/** Étapes à exécuter : toutes par défaut ; sinon celles du composant demandé et les étapes communes. */
export const etapesDu = (composant, etapes = ETAPES) => (composant ? etapes.filter((e) => PORTEE[composant].includes(composantDe(e))) : etapes);

/** Étapes dont le composant n'est pas reconnu (doit être vide ; sinon run-all refuse de juger). */
export const composantsInconnus = (etapes = ETAPES) => etapes.filter((e) => !COMPOSANTS.includes(composantDe(e))).map((e) => e.script);

/** Scripts à compter EN ÉCHEC sans exécution (SNY_QA_SIMULER_ECHEC). */
export const echecsSimules = (env = {}) => new Set(String(env.SNY_QA_SIMULER_ECHEC ?? '').split(',').map((s) => s.trim()).filter(Boolean));

/**
 * @param {{nom:string, composant?:string, bloquant:boolean, ok:boolean}[]} resultats
 * @returns {{web:{ok:boolean, echecs:string[]}, social:{ok:boolean, echecs:string[]}}}
 */
export function portes(resultats) {
  const echecs = (cs) => resultats.filter((r) => r.bloquant && !r.ok && cs.includes(composantDe(r))).map((r) => r.nom);
  const web = echecs(PORTEE.web), social = echecs(PORTEE.social);
  return { web: { ok: !web.length, echecs: web }, social: { ok: !social.length, echecs: social } };
}

/** Code de sortie : la porte du composant demandé (défaut : web). */
export const codeSortie = (p, composant = null) => ((composant === 'social' ? p.social.ok : p.web.ok) ? 0 : 1);

// ---------------------------------------------------------------------
// EXÉCUTION (seulement si lancé directement : l'import par le test n'exécute rien).
// ---------------------------------------------------------------------
async function principal() {
  const { composant, erreur } = lireComposant(process.argv);
  if (erreur) { console.error(`QA_FAILED — ${erreur}`); process.exit(2); }
  const inconnus = composantsInconnus();
  if (inconnus.length) { console.error(`QA_FAILED — composant inconnu pour : ${inconnus.join(', ')}`); process.exit(2); }
  const simules = echecsSimules(process.env);
  const resume = [];

  for (const e of etapesDu(composant)) {
    console.log(`\n${'─'.repeat(72)}\n▶ [${composantDe(e)}] ${e.nom}\n${'─'.repeat(72)}`);
    let ok;
    if (simules.has(basename(e.script))) { console.log(`ÉCHEC SIMULÉ (SNY_QA_SIMULER_ECHEC) — ${basename(e.script)} non exécuté, compté en échec`); ok = false; }
    else ok = spawnSync(process.execPath, [resolve(ROOT, e.script)], { cwd: ROOT, stdio: 'inherit' }).status === 0;
    resume.push({ nom: e.nom, composant: composantDe(e), ok, bloquant: e.bloquant, note: e.note });
  }

  console.log(`\n${'═'.repeat(72)}\nRÉCAPITULATIF QA${composant ? ` — composant ${composant}` : ''}\n${'═'.repeat(72)}`);
  for (const r of resume) {
    const etat = r.ok ? '✅ PASSED' : r.bloquant ? '❌ FAILED' : '⚠️  CONSTATS';
    console.log(`  ${etat}  [${r.composant}] ${r.nom}`);
    if (r.note && !r.ok) console.log(`           ${r.note}`);
  }

  const p = portes(resume);
  if (process.env.GITHUB_OUTPUT) {
    // En mode --composant, seule la porte évaluée est écrite (l'autre n'a pas été exécutée).
    // constats=true : une étape NON bloquante a échoué (banc social, corpus) — lu par l'alerte de la porte sociale (RM-20261218-01) ; ne change aucune porte.
    const lignes = [composant !== 'social' && `web_ok=${p.web.ok}`, composant !== 'web' && `social_ok=${p.social.ok}`, `constats=${resume.some((r) => !r.ok && !r.bloquant)}`].filter(Boolean);
    appendFileSync(process.env.GITHUB_OUTPUT, lignes.join('\n') + '\n');
  }
  console.log('');
  if (composant === 'social') {
    if (p.social.ok) { console.log('QA_SOCIAL_PASSED — porte sociale ouverte : la diffusion peut s’exécuter.'); process.exit(0); }
    console.log(`QA_SOCIAL_FAILED — ${p.social.echecs.length} contrôle(s) bloquant(s) social/commun en échec : diffusion sociale bloquée.`);
    process.exit(1);
  }
  if (composant !== 'web' && !p.social.ok) {
    console.log(`COMPOSANT SOCIAL EN ÉCHEC — diffusion sociale bloquée, publication web non affectée (${p.social.echecs.length} contrôle(s) : ${p.social.echecs.map((n) => n.slice(0, 60)).join(' · ')}).`);
    if (process.env.GITHUB_ACTIONS) console.log('::warning title=QA sociale::COMPOSANT SOCIAL EN ÉCHEC — diffusion sociale bloquée, publication web non affectée');
  }
  if (p.web.ok) { console.log(`QA_PASSED — aucun contrôle bloquant web/commun en échec${p.social.ok ? '.' : ' (composant social en échec, isolé : T3).'}`); process.exit(codeSortie(p, composant)); }
  console.log(`QA_FAILED — ${p.web.echecs.length} contrôle(s) bloquant(s) web/commun en échec.`);
  process.exit(codeSortie(p, composant));
}

const memeFichier = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
if (process.argv[1] && memeFichier(fileURLToPath(import.meta.url), resolve(process.argv[1]))) await principal();
