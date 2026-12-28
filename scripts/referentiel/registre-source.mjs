// =====================================================================
// scripts/referentiel/registre-source.mjs — SOURCE du registre exécutable des règles (docs/referentiel/registre-regles.json).
//
// Une entrée = une décision d'Adrien rattachée au cadre unique E1–E5 / profils C,F,H,S / F1–F6 / T1–T4, et ce qui l'EXÉCUTE réellement :
// composants, surfaces, contrôles, instructions d'agent/LLM, tests (scripts de QA et scénarios du banc), mode d'exécution, cycle de vie, preuve de production.
// Le texte de décision est EMPREINTÉ : le changer sans réévaluer (mettre à jour `evalue` après revue des composants, instructions et tests listés)
// fait échouer la QA (scripts/qa/test-registre-regles.mjs) avec l'analyse d'impact. Rien ici n'est déclaré « vérifié en production » sans preuve.
//   node scripts/referentiel/registre.mjs ecrire     régénère registre-regles.json + REGISTRE_REGLES.md (+ outil HTML local hors dépôt : --html)
// =====================================================================

/** Modes d'exécution (mission 2) : ce qui est réellement assertable, et ce qui ne l'est pas. */
export const MODES = Object.freeze({
  deterministe: 'contrôle pur, assertable par test',
  parametrable: 'contrôle pur dont la valeur vit dans data/parametres-editoriaux.json',
  semantique: 'jugement du modèle ou de l’humain (pertinence, sens) : évalué par relecture et contrôle hebdomadaire, jamais déclaré entièrement assertable',
  redactionnel: 'écriture (wording, attribution) : gabarits testés + relecture',
  arbitrage: 'décision humaine requise (GO, REVIEW, arbitrage ouvert)',
});
/** Cycle de vie : une décision reste OUVERTE tant qu'elle n'est pas « verifiee » (contenu servi ou diffusé contrôlé). */
// Preuves exigées (scripts/referentiel/registre.mjs) : testee_local = tests listés et verts sur un poste ; testee_ci = `preuve_ci` (passage vert d'un workflow) ;
// deployee = `preuve_deploiement` (fusion sur main) ; verifiee = `preuve_production` { objet, le, constat } : une OCCASION RÉELLE d'exécution dont le contenu servi
// ou diffusé a été contrôlé. Jamais de promotion automatique (ni par le temps écoulé, ni par l'absence d'erreur) : une règle sans occasion réelle reste non vérifiée.
export const CYCLE = Object.freeze(['decidee', 'documentee', 'implementee', 'testee_local', 'testee_ci', 'deployee', 'verifiee']);
/** Nature d'un élément d'exécution : seule une décision engage la doctrine ; une hypothèse à effet éditorial est DÉCLARÉE ici et listée au rapport. */
export const NATURES = Object.freeze({ decision: 'décision humaine explicite', parametre: 'valeur technique dérivée d’une décision', hypothese: 'hypothèse d’implémentation à effet éditorial, à confirmer' });

