// =====================================================================
// scripts/rejeu-social.mjs — REJEU HORS LIGNE de la composition sociale (mandat du 10/12/2026, recette « avant / après », niveau A).
//
// NIVEAU A — capacité intrinsèque de composition. Chaque matière est composée à une horloge COHÉRENTE avec elle (lendemain de la publication de sa source) :
// la fraîcheur opérationnelle est neutralisée PAR L'HORLOGE, jamais par une exception ; T0, approbations, page servie et doublons (contrôles opérationnels,
// evaluerCandidat) ne sont pas joués ici. Tous les contrôles éditoriaux et documentaires de la composition le sont (gardes, réserves, verifierPost, visuel).
// Le niveau B (éligibilité opérationnelle réelle) est le passage `sny-diffusion → plan` : il lit Neon, n'écrit rien, n'envoie rien.
//
// Corpus reconstitué depuis le dépôt (data/cases.json, data/evenements.json, dossiers approuvés) :
//   new_case         chaque affaire publiée dotée d'une fiche approuvée ;
//   case_update      chaque événement validé qui change le statut judiciaire ;
//   acte             chaque événement validé SANS changement de statut que la règle maîtresse du 03/12 reconnaît (typeEtapeRelayee) — forme des actes Maintenance ;
//   fiche_evolution  chaque étape du dossier approuvé relayable (audience, appel, renvoi, détention / liberté) — forme des étapes ajoutées par une mise à jour de fiche ;
//   fiche_temoignage chaque parole de parent du dossier approuvé.
// Les deux dernières sont REPRÉSENTATIVES (étapes et paroles du dossier courant) : en production, seules celles AJOUTÉES par une mise à jour approuvée sont candidates.
//
// Usage : node scripts/rejeu-social.mjs [--code <racine>] [--json <fichier>]
//   --code : racine d'un autre arbre (extraction de origin/main) — les DONNÉES sont toujours celles de ce dépôt, seul le code change.
// Aucun accès Neon, aucun réseau, aucun Telegram, aucun Buffer. Sortie publique : identifiants d'affaire, états, motifs abrégés — aucun texte de post.
// =====================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const DONNEES = fileURLToPath(new URL('../', import.meta.url));
const CODE = resolve(arg('--code', DONNEES));
const imp = (p) => import(pathToFileURL(join(CODE, p)).href);
const lire = (f) => JSON.parse(readFileSync(join(DONNEES, f), 'utf8'));

const { dossierFiche } = await imp('scripts/lib/fiche-page.mjs');
const rs = await imp('scripts/lib/relais-social.mjs');
const ri = await imp('scripts/lib/relais-instagram.mjs');
const { typeEtapeRelayee } = await import(pathToFileURL(join(DONNEES, 'scripts/lib/social-editorial.mjs')).href); // corpus : définition courante, identique pour les deux codes
const wording = await import(pathToFileURL(join(CODE, 'web/src/lib/etat-wording.ts')).href);
const motifsPublics = rs.motifsPublics ?? ((m) => String(m).slice(0, 220));

const cases = lire('data/cases.json').cases;
const ev = lire('data/evenements.json');
const base = { cases: new Map(cases.map((c) => [c.case_id, c])), ev, evocations: lire('data/evocations-paroles.json').evocations ?? [], redirections: lire('data/redirections-affaires.json').redirections ?? {},
  wording, dossierFiche, site: 'https://sousnosyeux.org', exceptionsFraicheur: [] };
const lendemain = (d) => { const x = d ? new Date(`${String(d).slice(0, 10)}T12:00:00Z`) : null; return x && !Number.isNaN(x.getTime()) ? new Date(x.getTime() + 864e5) : new Date('2026-12-10T12:00:00Z'); };

const matieres = [];
for (const c of cases) {
  if (c.publication_status && c.publication_status !== 'publiée') continue;
  const fiche = ev.fiches_approuvees?.[c.case_id];
  const srcs = [...(c.etat?.sources || []), ...(c.sources || [])].map((s) => s.publie_le).filter(Boolean).sort();
  if (fiche) matieres.push({ typo: 'new_case', c: { type: 'new_case', case_id: c.case_id }, date: c.etat?.sources?.[0]?.publie_le ?? srcs[srcs.length - 1] });
  const evts = (ev.affaires?.[c.case_id] || []).slice().sort((a, b) => String(a.date ?? '').localeCompare(String(b.date ?? '')));
  let prec = null;
  for (const x of evts) {
    if (x.statut && prec && prec !== x.statut) matieres.push({ typo: 'case_update', c: { type: 'case_update', case_id: c.case_id, event_id: x.event_id, statut_avant: prec, statut_apres: x.statut }, date: x.source?.publie_le ?? x.date });
    else if (!x.statut || x.statut === prec) {
      const t = typeEtapeRelayee({ type: ['appel', 'renvoi', 'audience'].includes(x.type) ? x.type : null, texte: x.libelle });
      if (t) matieres.push({ typo: 'acte', c: { type: 'case_update', sous_type: 'acte', case_id: c.case_id, event_id: x.event_id, statut_avant: prec ?? c.statut_judiciaire ?? null, statut_apres: `acte-${String(x.event_id).slice(0, 8)}`, type_relais: t }, date: x.source?.publie_le ?? x.date });
    }
    if (x.statut) prec = x.statut;
  }
  if (!fiche) continue;
  const d = dossierFiche(c.case_id)?.d;
  const h8 = String(fiche.hash).slice(0, 8);
  for (const [k, e] of (d?.deroule || []).entries()) {
    const t = typeEtapeRelayee(e);
    if (t) matieres.push({ typo: 'fiche_evolution', c: { type: 'case_update', sous_type: 'fiche_evolution', case_id: c.case_id, statut_avant: null, statut_apres: `etape-${h8}-${k}`, event_id: `fiche:${h8}:etape${k}`, fiche_hash: fiche.hash, etape: { ...e, media: e.source?.media ?? null, url: e.source?.url ?? null, publie_le: e.source?.publie_le ?? null, ...(t === e.type ? {} : { type_relais: t }) } }, date: e.source?.publie_le ?? e.date });
  }
  for (const [i, r] of [...(d?.reactions || []), ...(d?.paroles || [])].entries()) {
    if (/d’enfant concerné/.test(r.acteur || '')) matieres.push({ typo: 'fiche_temoignage', c: { type: 'case_update', sous_type: 'fiche_temoignage', case_id: c.case_id, statut_avant: null, statut_apres: `parole-${h8}-${i}`, event_id: `fiche:${h8}:parole${i}`, fiche_hash: fiche.hash, reaction: i, parole: { acteur: r.acteur ?? null, citations: r.citations ?? null, paraphrase: r.paraphrase ?? null } }, date: r.date });
  }
}

