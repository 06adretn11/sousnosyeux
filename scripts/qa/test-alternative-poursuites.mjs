// =====================================================================
// scripts/qa/test-alternative-poursuites.mjs — statut générique « alternative aux poursuites » (GO d'Adrien, 26/12/2026, Étuz FR-2026-0155).
// Une procédure close par une mesure alternative aux poursuites n'est NI une condamnation NI une relaxe : catégorie propre partout (carte, filtres,
// fiche, Hubs, méthodologie, doctrine sociale), migrations 038 (enum, exception de schéma fermée) puis 039 (affaire), matière de fiche qui rejoint la carte.
// Aucun réseau, aucune base. Usage : node scripts/qa/test-alternative-poursuites.mjs
// =====================================================================
import { readFileSync } from 'node:fs';
import { preparer, jugerInstruction, valeurStatutAjoutee, attendus, ecartsAttendus, enumManquantes } from '../lib/correction-donnees.mjs';
import { STADES_PUBLIABLES, stadeEtabli, stadeCite, issueIncompatible } from '../lib/stade-judiciaire.mjs';
import { classer } from '../lib/appliquer-contrat.mjs';
import { actes } from '../lib/routage-veille.mjs';
import { ETABLIT, proposable } from '../lib/pont-etat.mjs';
import { STATUTS } from './lib/rules.mjs';
import { composerEnrichissement } from '../lib/enrichissement.mjs';
import { hashDossier } from '../lib/fiche-page.mjs';

const A = 'alternative aux poursuites';
const lire = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
let ko = 0;
const verifie = (nom, cond, detail = '') => { console.log(`${cond ? '  ✅' : '  ❌'} ${nom}${cond ? '' : ' — ' + detail}`); if (!cond) ko++; };

