// =====================================================================
// scripts/lib/instruction-neon.mjs — branchement de l'INSTRUCTION des dossiers (instruction-dossier.mjs, pur) sur la mémoire et la file existantes.
//
// Appelé par project-evenements à la place du rappel brut unitaire. Réutilise, sans nouvelle table :
//   · new_case_proposals (dedup_key unique ⇒ rejeu sans doublon) : payload.dossier_maj = le passage EXACT, ses destinations, son empreinte ;
//     la file existante (telegram-v0 notifier-nouvelles, plafond par passage) l'envoie avec les boutons VALIDATE / REVIEW / REJECT ;
//   · telegram_journal via prevenirUneFois : UN rapport consolidé du stock par dossier (compteurs + motifs), jamais un message par fait ;
//   · lireDocument (cache .cache/fiches/pages) : relecture de la source originale avant toute proposition (échec ⇒ aucune carte, nouvel essai).
// Une décision antérieure (VALIDATE / REVIEW / REJECT) sur un fait n'est jamais rouverte : seul un fait NOUVEAU produit une nouvelle proposition.
// =====================================================================
import { createHash } from 'node:crypto';
import { instruire, rapportConsolide } from './instruction-dossier.mjs';
import { DOSSIERS_EDITORIAUX, cheminDossier } from './qualification-hubs.mjs';
import { prevenirUneFois, esc } from './prevenir.mjs';

