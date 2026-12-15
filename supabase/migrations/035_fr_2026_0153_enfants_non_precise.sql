-- =====================================================================
-- 035 — FR-2026-0153 (école Lamarck, Paris 18e) : enfants_concernes_public « 1 enfant » → « non précisé ». Remontée RM-20261215-05.
--
-- Vérification du 15/12/2026 (BFMTV avec AFP, 11/12/2026, lu en entier ; franceinfo, 10/12/2026, lu en entier) :
--   · le récit de la Ville porte sur UN enfant (alerte d'une famille en avril ; identification des deux agents les 19 et 23/11 « par l'enfant ») ;
--   · le parquet vise « une plainte de juin 2026, suivie de plusieurs signalements de novembre 2026 » (qualification juridique au singulier, qui n'est pas un décompte) ;
--   · le collectif SOS périscolaire annonce « une autre plainte » le 09/12 et une troisième à venir, SANS dire si elles concernent d'autres enfants ;
--   · « violences sexuelles envers des enfants » (Ville, collectif) est une formule générale, pas un décompte.
-- Ni « 1 enfant » (contredit par des plaintes supplémentaires d'origine non précisée) ni « plusieurs enfants » (inférence, rejetée par E5) n'est
-- établi. « non précisé » est une valeur EXISTANTE de l'enum ; aucun nombre n'est écrit (compatible avec l'arbitrage A1 provisoire : retrait des décomptes).
--
-- Ce qui ne change PAS : état judiciaire (« enquête »), statut des faits, rôle, type, commune (voir 034), publication_status (jamais assigné ici).
-- Toutes les instructions sont GARDÉES : une seconde exécution ne modifie rien.
-- Appliquer : workflow sny-correction-donnees, plan puis écriture avec la confirmation GO-035 donnée par Adrien ; jamais à la main.
-- =====================================================================

update cases
   set enfants_concernes_public = 'non précisé'::enfants_concernes_public
 where case_id = 'FR-2026-0153'
   and enfants_concernes_public = '1 enfant'::enfants_concernes_public;

insert into reviews (case_id, reviewed_by, decision, comment)
select 'FR-2026-0153', 'Adrien (GO correction)', 'validé'::review_decision,
       '[Correction 2026-12-15] GO-035 d''Adrien : enfants « non précisé » (RM-20261215-05, BFMTV/AFP 11/12/2026 : plaintes supplémentaires sans précision sur les enfants concernés)'
 where exists (select 1 from cases where case_id = 'FR-2026-0153' and enfants_concernes_public = 'non précisé'::enfants_concernes_public)
   and not exists (select 1 from reviews where case_id = 'FR-2026-0153' and comment like '[Correction 2026-12-15] GO-035 %');

-- Contrôle attendu (relevé APRÈS du workflow avec --affaire FR-2026-0153) : enfants « non précisé » ; statut « enquête », publication « publiée » inchangés.
-- ROLLBACK (non exécuté) :
--   update cases set enfants_concernes_public = '1 enfant'::enfants_concernes_public where case_id = 'FR-2026-0153' and enfants_concernes_public = 'non précisé'::enfants_concernes_public;
--   delete from reviews where case_id = 'FR-2026-0153' and comment like '[Correction 2026-12-15] GO-035 %';
