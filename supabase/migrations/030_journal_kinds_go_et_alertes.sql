-- =====================================================================
-- 030 — telegram_journal : admettre les kinds réellement écrits par le code (05/12/2026, maîtrise de l'exécution éditoriale).
--
-- Constat (dépôt) : la contrainte de 019 n'admet que passage, clic, clic_echec, clic_ignore, test_envoye, test_recu, application. Le code écrit aussi
--   · clic_abandonne (scripts/telegram-v0.mjs : clic dont les reprises sont épuisées ou la rétention dépassée) ;
--   · alerte (scripts/alerte-clic.mjs : dédoublonnage des alertes Telegram sur 6 h).
-- journaliser() avale l'erreur d'insertion : un GO abandonné disparaît sans trace et une alerte n'est jamais dédoublonnée.
-- À vérifier en lecture avant écriture (contrôle en bas) : la contrainte a pu être modifiée en production hors migration.
--
-- ADDITIVE ET IDEMPOTENTE : la nouvelle contrainte contient toutes les valeurs de l'ancienne. Aucune ligne n'est modifiée.
-- Appliquer : workflow sny-correction-donnees (plan, puis écriture avec GO-030), depuis la CI ; jamais à la main.
-- ROLLBACK : rétablir la liste de 019 (refusera les nouvelles lignes clic_abandonne / alerte déjà écrites : les supprimer d'abord).
-- =====================================================================

alter table telegram_journal drop constraint if exists telegram_journal_kind_check;
alter table telegram_journal add constraint telegram_journal_kind_check
  check (kind in ('passage', 'clic', 'clic_echec', 'clic_ignore', 'clic_abandonne', 'test_envoye', 'test_recu', 'application', 'alerte'));

-- Contrôle (lecture seule)
select pg_get_constraintdef(oid) as definition from pg_constraint where conname = 'telegram_journal_kind_check';
