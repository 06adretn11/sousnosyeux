// =====================================================================
// scripts/pont-etat-fiche.mjs — PONT fiche approuvée → proposition d'état de la carte (lib/pont-etat.mjs pour la doctrine).
//
//   node scripts/pont-etat-fiche.mjs                     PLAN : écarts « fiche en avance sur la carte » et ce qui serait proposé ; aucune écriture, aucun message
//   node scripts/pont-etat-fiche.mjs --ecrire            écrit la proposition d'état (state_proposals) et l'ENVOIE aussitôt avec ses boutons (telegram-v0 envoyer-decision)
//   node scripts/pont-etat-fiche.mjs --case FR-2026-0144 [--ecrire]
//
// Tourne dans sny-telegram juste après la vérification du site (une fiche approuvée devient servie → proposition dans la minute) et dans sny-cycle (filet).
// Jamais silencieux : une fiche en avance sans citation exploitable, une contradiction de même rang ou un état non proposable déclenche UNE alerte Telegram.
// La fiche n'applique jamais l'état : seul l'ACCEPT de l'éditeur, par le circuit existant (appliquer-decisions --generique), change la carte.
// Dépôt public ⇒ logs : identifiants d'affaire, états et motifs seulement (ni citation, ni lieu).
// =====================================================================
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { connecter } from './lib/neon.mjs';
import { dossierFiche } from './lib/fiche-page.mjs';
import { holdsPour } from './lib/holds.mjs';
import { lirePage } from './lib/preuve-claim.mjs';
import { UA } from './lib/sources-suivies.mjs';
import { fingerprint } from './lib/etat-affaire.mjs';
import { assurerArticle, enregistrerProposition } from './lib/persist-etat-affaire.mjs';
import { prevenirUneFois, esc } from './lib/prevenir.mjs';
import { ecartsFicheEnAvance, etapesPreuve, citationLitterale, liensDeListe, articleRecevable, construireProposition, dejaTraite } from './lib/pont-etat.mjs';

const A = process.argv.slice(2);
const ECRIRE = A.includes('--ecrire');
const SEUL = A.includes('--case') ? A[A.indexOf('--case') + 1] : null;
if (SEUL && !/^(?:FR-\d{4}-\d{4}|POC-\d{2}|PARIS-\d{3})$/.test(SEUL)) { console.error('--case : identifiant d’affaire attendu'); process.exit(1); }

const { sql } = connecter();
const publiques = JSON.parse(readFileSync(new URL('../data/cases.json', import.meta.url), 'utf8')).cases.map((c) => c.case_id).filter((id) => !SEUL || id === SEUL);
// La carte de RÉFÉRENCE est l'état en base (c'est lui que la proposition fait évoluer et que telegram-v0 compare) ; seules les affaires publiques sont examinées.
const lignes = publiques.length ? await sql`select case_id, statut_judiciaire::text st, etablissement from cases where case_id = any(${publiques}) and publication_status = 'publiée'` : [];
const cartes = new Map(lignes.map((l) => [l.case_id, l.st]));
const etab = new Map(lignes.map((l) => [l.case_id, l.etablissement]));
const publie = new Map(publiques.map((id) => [id, dossierFiche(id)]).filter(([, d]) => d));
const holds = new Set([...holdsPour('fiche'), ...holdsPour('carte'), ...holdsPour('etat')]);
const { ponts, alertes } = ecartsFicheEnAvance({ cartes, publie, holds });
console.log(`pont fiche → carte : ${publie.size} fiche(s) servie(s) · ${ponts.length} en avance sur la carte · ${alertes.length} écart(s) à arbitrer`);

const alerter = async (id, resultat, texte) => {
  console.log(`  ⚠ ${id} : ${resultat}`);
  if (ECRIRE) await prevenirUneFois(sql, { cle: `pont-etat:${id}:${resultat}`, resultat: 'pont_etat', texte });
};
for (const a of alertes) {
  await alerter(a.case_id, a.motif, `⚠️ <b>Fiche et carte en désaccord</b> — ${a.case_id}\nFiche approuvée : « ${esc(a.fiche)} » · carte : « ${esc(a.carte)} ».\n`
    + (a.motif === 'FINALITE_NON_PROPOSABLE' ? 'Le caractère définitif n’est pas une information de presse : aucune proposition automatique, décision éditoriale requise.'
      : a.motif === 'CONTRADICTION_MEME_RANG' ? 'Même rang, issues différentes : contradiction à trancher (aucune proposition automatique).'
        : 'État non proposable automatiquement : à traiter par une correction de données.'));
}

const cacheHtml = new Map();
async function html(url) {
  if (cacheHtml.has(url)) return cacheHtml.get(url);
  let h = '';
  try { const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(25000) }); if (r.ok) h = await r.text(); } catch { /* page illisible : aucun lien */ }
  cacheHtml.set(url, h);
  return h;
}

