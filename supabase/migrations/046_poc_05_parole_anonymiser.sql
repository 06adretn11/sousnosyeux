-- =====================================================================
-- 046 — POC-05 (école maternelle Alphonse-Baudin) : deux paroles validées d'une porte-parole de collectif, désignée par son nom complet.
-- Accord d'Adrien du 31/12/2026 pour préparer une correction ciblée par le circuit GO-NNN ; doctrine du 31/12 : un porte-parole de collectif
-- se désigne par sa fonction et son collectif (une victime, ancienne victime ou proche est anonymisée ; aucune qualité de victime présentée comme établie).
-- Empreinte détecteur du nom : 9efb4b03b8. Le nom n'est écrit nulle part dans ce fichier : les faits sont ciblés par l'empreinte SHA-256
-- (UTF-8, valeur exacte) du locuteur, 622f822f…, comparée à acteur, acteur_nomme et parole.acteur.
--
-- Faits concernés (state_proposals.facts, faits ACCEPT, projetés par project-evenements vers data/evenements.json, fiche POC-05 seule, aucun Hub) :
--   · BFMTV, 09/07/2026, parole non datée, qualité écrite par la source « du collectif #MeToo École »
--       → désignation « une représentante du collectif #MeToo École » ;
--   · franceinfo, 09/07/2026, parole du 07/07/2026, qualité écrite par la source « cofondatrice du collectif #MeTooEcole »
--       → désignation « une cofondatrice du collectif #MeTooEcole ».
-- Ce qui change, par fait : acteur, parole.acteur, acteur_nomme s'il existe = la désignation ; parole.qualite = null (absorbée par la désignation) ;
--   libelle_public : le segment « <locuteur>, <qualité> » remplacé par la désignation (valeur lue dans le fait, aucun littéral nominatif).
-- Ce qui ne change PAS : citations, contexte, preuves, source, date, portée, état judiciaire, publication. Aucune autre affaire, aucun autre fait.
-- Effet de projection connu : l'identifiant public d'une information vaut sha1(affaire|libelle|date) ; les deux identifiants changent.
--
-- CIRCUIT : exception NOMINATIVE n° 3 de lib/correction-donnees.mjs — fichier admis seulement à son empreinte SHA-256 épinglée dans le code.
-- Appliquer : workflow sny-correction-donnees, affaire POC-05, plan puis écriture avec GO-046 ; jamais à la main.
-- AVANT (refus sinon) : exactement 2 faits POC-05 ACCEPT portent l'empreinte, ce sont 2 paroles aux qualités ci-dessus, et le libellé de chacune
--   contient « <locuteur>, <qualité> » avec une seule occurrence du locuteur.
-- APRÈS (asserté DANS la transaction, puis relu) : aucun fait POC-05 ACCEPT ne porte l'empreinte ; 2 paroles portent les désignations, qualité nulle,
--   libellé « Parole attribuée — <désignation> : « … ». Une instruction qui ne toucherait pas les 2 faits annule tout, dès le plan.
-- @controle avant: exists (select 1 from (select count(*) n, count(*) filter (where f->>'nature' = 'parole' and f->'parole'->>'qualite' in ('du collectif #MeToo École', 'cofondatrice du collectif #MeTooEcole') and encode(sha256(convert_to(f->'parole'->>'acteur', 'UTF8')), 'hex') = '622f822f4010b1c97c6432bdc7281d52d59efa127d02ed101f327e7091ab3cd7' and position((f->'parole'->>'acteur') || ', ' || (f->'parole'->>'qualite') in f->>'libelle_public') > 0 and length(f->>'libelle_public') - length(replace(f->>'libelle_public', f->'parole'->>'acteur', '')) = length(f->'parole'->>'acteur')) ok from state_proposals p, jsonb_array_elements(p.facts) f where p.case_id = 'POC-05' and p.decision = 'ACCEPT' and '622f822f4010b1c97c6432bdc7281d52d59efa127d02ed101f327e7091ab3cd7' in (encode(sha256(convert_to(f->>'acteur', 'UTF8')), 'hex'), encode(sha256(convert_to(f->>'acteur_nomme', 'UTF8')), 'hex'), encode(sha256(convert_to(f->'parole'->>'acteur', 'UTF8')), 'hex'))) x where x.n = 2 and x.ok = 2)
-- @controle apres: not exists (select 1 from state_proposals p, jsonb_array_elements(p.facts) f where p.case_id = 'POC-05' and p.decision = 'ACCEPT' and '622f822f4010b1c97c6432bdc7281d52d59efa127d02ed101f327e7091ab3cd7' in (encode(sha256(convert_to(f->>'acteur', 'UTF8')), 'hex'), encode(sha256(convert_to(f->>'acteur_nomme', 'UTF8')), 'hex'), encode(sha256(convert_to(f->'parole'->>'acteur', 'UTF8')), 'hex')))
-- @controle apres: exists (select 1 from (select count(*) n from state_proposals p, jsonb_array_elements(p.facts) f where p.case_id = 'POC-05' and p.decision = 'ACCEPT' and f->>'nature' = 'parole' and f->'parole'->>'acteur' in ('une représentante du collectif #MeToo École', 'une cofondatrice du collectif #MeTooEcole') and f->>'acteur' = f->'parole'->>'acteur' and jsonb_typeof(f->'parole'->'qualite') = 'null' and f->>'libelle_public' like 'Parole attribuée — ' || (f->'parole'->>'acteur') || ' : « %') x where x.n = 2)
-- =====================================================================

