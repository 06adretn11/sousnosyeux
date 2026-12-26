// =====================================================================
// scripts/lib/relais-social-db.mjs — le PORT de données du relais social, adossé à Neon. Du SQL et rien d'autre : toute la décision est dans relais-social.mjs.
// `sql` = le client tagged-template de scripts/lib/neon.mjs. Aucune écriture hors des trois tables du relais et du journal de diffusion.
// =====================================================================
import { REVUE_FICHE } from './fiche-page.mjs';
import { typeEtapeRelayee } from './social-editorial.mjs';
import { evolutionSignificative } from './diffusion-sociale.mjs';

const iso = (d) => (d instanceof Date ? d.toISOString() : d ?? null);
const iso8 = (v) => (v == null ? null : v instanceof Date ? v : new Date(v));

export const ledgerNeon = (sql) => ({
  lire: async (k, c) => (await sql`select * from diffusions_sociales where event_key = ${k} and canal = ${c}`)[0] || null,
  reserver: async (l) => (await sql`insert into diffusions_sociales (event_key, canal, type_event, case_id, etat, texte) values (${l.event_key}, ${l.canal}, ${l.type_event}, ${l.case_id}, 'reserve', ${l.texte}) on conflict do nothing returning event_key`).length === 1,
  maj: async (k, c, p) => sql`update diffusions_sociales set etat = coalesce(${p.etat ?? null}, etat), buffer_post_id = coalesce(${p.buffer_post_id ?? null}, buffer_post_id),
      soumis_at = coalesce(${iso(p.soumis_at)}::timestamptz, soumis_at), envoye_at = coalesce(${iso(p.envoye_at)}::timestamptz, envoye_at),
      permalien = coalesce(${p.permalien ?? null}, permalien), erreur = coalesce(${p.erreur ?? null}, erreur), updated_at = now() where event_key = ${k} and canal = ${c}`,
});

/**
 * UNE matière, UN candidat : un acte validé par la Maintenance n'est pas candidat quand une mise à jour de fiche approuvée du même dossier rapporte déjà une étape
 * du même type (même acte, chemin plus riche : le texte approuvé de la fiche). PURE, testée.
 */
export function dedoublonnerActes(candidats) {
  const dejaFiche = new Set(candidats.filter((c) => c.sous_type === 'fiche_evolution').map((c) => `${c.case_id}|${c.etape?.type_relais ?? c.etape?.type}`));
  return candidats.filter((c) => c.sous_type !== 'acte' || !dejaFiche.has(`${c.case_id}|${c.type_relais}`));
}

/**
 * Décisions d'état validées → candidats (PURE, testée). Clés historiques inchangées.
 *   · changement de statut qui PROGRESSE (evolutionSignificative) : « case_update » de statut (clé par statut, comme avant) ;
 *   · statut inchangé, absent, OU en recul (appel qui rend une condamnation non définitive…) : ACTE si typeEtapeRelayee le reconnaît (détention / liberté, procès, audience,
 *     appel, renvoi) — doctrine sociale du 11/12, C : une décision significative se relaie même sans progression du rang du statut ; clé « acte-<événement> » ;
 *   · autre changement de statut sans acte reconnu : « case_update » de statut, refusé ensuite comme non significatif (motif explicite, comme avant).
 * Issues favorables (relaxe, non-lieu, classement) : toujours exclues par STATUTS_DIFFUSABLES à l'évaluation (doctrine POC-09 conservée).
 */
export function repartirEtats(lignes) {
  const out = [];
  for (const m of lignes || []) {
    const change = m.apres != null && m.avant !== m.apres;
    const base = { type: 'case_update', case_id: m.case_id, event_id: m.event_id, statut_avant: m.avant, propose_at: iso8(m.propose_at), decide_at: iso8(m.decided_at), evenement_enregistre_at: iso8(m.enregistre_at), ps: m.ps, retire: !!m.retire };
    if (change && evolutionSignificative(m.avant, m.apres)) { out.push({ ...base, statut_apres: m.apres }); continue; }
    const t = typeEtapeRelayee({ type: ['appel', 'renvoi', 'audience'].includes(m.type) ? m.type : null, texte: m.libelle });
    if (t) out.push({ ...base, sous_type: 'acte', statut_apres: `acte-${String(m.event_id).slice(0, 8)}`, type_relais: t });
    else if (change) out.push({ ...base, statut_apres: m.apres });
  }
  return out;
}

