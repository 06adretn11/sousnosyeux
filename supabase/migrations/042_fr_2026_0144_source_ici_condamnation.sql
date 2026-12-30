-- =====================================================================
-- 042 — FR-2026-0144 (école Marcel-Touchard, Saint-Aubin-lès-Elbeuf) : rattacher l'article ICI du 07/12/2026 (19h29) qui rapporte la décision.
-- Autorisation de préparer : Adrien, 29/12/2026. Écriture seulement avec GO-042 (workflow sny-correction-donnees, plan puis écriture ; jamais à la main).
--
-- Constat (contre-recette du 29/12/2026) : l'étape de la fiche qui rapporte la condamnation du 07/12 cite la page de la COMMUNE sur ici.fr
-- (https://www.ici.fr/normandie/seine-maritime-76/saint-aubin-les-elbeuf, datée du 09/11/2026), pas l'article ; une source du 09/11 ne peut pas porter
-- un fait du 07/12. L'article est absent des sources de l'affaire : la correction de fiche est refusée (« source non rattachée à l'affaire »).
-- Article vérifié le 29/12/2026 (page lue) : lien canonique identique à l'URL ci-dessous, datePublished 2026-12-07T19:29:18+01:00, éditeur ici.fr
-- (ICI Normandie), commune Saint-Aubin-lès-Elbeuf et école Marcel-Touchard nommées, « reconnu coupable ce lundi 7 décembre ». Accès libre.
--
-- Ce qui change : 1 ligne `sources` (secondaire, accès contrôlé daté) + 1 revue « [Correction 2026-12-29] GO-042 » (convention de 032/041 : c'est elle qui fait
-- reprendre l'affaire par la projection ciblée — publier-evolutions → project-public --modifier FR-2026-0144 → QA → push).
-- Ce qui ne change PAS : statut judiciaire (déjà « condamnation non définitive »), statut des faits, rôle, type, enfants, commune, publication_status,
-- les 6 sources existantes (aucune n'est retirée ni modifiée, y compris la page de commune : l'historique reste), aucune autre affaire.
-- La fiche ne change pas ici : sa correction (data/fiches-enrichissements/FR-2026-0144.json, source de l'étape remplacée par cet article) devient recevable
-- après la projection, puis suit le circuit sny-maj-fiches « enrichir » → proposition Telegram → APPROUVER d'Adrien.
-- Gardée (affaire et statut attendus ; URL absente de TOUTE affaire ; revue absente) : une seconde exécution ne modifie rien.
-- =====================================================================

insert into sources (case_id, url, media, publication_date, source_type, is_primary, access_checked_at)
select 'FR-2026-0144',
       'https://www.ici.fr/normandie/seine-maritime-76/saint-aubin-les-elbeuf/un-animateur-periscolaire-condamne-a-18-mois-de-prison-ferme-pour-avoir-filme-12-fillettes-a-leur-insu-pres-de-rouen-1601397',
       'ici', date '2026-12-07', 'presse'::source_type, false, timestamptz '2026-12-29 00:00:00+00'
 where exists (select 1 from cases where case_id = 'FR-2026-0144' and statut_judiciaire = 'condamnation non définitive'::statut_judiciaire)
   and not exists (select 1 from sources
                    where url = 'https://www.ici.fr/normandie/seine-maritime-76/saint-aubin-les-elbeuf/un-animateur-periscolaire-condamne-a-18-mois-de-prison-ferme-pour-avoir-filme-12-fillettes-a-leur-insu-pres-de-rouen-1601397');

insert into reviews (case_id, reviewed_by, decision, comment)
select 'FR-2026-0144', 'Adrien (GO correction)', 'validé'::review_decision,
       '[Correction 2026-12-29] GO-042 d''Adrien · source ICI du 07/12/2026 (19h29) rattachée : article qui rapporte la décision du 07/12 (statut inchangé)'
 where exists (select 1 from sources where case_id = 'FR-2026-0144'
                  and url = 'https://www.ici.fr/normandie/seine-maritime-76/saint-aubin-les-elbeuf/un-animateur-periscolaire-condamne-a-18-mois-de-prison-ferme-pour-avoir-filme-12-fillettes-a-leur-insu-pres-de-rouen-1601397')
   and not exists (select 1 from reviews where case_id = 'FR-2026-0144' and comment like '[Correction 2026-12-29] GO-042 %');

-- @attendu avant: statut = condamnation non définitive
-- @attendu avant: publication = publiée
-- @attendu apres: statut = condamnation non définitive
-- @attendu apres: publication = publiée
-- Contrôle attendu (relevé du workflow avec --affaire FR-2026-0144) : sources N → N+1, sources vérifiées +1, statut/faits/rôle/type/enfants/commune inchangés.
-- Contrôle (lecture seule) :
--   select media, publication_date, is_primary from sources where case_id = 'FR-2026-0144' order by publication_date;
-- ROLLBACK (non exécuté ; à la main, en connaissance de cause) :
--   delete from reviews where case_id = 'FR-2026-0144' and comment like '[Correction 2026-12-29] GO-042 %';
--   delete from sources where case_id = 'FR-2026-0144' and url like 'https://www.ici.fr/%-1601397';
