// =====================================================================
// scripts/rejeu-social.mjs — REJEU HORS LIGNE de la composition sociale (mandat du 10/12/2026, « avant / après »).
//
// Recompose, avec les données du dépôt (data/cases.json, data/evenements.json, dossiers approuvés), toutes les matières reconstituables localement :
//   · new_case     : chaque affaire publiée dotée d'une fiche approuvée ;
//   · case_update  : chaque événement validé qui change le statut judiciaire (statut précédent ≠ statut de l'événement).
// Les étapes de mise à jour de fiche et les actes de Maintenance viennent de Neon (port.candidats) : hors de ce rejeu, dit dans la sortie.
// Aucun accès Neon, aucun réseau, aucun Telegram, aucun Buffer : composition PURE (composerEvenement, composerInstagram, specPartagee si présente).
//
// Usage : node scripts/rejeu-social.mjs [--code <racine du code à rejouer>] [--maintenant <ISO>] [--json <fichier>]
//   --code : racine d'un autre arbre (ex. extraction de origin/main) — les DONNÉES restent celles de ce dépôt, seul le code change.
// Sortie publique : identifiants d'affaire, état par canal, motifs abrégés (motifsPublics) — aucun texte de post.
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
const wording = await import(pathToFileURL(join(CODE, 'web/src/lib/etat-wording.ts')).href);
const motifsPublics = rs.motifsPublics ?? ((m) => String(m).slice(0, 220));

const now = new Date(arg('--maintenant', new Date().toISOString()));
const cases = lire('data/cases.json').cases;
const ev = lire('data/evenements.json');
const compo = { cases: new Map(cases.map((c) => [c.case_id, c])), ev, evocations: lire('data/evocations-paroles.json').evocations ?? [], redirections: lire('data/redirections-affaires.json').redirections ?? {},
  wording, dossierFiche, site: 'https://sousnosyeux.org', now, exceptionsFraicheur: [] };

const matieres = [];
for (const c of cases) {
  if (c.publication_status && c.publication_status !== 'publiée') continue;
  if (ev.fiches_approuvees?.[c.case_id]) matieres.push({ type: 'new_case', case_id: c.case_id });
  const evts = (ev.affaires?.[c.case_id] || []).filter((x) => x.statut).sort((a, b) => String(a.date ?? '').localeCompare(String(b.date ?? '')));
  for (const [i, x] of evts.entries()) { const avant = i ? evts[i - 1].statut : null; if (avant && avant !== x.statut) matieres.push({ type: 'case_update', case_id: c.case_id, event_id: x.event_id, statut_avant: avant, statut_apres: x.statut }); }
}

const court = (m) => motifsPublics(String(m)).slice(0, 120);
const lignes = [];
for (const c of matieres) {
  const l = { cle: c.type === 'new_case' ? `new_case:${c.case_id}` : `case_update:${c.case_id}:${c.statut_apres}:${String(c.event_id).slice(0, 8)}`, case_id: c.case_id, type: c.type, canaux: {} };
  try {
    const comp = rs.composerEvenement(c, compo);
    for (const k of ['x', 'facebook']) l.canaux[k] = comp.canaux[k]?.ok ? { ok: true } : { ok: false, motif: court((comp.canaux[k]?.motifs || ['composition impossible'])[0]) };
  } catch (e) { l.canaux.x = l.canaux.facebook = { ok: false, motif: `erreur : ${court(e.message)}` }; }
  try { const ig = ri.composerInstagram(c, compo); l.canaux.instagram = ig.ok ? { ok: true } : { ok: false, motif: court(ig.motifs[0]) }; } catch (e) { l.canaux.instagram = { ok: false, motif: `erreur : ${court(e.message)}` }; }
  // Visuel commun de X / Facebook : avant le 10/12 = composerInstagram ; après = specPartagee.
  try { const v = ri.specPartagee ? ri.specPartagee(c, compo) : ri.composerInstagram(c, compo); l.canaux.visuel = v.ok ? { ok: true } : { ok: false, motif: court(v.motifs[0]) }; } catch (e) { l.canaux.visuel = { ok: false, motif: `erreur : ${court(e.message)}` }; }
  // Éligible : au moins un réseau publiable (X / Facebook exigent aussi le visuel commun). Sinon, classe du motif le plus fort (classement du relais).
  const publiable = (l.canaux.visuel.ok && (l.canaux.x.ok || l.canaux.facebook.ok)) || l.canaux.instagram.ok;
  if (rs.classerMotifs) l.classe = publiable ? 'eligible' : rs.classerMotifs(['x', 'facebook', 'instagram', 'visuel'].filter((k) => !l.canaux[k].ok).map((k) => l.canaux[k].motif));
  lignes.push(l);
}
const sortie = { code: CODE === resolve(DONNEES) ? 'dépôt courant' : CODE, maintenant: now.toISOString(), hors_rejeu: 'étapes de fiche (fiche_evolution / fiche_temoignage) et actes de Maintenance : candidats lus dans Neon', matieres: lignes.length,
  publiables: Object.fromEntries(['x', 'facebook', 'instagram', 'visuel'].map((k) => [k, lignes.filter((l) => l.canaux[k]?.ok).length])), lignes };
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify(sortie, null, 1));
console.log(`rejeu (${sortie.code}) à ${sortie.maintenant} : ${sortie.matieres} matière(s) · publiables X ${sortie.publiables.x} · Facebook ${sortie.publiables.facebook} · Instagram ${sortie.publiables.instagram} · visuel ${sortie.publiables.visuel}`);
