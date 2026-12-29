-- =====================================================================
-- 041 — FR-2026-0155 (Étuz) : consigner le GO de la correction 039 pour que la carte la reprenne (projection ciblée existante). Même chemin que 032.
--
-- Constat (29/12/2026) : 039 a bien écrit « alternative aux poursuites » dans Neon (GO-039, run 52488493816), mais elle ne consignait pas la revue
-- « [Correction AAAA-MM-JJ] GO-NNN … » exigée par la convention de 032 : publier-evolutions ne sélectionne une correction de données d'une affaire
-- déjà publique que par cette revue (moins de 7 jours). Sans elle, la base a changé et la carte jamais.
--
-- Effet : au passage suivant de sny-clics, project-public --modifier FR-2026-0155 (déterministe, cette affaire seule, HOLD respecté) → QA → push → build.
-- La fiche ne change pas : elle attend la matière data/fiches-enrichissements/FR-2026-0155.json (sny-maj-fiches « enrichir ») et son APPROUVER.
-- Gardée (statut déjà corrigé, absence de la ligne) : une seconde exécution ne modifie rien. Appliquer : sny-correction-donnees, plan puis GO-041.
-- =====================================================================
insert into reviews (case_id, reviewed_by, decision, comment)
select 'FR-2026-0155', 'Adrien (GO correction)', 'validé'::review_decision,
       '[Correction 2026-12-29] GO-039 d''Adrien · statut « alternative aux poursuites » selon L''Est Républicain (15/12/2026) citant le parquet de Vesoul'
 where exists (select 1 from cases where case_id = 'FR-2026-0155' and statut_judiciaire = 'alternative aux poursuites'::statut_judiciaire)
   and not exists (select 1 from reviews where case_id = 'FR-2026-0155' and comment like '[Correction 2026-12-29] GO-039 %');
-- @attendu avant: statut = alternative aux poursuites
-- (Effet vérifié en aval : FR-2026-0155 sélectionnée par publier-evolutions et projetée dans data/cases.json.)
-- Contrôle (lecture seule) :
--   select reviewed_by, decision, left(comment, 60) from reviews where case_id = 'FR-2026-0155' order by reviewed_at desc limit 1;
-- ROLLBACK (non exécuté) :
--   delete from reviews where case_id = 'FR-2026-0155' and comment like '[Correction 2026-12-29] GO-039 %';
