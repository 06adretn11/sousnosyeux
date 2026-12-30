-- =====================================================================
-- 043 — FR-2026-0069 (collège Saint-François-Xavier, Ustaritz) : corriger la date de publication de la dépêche Anadolu (01/05/2025 → 04/05/2025).
-- Principe validé par Adrien le 30/12/2026. Écriture seulement avec GO-043 (workflow sny-correction-donnees, plan puis écriture ; jamais à la main).
--
-- Constat : la source Anadolu de l'affaire porte la date du 01/05/2025, mais la dépêche ne peut pas être antérieure au fait qu'elle rapporte.
-- Page lue le 29/12/2026 : datePublished 2025-05-04T20:30:23 (métadonnées), affichée « 04 Mai 2025 • Mise à jour : 05 Mai 2025 » ;
-- le corps rapporte : « Une enquête préliminaire a été ouverte par le parquet de Bayonne vendredi » (vendredi 2 mai 2025). Accès libre.
--
-- Ce qui change : la date de CETTE seule ligne `sources` (affaire + URL Anadolu + ancienne date), plus 1 revue « [Correction 2026-12-30] GO-043 ».
-- Comme pour 032/041/042, c'est cette revue qui fait reprendre l'affaire par la projection ciblée (publier-evolutions → project-public --modifier
-- FR-2026-0069 → QA → push).
-- Ce qui ne change PAS : la date d'ouverture de l'enquête (02/05/2025, étape de la fiche), le statut, les faits, le rôle, le type, les enfants,
-- la commune, publication_status, la source ELLE (datée du 01/05/2025 : incertitude signalée, rien n'est déduit de la date d'Anadolu), aucune autre affaire.
-- Fiche : aucune correction nécessaire. La fiche approuvée ne cite pas la dépêche Anadolu (étape « enquête » sourcée par ELLE + Sud Ouest).
-- Gardée (affaire, URL et ancienne date attendues ; revue absente) : une seconde exécution ne modifie rien.
-- =====================================================================

update sources
   set publication_date = date '2025-05-04',
       access_checked_at = timestamptz '2026-12-29 00:00:00+00'
 where case_id = 'FR-2026-0069'
   and url = 'https://www.aa.com.tr/fr/monde/france-plaintes-pour-violences-physiques-et-sexuelles-dans-un-college-prive-catholique-a-Ustaritz/3557049'
   and publication_date = date '2025-05-01';

insert into reviews (case_id, reviewed_by, decision, comment)
select 'FR-2026-0069', 'Adrien (GO correction)', 'validé'::review_decision,
       '[Correction 2026-12-30] GO-043 d''Adrien · date de la dépêche Anadolu corrigée (04/05/2025, métadonnées et page lues) ; enquête du 02/05/2025 et source ELLE inchangées'
 where exists (select 1 from sources where case_id = 'FR-2026-0069'
                  and url = 'https://www.aa.com.tr/fr/monde/france-plaintes-pour-violences-physiques-et-sexuelles-dans-un-college-prive-catholique-a-Ustaritz/3557049'
                  and publication_date = date '2025-05-04')
   and not exists (select 1 from reviews where case_id = 'FR-2026-0069' and comment like '[Correction 2026-12-30] GO-043 %');

-- @attendu avant: statut = enquête
-- @attendu avant: publication = publiée
-- @attendu apres: statut = enquête
-- @attendu apres: publication = publiée
-- Contrôle attendu (relevé du workflow avec --affaire FR-2026-0069) : nombre de sources inchangé, statut/faits/rôle/type/enfants/commune inchangés.
-- Contrôle (lecture seule) :
--   select media, publication_date from sources where case_id = 'FR-2026-0069' order by publication_date;
-- ROLLBACK (non exécuté) :
--   update sources set publication_date = date '2025-05-01' where case_id = 'FR-2026-0069'
--     and url = 'https://www.aa.com.tr/fr/monde/france-plaintes-pour-violences-physiques-et-sexuelles-dans-un-college-prive-catholique-a-Ustaritz/3557049';
--   delete from reviews where case_id = 'FR-2026-0069' and comment like '[Correction 2026-12-30] GO-043 %';