update state_proposals p
   set facts = (
     select jsonb_agg(
              case when f->>'nature' = 'parole'
                        and encode(sha256(convert_to(f->'parole'->>'acteur', 'UTF8')), 'hex') = '622f822f4010b1c97c6432bdc7281d52d59efa127d02ed101f327e7091ab3cd7'
                        and f->'parole'->>'qualite' in ('du collectif #MeToo École', 'cofondatrice du collectif #MeTooEcole')
                   then (select jsonb_set(
                                  jsonb_set(
                                    jsonb_set(
                                      jsonb_set(f, '{libelle_public}', to_jsonb(replace(f->>'libelle_public', (f->'parole'->>'acteur') || ', ' || (f->'parole'->>'qualite'), d.designation))),
                                      '{acteur}', to_jsonb(d.designation)),
                                    '{parole,acteur}', to_jsonb(d.designation)),
                                  '{parole,qualite}', 'null'::jsonb)
                                || case when f ? 'acteur_nomme' then jsonb_build_object('acteur_nomme', d.designation) else '{}'::jsonb end
                           from (select case f->'parole'->>'qualite'
                                          when 'cofondatrice du collectif #MeTooEcole' then 'une cofondatrice du collectif #MeTooEcole'
                                          else 'une représentante du collectif #MeToo École' end as designation) d)
                   else f end
              order by t.ord)
       from jsonb_array_elements(p.facts) with ordinality as t(f, ord))
 where p.case_id = 'POC-05'
   and p.decision = 'ACCEPT'
   and exists (select 1 from jsonb_array_elements(p.facts) f where f->>'nature' = 'parole' and encode(sha256(convert_to(f->'parole'->>'acteur', 'UTF8')), 'hex') = '622f822f4010b1c97c6432bdc7281d52d59efa127d02ed101f327e7091ab3cd7');

insert into reviews (case_id, reviewed_by, decision, comment)
select 'POC-05', 'Adrien (GO correction)', 'validé'::review_decision,
       '[Correction 2026-12-31] GO-046 d''Adrien : porte-parole de collectif désignée par sa fonction et son collectif dans deux paroles validées (BFMTV et franceinfo du 09/07/2026), empreinte 9efb4b03b8'
 where not exists (select 1 from reviews where case_id = 'POC-05' and comment like '[Correction 2026-12-31] GO-046 %');

-- Après : au passage suivant de project-evenements, data/evenements.json et la page /affaires/poc-05/ montrent les deux désignations, sans nom.
-- ROLLBACK (non exécuté) :
--   · changer de désignation : nouvelle correction épinglée (désignation → désignation), sans aucun nom ;
--   · rétablir l'état exact d'avant : restauration à l'instant précédant l'écriture (historique Neon, branche de lecture), puis correction épinglée
--     qui recopie la valeur ; la valeur ressaisie se prouve par la même empreinte SHA-256 (622f822f…) en contrôle AVANT/APRÈS, sans l'écrire ici.
--     Qualités d'origine à rétablir : « du collectif #MeToo École » (BFMTV), « cofondatrice du collectif #MeTooEcole » (franceinfo).
--   La ligne de reviews reste comme trace.