const norm = (s) => String(s ?? '').normalize('NFKC').replace(/[’']/g, "'").replace(/\s+/g, ' ').toLowerCase();
export const hashDossierEditorial = (de) => createHash('sha256').update(JSON.stringify(de ?? null)).digest('hex').slice(0, 16);

/** Relecture : la page source est-elle lisible et porte-t-elle la citation (mot pour mot, espaces et apostrophes normalisés) ? */
export async function relireSource(relire, lireDocument) {
  // Une position reprise par plusieurs médias : chaque source du groupe est essayée ; la citation doit être retrouvée dans AU MOINS une page relue.
  const urls = relire?.urls?.length ? relire.urls : relire?.url ? [relire.url] : [];
  if (!urls.length) return { ok: false, statut: 'SOURCE_ILLISIBLE', motif: 'aucune URL de source' };
  let lue = false, motif;
  for (const url of urls) {
    let d; try { d = await lireDocument(url, { reessayerEchecs: true }); } catch (e) { d = { ok: false, motif: String(e?.message).slice(0, 80) }; }
    if (!d?.ok || d.acces === 'inaccessible') { motif = d?.motif; continue; }
    lue = true;
    const corps = norm(d.corps);
    if ((relire.attendu ?? []).every((c) => corps.includes(norm(c).slice(0, 120)))) return { ok: true, acces: d.acces, url };
  }
  return { ok: false, statut: lue ? 'CITATION_NON_RETROUVEE' : 'SOURCE_ILLISIBLE', ...(!lue && motif ? { motif } : {}) };
}

/** Décisions déjà données ou en attente sur des faits d'un dossier : id de fait → libellé de la décision. */
async function decisionsAnterieures(sql) {
  const rows = await sql`select payload->'dossier_maj' d, decision::text decision from new_case_proposals where payload ? 'dossier_maj'`;
  const m = new Map();
  for (const r of rows) for (const id of r.d?.faits ?? []) m.set(id, r.decision ? `décision ${r.decision}` : 'proposition en attente de décision');
  return m;
}

/**
 * @param {{sql, aExaminer:object[], faits:object[], dossiers:object, lireSi:Function, lireDocument:Function, ecrire:boolean, log?:Function}} o
 * @returns {Promise<{slug:string, rapport:object, propositions:object[], groupes:object[]}[]>}
 */
export async function instruireDossiers({ sql, aExaminer, faits, dossiers, lireSi, lireDocument, ecrire, log = console.log }) {
  const parId = new Map(faits.map((f) => [f.id, f]));
  const decidees = await decisionsAnterieures(sql);
  const out = [];
  for (const slug of Object.keys(dossiers)) {
    const de = lireSi(`data/hub-matiere/${slug}.json`)?.dossier_editorial;
    const candidats = aExaminer.filter((x) => x.slug === slug).map((x) => parId.get(x.id)).filter(Boolean);
    if (!de || !candidats.length) continue;
    const depuis = DOSSIERS_EDITORIAUX[slug]?.instruction_depuis ?? null;
    const { groupes } = instruire(candidats, { slug, de, depuis, decidees });
    const propositions = [];
    for (const g of groupes.filter((x) => x.statut === 'PROPOSABLE')) {
      const lu = await relireSource(g.relire, lireDocument);
      if (!lu.ok) { g.statut = lu.statut; g.motif = lu.statut === 'SOURCE_ILLISIBLE' ? 'source originale non relue (inaccessible) : aucune carte, nouvel essai au passage suivant' : 'citation non retrouvée dans la source relue : aucune carte'; continue; }
      const payload = { dossier_maj: { slug, titre: dossiers[slug].titre, chemin: cheminDossier(slug), section: g.section, item: g.item, hash: g.hash, faits: g.ids, case_ids: g.case_ids,
        stock: g.stock, base_hash: hashDossierEditorial(de), relecture: { url: lu.url ?? g.relire.url, acces: lu.acces, citation_retrouvee: (g.relire.attendu ?? []).length > 0 }, version: 'instruction-dossier-1' } };
      propositions.push(payload.dossier_maj);
      if (!ecrire) continue;
      const [ins] = await sql`insert into new_case_proposals (dedup_key, recommendation, attach_case_id, payload)
                              values (${`dossier:${slug}:${g.hash}`}, 'REVIEW', null, ${JSON.stringify(payload)}::jsonb) on conflict (dedup_key) do nothing returning proposal_id::text pid`;
      log(`· dossier ${slug} : proposition ${ins ? `créée ${ins.pid.slice(0, 8)}` : 'déjà existante'} (${g.ids.join('+')}) — envoi par la file (notifier-nouvelles)`);
    }
    const rapport = rapportConsolide({ slug, titre: dossiers[slug].titre, groupes });
    log(`· dossier ${slug} : ${rapport.faits} information(s) instruite(s) en ${rapport.groupes} groupe(s), dont ${rapport.stock} du stock · ${propositions.length} proposition(s)\n  ${rapport.lignes.join('\n  ')}`);
    // Rapport du STOCK (informations validées avant la mise en service de l'instruction) : UN message par ENSEMBLE de faits du stock, jamais un par fait.
    // La clé ne porte que sur les identifiants : un fait proposé qui devient « déjà décidé » au passage suivant ne relance pas de rapport.
    const stock = groupes.filter((x) => x.stock);
    if (ecrire && stock.length) {
      const cle = `dossier-stock:${slug}:${createHash('sha1').update(stock.flatMap((x) => x.ids).sort().join('|')).digest('hex').slice(0, 12)}`;
      await prevenirUneFois(sql, { cle, resultat: 'rapport_instruction', texte: texteRapportStock({ ...rapportConsolide({ slug, titre: dossiers[slug].titre, groupes: stock }), propositions: stock.filter((x) => x.statut === 'PROPOSABLE').length }) });
    }
    out.push({ slug, rapport, propositions, groupes });
  }
  return out;
}

export function texteRapportStock(r) {
  return `🗂 <b>Dossier « ${esc(r.titre)} » — instruction du stock</b>
${r.faits} information(s) déjà validée(s) pour les fiches ont été examinées pour le dossier (${r.groupes} prise(s) de parole ou fait(s) distincts après regroupement des reprises).
${r.lignes.map(esc).join('\n')}
${r.propositions ? `${r.propositions} proposition(s) de mise à jour suivent, une par message, avec le passage exact : VALIDATE l’ajoute au dossier, REVIEW / REJECT ne changent rien.` : 'Aucune proposition : rien à décider.'}
Les fiches ne changent pas ; aucune décision antérieure n’est rouverte. Aucun rappel unitaire ne sera renvoyé.`;
}
