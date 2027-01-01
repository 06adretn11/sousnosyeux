// =====================================================================
// scripts/lib/correction-donnees.mjs — garde-fous d'une CORRECTION DE DONNÉES appliquée à Neon par la CI (workflow sny-correction-donnees).
//
// Fonctions PURES (testées sans base ni réseau). Principe : fermé par défaut.
//   · le fichier est une migration du dépôt, nommée NNN_xxx.sql, dans supabase/migrations/ — jamais un chemin libre ;
//   · la confirmation est « GO-NNN » avec le numéro du fichier ;
//   · seules sont admises des instructions INSERT / UPDATE sur cases, sources, reviews ; tout UPDATE porte un WHERE ;
//   · refusés : DELETE, DROP, TRUNCATE, ALTER, CREATE, GRANT, COPY, et tout UPDATE qui assigne publication_status (la publication a son propre acte : publier-affaire) ;
//     exceptions de schéma FERMÉES : la liste ADDITIVE de telegram_journal_kind_check (migration 030), voir KINDS_019 ; l'AJOUT d'une valeur à l'enum
//     statut_judiciaire (migration 038), jamais de retrait ni de renommage ; lecture de la seule définition de cette contrainte et de la liste de cet enum.
// L'écriture se fait dans UNE transaction : tout ou rien.
// =====================================================================
import { createHash } from 'node:crypto';
import { decouperInstructions } from './relais-social.mjs';

export const NOM_MIGRATION = /^(\d{3})_[a-z0-9_]{3,80}\.sql$/;
const TABLES = ['cases', 'sources', 'reviews'];
export const MAX_INSTRUCTIONS = 30;

/** → { ok, numero, raison } : le nom doit être exactement celui d'un fichier de supabase/migrations (aucun séparateur de chemin). */
export function validerNom(nom) {
  const m = NOM_MIGRATION.exec(String(nom ?? ''));
  return m ? { ok: true, numero: m[1] } : { ok: false, raison: 'nom attendu : NNN_description.sql (supabase/migrations), sans chemin' };
}

/** La confirmation doit être exactement « GO-NNN » avec le numéro du fichier. */
export const confirmationValide = (confirmation, numero) => typeof confirmation === 'string' && confirmation === `GO-${numero}`;

