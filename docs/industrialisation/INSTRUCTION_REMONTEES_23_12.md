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
| RM-20261216-02 | Étuz 0155 | Dossier : clôture par contribution citoyenne le 28/01/2026 ; enquête distincte en recherche des causes de la mort | Oui | Matière `FR-2026-0155.json` (ajout du 23/12) : la fiche rejoint l’état DÉJÀ porté par la carte (« relaxe / non-lieu / classement »), avec le texte « procédure close sans jugement » ; l’enquête sur les causes de la mort reste distincte. Plan : 1173e8ce → ee027e8f | **Arbitrage** du libellé (§7), puis dispatch `enrichir` |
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

## 6. Réconciliation des chiffres (57 / 54 / 52)

Ces chiffres sont établis depuis les fichiers, pas depuis le rapport. Le décompte se fait avec `grep -c "^### RM-"` et `scripts/remontees.mjs etat`.

| Chiffre | D'où il vient | Contenu |
|---|---|---|
| **57** | Registre après la PR 255 (`38619ef4`) | 32 remontées déjà sur main (`0f3206d8`), plus les **25** blocs Dot de `docs/growth/SNY_remontees_2026-12-21.md`, tous inscrits (25 ajouts, 0 retrait) |
| **54** | Les remontées ouvertes dans ces 57 | 57 moins 3 déjà closes avant le 23/12 : RM-20261126-05 (`deja_integree`), RM-20261126-11 (`non_retenue`), RM-20261218-03 (`verifiee`) |
| **52** | Les 54 ouvertes moins 2 | 2 remontées instruites mais dont le statut ne change pas : **RM-20261205-01** et **RM-20261205-02** (composants de code, `en_correction` avant comme après, note ajoutée). Le rapport les mentionnait en note sans les compter dans le total : c'est corrigé ci-dessous |

Décompte exact des 57 remontées :

| Classe | Nombre |
|---|---|
| Corrections préparées | 12 |
| Déjà intégrées | 7 |
| Non retenues | 9 |
| Doublon | 1 |
| Arbitrages | 9 |
| Qualifiées, avec une décision écrite | 14 |
| Instruites, statut inchangé (code) | 2 |
| **Total instruit** | **54** |
| Closes avant le 23/12 | 3 |
| **Total du registre** | **57** |

Les 9 arbitrages comprennent 2 remontées déjà en `attente_arbitrage` avant le 23/12 (RM-20261126-03, RM-20261205-05) et 7 nouvelles.

Depuis le 23/12, la matière d'Étuz (FR-2026-0155.json) est préparée. Elle reste en arbitrage : c'est le libellé qui est à décider.

La table « Annexe A » donne une ligne par remontée. Chaque ligne indique le statut avant, le statut après et la classe. Elle est vérifiable en comparant `git show 38619ef4:docs/referentiel/REMONTEES.md` au registre de cette branche.

## 7. Tableau unique des 9 arbitrages

Les citations « publiées » ont été relevées sur sousnosyeux.org le 23/12. Le tableau ne donne aucun nom de mis en cause ni aucun nombre d'enfants.