const T = (s) => `scripts/qa/${s}.mjs`;
export const REGLES = [
  { id: 'E1-RATTACHEMENT-SANS-ETABLISSEMENT', regle: 'E1', profils: ['C'], divergence: 'D1',
    decision: { ref: 'ID-01, PER-02, PER-05', le: '2026-12-01', texte: 'Commune obligatoire par défaut ; le nom de l’établissement ne l’est pas dans certains cas, notamment les petites communes ; si trop flou = REVIEW ; nom ou arrondissement si grande ville.' },
    attendu: 'Affaire non nommée + éléments concordants (commune associée au rôle, département, rôle, marqueur judiciaire) → rattachement DOUTEUX arbitré par un humain, jamais une preuve automatique ; affaire nommée absente de l’article → NON_RATTACHABLE (Discovery : voisine → REVIEW).',
    mode: 'deterministe', surfaces: ['maintenance', 'discovery', 'fiche'],
    composants: ['scripts/lib/etat-affaire.mjs', 'scripts/lib/preuve-claim.mjs', 'scripts/lib/resolver.mjs', 'scripts/lib/fiche-sources.mjs'],
    controles: ['rattacher() → DOUTEUX', 'preuve-claim : RATTACHEMENT_SANS_ETABLISSEMENT_A_ARBITRER'], instructions: [],
    tests: { scripts: [T('test-routage'), T('test-resolver')], banc: ['B09', 'B10'] }, cycle: 'testee_local',
    hypotheses: [
      { quoi: 'grande ville sans arrondissement', valeur: 'Paris, Lyon, Marseille → non rattachable (PER-05 : nom ou arrondissement requis)', effet: 'une source « une école de Lyon » ne devient jamais preuve', nature: 'parametre' },
      { quoi: 'marqueur d’affaire anonyme', valeur: 'établissement « non nommé » / « non précisé » dans la fiche', effet: 'une affaire au nom vague mais sans ce marqueur reste exigeante', nature: 'hypothese' },
    ] },
  { id: 'E1-PERIMETRE-ACCUEIL-DOMICILE', regle: 'E1', profils: ['C'], divergence: 'PER-04 (non implémentée avant le 05/12)',
    decision: { ref: 'PER-04', le: '2026-12-01', texte: 'Faire rentrer d’autres types d’affaires est une décision éditoriale structurante = conserver ces affaires en base sans publier à ce stade.' },
    attendu: 'Accueil à domicile : conservé en base, jamais de « VALIDER ET PUBLIER » ni de publication.',
    mode: 'deterministe', surfaces: ['discovery', 'carte'], composants: ['scripts/lib/publication-gates.mjs', 'scripts/lib/qualifier-signal.mjs'],
    controles: ['evaluerPublication : hors périmètre (PER-04)'], instructions: [], tests: { scripts: [], banc: ['B11'] }, cycle: 'testee_local' },
  { id: 'E1-SCORE-PREMIERE-ADMISSION', regle: 'E1', profils: ['C'], divergence: 'D7',
    decision: { ref: 'PER-01', le: '2026-12-01', texte: 'Score minimal 8/10 ; cinq critères booléens de 2 points ; le score vaut pour la première admission.' },
    attendu: 'Le seuil s’applique à l’entrée sur la carte ; une affaire déjà servie n’en sort que par un retrait (statut, revue « retirer », HOLD = gel).',
    mode: 'parametrable', surfaces: ['carte'], composants: ['scripts/project-public.mjs', 'scripts/lib/publication-gates.mjs', 'scripts/qa/check-projection.mjs'],
    controles: ['projeter({admises})', 'check-projection C / H bis'], instructions: [], tests: { scripts: [T('test-publication'), T('test-publication-autonome')], banc: ['B13'] }, cycle: 'testee_local' },
  { id: 'E2-ACCES-LECTURE-PARTIELLE', regle: 'E2', profils: ['C', 'F', 'H'], divergence: 'D2', parametres: 'acces_sources',
    decision: { ref: 'SRC-04, SRC-05, SRC-06, HUB-01', le: '2026-12-01', texte: 'Une lecture partielle qui donne une information complète est légitime ; en cas de doute, corroborer par une autre source ou ne pas utiliser ; une source payante lisible en partie peut être utilisée et citée dans les fiches et Hubs.' },
    attendu: 'Paywall ≠ veto ; lecture partielle exploitable ; jamais un passage non lu (média payant sans mur reconnu = inaccessible) ; le lien payant reste exclu du seul social.',
    mode: 'parametrable', surfaces: ['fiche', 'maintenance', 'hub', 'site', 'social'],
    composants: ['data/parametres-editoriaux.json', 'scripts/lib/parametres.mjs', 'scripts/lib/fiche-sources.mjs', 'scripts/lib/fiche-composer.mjs', 'scripts/lib/fiche-miseajour.mjs', 'scripts/lib/fiche-page.mjs', 'scripts/lib/hub-brouillon.mjs', 'scripts/lib/hub-publication.mjs', 'web/src/lib/territoires.ts', 'scripts/lib/social-editorial.mjs'],
    controles: ['classerAcces()', 'exploitable()', 'payantExclu(media, surface)'], instructions: ['scripts/lib/fiche-extraction.mjs (SYSTEME : seul le texte transmis est lu ; citation littérale)'],
    tests: { scripts: [T('test-fiche-maj'), T('test-hub-et-pistes'), T('test-hub-publication'), T('test-maj-17-11')], banc: ['B05', 'B06', 'B07', 'B08'] }, cycle: 'testee_local',
    hypotheses: [
      { quoi: 'lecture partielle exploitable', valeur: '≥ 250 caractères de corps (min_corps_partiel)', effet: 'en dessous, la source est « inaccessible » même si elle contient l’information', nature: 'hypothese' },
      { quoi: 'lecture libre', valeur: '≥ 600 caractères sans mur détecté (min_corps_libre)', effet: 'fixe « libre » vs « partiel » (alerte d’accès partiel en social)', nature: 'hypothese' },
      { quoi: 'média payant sans marqueur de mur reconnu', valeur: 'inaccessible', effet: 'un article Mediapart/Libération lu en entier par erreur de détection est écarté (jamais un passage non lu)', nature: 'hypothese' },
      { quoi: 'liste des médias payants', valeur: 'Mediapart, Libération (héritée de CLAUDE.md §3)', effet: 'autres médias payants traités comme les autres (détection du mur)', nature: 'hypothese' },
      { quoi: 'lien payant en social', valeur: 'exclu (profil S : lien lisible par le public)', effet: 'aucun post ne renvoie vers un article payant', nature: 'parametre' },
    ] },
  { id: 'E3-ETAT-CARTE-NON-VETO', regle: 'E3', profils: ['C', 'F'], divergence: 'D4',
    decision: { ref: 'JUD-02, JUD-03', le: '2026-12-01', texte: 'Cet état stocké ne devient pas un veto contre l’information nouvelle.' },
    attendu: 'État plus avancé établi par une preuve citée → fiche proposable à l’état des sources (point majeur), transition proposée à la Maintenance ; contradiction de même rang ou état sans citation → bloqué.',
    mode: 'deterministe', surfaces: ['fiche', 'maintenance'], composants: ['scripts/lib/fiche-composer.mjs', 'scripts/proposer-premieres-fiches.mjs', 'scripts/proposer-mises-a-jour-fiches.mjs'],
    controles: ['composer : ETAT_CARTE_EN_RETARD / ETAT_CARTE_PERIME_OU_CONTREDIT'], instructions: [],
    tests: { scripts: [T('test-generer-fiche')], banc: ['B01', 'B02', 'B03', 'B04'] }, cycle: 'testee_local' },
  { id: 'E3-PRECISION-DES-DATES', regle: 'E3', profils: ['F'], divergence: 'D9',
    decision: { ref: 'DAT-01, DAT-02, DAT-03, DAT-04', le: '2026-12-01', texte: 'Une date approximative suffit si la source et le statut procédural sont clairs ; une précision mensuelle ou une date de source peut apparaître sans bloquer.' },
    attendu: 'Date au jour, au mois ou à l’année selon la source ; date d’article jamais présentée comme date des faits ; date malformée refusée.',
    mode: 'deterministe', surfaces: ['fiche'], composants: ['scripts/lib/enrichissement.mjs', 'scripts/lib/fiche-rendu.mjs', 'scripts/lib/chronologie.mjs'],
    controles: ['problemeDate()'], instructions: [], tests: { scripts: [T('test-precision-dates-enrichissement'), T('test-acteurs-terrain')], banc: ['B16'] }, cycle: 'testee_local' },
  { id: 'E4-REALISATION-D-UNE-ANNONCE', regle: 'E4', profils: ['F'], divergence: 'AUCUN_EVENEMENT_JUDICIAIRE',
    decision: { ref: 'E3/E4 (mandat 01/12) ; remontée RM-20261123-01', le: '2026-12-05', texte: 'Une page publique devenue inexacte par le temps (annonce réalisée) doit être mise à jour.' },
    attendu: 'Réalisation étayée d’une mesure que la fiche dit « annoncée » → mise à jour de fiche ; une réaction ou une mesure nouvelle reste servie par la projection, sans nouvelle version.',
    mode: 'deterministe', surfaces: ['fiche', 'maintenance'], composants: ['scripts/lib/fiche-miseajour.mjs'],
    controles: ['realiseUneAnnonce()'], instructions: [], tests: { scripts: [T('test-fiche-maj'), T('test-maj-17-11')], banc: ['B14'] }, cycle: 'testee_local' },
  { id: 'E5-PROTECTION-DES-PERSONNES', regle: 'E5', profils: ['C', 'F', 'H', 'S'], divergence: 'D5', arbitrage: 'A1',
    decision: { ref: 'ETH-01, HUB-02 ; PR 189 (04/12) ; A1 ouvert', le: '2026-12-04', texte: 'Pas de noms de victimes ou d’accusés ; protection actuelle des décomptes maintenue jusqu’à clarification des décisions contradictoires sur les nombres.' },
    attendu: 'Nom, initiale, âge, nombre exact d’enfants : jamais publiés (rendu, projection, social).',
    mode: 'deterministe', surfaces: ['fiche', 'hub', 'social', 'site'], composants: ['scripts/lib/garde-publique.mjs', 'scripts/lib/fiche-extraction.mjs', 'scripts/lib/fiche-composer.mjs', 'scripts/lib/social-editorial.mjs', 'scripts/controle-productions.mjs'],
    controles: ['decompte()', 'NOMBRE_ENFANTS_DANS_LA_FICHE', 'NOM_MIS_EN_CAUSE_DANS_LA_FICHE'], instructions: ['scripts/lib/fiche-extraction.mjs (SYSTEME §5 PROTECTION)', 'docs/prompt_crawler.md'],
    tests: { scripts: [T('test-generer-fiche')], banc: ['B18'] }, cycle: 'testee_local',
    hypotheses: [
      { quoi: 'détection d’un décompte', valeur: 'nombre + enfants/élèves/victimes/plaintes, dates et composition familiale exclues (decompte())', effet: 'tout décompte retiré au rendu tant que A1 est ouvert, y compris « plusieurs dizaines de plaintes »', nature: 'hypothese' },
      { quoi: 'prénom + initiale', valeur: 'motif « Prénom X. » bloqué', effet: 'faux positif possible (« Charles V. ») : blocage, jamais publication', nature: 'hypothese' },
    ] },
  { id: 'E5-ROLE-ADMIS-SOCIAL', regle: 'E5', profils: ['S'], divergence: 'D8',
    decision: { ref: 'ETH-01, HUB-02, TXT-08', le: '2026-12-01', texte: 'Protection juridique = ne pas donner de noms des accusés/victimes, le reste ok ; une fonction unique peut déclencher un avertissement de revue sans empêcher le GO.' },
    attendu: 'Rôle admis dans les posts ; fonction unique identifiante → point de REVUE visible, pas un blocage ; noms, initiales, âges, décomptes toujours bloqués.',
    mode: 'deterministe', surfaces: ['social'], composants: ['scripts/lib/social-editorial.mjs', 'scripts/lib/instagram-visuel.mjs'],
    controles: ['gardes() : REVUE_FONCTION_UNIQUE'], instructions: [], tests: { scripts: [T('test-banc-social')], banc: ['B21'] }, cycle: 'testee_local' },
  // 07/12 : DST-05/DST-07 (01/12, « nouveau bloc préparé ») REMPLACÉES par ULT-03 (05/12) à la fusion de la PR 196 : seul un dossier éditorial reçoit d'un Hub automatiquement.
  { id: 'F1-HUB-ABSENCE-DE-BLOC', regle: 'F1', profils: ['H'], divergence: 'D6',
    decision: { ref: 'ULT-03 (remplace DST-05, DST-07)', le: '2026-12-05', texte: 'Un fait propre à une affaire n’est jamais présenté comme commun ; un dossier éditorial reçoit une information dans un bloc existant, sinon elle est à examiner ; une navigation territoriale ne reçoit rien d’elle-même.' },
    attendu: 'Dossier sans bloc adapté : blocage nommé (« aucun bloc existant… revue ciblée »), validation conservée, aucun GO redemandé ; jamais de bloc créé d’office ; navigation : rien.',
    mode: 'deterministe', surfaces: ['hub'], composants: ['scripts/lib/destinations.mjs', 'scripts/lib/qualification-hubs.mjs'],
    controles: ['destinationsDe : bloques'], instructions: [], tests: { scripts: [T('test-destinations'), T('test-confirmation-enrichissement'), T('test-dossiers-editoriaux')], banc: ['B17'] }, cycle: 'testee_local',
    hypotheses: [
      { quoi: 'bloc « approprié »', valeur: 'blocDe(nature, groupes du Hub) — correspondance par nature du fait', effet: 'une information dont la nature n’a pas de bloc du même sens est bloquée pour revue, même si un humain l’aurait placée', nature: 'hypothese' },
    ] },
  { id: 'F5-HOLD-PERIMETRE', regle: 'F5', profils: ['C', 'F', 'H', 'S'], divergence: 'D3',
    decision: { ref: 'GO-07', le: '2026-12-01', texte: 'Un hold ou un REVIEW n’empêche pas des mises en production de modifications passées ; il ne suspend que la matière soumise à approbation sur la décision.' },
    attendu: 'Chaque HOLD porte un périmètre explicite ; chaque composant ne lit que les HOLD de sa surface ; sans périmètre : toutes surfaces (échec fermé).',
    mode: 'parametrable', surfaces: ['carte', 'etat', 'fiche', 'hub', 'social', 'enrichissement'],
    composants: ['data/publication-holds.json', 'scripts/lib/holds.mjs', 'web/src/lib/fiche.ts', 'web/src/lib/territoires.ts'],
    controles: ['holdsPour(surface)'], instructions: [], tests: { scripts: [T('test-fiche-approbation'), T('test-echeance-passee'), T('test-acquis')], banc: ['B12', 'B22'] }, cycle: 'testee_local',
    hypotheses: [
      { quoi: 'HOLD sans périmètre ou périmètre illisible', valeur: 'toutes les surfaces', effet: 'gel plus large que la matière (échec fermé)', nature: 'hypothese' },
      { quoi: 'exception GO-07 (version approuvée avant la pose du HOLD)', valeur: 'appliquée à la promotion de fiche seulement ; social, Hub et état restent gelés', effet: 'un post ou une transition approuvés avant un HOLD restent suspendus', nature: 'hypothese' },
      { quoi: 'approbation le jour même de la pose du HOLD', valeur: 'bloquée (pose datée au jour)', effet: 'prudence sur l’ordre réel', nature: 'hypothese' },
    ] },
  { id: 'F5-APPROUVE-JAMAIS-PERDU', regle: 'F5', profils: ['F'], divergence: null,
    decision: { ref: 'GO (audit 28/11)', le: '2026-11-28', texte: 'Ce qui est approuvé ne disparaît pas sans être nommé.' },
    attendu: 'Version approuvée non servie de la même lignée → réconciliation proposée ; jamais sans base connue.',
    mode: 'deterministe', surfaces: ['fiche'], composants: ['scripts/lib/fiche-miseajour.mjs'], controles: ['versionsApprouveesPerdues()'], instructions: [],
    tests: { scripts: [T('test-fiche-maj')], banc: ['B15'] }, cycle: 'deployee', preuve_ci: 'run-all exécuté en CI à chaque passage sny-telegram / sny-clics sur main (étape « QA avant toute publication »)', preuve_deploiement: 'PR 161 (c058564) fusionnée', occasions: 'réconciliation proposée FR-2026-0144 / FR-2026-0046 (journal 28/11) — contenu servi non contrôlé : non vérifiée' },
  { id: 'T3-ISOLEMENT-SOCIAL-WEB', regle: 'T3', profils: ['S'], divergence: 'D10',
    decision: { ref: 'mandat 01/12 (T3)', le: '2026-12-01', texte: 'Un post défaillant n’arrête pas une fiche valide.' },
    attendu: 'Échec social → porte sociale fermée, publication web non affectée ; défaut commun → les deux.',
    mode: 'deterministe', surfaces: ['social', 'site'], composants: ['scripts/qa/run-all.mjs', '.github/workflows/sny-clics.yml', '.github/workflows/sny-telegram.yml', '.github/workflows/sny-diffusion.yml'],
    controles: ['portes()', 'run-all --composant social'], instructions: [], tests: { scripts: [T('test-qa-composants')], banc: ['B19'] }, cycle: 'testee_local' },
  { id: 'T4-MOTIF-EXPLIQUE', regle: 'T4', profils: ['C', 'F', 'H', 'S'], divergence: null,
    decision: { ref: 'mandat 01/12 (T4) ; référentiel 05/12', le: '2026-12-05', texte: 'Un motif opaque ne suffit plus : tout refus dit sa règle, sa classe et la correction attendue ; un incident technique n’est jamais présenté comme un refus.' },
    attendu: 'Tout code de blocage a une explication (motifs.mjs) ; messages Telegram enrichis sans notification supplémentaire.',
    mode: 'deterministe', surfaces: ['fiche', 'maintenance', 'site'], composants: ['scripts/lib/motifs.mjs', 'scripts/proposer-premieres-fiches.mjs', 'scripts/proposer-mises-a-jour-fiches.mjs', 'scripts/verifier-site.mjs'],
    controles: ['expliquer()', 'lignesMotifs()'], instructions: [], tests: { scripts: [T('test-referentiel')], banc: ['B20'] }, cycle: 'testee_local' },
  { id: 'E2-PERTINENCE-ET-SENS', regle: 'E2', profils: ['C', 'F', 'H'], divergence: null,
    decision: { ref: 'SRC-02, ID-03 (mandat 01/12)', le: '2026-12-01', texte: 'Une information n’entre que si la source la rapporte sur CETTE affaire, attribuée et citée.' },
    attendu: 'Pertinence et sens jugés par le modèle puis par l’humain avant tout GO ; contrôlés a posteriori par le contrôle hebdomadaire.',
    mode: 'semantique', surfaces: ['fiche', 'hub'], composants: ['scripts/lib/fiche-extraction.mjs', 'scripts/controle-productions.mjs'],
    controles: ['citation littérale vérifiée (extractionValide)', 'GO humain'], instructions: ['scripts/lib/fiche-extraction.mjs (SYSTEME)'],
    tests: { scripts: [T('test-generer-fiche')], banc: [] }, cycle: 'deployee', preuve_ci: 'run-all exécuté en CI à chaque passage sny-telegram / sny-clics sur main (étape « QA avant toute publication »)', preuve_deploiement: 'en production avant le 05/12 (fiche-extraction, GO humain)', occasions: 'contrôle hebdomadaire sny-controle (lecture des fiches servies) ; non entièrement assertable par construction : évaluée par échantillon au rapport du lundi' },
  { id: 'F2-SENS-DES-BOUTONS', regle: 'F2', profils: ["C","F","S"], divergence: null,
    decision: { ref: 'PER-06, PER-07, GO-05, GO-06, ULT-13', le: '2026-12-01', texte: "RAPPROCHER ajoute des sources sans modifier l’état ni publier ; CRÉER crée une candidate distincte, non publiée ; REVIEW laisse l’objet de côté sans écriture publique et conserve la source ou la proposition ; REJECT conserve la version publique actuelle ; un GO web n’est pas un GO social." },
    attendu: "Chaque bouton n’a que l’effet qu’il annonce ; aucune publication ni diffusion par un bouton qui ne la nomme pas.",
    mode: 'deterministe', surfaces: ["discovery","fiche","social"], composants: ["scripts/lib/discovery-messages.mjs","scripts/lib/publication-gates.mjs","scripts/lib/relais-social.mjs"],
    controles: ["messages de proposition","evaluerPublication"], instructions: [], tests: { scripts: [T('test-boucle'), T('test-publication-autonome'), T('test-fiche-maj'), T('test-relais-social')], banc: [] }, cycle: 'deployee',
    preuve_ci: 'run-all exécuté en CI à chaque passage sny-telegram / sny-clics sur main (étape « QA avant toute publication »)', preuve_deploiement: 'en production avant le 05/12 (exécutée, enregistrée au registre le 05/12)' },
  { id: 'T1-VERSION-AUTORISEE', regle: 'T1', profils: ["F","H"], divergence: null,
    decision: { ref: 'GO-02, VER-02, QA-02, QA-03', le: '2026-12-01', texte: "APPROUVER autorise une version précise identifiée par son empreinte ; la base de départ doit être le dossier actuel ; la base est dynamique (plusieurs travaux en parallèle) ; une version non autorisée n’est jamais servie mais peut être retravaillée (REVIEW)." },
    attendu: "Seule l’empreinte approuvée est promue, sur sa base ; une version plus récente autorisée n’est pas écrasée ; une version non autorisée reste hors ligne.",
    mode: 'deterministe', surfaces: ["fiche","hub"], composants: ["scripts/lib/promouvoir-fiche.mjs","scripts/lib/fiche-page.mjs","scripts/lib/hub-application.mjs"],
    controles: ["decider()","verifierLigneHub()"], instructions: [], tests: { scripts: [T('test-fiche-priorite'), T('test-fiche-approbation'), T('test-appliquer-hubs'), T('test-acquis')], banc: [] }, cycle: 'deployee',
    preuve_ci: 'run-all exécuté en CI à chaque passage sny-telegram / sny-clics sur main (étape « QA avant toute publication »)', preuve_deploiement: 'en production avant le 05/12 (exécutée, enregistrée au registre le 05/12)' },
  { id: 'E3-PROCEDURE-JUDICIAIRE', regle: 'E3', profils: ["C","F"], divergence: null,
    decision: { ref: 'JUD-05, JUD-06, JUD-07, ULT-05, ULT-06', le: '2026-12-01', texte: "Une audience renvoyée, reportée ou ajournée n’est pas un procès tenu ; le caractère définitif non documenté ne vaut pas condamnation non définitive (règle de finalité unique) ; un appel est un statut à un moment donné et une étape du processus : il ne disparaît pas." },
    attendu: "État et wording de procédure exacts : pas de procès tenu sur un renvoi, pas de « non définitive » sans appel ou finalité documentés, appel conservé dans le déroulé.",
    mode: 'deterministe', surfaces: ["fiche","carte","etat"], composants: ["scripts/lib/acte-procedural.mjs","web/src/lib/etat-wording.ts","scripts/lib/fiche-composer.mjs"],
    controles: ["acte procédural","finaliteNonEtablie()"], instructions: [], tests: { scripts: [T('test-acte-procedural'), T('test-wording-proces'), T('test-generer-fiche'), T('test-echeance-passee')], banc: [] }, cycle: 'deployee',
    preuve_ci: 'run-all exécuté en CI à chaque passage sny-telegram / sny-clics sur main (étape « QA avant toute publication »)', preuve_deploiement: 'en production avant le 05/12 (exécutée, enregistrée au registre le 05/12)' },
  { id: 'F1-DESTINATIONS', regle: 'F1', profils: ["F","H"], divergence: null,
    decision: { ref: 'DST-01, DST-02, DST-03', le: '2026-12-01', texte: "Une matière acceptée s’affiche sur une fiche approuvée sans régénération complète ; sans fiche approuvée ni Hub publié, elle est validée et conservée sans modification publique ; une information de territoire se projette si un Hub publié couvre ce territoire." },
    attendu: "Chaque matière acceptée va à sa destination publique existante, sinon reste en mémoire ; jamais perdue, jamais publiée ailleurs.",
    mode: 'deterministe', surfaces: ["fiche","hub"], composants: ["scripts/lib/destinations.mjs"],
    controles: ["destinationsDe()"], instructions: [], tests: { scripts: [T('test-destinations'), T('test-hub-et-pistes'), T('test-confirmation-enrichissement')], banc: [] }, cycle: 'deployee',
    preuve_ci: 'run-all exécuté en CI à chaque passage sny-telegram / sny-clics sur main (étape « QA avant toute publication »)', preuve_deploiement: 'en production avant le 05/12 (exécutée, enregistrée au registre le 05/12)' },
  { id: 'E2-ATTRIBUTION-ET-PORTEE', regle: 'E2', profils: ["C","F","H","S"], divergence: null,
    decision: { ref: 'SRC-08, SRC-12', le: '2026-12-01', texte: "Les faits et paroles sont présentés avec attribution, source et date ou précision de date (règle maîtresse) ; une publication officielle d’organisme prouve sa déclaration, pas les faits dénoncés." },
    attendu: "Aucune phrase publique sans attribution ; une déclaration d’organisme est dite comme déclaration.",
    mode: 'deterministe', surfaces: ["fiche","hub","social"], composants: ["scripts/lib/paroles-attribuees.mjs"],
    controles: ["paroles attribuées"], instructions: [], tests: { scripts: [T('test-paroles-attribuees'), T('test-chronologie'), T('test-declaration-organisme')], banc: [] }, cycle: 'deployee',
    preuve_ci: 'run-all exécuté en CI à chaque passage sny-telegram / sny-clics sur main (étape « QA avant toute publication »)', preuve_deploiement: 'en production avant le 05/12 (exécutée, enregistrée au registre le 05/12)' },
  { id: 'E4-ACQUIS-CONSERVES', regle: 'E4', profils: ["F"], divergence: null,
    decision: { ref: 'TXT-01, SRC-03', le: '2026-12-01', texte: "Les étapes, sources et positions approuvées absentes de la relecture sont conservées : pas de remise en cause de l’historique d’une fiche approuvée sauf information nouvelle ; une source approuvée conservée n’est pas présentée comme relue." },
    attendu: "Une relecture n’efface rien d’approuvé ; la nature de lecture d’une source reste exacte.",
    mode: 'deterministe', surfaces: ["fiche"], composants: ["scripts/lib/fiche-acquis.mjs"],
    controles: ["conserverAcquis()"], instructions: [], tests: { scripts: [T('test-acquis'), T('test-maj-17-11')], banc: [] }, cycle: 'deployee',
    preuve_ci: 'run-all exécuté en CI à chaque passage sny-telegram / sny-clics sur main (étape « QA avant toute publication »)', preuve_deploiement: 'en production avant le 05/12 (exécutée, enregistrée au registre le 05/12)' },
  { id: 'E5-ADRESSE-PERSONNELLE', regle: 'E5', profils: ["C"], divergence: null,
    decision: { ref: 'ETH-04', le: '2026-12-01', texte: "Aucun point à une adresse personnelle ; repli territorial signalé." },
    attendu: "Accueil ou adresse personnelle : point au centre de la commune, repli signalé dans la proposition.",
    mode: 'deterministe', surfaces: ["carte"], composants: ["scripts/lib/publication-gates.mjs"],
    controles: ["evaluerPublication"], instructions: [], tests: { scripts: [T('test-publication-autonome')], banc: [] }, cycle: 'deployee',
    preuve_ci: 'run-all exécuté en CI à chaque passage sny-telegram / sny-clics sur main (étape « QA avant toute publication »)', preuve_deploiement: 'en production avant le 05/12 (exécutée, enregistrée au registre le 05/12)' },
  // 11/12 : doctrine sociale A–F (GO d'Adrien, docs/referentiel/DOCTRINE_SOCIALE_11_12.md). A remplace SOC-NON-DATE « silence » (revue PR 207, 10/12) ;
  // B remplace l'arbitrage du 03/12 « toute information sur un procès fait l'objet d'une proposition ». ACCES_VALIDE (D2) : contradiction OUVERTE, non arbitrée ici.
  { id: 'E3-SOCIAL-DATES', regle: 'E3', profils: ['S'], divergence: 'SOC-NON-DATE (tranché)',
    decision: { ref: 'Doctrine sociale 11/12 A, E (remplace SOC-NON-DATE « silence », 10/12)', le: '2026-12-11', texte: 'Un fait sans date propre ou à date partielle est relayé si l’information significative est établie, la source datée et la nouveauté démontrée ; la date de l’information est dite explicitement ; aucun jour inventé, aucun libellé « le » vide ; une date relative n’est jamais reprise sans être résolue ; libellés et dates cohérents entre X, Facebook et Instagram.' },
    attendu: 'Jour connu → « le 8 décembre 2026 » ; mois seul → « en décembre 2026 » ; sans date du fait → « (information datée du <date de la source>) » ; ni date du fait ni date de source → bloqué ; « hier », « ce mardi » non résolus par une date écrite → bloqué.',
    mode: 'redactionnel', surfaces: ['social'], composants: ['scripts/lib/social-editorial.mjs', 'scripts/lib/relais-social.mjs', 'scripts/lib/relais-instagram.mjs'],
    controles: ['libelleEvolution()', 'composerPilote : « événement validé non daté et source non datée »', 'verifierPost : « aucune date relative non résolue »'], instructions: [],
    tests: { scripts: [T('test-doctrine-sociale'), T('test-relais-social'), T('test-relais-instagram')], banc: [] }, cycle: 'testee_local',
    hypotheses: [
      { quoi: 'date partielle en base', valeur: 'AAAA-MM-01 (convention d’import) : précision d’origine reprise du dossier (même source), sinon jour gardé seulement s’il est écrit dans le texte, sinon mois ; AAAA-01-01 → aucune date ; date d’article d’une étape jamais date du fait (datePrecise, dateEtape — PR 209)', effet: 'un vrai 1er du mois non corroboré s’écrit « en mars 2026 » (moins précis, jamais faux)', nature: 'hypothese' },
      { quoi: 'date relative résolue', valeur: '« ce <jour> » résolu si un segment du post porte « le J mois AAAA » de ce jour de semaine ; citation entre « » ignorée', effet: 'aucune réécriture automatique : une date relative non résolue bloque le canal', nature: 'hypothese' },
    ] },
  { id: 'E3-SOCIAL-PROCES-ET-STATUTS', regle: 'E3', profils: ['S'], divergence: 'arbitrage du 03/12 (remplacé)',
    decision: { ref: 'Doctrine sociale 11/12 B, C (B remplace l’arbitrage procès du 03/12)', le: '2026-12-11', texte: 'Toute matière significative sur un procès est évaluée ; ouverture confirmée et verdict sont prioritaires ; réquisitions, dépositions et autres développements sont sélectionnés selon ce qu’ils apportent ; aucune proposition quotidienne automatique ; aucun veto parce que le statut n’a pas changé. Un changement de statut est relayé s’il progresse ; une étape reconnue suit la règle des actes ; une variation non significative est refusée et dite.' },
    attendu: 'Ouverture / verdict → P0 ; réquisitions, audience → P1 « selon l’apport » ; « encourt jusqu’à… » sans réquisition ni verdict → non relayé ; statut régressif portant un acte reconnu → acte ; statut non significatif → refus nommé.',
    mode: 'deterministe', surfaces: ['social'], composants: ['scripts/lib/social-editorial.mjs', 'scripts/lib/relais-social.mjs', 'scripts/lib/relais-social-db.mjs'],
    controles: ['typeEtapeRelayee()', 'prioriteMatiere()', 'repartirEtats()', 'evaluerCandidat : « acte hors de la règle de relais »'], instructions: [],
    tests: { scripts: [T('test-doctrine-sociale'), T('test-relais-social')], banc: [] }, cycle: 'testee_local',
    hypotheses: [
      { quoi: 'priorité', valeur: 'P0 = verdict ou ouverture reconnus par motif ; P1 = autre développement d’audience ; affichée dans la proposition, sans tri automatique', effet: 'le choix « selon l’apport » reste au GO humain', nature: 'hypothese' },
    ] },
  { id: 'E4-SOCIAL-FRAICHEUR', regle: 'E4', profils: ['S'], divergence: null,
    decision: { ref: 'Doctrine sociale 11/12 D, F ; arbitrage du 11/12 « première mise en ligne »', le: '2026-12-11', texte: 'Trois horloges distinctes : actualité de la source, échéance judiciaire annoncée, première mise en ligne sur SNY ; une nouvelle fiche ancienne est annoncée comme ajout récent si sa première mise en ligne est prouvée, sinon attente explicable ; création, GO ou application ne valent pas publication servie ; un rappel d’un acte déjà connu n’est pas une nouveauté.' },
    attendu: 'Source < 7 j ou échéance à venir → actuel ; nouvelle fiche à source ancienne → « Nouvelle affaire ajoutée sur Sous nos yeux (information publiée par la presse le …) » si applied_at < 7 j et fiche servie, sinon « première mise en ligne non datée » ; rappel (« depuis », « déjà », acte du même type déjà daté ; plus-que-parfait seulement si une source plus ancienne rapporte le même acte) → non relayé ; plus-que-parfait sans source antérieure → réserve « nouveauté non démontrée » au GO.',
    mode: 'deterministe', surfaces: ['social'], composants: ['scripts/lib/relais-social.mjs', 'scripts/lib/relais-social-db.mjs', 'scripts/lib/relais-instagram.mjs', 'scripts/lib/social-editorial.mjs'],
    controles: ['controlerFraicheurMatiere()', 'rappelNonDate()', 'horlogeDe()', 'reservesTemps()'], instructions: [],
    tests: { scripts: [T('test-doctrine-sociale'), T('test-relais-social'), T('test-relais-instagram')], banc: [] }, cycle: 'testee_local',
    hypotheses: [
      { quoi: 'date de première mise en ligne', valeur: 'min(new_case_proposals.applied_at) = borne inférieure, jamais rajeunie (révision et nouveau GO de fiche hors calcul ; republication après un GO de publication appliqué avant T0 exclue) ; la fiche doit en plus être servie (HTTP 200) au moment du contrôle', effet: 'l’instant exact de première diffusion n’est pas enregistré (aucune migration) : un ajout appliqué mais servi plus tard est daté trop tôt', nature: 'hypothese' },
      { quoi: 'rappel non daté', valeur: 'marqueurs « depuis / déjà / pour rappel » ; plus-que-parfait seulement avec une source plus ancienne du même acte (sinon réserve au GO) ; mois antérieur à la source, ou acte unique (liberté, détention, appel, renvoi) déjà daté plus tôt au dossier', effet: 'un développement distinct (« confirmé en appel », chambre de l’instruction) reste relayable', nature: 'hypothese' },
    ] },
  // 26/12 : GO d'Adrien sur P9 et sur la réutilisation des contenus pérennes (consolidation de la PR 260). Fusion ≠ activation : le relais de fond reste inerte sans drapeau ni migration 037.
  { id: 'E4-SOCIAL-FOND-PERENNE', regle: 'E4', profils: ['S'], divergence: null,
    decision: { ref: 'P9 (référentiel 1.4) ; arbitrages d’Adrien du 26/12/2026 (reprises)', le: '2026-12-26', texte: 'Le relais de fond peut lire les contenus pérennes publiés et validés, indépendamment de la publication automatique des pages ; cela ne modifie pas les critères de publication des fiches et ne vaut pas autorisation de diffusion sociale. Reformuler une ancienne actualité judiciaire reste interdit. Un contenu pratique, pédagogique ou institutionnel peut être reproposé après un délai expérimental compté depuis sa dernière diffusion effective sur chaque réseau : contacts 21 jours, conseils 21 jours, association 30 jours, méthodologie 30 jours, analyse institutionnelle 30 jours ou élément nouveau ; actualité judiciaire : évolution significative. Les délais sont des seuils, jamais des obligations ; une reprise à l’identique est permise quand la stabilité fait la valeur ; chaque reprise exige validité actuelle, contacts et liens vérifiés, publications et sujets Muse vérifiés, intérêt justifié et un nouveau GO par réseau.' },
    attendu: 'Page non publiée → aucun sujet ; élément a_verifier ou source acces → écarté ; délai non atteint sur un réseau → ce réseau n’a pas de bouton ; aucun réseau → motif avec la prochaine date ; parole/actualité → jamais sans évolution datée ; page vérifiée il y a > 90 j → aucune reprise ; Muse « diffusee » compte comme diffusion, statut inconnu → alerte, jamais supposé publié.',
    mode: 'deterministe', surfaces: ['social'], composants: ['scripts/lib/apres-annonces.mjs', 'scripts/lib/relais-fond.mjs', 'scripts/diffuser-social.mjs', 'data/social-calendrier-muse.json'],
    controles: ['sujetsDepuisMatiere()', 'qualifierSujet : délais de reprise et coordination Muse', 'diffusionsFond()', 'publierFond : réseau non éligible'], instructions: ['docs/referentiel/REFERENTIEL_EDITORIAL.md (P9)'],
    tests: { scripts: [T('test-apres-annonces'), T('test-pages-editoriales')], banc: [] }, cycle: 'testee_local',
    hypotheses: [
      { quoi: 'proposition restée sans GO', valeur: 'n’ouvre aucun délai de diffusion ; n’est pas renvoyée à l’identique avant le délai de sa nature (30 j par défaut)', effet: 'aucune relance déguisée d’un contenu refusé ou laissé expirer', nature: 'hypothese' },
      { quoi: 'validité de la matière', valeur: 'verifie_le de la page ≤ 90 jours pour toute reprise', effet: 'une page non revérifiée n’est jamais reprise', nature: 'hypothese' },
      { quoi: 'volume', valeur: 'au plus 2 propositions de fond ouvertes et 2 créées par jour ; le surplus reste dans le stock et est réexaminé au passage suivant', effet: 'aucune opportunité perdue par plafond, aucun empilement Telegram', nature: 'hypothese' },
    ] },
  { id: 'E4-SOCIAL-PAUSES', regle: 'E4', profils: ['S'], divergence: null,
    decision: { ref: 'Arbitrages d’Adrien des 23/12 et 26/12/2026 (pauses)', le: '2026-12-26', texte: 'Les 24/12, 25/12, 31/12 et 01/01 : aucune diffusion publique ni prise de contact ; découverte, maintenance, qualification, préparation, génération des médias, revue privée et mesure continuent. Un GO antérieur à une pause n’est pas annulé du seul fait de la pause : il conserve les protections de validité, de fraîcheur, de durée de vie et d’identité ; expiré, modifié ou obsolète, il est reproposé ; aucun rattrapage automatique de publication.' },
    attendu: 'Jour de pause → aucune proposition sociale, aucun GO exécuté ; à la reprise, un GO encore valable suit le flux normal (recontrôle complet, espacement) ; un GO devenu obsolète est refermé pour ce motif, jamais pour la pause.',
    mode: 'deterministe', surfaces: ['social'], composants: ['scripts/lib/pauses-sociales.mjs', 'data/social-pauses.json', 'scripts/lib/relais-social.mjs', 'scripts/lib/relais-instagram.mjs', 'scripts/lib/relais-fond.mjs'],
    controles: ['estJourDePause()', 'NOTE_GO_PAUSE (trace, jamais invalidation)'], instructions: [], tests: { scripts: [T('test-apres-annonces'), T('test-relais-social'), T('test-relais-instagram')], banc: [] }, cycle: 'testee_local' },
];

