#!/usr/bin/env node
// =====================================================================
// scripts/publier-evolutions.mjs — Neon → site, pour les évolutions VALIDÉES d'affaires DÉJÀ publiques. Aucun raisonnement éditorial.
//
//   node scripts/publier-evolutions.mjs            # projette (écrit data/cases.json si une entrée publique change)
//   node scripts/publier-evolutions.mjs --dry-run  # liste les affaires concernées, n'écrit rien
//
// CE QUE ÇA FAIT. Pour chaque affaire `publiée` dont une décision de l'éditeur (clic Telegram) a été APPLIQUÉE dans les 7 derniers
// jours — évolution d'état, événement institutionnel, sources rattachées — lance `project-public.mjs --modifier <id>` : la
// projection existante, déterministe, qui ne touche QUE cette affaire (les retards d'autres affaires ne sont jamais absorbés) et
// qui respecte les HOLD (une affaire gelée garde son état public). Idempotent : rejoué, il ne change rien.
//
// CE QUE ÇA NE FAIT PAS. Publier une NOUVELLE affaire (publier-affaire.mjs, GO explicite), retirer, ou modifier une entrée sans
// décision humaine appliquée. Le commit, la QA et la vérification du site sont les étapes suivantes du workflow.
//
// Sortie GitHub Actions : change=true|false · ids=<affaires dont l'entrée publique a changé>.
// =====================================================================
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { connecter } from './lib/neon.mjs';
import { classerProjection, texteConflit } from './lib/classer-projection.mjs';
import { prevenirUneFois } from './lib/prevenir.mjs';

const DRY = process.argv.includes('--dry-run');
const ID = /^(?:[A-Z]+-\d{4}-\d{4}|POC-\d+)$/;
const { sql } = connecter();

const evol = await sql`
  select distinct p.case_id from state_proposals p join cases c using (case_id)
   where p.decision = 'ACCEPT' and p.decided_by ilike '%Telegram%' and p.applied_event_id is not null
     and p.decided_at > now() - interval '7 days' and c.publication_status = 'publiée'`;
const att = await sql`
  select distinct n.attach_case_id case_id from new_case_proposals n join cases c on c.case_id = n.attach_case_id
   where n.decision = 'ACCEPT' and n.applied_at is not null and n.applied_at > now() - interval '7 days'
     and n.attach_case_id is not null and c.publication_status = 'publiée'`;
// Correction de données VERSIONNÉE d'une affaire déjà publique (sny-correction-donnees, GO-NNN) : la migration consigne « [Correction AAAA-MM-JJ] GO-NNN … »
// dans reviews ; sans cette sélection, la base changeait et la carte jamais (constaté le 07/12/2026 sur POC-10, migration 031).
// Même règle pour la réconciliation d'un doublon (consolider-doublon) : la fiche CONSERVÉE, seule encore publiée, reprend ses sources. Le retrait du doublon
// de la carte n'est pas une modification : il passe par la PR qui pose ses redirections.
const corr = await sql`
  select distinct r.case_id from reviews r join cases c using (case_id)
   where (r.comment like '[Correction %' or r.comment like '[Réconciliation%') and r.decision = 'validé' and r.reviewed_at > now() - interval '7 days' and c.publication_status = 'publiée'`;
const ids = [...new Set([...evol, ...att, ...corr].map((r) => r.case_id))].filter((i) => ID.test(i)).sort();
console.log(`${ids.length} affaire(s) publiée(s) avec une décision appliquée récente`);

const empreinte = () => createHash('sha256').update(readFileSync('data/cases.json')).digest('hex');
const changees = [];
// Chaque projection repart de l'artefact COMMITTÉ (HEAD) : projeter deux affaires l'une après l'autre sans commit entre les deux perdait la première
// (constaté le 31/10/2026 : FR-2026-0003 et FR-2026-0047 annoncées « mises à jour », seule la seconde figurait dans le commit). On repasse donc, à chaque
// affaire, la liste cumulée des projections réussies : `--modifier a,b` remplace ces entrées, et elles seules.
const reussies = [];
for (const id of ids) {
  if (DRY) { console.log(`· ${id} (à blanc)`); continue; }
  const avant = empreinte();
  const dansArtefact = JSON.parse(readFileSync('data/cases.json', 'utf8')).cases.some((c) => c.case_id === id);
  if (classerProjection({ dansArtefact }) === 'EN_ATTENTE') {
    console.log(`· ${id} : publiée en base, pas encore dans l’artefact public — rien à modifier (sa publication reste un acte distinct)`);
    continue;
  }
  let erreur = null;
  try { execFileSync(process.execPath, ['scripts/project-public.mjs', '--modifier', [...reussies, id].join(',')], { stdio: 'pipe' }); }
  catch (e) { erreur = String(e.stderr || e.message); }
  if (!erreur) reussies.push(id);
  if (erreur) {
    if (classerProjection({ dansArtefact, erreur }) === 'CONFLIT') {
      // Jamais de retrait silencieux ni d'échec du job : le conflit est dit, l'arbitrage demandé (une seule fois).
      console.error(`· ${id} : CONFLIT — figure sur le site mais n’est plus projetable ; arbitrage humain demandé, rien retiré`);
      await prevenirUneFois(sql, { cle: `projection-conflit:${id}`, resultat: 'CONFLIT', texte: texteConflit(id) });
    } else {
      console.error(`· ${id} : projection en erreur technique (${erreur.split('\n').find((l) => /Error/.test(l))?.slice(0, 120) || 'voir le run'})`);
      process.exitCode = 1;
    }
    continue;
  }
  const change = empreinte() !== avant;
  console.log(`· ${id} : ${change ? 'entrée publique MISE À JOUR' : 'inchangée (NO_PUBLIC_CHANGE ou affaire gelée par HOLD)'}`);
  if (change) changees.push(id);
}
const sortie = process.env.GITHUB_OUTPUT;
if (sortie) appendFileSync(sortie, `change=${changees.length > 0}\nids=${changees.join(',')}\n`);
console.log(`projection : ${changees.length} entrée(s) publique(s) modifiée(s)`);
process.exit(process.exitCode || 0);
