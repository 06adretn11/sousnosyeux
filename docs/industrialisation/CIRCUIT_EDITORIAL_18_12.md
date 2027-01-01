# Circuit éditorial — recette du 18/12/2026

Branche `feat/circuit-editorial` (depuis `origin/main` d47bf8c4). Mise en œuvre du mandat « Industrialisation du circuit éditorial » sur la base de l’audit du 18/12. L’étude n’est pas refaite : on vérifie les écarts avec main et on apporte ce que l’audit ne pouvait pas voir (journaux, Neon, dépôt Muse).
Aucune notification réelle, aucune publication pendant la recette. Les rendus Telegram sont dans [CIRCUIT_EDITORIAL_SIMULATIONS_18_12.md](CIRCUIT_EDITORIAL_SIMULATIONS_18_12.md).

## 1. Cause des 36 rappels (confirmée)

| Preuve | Constat |
|---|---|
| `telegram_journal` (Neon, lecture seule) | 36 lignes `dossier:paris-11e:<id>`, résultat `dossier_a_examiner`, envoyées le 18/12 à 17:32 UTC. Ce sont les 36 identifiants de l’audit. |
| Run sny-clics **50350133858** (dispatch, 17:30:43Z, SHA 120ab069 = fusion PR #218) | La projection écrit la ligne à 17:32:05Z. Le passage suivant (50353698748, 17:50Z) n’émet rien, car chaque clé n’est envoyée qu’une fois. |
| Commit 32235a03 (17/12) | Il passe le dossier Paris en statut `publie`. `dossiersAExaminer` ne s’ouvre qu’aux dossiers publiés : toute la matière validée depuis octobre devient candidate d’un coup. |
| Rejeu (code de main + Neon réel) | Exactement 36 faits, tous validés entre le 18/10 et le 07/12. C’est donc du stock, pas de la matière nouvelle. |

Cause : à sa mise en service, le rappel brut unitaire (`texteADossier`, un message par fait, sans tri ni bouton) a repris tout le stock du dossier publié.

## 2. Ce qui change

### Lot 1 — flux éditorial des dossiers

- **Instruction au lieu du rappel** : `scripts/lib/instruction-dossier.mjs` (pur) et `instruction-neon.mjs` (branchement).
  - Regroupement : un même locuteur, avec la même citation le même jour, ne compte que pour une position. Un même libellé avec une autre source reste distinct.
  - Chaque groupe reçoit un statut et un motif.
  - Une proposition n’est créée que si la source originale a été relue et la citation retrouvée.
- **Stock traité à part** : `instruction_depuis` est fixé par dossier, à 17:32:05Z pour paris-11e.
  - Un seul rapport consolidé est journalisé par ensemble de faits du stock.
  - Les propositions passent par la file existante, avec un plafond de 3 par passage : pas d’avalanche.
- **Aucune perte, aucun doublon** :
  - `dedup_key = dossier:<slug>:<empreinte du passage>`.
  - Les décisions antérieures sur un fait (VALIDATE / REVIEW / REJECT, ou en attente) sont lues et jamais rouvertes.
- **Mêmes boutons** : VALIDATE / REVIEW / REJECT sur les callbacks `sny:NC`. Le Worker est inchangé.
- **Après VALIDATE**, l’étape `appliquer-editorial.mjs` s’exécute dans sny-clics, après la projection et avant la QA.
  - Elle ajoute le passage exact à sa section.
  - La chaîne existante suit : QA → `--controle-final` → `publier-projection.sh` → build → `verifier-site --dossiers` (lecture de chaque passage dans la page servie) → « Publié et vérifié ».
  - La proposition n’est close (`applied_at`) qu’une fois le passage lu sur main.
- **Gardes** :
  - Une proposition n’est pas envoyée si le dossier n’est plus publié, si le passage y figure déjà ou si sa section a disparu.
  - `appliquer-nouvelles-affaires` ne traite jamais une proposition éditoriale comme une affaire.
  - Une section disparue entre la proposition et le GO produit une alerte unique, sans écriture forcée.

**Contenu et destinations de chaque décision**

| Bouton | Effet | Destination |
|---|---|---|
| VALIDATE (dossier) | Ajoute ce passage, et lui seul (empreinte affichée), à la section nommée. Une section « nouvelle » est créée avec ce seul passage. | `data/hub-matiere/<slug>.json` → page du dossier. Fiches, Hubs et réseaux sociaux inchangés. |
| REVIEW | Rien n’est écrit. La proposition reste en `REVIEW_REQUIRED` et n’est jamais renvoyée à l’identique. | — |
| REJECT | Rien n’est écrit. La proposition est close et n’est pas relancée sans fait nouveau. | — |
| VALIDATE (opportunité) | Rédige un brouillon d’article versionné. | `docs/editorial/brouillons/<sujet>-<empreinte>.md`, sans route, post ni sitemap. |

### Lot 2 — Acteurs de terrain

Même composant (`ActeurTerrain.astro`), même contrat (`validerActeurs`) et même circuit d’enrichissement, avec quatre changements :

- `fusionnerActeurs` : un patch s’ajoute au bloc approuvé au lieu de le remplacer. Rien n’est retiré, aucun point n’est dupliqué et aucune clé de source n’est écrasée. Le patch réel de FR-2026-0048 (25 points) est idempotent.
- `enrichir-fiche --acteurs-memoire` : la matière validée en mémoire (paroles de collectifs, publications d’acteurs) est versée au bloc d’une fiche.
  - Dry run sur POC-05 : 1 acteur, 2 points, version b0d36ead → d6293ae7.
  - Le circuit existant (aperçu, GO) suit.
- `parolesHorsActeurs` : une parole dont toutes les sources sont des documents de l’acteur n’est plus répétée dans « Paroles et réactions ».
- Le titre passe au pluriel quand la fiche compte plusieurs acteurs.

Distinctions conservées :
- document d’acteur (`categorie: document_acteur`) ;
- parole rapportée par la presse (« Selon <média> … Position attribuée … elle n’établit pas un fait ») ;
- fait établi (chronologie de la fiche).

### Lot 3 — Opportunités de création éditoriale

- `scripts/lib/opportunites.mjs` et le CLI `scripts/proposer-opportunites.mjs` exploitent les signaux Muse `POSITION_GENERALE` et `ANNONCE_TRANSVERSALE_A_EXAMINER`, plus `SIGNAL_AFFAIRE_POSSIBLE` et `PISTE_A_QUALIFIER` quand ils ne sont pas rattachés.
- Les signaux sont regroupés par sujet, avec une expression précise (jamais « la loi » seule).
- Une carte exige au moins deux acteurs distincts, chacun avec une identité vérifiée au registre et un post original lu. Un repartage ou un second post du même compte ne compte pas comme une voix supplémentaire.
- VALIDATE produit un brouillon qui porte en tête son empreinte : le GO de publication ne vaudra que pour ce texte.
- **Premier cas, « loi intégrale »** : l’expression n’apparaît dans aucun fichier Muse du 11 au 18/12.
  - La matière réelle porte sur le projet de loi relatif à la protection des enfants, adopté par le Sénat le 17/12 (imprescriptibilité, appel à saisir le Conseil constitutionnel).
  - Comptes concernés : mouv_enfants, arnaud_gallais, enfantbleu_lyon, metooecole, intouchables2027.
  - Résultat : 0 acteur prouvé sur 5. Quatre comptes sont absents du registre ; metooecole y figure mais n’est pas vérifié. Le jeton du dépôt Muse est absent des secrets. **Aucune carte n’est envoyée**, ce qui est le comportement attendu.

## 3. Revue du 19/12 (GO de principe d’Adrien) — corrections

### Réconciliation 36 faits → 34 groupes → 6 propositions

Les 36 informations restent toutes exploitables sur leurs fiches : l’instruction ne touche pas la projection. 34 d’entre elles sont projetées sur leur fiche. Les deux autres le sont déjà sur main pour une raison antérieure, sans rapport avec ce lot :
- 9f260d306f1d, mobilisation RFI rattachée à FR-2026-0004, sous HOLD ;
- b15a75d4803f, plan de formation rattaché à FR-2026-0011.

Une information jugée non pertinente pour le dossier Paris n’est jamais rejetée.

| Statut (dossier Paris) | Informations | Détail |
|---|---|---|
| Proposable | 8 (6 propositions) | Mobilisation RFI 21/03 · Rachida Dati (3 reprises : Sud Ouest ×2, CNEWS, 16/02) · Emmanuel Grégoire · parquet de Paris · Me Rebecca Royer (signalement non fait) · Me Arié Alimi (opacité de la municipalité) |
| Déjà dans le dossier | 5 | Plan de formation ×3 (JDD, 20 Minutes, Le Parisien : sources et dates différentes, jamais fusionnées), information des familles (BFMTV), L’Enfant Bleu (source déjà citée) |
| Fiche seulement | 10 | Paroles qui ne visent que leur affaire (dont l’autre propos de Me Royer et ceux de Me Cailliez), témoignages de parents, motivation judiciaire rapportée par un média, rassemblement propre à l’établissement |
| Acteurs de terrain | 2 | la cofondatrice (MeTooEcole) |
| Attribution insuffisante | 8 | Locuteur non identifiable (« l’un d’entre eux », « les inspectrices », « l’avocate » sans nom, « le communiqué », « la plainte », « le conseil »…) |
| Temporalité à vérifier | 2 | Période extraite postérieure à la publication |
| Trop générique | 1 | « mesures de renforcement de l’encadrement », sans objet ni date |

### GO antérieurs et destinations nouvelles

Aucune nouvelle validation n’est demandée pour une incorporation déjà couverte :
- l’information reste sur sa fiche en vertu du GO déjà donné ;
- un passage déjà présent dans le dossier (même source ou même objet) n’est pas reproposé ;
- un fait déjà proposé (décidé ou en attente) n’est jamais relancé.

À l’inverse, le dossier est une destination nouvelle : chaque passage y exige un VALIDATE.

### Éligibilité des prises de parole

Il n’y a plus d’exclusion par catégorie. Élu, candidat, avocat, collectif ou parent : la même règle de pertinence s’applique. La parole doit porter sur la réponse publique ou sur le système, et pas seulement sur son affaire.

Chaque passage est contextualisé : « dans un article consacré à l’affaire de… ». Les désignations sont nettoyées (« Rachida Dati qui » devient « Rachida Dati » ; « auprès de l’AFP l’avocat X » devient « l’avocat X »).

**Rachida Dati.** Sa qualité est établie par la source même de la déclaration : CNEWS, dépêche AFP du 16/02/2026, « La candidate LR et MoDem à la mairie de Paris Rachida Dati ». La qualité est datée et ne vaut que jusqu’au 22/03/2026, date des municipales. Je n’ai pas retrouvé d’article TF1 Info ; la même dépêche est reprise par CNEWS, franceinfo, France 3 et ICI.

### Registre des acteurs (`data/associations-watchlist.json`), preuves conservées

| Compte | Décision | Preuve vérifiée |
|---|---|---|
| metooecole | vérifié | Pétition Change.org lancée par la cofondatrice du collectif (porte-parole déjà au registre) : « Instagram @metooecole » |
| mouv_enfants | vérifié | Podcast KIDS, 06/02/2026 : « contactez Mouv’Enfants ici https://www.instagram.com/mouv_enfants/ » ; présidence d’Arnaud Gallais établie par mouvenfants.fr/gouvernance |
| enfantbleu_lyon | vérifié | Le site officiel enfantbleu-lyon.fr renvoie vers ce compte. Nouvel organisme, distinct de L’Enfant Bleu nationale |
| arnaud_gallais | en attente | Seule source : une propriété Wikidata sans référence. Il est enregistré comme porte-parole de Mouv’Enfants : une fois vérifié, il comptera pour le même acteur que l’association |
| intouchables2027 | en attente | Identité non établie |

Les comptes identifiés sont rangés dans `comptes_identifies` : reconnus quand Muse les signale, ils ne sont **pas** ajoutés à la veille Instagram (`suivi.pages`), dont le périmètre de 6 comptes et le budget restent inchangés.

LinkedIn n’a pas été retenu comme preuve : la page est inaccessible sans connexion, et le site officiel de l’association suffit.

Les voix d’une opportunité se comptent désormais **par organisme** : un dirigeant et son association ne font jamais deux voix.

### Opportunités : actualité institutionnelle sur source officielle

Il y a deux textes distincts :
- **pjl25-911**, « Projet de loi relatif à la protection des enfants », adopté définitivement le 17/12/2026 ;
- **ppl26-045**, « Proposition de loi apportant une réponse intégrale au phénomène des violences sexuelles et sexistes », en première lecture au Sénat.

Le cas a été ajouté sans nouveau moteur. Le sujet déclare ses sources officielles, et `proposer-opportunites` les relit avec `lireDocument` et `relireSource`. Si **toutes** sont relues et que leur titre exact est retrouvé, la proposition remonte sans attendre deux acteurs.

L’empreinte ne dépend pas de l’issue des lectures : un échec réseau ne crée jamais une nouvelle carte. Une réaction d’acteur prouvée plus tard donne une nouvelle proposition.

L’étape est branchée dans sny-clics avant l’envoi de la file. Elle s’exécute en `continue-on-error` et n’expose aucun jeton Muse. VALIDATE ne produit que le brouillon.

### Accès Muse

Il n’existe aucun mécanisme réutilisable :
- `sny-muse-inbox` n’a ni secret ni workflow ;
- le seul jeton GitHub du dépôt SNY (`SNY_WEBHOOK_GITHUB_TOKEN`) est limité à « Actions : écriture, ce seul dépôt » ;
- le `GITHUB_TOKEN` d’un workflow ne lit pas un autre dépôt privé.

La procédure minimale est au §7. Elle ne bloque ni le lot 1, ni le lot 2, ni la carte institutionnelle.

## 4. Preuves

| Contrôle | Résultat |
|---|---|
| Instruction sur les 36 faits réels (fixture `scripts/qa/fixtures/dossier-paris-36-faits-18-12.json`, particuliers pseudonymisés) | 34 groupes. Répartition : 8 informations proposables en 6 propositions · 5 déjà dans le dossier · 10 fiche seulement · 2 acteurs de terrain · 8 attribution insuffisante · 2 temporalité à vérifier · 1 trop générique. |
| `project-evenements --diff --instruction-a-blanc` sur Neon réel (SNY_DRY, sans jeton Telegram) | 6 propositions, toutes avec une source relue et la citation retrouvée (Dati : retrouvée sur l’une des sources du groupe). Projection inchangée. Rien écrit. |
| `scripts/qa/test-circuit-editorial.mjs` (nouveau, bloquant) | 37 contrôles OK : positif, rejets, rejeu, double clic, échec transitoire, GO concurrents, section disparue, absence de publication non autorisée, éligibilité sans catégorie, qualité datée, opportunités (convergence, actualité institutionnelle, voix par organisme), registre, acteurs de terrain, vérification du site servi. |
| `run-all.mjs` | **QA_PASSED**. Aucun bloquant web ou commun, porte sociale ouverte. Les constats « corpus réel » (R5 relaxes, R9 doublon 0028/0055) sont non bloquants et identiques sur main. |
| Bout en bout local : 3 passages appliqués → `astro build` → `ecartsDossierPur` sur `web/dist/territoires/paris/periscolaire/index.html` | 0 écart, les 3 passages rendus, la section nouvelle rendue. Contre-épreuve : un passage retiré de la page produit 1 écart. Le fichier de données est restauré à l’identique. |
| Builds public et brouillons (`SNY_DRAFTS=1`) | OK (109 pages en brouillons). |
| `proposer-opportunites` à blanc, sans jeton Muse, réseau réel | Les 2 dossiers du Sénat sont relus et leur titre retrouvé : 1 carte « actualité institutionnelle ». Avec la matière Muse locale, les originaux ne sont pas lus (pas de jeton Meta en local) : aucune voix ajoutée. |
| Défaut trouvé par le test de rejeu | La clé du rapport de stock incluait les statuts. Un fait proposé, devenu « déjà décidé » au passage suivant, aurait relancé un second rapport. La clé est désormais fondée sur les seuls identifiants. |

## 5. Écarts restants

1. **Muse en CI** : non activé, faute de jeton (procédure au §7). La convergence d’acteurs ne fonctionnera qu’une fois ce jeton en place. La carte institutionnelle, elle, fonctionne sans.
2. **Mesures de production** : les 36 rappels du 18/12 sont exclus de « dossiers sans suite 14 j », pour éviter une fausse alerte au 01/01.
3. **Brouillon d’article** : V1 est une trame sourcée (textes officiels, réactions prouvées, limites). La rédaction du contenu des textes se fait en revue, depuis les sources officielles seulement.

## 6. Ce qui se passera à la fusion

Premier passage de sny-clics :
- la projection journalise **un** rapport de stock et insère 6 propositions de dossier ;
- l’étape opportunités insère 1 carte « actualité institutionnelle ».

La file envoie 3 messages par passage, soit 7 messages en 3 passages (environ 1 h 30). Le dossier en ligne ne change qu’après un VALIDATE, et aucun article n’est publié sans le GO éditorial final.

## 7. Seule intervention d’accès (quand tu voudras Muse en CI)

1. Sur GitHub : Settings → Developer settings → Fine-grained tokens → Generate. Dépôt : `sny-muse-inbox` seulement ; permission Contents : Read-only.
2. Dans `sousnosyeux` : Settings → Secrets and variables → Actions → New secret `SNY_MUSE_INBOX_TOKEN`.
3. Me dire « Muse en CI » : je branche le secret sur l’étape opportunités et sur le cycle, puis je lève la garde de `test-muse-inbox`.