/**
 * Décisions attendues d'Adrien (section G du rapport du lundi) : liste COURTE, priorisée, avec recommandation et conséquences.
 * Une question n'entre ici que si aucune décision explicite n'existe (sinon : exécution, pas arbitrage). Retirer une entrée = décision prise (consigner où).
 */
/**
 * DETTE ÉDITORIALE PRIORISÉE (07/12, « GO PR 194 et stabilisation ») : ordre fixé par Adrien, par impact réel
 * (qualité, perte de matière, sûreté juridique, exécution des décisions humaines). Le reste de la dette (partielles, TXT-06, exécutées hors registre,
 * hypothèses) est listé par le rapport à partir de la couverture. Pas de réécriture générale des pipelines : un chantier = une décision exécutée.
 */
export const PRIORITES_DETTE = [
  { rang: 1, titre: 'Cohérence état judiciaire carte / fiche', impact: 'qualité, sûreté juridique', ids: ['JUD-02', 'GO-04', 'SEL-01', 'SEL-02'] },
  { rang: 2, titre: 'Relaxes définitives (retrait, diffusion)', impact: 'sûreté juridique', ids: ['JUD-08'] },
  { rang: 3, titre: 'Contradictions sans demande d’arbitrage', impact: 'qualité, exécution des décisions', ids: ['JUD-03', 'VER-03'] },
  { rang: 4, titre: 'Recherches ciblées J / J+1 / J+7 autour d’une échéance', impact: 'perte de matière', ids: ['JUD-04', 'DAT-05', 'SEL-03'] },
  { rang: 5, titre: 'Retirer un contenu erroné malgré un échec de QA sociale', impact: 'sûreté juridique', ids: ['ULT-11'] },
];

