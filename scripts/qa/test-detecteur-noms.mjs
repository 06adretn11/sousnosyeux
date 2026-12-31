// =====================================================================
// scripts/qa/test-detecteur-noms.mjs — détecteur de noms de personnes (30/12/2026) : niveaux forte / revue, exclusions, doctrine porte-parole,
// branchements fiche (point MAJEUR non bloquant, visible dans un message long) et social (blocage « forte » seulement, « revue » signalé).
// TOUS LES NOMS DE CE FICHIER SONT INVENTÉS. Aucune valeur détectée n'est affichée : seulement des motifs masqués.
// =====================================================================
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { detecterNoms, detecterNomsDocument, alertesNomsObjet, pointNomPossible, masquer, qualitePublique, CODE_NOM_POSSIBLE } from '../lib/detecteur-noms.mjs';
import { contexteNoms, pointNomsDossier } from '../lib/contexte-noms.mjs';
import { gardes, gardesNoms, PREFIXE_NOM_FORTE, PREFIXE_NOM_REVUE, ligneReservesAbregee } from '../lib/social-editorial.mjs';
import { texteAlternatif, messagePropositionInstagram } from '../lib/relais-instagram.mjs';
import { resumeGeneration, POINTS_CRITIQUES } from '../lib/fiche-page.mjs';
import { messageFiche } from '../lib/discovery-messages.mjs';

let n = 0; const t = (nom, f) => { f(); n++; console.log(`  ✓ ${nom}`); };
const src = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const ctx = contexteNoms();
const niveau = (texte, nom) => { const a = texte.indexOf(nom); const d = detecterNoms(texte, ctx).find((x) => x.debut < a + nom.length && x.fin > a); return d ? d.niveau : null; };

t('forte : civilité + nom, prénom + initiale, Prénom Nom avec un rôle de particulier', () => {
  assert.equal(niveau('M. Vardoulec a été placé en détention provisoire.', 'Vardoulec'), 'forte');
  assert.equal(niveau('Selon le parquet, l’animatrice Ombeline T. a été suspendue.', 'Ombeline T.'), 'forte');
  assert.equal(niveau('L’animateur Corentin Malbray a été mis en examen.', 'Corentin Malbray'), 'forte');
  assert.equal(niveau('La mère, Sidonie Quertal, a porté plainte.', 'Sidonie Quertal'), 'forte');
  assert.equal(niveau('Une marche a eu lieu ; l’élève Timoléon Vasbourg a changé d’école.', 'Timoléon Vasbourg'), 'forte');
});

t('revue : Prénom Nom sans rôle ; porte-parole ou responsable associatif (doctrine du 30/12 : plus d’exclusion d’office)', () => {
  assert.equal(niveau('Une cagnotte a été ouverte au nom de Léontine Barthérac.', 'Léontine Barthérac'), 'revue');
  assert.equal(niveau('« Nous voulons la vérité », déclare Gaspard Ollivrin, porte-parole du collectif des familles.', 'Gaspard Ollivrin'), 'revue');
  assert.equal(niveau('Le porte-parole des victimes, Anselme Teyssandier, réclame une enquête.', 'Anselme Teyssandier'), 'revue');
  assert.equal(niveau('La présidente de l’association locale, Mireille Caudrelier, demande un audit.', 'Mireille Caudrelier'), 'revue');
  assert.equal(qualitePublique('porte-parole du collectif'), false);
  assert.equal(qualitePublique('porte-parole de la ville'), true);
});

t('exclus : avocat, élu, procureur, journaliste, porte-parole d’une institution, établissement, rue, loi', () => {
  assert.equal(niveau('Me Isaure Dambreville, avocate de la famille, dénonce un manque de suivi.', 'Isaure Dambreville'), null);
  assert.equal(niveau('Le maire Ferdinand Lacassagne a annoncé une enquête.', 'Ferdinand Lacassagne'), null);
  assert.equal(niveau('Le procureur de la République, Aurèle Montbrison, a requis trois ans.', 'Aurèle Montbrison'), null);
  assert.equal(niveau('Hortense Valmigère, journaliste, a révélé l’affaire.', 'Hortense Valmigère'), null);
  assert.equal(niveau('« Nous suivons le dossier », indique Basile Corneray, porte-parole de la ville.', 'Basile Corneray'), null);
  assert.equal(niveau('Le collège Apolline Fargeot a mis en place une cellule d’écoute.', 'Apolline Fargeot'), null);
  assert.equal(niveau('La crèche se situe rue Évariste Demontreuil.', 'Évariste Demontreuil'), null);
  assert.equal(niveau('La loi Marcellin Dourdan n’a jamais été appliquée.', 'Marcellin Dourdan'), null);
});

