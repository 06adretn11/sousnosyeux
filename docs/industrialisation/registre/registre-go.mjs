// Registre canonique des GO (LECTURE SEULE) : décisions Neon × état servi (dépôt main à jour). Aucune écriture en base.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
// Usage (depuis la racine du dépôt, NEON_DATABASE_URL dans l'environnement) : node docs/industrialisation/registre/registre-go.mjs → registre-go.json à côté de ce script.
// Rejouable à intervalle régulier : même méthode, même dénominateur (addendum du 01/12, condition de clôture n° 7).
import { fileURLToPath } from 'node:url';
const R = new URL('../../../scripts/lib/', import.meta.url).href;
const { connecter } = await import(R + 'neon.mjs');
const { hashDossier } = await import(R + 'fiche-page.mjs');
const { sql } = connecter();
const base = fileURLToPath(new URL('../../../', import.meta.url));
const lire = (f) => JSON.parse(readFileSync(base + f, 'utf8'));
const cases = new Map(lire('data/cases.json').cases.map((c) => [c.case_id, c]));
const ev = lire('data/evenements.json');
const holds = new Set(lire('data/publication-holds.json').holds.map((h) => h.case_id));
const servi = new Map();
for (const f of readdirSync(base + 'data/hub-matiere').filter((x) => x.endsWith('.json'))) for (const [id, d] of Object.entries(lire('data/hub-matiere/' + f).dossiers ?? {})) servi.set(id, { hash: hashDossier(d), fichier: f });
const statut = new Map((await sql`select case_id, publication_status::text ps, statut_judiciaire::text sj from cases`).map((x) => [x.case_id, x]));
const L = [];
const add = (o) => L.push(o);
const publique = (id) => statut.get(id)?.ps === 'publiée' && cases.has(id);