| Affaire | RM | Publié aujourd'hui | Nouvel élément | Source | Enjeu | Options (effet · circuit) | Recommandation |
|---|---|---|---|---|---|---|---|
| FR-2026-0155 Étuz | RM-20261216-02 | Fiche : « Situation judiciaire · Enquête » (L'Est Républicain : enquête en « découverte des causes de la mort ») et « Issue de la procédure à documenter ». **Carte :** « relaxe / non-lieu / classement » | Procédure de 2025 close le 28/01/2026 après paiement d'une contribution citoyenne (alternative aux poursuites) ; enquête distincte sur les causes de la mort, sans lien établi selon le parquet | L'Est Républicain, 15/12, libre, lu en entier par Dot ; déjà cité par la fiche | Procédures distinctes. Fiche et carte divergent. Le libellé « relaxe / non-lieu / classement » peut se lire comme une relaxe | A) Fiche alignée sur la carte, texte « procédure close sans jugement » + enquête distincte · `enrichir` (matière prête, plan → ee027e8f). B) Garder la fiche en l'état · aucun. C) Changer l'état de la carte · migration GO-NNN | **A** : la carte est déjà à cet état et le texte dit exactement ce qui s'est passé, sans parler de relaxe |
| FR-2026-0115 Tarnos | RM-20261130-01 | « Mesure annoncée, sans confirmation… : selon Sud Ouest, la validation d'un avenant… sera soumise au vote du prochain Conseil municipal » | Avenant n° 1 adopté le 10/11 (délibération 2026-11-164) | Ville de Tarnos, PDF scanné, libre, **non lu par SNY** (pas de texte) ; Sud Ouest 12/11 et 16/12, **payants** | Une annonce périmée reste servie. La preuve n'est pas lisible par le circuit | A) Adrien relit p. 1–3, la pièce est rattachée à l'affaire, puis révision de l'étape · migration GO-NNN + `enrichir`. B) Retirer l'étape périmée sans la remplacer · `enrichir` (révision). C) Attendre un article libre · aucun | **A**, sinon **B** : ne jamais garder au futur un vote passé |
| FR-2026-0115 Tarnos | RM-20261203-02 | « Le maire de Tarnos a confirmé, lors du Conseil municipal du 22 septembre 2026, que la Ville s'est bien constituée partie civile » | Acte : décision municipale 2026-301 du 24/08 | Ville de Tarnos, PDF, libre, non lu par SNY ; PV du conseil, lu par Dot | Faible : la date de l'acte diffère de celle de sa confirmation | A) Rattacher la décision et dater l'acte · migration + `enrichir`. B) Laisser en l'état (la confirmation du 22/09 est exacte) · aucun | **B** dans l'immédiat, **A** avec RM-20261130-01 si Adrien relit les PDF |
| FR-2026-0115 Tarnos | RM-20261126-03 | « Le parquet de Dax a précisé dans un communiqué que les enfants concernés sont inscrits au centre de loisirs municipal de Tarnos » | Communiqué du 9/11 : actes d'enquête chiffrés (auditions, examens) | L'Est Républicain 10/11, corps non relu par SNY | Risque de chiffre lu comme un nombre de victimes (E5) | A) Mentionner des actes d'enquête « nombreux », sans chiffre · `regenerer`. B) Ne pas reprendre · aucun | **B** : l'apport est faible et le risque E5 réel |
| FR-2026-0150 Montauban | RM-20261208-01 | Carte : « maternelle non nommée · Montauban · Mis en examen » ; fiche **404** | Jugement du 1/12 (2 ans ferme, appel annoncé) sur un volet **distinct** (images, tentative de corruption), parti d'un signalement extérieur ; une information judiciaire suit les plaintes de la maternelle | Radio Totem 1/12, libre, lu par SNY | **Risque d'inversion de procédure** : attribuer le jugement aux faits de la maternelle | A) Première fiche sur les seuls faits de la maternelle (mise en examen) · `designee`. B) A + jugement en étape distincte, présentée comme une autre procédure · `designee` puis `enrichir`. C) Pas de fiche · aucun | **A**, puis B seulement après une relecture humaine de la séparation |
| FR-2026-0143 Courbevoie | RM-20261217-01 | Carte : « Centre de loisirs Théophile Gautier · Courbevoie · Enquête » ; fiche **404** | Animateurs suspendus depuis octobre ; mission d'information validée le 14/12 ; enquête judiciaire en cours ; vœu municipal du 7/12 | Le Figaro 14/12, lu par SNY ; délibération 7/12 (PDF), lue par Dot seulement | Matière validée le 27/11 perdue (NO_DESTINATION) ; libellé de structure incertain | A) Première fiche · `designee`, puis jalons municipaux · `enrichir`. B) A + libellé « école maternelle » · migration GO-NNN | **A** ; libellé à trancher après lecture d'une 2e source |
| FR-2026-0149 Beauvais | RM-20261128-04 | « périscolaire non nommée · Beauvais · Mise en examen » | Lieu d'exercice de l'animateur : centre L'Astuce (situé à l'école Jules-Ferry selon le règlement municipal) | L'Observateur de Beauvais 20/11, libre, lu en partie par SNY ; règlement intérieur, libre | Le lieu d'exercice n'est pas le lieu des faits | A) Nommer « centre L'Astuce (lieu d'exercice) » · migration GO-NNN. B) Garder « non nommée » · aucun | **B** tant que le lieu des faits n'est pas établi |
| FR-2026-0151 Paris 13e | RM-20261217-02 | Paroles : « Cette mère · Septembre 2026 », citation, à côté de l'entrée sous pseudonyme | Même mère (franceinfo) ; la période de septembre est fausse (le courriel date de mi-novembre) | franceinfo 13/12, libre, **lu en entier par SNY** | Doublon de parole et date erronée | A) Fusionner les deux entrées et retirer la période · correction de `data/evenements.json` (événement 0cfab5504386), PR. B) Retirer l'entrée « cette mère » · même circuit | **A** |
| Composant `maintenance-cycle` | RM-20261205-05 | Aucun digest des éléments écartés | Mandat du 01/12 : digest quotidien proposé | Documents internes | Angles morts de la maintenance | A) Bloc dans le compte rendu quotidien existant, sans nouvel alerting · PR. B) Ne rien ajouter · aucun | **A**, dans l'audit de maintenance (même besoin que la visibilité Muse) |

