-- =====================================================================
-- 032 — POC-10 : consigner le GO de la correction 031 pour que la carte la reprenne (projection ciblée existante).
--
-- Constat (07/12/2026) : 031 a bien écrit « mise en examen » et la source JDD dans Neon, mais aucune étape ne projette une correction de données d'une
-- affaire DÉJÀ publique : publier-evolutions ne sélectionnait que les décisions Telegram appliquées. Correctif (même PR) : il sélectionne aussi les
-- affaires publiées portant une revue « [Correction AAAA-MM-JJ] GO-NNN … » de moins de 7 jours. Cette migration pose cette revue pour 031.
-- Convention : toute correction d'une affaire déjà publique consigne désormais cette revue dans sa propre migration.
--
-- Effet : au passage suivant de sny-clics, project-public --modifier POC-10 (déterministe, cette affaire seule, HOLD respecté) → QA → push → build.
-- La fiche ne change pas : elle attend la mise à jour rédigée (data/fiches-enrichissements/POC-10.json) et son APPROUVER.
-- Gardée (absence de la ligne) : une seconde exécution ne modifie rien. Appliquer : sny-correction-donnees, plan puis GO-032.
-- =====================================================================

insert into reviews (case_id, reviewed_by, decision, comment)
select 'POC-10', 'Adrien (GO correction)', 'validé'::review_decision,
       '[Correction 2026-12-07] GO-031 d''Adrien : « GO, tout enchaîner » · état « mise en examen » selon le JDD (11/10/2026), source JDD ajoutée'
 where exists (select 1 from cases where case_id = 'POC-10' and statut_judiciaire = 'mise en examen'::statut_judiciaire)
   and not exists (select 1 from reviews where case_id = 'POC-10' and comment like '[Correction 2026-12-07] GO-031 %');

-- Contrôle (lecture seule) :
--   select reviewed_by, decision, left(comment, 60) from reviews where case_id = 'POC-10' order by reviewed_at desc limit 1;
-- ROLLBACK (non exécuté) :
--   delete from reviews where case_id = 'POC-10' and comment like '[Correction 2026-12-07] GO-031 %';
