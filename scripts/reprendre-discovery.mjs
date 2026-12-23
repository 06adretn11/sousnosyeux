#!/usr/bin/env node
// =====================================================================
// scripts/reprendre-discovery.mjs — REPRISE des pertes de la saturation Discovery (plafond 8, mesurée du 14 au 22/12/2026 ; arbitrage du 23/12).
//
//   node scripts/reprendre-discovery.mjs            # PLAN : inventaire, aucune écriture, aucun appel modèle, aucun envoi
//   node scripts/reprendre-discovery.mjs --ecrire   # reprise
//   options : --depuis AAAA-MM-JJ (expirations reprises à partir de cette date, défaut 2026-12-14)
//             --fenetre AAAA-MM-JJ (début de la fenêtre de presse passée inventoriée, défaut 2026-11-23)
//
// Deux pertes, deux mécanismes EXISTANTS :
//   1. EXPIRÉS SANS RÉEXAMEN : dossiers « en attente de recoupement » expirés (21 jours) pendant la saturation — les neufs occupaient toutes les
//      places, aucun n'était réexaminé. Ils repassent « attente » et reçoivent UN examen par le passage ciblé (discovery-quotidien --cles), avec
//      les critères habituels (preuve relue, rapprochement). Restés « attente » après cet examen, ils expirent au passage suivant : la règle des
//      21 jours n'est pas modifiée, seul l'examen qu'ils n'ont pas eu leur est rendu.
//   2. CANDIDATS HISTORIQUES JAMAIS CONSIGNÉS : un neuf reporté n'était écrit nulle part et sortait de la fenêtre de 7 jours. La presse de la
//      fenêtre passée est relue (Google Actualités, after:/before:) ; les candidats encore inconnus de discovery_signaux sont consignés
//      « reportés » (discovery-quotidien --max 0 : aucune qualification) et rejoignent la file normale, par ordre de détection.
//      Bing ne sait pas chercher dans le passé : un titre qu'il était seul à fournir reste inconnu (compté comme tel dans le rapport).
// Rien n'est publié ; les propositions éventuelles partent sur Telegram comme celles d'un passage normal (étape B du workflow).
// Dépôt public ⇒ logs publics : compteurs seulement (jamais un titre, un lieu, une URL, un motif libre).
// =====================================================================
import { execFileSync } from 'node:child_process';
import { connecter } from './lib/neon.mjs';

const A = process.argv.slice(2);
const ECRIRE = A.includes('--ecrire');
const arg = (n, d) => (A.includes(n) ? A[A.indexOf(n) + 1] : d);
const DATE = /^20\d\d-[01]\d-[0-3]\d$/;
const DEPUIS = arg('--depuis', '2026-12-14');
const FENETRE = arg('--fenetre', '2026-11-23');
if (!DATE.test(DEPUIS) || !DATE.test(FENETRE)) { console.error('--depuis / --fenetre : AAAA-MM-JJ attendu'); process.exit(2); }
const REPRISE_MAX = 40;   // une reprise, pas un rattrapage illimité : au-delà, rien n'est fait et l'écart est dit
const iso = (d) => d.toISOString().slice(0, 10);
const finFenetre = iso(new Date(Date.now() - 6 * 864e5)); // la fenêtre glissante du passage quotidien (7 j) couvre déjà le reste

const { sql } = connecter();
const parJour = await sql`select last_checked::date::text jour, count(*)::int n,
                                 count(*) filter (where exists (select 1 from discovery_etat e where e.cle = 'analyse:' || s.cle))::int avec_analyse
                            from discovery_signaux s where statut = 'expire' and last_checked >= ${DEPUIS}::date - 21 group by 1 order by 1`;
console.log(`expirés par jour d'expiration (21 j avant ${DEPUIS} inclus, repère) : ${parJour.map((r) => `${r.jour.slice(5)}=${r.n}`).join(' ') || 'aucun'}`);
const expires = await sql`select cle from discovery_signaux where statut = 'expire' and last_checked >= ${DEPUIS}::date order by first_seen, cle`;
console.log(`1. expirés depuis le ${DEPUIS} : ${expires.length} (repris si ≤ ${REPRISE_MAX})`);

const node = (args) => execFileSync(process.execPath, ['scripts/discovery-quotidien.mjs', ...args], { stdio: 'inherit', env: process.env });

if (expires.length > REPRISE_MAX) { console.error(`reprise refusée : ${expires.length} expirés > ${REPRISE_MAX} — à arbitrer`); process.exit(3); }
if (ECRIRE && expires.length) {
  const cles = expires.map((r) => r.cle);
  const n = await sql`update discovery_signaux set statut = 'attente', motif = 'reprise 23/12 : expiré sans réexamen pendant la saturation' where cle = any(${cles}) and statut = 'expire' returning cle`;
  console.log(`   ${n.length} repassé(s) « attente » ; passage ciblé (un examen chacun) :`);
  node(['--cles', cles.join(','), '--max', String(cles.length)]);
}

console.log(`2. candidats de la presse du ${FENETRE} au ${finFenetre} jamais consignés (Google seulement) :`);
node(['--apres', FENETRE, '--avant', finFenetre, '--sans-bing', '--max', '0', ...(ECRIRE ? [] : ['--dry-run'])]);
console.log(ECRIRE ? 'reprise faite : les reportés consignés passent dans la file quotidienne (plafond 16, par ordre de détection).' : 'PLAN : rien écrit, aucun appel modèle, aucun envoi.');
process.exit(0);
