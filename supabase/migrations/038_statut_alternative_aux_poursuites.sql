-- =====================================================================
-- 038 — Statut judiciaire générique « alternative aux poursuites ». Décision d'Adrien (26/12/2026, arbitrage Étuz FR-2026-0155).
--
-- Besoin : représenter une procédure CLOSE par le parquet après l'exécution d'une mesure alternative aux poursuites (contribution citoyenne,
-- composition pénale…), SANS jugement. Ce n'est ni une condamnation ni une relaxe : l'enum n'avait aucune valeur exacte, et « relaxe / non-lieu /
-- classement » affichait « Classé / Relaxé » en vert sur la carte. Valeur GÉNÉRIQUE (aucune exception propre à une affaire).
--
-- Additif : ADD VALUE ne retire ni ne renomme aucune valeur ; aucune ligne n'est modifiée par cette migration. La nouvelle valeur ne peut pas servir
-- dans la même transaction : l'affectation d'Étuz est la migration 039, à appliquer APRÈS celle-ci.
-- Rendu : carte (catégorie « slate », filtre et légende « Alternative aux poursuites »), fiche, Hubs et méthodologie — code de la même PR.
--
-- Appliquer : workflow sny-correction-donnees (plan, puis écriture avec GO-038), depuis la CI ; jamais à la main.
-- Le plan exécute l'ajout dans une transaction volontairement ANNULÉE et vérifie que la liste de l'enum est inchangée après l'essai.
-- =====================================================================

alter type statut_judiciaire add value if not exists 'alternative aux poursuites';

select enum_range(null::statut_judiciaire)::text as valeurs;

-- Contrôle attendu : la liste se termine par « alternative aux poursuites ». Vérifié par appliquer-correction APRÈS validation (échec sinon) :
-- @attendu enum apres: alternative aux poursuites
-- ROLLBACK : aucun retrait de valeur d'enum n'est possible sans recréer le type ; la valeur inutilisée est inerte.