## 8. Commandes prêtes (à lancer par Adrien après fusion, une à la fois)

Inputs réels de `.github/workflows/sny-maj-fiches.yml` : `case` (texte), `designee`, `enrichir`, `regenerer` (booléens).

Le groupe de concurrence est `sny-maj-fiches`, sans annulation. GitHub ne garde qu'**un** passage en attente par groupe : il faut attendre la fin de chaque passage avant de lancer le suivant.

Les matières et les sources extra doivent être sur main : la PR 258 doit donc être fusionnée avant.

| Commande | Preuve qui la fonde |
|---|---|
| `gh workflow run sny-maj-fiches.yml --repo 06adretn11/sousnosyeux --ref main -f case=FR-2026-0061 -f enrichir=true` | Matière FR-2026-0061, plan d92edd38 → 52214d75 |
| `… -f case=FR-2026-0137 -f enrichir=true` | Plan 55a7f154 → 75f42d80 ; ici 2/12 et 16/12 |
| `… -f case=FR-2026-0154 -f enrichir=true` | Plan c1f8382c → 7fad90db ; Seven Radio 11/12 |
| `… -f case=FR-2026-0157 -f enrichir=true` | Plan 631c7fb6 → 2e22b574 ; La Dépêche 16/12 |
| `… -f case=FR-2026-0155 -f enrichir=true` | **Après l'arbitrage n° 1** ; plan 1173e8ce → ee027e8f |
| `… -f case=FR-2026-0115 -f regenerer=true` | Sources extra : Ville 12/10 et communiqué 17/07 |
| `… -f case=FR-2026-0005 -f regenerer=true` | Source extra : franceinfo/AFP 14/11 |
| `… -f case=FR-2026-0148 -f regenerer=true` | Sources extra : Figaro/AFP 27/11 et 2 autres |
| `… -f case=FR-2026-0149 -f regenerer=true` | Source extra : L'Observateur de Beauvais 20/11 |
| `… -f case=FR-2026-0143 -f designee=true` | Le Figaro 14/12 ; carte « Enquête » |
| `… -f case=FR-2026-0150 -f designee=true` | **Après l'arbitrage Montauban** ; Radio Totem 1/12 |

`regenerer` pour FR-2026-0155 n'est plus nécessaire si l'option A est retenue.

Chaque passage propose une MISE À JOUR sur Telegram. Rien n'est publié sans le clic d'Adrien.

## Annexe A — une ligne par remontée

