-- =====================================================================
-- 031 — POC-10 (école Volontaires, Paris 15e) : état « plainte » → « mise en examen » ; source JDD ajoutée. Décision d'Adrien (07/12/2026).
--
-- Origine : le JDD (11/10/2026, article lu en entier) rapporte qu'un animateur affecté à l'école Volontaires en décembre 2025, après avoir exercé à
-- l'école Saint-Dominique (7e), « a ensuite été mis en examen et placé en détention provisoire », dans une information judiciaire portant sur des faits
-- qui auraient été commis dans les deux écoles ; des familles de Volontaires avaient porté plainte avant février 2026.
--   · statut_judiciaire « plainte » → « mise en examen » (valeur EXISTANTE de l'enum). statut_des_faits, rôle, type, enfants : inchangés.
--   · Réserve conservée sur la fiche (inconnue) : aucune source lue ne dit que les trois plaintes rapportées en mars 2026 (ELLE, Le Parisien) visent
--     l'animateur mis en examen. Aucune issue de procédure n'est inférée ; la personne reste présumée innocente.
--   · Source JDD ajoutée (secondaire), contrôle d'accès daté : lu en entier le 05/12/2026.
--
-- Cette migration n'expose rien d'elle-même : la carte suit par la projection habituelle ; la fiche ne change qu'après APPROUVER de la mise à jour
-- rédigée (data/fiches-enrichissements/POC-10.json, workflow sny-maj-fiches « enrichir »), qui refuse de s'appliquer tant que la carte n'est pas
-- « mise en examen » (lib/enrichissement.mjs).
--
-- Toutes les instructions sont GARDÉES (valeur actuelle, absence de la ligne) : une seconde exécution ne modifie rien.
-- Appliquer : workflow sny-correction-donnees (plan, puis écriture avec GO-031), depuis la CI ; jamais à la main.
-- =====================================================================

update cases
   set statut_judiciaire = 'mise en examen'::statut_judiciaire
 where case_id = 'POC-10'
   and statut_judiciaire = 'plainte'::statut_judiciaire;

insert into sources (case_id, url, media, publication_date, source_type, is_primary, access_checked_at)
select 'POC-10',
       'https://www.lejdd.fr/Societe/scandale-du-periscolaire-nouvelle-plainte-contre-des-responsables-parisiens-185787',
       'Le JDD', date '2026-10-11', 'presse'::source_type, false, timestamptz '2026-12-05 00:00:00+00'
 where not exists (select 1 from sources where case_id = 'POC-10'
                    and url = 'https://www.lejdd.fr/Societe/scandale-du-periscolaire-nouvelle-plainte-contre-des-responsables-parisiens-185787');

-- Contrôle attendu après application (lecture seule) :
--   select case_id, statut_judiciaire, statut_des_faits, publication_status from cases where case_id = 'POC-10';   → mise en examen · (inchangé) · publiée
--   select media, publication_date, is_primary from sources where case_id = 'POC-10' order by publication_date;     → 4 lignes dont Le JDD 2026-10-11

-- ROLLBACK (non exécuté ; à lancer à la main, en connaissance de cause) :
--   update cases set statut_judiciaire = 'plainte'::statut_judiciaire where case_id = 'POC-10' and statut_judiciaire = 'mise en examen'::statut_judiciaire;
--   delete from sources where case_id = 'POC-10' and url like 'https://www.lejdd.fr/Societe/scandale-du-periscolaire-%';
