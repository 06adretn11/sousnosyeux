-- 036 — Relais social : contenus de fond « Après les annonces » (mission du 23/12/2026).
-- NON APPLIQUÉE. À appliquer seulement sur GO explicite, par `sny-diffusion` → action `appliquer-migration`.
--
-- ADDITIVE et idempotente : élargit les deux contraintes CHECK sur type_event pour accepter 'fond' (proposition sociale qui ne porte sur aucune
-- fiche affaire, mais sur la matière validée d'un territoire : data/pages-editoriales/paris.json). Aucune donnée existante n'est modifiée.
-- Tant que cette migration n'est pas appliquée, scripts/lib/relais-fond.mjs constate l'absence ('fondPossible' = false) et ne propose RIEN.
-- Le code reste en plus derrière le drapeau SNY_RELAIS_FOND=1 (désactivé par défaut).
--
-- case_id d'une ligne de fond : 'territoire:<slug>' (aucune clé étrangère vers cases : la colonne n'en a pas).
-- Les GO d'actualité (propositionsAvecGo / propositionsInstagramAvecGo) excluent explicitement type_event = 'fond' : les deux circuits ne se mélangent pas.

alter table relais_social_propositions drop constraint if exists relais_social_propositions_type_event_check;
alter table relais_social_propositions add constraint relais_social_propositions_type_event_check
  check (type_event in ('new_case', 'case_update', 'fond'));

alter table diffusions_sociales drop constraint if exists diffusions_sociales_type_event_check;
alter table diffusions_sociales add constraint diffusions_sociales_type_event_check
  check (type_event in ('new_case', 'case_update', 'fond'));