t('confidentialité : aucune valeur détectée dans les résultats, les motifs de garde ni le point de fiche — seulement « P*** N*** »', () => {
  const texte = 'L’animateur Corentin Malbray a été mis en examen.';
  const d = detecterNoms(texte, ctx);
  assert.ok(d.length && d.every((x) => !('nom' in x) && !JSON.stringify(x).includes('Malbray')));
  assert.equal(masquer('Corentin Malbray'), 'C*** M***');
  const g = gardesNoms(texte);
  assert.ok(g.bloquants[0].startsWith(PREFIXE_NOM_FORTE) && g.bloquants[0].includes('C*** M***') && !g.bloquants[0].includes('Malbray'));
  const p = pointNomPossible(alertesNomsObjet({ reactions: [{ acteur: 'Gaspard Ollivrin', qualite: 'porte-parole du collectif', citations: [{ texte: 'Nous voulons la vérité.' }] }] }, ctx));
  assert.equal(p.code, CODE_NOM_POSSIBLE); assert.equal(p.niveau, 'majeur');
  assert.ok(p.texte.includes('G*** O***') && p.texte.includes('reactions[0].acteur') && !p.texte.includes('Ollivrin'), p.texte.replace(/\p{Lu}\p{Ll}+/gu, '…'));
  // le module ne journalise rien
  for (const f of ['scripts/lib/detecteur-noms.mjs', 'scripts/lib/contexte-noms.mjs']) assert.ok(!/console\./.test(src(f)), f);
});

t('fiche : `acteur` lu avec sa `qualite` voisine (avocate → exclue ; parent → alerte) ; coréférence d’un nom public dans le même dossier', () => {
  assert.equal(alertesNomsObjet({ reactions: [{ acteur: 'Isaure Dambreville', qualite: 'avocate des parties civiles' }] }, ctx).length, 0);
  const a = alertesNomsObjet({ reactions: [{ acteur: 'Sidonie Quertal', qualite: 'mère d’un élève' }] }, ctx);
  assert.equal(a.length, 1); assert.equal(a[0].niveau, 'forte');
  const [, l2] = detecterNomsDocument(['Le maire, Ferdinand Lacassagne, a réagi.', 'Ferdinand Lacassagne promet une enquête interne.'], ctx);
  assert.ok(l2.every((x) => !x.niveau));
  assert.equal(pointNomsDossier({ etat_actuel: ['Selon Média A, un animateur a été mis en examen.'] }, ctx), null);
});

t('social : « forte » BLOQUE dans gardes() (donc verifierPost, verifierVisuel, verifierVisuelAbonnement) ; « revue » est signalé sans bloquer ; protections existantes intactes', () => {
  const forte = gardes('Selon Média A, l’animateur Corentin Malbray a été mis en examen.', null);
  assert.ok(forte.bloquants.some((b) => b.startsWith(PREFIXE_NOM_FORTE)));
  const revue = gardes('Selon Média A, Gaspard Ollivrin, porte-parole du collectif, réclame une enquête.', null);
  assert.ok(!revue.bloquants.length, revue.bloquants.join(' | '));
  assert.ok(revue.attention.some((a) => a.startsWith(PREFIXE_NOM_REVUE)));
  assert.ok(gardes('Selon Média A, Paul X. a été entendu.', null).bloquants.includes('personne désignée par un prénom et une initiale'));
  assert.ok(gardes('Selon Média A, douze enfants ont été entendus.', null).bloquants.length);
  assert.deepEqual(gardes('Selon le parquet, un animateur a été mis en examen.', null), { bloquants: [], attention: [] });
  // les adresses ne sont pas lues comme des noms
  assert.equal(gardesNoms('Source : https://media.example/Corentin-Malbray-mis-en-examen').bloquants.length, 0);
});

