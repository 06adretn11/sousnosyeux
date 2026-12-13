#!/usr/bin/env node
// =====================================================================
// scripts/controle-productions.mjs — ROUTINE DE CONTRÔLE des productions SNY contre les règles de sûreté et éditoriales (04/12/2026, demande d'Adrien)
//
// Ce qui est contrôlé (LECTURE SEULE : rien n'est modifié, rien n'est publié, aucune décision n'est prise) :
//   1. propositions de maintenance en attente (3 derniers jours) : libellés et désignation des locuteurs ;
//   2. propositions et diffusions sociales (3 derniers jours) : textes X, Facebook, Instagram et réserves du visuel ;
//   3. site servi : les fiches publiées (pages en ligne) et les paroles publiées (data/evenements.json).
// Règles :
//   SÛRETÉ   · nombre exact d'enfants (ou décompte élevé de plaintes) · personne désignée par prénom + initiale (« Paul X. ») · nom complet d'un particulier comme locuteur
//   ÉDITO    · « Cette décision n'est pas définitive » sans décision de jugement (condamnation, relaxe) · locuteur vague ou non relié à l'affaire · média/incise dans la
//              désignation · texte tronqué
// CORRECTION (04/12, « observe et corrige ») : faite là où le texte public se fabrique, à chaque passage — désignation des locuteurs et décomptes des paroles à la projection
// (destinations.mjs), décomptes des fiches au rendu (garde-publique.mjs). Cette routine HEBDOMADAIRE vérifie que ces corrections tiennent. Pas de message Telegram, sauf
// un défaut de SÛRETÉ encore visible sur une page SERVIE (une fois par constat) ; le reste va dans le résumé du job (comptes et identifiants d'affaires seulement).
//   node scripts/controle-productions.mjs            contrôle hebdomadaire (CI)
//   node scripts/controle-productions.mjs --local    contrôle seul, constats affichés en clair (poste de l'éditeur, jamais en CI)
// =====================================================================
import { readFileSync, appendFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { connecter } from './lib/neon.mjs';
import { prevenir } from './lib/prevenir.mjs';
import { schemaBoucle, journaliser } from './lib/telegram-clics.mjs';
import { decompte } from './lib/garde-publique.mjs';
import { defautsLocuteur } from './lib/paroles-attribuees.mjs';

const LOCAL = process.argv.includes('--local');
const SITE = 'https://sousnosyeux.org';
const NOM_INITIALE = /\b[A-ZÉÈ][a-zéèëï-]+\s+[A-ZÉÈ]\.(?![a-zA-Z])/;
const RE_NON_DEFINITIVE = /décision n['’]est pas définitive/i;
const lire = (p) => JSON.parse(readFileSync(p, 'utf8'));
const cases = (() => { const d = lire('data/cases.json'); return new Map((Array.isArray(d) ? d : d.cases).map((c) => [c.case_id, c])); })();
const decision = (id) => /^(?:condamnation|relaxe)/.test(String(cases.get(id)?.statut_judiciaire ?? ''));

/** Règles appliquées à un TEXTE produit. @returns {{niveau:'sûreté'|'édito', regle:string, extrait:string|null}[]} */
export function controlerTexte(texte, { caseId = null, social = false } = {}) {
  const t = String(texte ?? ''), r = [];
  const m = decompte(t);   // dates (« 4 mars », « 2026 ») et composition familiale (« J'ai trois filles ») exclues
  if (m) r.push({ niveau: 'sûreté', regle: 'nombre exact d’enfants ou décompte de plaintes', extrait: m.texte });
  const n = NOM_INITIALE.exec(t);
  if (n) r.push({ niveau: 'sûreté', regle: 'personne désignée par prénom + initiale', extrait: null });
  if (RE_NON_DEFINITIVE.test(t) && caseId && !decision(caseId) && !/appel|pourvoi/i.test(t)) r.push({ niveau: 'édito', regle: '« décision non définitive » sans décision de jugement', extrait: null });
  if (social && /\.\.\.|…\s*$/.test(t.trim())) r.push({ niveau: 'édito', regle: 'texte tronqué', extrait: null });
  return r;
}
/** Règles appliquées à une DÉSIGNATION de locuteur. Le nom d'un particulier n'est jamais recopié dans le constat. */
export function controlerLocuteur(acteur, qualite, verifie = false) {
  return defautsLocuteur(acteur, qualite, { verifie }).map((d) => /nom complet/.test(d)
    ? { niveau: 'sûreté', regle: `locuteur : ${d}`, extrait: null }
    : { niveau: 'édito', regle: `locuteur : ${d}`, extrait: String(acteur).slice(0, 60) });
}

const constats = [];
const ajouter = (perimetre, ref, caseId, liste) => { for (const c of liste) constats.push({ perimetre, ref, caseId, ...c }); };
const cle = (c) => `controle:${createHash('sha256').update([c.perimetre, c.ref, c.regle, c.extrait ?? ''].join('|')).digest('hex').slice(0, 24)}`;

const { sql } = connecter();

// 1. Propositions de maintenance en attente.
for (const p of await sql`select proposal_id, case_id, facts from state_proposals where created_at > now() - interval '3 days' and (decision is null or decision = 'REVIEW_REQUIRED')`) {
  for (const f of (Array.isArray(p.facts) ? p.facts : []).flat()) {
    if (!f) continue;
    ajouter('maintenance', p.proposal_id.slice(0, 8), p.case_id, controlerTexte(f.libelle_public, { caseId: p.case_id }));
    if (f.mesure === 'parole_attribuee') ajouter('maintenance', p.proposal_id.slice(0, 8), p.case_id, controlerLocuteur(f.acteur, f.parole?.qualite, Boolean(f.parole?.acteur_id)));
  }
}
// 2. Social : propositions et diffusions récentes.
for (const p of await sql`select proposal_id, case_id, texte_x, texte_facebook, identite from relais_social_propositions where created_at > now() - interval '3 days'`) {
  const ig = p.identite?.canaux?.instagram;
  for (const t of [p.texte_x, p.texte_facebook, ig?.texte, ...(ig?.spec?.reserves ?? []), ...(ig?.spec?.faits ?? [])].filter(Boolean)) ajouter('social (proposition)', p.proposal_id.slice(0, 8), p.case_id, controlerTexte(t, { caseId: p.case_id, social: true }));
}
for (const d of await sql`select event_key, canal, case_id, texte from diffusions_sociales where created_at > now() - interval '3 days' and etat not in ('annule')`) {
  ajouter(`social (${d.canal})`, d.event_key.split('|').slice(1, 3).join('|'), d.case_id, controlerTexte(d.texte, { caseId: d.case_id, social: true }));
}
// 3. Site servi : paroles publiées et pages des fiches.
const ev = lire('data/evenements.json');
for (const m of (ev.matiere || []).filter((x) => x.parole)) ajouter('site (parole publiée)', m.id, m.case_id, [...controlerLocuteur(m.parole.acteur, m.parole.qualite, Boolean(m.parole.acteur_id)), ...controlerTexte(m.parole.citations?.map((c) => c.texte).join(' '), { caseId: m.case_id })]);
let pagesLues = 0;
for (const id of Object.keys(ev.fiches_approuvees || {})) {
  try {
    const r = await fetch(`${SITE}/affaires/${id.toLowerCase()}/`, { headers: { 'user-agent': 'sny-controle' } });
    if (!r.ok) { ajouter('site (fiche)', id, id, [{ niveau: 'édito', regle: `page indisponible (HTTP ${r.status})`, extrait: null }]); continue; }
    const html = await r.text(); pagesLues++;
    const texte = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' | ').replace(/&#39;|&#x27;|&rsquo;/g, '’').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
    ajouter('site (fiche)', id, id, controlerTexte(texte, { caseId: id }));
  } catch { ajouter('site (fiche)', id, id, [{ niveau: 'édito', regle: 'page illisible (réseau)', extrait: null }]); }
}

// Sortie.
const parNiveau = (n) => constats.filter((c) => c.niveau === n).length;
console.log(`contrôle des productions : ${constats.length} constat(s) — sûreté ${parNiveau('sûreté')}, édito ${parNiveau('édito')} ; ${pagesLues} page(s) de fiche lues`);
const ligne = (c) => `• [${c.niveau}] ${c.perimetre} · ${c.caseId ?? '—'} (${c.ref}) : ${c.regle}${c.extrait ? ` — « ${c.extrait} »` : ''}`;
if (LOCAL) { for (const c of constats) console.log(ligne(c)); process.exit(0); }

// Résumé du job : comptes par niveau, périmètre et règle, avec les identifiants d'affaires — jamais d'extrait ni de nom (dépôt public).
const resume = new Map();
for (const c of constats) { const k = `${c.niveau} · ${c.perimetre} · ${c.regle}`; resume.set(k, [...(resume.get(k) ?? []), c.caseId ?? '—']); }
const lignes = ['## Contrôle hebdomadaire des productions', '', `${constats.length} constat(s) ; ${pagesLues} fiche(s) servie(s) lue(s).`, '', ...[...resume].map(([k, ids]) => `- ${k} : ${ids.length} (${[...new Set(ids)].join(', ')})`)];
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lignes.join('\n')}\n`);

// Seule alerte : un défaut de SÛRETÉ encore visible sur le site SERVI (la correction automatique n'a pas tenu). Une fois par constat.
const S = await schemaBoucle(sql);
const nouveaux = [];
for (const c of constats.filter((x) => x.niveau === 'sûreté' && x.perimetre.startsWith('site'))) {
  const k = cle(c);
  const [deja] = S.journal ? await sql`select 1 x from telegram_journal where kind = 'application' and cle = ${k} limit 1` : [];
  if (!deja) nouveaux.push({ ...c, k });
}
console.log(`défauts de sûreté servis, nouveaux : ${nouveaux.length}`);
if (nouveaux.length) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const ok = await prevenir(`🛡️ <b>Sûreté — défaut encore visible sur le site</b> malgré la correction automatique (${nouveaux.length}) :\n\n${nouveaux.slice(0, 10).map((c) => esc(ligne(c))).join('\n')}`);
  if (ok && S.journal) for (const c of nouveaux) await journaliser(sql, { kind: 'application', cle: c.k, resultat: 'signale', details: { regle: c.regle, case_id: c.caseId ?? null, perimetre: c.perimetre } });   // affaire : un constat sans objet n'est pas actionnable (rapport du lundi)
}
