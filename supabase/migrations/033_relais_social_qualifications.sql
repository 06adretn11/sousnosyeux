-- 033 — Relais social : observabilité de la qualification (mandat « fiabilisation de bout en bout de la chaîne sociale », 10/12/2026).
-- ADDITIVE et idempotente (aucune donnée existante modifiée). Appliquée par `sny-diffusion` → action `appliquer-migration`.
--
-- 1. relais_social_qualifications : UNE ligne par matière éditoriale (clé d'événement de BASE, tous réseaux confondus). Écrite seulement quand la qualification
--    change (jamais de réécriture d'un état inchangé). `premiere_classe` = éligibilité au moment où le relais a vu la matière pour la première fois ;
--    `classe` = qualification courante. Classes : proposee | eligible | non_pertinente | documentaire | attente | dedupliquee | technique.
--    Aucun texte d'article, aucun nom : motifs abrégés tels que les journaux publics de la CI les affichent déjà.
-- 2. relais_social_propositions.envoi_reclame_at : horodatage de la RÉCLAMATION d'envoi Telegram (-1). Une réclamation abandonnée se juge à son âge réel,
--    pas à l'âge de la proposition.
create table if not exists relais_social_qualifications (
  event_key        text        primary key,
  case_id          text        not null,
  type_event       text        not null,
  sous_type        text,
  capte_at         timestamptz not null default now(),
  premiere_classe  text        not null,
  premier_motif    text,
  classe           text        not null,
  motif            text,
  etape            text,
  maj_at           timestamptz not null default now()
);
create index if not exists idx_relais_social_qualif_capte on relais_social_qualifications (capte_at);
alter table relais_social_propositions add column if not exists envoi_reclame_at timestamptz;
