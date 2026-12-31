#!/usr/bin/env node
// =====================================================================
// scripts/proposer-opportunites.mjs — OPPORTUNITÉS DE CRÉATION ÉDITORIALE (lib/opportunites.mjs) depuis les signaux transversaux de Muse.
//
//   node scripts/proposer-opportunites.mjs                          # dépôt Muse (SNY_MUSE_INBOX_TOKEN), 7 derniers jours, rapport + aperçu, n'écrit rien
//   node scripts/proposer-opportunites.mjs --muse-dir <dossier>     # rejeu depuis des fichiers AAAA-MM-JJ.md locaux (aucun accès au dépôt)
//   node scripts/proposer-opportunites.mjs --originaux <f.json>     # originaux lus ailleurs { permalien: {url, auteur, publie_le, texte} } (aucun appel Instagram)
//   node scripts/proposer-opportunites.mjs --ecrire                 # file de décision (new_case_proposals, dedup_key unique) ; envoi par notifier-nouvelles
//
// Réutilise : parserFichierMuse / lireDepotMuse / reperer / indexComptes / lecteurOriginalInstagram (muse-inbox.mjs), le registre des acteurs, la file Telegram.
// Aucune carte sans deux acteurs prouvés (identité vérifiée + original lu). Aucune publication, aucune écriture hors de la file de décision.
// =====================================================================
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import * as M from './lib/muse-inbox.mjs';
import { chargerRegistre } from './lib/sources-suivies.mjs';
import { chargerIdentites } from './lib/contributions-disque.mjs';
import * as V from './lib/veille-instagram.mjs';
import { instruireOpportunites, themeDe, THEMES } from './lib/opportunites.mjs';
import { relireSource } from './lib/instruction-neon.mjs';
import { lireDocument } from './lib/fiche-sources.mjs';
import { messageOpportunite } from './lib/discovery-messages.mjs';

const A = process.argv.slice(2);
const val = (k) => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; };
const ECRIRE = A.includes('--ecrire');
const ROOT = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const registreChemin = resolve(ROOT, 'data/associations-watchlist.json');
const comptes = M.indexComptes(chargerRegistre(registreChemin), chargerIdentites());
const fiches = JSON.parse(readFileSync(resolve(ROOT, 'data/cases.json'), 'utf8')).cases;

