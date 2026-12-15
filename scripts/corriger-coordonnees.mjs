#!/usr/bin/env node
// =====================================================================
// scripts/corriger-coordonnees.mjs — déplace le point de carte d'UNE affaire (publiée ou candidate), sur GO de l'éditeur.
//
//   node scripts/corriger-coordonnees.mjs FR-2026-0153 --adresse "8 square Lamarck 75018 Paris"            # plan, aucune écriture
//   node scripts/corriger-coordonnees.mjs FR-2026-0153 --adresse "…" --ecrire --go "<mot d'Adrien>"
//   node scripts/corriger-coordonnees.mjs FR-2026-0153 --arrondissement "Paris 18e" [--ecrire --go "…"]   # centre de l'arrondissement
//
// publier-affaire.mjs refuse, à raison, d'ÉCRASER des coordonnées : ce script est le seul chemin pour les corriger, et il exige un GO consigné.
// L'adresse est celle de l'ÉTABLISSEMENT (donnée publique) ; le point est celui de l'API Adresse officielle, jamais saisi à la main :
//   · --adresse        : résultat « numéro » ou « rue » de score ≥ 0,8 ⇒ point précis (geocode_source = null) ;
//   · --arrondissement : centre de l'arrondissement (geocoder-commune) ⇒ point approximatif (geocode_source = centroid-arr).
// Écriture rejouable et gardée : la mise à jour ne porte que si les coordonnées en base sont encore celles lues (aucune course).
// Après écriture : `node scripts/project-public.mjs --modifier <case_id>`, QA, push (le site lit data/cases.json).
// =====================================================================
import { connecter } from './lib/neon.mjs';
import { geocoderCommune } from './lib/geocoder-commune.mjs';

const A = process.argv.slice(2);
const id = A.find((a) => /^[A-Z]+-\d{4}-\d{4}$|^POC-\d+$/.test(a));
const val = (n) => (A.includes(n) ? A[A.indexOf(n) + 1] : null);
const ECRIRE = A.includes('--ecrire');
const GO = val('--go');
const ADRESSE = val('--adresse');
const ARR = val('--arrondissement');
if (!id || (!ADRESSE === !ARR)) { console.error('usage : corriger-coordonnees.mjs <case_id> (--adresse "<adresse de l’établissement>" | --arrondissement "Paris 18e") [--ecrire --go "…"]'); process.exit(2); }
if (ADRESSE && ADRESSE.length > 200) { console.error('--adresse trop longue'); process.exit(2); }
if (ECRIRE && !GO) { console.error('--ecrire exige --go "<GO explicite d’Adrien>"'); process.exit(2); }

const SCORE_MIN = 0.8;
const enFrance = (la, ln) => la >= 41 && la <= 52 && ln >= -6 && ln <= 10;

/** Point précis d'une adresse (API Adresse) : null si le résultat n'est pas un numéro / une rue, trop peu sûr, ou hors du département attendu. */
export async function geocoderAdresse(adresse, departement, fetchFn = fetch) {
  const url = 'https://api-adresse.data.gouv.fr/search/?' + new URLSearchParams({ q: adresse, limit: '1' });
  const r = await fetchFn(url, { headers: { 'User-Agent': 'sousnosyeux-geocoder/0.1 (https://github.com/06adretn11/sousnosyeux)' } });
  if (!r.ok) throw new Error(`API Adresse HTTP ${r.status}`);
  const f = (await r.json()).features?.[0];
  const p = f?.properties || {};
  const [lng, lat] = f?.geometry?.coordinates || [];
  if (!f || !['housenumber', 'street'].includes(p.type) || !(p.score >= SCORE_MIN) || !enFrance(lat, lng)) return null;
  if (departement && !String(p.context || '').split(',').map((s) => s.trim().toLowerCase()).includes(String(departement).trim().toLowerCase())) return null;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), source: null, libelle: p.label, type: p.type, score: p.score };
}

const { sql } = connecter();
const [c] = await sql`select case_id, etablissement, commune, departement, publication_status::text ps, lat, lng, geocode_source from cases where case_id = ${id}`;
if (!c) { console.error(`${id} introuvable`); process.exit(1); }

let pt = null;
if (ADRESSE) pt = await geocoderAdresse(ADRESSE, c.departement);
else { const g = await geocoderCommune(ARR, c.departement); pt = g && { ...g, libelle: ARR }; }
console.log(`${id} — ${c.etablissement} (${c.commune}, ${c.departement}) · ${c.ps}`);
console.log(`  AVANT : ${c.lat ?? 'null'},${c.lng ?? 'null'} · ${c.geocode_source ?? 'adresse précise'}`);
if (!pt) { console.error(`\nREFUS — ${ADRESSE ? 'adresse non trouvée avec certitude (numéro ou rue, score ≥ 0,8, bon département)' : 'arrondissement non reconnu dans ce département'} : rien écrit`); process.exit(1); }
console.log(`  APRÈS : ${pt.lat},${pt.lng} · ${pt.source ?? 'adresse précise'} (${pt.libelle}${pt.score ? `, score ${pt.score.toFixed(2)}` : ''})`);
if (Number(c.lat) === pt.lat && Number(c.lng) === pt.lng && (c.geocode_source ?? null) === pt.source) { console.log('\ndéjà à ce point → rien à écrire'); process.exit(0); }
if (!ECRIRE) { console.log('\nplan seulement (aucune écriture)'); process.exit(0); }

const note = `[Coordonnées ${new Date().toISOString().slice(0, 10)}] GO d'Adrien : « ${GO} » · ${c.lat ?? 'null'},${c.lng ?? 'null'} → ${pt.lat},${pt.lng} (${pt.libelle}, API Adresse)`;
const r = await sql`
  with maj as (
    update cases set lat = ${pt.lat}, lng = ${pt.lng}, geocode_source = ${pt.source}
     where case_id = ${id} and lat is not distinct from ${c.lat} and lng is not distinct from ${c.lng}
    returning case_id)
  insert into reviews (case_id, reviewed_by, decision, comment)
  select case_id, 'Adrien (GO coordonnées)', 'validé', ${note} from maj
  returning case_id`;
console.log(r.length ? `\n✅ ${id} : point déplacé (Neon). Reste : project-public --modifier ${id}, QA, push.` : '\nrien écrit (coordonnées modifiées entre-temps : relancer le plan)');
process.exit(0);
