// =====================================================================
// scripts/qa/rejeu-doctrine-sociale.mjs — REJEU AVANT / APRÈS de la doctrine sociale du 11/12/2026 (profil S), sans base, sans réseau, sans publication.
//
// Chaque étape relayable (typeEtapeRelayee) de chaque fiche APPROUVÉE du dépôt devient une matière « fiche_evolution », composée par le VRAI composeur
// (composerEvenement + composerInstagram) du code désigné par --code (un autre checkout : l'état d'avant), avec les données de CE checkout.
//   --mode intrinseque     : « now » = lendemain midi de la date de la source de l'étape (isole la composition et la datation du temps qui passe)
//   --mode operationnel    : « now » = --now (défaut 2026-12-11T08:23:36Z, instant du rejeu SOC-NON-DATE de la doctrine)
// Sortie : JSON (une ligne par matière) sur stdout. Comparaison : --comparer avant.json apres.json.
// Usage : node scripts/qa/rejeu-doctrine-sociale.mjs --code <racine> --mode intrinseque > avant.json
// =====================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';

const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
if (process.argv.includes('--comparer')) {
  const [a, b] = process.argv.slice(process.argv.indexOf('--comparer') + 1).map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const cle = (l) => `${l.case_id}|${l.i}`;
  const A = new Map(a.lignes.map((l) => [cle(l), l])), B = new Map(b.lignes.map((l) => [cle(l), l]));
  const compte = (L) => L.reduce((o, l) => ((o[l.resultat] = (o[l.resultat] ?? 0) + 1), o), {});
  const transitions = {};
  for (const k of new Set([...A.keys(), ...B.keys()])) { const t = `${A.get(k)?.resultat ?? '(absente)'} → ${B.get(k)?.resultat ?? '(absente)'}`; transitions[t] = (transitions[t] ?? 0) + 1; }
  const changees = [...new Set([...A.keys(), ...B.keys()])].filter((k) => A.get(k)?.resultat !== B.get(k)?.resultat || A.get(k)?.libelle !== B.get(k)?.libelle)
    .map((k) => ({ cle: k, type: (B.get(k) ?? A.get(k)).type, source: (B.get(k) ?? A.get(k)).source, date: (B.get(k) ?? A.get(k)).date, avant: A.get(k)?.resultat ?? null, apres: B.get(k)?.resultat ?? null, motif_avant: A.get(k)?.motif ?? null, motif_apres: B.get(k)?.motif ?? null, libelle_apres: B.get(k)?.libelle ?? null }));
  console.log(JSON.stringify({ mode: b.mode, now: b.now, avant: { matieres: a.lignes.length, ...compte(a.lignes) }, apres: { matieres: b.lignes.length, ...compte(b.lignes) }, transitions, changees }, null, 1));
  process.exit(0);
}

const ici = fileURLToPath(new URL('../../', import.meta.url));
const code = resolve(arg('--code', ici));
const mode = arg('--mode', 'intrinseque');
const NOW = arg('--now', '2026-12-11T08:23:36Z');
const imp = (f) => import(pathToFileURL(join(code, f)).href);
const { composerEvenement, classerMotifs } = await imp('scripts/lib/relais-social.mjs');
const { composerInstagram } = await imp('scripts/lib/relais-instagram.mjs');
const { typeEtapeRelayee } = await imp('scripts/lib/social-editorial.mjs');
const { dossierFiche } = await imp('scripts/lib/fiche-page.mjs');
const lire = (f) => JSON.parse(readFileSync(join(ici, f), 'utf8'));
const wording = await import(pathToFileURL(join(ici, 'web/src/lib/etat-wording.ts')).href);
const cases = new Map(lire('data/cases.json').cases.map((c) => [c.case_id, c]));
const ev = lire('data/evenements.json');
const redirections = lire('data/redirections-affaires.json').redirections ?? {};

const lignes = [];
for (const id of Object.keys(ev.fiches_approuvees ?? {}).sort()) {
  if (!cases.has(id)) continue;
  const d = dossierFiche(id)?.d;
  if (!d) continue;
  (d.deroule || []).forEach((x, i) => {
    const t = typeEtapeRelayee(x);
    if (!t || !x.source?.url) return;
    const publie = String(x.source.publie_le ?? '').slice(0, 10);
    const now = mode === 'intrinseque' ? new Date(`${publie || '2026-12-11'}T12:00:00Z`) : new Date(NOW);
    if (mode === 'intrinseque') now.setUTCDate(now.getUTCDate() + 1);
    const c = { type: 'case_update', sous_type: 'fiche_evolution', case_id: id, event_id: `rejeu:${i}`, statut_avant: null, statut_apres: `etape-rejeu-${i}`, ps: 'publiee',
      etape: { ...x, ...(t !== x.type ? { type_relais: t } : {}), url: x.source.url, media: x.source.media, publie_le: x.source.publie_le } };
    const compo = { cases, ev, redirections, wording, dossierFiche, site: 'https://sousnosyeux.org', now };
    let comp, ig;
    try { comp = composerEvenement(c, compo); ig = composerInstagram(c, compo); } catch (e) { lignes.push({ case_id: id, i, type: t, source: publie, date: x.date ?? null, resultat: 'erreur', motif: String(e.message).slice(0, 120) }); return; }
    const ok = { x: !!comp.canaux.x?.ok, facebook: !!comp.canaux.facebook?.ok, instagram: !!ig.ok };
    const motifs = [...(comp.canaux.x?.motifs ?? []), ...(comp.canaux.facebook?.motifs ?? []), ...(ig.ok ? [] : ig.motifs ?? [])];
    const resultat = ok.x || ok.facebook || ok.instagram ? `publiable(${Object.keys(ok).filter((k) => ok[k]).join('+')})` : classerMotifs(motifs);
    const motif = resultat.startsWith('publiable') ? null : (motifs.find((m) => /dat|récente|ancien|rappel|nouveauté|relative/.test(m)) ?? motifs[0] ?? null);
    const acc = /^(.*?) — [^:]+ : (.*)$/m.exec(comp.pilote?.facebook?.texte ?? '');
    lignes.push({ case_id: id, i, type: t, source: publie, date: x.date ?? null, resultat, motif: motif ? String(motif).replace(/https?:\/\/\S+/g, '<url>').slice(0, 160) : null, libelle: acc ? acc[2].slice(0, 120) : null, priorite: comp.priorite?.rang ?? null });
  });
}
const sortie = JSON.stringify({ code, mode, now: mode === 'intrinseque' ? 'source + 1 j' : NOW, lignes });
if (arg('--out')) { writeFileSync(resolve(arg('--out')), sortie); console.log(`${lignes.length} matières → ${arg('--out')}`); } else console.log(sortie);
