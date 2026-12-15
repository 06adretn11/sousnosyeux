# Chantier B — Maintenance corrective Paris (15/12/2026)

> Chantier séparé de la PR 218 (Growth : pages Ressources parents et hub Paris), qu'il ne retarde pas. Point de départ : les 11 remontées
> RM-20261215-01 à 11 enregistrées au registre sur la branche `feat/growth-parents-paris` (PR 218, **non fusionnée**, lue sans être modifiée).
> **Rien n'est publié, écrit en base, ni envoyé par cette PR.** Chaque correction passe par son circuit existant et son GO.

## 1. Ce que contient cette PR

| Fichier | Rôle | Effet à la fusion |
|---|---|---|
| `data/fiches-sources-extra.json` | Sources versionnées des reprises ciblées : FR-2026-0151 (ICI et franceinfo du 08/12), FR-2026-0005 (franceinfo du 14/11). Changement **identique** à celui de la PR 218 : les deux PR fusionnent sans conflit sur ce fichier. | Aucun : lu seulement par `sny-maj-fiches` avec `regenerer`. |
| `supabase/migrations/034_paris_arrondissements_0151_0153.sql` | Commune « Paris 13e » (FR-2026-0151) et « Paris 18e » (FR-2026-0153). | Aucun : appliquée seulement par `sny-correction-donnees` avec `GO-034`. |
| `scripts/appliquer-correction.mjs` | Relevé AVANT/APRÈS enrichi du champ public `commune` (preuve de la migration 034). | Aucun écrit nouveau. |
| `scripts/lire-discovery-alias.mjs` + `.github/workflows/sny-lecture-discovery.yml` | Lecture **seule** de la file Discovery par alias (§4). | Aucun : déclenchement manuel, **après accord d'Adrien** sur la requête. |
| ce document | Suivi des 11 remontées, propositions, arbitrages. | — |

**Pourquoi la fusion d'abord** : `sny-maj-fiches` (reprise) et `sny-correction-donnees` lisent les fichiers du dépôt sur `main` ; un nouveau
workflow (`sny-lecture-discovery`) ne peut être déclenché qu'une fois présent sur la branche par défaut. Les trois reprises, la migration et la
lecture Discovery attendent donc la fusion de cette PR par Adrien.

**Statuts du registre** : les entrées RM-20261215-* n'existent dans `docs/referentiel/REMONTEES.md` que sur la branche de la PR 218. Les y
modifier ici créerait un conflit entre les deux PR. Le suivi vit donc au §2 ; il sera reporté dans le registre (`statut`, `resultat`,
`mis_a_jour_le`) dès que la PR 218 sera fusionnée, par une PR de suivi.

## 2. État des 11 remontées

