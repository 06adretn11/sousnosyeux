# Instruction des remontées ouvertes — 23/12/2026

Mandat « Audit et amélioration de la Maintenance SousNosYeux », parties 1 et 2 : les 8 écarts graves, puis toutes les remontées encore ouvertes au registre (PR 255 comprise).
**Rien n'a été publié, fusionné, dispatché ni envoyé sur Telegram.** Une matière préparée n'est pas une correction servie : chaque ligne ci-dessous dit qui doit agir.

Les pages ont été relues le 23/12, de deux façons :

- les pages servies sur `sousnosyeux.org`, par un `fetch` simple ;
- les dossiers approuvés, par `scripts/lib/fiche-page.mjs`.

Les matières ont été validées en mode plan avec `node scripts/enrichir-fiche.mjs <ID>` : rien n'a été écrit.

## 1. Chiffres

| Mesure | Nombre | Détail |
|---|---|---|
| Remontées examinées | **54** | Toutes celles qui étaient ouvertes au registre le 23/12 (57 inscrites, dont 3 déjà closes) |
| Corrections préparées dans un circuit existant | **12** remontées passées `en_correction` | Détail dans la liste qui suit ; 2 autres `en_correction` (RM-20261205-01/02, code) sont inchangées |
| Déjà couvertes, URL ou commit à l'appui | **7** (`deja_integree`) | 5 sur pages servies, 2 sur commits de main |
| Non retenues, motif écrit | **9** | 4 preuves insuffisantes ou payantes, 5 hors périmètre |
| Doublon | **1** | RM-20261123-02 → RM-20261130-01 |
| Bloquées, attente d'arbitrage d'Adrien | **9** | §4 |
| Encore `qualifiee`, avec une décision écrite | **14** | 6 intégrations proposées mais non rédigées dans ce lot (Hubs, page Paris, rassemblement 0151) ; 1 rattachée à la reprise 0005 (RM-20261215-07) ; 3 preuves à consolider ou relire (0027, budget Paris, Sénat/POC-05) ; 4 composants techniques laissés à l'audit de maintenance (RM-20261205-03/04, RM-20261218-02, RM-20261220-01) |
| Vérifiées en production dans ce lot | **0** | Aucune correction n'est servie : elles attendent toutes un GO |

Corrections préparées (12) :

- 4 par une matière d'enrichissement :
  - FR-2026-0061 ;
  - FR-2026-0137 ;
  - FR-2026-0157 ;
  - FR-2026-0154, qui couvre 2 remontées.
- 1 dans la page Paris.
- 6 par une reprise de fiche (`regenerer`) :
  - FR-2026-0115, qui couvre 2 remontées ;
  - FR-2026-0005 ;
  - FR-2026-0148, qui couvre 2 remontées ;
  - FR-2026-0149.

Sur les 7 remontées déjà couvertes :

- 5 l'ont été par la révision des fiches 0151/0153 (PR 239/242) et par la correction des communes ;
- 2 l'ont été par des commits de main : 6782d315 / 299e2998 et 287f9cb9 / 2ed5d36e.

Les 9 remontées non retenues se répartissent ainsi :

- 4 pour preuve insuffisante ou article payant : Mediapart blog, pétition, Le Monde, Mediacités ;
- 5 hors périmètre : Échoppe, Mérignac, Colombes, et les nouvelles affaires Grands Champs, Sarrette, Gutenberg et Alleray, qui relèvent de la Discovery.

## 2. Les 8 écarts graves