const court = (m) => motifsPublics(String(m)).replace(/\d+/g, 'N').slice(0, 90);
const lignes = [];
for (const { typo, c, date } of matieres) {
  let ref = date;
  try { ref = rs.composerEvenement(c, { ...base, now: new Date('2026-12-10T12:00:00Z') }).pilote?.sourcePrincipale?.publie_le ?? date; } catch { /* matière non prise en charge : date connue */ }
  const compo = { ...base, now: lendemain(ref) };
  const l = { cle: `${typo}:${c.case_id}:${c.statut_apres ?? ''}`, case_id: c.case_id, typo, horloge: compo.now.toISOString().slice(0, 10), canaux: {} };
  try {
    const comp = rs.composerEvenement(c, compo);
    for (const k of ['x', 'facebook']) l.canaux[k] = comp.canaux[k]?.ok ? { ok: true } : { ok: false, motif: court((comp.canaux[k]?.motifs || ['composition impossible'])[0]) };
  } catch (e) { l.canaux.x = l.canaux.facebook = { ok: false, motif: `non pris en charge : ${court(e.message)}` }; }
  try { const ig = ri.composerInstagram(c, compo); l.canaux.instagram = ig.ok ? { ok: true } : { ok: false, motif: court(ig.motifs[0]) }; } catch (e) { l.canaux.instagram = { ok: false, motif: `non pris en charge : ${court(e.message)}` }; }
  try { const v = ri.specPartagee ? ri.specPartagee(c, compo) : ri.composerInstagram(c, compo); l.canaux.visuel = v.ok ? { ok: true } : { ok: false, motif: court(v.motifs[0]) }; } catch (e) { l.canaux.visuel = { ok: false, motif: `non pris en charge : ${court(e.message)}` }; }
  // X / Facebook partent avec le visuel commun : publiable = composé ET visuel disponible.
  for (const k of ['x', 'facebook']) if (l.canaux[k].ok && !l.canaux.visuel.ok) l.canaux[k] = { ok: false, motif: `visuel : ${l.canaux.visuel.motif}` };
  lignes.push(l);
}

// Agrégats : par typologie × réseau, dénominateur explicite ; motifs de rejet par réseau (premier motif, nombres masqués).
const RESEAUX = ['x', 'facebook', 'instagram'];
const parTypo = {};
for (const l of lignes) {
  const t = (parTypo[l.typo] ??= { matieres: 0, ...Object.fromEntries(RESEAUX.map((k) => [k, 0])), au_moins_un: 0 });
  t.matieres++; for (const k of RESEAUX) if (l.canaux[k].ok) t[k]++;
  if (RESEAUX.some((k) => l.canaux[k].ok)) t.au_moins_un++;
}
const motifs = Object.fromEntries(RESEAUX.map((k) => { const m = {}; for (const l of lignes) if (!l.canaux[k].ok) m[l.canaux[k].motif] = (m[l.canaux[k].motif] ?? 0) + 1; return [k, Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 12))]; }));
const sortie = { horloge: 'lendemain de la source principale retenue par le composeur (sinon de la date de la matière)', code: CODE === resolve(DONNEES) ? 'dépôt courant' : CODE, niveau: 'A — capacité de composition (horloge = lendemain de la source ; T0 et contrôles opérationnels non joués)', matieres: lignes.length, par_typologie: parTypo, motifs_rejet: motifs, lignes };
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify(sortie, null, 1));
console.log(`rejeu A (${sortie.code}) : ${sortie.matieres} matière(s)`);
for (const [t, v] of Object.entries(parTypo)) console.log(`  ${t.padEnd(17)} ${String(v.matieres).padStart(3)} · X ${v.x}/${v.matieres} · Facebook ${v.facebook}/${v.matieres} · Instagram ${v.instagram}/${v.matieres} · ≥ 1 réseau ${v.au_moins_un}/${v.matieres}`);