Étapes séparées : **E** enregistrement · **Q** qualification · **P** proposition (candidate, migration ou requête prête) · **V** validation (clic ou GO d'Adrien) · **Pub** publication (site servi relu).

| RM | Objet | E | Q | P | V | Pub | Statut | Prochaine étape réelle |
|---|---|---|---|---|---|---|---|---|
| 01 | FR-0151 « Situation judiciaire » = enquête de la Ville | ✅ 15/12 | ✅ (E3/E2) | ⏳ sources versionnées ici ; reprise après fusion | — | — | `en_correction` | fusion → `sny-maj-fiches case=FR-2026-0151 regenerer=true` → contrôle §3.1 → APPROUVER |
| 02 | FR-0151 Tolbiac, neuf agents sur deux structures | ✅ | ✅ (E1/E2) | ⏳ même reprise que 01 | — | — | `en_correction` | idem 01 (une seule régénération) |
| 03 | FR-0151 commune sans arrondissement | ✅ | ✅ **requalifiée** : circuit « donnée en base » (la qualification automatique proposait à tort `sny-maj-fiches`) | ✅ migration 034 (garde-fous conformes) | — | — | `en_correction` | fusion → plan CI → `GO-034` |
| 04 | FR-0153 commune sans arrondissement | ✅ | ✅ **requalifiée** : idem 03 | ✅ migration 034 | — | — | `en_correction` | idem 03 |
| 05 | FR-0153 attribution nominative au parquet ; état sans source ; « 1 enfant » | ✅ | ✅ (E2/E3) | ❌ E2 non vérifiable d'ici (§3.2) | — | — | `attente_arbitrage` | arbitrage A-1 (§5) |
| 06 | FR-0005 sommation du 13/11, plainte annoncée | ✅ | ✅ **requalifiée** : reprise ciblée (source nouvelle lue), et non enrichissement rédigé | ⏳ source versionnée ici ; reprise après fusion | — | — | `en_correction` | fusion → `sny-maj-fiches case=FR-2026-0005 regenerer=true` → contrôle §3.3 |
| 07 | FR-0005 inspection restituée début novembre | ✅ | ✅ (E4/E2) | ⏳ même reprise que 06 | — | — | `en_correction` | idem 06 ; dates du Monde après arbitrage A-3 |
| 08 | FR-0008 Boulard, interpellation du 7 juillet | ✅ | ✅ (E2/E1) | — | — | — | `attente_arbitrage` | lecture du passage du Monde par Adrien (A-3) ; hors reprise de ce chantier |
| 09 | Grands Champs, second dossier (directeur du périscolaire) | ✅ | ✅ (E1, affaire sœur : rôle distinct de FR-0003, jamais fusionnée) | ⏳ requête Discovery prête (§4) | ⏳ accord d'Adrien sur la requête | — | `qualifiee` | accord → fusion → lecture → revue Discovery si absente |
| 10 | Sarrette, Gutenberg, Alleray hors carte | ✅ | ✅ **requalifiée** : circuit Discovery, une piste à la fois (la qualification automatique proposait le Hub) | ⏳ requête Discovery prête (§4) | ⏳ accord | — | `qualifiee` | idem 09 ; Sarrette ≠ Boulard ; deux maternelles Sarrette à distinguer |
| 11 | Plan sanitaires, budget primitif 2027 | ✅ | ✅ (E2/E4) | — | — | — | `qualifiee` | hors de ce chantier : complément du Hub Paris après le vote du Conseil de Paris (15–18/12) et lecture SNY de la p. 43 |

## 3. Propositions de corrections

### 3.1 FR-2026-0151 — reprise ciblée (RM-01, RM-02)

Version servie : `cbfe9165872341c5`, approuvée le 15/12 à 07:05 (commit 00f789b) — elle porte encore les défauts relevés. Aucune autre
proposition n'est ouverte pour cette affaire à notre connaissance ; la reprise partira de cette version.

Sources ajoutées (lues en entier par l'audit du 15/12) : ICI Paris Île-de-France (08/12) ; franceinfo (08/12). RTL (08/12) n'est **pas** ajoutée :
lue par Dot seulement (E2).

**Contrôle de la candidate avant APPROUVER — rejeter (REVIEW) si un point manque :**
1. « Situation judiciaire » décrit la procédure du **parquet** : signalement du 25/09, enquête confiée au commissariat (SAIP du 13e), puis à la
   brigade de protection des mineurs en novembre ; aucune mise en examen.
2. L'enquête administrative de l'**Inspection générale de la Ville** figure en mesure institutionnelle, jamais comme situation judiciaire
   (et distincte de la commission Garapon si celle-ci apparaît).
3. Le **centre de loisirs Tolbiac** est nommé comme lieu de la **même** procédure (alias), pas comme une seconde affaire.
4. Les **neuf agents** suspendus ou retirés sont rapportés **aux deux structures** (école et centre de loisirs), sans ventilation inventée ;
   agents, signalements et plaintes ne sont pas additionnés.
5. Aucun acquis de `cbfe9165` perdu sans motif (tableau « conservé, ajouté ou écarté ») ; état de la carte inchangé (« enquête »).

### 3.2 FR-2026-0153 — attribution au parquet (RM-05) : vérification E2

La fiche approuvée (`a44f7a483618fdc7`) écrit : « Selon le parquet de Paris, la brigade de protection des mineurs enquête … à l'école maternelle
Lamarck ». Relecture du 15/12 :
- **franceinfo du 10/12** (lu en entier) : ne nomme pas Lamarck et ne cite pas le parquet ; il dit « une école maternelle du 18e
  arrondissement de Paris » et rapporte que la Ville a saisi la procureure.
- **BFMTV, La Nouvelle République, Sud Ouest (11/12)** : inaccessibles depuis le poste de travail (proxy) — non relus par SNY.
- La fiche elle-même contient l'étape « Selon BFMTV, le parquet de Paris a indiqué … une enquête … dans une école maternelle du 18e » :
  la formulation du parquet repris par BFMTV est **non nominative** ; le nom vient du rapprochement fait par les médias.

**Conclusion E2 : l'attribution nominative au parquet n'est pas établie.** Proposition : reprise ciblée
(`sny-maj-fiches case=FR-2026-0153 regenerer=true`, sans source nouvelle) avec contrôle « le parquet : une école maternelle du 18e ;
le rapprochement avec Lamarck est attribué au média (BFMTV / La Nouvelle République) ». Le générateur relit ces articles en CI ; il peut
reproduire la même fusion : la candidate est rejetée (REVIEW) si la phrase nominative au nom du parquet subsiste. Voir arbitrage A-1.
L'état « enquête » reste inchangé. La source d'état manquante (`etat.sources` vide) relève d'une migration ultérieure, après A-1.

### 3.3 FR-2026-0005 — reprise ciblée (RM-06, RM-07)

Source ajoutée : franceinfo/AFP (14/11/2026, lue en entier).

**Contrôle de la candidate :**
1. La **sommation interpellative du 13/11** (une famille demande les plannings des animateurs) figure, datée.
2. La **plainte pour entrave** reste au conditionnel : annoncée par l'avocate, aucun dépôt établi.
3. La réponse de la Ville (« ensemble des éléments transmis aux enquêteurs ») est attribuée.
4. L'inspection générale est dite **restituée début novembre** (franceinfo), plus « annoncée ». Les dates du 30/01 (saisine) et de septembre
   (rapport) n'apparaissent **pas** tant qu'Adrien n'a pas relu Le Monde (A-3).
5. Rien ne confond cette procédure annexe avec celle des faits signalés dans l'école ; état « mise en examen » inchangé.

### 3.4 Migration 034 — arrondissements (RM-03, RM-04)

- Contenu : 2 `update cases set commune` gardés par la valeur actuelle (`commune = 'Paris'`), 2 `insert into reviews` « [Correction 2026-12-15]
  GO-034 … » (sélectionnés par `publier-evolutions.mjs` pour projeter la carte). Ni DELETE, ni DROP, ni ALTER, ni `publication_status`.
- Garde-fous de `scripts/lib/correction-donnees.mjs`, exécutés localement (fonctions pures) le 15/12 :

```
034_paris_arrondissements_0151_0153.sql : 4 instruction(s) — 2 insert, 2 update, 0 schéma, 0 lecture
garde-fous : CONFORME
  1. update cases  2. update cases  3. insert reviews  4. insert reviews
confirmation GO-034 : true · GO-033 : false
```

- **AVANT** (artefact public `data/cases.json`, main 00f789b) : FR-2026-0151 `commune=Paris`, statut « enquête », publiée ;
  FR-2026-0153 `commune=Paris`, statut « enquête », publiée. Le relevé AVANT en base est produit par le plan CI (§6).
- **APRÈS attendu** : mêmes champs, `commune=Paris 13e` / `Paris 18e` ; aucun autre champ modifié.

## 4. Recherche Discovery — requête soumise à l'accord d'Adrien (non exécutée)

Schéma vérifié : `discovery_signaux` (migration 017 : cle, titre, media, published, first_seen, last_checked, statut, motif, proposal_id, urls) ;
`new_case_proposals` (016, 019, 020 : proposal_id, dedup_key, recommendation, attach_case_id, payload, decision, decided_by, decided_at,
decision_comment, created_case_id, applied_at, created_at, action).

Alias (jeu `paris-15-12`) : `%sarrette%` (couvre « rue Sarrette »), `%gutenberg%`, `%alleray%`, `%grands%champs%` ; plus toute proposition
rattachée à FR-2026-0003 (second dossier Grands Champs).

Requêtes exactes (`scripts/lire-discovery-alias.mjs`), exécutées dans **une transaction READ ONLY**, paramètres `$1` = motifs, `$2` = libellés :

```sql
select left(s.cle, 12) as cle_courte,
       (select l from unnest($2::text[], $1::text[]) as a(l, m)
         where lower(s.titre || ' ' || coalesce(s.urls::text, '')) like a.m limit 1) as alias,
       s.media, s.published::text as publie_le, s.first_seen::date::text as vu_le, s.statut,
       left(coalesce(s.motif, ''), 80) as motif,
       left(coalesce(s.proposal_id::text, ''), 8) as proposition
  from discovery_signaux s
 where lower(s.titre || ' ' || coalesce(s.urls::text, '')) like any ($1::text[])
 order by s.first_seen desc
 limit 50;

select left(p.proposal_id::text, 8) as proposition,
       (select l from unnest($2::text[], $1::text[]) as a(l, m)
         where lower(p.dedup_key || ' ' || p.payload::text) like a.m limit 1) as alias,
       p.recommendation, p.action, p.decision::text as decision, p.decided_at::date::text as decidee_le,
       p.attach_case_id, p.created_case_id, p.applied_at::date::text as appliquee_le, p.created_at::date::text as creee_le,
       p.payload->>'commune' as commune, p.payload->>'etablissement' as etablissement
  from new_case_proposals p
 where lower(p.dedup_key || ' ' || p.payload::text) like any ($1::text[])
    or p.attach_case_id = 'FR-2026-0003'
 order by p.created_at desc
 limit 50;
```

**Lecture minimale** (journaux CI publics) : jamais affichés — `titre`, `urls`, `payload` complet, `decided_by`, `decision_comment`, clé
complète. Titre, URL et payload servent **uniquement au filtre**. Aucun export, aucun fichier écrit, 50 lignes au plus par table.

**Exécution, après accord seulement** : workflow `sny-lecture-discovery` (manuel, `contents: read`, entrée `jeu=paris-15-12` revalidée contre une
liste fermée), une fois cette PR fusionnée. Aucun secret affiché (le seul secret, `NEON_DATABASE_URL`, est injecté par GitHub).

Interprétation prévue : une piste **présente** (signal `attente`/`propose` ou proposition ouverte) → on suit la file existante, aucune nouvelle
recherche ; **écartée** → lire le motif avant de rouvrir ; **absente** → lecture manuelle de la source puis revue Discovery, une piste à la
fois. Jamais de fiche créée directement ; Grands Champs jamais fusionné avec FR-2026-0003.

## 5. Arbitrages demandés à Adrien

| # | Objet | Options | Recommandation |
|---|---|---|---|
| A-1 | FR-0153 : le parquet nomme-t-il Lamarck ? (RM-05) | (a) Adrien relit le passage BFMTV du 11/12 ; s'il ne nomme pas l'école → reprise avec attribution au média ; (b) reprise immédiate avec contrôle strict | (a) : une lecture de 2 minutes évite une génération inutile |
| A-2 | FR-0153 : « 1 enfant » face aux déclarations du collectif (plusieurs plaintes) (RM-05) | conserver « 1 enfant » (une plainte rapportée par Le Figaro) / passer à « plusieurs enfants » | décision humaine : les plaintes du collectif ne disent pas toutes le nombre d'enfants ; aucun changement automatique |
| A-3 | Le Monde du 12/12 (RM-07, RM-08) | relu par Adrien → dates du 30/01 et de septembre, passage Boulard ; sinon, ne rien en tirer | lecture par Adrien avant tout usage (E2) |
| A-4 | Requête Discovery (§4) | accord / modification / refus | accord : lecture seule, aucune colonne sensible |
| A-5 | Ordre de déclenchement après fusion | (1) plan CI 034 → GO-034 ; (2) reprises 0151 puis 0005 (0153 après A-1) ; (3) lecture Discovery après A-4 | dans cet ordre ; une reprise à la fois (groupe de concurrence `sny-maj-fiches`) |

## 6. Plan de la migration 034 en CI (lecture seule)

Exécuté le 15/12 sur la branche de cette PR (`ecrire=false`, aucune écriture) — runs
[49547183279](https://github.com/06adretn11/sousnosyeux/actions/runs/49547183279) (FR-2026-0151) et
[49547192080](https://github.com/06adretn11/sousnosyeux/actions/runs/49547192080) (FR-2026-0153) :

```
034_paris_arrondissements_0151_0153.sql : 4 instruction(s) — 2 insert, 2 update, 0 schéma, 0 lecture
AVANT : {"commune":"Paris","role":"animateur périscolaire","type_affaire":"mixte","statut":"enquête","faits":"allégué","enfants":"plusieurs enfants","publication":"publiée","fiabilite":10,"sources":6,"sources_principales":1,"sources_verifiees":0,"go_publication":1}
plan seulement (aucune écriture)

034_paris_arrondissements_0151_0153.sql : 4 instruction(s) — 2 insert, 2 update, 0 schéma, 0 lecture
AVANT : {"commune":"Paris","role":"animateur périscolaire","type_affaire":"violences sexuelles","statut":"enquête","faits":"allégué","enfants":"1 enfant","publication":"publiée","fiabilite":10,"sources":6,"sources_principales":1,"sources_verifiees":0,"go_publication":1}
plan seulement (aucune écriture)
```

Base et artefact public concordent (`commune=Paris` pour les deux). **APRÈS attendu** : seul `commune` change. Application, après fusion :
`sny-correction-donnees` sur `main`, `ecrire=true`, `confirmation=GO-034` (une exécution suffit ; `affaire` au choix), puis relecture des pages
servies et de `data/cases.json` après le passage suivant de `sny-clics`.

## 7. Journal

- 15/12 : worktree depuis `origin/main` (00f789b) ; lecture des remontées (PR 218 non modifiée) ; vérification E2 de FR-0153 (§3.2) ;
  migration 034 et requête Discovery préparées ; aucune écriture en base, aucune proposition envoyée.
- 15/12 : QA complète `QA_PASSED` (5 ❌ du banc social non bloquant S01/S11/V4/D1, périmètre non touché) ; plan CI de 034 en lecture seule (§6).