| Remontée | Objet | Statut avant (PR 255) | Statut après (PR 258) | Classe dans le décompte |
|---|---|---|---|---|
| RM-20261123-01 | FR-2026-0115 | en_correction | en_correction | correction préparée |
| RM-20261123-02 | FR-2026-0115 | qualifiee | doublon | doublon |
| RM-20261126-03 | FR-2026-0115 | attente_arbitrage | attente_arbitrage | arbitrage |
| RM-20261123-04 | hub:landes | qualifiee | qualifiee | qualifiée + décision |
| RM-20261126-05 | FR-2026-0146 | deja_integree | deja_integree | close avant le 23/12 (hors lot) |
| RM-20261123-06 | hub:paris-11e | qualifiee | non_retenue | non retenue |
| RM-20261123-07 | hub:bordeaux-gironde | qualifiee | non_retenue | non retenue |
| RM-20261123-08 | hub:bordeaux-gironde | qualifiee | non_retenue | non retenue |
| RM-20261123-09 | FR-2026-0046 | qualifiee | non_retenue | non retenue |
| RM-20261126-10 | FR-2026-0027 | qualifiee | qualifiee | qualifiée + décision |
| RM-20261205-01 | composant:scripts/proposer-premieres-fiches.mjs | en_correction | en_correction | instruite, statut inchangé (code) |
| RM-20261205-02 | composant:scripts/verifier-site.mjs | en_correction | en_correction | instruite, statut inchangé (code) |
| RM-20261205-03 | composant:scripts/lib/diffusion-sociale.mjs | qualifiee | qualifiee | qualifiée + décision |
| RM-20261205-04 | composant:.github/workflows/sny-clics.yml | qualifiee | qualifiee | qualifiée + décision |
| RM-20261205-05 | composant:scripts/maintenance-cycle.mjs | attente_arbitrage | attente_arbitrage | arbitrage |
| RM-20261126-11 | FR-2026-0146 | non_retenue | non_retenue | close avant le 23/12 (hors lot) |
| RM-20261215-01 | FR-2026-0151 | qualifiee | deja_integree | déjà intégrée |
| RM-20261215-02 | FR-2026-0151 | qualifiee | deja_integree | déjà intégrée |
| RM-20261215-03 | FR-2026-0151 | qualifiee | deja_integree | déjà intégrée |
| RM-20261215-04 | FR-2026-0153 | qualifiee | deja_integree | déjà intégrée |
| RM-20261215-05 | FR-2026-0153 | qualifiee | deja_integree | déjà intégrée |
| RM-20261215-06 | FR-2026-0005 | qualifiee | en_correction | correction préparée |
| RM-20261215-07 | FR-2026-0005 | qualifiee | qualifiee | qualifiée + décision |
| RM-20261215-08 | FR-2026-0008 | qualifiee | non_retenue | non retenue |
| RM-20261215-09 | FR-2026-0003 | recue | non_retenue | non retenue |
| RM-20261215-10 | hub:paris-11e | recue | non_retenue | non retenue |
| RM-20261215-11 | hub:paris-11e | qualifiee | qualifiee | qualifiée + décision |
| RM-20261218-01 | composant:scripts/qa/run-all.mjs | en_correction | deja_integree | déjà intégrée |
| RM-20261218-02 | composant:scripts/qa/test-format-abonnement.mjs | qualifiee | qualifiee | qualifiée + décision |
| RM-20261218-03 | FR-2026-0002 | verifiee | verifiee | close avant le 23/12 (hors lot) |
| RM-20261219-01 | composant:scripts/lib/discovery-messages.mjs | qualifiee | deja_integree | déjà intégrée |
| RM-20261220-01 | composant:scripts/lib/enrichissement.mjs | qualifiee | qualifiee | qualifiée + décision |
| RM-20261216-01 | FR-2026-0061 | qualifiee | en_correction | correction préparée |
| RM-20261218-04 | FR-2026-0137 | qualifiee | en_correction | correction préparée |
| RM-20261216-02 | FR-2026-0155 | qualifiee | attente_arbitrage | arbitrage |
| RM-20261130-01 | FR-2026-0115 | qualifiee | attente_arbitrage | arbitrage |
| RM-20261223-01 | FR-2026-0157 | qualifiee | en_correction | correction préparée |
| RM-20261220-02 | page:paris | qualifiee | en_correction | correction préparée |
| RM-20261208-01 | FR-2026-0150 | recue | attente_arbitrage | arbitrage |
| RM-20261217-01 | FR-2026-0143 | qualifiee | attente_arbitrage | arbitrage |
| RM-20261218-05 | FR-2026-0154 | qualifiee | en_correction | correction préparée |
| RM-20261216-03 | FR-2026-0154 | qualifiee | en_correction | correction préparée |
| RM-20261217-02 | FR-2026-0151 | qualifiee | attente_arbitrage | arbitrage |
| RM-20261223-02 | FR-2026-0151 | qualifiee | qualifiee | qualifiée + décision |
| RM-20261128-01 | FR-2026-0148 | qualifiee | en_correction | correction préparée |
| RM-20261128-02 | FR-2026-0148 | qualifiee | en_correction | correction préparée |
| RM-20261128-03 | FR-2026-0149 | qualifiee | en_correction | correction préparée |
| RM-20261128-04 | FR-2026-0149 | qualifiee | attente_arbitrage | arbitrage |
| RM-20261129-01 | FR-2026-0048 | qualifiee | non_retenue | non retenue |
| RM-20261130-02 | FR-2026-0124 | qualifiee | non_retenue | non retenue |
| RM-20261203-01 | POC-05 | qualifiee | qualifiee | qualifiée + décision |
| RM-20261203-02 | FR-2026-0115 | qualifiee | attente_arbitrage | arbitrage |
| RM-20261207-01 | FR-2026-0115 | qualifiee | en_correction | correction préparée |
| RM-20261203-03 | hub:paris-11e | qualifiee | qualifiee | qualifiée + décision |
| RM-20261204-01 | hub:paris-11e | qualifiee | qualifiee | qualifiée + décision |
| RM-20261128-05 | hub:paris-11e | qualifiee | qualifiee | qualifiée + décision |
| RM-20261206-01 | page:paris | qualifiee | qualifiee | qualifiée + décision |

🤖 Rapport rédigé avec [Claude Code](https://claude.com/claude-code)