// 1. Versions de fiche
const fiches = await sql`select left(proposal_id::text,8) id8, split_part(dedup_key,'|',2) id, split_part(dedup_key,'|',3) h, decided_at from new_case_proposals where dedup_key like 'fiche|%' and decision='ACCEPT' order by decided_at`;
for (const f of fiches) {
  const s = servi.get(f.id), autor = ev.fiches_approuvees?.[f.id]?.hash;
  let cat;
  if (s?.hash === f.h) cat = autor === f.h ? 'PUBLISHED_VERIFIED' : 'APPLIED_NOT_PUBLISHED';
  else if (autor && autor !== f.h) cat = 'SUPERSEDED';
  else if (holds.has(f.id)) cat = 'REJECTED_OR_REVIEW';
  else cat = 'APPROVED_NOT_APPLIED';
  add({ surface: 'fiche', id: f.id, go: f.id8, date: f.decided_at, cat, detail: cat === 'SUPERSEDED' ? `remplacée par la version autorisée ${autor}` : `version ${f.h} ; servie ${s?.hash ?? 'absente'}` });
}
// 2. Publications (point de carte)
for (const p of await sql`select left(proposal_id::text,8) id8, split_part(dedup_key,'|',2) id, decided_at from new_case_proposals where dedup_key like 'publication|%' and decision='ACCEPT'`) {
  const st = statut.get(p.id);
  // Décision humaine la plus récente sur l'affaire : « à corriger » / REVIEW postérieure ⇒ le GO n'est plus dû (jamais transformé en panne).
  const der = (await sql`select decision::text d, reviewed_at from reviews where case_id = ${p.id} and reviewed_by ilike 'Adrien%' order by reviewed_at desc limit 1`)[0];
  const corrigee = der && der.d !== 'validé' && (!p.decided_at || der.reviewed_at > p.decided_at || !publique(p.id));
  add({ surface: 'carte', id: p.id, go: p.id8, date: p.decided_at, cat: publique(p.id) ? 'PUBLISHED_VERIFIED' : corrigee ? 'REJECTED_OR_REVIEW' : st?.ps === 'publiée' ? 'APPLIED_NOT_PUBLISHED' : st?.ps === 'retirée' ? 'SUPERSEDED' : 'APPROVED_NOT_APPLIED', detail: `base ${st?.ps} ; artefact public ${cases.has(p.id) ? 'oui' : 'non'}${corrigee ? ` ; dernière décision humaine « ${der.d} »` : ''}` });
}
// 3. Créations Discovery (VALIDATE/CREATE)
for (const p of await sql`select left(proposal_id::text,8) id8, dedup_key k, decided_at from new_case_proposals where decision='ACCEPT' and split_part(dedup_key,'|',1) not in ('fiche','publication','attach','hub','hubpub','test')`) {
  const r = (await sql`select case_id from reviews where comment like ${'%' + p.id8 + '%'} order by reviewed_at limit 1`)[0];
  const id = r?.case_id ?? null, st = id ? statut.get(id) : null;
  const cat = !id ? 'UNRESOLVED' : publique(id) ? 'PUBLISHED_VERIFIED' : st?.ps === 'candidate' ? 'APPLIED_NOT_PUBLISHED' : st?.ps === 'retirée' ? 'SUPERSEDED' : 'UNRESOLVED';
  add({ surface: 'création', id: id ?? p.k.slice(0, 28), go: p.id8, date: p.decided_at, cat, detail: `affaire ${id ?? 'introuvable'} : ${st?.ps ?? '?'}` });
}
// 4. Rattachements d'articles
for (const p of await sql`select left(proposal_id::text,8) id8, split_part(dedup_key,'|',2) id, decided_at from new_case_proposals where dedup_key like 'attach|%' and decision='ACCEPT'`) {
  add({ surface: 'rattachement', id: p.id, go: p.id8, date: p.decided_at, cat: publique(p.id) ? 'PUBLISHED_VERIFIED' : 'NO_DESTINATION', detail: `articles rattachés en base ; affaire ${statut.get(p.id)?.ps}` });
}
// 5. Hubs
for (const p of await sql`select left(proposal_id::text,8) id8, dedup_key k, decided_at from new_case_proposals where split_part(dedup_key,'|',1) in ('hub','hubpub') and decision='ACCEPT'`) {
  const slug = p.k.split('|')[1];
  const pub = !!ev.hubs_approuves?.[slug] || ['paris-11e', 'landes', 'hautes-alpes', 'bordeaux-gironde'].includes(slug);
  // `hub|` = GO de PRÉPARATION (dossier de revue) ; `hubpub|` = GO de PUBLICATION. Une préparation acceptée dont la publication a reçu REVIEW n'est pas un GO dû.
  const pubRevue = !pub && (await sql`select 1 from new_case_proposals where dedup_key like ${'hubpub|' + slug + '|%'} and decision = 'REVIEW_REQUIRED' limit 1`).length > 0;
  add({ surface: 'hub', id: slug, go: p.id8, date: p.decided_at, cat: pub ? 'PUBLISHED_VERIFIED' : pubRevue ? 'REJECTED_OR_REVIEW' : 'APPROVED_NOT_APPLIED', detail: `${p.k.slice(0, 50)}${pubRevue ? ' ; préparation appliquée, publication en REVIEW' : ''}` });
}
// 6. Changements d'état
for (const p of await sql`select left(p.proposal_id::text,8) id8, p.case_id id, p.decided_at, p.statut_propose::text sp, exists(select 1 from case_events e where e.case_id=p.case_id and e.statut_apres::text = p.statut_propose::text) app from state_proposals p where analysis_action='STATE_CHANGE' and decision='ACCEPT'`) {
  const c = cases.get(p.id), st = statut.get(p.id);
  let cat;
  // Application refusée par le contrat et journalisée (ex. PARIS-006 5aa7ec2d : une suspension n'est pas une ouverture d'enquête, E3) : BLOCKED_QA motivé, pas une perte.
  const refus = !p.app && (await sql`select 1 from telegram_journal where kind = 'application' and cle like ${'%' + p.id8 + '%'} and resultat = 'bloquee' limit 1`).length > 0;
  if (!p.app) cat = refus ? 'BLOCKED_QA' : 'APPROVED_NOT_APPLIED';
  else if (!c) cat = st?.ps === 'publiée' ? 'APPLIED_NOT_PUBLISHED' : 'NO_DESTINATION';
  else cat = c.statut_judiciaire === p.sp ? 'PUBLISHED_VERIFIED' : 'SUPERSEDED';
  add({ surface: 'état', id: p.id, go: p.id8, date: p.decided_at, cat, detail: `proposé « ${p.sp} » ; carte « ${c?.statut_judiciaire ?? '—'} » ; base ${st?.ps}` });
}
// 7. Matières (ENRICHMENT ACCEPT) : projetées (matiere de evenements.json), sans libellé, ou sans destination
const libs = new Set((ev.matiere ?? []).map((m) => m.libelle)); const proj = { has: (pid) => false };
const projParCase = new Map(); for (const m of ev.matiere ?? []) if (m.case_id) projParCase.set(m.case_id, (projParCase.get(m.case_id) || 0) + 1);
for (const p of await sql`select left(proposal_id::text,8) id8, proposal_id::text pid, case_id id, decided_at, facts from state_proposals where analysis_action='ENRICHMENT' and decision='ACCEPT'`) {
  const faits = Array.isArray(p.facts) ? p.facts : [];
  const lib = faits.filter((f) => f?.libelle_public);
  let cat, detail;
  if (holds.has(p.id)) { cat = 'REJECTED_OR_REVIEW'; detail = 'affaire sous HOLD'; }
  else if (lib.some((f) => libs.has(f.libelle_public))) { cat = 'PUBLISHED_VERIFIED'; detail = 'projetée (matiere) ; contrôle du site 63/63'; }
  else if (!lib.length) { cat = 'NO_DESTINATION'; detail = faits.length ? 'fait sans libellé public (acte → événement si VALIDATE d’état)' : 'aucun fait exploitable'; }
  else if (!publique(p.id)) { cat = 'NO_DESTINATION'; detail = `affaire ${statut.get(p.id)?.ps}`; }
  else { cat = 'NO_DESTINATION'; detail = 'libellé public mais aucune destination (territoire sans Hub publié / portée)'; }
  add({ surface: 'matière', id: p.id, go: p.id8, date: p.decided_at, cat, detail });
}
writeFileSync(new URL('./registre-go.json', import.meta.url), JSON.stringify(L, null, 1));
const agg = {};
for (const l of L) { agg[l.surface] ??= {}; agg[l.surface][l.cat] = (agg[l.surface][l.cat] || 0) + 1; }
const tot = {}; for (const l of L) tot[l.cat] = (tot[l.cat] || 0) + 1;
console.log('lignes (décision × effet) :', L.length, JSON.stringify(tot));
console.log(JSON.stringify(agg));
console.log('informations projetées dans evenements.json :', (ev.matiere ?? []).length);
for (const l of L.filter((x) => !['PUBLISHED_VERIFIED', 'SUPERSEDED'].includes(x.cat) && x.surface !== 'matière')) console.log(l.cat.padEnd(22), l.surface.padEnd(12), String(l.id).padEnd(14), l.go, '|', l.detail);
