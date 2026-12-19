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
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync, readdirSync } from 'node:fs';
import { connecter } from './lib/neon.mjs';
import { appliquerPassage, passagePresent } from './lib/instruction-dossier.mjs';
import { redigerBrouillon, empreinteBrouillon } from './lib/opportunites.mjs';
import { controlerBrouillon } from './lib/brouillon-article.mjs';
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
      // Déposé par un passage précédent (le checkout est main) : clôture. L'annonce porte sur le fichier lu (boucle ci-dessous).
      console.log(`· ${id8} : brouillon sur main — clos`);
      if (ECRIRE) await clore(r.pid, ' · brouillon déposé');
      continue;
    }
    console.log(`· ${id8} : ${ECRIRE ? 'rédige' : 'rédigerait'} ${b.chemin}`);
    if (ECRIRE) { mkdirSync(new URL('../docs/editorial/brouillons/', import.meta.url), { recursive: true }); writeFileSync(url, b.texte, 'utf8'); }
    ecrits++;
  }
}
// Brouillons sur main : chaque VERSION (empreinte calculée sur le fichier lu) est annoncée UNE fois, aperçu épinglé au commit lu.
// L'aperçu, l'empreinte et le GO portent sur le même contenu exact. En-tête incohérent (texte modifié sans empreinte) : alerte, aucune annonce « prêt ».
const DOSSIER_BROUILLONS = new URL('../docs/editorial/brouillons/', import.meta.url);
const REF = process.env.GITHUB_SHA || 'main';
for (const nom of existsSync(DOSSIER_BROUILLONS) ? readdirSync(DOSSIER_BROUILLONS).filter((f) => f.endsWith('.md')).sort() : []) {
  const texte = readFileSync(new URL(nom, DOSSIER_BROUILLONS), 'utf8');
  const e = empreinteBrouillon(texte);
  // Contrôles génériques (lib/brouillon-article.mjs) : une ébauche, un gabarit restant, une section en double, une promesse non tenue
  // ou une matrice non couverte ne sont jamais annoncés « prêt » (NO GO du 19/12/2026). L'incohérence d'empreinte a son alerte propre.
  const lireFichier = (p) => { try { return readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'); } catch { return null; } };
  const anomalies = controlerBrouillon(texte, { lireFichier }).filter((a) => a.code !== 'EMPREINTE_DIVERGENTE');
  const apercu = `https://github.com/${DEPOT}/blob/${REF}/docs/editorial/brouillons/${nom}`;
  console.log(`· brouillon ${nom} : empreinte ${e.calculee}${e.coherente ? '' : ` — EN-TÊTE INCOHÉRENT (déclarée ${e.declaree})`}${anomalies.length ? ` — contrôles : ${[...new Set(anomalies.map((a) => a.code))].join(', ')}` : ''}`);
  if (!ECRIRE) continue;
  if (!e.coherente) {
    await prevenirUneFois(sql, { cle: `brouillon-incoherent:${nom}:${e.calculee}`, resultat: 'bloquee', texte: `⚠️ <b>Brouillon à l’empreinte incohérente</b> — ${esc(e.titre)}\nDéclarée ${esc(String(e.declaree))}, calculée ${esc(e.calculee)} : aucun GO possible sur ce fichier tant que l’en-tête n’est pas recalculé.\n${apercu}` });
    continue;
  }
  if (anomalies.length) {
    await prevenirUneFois(sql, { cle: `brouillon-non-relisible:${nom}:${e.calculee}`, resultat: 'bloquee', texte: `⚠️ <b>Brouillon non relisible en l’état</b> — ${esc(e.titre)}\nEmpreinte ${esc(e.calculee)} · contrôles : ${esc([...new Set(anomalies.map((a) => a.code))].join(', '))}. À rédiger ou corriger avant tout GO.\n${apercu}` });
    continue;
  }
  await prevenirUneFois(sql, { cle: `brouillon:${nom}:${e.calculee}`, resultat: 'brouillon_pret', texte: `📝 <b>Brouillon d’article prêt</b> — ${esc(e.titre)}\nAperçu (version exacte) : ${apercu}\nEmpreinte : <b>${esc(e.calculee)}</b>. Rien n’est publié : ni page, ni post, ni sitemap. La publication exigera ton GO sur CETTE empreinte ; toute modification produit une nouvelle empreinte, annoncée à son tour.` });
}
console.log(`appliquer-editorial : ${dues.length} décision(s) à suivre · ${ecrits} écriture(s)${ECRIRE ? '' : ' (à blanc)'}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `change=${ECRIRE && ecrits > 0}\ndossiers=${[...modifies].join(',')}\n`);
