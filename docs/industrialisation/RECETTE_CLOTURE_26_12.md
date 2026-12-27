# Recette de clôture — Maintenance, Muse, pistes, fiches (26/12/2026)

Mandat d'Adrien du 26/12. Phase de recette, de rattrapage et de clôture : aucune refonte. Adrien fait les fusions et crée le secret Muse.

## 1. Corrections intégrées sur `main`
**Aucune pour l'instant.** Les 8 PR du lot (périmètre de la contre-expertise, 27/12) sont ouvertes, vertes, et attendent la fusion manuelle.

| Ordre | PR | Objet | CI |
|---|---|---|---|
| 1 | 255 | Blocs Dot au registre (docs) | qa + Workers ✅ |
| 2 | 258 | Instruction des remontées (contient 255) | ✅ |
| 3 | 257 | Muse raccordé, pistes, veille d'affaire, R3b | ✅ |
| 4 | 259 | Première fiche des affaires sans page (rattrapage 1/24 h) | ✅ |
| 5 | 261 | Rattrapage Muse depuis le 11/12, faux négatif du 25/12, pistes ouvertes jusqu'à décision | Workers ✅ ; qa après reciblage sur `main` |
| 6 | 262 | Arbitrages du 26/12 (Étuz, Tarnos, Beauvais, Montauban, Courbevoie, 0151, 0016) | ✅ |
| 7 | 264 | Angle mort institutionnel + digest des écartés (contient 259 depuis e62535af) | ✅ |
| 8 | 265 | Statut générique « alternative aux poursuites » ; Étuz FR-2026-0155 (migrations 038/039 + matière de fiche) — construite sur 262 | voir la PR |

Simulation locale de la fusion des 8 dans cet ordre, sur `main` c58cc0d6 : aucun conflit, `run-all` QA_PASSED, composant social compris.

- **261** a pour base la branche de la 257 : GitHub la recible sur `main` quand la 257 est fusionnée.
- **264** a la même base, mais intègre la 259 pour résoudre le conflit dans `rapport-hebdo.mjs`.
- Fusionner la 257 en **merge commit** évite des conflits fictifs sur la 261 et la 264.

## 2. Corrections réellement déployées
Seules les publications validées depuis le 23/12 ont été déployées (POC-07, POC-10, FR-2026-0133, FR-2026-0151 : commits de publication sur `main`). Aucune correction de code du lot n'est déployée.

## 3. Fonctionnement démontré en production
- **Muse :** non démontré. Le secret `SNY_MUSE_INBOX_TOKEN` est absent ; sans lui, l'étape échoue fermée (ACCES_DEPOT_ABSENT).
- **Veille par affaire :** démontrée par Saint-Dominique. Le passage du 25/12 (run 51728997989) a établi « remise en liberté » et « appel du parquet » sur POC-10 à partir du Figaro du 24/12, et proposé la mise à jour sur Telegram (messages 2413-2414). Adrien l'a validée et elle est publiée sur `main` (c58cc0d6).
- **Passage du 26/12 (run 51900140735) :**
  - veille complète (106 affaires) ;
  - 2 preuves suffisantes, 1 proposition ;
  - coût réel 0,0015 $.

## 4. Signaux Muse, historiques et récents
Archive complète rejouée à blanc avec le code final : **70 publications** du 11 au 26/12.

| Verdict | Nombre |
|---|---|
| Pistes à qualifier | 20 |
| Positions générales | 40 |
| Hors périmètre | 6 |
| Rattachement suspendu | 1 |
| Annonce transversale | 1 |
| Signal de veille d'affaire | 2 |

- **Recevabilité :** 0 proposition éditoriale, car un post n'est jamais une preuve.
- **Dépôts des 24-26/12 :** 13 nouvelles publications. Un faux négatif a été trouvé puis corrigé dans la 261 : un acte judiciaire visant un animateur sans le mot « violences ». Les 57 publications déjà requalifiées ne changent pas de verdict.
- **Rattrapage :** au premier passage raccordé, la 261 lit tout depuis le 11/12 (une seule fois), puis revient à 14 jours par jour. La déduplication se fait par permalien.
- **Ce qui ne pourra être constaté qu'en production :**
  - les pistes réellement écrites et notifiées ;
  - les veilles transmises ;
  - l'absence de doublon au 2e passage (§5 bis de AUDIT_MAINTENANCE_DOT_MUSE_23_12.md).
- **Distinction maintenue :** piste créée ≠ piste instruite ≠ signal de veille ≠ proposition éditoriale.

## 5. Propositions éditoriales générées
- **Préparées, non envoyées** (PR 262) :
  - matières d'enrichissement 0155 (Étuz, deux procédures distinguées), 0115 (Tarnos : avenant voté au conseil du 10/11, partie civile, aucun chiffre du parquet de Dax) et 0149 (Beauvais, lieu non nommé) ;
  - premières fiches 0143 et 0150, en mode désigné.
- **Rattrapage des fiches** (PR 259) : 10 premières fiches, une par jour, dans l'ordre 0143 → 0145 → 0059 → 0058 → 0066 → 0075 → 0068 → 0080 → 0065 → 0081. HOLD et réserves conservés (0004, 0013, 0016, 0026).
- **En production depuis le 23/12 :** propositions POC-10 / POC-07 / 0133 / 0151, validées et publiées.