// EXCEPTION DE SCHÉMA, fermée (07/12, migration 030, GO d'Adrien) : la seule modification de schéma admise est la liste des valeurs de la
// contrainte telegram_journal_kind_check, et seulement si elle est ADDITIVE (toutes les valeurs de la migration 019 conservées). Aucune autre
// table, aucune autre contrainte, aucun DROP de colonne ou de table. Seule lecture admise : la définition de cette contrainte (contrôle de fin de migration).
export const KINDS_019 = Object.freeze(['passage', 'clic', 'clic_echec', 'clic_ignore', 'test_envoye', 'test_recu', 'application']);
const RE_DROP_KIND = /^alter table telegram_journal drop constraint if exists telegram_journal_kind_check;?$/i;
const RE_ADD_KIND = /^alter table telegram_journal add constraint telegram_journal_kind_check check \(kind in \(((?:'[a-z_]{1,40}'(?:, ?)?)+)\)\);?$/i;
/** Valeurs de la nouvelle liste si l'instruction est l'ajout de la contrainte de kind, sinon null. */
export const kindsAjoutes = (s) => { const m = RE_ADD_KIND.exec(s); return m ? m[1].split(',').map((x) => x.trim().replace(/'/g, '')) : null; };

// EXCEPTION DE SCHÉMA n° 2, fermée (26/12, migration 038, GO d'Adrien) : AJOUT d'une valeur à l'enum statut_judiciaire — additif par construction
// (ADD VALUE ne retire ni ne renomme rien). Aucun autre type, aucun RENAME, aucun DROP. La valeur ne peut pas servir dans la même transaction :
// son usage (UPDATE d'une affaire) vit dans une migration distincte, appliquée après.
const RE_ENUM_STATUT = /^alter type statut_judiciaire add value if not exists '([a-zàâçéèêëîïôûùüÿ /-]{3,60})';?$/i;
export const valeurStatutAjoutee = (s) => RE_ENUM_STATUT.exec(String(s).replace(/\s+/g, ' ').trim())?.[1] ?? null;

// EXCEPTION NOMINATIVE n° 3, fermée (28/12, FR-2026-0151, décision d'Adrien « correction justifiée ») : correction d'un fait ACCEPT de state_proposals.
// Pas d'ouverture générale : un UPDATE de state_proposals n'est admis QUE dans un fichier listé ici, à son empreinte SHA-256 exacte (fins de ligne
// normalisées) ; toute retouche du fichier, ou un autre fichier, est refusée. L'instruction ne peut assigner que `facts`, pour UNE affaire nommée et
// les seules propositions ACCEPT. Ces fichiers relus en revue peuvent déclarer des contrôles SQL d'état (`-- @controle avant|apres:`).
export const CORRECTIONS_FAITS_ACCEPT = Object.freeze({
  '040_fr_2026_0151_parole_doublon.sql': '5573ce84b2524cf2f1178871d1bc320ae38a0331f921a4d5f3adea2028a383bc',
  // 31/12 : neutralisation d'un fait ACCEPT erroné (marqueur `neutralise`, décision intacte) — erreur confirmée par Adrien, plan soumis à son GO-046.
  '046_fr_2026_0151_neutraliser_fait_0c2ff2ca.sql': '0a035bd803d134b413dc6795fe6669f61cff726915e5816788dc75f3b802310f',
  // 31/12, POC-05 : porte-parole de collectif désignée par sa fonction (accord d'Adrien pour préparer ; écriture sur GO-046 seulement).
  '046_poc_05_parole_anonymiser.sql': '8fe1ed88806d412bf3e22147b56366630cec7a34cd421e268235efa7a69796f2',
});
export const empreinteMigration = (texte) => createHash('sha256').update(String(texte).replace(/\r\n/g, '\n'), 'utf8').digest('hex');
export const correctionFaitsEpinglee = (nom, texte) => !!nom && Object.hasOwn(CORRECTIONS_FAITS_ACCEPT, nom) && CORRECTIONS_FAITS_ACCEPT[nom] === empreinteMigration(texte);
const RE_MAJ_FAITS = /^update state_proposals p set facts = \(.*\) where p\.case_id = '(?:FR-\d{4}-\d{4}|POC-\d{2})' and p\.decision = 'ACCEPT'(?: and .*)?;?$/i;

/** Une instruction est admise ou refusée avec une raison. `faitsAccept` : vrai seulement pour un fichier épinglé (exception n° 3). */
export function jugerInstruction(ins, { faitsAccept = false } = {}) {
  const s = String(ins).replace(/\s+/g, ' ').trim();
  if (/^update state_proposals\b/i.test(s)) {
    if (!faitsAccept) return { ok: false, raison: 'state_proposals : correction nominative seulement (fichier à empreinte épinglée dans correction-donnees)' };
    if (!RE_MAJ_FAITS.test(s)) return { ok: false, raison: 'state_proposals : seul « set facts = (…) where p.case_id = <affaire> and p.decision = \'ACCEPT\' » est admis' };
    if (/\bset\b[\s\S]*,\s*(?:decision|case_id|article_id|statut_propose|applied_event_id)\s*=/i.test(s.replace(/\bwhere\b[\s\S]*$/i, ''))) return { ok: false, raison: 'state_proposals : seul le champ facts peut être assigné' };
    return { ok: true, type: 'update', table: 'state_proposals' };
  }
  if (RE_DROP_KIND.test(s)) return { ok: true, type: 'schema', table: 'telegram_journal' };
  const valeur = valeurStatutAjoutee(s);
  if (valeur) return { ok: true, type: 'schema', table: 'statut_judiciaire', valeur };
  if (/^select enum_range\(null::statut_judiciaire\)(?:::text)?(?: as \w+)?;?$/i.test(s)) return { ok: true, type: 'lecture' };
  const kinds = kindsAjoutes(s);
  if (kinds) {
    const perdues = KINDS_019.filter((k) => !kinds.includes(k));
    return perdues.length ? { ok: false, raison: `contrainte de kind NON additive (valeurs retirées : ${perdues.join(', ')})` } : { ok: true, type: 'schema', table: 'telegram_journal', kinds };
  }
  // lecture admise : UNIQUEMENT la définition de la contrainte de kind (jamais de données : les journaux CI sont publics)
  if (/^select pg_get_constraintdef\(oid\)(?: as \w+)? from pg_constraint where conname = 'telegram_journal_kind_check';?$/i.test(s)) return { ok: true, type: 'lecture' };
  const insertion = new RegExp(`^insert into (${TABLES.join('|')})\\b`, 'i').exec(s);
  if (insertion) return { ok: true, type: 'insert', table: insertion[1].toLowerCase() };
  const miseAJour = new RegExp(`^update (${TABLES.join('|')})\\b`, 'i').exec(s);
  if (miseAJour) {
    if (!/\bwhere\b/i.test(s)) return { ok: false, raison: 'UPDATE sans WHERE' };
    if (/\bpublication_status\s*=/i.test(s.replace(/\bwhere\b[\s\S]*$/i, ''))) return { ok: false, raison: 'assignation de publication_status refusée (acte distinct : publier-affaire)' };
    return { ok: true, type: 'update', table: miseAJour[1].toLowerCase() };
  }
  const tete = s.split(' ').slice(0, 2).join(' ').toLowerCase();
  return { ok: false, raison: `instruction non admise (${tete})` };
}

/** → { ok, instructions, refus[], resume } pour le texte d'un fichier SQL. */
export function preparer(texte, nom = null) {
  const instructions = decouperInstructions(texte);
  const refus = [];
  const resume = { insert: 0, update: 0, schema: 0, lecture: 0 };
  const faitsAccept = correctionFaitsEpinglee(nom, texte);
  if (!instructions.length) refus.push('aucune instruction');
  if (instructions.length > MAX_INSTRUCTIONS) refus.push(`plus de ${MAX_INSTRUCTIONS} instructions`);
  for (const [i, ins] of instructions.entries()) {
    const j = jugerInstruction(ins, { faitsAccept });
    if (!j.ok) refus.push(`instruction ${i + 1} : ${j.raison}`);
    else resume[j.type]++;
  }
  return { ok: refus.length === 0, instructions, refus, resume };
}

// ---------------------------------------------------------------------
// ÉTAT ATTENDU (28/12/2026) — déclaré en commentaire dans la migration, vérifié AVANT et APRÈS par appliquer-correction :
//   -- @attendu avant: statut = relaxe / non-lieu / classement
//   -- @attendu apres: statut = alternative aux poursuites
//   -- @attendu enum apres: alternative aux poursuites
// Un UPDATE qui touche 0 ligne laisse l'état inchangé : l'assertion « après », exécutée DANS la transaction, la fait échouer (annulée).
// Champs admis : ceux relevés par appliquer-correction.etat(), sur des colonnes de `cases` (liste fermée ; rien d'autre n'est interpolé).
// ---------------------------------------------------------------------
export const COLONNES_ATTENDU = Object.freeze({ statut: 'statut_judiciaire::text', publication: 'publication_status::text', commune: 'commune',
  role: 'role_mis_en_cause::text', type_affaire: 'type_affaire::text', faits: 'statut_des_faits::text', enfants: 'enfants_concernes_public::text' });
const RE_ATTENDU = /^\s*--\s*@attendu\s+(avant|apres)\s*:\s*([a-z_]+)\s*=\s*(.+?)\s*$/;
const RE_ATTENDU_ENUM = /^\s*--\s*@attendu\s+enum\s+apres\s*:\s*(.+?)\s*$/;
/** → { ok, avant:[{champ,valeur}], apres:[…], enumApres:[valeur], refus[] }. Un champ hors liste est un refus (fail closed). */
// Contrôle SQL d'état (exception n° 3 seulement) : une expression booléenne lue dans un fichier ÉPINGLÉ (donc relu en revue), jamais ailleurs.
const RE_CONTROLE = /^\s*--\s*@controle\s+(avant|apres)\s*:\s*((?:not\s+)?exists\s*\(select\b.+\))\s*$/i;
export function attendus(texte, nom = null) {
  const out = { avant: [], apres: [], enumApres: [], controleAvant: [], controleApres: [], refus: [] };
  const epingle = correctionFaitsEpinglee(nom, texte);
  for (const ligne of String(texte).split(/\r?\n/)) {
    if (/^\s*--\s*@controle\b/i.test(ligne)) {
      const c = RE_CONTROLE.exec(ligne);
      if (!epingle) out.refus.push('@controle réservé aux corrections nominatives épinglées');
      else if (!c || /;/.test(c[2])) out.refus.push(`@controle illisible : ${ligne.trim().slice(0, 80)}`);
      else out[c[1] === 'avant' ? 'controleAvant' : 'controleApres'].push(c[2]);
      continue;
    }
    const e = RE_ATTENDU_ENUM.exec(ligne);
    if (e) { out.enumApres.push(e[1]); continue; }
    const m = RE_ATTENDU.exec(ligne);
    if (!m) { if (/@attendu/.test(ligne)) out.refus.push(`déclaration @attendu illisible : ${ligne.trim().slice(0, 80)}`); continue; }
    if (!COLONNES_ATTENDU[m[2]]) { out.refus.push(`champ @attendu non admis : ${m[2]}`); continue; }
    out[m[1]].push({ champ: m[2], valeur: m[3] });
  }
  return { ok: out.refus.length === 0, ...out };
}
/** Écarts entre un état relevé ({statut, publication…}) et une liste d'attendus. [] = conforme. */
export const ecartsAttendus = (etat, liste) => (liste || []).filter((a) => String(etat?.[a.champ] ?? '') !== a.valeur)
  .map((a) => `${a.champ} : attendu « ${a.valeur} », relevé « ${etat?.[a.champ] ?? '(absent)'} »`);
/** Valeurs d'enum attendues absentes de enum_range (texte « {a,"b c"} »). */
export const enumManquantes = (range, valeurs) => {
  const lues = String(range || '').replace(/^\{|\}$/g, '').match(/"(?:[^"\\]|\\.)*"|[^,]+/g)?.map((v) => v.replace(/^"|"$/g, '')) ?? [];
  return (valeurs || []).filter((v) => !lues.includes(v));
};
