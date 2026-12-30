-- =====================================================================
-- 044 — FR-2026-0005 (école maternelle Saint-Dominique, Paris 7e) : rattacher l'article franceinfo (avec AFP) du 14/11/2026 sur la sommation interpellative.
-- Autorisation de préparer : Adrien, 30/12/2026. Écriture seulement avec GO-044 (workflow sny-correction-donnees, plan puis écriture ; jamais à la main).
--
-- Constat (30/12/2026) : l'article est déjà versionné pour la fiche dans data/fiches-sources-extra.json (reprise ciblée), mais absent des sources de
-- l'affaire en base. Sans rattachement, il n'apparaît pas dans la liste publique des sources et le relais social le refuse (« source non rattachée à
-- cette affaire », lib/social-editorial.mjs). Article lu en entier le 30/12/2026 : lien canonique identique à l'URL ci-dessous, datePublished
-- 2026-11-14T11:12:08+01:00 (mis à jour 12:01), « franceinfo avec AFP », école maternelle Saint-Dominique du 7e arrondissement nommée. Accès libre.
-- Contenu (pour la matière qui suivra, pas pour cette correction) : sommation interpellative du 13/11 selon l'avocate de la famille ; Ville de Paris à
-- l'AFP (éléments transmis aux enquêteurs, engagement de transmettre aux familles les plannings vérifiés) ; compte rendu aux parents début novembre d'une
-- enquête de l'Inspection générale de la Ville (IGVP) ; erreurs de plannings reconnues par la Dasco selon le collectif de parents.
--
-- Ce qui change : 1 ligne `sources` (secondaire, accès contrôlé daté) + 1 revue « [Correction 2026-12-30] GO-044 » (convention de 032/041/042 : elle fait
-- reprendre l'affaire par la projection ciblée).
-- Ce qui ne change PAS : statut judiciaire (« mise en examen »), statut des faits, rôle, type, enfants, commune, publication_status, les 15 sources
-- existantes, la fiche (aucune étape ajoutée ici : la matière complémentaire suit le circuit sny-maj-fiches « enrichir » → proposition Telegram →
-- APPROUVER d'Adrien), aucune autre affaire.
-- Gardée (affaire et statut attendus ; URL absente de TOUTE affaire ; revue absente) : une seconde exécution ne modifie rien.
-- =====================================================================

insert into sources (case_id, url, media, publication_date, source_type, is_primary, access_checked_at)
select 'FR-2026-0005',
       'https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/periscolaire-a-paris-une-famille-de-l-ecole-saint-dominique-somme-la-mairie-de-fournir-les-plannings-des-animateurs_8282189.html',
       'franceinfo', date '2026-11-14', 'presse'::source_type, false, timestamptz '2026-12-30 00:00:00+00'
 where exists (select 1 from cases where case_id = 'FR-2026-0005' and statut_judiciaire = 'mise en examen'::statut_judiciaire)
   and not exists (select 1 from sources
                    where url = 'https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/periscolaire-a-paris-une-famille-de-l-ecole-saint-dominique-somme-la-mairie-de-fournir-les-plannings-des-animateurs_8282189.html');

insert into reviews (case_id, reviewed_by, decision, comment)
select 'FR-2026-0005', 'Adrien (GO correction)', 'validé'::review_decision,
       '[Correction 2026-12-30] GO-044 d''Adrien · source franceinfo (AFP) du 14/11/2026 rattachée : sommation interpellative, réponse de la Ville, enquête IGVP (statut inchangé)'
 where exists (select 1 from sources where case_id = 'FR-2026-0005'
                  and url = 'https://www.franceinfo.fr/societe/education/violences-dans-le-periscolaire/periscolaire-a-paris-une-famille-de-l-ecole-saint-dominique-somme-la-mairie-de-fournir-les-plannings-des-animateurs_8282189.html')
   and not exists (select 1 from reviews where case_id = 'FR-2026-0005' and comment like '[Correction 2026-12-30] GO-044 %');

-- @attendu avant: statut = mise en examen
-- @attendu avant: publication = publiée
-- @attendu apres: statut = mise en examen
-- @attendu apres: publication = publiée
-- Contrôle attendu (relevé du workflow avec --affaire FR-2026-0005) : sources N → N+1, sources vérifiées +1, statut/faits/rôle/type/enfants/commune inchangés.
-- Contrôle (lecture seule) :
--   select media, publication_date, is_primary from sources where case_id = 'FR-2026-0005' order by publication_date;
-- ROLLBACK (non exécuté ; à la main, en connaissance de cause) :
--   delete from reviews where case_id = 'FR-2026-0005' and comment like '[Correction 2026-12-30] GO-044 %';
--   delete from sources where case_id = 'FR-2026-0005' and url like 'https://www.franceinfo.fr/%_8282189.html';
