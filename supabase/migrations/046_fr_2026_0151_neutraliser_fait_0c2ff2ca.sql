-- =====================================================================
-- 046 — NEUTRALISER un fait ACCEPT erroné, sans effacer la décision : proposition 0c2ff2ca (provenance FR-2026-0151, message Telegram n° 2552,
-- information territoriale envoyée le 31/12/2026 à 06h17, VALIDATE d'Adrien le 31/12/2026 à 08h46). Erreur confirmée par Adrien le 31/12/2026.
--
-- Le fait : « des parents ont annoncé l'envoi d'une lettre » (mobilisation, lettre_ouverte, annoncée, portée territoire, 07/12/2026).
-- Ce que dit la source (20 Minutes, 08/12/2026, relue en entier) : c'est une ADMINISTRATION municipale qui a ADRESSÉ un courrier AUX parents.
-- Émetteur et destinataire inversés, action réalisée qualifiée d'annoncée. Défaut d'extraction générique corrigé par la PR 308.
--
-- Ce qui change : le fait reçoit un marqueur `neutralise` = { le, motif, par, correction }. Rien d'autre.
-- Ce qui ne change PAS : decision (ACCEPT), decided_by, decided_at, decision_comment, article_id, citation (evidence), libellé, portée, les autres faits
-- de la proposition (ordre conservé). La source reste en base pour une éventuelle requalification correcte.
-- Effet (lib/matiere-validee, appliquer-decisions, fiche-miseajour) : le fait n'est plus une information validée — ni fiche, ni Hub, ni dossier, ni social,
-- ni première fiche, jamais écrit en case_events. Les lecteurs d'anti-doublon le voient toujours : le même fait n'est pas re-proposé.
--
-- CIRCUIT : exception NOMINATIVE n° 3 de lib/correction-donnees.mjs (fichier à empreinte SHA-256 épinglée ; toute retouche le fait refuser).
-- Appliquer : workflow sny-correction-donnees, fichier 046_fr_2026_0151_neutraliser_fait_0c2ff2ca.sql, affaire FR-2026-0151 : plan d'abord, puis écriture avec GO-046.
-- Contrôles (appliquer-correction) : AVANT, le fait existe, ACCEPT, non neutralisé ; APRÈS (asserté dans la transaction, dès le plan), il est neutralisé, la décision
-- est toujours ACCEPT et la proposition garde ses autres faits non neutralisés.
-- @controle avant: exists (select 1 from state_proposals p, jsonb_array_elements(p.facts) f where p.case_id = 'FR-2026-0151' and p.decision = 'ACCEPT' and p.proposal_id::text like '0c2ff2ca%' and f->>'mesure' = 'lettre_ouverte' and f->>'portee' = 'territoire' and f->'evidence'->>0 like '%courrier adress%aux parents%' and not (f ? 'neutralise'))
-- @controle apres: exists (select 1 from state_proposals p, jsonb_array_elements(p.facts) f where p.case_id = 'FR-2026-0151' and p.decision = 'ACCEPT' and p.proposal_id::text like '0c2ff2ca%' and f->>'mesure' = 'lettre_ouverte' and f->'neutralise'->>'correction' = '046')
-- @controle apres: not exists (select 1 from state_proposals p, jsonb_array_elements(p.facts) f where p.proposal_id::text like '0c2ff2ca%' and f ? 'neutralise' and not (f->>'mesure' = 'lettre_ouverte' and f->>'portee' = 'territoire' and f->'evidence'->>0 like '%courrier adress%aux parents%'))
-- =====================================================================

update state_proposals p
   set facts = (
     select jsonb_agg(
              case when f->>'mesure' = 'lettre_ouverte' and f->>'portee' = 'territoire' and f->'evidence'->>0 like '%courrier adress%aux parents%' and not (f ? 'neutralise')
                   then f || jsonb_build_object('neutralise', jsonb_build_object(
                          'le', to_char(now() at time zone 'Europe/Paris', 'YYYY-MM-DD'),
                          'motif', 'information erronée : courrier adressé AUX parents par une administration (émetteur et destinataire inversés), action réalisée qualifiée d''annoncée',
                          'par', 'Adrien (GO-046)',
                          'correction', '046'))
                   else f end
              order by t.ord)
       from jsonb_array_elements(p.facts) with ordinality as t(f, ord))
 where p.case_id = 'FR-2026-0151'
   and p.decision = 'ACCEPT'
   and p.proposal_id::text like '0c2ff2ca%'
   and exists (select 1 from jsonb_array_elements(p.facts) f where f->>'mesure' = 'lettre_ouverte' and f->>'portee' = 'territoire' and not (f ? 'neutralise'));

-- ROLLBACK (non exécuté ; ferait l'objet d'un fichier épinglé distinct, GO dédié) : retirer la seule clé `neutralise` posée par cette correction —
--   update state_proposals p set facts = (select jsonb_agg(case when f->'neutralise'->>'correction' = '046' then f - 'neutralise' else f end order by t.ord)
--     from jsonb_array_elements(p.facts) with ordinality as t(f, ord)) where p.case_id = 'FR-2026-0151' and p.decision = 'ACCEPT' and p.proposal_id::text like '0c2ff2ca%';
-- Le fait redevient alors une information validée (projection au passage suivant de project-evenements ; aujourd'hui sans page : territoire non établi).
