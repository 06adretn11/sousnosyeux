-- =====================================================================
-- 045 — FR-2026-0083 (Rouen) : nommer la crèche, déjà nommée publiquement par la Ville et par la presse.
-- PRÉPARÉE le 31/12/2026, NON EXÉCUTÉE. Écriture seulement avec GO-045 (workflow sny-correction-donnees, plan puis écriture ; jamais à la main).
--
-- Constat : l'affaire porte « Crèche non nommée ». La convention du corpus réserve « non nommée » aux établissements que les sources ne nomment pas.
-- Preuves lues : franceinfo 22/05/2026 (la Ville nomme la crèche municipale Pierre de Lune), Tendance Ouest 23/05, Paris Normandie 09/06 (déjà source de
-- l'affaire), ici 04/12, France 3 05/12.
--
-- Ce qui change : cases.etablissement « Crèche non nommée » → « Crèche Pierre de Lune » + 1 revue « [Correction 2026-12-31] GO-045 ».
-- Ce qui ne change PAS : statut judiciaire (« enquête »), statut des faits, rôle, type, enfants, commune, coordonnées, sources, publication_status, la fiche
-- (sa matière suit le circuit sny-maj-fiches « enrichir » → proposition → APPROUVER), aucune autre affaire.
-- Gardée (nom et statut attendus) : une seconde exécution ne modifie rien.
-- =====================================================================

update cases set etablissement = 'Crèche Pierre de Lune'
 where case_id = 'FR-2026-0083' and etablissement = 'Crèche non nommée' and statut_judiciaire = 'enquête'::statut_judiciaire;

insert into reviews (case_id, reviewed_by, decision, comment)
select 'FR-2026-0083', 'Adrien (GO correction)', 'validé'::review_decision,
       '[Correction 2026-12-31] GO-045 d''Adrien · établissement nommé « Crèche Pierre de Lune », nom rendu public par la Ville et la presse (statut inchangé)'
 where exists (select 1 from cases where case_id = 'FR-2026-0083' and etablissement = 'Crèche Pierre de Lune')
   and not exists (select 1 from reviews where case_id = 'FR-2026-0083' and comment like '[Correction 2026-12-31] GO-045 %');

-- @attendu avant: statut = enquête
-- @attendu avant: publication = publiée
-- @attendu apres: statut = enquête
-- @attendu apres: publication = publiée
-- Contrôle (lecture seule) :
--   select case_id, etablissement, statut_judiciaire, publication_status from cases where case_id = 'FR-2026-0083';
-- ROLLBACK (non exécuté ; à la main, en connaissance de cause) :
--   delete from reviews where case_id = 'FR-2026-0083' and comment like '[Correction 2026-12-31] GO-045 %';
--   update cases set etablissement = 'Crèche non nommée' where case_id = 'FR-2026-0083' and etablissement = 'Crèche Pierre de Lune';