export function portNeon(sql) {
  const prop = (r) => (r ? { ...r, proposal_id: String(r.proposal_id) } : null);
  // Migration 033 (additive) : présence lue UNE fois par processus. Absente ⇒ comportement d'avant, aucune erreur.
  let m033;
  const migration033 = async () => (m033 ??= (await sql`select to_regclass('public.relais_social_qualifications') is not null as q,
      exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'relais_social_propositions' and column_name = 'envoi_reclame_at') as r`)[0]);
  const colonneReclamation = async () => !!(await migration033()).r;
  return {
    /** T0 : ligne unique, lue telle quelle (jamais recalculée). null si absente ou si la table n'existe pas encore. */
    async t0() {
      const [ok] = await sql`select to_regclass('public.relais_social_config') is not null as ok`;
      if (!ok.ok) return null;
      return (await sql`select t0, mode, provenance from relais_social_config where id = 1`)[0] || null;
    },
    async tablesPresentes() {
      const [r] = await sql`select to_regclass('public.relais_social_config') is not null and to_regclass('public.relais_social_propositions') is not null and to_regclass('public.relais_social_exclusions') is not null and to_regclass('public.diffusions_sociales') is not null as ok`;
      return !!r.ok;
    },
    /**
     * T0 PROPRE À UN CANAL (Instagram = ligne 2 de relais_social_config, migration 027). null si absent. Le T0 global (ligne 1) n'est jamais lu ni modifié ici.
     */
    async t0Canal(canal) {
      if (canal !== 'instagram') return null;
      const [ok] = await sql`select to_regclass('public.relais_social_config') is not null as ok`;
      if (!ok.ok) return null;
      return (await sql`select t0, mode, provenance from relais_social_config where id = 2`)[0] || null;
    },
    /** Pose le T0 d'Instagram (horloge de la base, UNE fois ; immuable ensuite par trigger). null = déjà posé : inchangé. Échoue si la migration 027 n'est pas appliquée. */
    async initialiserT0Canal(canal, provenance) {
      if (canal !== 'instagram') throw new Error('canal inconnu');
      const r = await sql`insert into relais_social_config (id, mode, provenance) values (2, 'review', ${provenance}) on conflict (id) do nothing returning t0`;
      return r.length ? new Date(r[0].t0) : null;
    },
    /** Propositions Instagram d'un événement (clé `<base>#instagram:<empreinte>`), de la plus ancienne à la plus récente. */
    async propositionsInstagramDeEvenement(k) { return (await sql`select * from relais_social_propositions where starts_with(event_key, ${k + '#instagram:'}) order by created_at, event_key`).map(prop); },
    /** GO Instagram à exécuter : décision GO_I, pas encore résolue. (Les GO X / Facebook ont leur propre lecture : propositionsAvecGo ne renvoie JAMAIS un GO_I.) */
    async propositionsInstagramAvecGo() { return (await sql`select * from relais_social_propositions where decision = 'GO_I' and type_event <> 'fond' and resolution is null order by decided_at`).map(prop); },
    /** Horloge de la base : seule source de T0. */
    async maintenantBase() { return new Date((await sql`select now() as n`)[0].n); },
    async initialiserT0(provenance) {
      const r = await sql`insert into relais_social_config (id, mode, provenance) values (1, 'review', ${provenance}) on conflict (id) do nothing returning t0`;
      return r.length ? new Date(r[0].t0) : null; // null = déjà initialisé : T0 inchangé
    },

    /**
     * Candidats = événements dont TOUS les horodatages de départ sont ≥ T0 (la sélection SQL est un premier filtre ; evaluerCandidat re-contrôle chaque date).
     *   new_case    : découverte (new_case_proposals.created_at) · création de l'affaire (cases.created_at) · approbation de la fiche (reviews « [Fiche approuvée] » de la version courante)
     *   case_update : proposition de maintenance · décision Telegram · enregistrement de l'événement (case_events.recorded_at)
     */
    async candidats(t0) {
      const T = iso(t0);
      // PREMIÈRE MISE EN LIGNE (doctrine sociale du 11/12, D) : horodatage d'APPLICATION de la décision de publication (new_case_proposals.applied_at) — borne basse prouvée :
      // une affaire ne peut être servie avant que sa publication soit appliquée. Ce n'est PAS la preuve qu'elle est servie : celle-ci reste le contrôle HTTP 200 + empreinte de
      // la fiche à chaque évaluation. L'heure exacte du premier service n'est enregistrée nulle part (manque documenté) ; null ⇒ attente explicable, jamais le GO ni la création.
      const nouvelles = await sql`
        select c.case_id, c.created_at cree_at, c.publication_status::text ps, min(p.created_at) decouverte_at, min(p.applied_at) premiere_at,
               exists (select 1 from reviews r where r.case_id = c.case_id and r.decision = 'retirer') retire
          from cases c join new_case_proposals p on p.created_case_id = c.case_id and p.decision = 'ACCEPT'
         where c.created_at >= ${T}::timestamptz and p.created_at >= ${T}::timestamptz
         group by c.case_id, c.created_at, c.publication_status`;
      // Affaire déjà en base AVANT T0 mais PUBLIÉE après T0 par un GO « CRÉATION ET PUBLICATION » (création naturelle, PR 178 ; Saint-Genès FR-2026-0061, 03/12) :
      // nouvelle pour le public. Sa « création » est la publication décidée (horodatage du GO), sa découverte la proposition de publication. Rien d'antérieur à T0.
      const publiees = await sql`
        select c.case_id, min(p.decided_at) cree_at, c.publication_status::text ps, min(p.created_at) decouverte_at, min(p.applied_at) premiere_at,
               exists (select 1 from reviews r where r.case_id = c.case_id and r.decision = 'retirer') retire
          from cases c join new_case_proposals p on p.dedup_key like 'publication|' || c.case_id || '|creation|%' and p.decision = 'ACCEPT' and p.applied_at is not null
         where c.created_at < ${T}::timestamptz and p.created_at >= ${T}::timestamptz and p.decided_at >= ${T}::timestamptz
           and not exists (select 1 from new_case_proposals q where (q.dedup_key = 'publication|' || c.case_id or q.dedup_key like 'publication|' || c.case_id || '|%')
                             and q.decision = 'ACCEPT' and q.applied_at < ${T}::timestamptz)
         group by c.case_id, c.publication_status`;
      // PR 209 : une REpublication (GO de publication appliqué avant T0, quelle que soit la clé) n'est jamais une première mise en ligne ; et min(applied_at) ne peut que
      // vieillir la borne (une révision, un nouveau GO sur la fiche — table reviews — ou une proposition plus tardive ne la rajeunissent jamais).
      for (const n of publiees) if (!nouvelles.some((x) => x.case_id === n.case_id)) nouvelles.push(n);
      const ids = nouvelles.map((n) => n.case_id);
      const revues = ids.length ? await sql`select case_id, reviewed_by, decision::text decision, comment, reviewed_at from reviews where case_id = any(${ids}::text[]) and decision = 'validé' order by reviewed_at, review_id` : [];
      const sortie = nouvelles.map((n) => {
        const approbations = revues.filter((r) => r.case_id === n.case_id && /^Adrien/.test(r.reviewed_by || '') && REVUE_FICHE.test(r.comment || '') && REVUE_FICHE.exec(r.comment)[1] === n.case_id);
        const premiere = approbations[0] ?? null;
        return { type: 'new_case', case_id: n.case_id, decouverte_at: iso8(n.decouverte_at), cree_at: iso8(n.cree_at), premiere_mise_en_ligne_at: iso8(n.premiere_at), fiche_approuvee_at: iso8(premiere?.reviewed_at), fiche_hash: premiere ? REVUE_FICHE.exec(premiere.comment)[2] : null, ps: n.ps, retire: !!n.retire };
      });
      // DÉCISIONS D'ÉTAT validées après T0 (une seule lecture, 11/12 : auparavant deux) : réparties par repartirEtats (pure, testée).
      const etats = await sql`
        select p.proposal_id::text pid, p.case_id, p.statut_avant::text avant, p.statut_propose::text apres, p.created_at propose_at, p.decided_at,
               p.applied_event_id::text event_id, e.recorded_at enregistre_at, e.event_type::text type, e.libelle_public libelle, c.publication_status::text ps,
               exists (select 1 from reviews r where r.case_id = p.case_id and r.decision = 'retirer') retire
          from state_proposals p join cases c using (case_id) join case_events e on e.event_id = p.applied_event_id
         where p.decision = 'ACCEPT' and p.decided_by ilike '%Telegram%' and p.applied_event_id is not null
           and p.decided_at >= ${T}::timestamptz and e.recorded_at >= ${T}::timestamptz`;
      sortie.push(...repartirEtats(etats));
      // MISES À JOUR DE FICHE approuvées après T0 (même circuit de validation : proposition « APPROUVER CETTE VERSION » acceptée par l'éditeur + revue d'empreinte) : étapes judiciaires nouvelles sans changement de statut
      // (audience / appel annoncés, renvoi) et paroles de parents nouvelles. Elles restent des « case_update » (aucune migration) ; la clé d'événement porte l'empreinte de la version et l'élément.
      const fiches = await sql`
        select p.proposal_id::text pid, p.payload->'page'->>'case_id' case_id, p.payload->'page'->>'hash' hash, p.decided_at, jsonb_build_object('ajoutees', p.payload->'page'->'mise_a_jour'->'ajoutees', 'reactions_ajoutees', p.payload->'page'->'mise_a_jour'->'reactions_ajoutees') maj,
               -- De la mise à jour, seuls « ajoutees » et « reactions_ajoutees » servent ci-dessous. Seules les paroles du dossier servent ici, et seulement quand la mise à jour en ajoute (reactions_ajoutees > 0, nombre écrit par le générateur) :
               -- le dossier complet de chaque version acceptée pesait ~1,4 Mo par lecture (incident Neon 10/12/2026).
               case when jsonb_typeof(p.payload->'page'->'mise_a_jour'->'reactions_ajoutees') = 'number'
                    then case when (p.payload->'page'->'mise_a_jour'->'reactions_ajoutees')::numeric > 0
                    then jsonb_build_object('reactions', p.payload->'page'->'dossier'->'reactions', 'paroles', p.payload->'page'->'dossier'->'paroles') end end dossier,
               c.publication_status::text ps, exists (select 1 from reviews r where r.case_id = c.case_id and r.decision = 'retirer') retire,
               (select min(r.reviewed_at) from reviews r where r.case_id = p.payload->'page'->>'case_id' and r.decision = 'validé' and r.reviewed_by ilike 'Adrien%'
                   and r.comment like '[Fiche approuvée %' and r.comment like '%hash=' || (p.payload->'page'->>'hash') || '%') approuvee_at
          from new_case_proposals p join cases c on c.case_id = p.payload->'page'->>'case_id'
         where p.decision = 'ACCEPT' and p.decided_by ilike '%Telegram%' and p.payload->'page' ? 'mise_a_jour' and p.decided_at >= ${T}::timestamptz`;
      for (const f of fiches) {
        const base = { type: 'case_update', case_id: f.case_id, statut_avant: null, propose_at: iso8(f.decided_at), decide_at: iso8(f.decided_at), evenement_enregistre_at: iso8(f.approuvee_at), fiche_approuvee_at: iso8(f.approuvee_at), fiche_hash: f.hash, ps: f.ps, retire: !!f.retire };
        const h8 = String(f.hash).slice(0, 8);
        (f.maj?.ajoutees || []).filter((e) => ['audience', 'appel', 'renvoi'].includes(e.type)).forEach((e, k) => sortie.push({ ...base, sous_type: 'fiche_evolution', event_id: `fiche:${h8}:etape${k}`, statut_apres: `etape-${h8}-${k}`, etape: e }));
        // Détention / liberté (03/12) : clés PROPRES (« liberte-… »), pour ne jamais décaler les clés déjà émises des audiences, appels et renvois.
        (f.maj?.ajoutees || []).map((e) => ({ e, t: typeEtapeRelayee(e) })).filter(({ e, t }) => t && t !== e.type).forEach(({ e, t }, k) => sortie.push({ ...base, sous_type: 'fiche_evolution', event_id: `fiche:${h8}:liberte${k}`, statut_apres: `liberte-${h8}-${k}`, etape: { ...e, type_relais: t } }));
        if ((f.maj?.reactions_ajoutees || 0) > 0) [...(f.dossier?.reactions || []), ...(f.dossier?.paroles || [])].forEach((r, i) => { if (/d’enfant concerné/.test(r.acteur || '')) sortie.push({ ...base, sous_type: 'fiche_temoignage', event_id: `fiche:${h8}:parole${i}`, statut_apres: `parole-${h8}-${i}`, reaction: i, parole: { acteur: r.acteur ?? null, citations: r.citations ?? null, paraphrase: r.paraphrase ?? null } }); });
      }
      return dedoublonnerActes(sortie);
    },

    async propositionParEvenement(k) { return prop((await sql`select * from relais_social_propositions where event_key = ${k}`)[0]); },
    /** La proposition de base d'un événement ET ses compléments (clé `<base>#<canal>:<empreinte>`), de la plus ancienne à la plus récente. */
    async propositionsDeEvenement(k) { return (await sql`select * from relais_social_propositions where event_key = ${k} or starts_with(event_key, ${k + '#'}) order by created_at, event_key`).map(prop); },
    async propositionParCle(cle) { const r = await sql`select * from relais_social_propositions where proposal_id::text like ${cle + '%'}`; return r.length === 1 ? prop(r[0]) : null; },
    async creerProposition(p) {
      const r = await sql`insert into relais_social_propositions (event_key, case_id, type_event, identite, texte_x, texte_facebook, canaux_proposes, empreinte_x, empreinte_facebook, expire_at)
        values (${p.event_key}, ${p.case_id}, ${p.type_event}, ${JSON.stringify(p.identite)}::jsonb, ${p.texte_x}, ${p.texte_facebook}, ${p.canaux_proposes}::text[], ${p.empreinte_x}, ${p.empreinte_facebook}, ${iso(p.expire_at)}::timestamptz)
        on conflict (event_key) do nothing returning *`;
      return prop(r[0]);
    },
    /**
     * Envoi Telegram une seule fois : réclamation atomique avant l'appel (-1), identifiant réel après. Une réclamation abandonnée depuis > 30 min (passage interrompu
     * entre la réclamation et l'enregistrement de l'identifiant) est REPRISE, mais son issue est INCERTAINE (Telegram a pu recevoir le message) : le renvoi le dit.
     * L'âge se mesure à l'horodatage de la RÉCLAMATION (migration 033) ; sans la colonne, à la création (comportement d'avant).
     * @returns {Promise<false|{incertain:boolean}>}
     */
    async reclamerEnvoi(id) {
      const horo = await colonneReclamation();
      const repris = horo
        ? await sql`update relais_social_propositions set telegram_message_id = null where proposal_id = ${id}::uuid and telegram_message_id = -1 and coalesce(envoi_reclame_at, created_at) < now() - interval '30 minutes' returning 1 x`
        : await sql`update relais_social_propositions set telegram_message_id = null where proposal_id = ${id}::uuid and telegram_message_id = -1 and created_at < now() - interval '30 minutes' returning 1 x`;
      const ok = horo
        ? await sql`update relais_social_propositions set telegram_message_id = -1, envoi_reclame_at = now() where proposal_id = ${id}::uuid and telegram_message_id is null and decision is null returning 1 x`
        : await sql`update relais_social_propositions set telegram_message_id = -1 where proposal_id = ${id}::uuid and telegram_message_id is null and decision is null returning 1 x`;
      return ok.length === 1 ? { incertain: repris.length === 1 } : false;
    },
    async noterEnvoi(id, mid) { await sql`update relais_social_propositions set telegram_message_id = ${mid ?? -2} where proposal_id = ${id}::uuid`; },
    async libererEnvoi(id) { await sql`update relais_social_propositions set telegram_message_id = null where proposal_id = ${id}::uuid and telegram_message_id = -1`; },

    /** Une seule décision par proposition ; renvoie true si CE passage l'a enregistrée. */
    async decider(id, { decision, canaux, now, resolution }) {
      return (await sql`update relais_social_propositions set decision = ${decision}, canaux_autorises = ${canaux}::text[], decided_at = ${iso(now)}::timestamptz,
          resolution = ${resolution ?? null}, resolved_at = case when ${resolution ?? null}::text is not null then ${iso(now)}::timestamptz end
        where proposal_id = ${id}::uuid and decision is null returning 1 x`).length === 1;
    },
    /**
     * UN GO d'un réseau, AJOUTÉ à ceux déjà donnés sur la même proposition (GO Facebook puis GO X : les deux comptent). Refusé si la proposition est refermée (refus, expiration, GO périmé) ou si le réseau
     * a déjà son GO. Une proposition déjà « publiée » est rouverte pour le réseau ajouté (la confirmation et l'annonce de programmation sont à refaire). true = ce passage l'a enregistré.
     */
    async ajouterGo(id, { canaux, now }) {
      return (await sql`update relais_social_propositions p set
          canaux_autorises = u.c,
          decision = case when 'x' = any(u.c) and 'facebook' = any(u.c) then 'GO_XF' when 'x' = any(u.c) then 'GO_X' when 'facebook' = any(u.c) then 'GO_F' else 'GO_I' end,
          decided_at = coalesce(p.decided_at, ${iso(now)}::timestamptz), resolution = null, resolved_at = null, notif_programme_at = null, notif_publie_at = null
        from (select array(select distinct k from unnest(coalesce(q.canaux_autorises, '{}'::text[]) || ${canaux}::text[]) k order by k) c from relais_social_propositions q where q.proposal_id = ${id}::uuid) u
        where p.proposal_id = ${id}::uuid and p.decision is distinct from 'REFUS' and p.decision is distinct from 'EXPIREE'
          and (p.resolution is null or p.resolution = 'publie') and not (${canaux}::text[] <@ coalesce(p.canaux_autorises, '{}'::text[]))
        returning 1 x`).length === 1;
    },
    async propositionsExpirees(now) { return (await sql`select proposal_id::text proposal_id, case_id, telegram_message_id from relais_social_propositions where decision is null and expire_at < ${iso(now)}::timestamptz`); },
    /**
     * QUALIFICATION SOCIALE PAR MATIÈRE (migration 033) : une ligne par clé d'événement de BASE ; la première qualification est conservée, la dernière mise à jour.
     * Écriture SEULEMENT des matières dont la qualification a changé (aucune réécriture d'un état inchangé) : une lecture + au plus une écriture groupée par passage.
     */
    async qualificationsConnues(cles) { // lecture ciblée : les seules matières du passage (aucun parcours de table)
      if (!(await migration033()).q) return null;
      if (!cles?.length) return new Map();
      return new Map((await sql`select event_key, classe, motif from relais_social_qualifications where event_key = any(${cles}::text[])`).map((r) => [r.event_key, r]));
    },
    async enregistrerQualifications(lignes) {
      if (!lignes.length || !(await migration033()).q) return 0;
      const col = (k) => lignes.map((l) => l[k] ?? null);
      await sql`insert into relais_social_qualifications (event_key, case_id, type_event, sous_type, premiere_classe, premier_motif, classe, motif, etape)
        select * from unnest(${col('event_key')}::text[], ${col('case_id')}::text[], ${col('type_event')}::text[], ${col('sous_type')}::text[], ${col('classe')}::text[], ${col('motif')}::text[], ${col('classe')}::text[], ${col('motif')}::text[], ${col('etape')}::text[])
        on conflict (event_key) do update set classe = excluded.classe, motif = excluded.motif, etape = excluded.etape, maj_at = now()
        where relais_social_qualifications.classe is distinct from excluded.classe or relais_social_qualifications.motif is distinct from excluded.motif`;
      return lignes.length;
    },
    // --- Contenus de fond « Après les annonces » (relais-fond.mjs ; migration 037) ---------------------------------------------------------------
    /** true si les deux contraintes type_event acceptent 'fond' (migration 037 appliquée). Lecture du catalogue seulement. */
    async fondPossible() {
      const r = await sql`select conname, pg_get_constraintdef(oid) d from pg_constraint where conname in ('relais_social_propositions_type_event_check', 'diffusions_sociales_type_event_check')`;
      return r.length === 2 && r.every((x) => /'fond'/.test(x.d));
    },
    async propositionsFond(depuis) { return (await sql`select * from relais_social_propositions where type_event = 'fond' and created_at >= ${iso(depuis)}::timestamptz order by created_at`).map(prop); },
    async propositionsFondAvecGo() { return (await sql`select * from relais_social_propositions where type_event = 'fond' and decision like 'GO_%' and resolution is null order by decided_at`).map(prop); },
    /** Diffusions récentes, tous types (espacement) — canal, type, date seulement. */
    async diffusionsRecentes(depuis) { return sql`select event_key, canal, type_event, etat, created_at from diffusions_sociales where created_at >= ${iso(depuis)}::timestamptz`; },
    async propositionsAvecGo() { return (await sql`select * from relais_social_propositions where decision in ('GO_XF', 'GO_F', 'GO_X') and type_event <> 'fond' and resolution is null order by decided_at`).map(prop); },
    async resoudre(id, resolution) { await sql`update relais_social_propositions set resolution = ${resolution}, resolved_at = now() where proposal_id = ${id}::uuid and resolution is null`; },
    async noterNotif(id, quoi) {
      if (quoi === 'programme') await sql`update relais_social_propositions set notif_programme_at = now() where proposal_id = ${id}::uuid and notif_programme_at is null`;
      else await sql`update relais_social_propositions set notif_publie_at = now() where proposal_id = ${id}::uuid and notif_publie_at is null`;
    },
    async propositionsAConfirmer() { return (await sql`select * from relais_social_propositions where resolution = 'publie' and notif_publie_at is null and created_at > now() - interval '30 days'`).map(prop); },

    async exclusionsDe(k) { return new Set((await sql`select canal from relais_social_exclusions where event_key = ${k}`).map((r) => r.canal)); },
    async empreinteTexteExclue(canal, h) { return (await sql`select 1 x from relais_social_exclusions where canal = ${canal} and empreinte_texte = ${h}`).length > 0; },
    /** Lignes du journal de diffusion d'une affaire depuis `depuis` (pare-feu : le jour est jugé par l'appelant, en heure de Paris). */
    async diffusionsDeAffaire(case_id, depuis) { return sql`select event_key, canal, etat, created_at from diffusions_sociales where case_id = ${case_id} and created_at >= ${iso(depuis)}::timestamptz`; },
    async lignesOuvertes() { return sql`select * from diffusions_sociales where (etat in ('reserve', 'soumis', 'programme', 'envoye', 'verifie') and created_at > now() - interval '30 days')
      or (etat = 'echec' and buffer_post_id is not null and created_at > now() - interval '7 days')`; }, // échec distant : suivi 7 j (relance manuelle dans Buffer après reconnexion d'un canal)
    async etatsAffaires(ids) { return ids.length ? sql`select c.case_id, c.publication_status::text ps, exists (select 1 from reviews r where r.case_id = c.case_id and r.decision = 'retirer') retire from cases c where c.case_id = any(${ids}::text[])` : []; },
    async ledgerDe(k) { return (await sql`select 1 x from diffusions_sociales where event_key = ${k} limit 1`).length > 0; },
    /** RELANCE APRÈS ÉCHEC (data/relais-relancer.json) : la ligne « echec » d'un canal est ARCHIVÉE sous `<événement>#echec:<post>` (historique conservé, place libérée) ;
     *  aucune autre ligne n'est touchée (« envoye », « verifie » : jamais). @returns {Promise<boolean>} */
    async archiverEchec(k, canal) {
      return (await sql`update diffusions_sociales set event_key = ${k} || '#echec:' || left(coalesce(buffer_post_id, 'sans-post'), 8), updated_at = now()
        where event_key = ${k} and canal = ${canal} and etat = 'echec' returning 1 x`).length === 1;
    },
    /** Le GO Instagram d'un événement relancé ne bloque plus une nouvelle proposition : sa résolution est préfixée « relance: » (la décision elle-même est conservée). */
    async marquerRelanceInstagram(k) {
      return (await sql`update relais_social_propositions set resolution = 'relance: ' || coalesce(resolution, '')
        where starts_with(event_key, ${k + '#instagram:'}) and decision = 'GO_I' and coalesce(resolution, '') not like 'relance:%' returning 1 x`).length;
    },
    async exclure({ event_key, canal, motif, empreinte_texte = null, permalien = null }) {
      return (await sql`insert into relais_social_exclusions (event_key, canal, motif, empreinte_texte, permalien) values (${event_key}, ${canal}, ${motif}, ${empreinte_texte}, ${permalien}) on conflict do nothing returning 1 x`).length === 1;
    },
    async synthese() {
      const p = await sql`select coalesce(decision, case when resolution is null then 'EN_ATTENTE' else resolution end) etat, type_event, count(*)::int n from relais_social_propositions group by 1, 2 order by 1, 2`;
      const r = await sql`select coalesce(split_part(resolution, ':', 1), '(ouverte)') res, count(*)::int n from relais_social_propositions group by 1 order by 1`;
      const d = await sql`select canal, etat, count(*)::int n from diffusions_sociales group by 1, 2 order by 1, 2`;
      const x = await sql`select event_key, canal from relais_social_exclusions order by 1, 2`;
      return { propositions: p, resolutions: r, diffusions: d, exclusions: x };
    },
    /** LECTURE SEULE — ce qui est EN VOL au moment d'une fusion : propositions ouvertes (non expirées) et GO non encore exécutés, par type et gabarit du visuel validé. */
    async attenteDeploiement() {
      return sql`select type_event, case when decision like 'GO_%' then 'GO_EN_ATTENTE' else 'OUVERTE' end etat,
        coalesce(identite->'canaux'->'instagram'->>'gabarit', identite->>'gabarit', identite->'visuel'->>'gabarit', identite->'image'->>'gabarit', case when identite ? 'images' then 'sny-v2' end, '(non précisé)') gabarit,
        count(*)::int n, min(coalesce(decided_at, created_at)) plus_ancienne
        from relais_social_propositions where resolution is null and (decision like 'GO_%' or (decision is null and expire_at > now()))
        group by 1, 2, 3 order by 1, 2, 3`;
    },
  };
}