/** Première preuve recevable : article publié au plus tôt le jour de l'étape, phrase littérale qui établit l'état pour CETTE affaire. */
async function trouverPreuve(p) {
  const essais = [];
  for (const { etape, urls } of etapesPreuve(p.d, p.vers)) {
    const aLire = [...urls];
    for (let i = 0; i < aLire.length && i < 8; i++) {
      const page = await lirePage(aLire[i], null);
      if (page.ok && !page.publie_le) {   // page de liste (rubrique) : on suit ses articles, jamais on ne la cite
        for (const u of liensDeListe(await html(aLire[i]), aLire[i], p.vers)) if (!aLire.includes(u)) aLire.push(u);
        essais.push('page de liste'); continue;
      }
      if (!articleRecevable(page, etape)) { essais.push(page.ok ? 'article antérieur à l’étape' : 'illisible'); continue; }
      const citation = citationLitterale(page.corps, { vers: p.vers, etape, etablissement: etab.get(p.case_id) });
      if (!citation) { essais.push('aucune phrase littérale'); continue; }
      const url = page.url || aLire[i];
      const media = [etape.source, ...(etape.sources_complementaires || [])].find((s) => s?.url && url.startsWith(s.url))?.media ?? etape.source?.media ?? null;
      return { etape, citation, article: { article_id: 'ART-' + fingerprint(url).slice(0, 10), media, publication_date: String(page.publie_le).slice(0, 10), url, content_fingerprint: fingerprint(page.corps) } };
    }
  }
  return { essais };
}

let ecrites = 0;
for (const p of ponts) {
  const props = await sql`select statut_propose::text statut_propose, decision::text decision, (payload ? 'ecartee') ecartee from state_proposals where case_id = ${p.case_id} and statut_propose is not null`;
  const deja = dejaTraite(props, p.vers);
  if (deja === 'EN_COURS') { console.log(`  · ${p.case_id} : « ${p.carte} » → « ${p.vers} » déjà proposé ou accepté — rien à refaire`); continue; }
  if (deja === 'REFUSE') {
    await alerter(p.case_id, 'REFUSE', `⚠️ <b>Fiche et carte en désaccord</b> — ${p.case_id}\nLa fiche approuvée affiche « ${esc(p.vers)} », la carte « ${esc(p.carte)} », et la transition a été refusée ou mise en revue : la fiche publique contredit la carte. Décision éditoriale requise (corriger la fiche ou la carte).`);
    continue;
  }
  const r = await trouverPreuve(p);
  if (!r.citation) {
    await alerter(p.case_id, 'SANS_PREUVE', `⚠️ <b>Carte en retard sur la fiche</b> — ${p.case_id}\nFiche approuvée : « ${esc(p.vers)} » · carte : « ${esc(p.carte)} ».\nAucune citation littérale recevable trouvée dans les sources de l’étape (${esc([...new Set(r.essais)].join(', ') || 'aucune étape datée')}) : la transition ne peut pas être proposée automatiquement — correction de données requise.`);
    continue;
  }
  const prop = construireProposition({ case_id: p.case_id, carte: p.carte, vers: p.vers, etape: r.etape, article: r.article, citation: r.citation });
  console.log(`  ✓ ${p.case_id} : « ${p.carte} » → « ${p.vers} » · étape du ${r.etape.date ?? '?'} · article du ${r.article.publication_date} (${r.article.article_id})`);
  if (!ECRIRE) continue;
  await assurerArticle(sql, r.article);
  const e = await enregistrerProposition(sql, prop);
  if (e.deja_presente) { console.log(`    déjà présente (${String(e.proposal_id).slice(0, 8)})`); continue; }
  ecrites++;
  // Envoi IMMÉDIAT avec boutons (mêmes contrôles que le notifier : fait inédit, contrat applicable, preuve qui établit l'état) — pas d'attente du prochain cycle.
  try {
    const out = execFileSync(process.execPath, [fileURLToPath(new URL('./telegram-v0.mjs', import.meta.url)), 'envoyer-decision', String(e.proposal_id).slice(0, 8)], { encoding: 'utf8' });
    console.log(`    ${out.trim().split('\n').pop()}`);
  } catch (err) {
    const motif = String(err.stderr || err.message).trim().split('\n').pop().slice(0, 160);
    if (/^Telegram /.test(motif)) console.log(`    envoi immédiat impossible (réseau) — le notifier du prochain cycle la reprendra`);
    else await alerter(p.case_id, 'NON_ENVOYEE', `⚠️ <b>Carte en retard sur la fiche</b> — ${p.case_id}\nLa proposition « ${esc(p.carte)} » → « ${esc(p.vers)} » a été écrite mais refusée à l’envoi : ${esc(motif)}. Correction de données requise.`);
  }
}
console.log(`pont fiche → carte : ${ecrites} proposition(s) écrite(s)${ECRIRE ? '' : ' (PLAN : rien écrit)'}`);
process.exit(0);
