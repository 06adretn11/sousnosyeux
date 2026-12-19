#!/usr/bin/env node
// =====================================================================
// scripts/appliquer-editorial.mjs — suite d'un VALIDATE sur une proposition éditoriale (sny-clics, après la projection, avant la QA).
//
//   node scripts/appliquer-editorial.mjs            # dit ce qui serait fait, n'écrit rien
//   node scripts/appliquer-editorial.mjs --ecrire   # écrit les fichiers et clôt ce qui est déjà sur main
//
// dossier_maj (ACCEPT) : ajoute LE passage approuvé, et lui seul, à data/hub-matiere/<slug>.json (dossier_editorial.reponses) ; la chaîne existante fait le reste
//   (QA → commit/push par publier-projection.sh → build Cloudflare → verifier-site --dossiers → « Publié et vérifié »). Clos (applied_at) au passage suivant,
//   quand le passage est lu sur main : preuve, pas promesse. Double clic, rejeu, deux GO concurrents : le passage n'est jamais ajouté deux fois.
// opportunite (ACCEPT) : rédige le BROUILLON (docs/editorial/brouillons/<sujet>-<empreinte>.md), déposé sur main par la même étape ; annoncé avec son lien
//   au passage suivant, une fois lu sur main. Aucune route, aucun post, aucun sitemap.
// Sorties GitHub : change=true|false, dossiers=<slugs>.
// =====================================================================
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from 'node:fs';
import { connecter } from './lib/neon.mjs';
import { appliquerPassage, passagePresent } from './lib/instruction-dossier.mjs';
import { redigerBrouillon } from './lib/opportunites.mjs';
import { prevenirUneFois, esc } from './lib/prevenir.mjs';

const ECRIRE = process.argv.includes('--ecrire');
const DEPOT = process.env.GITHUB_REPOSITORY || '06adretn11/sousnosyeux';
const { sql } = connecter();
const dues = await sql`select proposal_id::text pid, payload, decided_at::text decided_at from new_case_proposals
                        where decision = 'ACCEPT' and applied_at is null and (payload ? 'dossier_maj' or payload ? 'opportunite') order by decided_at, proposal_id`;
const fichier = (slug) => new URL(`../data/hub-matiere/${slug}.json`, import.meta.url);
const clore = (pid, note) => sql`update new_case_proposals set applied_at = now(), decision_comment = left(coalesce(decision_comment, '') || ${note}, 500) where proposal_id = ${pid}::uuid and applied_at is null`;
const modifies = new Set();
let ecrits = 0;
for (const r of dues) {
  const id8 = r.pid.slice(0, 8);
  if (r.payload.dossier_maj) {
    const x = r.payload.dossier_maj;
    const m = JSON.parse(readFileSync(fichier(x.slug), 'utf8'));
    const de = m.dossier_editorial;
    if (de?.statut !== 'publie') { console.log(`· ${id8} : dossier ${x.slug} non publié — rien écrit (décision conservée)`); continue; }
    // Déjà sur main (écrit par un passage précédent, ou un GO concurrent identique) : clôture, aucune seconde écriture.
    if (passagePresent(de, x.item) && !modifies.has(x.slug)) { console.log(`· ${id8} : passage déjà sur main — clos`); if (ECRIRE) await clore(r.pid, ' · passage du dossier publié'); continue; }
    const ap = appliquerPassage(de, x);
    if (!ap.de) {
      console.log(`· ${id8} : NON incorporé — ${ap.motif}`);
      if (ECRIRE) await prevenirUneFois(sql, { cle: `dossier-maj-bloque:${id8}`, resultat: 'bloquee', texte: `⚠️ <b>Passage validé mais NON incorporé</b> — dossier « ${esc(x.titre)} » (${id8})\nMotif : ${esc(ap.motif)}.\nLe dossier en ligne est inchangé ; ta validation est conservée. La section a été modifiée depuis la proposition : le passage est à replacer (revue ciblée), sans nouveau GO sur son contenu.` });
      continue;
    }
    if (ap.deja) continue;
    console.log(`· ${id8} : ${ECRIRE ? 'ajouté' : 'ajouterait'} à « ${x.section.titre} » (${x.slug}, empreinte ${x.hash})`);
    if (ECRIRE) { m.dossier_editorial = ap.de; writeFileSync(fichier(x.slug), JSON.stringify(m, null, 2) + '\n', 'utf8'); }
    modifies.add(x.slug); ecrits++;
  } else {
    const c = r.payload.opportunite;
    const b = redigerBrouillon(c, { valide_le: String(r.decided_at).slice(0, 10), proposition: id8 });
    const url = new URL(`../${b.chemin}`, import.meta.url);
    if (existsSync(url)) {
      // Déposé par un passage précédent (le checkout est main) : annonce UNE fois avec le lien, puis clôture.
      console.log(`· ${id8} : brouillon sur main — annoncé et clos`);
      if (ECRIRE) {
        await prevenirUneFois(sql, { cle: `brouillon:${c.hash}`, resultat: 'brouillon_pret', texte: `📝 <b>Brouillon d’article prêt</b> — ${esc(c.sujet)}\nhttps://github.com/${DEPOT}/blob/main/${b.chemin}\nEmpreinte du brouillon : ${esc(b.empreinte)}. Rien n’est publié : ni page, ni post, ni sitemap. La publication exigera ton GO sur CE texte ; toute modification exige un nouveau GO.` });
        await clore(r.pid, ' · brouillon déposé');
      }
      continue;
    }
    console.log(`· ${id8} : ${ECRIRE ? 'rédige' : 'rédigerait'} ${b.chemin}`);
    if (ECRIRE) { mkdirSync(new URL('../docs/editorial/brouillons/', import.meta.url), { recursive: true }); writeFileSync(url, b.texte, 'utf8'); }
    ecrits++;
  }
}
console.log(`appliquer-editorial : ${dues.length} décision(s) à suivre · ${ecrits} écriture(s)${ECRIRE ? '' : ' (à blanc)'}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `change=${ECRIRE && ecrits > 0}\ndossiers=${[...modifies].join(',')}\n`);
