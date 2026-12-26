-- =====================================================================
-- 036 — FR-2026-0153 (école Lamarck, Paris 18e) : enfants_concernes_public « 1 enfant » → « plusieurs enfants ». Remontée RM-20261215-05.
-- REMPLACE la migration 035 (« non précisé »), jamais appliquée et retirée du dépôt : sa recommandation reposait sur une recherche incomplète.
--
-- Vérification du 15/12/2026 :
--   · ICI, 10/12/2026 (lu en entier ; informations recueillies par l'AFP) : selon le collectif SOS périscolaire, cinq enfants de cette école du 18e
--     ont parlé, « à des degrés divers » ; la Ville, elle, évoque un enfant. Repris par Le Dauphiné Libéré (10/12 : « au moins cinq enfants »).
--   · BFMTV/AFP, 11/12/2026 (lu en entier) : plainte de juin, une autre le 09/12, une troisième à venir (collectif) ; plusieurs signalements de
--     novembre (parquet).
-- « plusieurs enfants » est ainsi rapporté par une source publique attribuée (le collectif, via l'AFP), cohérent avec les plaintes multiples ; ce n'est
-- pas une inférence. Aucun nombre n'est écrit (arbitrage A1 provisoire : retrait des décomptes) ; la fiche attribue l'information au collectif.
--
-- Ce qui ne change PAS : état judiciaire (« enquête »), statut des faits (« allégué »), rôle, type, commune (voir 034), publication_status (jamais assigné ici).
-- Toutes les instructions sont GARDÉES : une seconde exécution ne modifie rien.
-- Appliquer : workflow sny-correction-donnees, plan puis écriture avec la confirmation GO-036 donnée par Adrien ; jamais à la main.
-- =====================================================================

update cases
   set enfants_concernes_public = 'plusieurs enfants'::enfants_concernes_public
 where case_id = 'FR-2026-0153'
   and enfants_concernes_public = '1 enfant'::enfants_concernes_public;

insert into reviews (case_id, reviewed_by, decision, comment)
select 'FR-2026-0153', 'Adrien (GO correction)', 'validé'::review_decision,
       '[Correction 2026-12-15] GO-036 d''Adrien : enfants « plusieurs enfants » (RM-20261215-05, ICI 10/12/2026 : selon le collectif SOS périscolaire, interrogé par l''AFP)'
 where exists (select 1 from cases where case_id = 'FR-2026-0153' and enfants_concernes_public = 'plusieurs enfants'::enfants_concernes_public)
   and not exists (select 1 from reviews where case_id = 'FR-2026-0153' and comment like '[Correction 2026-12-15] GO-036 %');

-- Contrôle attendu (relevé APRÈS du workflow avec --affaire FR-2026-0153) : enfants « plusieurs enfants » ; statut « enquête », publication « publiée » inchangés.
-- ROLLBACK (non exécuté) :
--   update cases set enfants_concernes_public = '1 enfant'::enfants_concernes_public where case_id = 'FR-2026-0153' and enfants_concernes_public = 'plusieurs enfants'::enfants_concernes_public;
--   delete from reviews where case_id = 'FR-2026-0153' and comment like '[Correction 2026-12-15] GO-036 %';
