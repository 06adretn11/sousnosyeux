// =====================================================================
// scripts/integrer-contributions.mjs — porte dans le dépôt les contributions VALIDÉES par l'éditeur (bouton VALIDATE). Ne publie rien : la fusion de la PR publie.
//
//   node scripts/integrer-contributions.mjs                          # à blanc, décisions lues dans Neon (lecture seule)
//   node scripts/integrer-contributions.mjs --ecrire                 # écrit les fichiers
//   node scripts/integrer-contributions.mjs --fichier p.json --ecrire # propositions lues dans un fichier (recette)
//   node scripts/integrer-contributions.mjs --retirer <id> --motif "source supprimée par son auteur" [--objet page:paris] --ecrire
//
// Fiche, hub, page : data/contributions-editoriales.json. Article : NOUVELLE version de brouillon scellée, qui attend son propre GO par empreinte.
// Aucune écriture en base, aucun envoi, aucun réseau hors la lecture de Neon.
// =====================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RACINE, chargerMagasin, chargerComptes, acces } from './lib/contributions-disque.mjs';
import { ajouterAuMagasin, retirerDuMagasin, insererDansArticle, versionSuivante, defautsMagasin } from './lib/contributions-publiees.mjs';
import { aIntegrer, lectureSeule } from './lib/contributions.mjs';
import { sceller } from './lib/brouillon-article.mjs';
import { comptesManquants } from './lib/comptes-suivis.mjs';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const ECRIRE = process.argv.includes('--ecrire'), jour = new Date().toISOString().slice(0, 10);
let magasin = chargerMagasin(); const brouillons = new Map(); let ko = 0, n = 0;

if (arg('--retirer')) { magasin = retirerDuMagasin(magasin, { id: arg('--retirer'), motif: arg('--motif'), objet: arg('--objet'), le: jour }); n++; console.log('retrait :', arg('--retirer')); }
else {
  let props;
  if (arg('--fichier')) props = JSON.parse(readFileSync(arg('--fichier'), 'utf8'));
  else {
    if (!process.env.NEON_DATABASE_URL) { console.error('NEON_DATABASE_URL absente : rien à lire (utiliser --fichier pour une recette)'); process.exit(2); }
    const { neon } = await import('@neondatabase/serverless'); props = await aIntegrer(lectureSeule(neon(process.env.NEON_DATABASE_URL)));
  }
  const comptes = chargerComptes();
  for (const p of props) {
    const objet = p.destination?.objet ?? '';
    try {
      const m = comptesManquants(p.contenu, comptes); if (m.length) throw new Error('compte non authentifié : ' + m.join(', '));
      if (objet.startsWith('article:')) {
        const slug = objet.slice(8); if (!/^[a-z0-9-]{3,80}$/.test(slug)) throw new Error('article inconnu');
        const a = acces().lire('data/articles-publies.json').find((x) => x.slug === slug); if (!a) throw new Error('article non publié');
        const source = brouillons.get(slug) ?? versionSuivante(readFileSync(join(RACINE, 'docs/editorial/publies', slug, a.empreinte_go + '.md'), 'utf8'), { jour, servie: a.empreinte_go });
        if (p.contenu.sources.every((s) => source.includes(s.url))) { console.log('déjà dans l’article :', p.cle); continue; }
        brouillons.set(slug, sceller(insererDansArticle(source, { section: p.destination.section?.titre, contenu: p.contenu, jour })).texte);
      } else {
        const deja = magasin.contributions.some((c) => c.destinations.some((d) => d.objet === objet && d.version === p.cle && d.statut !== 'a_valider')); if (deja) { console.log('déjà intégrée :', p.cle); continue; }
        magasin = ajouterAuMagasin(magasin, { cle: p.cle, ref: p.ref, contenu: p.contenu, objet, valide_le: p.valide_le ?? jour, doublons: p.doublons ?? [] });
      }
      n++; console.log('intégrée :', p.cle, '→', objet);
    } catch (e) { ko++; console.error('REFUSÉE :', p.cle, '→', objet, ':', e.message); }
  }
}
const defauts = defautsMagasin(magasin); if (defauts.length) { console.error('magasin non conforme :', defauts.join(' ; ')); process.exit(1); }
if (ECRIRE && n) {
  writeFileSync(join(RACINE, 'data/contributions-editoriales.json'), JSON.stringify(magasin, null, 2) + '\n');
  for (const [slug, t] of brouillons) { const f = 'docs/editorial/brouillons/' + slug + '-contributions-' + jour + '.md'; writeFileSync(join(RACINE, f), t); console.log('brouillon scellé :', f, (/^empreinte_brouillon: ([0-9a-f]{16})/m.exec(t) ?? [])[1], '— GO à donner sur cette empreinte'); }
}
console.log((ECRIRE ? 'écrit' : 'à blanc') + ' : ' + n + ' intégrée(s), ' + ko + ' refusée(s)'); process.exit(ko ? 1 : 0);