| Remontée | Affaire | Preuve relue le 23/12 | Toujours vrai sur la page servie | Ce qui est préparé | GO |
|---|---|---|---|---|---|
| RM-20261216-01 | Saint-Genès 0061 | Dossier approuvé : étapes 15 (Sud Ouest, 04/2025) et 28 (RCF) au présent | Oui | `data/fiches-enrichissements/FR-2026-0061.json`, révision qui retire les 2 étapes. Plan : d92edd38f09a6d49 → 52214d7537c30400. Le bloc Suite est recalculé | Fusion de la PR → dispatch `sny-maj-fiches case=FR-2026-0061 enrichir` → clic Telegram |
| RM-20261218-04 | Soyaux 0137 | ici (2/12 et 16/12). Aucune source primaire sur l'issue du 8/12, seulement un agrégateur | Oui (3 étapes, dont 2 au futur) | `FR-2026-0137.json` : 3 étapes → 1 au passé, « issue non rapportée ». Plan : 55a7f154f8e2dd0b → 75f42d80ebc920a3 | Même chemin. **Limite :** la ligne d'en-tête « Évolution rapportée » n'est pas recalculée par une révision (§5) |
| RM-20261216-02 | Étuz 0155 | Dossier : clôture par contribution citoyenne le 28/01/2026 ; enquête distincte en recherche des causes de la mort | Oui | Aucune matière : l'en-tête (situation) n'est corrigeable ni par une révision ni par des corrections ciblées. Les deux procédures restent séparées | Dispatch `case=FR-2026-0155 regenerer=true` + **arbitrage** de l'état de la carte (« enquête ») avant toute migration |
| RM-20261130-01 (+ 20261123-02) | Tarnos 0115 | Délibération 2026-11-164 : PDF **scanné, sans texte** (pdfjs : 3 pages vides). Sud Ouest 12/11 et 16/12 : réservés aux abonnés | Oui (« sera soumis au vote ») | RM-20261123-02 classée doublon de RM-20261130-01, historique conservé. Le communiqué du 17/07 est ajouté aux sources extra (RM-20261207-01) | **Arbitrage :** Adrien relit p. 1–3 et décide de rattacher la pièce (migration GO-NNN). En parallèle, dispatch `case=FR-2026-0115 regenerer=true` pour RM-20261123-01 et RM-20261207-01 |
| RM-20261223-01 | La Bourboule 0157 | La Dépêche (16/12, déjà citée) : **18 mois avec sursis**, soins, FIJAIS. La remontée omettait le sursis ; c'est corrigé au registre | Oui (« une condamnation est rapportée ») | `FR-2026-0157.json` : `etat`, égal à l'état de la carte, et étape datée du 16/12. Plan : 631c7fb6b680a5af → 2e22b574e4780818 | Fusion → dispatch `enrichir` → clic Telegram |
| RM-20261220-02 | Page Paris | Petite loi Sénat 234 : art. 13 XII, échéance 1/09/2028 ; art. 47 (L. 551-1 A, L. 551-3), sans date propre | Oui | Puce du 17/12 réécrite dans `data/pages-editoriales/paris.json` (QA 26/26). La remontée se trompait aussi sur la portée de l'art. 47, qui couvre bien le périscolaire : c'est corrigé au registre | Fusion de la PR |
| RM-20261208-01 | Montauban 0150 | Radio Totem (1/12) : jugement d'un volet distinct (images, tentative de corruption) ; une information judiciaire suit les plaintes des parents de la maternelle | Oui (404) | Aucune modification de l'état « Mis en examen » | **Arbitrages :** 1) dispatch `case=FR-2026-0150 designee=true` ; 2) mentionner ou non le jugement comme étape distincte ; 3) libellé « maternelle non nommée » |
| RM-20261217-01 | Courbevoie 0143 | Le Figaro (14/12) : 4 animateurs suspendus, mission d'information validée le 14/12, enquête en cours. Vœu du 7/12 non relu | Oui (404) | Aucune : une première fiche est nécessaire avant tout enrichissement | Dispatch `case=FR-2026-0143 designee=true`, puis jalons municipaux. Libellé « centre de loisirs » / « maternelle » à arbitrer |

Aucune PR ouverte ne traite ces écarts. Les PR 243, 249, 252 et 255 sont sans recouvrement. Les commits récents sur `data/` ont publié ces fiches sans corriger les lignes signalées.

## 3. Les 404 : cause racine et liste

**Constat.** La carte affiche les **92** affaires publiques de `data/cases.json`. Une page `/affaires/<id>/` n'est construite que pour les **77** clés `fiches_approuvees` de `data/evenements.json` (`web/src/pages/affaires/[id].astro` → `fichesApprouvees()`). La carte omet correctement le lien « Fiche → » quand il n'y a pas de fiche, donc aucun lien n'est cassé. Mais l'URL directe répond 404, et Dot la teste.

**Cause racine.** Une première fiche n'est proposée automatiquement que si une source a moins de 7 jours (`proposer-premieres-fiches.mjs`). Une affaire publiée sans fiche dans cette fenêtre n'est plus jamais reproposée, et aucun rapport ne la signale.

Deux mécanismes l'aggravent :

- **FR-2026-0150 :** 5 refus ETAT_CARTE_PERIME_OU_CONTREDIT et 1 erreur de génération entre le 21 et le 27/11. Le dispatch `designee` prévu le 28/11 n'a pas abouti à une fiche approuvée.
- **FR-2026-0143 :** matière validée (GO 107ce96e, 7e837dd9, 27/11) tombée en NO_DESTINATION (« aucune destination ») et perdue.

**Les 15 affaires sur la carte sans page servie :**

