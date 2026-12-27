// =====================================================================
// scripts/qa/test-alternative-poursuites.mjs — statut générique « alternative aux poursuites » (GO d'Adrien, 26/12/2026, Étuz FR-2026-0155).
// Une procédure close par une mesure alternative aux poursuites n'est NI une condamnation NI une relaxe : catégorie propre partout (carte, filtres,
// fiche, Hubs, méthodologie, doctrine sociale), migrations 038 (enum, exception de schéma fermée) puis 039 (affaire), matière de fiche qui rejoint la carte.
// Aucun réseau, aucune base. Usage : node scripts/qa/test-alternative-poursuites.mjs
// =====================================================================
import { readFileSync } from 'node:fs';
import { preparer, jugerInstruction, valeurStatutAjoutee } from '../lib/correction-donnees.mjs';
import { STADES_PUBLIABLES } from '../lib/stade-judiciaire.mjs';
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
const d = trouve(isoles);
verifie('version approuvée retrouvée et hash conforme à la matière', !!d && hashDossier(d) === patch.base_hash, d ? hashDossier(d) : 'absente');
if (d) {
  const avant = composerEnrichissement({ approuve: { d }, patch, statutCarte: 'relaxe / non-lieu / classement' });
  verifie('tant que 039 n’est pas appliquée (carte « relaxe »), la matière est REFUSÉE (fail closed)', !avant.ok && avant.refus.some((r) => /état de la carte/.test(r)), JSON.stringify(avant.refus));
  const r = composerEnrichissement({ approuve: { d }, patch, statutCarte: A });
  verifie('après 038 + 039 : matière acceptée', r.ok, JSON.stringify(r.refus));
  if (r.ok) {
    const x = r.dossier;
    verifie('fiche : statut « alternative aux poursuites », bloc Situation judiciaire « slate » portant la phrase validée', x.statut_affiche === A && x.situation.decision.cat === 'slate'
      && x.situation.decision.texte.includes("procédure close le 28 janvier 2026 après exécution d'une mesure alternative aux poursuites (contribution citoyenne)"));
    verifie('faits approuvés conservés à l’identique', x.faits === d.faits);
    verifie('bloc Suite : « Procédure close sans jugement » (plus « Issue de la procédure à documenter »), lignes conservées', x.situation.suite.titre === 'Procédure close sans jugement' && JSON.stringify(x.situation.suite.lignes) === JSON.stringify(d.situation.suite.lignes));
    verifie('chronologie : l’enquête sur les causes de la mort reste une étape distincte, la décision du 28/01 aussi', x.deroule.some((e) => e.type === 'enquete' && /causes de la mort/.test(e.texte)) && x.deroule.some((e) => e.date === '2026-01-28' && e.type === 'decision'));
    verifie('aucune mention de relaxe ou de condamnation affirmée dans les blocs réécrits', !/relax[ée]|condamn[ée]/i.test([x.situation.decision.texte.replace('ni une condamnation ni une relaxe', ''), ...x.inconnues].join(' ')));
  }
}

// ---- Régénération automatique : bloquée pour ce statut (fail closed) ----
verifie('fiche-composer : une carte « alternative aux poursuites » bloque la régénération automatique (ETAT_NON_ETAYE)', /carte === 'alternative aux poursuites'\) bloque\('ETAT_NON_ETAYE'/.test(lire('scripts/lib/fiche-composer.mjs')));

console.log(ko ? `\n❌ ${ko} vérification(s) en échec` : '\n✅ Alternative aux poursuites : toutes les vérifications passent');
process.exit(ko ? 1 : 0);
