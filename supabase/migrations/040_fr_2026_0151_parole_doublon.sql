-- =====================================================================
-- 040 — FR-2026-0151 (école maternelle Vandrezanne, Paris 13e) : paroles validées d'une même mère. Remontée RM-20261217-02,
-- arbitrage d'Adrien du 26/12/2026, confirmé le 28/12/2026 (« correction justifiée »). Reprend la proposition 037 (docs/industrialisation/propositions).
--
-- Preuve, lue en entier le 26/12/2026 : franceinfo, article publié le 14/12/2026 (accès libre). Le texte passe de « explique cette mère » à
-- « poursuit Cassandre » (prénom d'emprunt du média) : un seul locuteur, pas deux. « Septembre 2026 » (période des trois paroles) est la rentrée
-- de l'enfant, pas le moment des propos, publiés le 14/12/2026.
--
-- Ce qui change, dans state_proposals.facts (faits ACCEPT, projetés par project-evenements vers data/evenements.json) :
--   1. la parole dont le locuteur est « cette mère » prend le locuteur « Cassandre » ;
--   2. les paroles de ce locuteur, pour FR-2026-0151 et cet article, passent de la période « 2026-09 » à « 2026-12 » (mois de publication).
-- Ce qui ne change PAS : citations, source, portée, état judiciaire, publication. Aucun nom de mis en cause, aucun décompte.
--
-- CIRCUIT : exception NOMINATIVE n° 3 de lib/correction-donnees.mjs — un UPDATE de state_proposals n'est admis que pour ce fichier, à son
-- empreinte SHA-256 épinglée dans le code (toute retouche du fichier le fait refuser). Aucune ouverture générale des faits ACCEPT.
-- Appliquer : workflow sny-correction-donnees, affaire FR-2026-0151, plan puis écriture avec GO-040 ; jamais à la main.
-- État vérifié par appliquer-correction : AVANT (refus si la parole « cette mère » n'existe plus : déjà appliquée ou forme des faits différente),
-- APRÈS asserté DANS la transaction (une instruction qui ne toucherait aucune ligne annule tout, dès le plan), puis relu après validation.
-- @controle avant: exists (select 1 from state_proposals p, jsonb_array_elements(p.facts) f where p.case_id = 'FR-2026-0151' and p.decision = 'ACCEPT' and f->>'nature' = 'parole' and f->'parole'->>'acteur' = 'cette mère')
-- @controle apres: not exists (select 1 from state_proposals p, jsonb_array_elements(p.facts) f where p.case_id = 'FR-2026-0151' and p.decision = 'ACCEPT' and f->>'nature' = 'parole' and (f->'parole'->>'acteur' = 'cette mère' or (f->'parole'->>'acteur' = 'Cassandre' and f->>'event_period' = '2026-09')))
-- @controle apres: exists (select 1 from state_proposals p, jsonb_array_elements(p.facts) f where p.case_id = 'FR-2026-0151' and p.decision = 'ACCEPT' and f->>'nature' = 'parole' and f->'parole'->>'acteur' = 'Cassandre' and f->>'event_period' = '2026-12')
-- =====================================================================

update state_proposals p
   set facts = (
     select jsonb_agg(
              case when f->>'nature' = 'parole' and f->'parole'->>'acteur' = 'cette mère'
                   then jsonb_set(
                          jsonb_set(
                            jsonb_set(f, '{libelle_public}', to_jsonb(replace(f->>'libelle_public', 'cette mère', 'Cassandre'))),
                            '{acteur}', '"Cassandre"'::jsonb),
                          '{parole,acteur}', '"Cassandre"'::jsonb)
                        || case when f ? 'acteur_nomme' then jsonb_build_object('acteur_nomme', 'Cassandre') else '{}'::jsonb end
                   else f end
              order by t.ord)
       from jsonb_array_elements(p.facts) with ordinality as t(f, ord))
 where p.case_id = 'FR-2026-0151'
   and p.decision = 'ACCEPT'
   and exists (select 1 from articles a where a.article_id = p.article_id and a.url like 'https://www.franceinfo.fr/%_8327787.html')
   and exists (select 1 from jsonb_array_elements(p.facts) f where f->>'nature' = 'parole' and f->'parole'->>'acteur' = 'cette mère');

update state_proposals p
   set facts = (
     select jsonb_agg(
              case when f->>'nature' = 'parole' and f->'parole'->>'acteur' = 'Cassandre' and f->>'event_period' = '2026-09'
                   then jsonb_set(f, '{event_period}', '"2026-12"'::jsonb)
                   else f end
              order by t.ord)
       from jsonb_array_elements(p.facts) with ordinality as t(f, ord))
 where p.case_id = 'FR-2026-0151'
   and p.decision = 'ACCEPT'
   and exists (select 1 from articles a where a.article_id = p.article_id and a.url like 'https://www.franceinfo.fr/%_8327787.html')
   and exists (select 1 from jsonb_array_elements(p.facts) f where f->>'nature' = 'parole' and f->'parole'->>'acteur' = 'Cassandre' and f->>'event_period' = '2026-09');

insert into reviews (case_id, reviewed_by, decision, comment)
select 'FR-2026-0151', 'Adrien (GO correction)', 'validé'::review_decision,
       '[Correction 2026-12-28] GO-040 d''Adrien : paroles d''une même mère réunies sous un seul locuteur, période des propos = décembre 2026 (RM-20261217-02, franceinfo 14/12/2026 lu en entier)'
 where not exists (select 1 from reviews where case_id = 'FR-2026-0151' and comment like '[Correction 2026-12-28] GO-040 %');

-- Après : au passage suivant de project-evenements, data/evenements.json et la page /affaires/fr-2026-0151/ affichent un seul locuteur, « Décembre 2026 ».
-- ROLLBACK (non exécuté) : rétablir 'cette mère' sur la parole « Depuis qu'il a commencé à parler… » et event_period '2026-09' sur les paroles ;
--   la ligne de reviews reste comme trace.