export const DECISIONS_ATTENDUES = [
  // Tranchées le 07/12 (« GO PR 194 et stabilisation ») et retirées : GO-PR-194 (fusionnée 8d69fb1), GO-030 (appliquée après dry run conforme),
  // A5 (non : rapport hebdomadaire), TXT-05 / TXT-07 / DST-04 (conservées) — consignées dans couverture-source.mjs.
  { id: 'A1', priorite: 1, question: 'Nombres exacts (enfants, plaintes, auditions) : E5 du 01/12 (« non bannis par principe ») ou retrait des décomptes du 04/12 ?',
    recommandation: 'PROVISOIRE (07/12) : la protection actuelle (retrait des décomptes) reste appliquée, sans être définitivement arbitrée. À rouvrir sur exemples réels où un nombre serait utile.',
    consequences: 'Tant que non tranché : aucun nombre exact publié ; ETH-02, ETH-03, ULT-07 restent « arbitrage ». Si E5 l’emporte : garde à assouplir au cas par cas, banc B18 à réécrire.',
    exemples: ['RM-20261126-03 (Tarnos, communiqué du parquet)'] },
  { id: 'HYPOTHESES', priorite: 2, question: 'Hypothèses d’implémentation à effet éditorial : à confirmer UNE PAR UNE, sur exemples (jamais en bloc) ?',
    recommandation: 'Les garder au registre (champ « hypotheses ») avec leur impact ; en présenter une ou deux par revue, en commençant par le seuil de lecture partielle (250 caractères) et l’exception GO-07 limitée à la fiche.',
    consequences: 'Non validées : elles restent des hypothèses, réévaluées si leur valeur change ; aucune ne devient paramètre sans décision explicite.', exemples: ['FR-2026-0005 (Le Figaro, accès partiel)'] },
  // SOC-NON-DATE tranché le 11/12 (doctrine sociale A) et retiré : registre E3-SOCIAL-DATES.
  { id: 'S1-ACCES-SOCIAL', priorite: 2, question: 'Relais social : ACCES_VALIDE refuse toute source « partielle » alors que D2 / A2 admet une lecture partielle probante — aligner le social sur D2, ou décider d’une exigence propre au social ?',
    recommandation: 'À TRAITER SÉPARÉMENT (instruction du 11/12) : comportement actuel conservé dans le lot doctrine sociale, mais il N’EST PAS un arbitrage validé.',
    consequences: 'Tant que non tranché : une source partielle probante ne déclenche aucune proposition sociale (motif « article non lu en entier par SNY »). Si D2 s’applique : ACCES_VALIDE à élargir, lien payant toujours exclu du social.',
    exemples: ['FR-2026-0005 (Le Figaro, accès partiel)'] },
  { id: 'A-INSTRUIRE', priorite: 3, question: 'GO-03, GO-09, VER-01 (décisions du 01/12 prises « à expliciter ») : les confirmer une fois présentées sur exemple ?',
    recommandation: 'À présenter sur un exemple réel lors d’une revue du lundi ; le code garde le comportement actuel.',
    consequences: 'Sans confirmation, rien n’est supprimé sur une décision non éclairée.', exemples: [] },
];
