-- =====================================================================
-- 039 — FR-2026-0155 (périscolaire d'Étuz) : « relaxe / non-lieu / classement » → « alternative aux poursuites ». Décision d'Adrien (26/12/2026).
--
-- Origine : L'Est Républicain (15/12/2026, article lu), citant le parquet de Vesoul : la réponse pénale retenue a imposé au mis en cause le paiement
-- d'une contribution citoyenne ; la procédure a été clôturée après ce paiement, le 28 janvier 2026. Aucun jugement : ni condamnation ni relaxe.
--   · statut_judiciaire : valeur créée par la migration 038 (à appliquer AVANT). statut_des_faits, rôle, type, enfants, publication : inchangés.
--   · L'enquête « en découverte des causes de la mort » (gendarmes de Marnay, décembre 2026) reste une étape DISTINCTE de la chronologie de la fiche ;
--     aucun lien entre les deux procédures n'est établi par les sources lues.
--
-- La carte suit par la projection habituelle. La fiche ne change qu'après APPROUVER de la matière data/fiches-enrichissements/FR-2026-0155.json
-- (workflow sny-maj-fiches « enrichir ») : son bloc `etat` est refusé tant que la carte n'affiche pas « alternative aux poursuites ».
--
-- Gardée (valeur actuelle) : une seconde exécution ne modifie rien.
-- Appliquer : workflow sny-correction-donnees (plan, puis écriture avec GO-039), affaire FR-2026-0155, depuis la CI ; jamais à la main.
-- =====================================================================

update cases
   set statut_judiciaire = 'alternative aux poursuites'::statut_judiciaire
 where case_id = 'FR-2026-0155'
   and statut_judiciaire = 'relaxe / non-lieu / classement'::statut_judiciaire;

-- Contrôle attendu (journal du workflow, AVANT/APRÈS) : statut « alternative aux poursuites », publication inchangée.
-- Vérifié par appliquer-correction (--affaire FR-2026-0155 requis) : AVANT refusé si le statut n'est pas celui-ci ; APRÈS asserté DANS la
-- transaction (un UPDATE à 0 ligne l'annule, dès le plan) puis relu après validation.
-- @attendu avant: statut = relaxe / non-lieu / classement
-- @attendu apres: statut = alternative aux poursuites
-- ROLLBACK (non exécuté) :
--   update cases set statut_judiciaire = 'relaxe / non-lieu / classement'::statut_judiciaire where case_id = 'FR-2026-0155' and statut_judiciaire = 'alternative aux poursuites'::statut_judiciaire;
