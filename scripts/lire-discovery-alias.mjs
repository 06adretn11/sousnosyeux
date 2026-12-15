#!/usr/bin/env node
// =====================================================================
// scripts/lire-discovery-alias.mjs — LECTURE SEULE de la file Discovery (discovery_signaux, new_case_proposals) par alias de lieux,
// pour savoir si une piste remontée (registre des remontées) est déjà connue de la Discovery AVANT toute nouvelle recherche.
//
//   node scripts/lire-discovery-alias.mjs paris-15-12      # seul jeu d'alias admis à ce jour (RM-20261215-09 et RM-20261215-10)
//
// Garde-fous :
//   · requêtes FIXES, versionnées ici ; les alias sont des PARAMÈTRES (aucune interpolation) ; aucun argument libre (jeu d'alias nommé) ;
//   · exécution dans une transaction READ ONLY (toute écriture serait refusée par la base) ;
//   · dépôt public ⇒ journaux publics : aucune colonne sensible n'est relue. Jamais titre, URL, payload complet, decided_by, decision_comment.
//     Les champs titre / urls / payload servent UNIQUEMENT au filtre (WHERE) ; on n'affiche que : empreinte de clé, alias reconnu, média, dates,
//     statut, motif système tronqué, identifiants courts, recommandation, décision, affaire rattachée/créée, commune et établissement de la proposition ;
//   · aucun export, aucun fichier écrit, plafond de 50 lignes par table.
// =====================================================================
import { connecter } from './lib/neon.mjs';

// Jeux d'alias admis (minuscules ; motifs LIKE). Ajouter un jeu = une PR relue.
export const JEUX = Object.freeze({
  'paris-15-12': Object.freeze([
    ['sarrette', '%sarrette%'],
    ['gutenberg', '%gutenberg%'],
    ['alleray', '%alleray%'],
    ['grands champs', '%grands%champs%'],
  ]),
});

const nomJeu = process.argv[2];
const jeu = JEUX[nomJeu];
if (!jeu) { console.error(`refusé : jeu d'alias attendu parmi ${Object.keys(JEUX).join(', ')}`); process.exit(2); }
const motifs = jeu.map(([, m]) => m);
const libelles = jeu.map(([l]) => l);

// Alias reconnu : premier motif qui correspond au texte filtré (titre + URL pour un signal ; clé, établissement, payload pour une proposition).
const SIGNAUX = `
  select left(s.cle, 12)                                   as cle_courte,
         (select l from unnest($2::text[], $1::text[]) as a(l, m)
           where lower(s.titre || ' ' || coalesce(s.urls::text, '')) like a.m limit 1) as alias,
         s.media, s.published::text as publie_le, s.first_seen::date::text as vu_le, s.statut,
         left(coalesce(s.motif, ''), 80)                    as motif,
         left(coalesce(s.proposal_id::text, ''), 8)         as proposition
    from discovery_signaux s
   where lower(s.titre || ' ' || coalesce(s.urls::text, '')) like any ($1::text[])
   order by s.first_seen desc
   limit 50`;

const PROPOSITIONS = `
  select left(p.proposal_id::text, 8)                      as proposition,
         (select l from unnest($2::text[], $1::text[]) as a(l, m)
           where lower(p.dedup_key || ' ' || p.payload::text) like a.m limit 1) as alias,
         p.recommendation, p.action, p.decision::text as decision, p.decided_at::date::text as decidee_le,
         p.attach_case_id, p.created_case_id, p.applied_at::date::text as appliquee_le, p.created_at::date::text as creee_le,
         p.payload->>'commune' as commune, p.payload->>'etablissement' as etablissement
    from new_case_proposals p
   where lower(p.dedup_key || ' ' || p.payload::text) like any ($1::text[])
      or p.attach_case_id = 'FR-2026-0003'
   order by p.created_at desc
   limit 50`;

const { sql } = connecter();
const [signaux, propositions] = await sql.transaction(
  [sql.query(SIGNAUX, [motifs, libelles]), sql.query(PROPOSITIONS, [motifs, libelles])],
  { readOnly: true },
);

const table = (titre, lignes) => {
  console.log(`\n${titre} : ${lignes.length} ligne(s)${lignes.length === 50 ? ' (plafond atteint)' : ''}`);
  for (const r of lignes) console.log('  · ' + Object.entries(r).map(([k, v]) => `${k}=${v ?? '—'}`).join(' · '));
};
console.log(`Lecture Discovery — jeu « ${nomJeu} » : ${libelles.join(', ')} (transaction READ ONLY)`);
table('discovery_signaux', signaux);
table('new_case_proposals (alias, ou rattachement à FR-2026-0003)', propositions);
for (const l of libelles) {
  const s = signaux.filter((r) => r.alias === l).length;
  const p = propositions.filter((r) => r.alias === l).length;
  console.log(`  ${l} : ${s} signal(aux), ${p} proposition(s)`);
}
process.exit(0);