// ---- Migrations et garde-fous de correction ----
const p38 = preparer(lire('supabase/migrations/038_statut_alternative_aux_poursuites.sql'));
verifie('038 admise : un ajout de valeur à statut_judiciaire + une lecture de la liste, rien d’autre', p38.ok && p38.resume.schema === 1 && p38.resume.lecture === 1 && p38.resume.update === 0, JSON.stringify(p38));
const p39 = preparer(lire('supabase/migrations/039_fr_2026_0155_alternative_aux_poursuites.sql'));
verifie('039 admise : un UPDATE gardé (affaire + valeur actuelle), sans publication_status', p39.ok && p39.resume.update === 1 && p39.instructions.length === 1 && /where case_id = 'FR-2026-0155'\s+and statut_judiciaire = 'relaxe/.test(p39.instructions[0]), JSON.stringify(p39));
verifie('exception fermée : autre type, RENAME, retrait ou valeur avec apostrophe ⇒ refusés', !jugerInstruction("alter type publication_status add value if not exists 'x y z'").ok
  && !jugerInstruction("alter type statut_judiciaire rename value 'relaxe / non-lieu / classement' to 'relaxe'").ok
  && !jugerInstruction("alter type statut_judiciaire add value if not exists 'a'' ; drop table cases; --'").ok
  && !jugerInstruction('drop type statut_judiciaire').ok
  && valeurStatutAjoutee(`alter type statut_judiciaire add value if not exists '${A}';`) === A);

// ---- Listes fermées de statuts : la valeur est connue partout où une liste est validée ----
verifie('rules.STATUTS, stades publiables, import, serveur d’articles, qualification de signal connaissent la valeur',
  STATUTS.includes(A) && STADES_PUBLIABLES.has(A) && ['scripts/import-cases.mjs', 'scripts/article-server.mjs', 'scripts/lib/qualifier-signal.mjs', 'supabase/schema.sql'].every((f) => lire(f).includes(`'${A}'`)));
verifie('rang terminal 5 (jamais -1 « issue favorable ») dans rules et etat-affaire', /'alternative aux poursuites': 5/.test(lire('scripts/qa/lib/rules.mjs')) && /'alternative aux poursuites': 5/.test(lire('scripts/lib/etat-affaire.mjs')));
const social = lire('scripts/lib/social-editorial.mjs');
verifie('doctrine sociale : une affaire close par alternative aux poursuites n’est jamais « en cours »', (social.match(/\^alternative aux poursuites/g) || []).length === 2);

// ---- Front : catégorie propre, ni rouge ni verte ----
const index = lire('web/src/pages/index.astro');
verifie('carte : catégorie « slate » (2 fonctions), couleur de pin, filtre, légende, libellé court, styles',
  (index.match(/s === 'alternative aux poursuites'\) return 'slate'/g) || []).length === 2 && /'slate',\s+'#5E6B7D'/.test(index) && /data-filter="slate"/.test(index)
  && /var\(--slate\)"><\/span>Alternative aux poursuites/.test(index) && /'alternative aux poursuites':\s+'Alternative aux poursuites'/.test(index) && /\.badge-slate/.test(index) && /\.cat-slate/.test(index));
const terr = lire('web/src/lib/territoires.ts');
verifie('territoires.statutCat : « slate » AVANT le repli vert (sinon l’affaire serait affichée comme une relaxe)', terr.indexOf("s === 'alternative aux poursuites' ? 'slate'") > 0 && terr.indexOf("s === 'alternative aux poursuites' ? 'slate'") < terr.indexOf(": 'green';"));
verifie('libellés et phrases : fiche (etat-wording), Hubs, méthodologie', /'alternative aux poursuites': \(q\)/.test(lire('web/src/lib/etat-wording.ts')) && /ni condamnation ni relaxe/.test(lire('web/src/lib/etat-wording.ts'))
  && /Alternative aux poursuites<\/strong>/.test(lire('web/src/pages/methodologie.astro')) && /'alternative aux poursuites': 'Alternative aux poursuites'/.test(lire('web/src/pages/brouillons/hubs/[hub].astro')));
verifie('styles « slate » : variables globales, fiche (bloc + bandeau), dossier, Paris 11e, éditorial', /--slate:/.test(lire('web/src/layouts/Layout.astro')) && /\.bloc\.slate/.test(lire('web/src/components/FicheUnique.astro'))
  && /\.chip\.slate/.test(lire('web/src/components/Dossier.astro')) && /slate: '#5E6B7D'/.test(lire('web/src/components/territoires/Paris11e.astro')) && /\.ed-statut\.slate/.test(lire('web/src/styles/editorial.css')));

// ---- Matière Étuz : elle rejoint la carte, conserve les faits, garde l'enquête sur le décès distincte ----
const patch = JSON.parse(lire('data/fiches-enrichissements/FR-2026-0155.json'));
const isoles = JSON.parse(lire('data/hub-matiere/isoles.json'));
const trouve = (o) => { if (!o || typeof o !== 'object') return null; if (o['FR-2026-0155']?.deroule) return o['FR-2026-0155']; for (const v of Object.values(o)) { const r = trouve(v); if (r) return r; } return null; };
// A — non-régression : la matière est composée sur le dossier de base FIGÉ (fixture, empreinte = base_hash), jamais sur la fiche du jour,
// qu'une approbation ultérieure (correction de date, reformulation, nouvelle étape, nouveau statut) peut légitimement faire évoluer.
const d = JSON.parse(lire('scripts/qa/fixtures/alternative-poursuites-0155-base.json')).d;
verifie('dossier de base figé : empreinte = base_hash de la matière (fixture intègre)', hashDossier(d) === patch.base_hash, hashDossier(d));
let x = null;
{
  const avant = composerEnrichissement({ approuve: { d }, patch, statutCarte: 'relaxe / non-lieu / classement' });
  verifie('tant que 039 n’est pas appliquée (carte « relaxe »), la matière est REFUSÉE (fail closed)', !avant.ok && avant.refus.some((r) => /état de la carte/.test(r)), JSON.stringify(avant.refus));
  const r = composerEnrichissement({ approuve: { d }, patch, statutCarte: A });
  verifie('après 038 + 039 : matière acceptée', r.ok, JSON.stringify(r.refus));
  if (r.ok) x = r.dossier;
}
{
  if (x) {
    verifie('fiche : statut « alternative aux poursuites », bloc Situation judiciaire « slate » portant la phrase validée', x.statut_affiche === A && x.situation.decision.cat === 'slate'
      && x.situation.decision.texte.includes("procédure close le 28 janvier 2026 après exécution d'une mesure alternative aux poursuites (contribution citoyenne)"));
    verifie('faits approuvés conservés à l’identique', x.faits === d.faits);
    verifie('bloc Suite : « Procédure close sans jugement » (plus « Issue de la procédure à documenter »), lignes conservées', x.situation.suite.titre === 'Procédure close sans jugement' && JSON.stringify(x.situation.suite.lignes) === JSON.stringify(d.situation.suite.lignes));
    verifie('chronologie : l’enquête sur les causes de la mort reste une étape distincte, la décision du 28/01 aussi', x.deroule.some((e) => e.type === 'enquete' && /causes de la mort/.test(e.texte)) && x.deroule.some((e) => e.date === '2026-01-28' && e.type === 'decision'));
    verifie('aucune mention de relaxe ou de condamnation affirmée dans les blocs réécrits', !/relax[ée]|condamn[ée]/i.test([x.situation.decision.texte.replace('ni une condamnation ni une relaxe', ''), ...x.inconnues].join(' ')));
  }
}

// B — conformité de la fiche réelle (données courantes) : une fiche « alternative aux poursuites » n'est jamais présentée comme une relaxe ou une condamnation.
// Contre-expertise PR 281 (30/12) : mêmes blocs que l'ancien contrôle — décision ET inconnues — et toutes les fiches réelles « alternative », pas seulement 0155.
const affirme = (y) => /relax[ée]|condamn[ée]/i.test([y.situation?.decision?.texte, ...(y.inconnues || [])].map((t) => String(t ?? '').replace('ni une condamnation ni une relaxe', '')).join(' '));
const conforme = (y) => y.statut_affiche !== A || (y.situation?.decision?.cat === 'slate' && !affirme(y));
const reelle = trouve(isoles);
const { readdirSync } = await import('node:fs');
const nonConformes = readdirSync(new URL('../../data/hub-matiere/', import.meta.url)).filter((f) => f.endsWith('.json'))
  .flatMap((f) => Object.entries(JSON.parse(lire(`data/hub-matiere/${f}`)).dossiers ?? {})).filter(([, y]) => !conforme(y)).map(([id]) => id);
verifie('fiches réelles « alternative aux poursuites » (toutes) : bloc « slate », ni relaxe ni condamnation affirmée (décision, inconnues)', !!reelle && !nonConformes.length, nonConformes.join(', '));
verifie('contre-épreuve : « relaxé » dans les inconnues est refusé', !conforme({ ...reelle, statut_affiche: A, inconnues: [...(reelle.inconnues || []), 'Le tribunal a relaxé l’animateur.'] }));
verifie('contre-épreuve : la même fiche rendue « verte » ou disant « relaxé » est refusée', !conforme({ ...reelle, statut_affiche: A, situation: { ...reelle.situation, decision: { ...reelle.situation.decision, cat: 'green' } } })
  && !conforme({ ...reelle, statut_affiche: A, situation: { ...reelle.situation, decision: { ...reelle.situation.decision, texte: 'Le tribunal a relaxé l’animateur.' } } }));

// ---- Preuve : la NATURE de l'issue, pas son rang (correctif 28/12/2026) ----
const ALT_CLOSE = "Selon le parquet de Vesoul, la procédure a été clôturée le 28 janvier 2026 après le paiement d'une contribution citoyenne.";
const ALT_CLASSEE = "L'affaire a été classée sans suite après l'exécution d'un rappel à la loi, indique le procureur.";
const ALT_PROPOSEE = "Le parquet a proposé une composition pénale au mis en cause.";
const ALT_EN_COURS = "Une contribution citoyenne est en cours d'exécution, selon le parquet.";
const ALT_ENVISAGEE = "Le procureur envisage un rappel à la loi.";
const RELAXE = "Le tribunal correctionnel a relaxé l'animateur.";
const CLASSEMENT = "L'affaire a été classée sans suite par le parquet pour infraction insuffisamment caractérisée.";
const CONDAMNE = "L'animateur a été condamné à un an de prison avec sursis par le tribunal correctionnel.";
verifie('alternative close après exécution (contribution citoyenne, rappel à la loi) → établie', stadeEtabli(A, [ALT_CLOSE]).ok && stadeEtabli(A, [ALT_CLASSEE]).ok);
verifie('mesure proposée / en cours d’exécution / envisagée → alternative NON établie (le nom de la mesure ne prouve pas la clôture)',
  !stadeEtabli(A, [ALT_PROPOSEE]).ok && !stadeEtabli(A, [ALT_EN_COURS]).ok && !stadeEtabli(A, [ALT_ENVISAGEE]).ok);
verifie('relaxe, classement simple, condamnation → ne prouvent PAS une alternative (issue incompatible)',
  [RELAXE, CLASSEMENT, CONDAMNE].every((c) => { const r = stadeEtabli(A, [c]); return !r.ok && /incompatible/.test(r.raison); }));
verifie('réciproque : une alternative close ne prouve ni relaxe ni condamnation (« classée sans suite après… » n’est pas une relaxe)',
  !stadeEtabli('relaxe / non-lieu / classement', [ALT_CLASSEE]).ok && !stadeEtabli('relaxe / non-lieu / classement', [ALT_CLOSE]).ok && !stadeEtabli('condamnation non définitive', [ALT_CLOSE]).ok);
verifie('relaxe ≠ condamnation (avant : même rang, acceptées l’une pour l’autre)', !stadeEtabli('relaxe / non-lieu / classement', [CONDAMNE]).ok && !stadeEtabli('condamnation non définitive', [RELAXE]).ok);
verifie('non-régression : relaxe, classement, condamnation restent établis par leur marqueur ; stades ≤ procès inchangés',
  stadeEtabli('relaxe / non-lieu / classement', [RELAXE]).ok && stadeEtabli('relaxe / non-lieu / classement', [CLASSEMENT]).ok && stadeEtabli('condamnation non définitive', [CONDAMNE]).ok
  && stadeEtabli('condamnation définitive', [CONDAMNE]).ok && stadeEtabli('procès', [CONDAMNE]).ok && stadeEtabli('mise en examen', ["Il a été mis en examen."]).ok && !stadeEtabli('mise en examen', [ALT_PROPOSEE]).ok);
verifie('stadeCite sur une citation d’alternative close → « alternative aux poursuites » (rapprocher-publier, messages Discovery)', stadeCite([ALT_CLASSEE]) === A && stadeCite([ALT_PROPOSEE]) === null);
verifie('garde de changement d’état : alternative sans clôture refusée ; relaxe proposée sur preuve d’alternative refusée ; condamnation sans le mot « condamné » NON durcie',
  !!issueIncompatible(A, [ALT_PROPOSEE]) && issueIncompatible(A, [ALT_CLOSE]) === null && !!issueIncompatible('relaxe / non-lieu / classement', [ALT_CLASSEE])
  && issueIncompatible('condamnation non définitive', ["Il a écopé de deux ans de prison avec sursis."]) === null);
const contratAlt = classer({ aa: 'STATE_CHANGE', ap: A, av: 'enquête', courant: 'enquête', article_id: 'a', case_id: 'X', facts: [{ resulting_state: A, event_type: 'décision', evidence: [ALT_PROPOSEE] }] }, new Set());
const contratRelaxe = classer({ aa: 'STATE_CHANGE', ap: 'relaxe / non-lieu / classement', av: 'enquête', courant: 'enquête', article_id: 'a', case_id: 'X', facts: [{ resulting_state: 'relaxe / non-lieu / classement', event_type: 'décision', evidence: [ALT_CLASSEE] }] }, new Set());
const contratOk = classer({ aa: 'STATE_CHANGE', ap: A, av: 'enquête', courant: 'enquête', article_id: 'a', case_id: 'X', facts: [{ resulting_state: A, event_type: 'décision', evidence: [ALT_CLOSE] }] }, new Set());
verifie('contrat AUTO_APPLICABLE : mesure proposée ⇒ non automatique ; relaxe sur preuve d’alternative ⇒ non automatique ; clôture citée ⇒ automatique', !contratAlt.auto && !contratRelaxe.auto && contratOk.auto, JSON.stringify([contratAlt.raisons, contratRelaxe.raisons, contratOk.raisons]));

// ---- Contre-expertise finale (28/12) : mesure + exécution + clôture de la MÊME procédure, liées ; sinon relecture humaine ----
const CONTRE = [
  "La procédure n'est pas close malgré la composition pénale.",
  "La composition pénale a été exécutée, mais la procédure n'est pas clôturée.",
  "Le parquet a prononcé la clôture de la procédure sans exécution de la composition pénale.",
  "La composition pénale a été exécutée.",
  "Le parquet a clôturé une autre procédure ; une composition pénale concerne ce dossier.",
];
// Citations RÉELLES d'Étuz (matière approuvée FR-2026-0155 et extraction de L'Est Républicain) : doivent rester établies.
const ETUZ = [
  "Selon L'Est Républicain, citant le parquet de Vesoul : procédure close le 28 janvier 2026 après exécution d'une mesure alternative aux poursuites (contribution citoyenne). Il n'y a pas eu de jugement : ce n'est ni une condamnation ni une relaxe.",
  "Selon L'Est Républicain, la réponse pénale retenue a imposé au mis en cause le paiement d'une contribution citoyenne, et la procédure a été clôturée suite au paiement de cette contribution citoyenne le 28 janvier 2026.",
];
const contrat = (ev) => classer({ aa: 'STATE_CHANGE', ap: A, av: 'enquête', courant: 'enquête', article_id: 'a', case_id: 'X', facts: [{ resulting_state: A, event_type: 'décision', evidence: [ev] }] }, new Set());
CONTRE.forEach((c, i) => {
  const r = stadeEtabli(A, [c]), g = issueIncompatible(A, [c]), k = contrat(c);
  verifie(`contre-exemple ${i + 1} « ${c} » : stadeEtabli non établi · garde de changement d’état refuse · contrat NON AUTO_APPLICABLE`,
    !r.ok && !!g && !k.auto && stadeCite([c]) !== A, JSON.stringify({ ok: r.ok, garde: g, auto: k.auto, raisons: k.raisons }));
});
verifie('Étuz (citations réelles) : alternative établie, garde muette, contrat AUTO_APPLICABLE ; ni relaxe ni condamnation',
  ETUZ.every((c) => stadeEtabli(A, [c]).ok && issueIncompatible(A, [c]) === null && contrat(c).auto
    && !stadeEtabli('relaxe / non-lieu / classement', [c]).ok && !stadeEtabli('condamnation non définitive', [c]).ok),
  JSON.stringify(ETUZ.map((c) => [stadeEtabli(A, [c]).ok, issueIncompatible(A, [c]), contrat(c).raisons])));

// ---- Compréhension de source, veille, pont fiche → carte ----
const v2 = lire('scripts/lib/source-understanding-contract.mjs'), v1 = lire('scripts/lib/comprendre-source.mjs');
verifie('contrats v1 et v2 : valeur dans l’énumération + règle « close après exécution, sinon AMBIGUOUS, ni relaxe ni condamnation »',
  [v1, v2].every((s) => s.includes('"relaxe / non-lieu / classement" | "alternative aux poursuites" | null') && /CLOSE APRÈS EXÉCUTION/.test(s) && /AMBIGUOUS/.test(s)));
verifie('routage de veille : acte VERDICT_ALTERNATIVE ; « classée sans suite après un rappel à la loi » n’est routé ni en relaxe ni en condamnation',
  actes("Affaire classée sans suite après un rappel à la loi").includes('VERDICT_ALTERNATIVE') && !actes("Affaire classée sans suite après un rappel à la loi").includes('VERDICT_RELAXE')
  && actes("L'animateur relaxé par le tribunal").includes('VERDICT_RELAXE'));
const wu = lire('scripts/watch-updates.mjs');
verifie('watch-updates : termes d’alternative + hiérarchie ; un titre d’alternative ne suggère ni relaxe ni condamnation', /'contribution citoyenne':\s+'alternative aux poursuites'/.test(wu) && /'relaxe \/ non-lieu \/ classement', 'alternative aux poursuites',/.test(wu) && /if \(alt && \(statut === 'condamnation'/.test(wu));
verifie('pont fiche → carte : l’alternative est proposable sur citation de clôture après exécution ; une phrase d’alternative n’établit pas la relaxe',
  proposable(A) && ETABLIT[A].test(ALT_CLOSE) && !ETABLIT[A].test(ALT_PROPOSEE) && !ETABLIT['relaxe / non-lieu / classement'].test(ALT_CLASSEE) && ETABLIT['relaxe / non-lieu / classement'].test(RELAXE));

// ---- Régénération : plus de blocage permanent ; l'état est conservé s'il est cité, les procédures distinctes restent gardées ----
const fc = lire('scripts/lib/fiche-composer.mjs');
verifie('fiche-composer : plus de blocage permanent de la carte « alternative aux poursuites »', !/carte === 'alternative aux poursuites'\) bloque/.test(fc));
verifie('fiche-composer : un classement dont la citation établit l’alternative close devient l’issue « alternative » (état conservé, bloc slate, « Procédure close sans jugement »)',
  /stadeEtabli\('alternative aux poursuites', \[i\.citation\]\)\.ok \? \{ \.\.\.i, nature: 'alternative' \}/.test(fc) && /issue\.nature === 'alternative' \? 'alternative aux poursuites'/.test(fc) && /titre: 'Procédure close sans jugement'/.test(fc));
verifie('fiche-composer : garde R5 générique conservée (relaxe/condamnation lue à la place = même rang ⇒ ETAT_CARTE_PERIME_OU_CONTREDIT ; sans issue ⇒ ETAT_NON_ETAYE)',
  /même rang : contradiction à trancher/.test(fc) && /bloque\('ETAT_NON_ETAYE', `La carte affiche « \$\{carte\} » ; les sources lues n’établissent que/.test(fc));

// ---- Migrations : état attendu vérifié avant / après, UPDATE à 0 ligne refusé ----
const a39 = attendus(lire('supabase/migrations/039_fr_2026_0155_alternative_aux_poursuites.sql'));
const a38 = attendus(lire('supabase/migrations/038_statut_alternative_aux_poursuites.sql'));
verifie('039 déclare AVANT relaxe / APRÈS alternative ; 038 déclare la valeur d’enum attendue', a39.ok && a39.avant[0]?.valeur === 'relaxe / non-lieu / classement' && a39.apres[0]?.valeur === A && a38.ok && a38.enumApres[0] === A);
verifie('écarts : état déjà appliqué ⇒ AVANT non conforme ; UPDATE à 0 ligne (état inchangé) ⇒ APRÈS non conforme ; état visé ⇒ conforme',
  ecartsAttendus({ statut: A }, a39.avant).length === 1 && ecartsAttendus({ statut: 'relaxe / non-lieu / classement' }, a39.apres).length === 1 && ecartsAttendus({ statut: A }, a39.apres).length === 0);
verifie('enum : valeur manquante détectée, valeur présente acceptée (guillemets de enum_range)', enumManquantes('{plainte,"relaxe / non-lieu / classement"}', [A]).length === 1 && enumManquantes(`{plainte,"${A}"}`, [A]).length === 0);
verifie('champ attendu hors liste fermée ⇒ refus', !attendus('-- @attendu apres: fiabilite_info_10 = 10').ok && !attendus('-- @attendu apres statut alternative').ok);
const ac = lire('scripts/appliquer-correction.mjs');
verifie('assertion APRÈS non constante : le CAST porte sur le résultat du CASE (un `cast(\'ATTENDU…\' as int)` en branche est évalué à la planification et échoue toujours)',
  !/cast\('ATTENDU/.test(ac) && /cast\(case when \$\{condition\} then '1' else 'ATTENDU_APRES_NON_ATTEINT' end as int\)/.test(ac));
verifie('appliquer-correction : AVANT refusé si non conforme ; assertion APRÈS dans la transaction (plan annulé ET écriture) ; relecture après validation',
  /REFUS : état AVANT non conforme/.test(ac) && (ac.match(/\.\.\.assertions\(\)/g) || []).length === 1 && /p\.resume\.schema \? \[\] : assertions\(\)/.test(ac) && /ATTENDU_APRES_NON_ATTEINT/.test(ac) && /ÉCHEC : état APRÈS non conforme/.test(ac));

console.log(ko ? `\n❌ ${ko} vérification(s) en échec` : '\n✅ Alternative aux poursuites : toutes les vérifications passent');
process.exit(ko ? 1 : 0);
