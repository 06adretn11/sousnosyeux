# MUSE_ENRICHISSEMENT_1 — premier enrichissement de fiche reliant Instagram et presse

> Lot du 11/12/2026. **Activation désactivée par défaut** : aucun workflow ne passe `--muse-inbox`. Tout ce qui suit est testable à blanc (aucun réseau, aucune base, aucun message envoyé).
> Cas positif : **fixture SYNTHÉTIQUE** (organisation, établissement, commune et journal fictifs). **La validation éditoriale réelle d'un premier cas positif reste à faire** (voir §8).

## 1. Ce que le lot fait

Chaque jour, Muse dépose `instagram/AAAA-MM-JJ.md` dans le dépôt privé `06adretn11/sny-muse-inbox` (archive brute des collectes : Muse écrit, **la Maintenance lit, jamais l'inverse**). L'étape « archive Muse » de la Maintenance :

1. **lit** le fichier du jour et de la veille (lecture seule, commit épinglé) ou **rejoue** une copie locale ;
2. **repère** : le résumé de Muse sert à désigner une affaire *candidate* — jamais de preuve ;
3. **prouve** : le **post original** est lu (légende, Business Discovery) ; même auteur, même jour, rattachement **confirmé par son texte** ;
4. **propose** *un seul type d'enrichissement* : une **parole attribuée** d'un acteur dont le compte est **vérifié au registre**, rattachée sans ambiguïté à une **fiche déjà publiée**, par le circuit ENRICHMENT existant (proposition `+reactions` → décision Telegram → ACCEPT → matière validée → « Paroles et réactions » de la **fiche**). La proposition **ne change aucun statut judiciaire** (`PROPOSED_CHANGE = NO_CHANGE`).

```
sny-muse-inbox  ──(GET, jeton dédié, commit épinglé)──►  lireDepotMuse ─┐
copie locale (--muse-fichier) ──────────────────────────►  lireFichierLocal ─┤
                                                                            ▼
                      parserFichierMuse (Markdown v1, échec fermé, motif en CODE)
                                                                            ▼
        pour chaque publication :  permalien connu ? ─► DEJA_TRAITE (mémoire « suivie|permalien »)
                                   repérage (classer sur le résumé) ─► affaire unique ? sinon : transversale / générale / suspendu
                                   repartage ? ─► une seule source (REPARTAGE_ARTICLE_*)
                                   compte vérifié ? sinon : PISTE_COMPTE_NON_VERIFIE
                                   original lu ? (auteur, jour, permalien) ─► sinon ORIGINAL_INACCESSIBLE (relu au cycle suivant)
                                   rattachement confirmé par la légende ? ─► sinon RATTACHEMENT_NON_CONFIRME
                                   citation littérale, sans nom ni décompte ─► sinon SANS_PAROLE_ORIGINALE
                                   déjà connue (validée, en file, autre circuit) ? ─► DEJA_CONNU / DOUBLON_APPORT / DEJA_PROPOSE_…
                                   ▼
                      proposition ENRICHMENT (muse : fichier, commit, sha256, permalien, compte, acteur_id, vérification, apport, presse)
```

## 2. Fichiers

| Fichier | Rôle |
|---|---|
| `scripts/lib/muse-inbox.mjs` | parseur Markdown v1, lecteurs (dépôt privé / local), registre des acteurs, pipeline par publication, apport/presse, rendu avant/après, ports Neon et mémoire |
| `scripts/maintenance-cycle.mjs` | étape `--muse-inbox` (enveloppée : une panne ne tue pas la Maintenance) ; rapport existant `data/maintenance-funnel.json` (`entonnoir.muse_inbox` + `detail[].muse_inbox`) |
| `scripts/muse-rejeu.mjs` | rejeu à blanc de bout en bout (fichier local, originaux figés, mémoire isolée) |
| `scripts/lib/discovery-messages.mjs` | bloc facultatif « Ce que le post apporte / Ce que la presse documente / Compte » dans le message de décision existant |
| `scripts/lib/paroles-attribuees.mjs`, `destinations.mjs`, `matiere-validee.mjs`, `controle-productions.mjs` | acteur **vérifié** non anonymisé ; canal `publication_acteur` conservé ; **fiche seule** (pas de Hub) |
| `web/src/lib/hub-matiere.ts`, `web/src/components/Paroles.astro` | la précision dit « publiée par son auteur » (et non « rapportée par le média ») pour ce canal |
| `fixtures/muse/` | fichier Muse, affaire, registre et originaux **synthétiques** |
| `scripts/qa/test-muse-inbox.mjs` | 96 vérifications (étape bloquante de `run-all`) |

**Aucune migration de schéma.** La mémoire documentaire réutilise `source_resolutions` (migration 012), clé `suivie|<permalien>` — la même que le pilote Instagram : un permalien n'est jamais traité deux fois, quel que soit le canal. Méthode : `SOURCE_SUIVIE/MUSE:<issue>`. Le titre mémorisé est « Publication de @compte du jour » : le résumé de Muse n'est jamais stocké.

## 3. Traçabilité (ce qui est conservé, et où)

**Rapport existant** (`entonnoir.muse_inbox`, `detail[].muse_inbox`) — par fichier : **chemin, SHA du commit lu, blob, sha256, résultat** (`LU` / `ABSENT→EN_RETARD` / `PAS_ENCORE_ATTENDU` / `INACCESSIBLE` / `INVALIDE`) et motif ; par signal : **permalien, compte, identité du compte, provenance, vérification, rattachement, destination, motif**, proposition. **Jamais** : résumé de Muse, légende, jeton. En CI, la console n'affiche que chemin, commit court, résultat et compteurs.

**Collecte partielle** : un fichier valide de statut `partiel` est lu comme un fichier `ok` (mêmes contrôles par publication). Le rapport garde `statut_collecte`, le nombre de comptes consultés, les comptes inaccessibles (pseudos validés) et les motifs d'erreur **sous forme de codes courts** (un texte libre devient `ERREUR_NON_CODEE`, jamais recopié). En CI : `[collecte partielle]` à côté du résultat. Un fichier malformé reste `INVALIDE:<code>` et ne bloque pas les autres jours ni le cycle.

**Corrections** : le dépôt est en ajout seul (« jamais réécrit après création »), une correction ne peut donc venir que d'un **fichier ultérieur**. **Convention (schéma v1 strict, aucun champ ajouté)** : la correction est une publication v1 ordinaire qui reprend **le même `permalien`** dans un dépôt ultérieur et dont le champ existant **`synthese` commence par `Correction : `** (préfixe exact, casse et espace compris, en tête de champ). Si le permalien est déjà traité : signal **`CORRECTION_A_REEXAMINER`** dans le rapport existant, avec la référence du nouveau dépôt (chemin, commit, sha256 du fichier) et le permalien ciblé ; jamais traitée comme une publication nouvelle ; **aucune proposition, aucune écriture en mémoire, aucune réécriture de l'archive ni de la proposition d'origine** : c'est un signal à examiner à la main. Permalien jamais traité : `CORRECTION_PERMALIEN_NON_TRAITE`. Un **rejeu ordinaire** (même permalien, `synthese` sans le préfixe, même reformulée) reste `DEJA_TRAITE`. Une correction qui n'est pas une publication v1 valide est rejetée seule, comme toute publication. Le texte de la `synthese` n'est jamais recopié dans le rapport. Les formes d'une version précédente du lot (`correction_de`, `correction: true`, `erreurs[].type`) ont été retirées.

**Proposition** (`state_proposals.payload.muse`) : fichier, commit, sha256, **permalien de la publication à l'origine du signal**, compte, `acteur_id`, vérification (original lu, portée, permalien retrouvé, auteur et jour confirmés, citation littérale), rattachement et son motif, apport, presse. Le fait porte aussi `parole.acteur_id` et `canal: publication_acteur`.

## 4. Règles appliquées

- **Dédoublonnage** : permalien d'abord (mémoire, puis dans le cycle) ; puis **apport documentaire** — un article repartagé reste **une** source (`REPARTAGE_ARTICLE_DEJA_SOURCE`), même propos du même acteur = un seul fait (libellé), même post déjà proposé par la veille des sources suivies = aucune seconde demande.
- **Une réaction vérifiable nouvelle peut être un enrichissement** : un post qui cite un article déjà source mais ajoute une position propre reste proposable (il réagit à la presse, ne la remplace pas) ; un post qui ne dit rien de plus → `SANS_PAROLE_ORIGINALE`.
- **Preuve** : le résumé de Muse ne sert qu'au repérage ; sans original lu, aucune proposition. Aucune évolution judiciaire n'est déduite d'un post (les règles de preuve existantes restent celles de la presse).
- **Éditorial** (inchangé) : jamais de nom de personne mise en cause (phrase « prénom + initiale » exclue), jamais de décompte d'enfants, aucune phrase à lien, mot-clic, mention ou emoji, citation limitée à ≤ 3 phrases contiguës (≤ 420 signes), libellé fermé « Parole attribuée — X : « … » », revue humaine systématique.
- **Registre des acteurs** : compte vérifié = organisme daté (`verifie_le`), identité établie, page sans réserve, compte non ambigu. Sinon **piste** : consignée, jamais proposée (réexaminée si l'identité est vérifiée plus tard). L'identifiant d'acteur est conservé.

## 5. Avant / après GO du cas positif (fixture synthétique)

Obtenu par `node scripts/muse-rejeu.mjs --fichier fixtures/muse/2026-12-10.md --cas-test fixtures/muse/cas-test.json --originaux fixtures/muse/originaux-test.json --rejouer --avant-apres`.

**Avant** — fiche `TEST-MUSE-0001`, « Paroles et réactions » : *(aucune prise de parole validée sur cette fiche)*

**Message de décision** (circuit Telegram existant, état inchangé) :

```
🔄 MAINTENANCE · 📌 ENRICHISSEMENT PROPOSÉ
École maternelle Les Glycines — Ville-Exemple · état judiciaire inchangé (mise en examen)
Ce qui est nouveau
• Parole attribuée — Collectif Test Muse : « Après la mise en examen d'un animateur périscolaire … Notre collectif reste mobilisé aux côtés des familles. »
Source : Collectif Test Muse (Instagram) · 10/12/2026 — https://www.instagram.com/p/TESTMUSE001/
Ce que le post apporte
la position publique de Collectif Test Muse sur cette affaire, publiée le 10 décembre 2026 : « … ». Une prise de parole n’établit ni les faits ni une étape judiciaire.
Ce que la presse documente
Un animateur périscolaire de l'école maternelle Les Glycines, à Ville-Exemple, a été mis en examen. (Journal Exemple, 6 décembre 2026). Le post ne documente aucun fait nouveau : il réagit à ce que la presse rapporte.
Compte : @collectif_test_muse · identité vérifiée au registre des acteurs (collectif-test-muse) · post original lu (légende seule)
Pages concernées si VALIDATE : • fiche TEST-MUSE-0001
```

**Après un GO simulé (ACCEPT)** — projection réelle (`lireMatiereValidee` → `construireMatiere`), statut inchangé (*mise en examen*) :

```
Collectif Test Muse · 10 décembre 2026
  « Après la mise en examen d'un animateur périscolaire de l'école maternelle Les Glycines à Ville-Exemple, notre collectif demande que chaque signalement soit transmis sans délai aux autorités compétentes. »
  « Nous appelons la mairie de Ville-Exemple à rendre publiques les mesures prises pour protéger les enfants accueillis. »
  « Notre collectif reste mobilisé aux côtés des familles. »
  Publié par son auteur sur son compte : il n’établit ni les faits ni le contenu d’une décision.
  Source : Collectif Test Muse (Instagram), 10 décembre 2026 — https://www.instagram.com/p/TESTMUSE001/
```

À l'ACCEPT, `appliquer-decisions.mjs` n'écrit **aucun** `case_events` pour une parole (« conservée dans `state_proposals.facts` → matière validée »). La publication sur la fiche passe ensuite par `project-evenements` comme pour toute parole de presse.

## 6. Recette — résultat motivé par cas

| # | Cas | Résultat | Motif |
|---|---|---|---|
| 1 | **Cas positif** (synthétique) : post original d'un collectif vérifié sur l'affaire d'une fiche publiée | `PROPOSITION_ENRICHISSEMENT`, 1 proposition | original lu ; auteur, jour, permalien confirmés ; rattachement confirmé par la légende ; citation littérale ; statut inchangé |
| 2 | **Simple repartage** d'un article déjà source de la fiche | `REPARTAGE_ARTICLE_DEJA_SOURCE` | une seule source, aucun apport, original non lu |
| 2b | Repartage d'un article **absent** de la fiche | `REPARTAGE_ARTICLE_A_EXAMINER` | à examiner par la veille de presse ; aucune parole à relayer |
| 3 | **Original inaccessible** | `ORIGINAL_INACCESSIBLE` | aucune proposition ; **non mémorisé** : relu au cycle suivant |
| 4 | **Compte non vérifié** | `PISTE_COMPTE_NON_VERIFIE` | piste consignée ; ni lecture de l'original ni proposition |
| 5 | **Annonce transversale** (pétition nationale) | `POSITION_GENERALE` | aucune affaire, aucun rattachement, aucune candidate |
| 6 | **Rejeu — même mémoire** | 3 × `DEJA_TRAITE`, **0 proposition** | permalien déjà traité ; mêmes commit, blob et sha256 relus |
| 6b | **Rejeu — mémoire perdue**, propositions conservées | `DEJA_CONNU`, **toujours 1 proposition** | même libellé de parole ; écriture idempotente (affaire·article·empreinte·version) |
| 7 | **Fichier absent / en retard** | `PAS_ENCORE_ATTENDU` (avant 17 h le jour même) · `EN_RETARD` | motif consigné ; le cycle continue |
| 8 | **Fichier invalide** (vide, sans bloc, deux blocs, JSON illisible, version inconnue, collecte non « ok »…) | `INVALIDE:<code>` | échec fermé ; rien n'est traité ; le cycle continue |
| 9 | **Dépôt inaccessible** (jeton absent, 401/403/404, 429, réseau, contenu incohérent) | `INACCESSIBLE` + motif distinct | aucun contenu ; le cycle continue |
| 10 | Une publication invalide dans un fichier valide | rejetée **seule** (`PERMALIEN_INVALIDE`…) | les autres sont traitées |
| 12 | **Collecte `partiel`** avec une publication valide, une invalide, comptes inaccessibles et erreurs | `PROPOSITION_ENRICHISSEMENT` (1) ; rapport `statut_collecte: partiel` | mêmes contrôles et même issue qu'en `ok` ; rejeu (mémoire conservée ou perdue) : `DEJA_TRAITE` / `DEJA_CONNU`, **toujours 1 proposition** ; partiel malformé : `INVALIDE`, jour suivant lu (§J du test) |
| 13 | **Correction** : même permalien dans un dépôt ultérieur, `synthese` commençant par « Correction : » · rejeu ordinaire (même reformulé) · permalien jamais traité · publication invalide | `CORRECTION_A_REEXAMINER` · `DEJA_TRAITE` · `CORRECTION_PERMALIEN_NON_TRAITE` · rejetée | visible au rapport, **sans** proposition, écriture ni version ; rejeu identique (§K du test) |
| 11 | Garde-fous : HOLD, fiche non publique, original d'un autre jour ou auteur, témoignage anonyme, légende qui ne rattache pas l'affaire, nom/décompte dans la phrase, relais de presse, doublon dans le cycle, déjà proposé par la veille des sources suivies, erreur sur une publication | refus motivés, aucune proposition | un test par garde (§H du test) |

### Fichier réel du 11/12/2026 (`instagram/2026-12-11.md`)

Lu **dans le dépôt privé** par le lecteur du lot (jeton du poste, lecture seule) **et** rejoué depuis une copie locale : même contenu.

- commit **`e1f387f292f6c98f25abe37d7bcc0715efbced62`**, blob `1723b814093ae0330c62412e511d70ab54a8705d` (identique à celui de GitHub), sha256 `415c7bf3e350799d51c80dfe8272845d0b02f7a625ac23fc69d573c4129d782e`, 2 publications, collecte `ok`.
- **Rejeu** : 2ᵉ lecture avec la même mémoire → 2 × `DEJA_TRAITE` ; avec mémoire perdue → mêmes issues ; **0 proposition créée dans tous les cas** (magasin de propositions : 0).

| Publication (compte · empreinte du permalien) | Provenance | Issue | Motif |
|---|---|---|---|
| `innocenceendangerofficial` · `9ff1f4ba` | original | `ANNONCE_TRANSVERSALE_A_EXAMINER` | structure et fait localisés au niveau d'une ville, aucune affaire identifiée : **examinée, aucun rattachement forcé, aucune candidate créée** (identité du compte : inconnue du registre → piste) |
| `intouchables2027` · `689ed28b` | mixte | `POSITION_GENERALE` | le questionnaire est une **position générale** : aucune affaire, aucun territoire (compte inconnu du registre) |

Aucun cas positif réel n'existe dans ce fichier : **aucun enrichissement réel n'a été fabriqué**.

### Recherche d'un cas réel (13/12/2026, fenêtre des 7 derniers jours : 07 → 13/12)

7 jours examinés : 3 fichiers lus dans le dépôt privé (11, 12, 13/12), 4 absents (07–10/12 : le dépôt n'existe que depuis le 11/12). 4 publications, 3 comptes. **Aucune n'est recevable** : aucune ne désigne une fiche publiée (repérage : position générale ou annonce transversale) et aucun des 3 comptes n'est au registre des acteurs (identité non vérifiable) ; aucun original n'a donc été lu. Rejeu à blanc de chaque fichier : 0 proposition, rejeu à l'identique et à mémoire perdue sans effet.

| Fichier | Commit lu | Publications | Issues |
|---|---|---|---|
| `instagram/2026-12-11.md` | `e1f387f292f6c98f25abe37d7bcc0715efbced62` | 2 | `ANNONCE_TRANSVERSALE_A_EXAMINER`, `POSITION_GENERALE` |
| `instagram/2026-12-12.md` | `eafe263c360eebd837fd18dc6a4b0067d94817c8` | 2 (`colosseauxpiedsdargile`, `intouchables2027`) | 2 × `POSITION_GENERALE` |
| `instagram/2026-12-13.md` | `67ec85d53384997a6ee5d275093b33b6e5de3ea0` | 0 | — |

Conséquence : **l'activation reste en attente** (pas de cas réel recevable) ; ni le registre ni les contrôles ne sont modifiés.

## 7. Activation (non faite)

1. Créer un jeton **à grain fin, lecture seule du contenu** limité au seul dépôt `sny-muse-inbox`, l'enregistrer en secret `SNY_MUSE_INBOX_TOKEN` (jamais le jeton d'écriture du dépôt applicatif).
2. Dans `sny-cycle.yml`, étape Maintenance : ajouter `--muse-inbox` et `env: SNY_MUSE_INBOX_TOKEN: ${{ secrets.SNY_MUSE_INBOX_TOKEN }}` **sur cette seule étape** ; `META_GRAPH_TOKEN` et `_meta.instagram` du registre sont déjà ceux du pilote Instagram (budget propre : `--muse-budget`, défaut 6, plafond 80).
3. Premier passage : `--dry-run --muse-inbox --apercu-muse /tmp/muse.json` (rien n'est écrit) ; vérifier le rapport.
4. **GO d'Adrien** avant de retirer `--dry-run`.

Rejeu local d'une copie du fichier : `node scripts/maintenance-cycle.mjs --dry-run --muse-inbox --muse-fichier <AAAA-MM-JJ.md> --muse-commit <sha40> [--muse-originaux <json>] [--memoire-sources <json>]`.

## 8. Limites et données manquantes (aucun blocage pour ce lot)

- **Pas de validation éditoriale réelle** : le cas positif est synthétique. Pour en obtenir un réel, il faut un compte **vérifié au registre** qui publie sur une affaire **déjà publiée** ; aucun des deux comptes du 11/12 n'est dans le registre (Instagram). À instruire : ajout des pages Instagram au registre avec `verifie_le` (lot « index des acteurs » à venir).
- **Pas de champ explicite « identité du compte vérifiée »** dans le registre : la règle est *dérivée* (organisme daté, rôle ≠ `identite_a_confirmer`, page sans `identite_non_demontree`, compte non ambigu). Un champ dédié par page serait plus net (migration de données, pas de schéma).
- `parole.qualite` reste vide (le compte n'est pas une fonction publique) ; la structuration des prises de parole est un lot ultérieur.
- **Hubs** : une publication d'acteur va à la **fiche seule** — le texte des Hubs (`hub-matiere.ts`) dit « propos rapportés par le média » : à adapter avant d'ouvrir ce canal aux Hubs.
- La lecture de l'original dépend de Business Discovery (comptes professionnels, jeton Meta) : un compte personnel ou un jeton absent ⇒ `ORIGINAL_INACCESSIBLE` (aucune proposition, jamais d'exception).
- Les **alias propres d'établissement** (`data/alias-etablissements.json`) restent réservés à l'étape « sources suivies » (contrat testé) : une légende qui ne nomme la structure que par son alias n'est pas rattachée ici (`RATTACHEMENT_NON_CONFIRME`). Les étendre à ce canal est une décision à part.
- La légende seule est lue (pas la vidéo ni les sous-titres d'un reel).
- **Corrections** : la convention de signalement (même permalien dans un dépôt ultérieur, `synthese` commençant par « Correction : », schéma v1 inchangé) est celle retenue par ce lot ; elle suppose que Muse l'applique — à lui communiquer. Une correction reste visible tant que son fichier est dans la fenêtre lue (aujourd'hui et la veille) et dans le rapport du cycle ; il n'y a volontairement ni table ni versionnement pour la conserver au-delà.
- Le fichier de la veille absent est un `EN_RETARD` consigné à chaque cycle tant qu'il manque (bruit voulu : un trou de collecte doit se voir).

## 9. Note de sécurité

- **Objet** : lire en lecture seule l'archive privée des collectes Muse et préparer, pour décision humaine, des propositions d'enrichissement de fiches. Aucune publication automatique, aucun envoi.
- **Installation** : aucune ; code du dépôt exécuté par le workflow de Maintenance existant (GitHub Actions). Rien ne s'exécute au démarrage d'un poste ; aucune persistance.
- **Réseau** : `GET https://api.github.com/repos/06adretn11/sny-muse-inbox/{commits,contents}` (TLS validé, redirections refusées) ; `graph.facebook.com` uniquement pour lire l'original d'un post (même accès que le pilote Instagram, refusé si `NODE_TLS_REJECT_UNAUTHORIZED=0`).
- **Privilèges / secrets** : jeton `SNY_MUSE_INBOX_TOKEN` lecture seule d'un seul dépôt, lu depuis l'environnement, validé en format, transmis uniquement en en-tête, jamais journalisé ni écrit ; absent ⇒ `ACCES_DEPOT_ABSENT` (échec fermé).
- **Données** : les publications sont publiques ; le **résumé de Muse est privé** : il n'est ni stocké, ni journalisé, ni recopié dans une proposition (test dédié). Entrées validées (type, format, longueur) ; permalien limité à `https://www.instagram.com/{p,reel,reels,tv}/…` ; jour limité à `AAAA-MM-JJ` (pas de traversée de chemin) ; erreurs en codes génériques.
- **Revue** : recommandée par l'équipe Sécurité avant l'activation (secret inter-dépôts, traitement de contenus issus de réseaux sociaux).