t('social : texte alternatif contrôlé (valeurs incrustées → alt), premier commentaire contrôlé, revue de la légende et du texte final signalée', () => {
  const spec = { kicker: 'Nouvelle affaire', commune: 'Ville-Test', departement: 'Test', etablissement: 'École des Tilleuls', libelle: 'Mise en examen', qualif: null,
    faits: ['Selon Média A, l’animateur Corentin Malbray a été mis en examen.'], contexte: [], reserves: ['La mise en examen ne vaut pas culpabilité.'], sources: ['Média A, 1er décembre 2026'] };
  const alt = texteAlternatif(spec);
  assert.ok(alt && gardesNoms(alt).bloquants.length, 'un nom incrusté se retrouve dans le texte alternatif et y est bloqué');
  assert.match(src('scripts/lib/relais-instagram.mjs'), /gardesNoms\(texteAlternatif\(spec\)/);
  assert.match(src('scripts/lib/relais-social.mjs'), /premier commentaire non proposé/);
  assert.match(src('scripts/lib/relais-social.mjs'), /gardesNoms\(p\.texte\)\.attention/);
  assert.match(src('scripts/lib/relais-social.mjs'), /gardesNoms\(ident\.image\.alt\)/);
});

t('fiche : NOM_POSSIBLE branché sur les trois chemins (composeur, version fusionnée, enrichissement rédigé)', () => {
  assert.match(src('scripts/lib/fiche-composer.mjs'), /pointNomsDossier\(dossier\)/);
  assert.match(src('scripts/generer-fiche.mjs'), /pointNomsDossier\(dossier\)/);
  assert.match(src('scripts/enrichir-fiche.mjs'), /pointNomsDossier\(dossier\)/);
});

t('message Telegram LONG : NOM_POSSIBLE reste visible (en tête de la proposition, jamais écarté par la limite de 6 points ni par les paliers de longueur)', () => {
  const point = pointNomPossible(alertesNomsObjet({ reactions: [{ acteur: 'Gaspard Ollivrin', qualite: 'porte-parole du collectif' }] }, ctx));
  const autres = Array.from({ length: 7 }, (_, i) => ({ niveau: 'majeur', code: `AUTRE_${i}`, texte: `Point majeur numéro ${i + 1} : ${'texte long à vérifier par l’éditeur avant approbation, '.repeat(6)}` }));
  // ordre de production défavorable : le point nom arrive en DERNIER
  const g = { qualification: 'A_REVOIR', contrat: 'x', modele: 'm', sources: [], ecartes: [], attention: [...autres, point] };
  const resume = resumeGeneration(g);
  assert.equal(resume.attention[0].code, CODE_NOM_POSSIBLE, 'en tête du résumé porté par la proposition');
  const long = (i) => `Étape retirée numéro ${i} : ${'un texte très long qui occupe la place du message Telegram, '.repeat(5)}`;
  const p = { etablissement: 'École des Tilleuls', commune: 'Ville-Test', page: { case_id: 'FR-X-0001', hash: 'h2', inconnues: [], generation: resume,
    mise_a_jour: { precedent_hash: 'h1', retirees: Array.from({ length: 9 }, (_, i) => ({ texte: long(i), motif: 'motif long '.repeat(30) })), retirees_total: 9,
      ajoutees: Array.from({ length: 12 }, (_, i) => ({ texte: long(i), date: '2026-12-01', media: 'Média A' })), etat_apres: ['Selon Média A, un animateur a été mis en examen.'] } } };
  const msg = messageFiche(p);
  assert.ok(msg.length <= 4096, `message trop long (${msg.length})`);
  assert.match(msg, /À trancher : Nom de personne possible/);
  assert.match(msg, /autre\(s\) point\(s\) à trancher/, 'les points au-delà du palier sont comptés, jamais passés sous silence');
  assert.ok(!msg.includes('Ollivrin'));
});

t('(31/12) particules : « M. d’… », « D’ », particules multiples, apostrophes droite et typographique, capitales après civilité ; avocat à particule exclu', () => {
  assert.equal(niveau("M. d'Esperbouc-Lanne n'a pas répondu.", "d'Esperbouc-Lanne"), 'forte');
  assert.equal(niveau('Mme d’Arcangoys, assistante maternelle, a été entendue.', 'd’Arcangoys'), 'forte');
  assert.equal(niveau("Selon M. D'Hautevigne, rien n'a été signalé.", "D'Hautevigne"), 'forte');
  assert.equal(niveau('Monsieur de la Vergnolle a porté plainte.', 'de la Vergnolle'), 'forte');
  assert.equal(niveau("Pour Mlle de l'Estrabonne, la cantine était le lieu des faits.", "de l'Estrabonne"), 'forte');
  assert.equal(niveau('La mère, Ingrid van der Moolen, a alerté la mairie.', 'Ingrid van der Moolen'), 'forte');
  assert.equal(niveau('M. FONTAGNEL a été condamné.', 'FONTAGNEL'), 'forte');
  assert.equal(niveau("L'ATSEM Anne-Clémence Roubeaud-Tellin a été mutée.", 'Anne-Clémence Roubeaud-Tellin'), 'forte');
  assert.equal(niveau('Me de La Varenne-Closel plaidera pour les parties civiles.', 'de La Varenne-Closel'), null);
  assert.equal(niveau("L'école de la rue d'Alsace-Lorraine a rouvert.", "d'Alsace-Lorraine"), null);
  assert.equal(niveau('14 août 2025 · Procureur de la République de Montvalès', 'République de Montvalès'), null);
});

t('(31/12) faux positifs génériques : article défini collé (lieu, organisme, média), dénomination reprise dans le même document ; le rappel des personnes est gardé', () => {
  assert.equal(niveau('Selon la Gazette du Causse, une perquisition a eu lieu.', 'Gazette du Causse'), null);
  assert.equal(niveau('Une sortie au Moulin du Grès a été annulée.', 'Moulin du Grès'), null);
  assert.equal(niveau("Une cellule a été ouverte auprès de l'Entraide Vivaroise.", 'Entraide Vivaroise'), null);
  assert.equal(niveau('Les parents de la petite Zélie Marchanoux ont porté plainte.', 'Zélie Marchanoux'), 'forte');
  const [, l2] = detecterNomsDocument(["L'émission Regard Neuf avait diffusé une séquence.", "La plainte vise l'équipe de Regard Neuf."], ctx);
  assert.ok(l2.every((x) => !x.niveau));
  const [, l3] = detecterNomsDocument(["L'école Gaspard Fontrailles a été fermée.", 'Gaspard Fontrailles, animateur, a été écroué.'], ctx);
  assert.ok(l3.some((x) => x.niveau === 'forte'), 'un rôle de particulier n’est jamais couvert par une dénomination homonyme');
});

t('(31/12) messages Telegram sociaux trop longs : la ligne « Réserves » abrégée garde l’alerte de nom ; codes critiques en tête du résumé de fiche', () => {
  const noms = `${PREFIXE_NOM_REVUE} : G*** O***`;
  const l = ligneReservesAbregee(['réserve de temporalité longue', noms], (s) => s);
  assert.ok(l.includes(noms) && /voir la fiche/.test(l));
  assert.equal(ligneReservesAbregee(['réserve A'], (s) => s), '\n⚠️ Réserves : voir la fiche et le contrôleur (liste trop longue pour ce message)', 'sans alerte de nom : ligne inchangée');
  const ident = { fiche_hash: 'h', canaux: { instagram: { source: { media: 'Média A', url: 'https://media.example/a', publie_le: '2026-12-01' }, texte: 'Légende. '.repeat(420),
    image: { url: 'https://exemple.test/a.png', largeur: 1080, hauteur: 1350, octets: 2048, sha256: 'a'.repeat(64) } } } };
  const msg = messagePropositionInstagram({ id8: 'abcd1234', ident, affichage: { etablissement: 'École des Tilleuls', commune: 'Ville-Test', evenement: 'Nouvelle affaire', fiche: 'https://sousnosyeux.org/x/', reserves: ['réserve longue '.repeat(40), noms], controles: 3 }, expire_at: new Date('2027-01-02T12:00:00Z'), now: new Date('2026-12-31T12:00:00Z') });
  assert.ok(msg.length > 3500 && msg.includes(noms), 'alerte de nom visible malgré l’abrègement');
  for (const f of ['scripts/lib/relais-social.mjs', 'scripts/lib/relais-instagram.mjs']) assert.match(src(f), /ligneReservesAbregee\(/, f);
  assert.ok(POINTS_CRITIQUES.NOM_POSSIBLE.test(pointNomPossible([{ champ: 'x', niveau: 'revue', classe: 'INDETERMINE', forme: 'prenom_nom', motif: 'G*** O***' }]).texte), 'le libellé réel du point est reconnu par POINTS_CRITIQUES (PR 289)');
});

t('(31/12) conjoint PR 289 : un dossier LONG portant SITUATION_CONTRADICTOIRE et NOM_POSSIBLE garde les deux alertes en tête, sous 4096 caractères (nouvelle fiche et mise à jour) ; NOM_POSSIBLE recalculé au rendu', () => {
  const situ = { niveau: 'majeur', code: 'SITUATION_CONTRADICTOIRE', texte: `Statut affiché « mise en examen » contredit par la décision actuelle « relaxe » : ${'motif détaillé de la contradiction, '.repeat(8)}` };
  const nom = pointNomPossible(alertesNomsObjet({ reactions: [{ acteur: 'Gaspard Ollivrin', qualite: 'porte-parole du collectif' }] }, ctx));
  const autres = Array.from({ length: 9 }, (_, i) => ({ niveau: 'majeur', code: `AUTRE_${i}`, texte: `Point majeur numéro ${i + 1} : ${'texte long à vérifier par l’éditeur avant approbation, '.repeat(6)}` }));
  // ordre de production défavorable : les deux points critiques arrivent en DERNIER
  const resume = resumeGeneration({ qualification: 'A_REVOIR', contrat: 'x', modele: 'm', sources: [], ecartes: [], attention: [...autres, nom, situ] });
  assert.deepEqual(resume.attention.slice(0, 2).map((a) => a.code).sort(), ['NOM_POSSIBLE', 'SITUATION_CONTRADICTOIRE']);
  const long = (i) => `Étape retirée numéro ${i} : ${'un texte très long qui occupe la place du message Telegram, '.repeat(5)}`;
  const base = { etablissement: 'École des Tilleuls', commune: 'Ville-Test' };
  const maj = { ...base, page: { case_id: 'FR-X-0001', hash: 'h2', inconnues: [], generation: resume,
    mise_a_jour: { precedent_hash: 'h1', retirees: Array.from({ length: 9 }, (_, i) => ({ texte: long(i), motif: 'motif long '.repeat(30) })), retirees_total: 9,
      ajoutees: Array.from({ length: 14 }, (_, i) => ({ texte: long(i), date: '2026-12-01', media: 'Média A' })), etat_apres: ['Selon Média A, un animateur a été mis en examen.'] } } };
  const neuve = { ...base, page: { case_id: 'FR-X-0002', hash: 'h3', inconnues: Array.from({ length: 12 }, (_, i) => `inconnue ${i} `.repeat(10)), generation: resume, sources_directes: [], resume: [] } };
  for (const [lib, p] of [['mise à jour', maj], ['nouvelle fiche', neuve]]) {
    const msg = messageFiche(p);
    assert.ok(msg.length <= 4096, `${lib} : message trop long (${msg.length})`);
    const iS = msg.indexOf('Statut affiché « '), iN = msg.indexOf('Nom de personne possible'), iA = msg.indexOf('Point majeur numéro');
    assert.ok(iS > 0 && iN > 0, `${lib} : les deux alertes critiques sont présentes`);
    assert.ok(iA < 0 || (iS < iA && iN < iA), `${lib} : les deux alertes critiques précèdent les autres points`);
    assert.ok(!msg.includes('Ollivrin'), lib);
  }
  // recalcul au rendu : un producteur qui n'a pas calculé le point de noms (génération sans NOM_POSSIBLE) → le message le porte quand même, une seule fois
  const sansNom = { ...maj, page: { ...maj.page, dossier: { reactions: [{ acteur: 'Gaspard Ollivrin', qualite: 'porte-parole du collectif' }] }, generation: resumeGeneration({ qualification: 'A_REVOIR', contrat: 'x', modele: 'm', sources: [], ecartes: [], attention: [...autres] }) } };
  const m2 = messageFiche(sansNom);
  assert.equal((m2.match(/Nom de personne possible/g) || []).length, 1, 'point de noms recalculé, une seule fois');
  const avecNom = { ...sansNom, page: { ...sansNom.page, generation: resume } };
  assert.equal((messageFiche(avecNom).match(/Nom de personne possible/g) || []).length, 1, 'jamais deux points de noms (génération + recalcul)');
});

console.log(`\n${n} contrôles du détecteur de noms : OK (heuristique, PAS une garantie exhaustive d’anonymisation)`);
