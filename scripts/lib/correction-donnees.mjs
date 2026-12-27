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

/** Une instruction est admise ou refusée avec une raison. */
export function jugerInstruction(ins) {
  const s = String(ins).replace(/\s+/g, ' ').trim();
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
export function preparer(texte) {
  const instructions = decouperInstructions(texte);
  const refus = [];
  const resume = { insert: 0, update: 0, schema: 0, lecture: 0 };
  if (!instructions.length) refus.push('aucune instruction');
  if (instructions.length > MAX_INSTRUCTIONS) refus.push(`plus de ${MAX_INSTRUCTIONS} instructions`);
  for (const [i, ins] of instructions.entries()) {
    const j = jugerInstruction(ins);
    if (!j.ok) refus.push(`instruction ${i + 1} : ${j.raison}`);
    else resume[j.type]++;
  }
  return { ok: refus.length === 0, instructions, refus, resume };
}
