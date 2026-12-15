-- =====================================================================
-- 034 — Arrondissement de deux affaires parisiennes : FR-2026-0151 (école maternelle Vandrezanne) → « Paris 13e » ;
--       FR-2026-0153 (école Lamarck) → « Paris 18e ». Remontées RM-20261215-03 et RM-20261215-04 (audit documentaire Paris du 15/12/2026).
--
-- Constat : data/cases.json (main 00f789b) porte la commune « Paris » sans arrondissement pour ces deux affaires ; leurs points de carte ont été
-- corrigés par la PR 219 (59978e1), mais elles restent rangées « arrondissement non précisé » dans les vues par arrondissement et le Hub Paris.
-- Preuves :
--   · FR-2026-0151 : ICI Paris Île-de-France, 08/12/2026 (lu en entier), « une école maternelle du 13e arrondissement » ; tf1info, 08/12/2026 (source
--     déjà rattachée) ; point de carte au 40 rue Vandrezanne (13e).
--   · FR-2026-0153 : franceinfo, 10/12/2026 (lu en entier le 15/12), « une école maternelle du 18e arrondissement de Paris » ; la fiche approuvée
--     situe l'école dans le 18e ; point de carte rue Lamarck (18e).
-- Libellés identiques aux autres affaires parisiennes (« Paris 7e », « Paris 14e », « Paris 20e »).
--
-- Ce qui ne change PAS : état judiciaire, statut des faits, rôle, type, enfants, établissement, coordonnées, publication_status (jamais assigné ici).
-- La carte suit par la projection habituelle (publier-evolutions.mjs sélectionne les revues « [Correction … » de moins de 7 jours ; HOLD respectés).
--
-- Toutes les instructions sont GARDÉES (valeur actuelle, absence de la revue) : une seconde exécution ne modifie rien.
-- Appliquer : workflow sny-correction-donnees, plan (ecrire=false) puis écriture avec la confirmation GO-034 donnée par Adrien ; jamais à la main.
-- =====================================================================

update cases
   set commune = 'Paris 13e'
 where case_id = 'FR-2026-0151'
   and commune = 'Paris';

update cases
   set commune = 'Paris 18e'
 where case_id = 'FR-2026-0153'
   and commune = 'Paris';

insert into reviews (case_id, reviewed_by, decision, comment)
select 'FR-2026-0151', 'Adrien (GO correction)', 'validé'::review_decision,
       '[Correction 2026-12-15] GO-034 d''Adrien : commune « Paris 13e » (RM-20261215-03, ICI 08/12/2026) ; aucun autre champ modifié'
 where exists (select 1 from cases where case_id = 'FR-2026-0151' and commune = 'Paris 13e')
   and not exists (select 1 from reviews where case_id = 'FR-2026-0151' and comment like '[Correction 2026-12-15] GO-034 %');

insert into reviews (case_id, reviewed_by, decision, comment)
select 'FR-2026-0153', 'Adrien (GO correction)', 'validé'::review_decision,
       '[Correction 2026-12-15] GO-034 d''Adrien : commune « Paris 18e » (RM-20261215-04, franceinfo 10/12/2026) ; aucun autre champ modifié'
 where exists (select 1 from cases where case_id = 'FR-2026-0153' and commune = 'Paris 18e')
   and not exists (select 1 from reviews where case_id = 'FR-2026-0153' and comment like '[Correction 2026-12-15] GO-034 %');

-- Contrôle attendu après application (lecture seule ; journal du workflow, ligne APRÈS avec --affaire) :
--   FR-2026-0151 → commune « Paris 13e » ; statut « enquête », publication « publiée » inchangés
--   FR-2026-0153 → commune « Paris 18e » ; statut « enquête », publication « publiée » inchangés
-- Puis, au passage suivant de sny-clics : data/cases.json porte les deux arrondissements (commit « publication: évolution validée par l'éditeur »).

-- ROLLBACK (non exécuté ; à lancer à la main, en connaissance de cause) :
--   update cases set commune = 'Paris' where case_id = 'FR-2026-0151' and commune = 'Paris 13e';
--   update cases set commune = 'Paris' where case_id = 'FR-2026-0153' and commune = 'Paris 18e';
--   delete from reviews where case_id in ('FR-2026-0151', 'FR-2026-0153') and comment like '[Correction 2026-12-15] GO-034 %';