// 1. Fichiers Muse (lecture seule)
let enregs;
if (val('--muse-dir')) {
  const d = resolve(val('--muse-dir'));
  enregs = readdirSync(d).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).map((f) => ({ chemin: `instagram/${f}`, ...M.parserFichierMuse(readFileSync(resolve(d, f), 'utf8')) }));
} else {
  if (!process.env.SNY_MUSE_INBOX_TOKEN) { console.log('SNY_MUSE_INBOX_TOKEN absent : dépôt Muse non lu (seules les sources officielles des sujets sont relues).'); enregs = []; }
  else {
  const jours = M.joursALire(new Date().toISOString(), 7);
  const lus = await M.lireFichiersMuse({ jours, lire: (j) => M.lireDepotMuse({ jour: j, jeton: process.env.SNY_MUSE_INBOX_TOKEN }), maintenant: new Date().toISOString() });
  enregs = lus.map((e) => ({ chemin: e.chemin, ...(e.texte ? M.parserFichierMuse(e.texte) : { ok: false, motif: e.motif ?? e.resultat }) }));
  }
}
// 2. Signaux transversaux (repérage existant), limités aux sujets suivis
const signaux = [];
for (const e of enregs) {
  if (!e.ok) { console.log(`· ${e.chemin} : ${e.motif}`); continue; }
  for (const p of e.fichier.publications) {
    const rep = M.reperer(p, fiches);
    const destination = rep.destination === 'POSITION_GENERALE' ? 'POSITION_GENERALE' : ['SIGNAL_AFFAIRE_POSSIBLE', 'PISTE_A_QUALIFIER'].includes(rep.destination) ? 'ANNONCE_TRANSVERSALE_A_EXAMINER' : rep.destination;
    if (!themeDe(p.synthese)) continue;
    const a = comptes.get(p.compte_auteur);
    signaux.push({ compte: p.compte_auteur, permalien: p.permalien, publie_le: p.publie_le, synthese: p.synthese, provenance: p.provenance, source_primaire_url: p.source_primaire_url ?? null,
      destination, acteur: a ? { id: a.acteur_id, nom: (a.organisme.alias || [])[0] || a.organisme.nom, identite_verifiee: a.identite_verifiee } : null });
  }
}
// 3. Originaux : seulement pour les comptes d'identité vérifiée (budget et doctrine : un compte non vérifié ne produit jamais de voix)
let lire;
if (val('--originaux')) {
  const o = JSON.parse(readFileSync(resolve(val('--originaux')), 'utf8'));
  lire = async ({ permalien }) => (o[permalien] ? { ok: true, post: o[permalien] } : { ok: false, motif: 'ORIGINAL_INTROUVABLE' });
} else {
  let cfg = null; try { cfg = V.chargerConfigInstagram(registreChemin); } catch { cfg = null; }
  lire = M.lecteurOriginalInstagram({ jeton: process.env.META_GRAPH_TOKEN, cfg, budget: 12, V });
}
for (const s of signaux) {
  if (!s.acteur?.identite_verifiee) { s.original = { ok: false, motif: 'NON_TENTE_IDENTITE' }; continue; }
  const r = await lire({ permalien: s.permalien, compte: s.compte });
  const ok = r.ok && M.permalienCanonique(r.post.url) === M.permalienCanonique(s.permalien) && String(r.post.auteur ?? s.compte).toLowerCase() === s.compte && M.jourParis(r.post.publie_le) === M.jourParis(s.publie_le);
  s.original = ok ? { ok: true, texte: String(r.post.texte ?? r.post.legende ?? '').trim().slice(0, 600) } : { ok: false, motif: r.ok ? 'ORIGINAL_DIVERGENT' : r.motif };
  if (s.original.ok && !s.original.texte) s.original = { ok: false, motif: 'ORIGINAL_SANS_TEXTE' };
}
// 4. Sources officielles des sujets (actualité institutionnelle) : relues, titre exact retrouvé — sinon aucune carte sur cette seule base.
const officielles = new Map();
for (const t of THEMES) for (const o of t.sources_officielles ?? []) {
  // La source déclarée, puis chaque repli avec SON attendu (la phrase qui établit le fait) : la première relue conforme fait foi.
  let lu;
  for (const x of [{ url: o.url, attendu: o.attendu }, ...(o.replis ?? [])]) { lu = await relireSource({ url: x.url, attendu: [x.attendu] }, lireDocument); if (lu.ok) break; }
  officielles.set(o.url, lu);
}
// 5. Instruction
const { cartes, rapport } = instruireOpportunites(signaux, { officielles });
for (const r of rapport) console.log(`· sujet ${r.theme} : ${r.statut} — ${r.acteurs} compte(s), ${r.publications} publication(s), ${r.repartages} repartage(s) · ${r.motif}`);
if (!rapport.length) console.log('aucun signal transversal sur un sujet suivi');
for (const c of cartes) {
  if (!ECRIRE) { console.log('\n[APERÇU — rien envoyé]\n' + messageOpportunite({ opportunite: c })); continue; }
  const { connecter } = await import('./lib/neon.mjs');
  const { sql } = connecter();
  const [ins] = await sql`insert into new_case_proposals (dedup_key, recommendation, attach_case_id, payload)
                          values (${`opportunite:${c.slug}:${c.hash}`}, 'REVIEW', null, ${JSON.stringify({ opportunite: c })}::jsonb) on conflict (dedup_key) do nothing returning proposal_id::text pid`;
  console.log(`· opportunité ${c.slug} : ${ins ? `proposition créée ${ins.pid.slice(0, 8)}` : 'déjà proposée (décision conservée)'} — envoi par notifier-nouvelles`);
}