## 6. Stock résiduel et raisons
| Élément | Raison |
|---|---|
| 0151, doublon de parole | Aucun circuit ne modifie `state_proposals` ; SQL 037 non applicable en l'état ; PR de script distincte nécessaire |
| 0016 | Sources payantes ; aucune source libre ne nomme la crèche |
| Étuz, carte « Classé / Relaxé » | Tranché le 26/12 : statut générique « alternative aux poursuites » (PR 265) ; reste à appliquer GO-038, GO-039 puis APPROUVER de la fiche |
| FR-2026-0005 (Saint-Dominique) | Remise en liberté du 24/12 publiée sur POC-10 seulement (voir §8) |
| Apports institutionnels 6-8, 10-13 | Sources non indexées (PDF, débats du Conseil de Paris, portails) : hors de portée de la veille sans nouvelle infrastructure |
| Pistes | Restent ouvertes au rapport du lundi jusqu'à leur entrée dans `data/pistes-decisions.json` |
| Pertes en aval des apports institutionnels 1 et 2 | Point exact non vérifié : il faut lire `case_checks` et `state_proposals` dans Neon |

## 7. Amélioration démontrée de la couverture institutionnelle
Mesure faite sur l'échantillon des 13 apports institutionnels de Dot (PR 264, rejeu réel au 26/12).

| Indicateur | Avant | Après |
|---|---|---|
| Apports collectés par la veille | 2 | 5 |
| Exploitables automatiquement | 1 | 1 |
| Apports orientés vers l'arbitrage humain (fail closed) | — | 1 (n° 3) |

- **Bruit :** environ 7 titres hors sujet sur 27 nouveaux en 45 jours.
- **Coût :** jusqu'à +33 requêtes Google News par cycle (~ +15 %, ~ +66 s), aucun appel modèle ajouté.
- **Doctrine :** une source officielle d'origine, lue, établit une décision ou une mesure institutionnelle. Les faits allégués, les procédures et les mises en cause gardent les exigences de presse.

## 8. Actions manuelles laissées à Adrien (dans l'ordre)
1. Fusionner **255 → 258 → 257 (merge commit) → 259 → 261 → 262 → 264 → 265**, en vérifiant chaque fois la CI verte sur le SHA final. Pour la 261, attendre la qa après reciblage.
2. Créer le secret **`SNY_MUSE_INBOX_TOKEN`** : jeton à grain fin, lecture seule sur `06adretn11/sny-muse-inbox`, *Contents: Read*.
3. Après le passage quotidien suivant, contrôler le journal de l'étape B :
   - « Archive Muse : rattrapage depuis le 2026-12-11 (16 jours lus) » ;
   - état ≠ DEFAUT_RACCORDEMENT ;
   - « rattrapage consigné ».

   Au passage du lendemain : plus de rattrapage, et des permaliens DEJA_TRAITE.
4. Lancer les 11 commandes de la PR 262 (ci-dessous), une par une, en validant chaque proposition sur Telegram.
5. Trancher :
   - **FR-2026-0005** : rattacher ou non la décision du 24/12 ;
   - les pistes listées au rapport du lundi, à reporter dans `data/pistes-decisions.json`.
6. Revue du lundi : lire les sections §C2 (digest des écartés) et §E2 (pistes ouvertes).

Commandes (préfixe : `gh workflow run sny-maj-fiches.yml --repo 06adretn11/sousnosyeux --ref main`) :
`-f case=FR-2026-0061 -f enrichir=true` · `-f case=FR-2026-0137 -f enrichir=true` · `-f case=FR-2026-0154 -f enrichir=true` · `-f case=FR-2026-0157 -f enrichir=true` · `-f case=FR-2026-0115 -f enrichir=true` · `-f case=FR-2026-0149 -f enrichir=true` · `-f case=FR-2026-0155 -f enrichir=true` · `-f case=FR-2026-0005 -f regenerer=true` · `-f case=FR-2026-0148 -f regenerer=true` · `-f case=FR-2026-0143 -f designee=true` · `-f case=FR-2026-0150 -f designee=true`

> Ne pas lancer `FR-2026-0150 designee` si le rattrapage de la 259 l'a déjà proposée. Le workflow n'accepte qu'un run en attente : lancer le suivant quand le précédent est terminé.

## 8 bis. Étuz (PR 265), après sa fusion
1. `sny-correction-donnees` : `038_statut_alternative_aux_poursuites.sql`, plan puis **GO-038**.
2. `sny-correction-donnees` : `039_fr_2026_0155_alternative_aux_poursuites.sql`, affaire `FR-2026-0155`, plan puis **GO-039**.
3. Après synchronisation (carte « Alternative aux poursuites ») : `sny-maj-fiches` `-f case=FR-2026-0155 -f enrichir=true` puis **APPROUVER**.

Cette commande `enrichir` remplace la n° 7 de la liste ci-dessus. Ne jamais lancer `regenerer` sur 0155 : c'est bloqué par construction.

## 9. Saint-Dominique : audience du 24/12
- **Sources lues :**
  - TF1info (dépêche AFP), lu en entier ;
  - Ouest-France, en partie : payant après le 4e paragraphe ;
  - signalés sans être lus : Le Monde, Le Parisien, Le Point, Le Figaro (cité par la proposition de maintenance).
- **Ce qui est établi :** la chambre de l'instruction a examiné le 24/12 l'appel du parquet. Elle a confirmé l'ordonnance de mise en liberté, avec assignation à résidence sous surveillance électronique. L'état judiciaire est inchangé (mise en examen).
- **Selon cette source**, le mis en cause a exercé aux écoles Volontaires (15e) et Saint-Dominique (7e). Un second mis en examen de la même affaire avait été remis en liberté sous bracelet en novembre.
- **Couverture maintenance :** captée et publiée sur POC-10. Aucun rattachement sur FR-2026-0005, faute d'élément permettant d'affirmer qu'il s'agit du même mis en cause que celui de la fiche. C'est à Adrien d'arbitrer ; la commande `FR-2026-0005 regenerer` de la liste ci-dessus peut servir de support.