| Affaire | Lieu |
|---|---|
| FR-2026-0004 | Vigée Lebrun, Paris 15e |
| FR-2026-0013 | Clément-Ader, Athis-Mons |
| FR-2026-0016 | Lagon des Ours, Paris 11e |
| FR-2026-0026 | collège, Essonne |
| FR-2026-0058 | Marseille |
| FR-2026-0059 | Jules-Verne, Dinard |
| FR-2026-0065 | Joliot-Curie, Vénissieux |
| FR-2026-0066 | Saint-Stanislas, Nantes |
| FR-2026-0068 | Notre-Dame du Sacré-Cœur, Dax |
| FR-2026-0075 | Saint-Pierre-d'Oléron |
| FR-2026-0080 | Stephen-Liégeard, Brochon |
| FR-2026-0081 | Auguste-Delaune, Bobigny |
| FR-2026-0143 | Théophile-Gautier, Courbevoie |
| FR-2026-0145 | Noyant-Villages |
| FR-2026-0150 | Montauban |

**Correction de code proposée, non appliquée** (le périmètre de ce lot exclut `scripts/`), sans nouveau workflow :

1. Ajouter au passage quotidien existant un constat « publiée sans fiche depuis plus de 7 jours » : la différence entre `cases.json` et `fiches_approuvees`. Ce constat alimente `proposer-premieres-fiches --case <ID> --sans-delai`, plafonné à quelques affaires par jour, et il est visible dans le compte rendu.
2. Une matière validée qui tombe en NO_DESTINATION déclenche une proposition de première fiche au lieu d'être abandonnée.
3. Un refus ETAT_CARTE_PERIME_OU_CONTREDIT renvoie à l'arbitrage de l'état (RM-20261205-01) au lieu de clore l'affaire en silence.

Pour les 13 affaires qui ne sont pas traitées ici, un rattrapage ponctuel suffit : dispatch `sny-maj-fiches case=<ID> designee=true`, une affaire à la fois, chacune avec son GO Telegram.

## 4. Actions de GO, regroupées

**A. Fusionner cette PR**, après une CI verte. Effets :

- la page Paris est corrigée (RM-20261220-02) ;
- les matières 0061, 0137, 0154 et 0157 sont versionnées ;
- deux sources extra sont ajoutées (0115 communiqué du 17/07, 0149 Observateur de Beauvais) ;
- le registre est mis à jour.

**B. Dispatches `sny-maj-fiches`**, chacun suivi d'un clic Telegram :

- `enrichir` : FR-2026-0061, FR-2026-0137, FR-2026-0154, FR-2026-0157 ;
- `regenerer` : FR-2026-0115, FR-2026-0005, FR-2026-0148, FR-2026-0149, FR-2026-0155 ;
- `designee` (première fiche) : FR-2026-0143, FR-2026-0150, après l'arbitrage C2.

**C. Arbitrages d'Adrien :**

1. **Étuz :** l'état de la carte « enquête » face à une procédure de 2025 close par une alternative aux poursuites.
2. **Montauban :**
   - première fiche ;
   - mention ou non du jugement du volet distinct ;
   - libellé.
3. **Courbevoie :** libellé « centre de loisirs » ou « maternelle ».
4. **Tarnos :** relire la délibération scannée et la décision 2026-301, puis rattacher ces pièces par migration (RM-20261130-01, RM-20261203-02).
5. **Beauvais :** nommer ou non L'Astuce (lieu d'exercice) dans le libellé de la carte (RM-20261128-04).
6. **Vandrezanne :** corriger l'événement 0cfab5504386 de `data/evenements.json`. La parole « cette mère » est celle de la mère citée sous pseudonyme ; la période « septembre 2026 » est fausse (RM-20261217-02).
7. **Tarnos :** actes d'enquête chiffrés (RM-20261126-03, inchangé).
8. **Digest des éléments écartés** (RM-20261205-05, inchangé).

## 5. Limites constatées, sans les contourner

- **Une révision ne recalcule que les lignes « mesure » du bloc Suite.** Les lignes « Évolution rapportée » (Soyaux) et la situation judiciaire (Étuz) restent figées tant qu'il n'y a pas de reprise `regenerer`. À traiter dans l'audit, au même endroit que RM-20261220-01.
- **Les PDF scannés sont illisibles** pour le circuit de reprise (Tarnos). Le circuit lit les PDF texte avec pdfjs, mais il n'a pas d'OCR.
- **La relecture locale des PDF exige `pdfjs-dist`.** Il est installé en CI, pas dans les worktrees.
- **Les remontées de Dot peuvent être inexactes** : 2 sur 8 graves l'étaient, sur La Bourboule (sursis omis) et sur la portée de l'art. 47. La relecture de la preuve par SNY reste obligatoire avant toute matière.

🤖 Rapport rédigé avec [Claude Code](https://claude.com/claude-code)
