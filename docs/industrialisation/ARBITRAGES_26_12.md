# Arbitrages du 26/12/2026 — mise en œuvre

Ce document applique les 9 décisions d'Adrien sur les remontées instruites dans la PR 258.
Rien n'a été publié ou envoyé, et aucun workflow n'a été lancé.
Chaque matière a été validée en simulation avec `node scripts/enrichir-fiche.mjs <ID>`. Le registre a été mis à jour, et `remontees valider` donne 57 remontées et 0 défaut.

## 1. Étuz (FR-2026-0155) — deux procédures distinctes

> **Tranché le 26/12 par Adrien** (PR « alternative aux poursuites ») : aucune des options A/B/C ci-dessous. Un statut générique `alternative aux poursuites` est ajouté (migration 038). Étuz est affecté par la migration 039. La fiche porte « Procédure close le 28 janvier 2026 après exécution d'une mesure alternative aux poursuites (contribution citoyenne) ». L'enquête sur les causes du décès reste une étape distincte de la chronologie. La matière `FR-2026-0155.json` a été réécrite en conséquence (bloc `etat` + faits conservés + inconnues) : le texte ci-dessous est historique.

**Ce que disent les sources.** Selon L'Est Républicain, citant le parquet de Vesoul :
- la procédure ouverte en 2025 a été clôturée le 28/01/2026 après le paiement d'une contribution citoyenne, qui est une alternative aux poursuites, sans jugement ;
- l'enquête affichée en tête de fiche porte sur la recherche des causes de la mort ;
- aucun lien entre les deux n'est établi dans les sources lues.

**Fiche.** La matière `etat` du 23/12 est abandonnée : elle aurait affiché « Relaxe / non-lieu / classement » sur la fiche.
- Nouvelle matière limitée aux inconnues : `data/fiches-enrichissements/FR-2026-0155.json`.
- Empreinte : 1173e8cef8e914d4 → 4694b4951bda70b5.
- L'en-tête reste « Enquête », ce qui est exact pour l'enquête sur la mort.

**Carte : trompeuse.** La valeur servie dans `cases.json` est `relaxe / non-lieu / classement`.
- La carte affiche « Classé / Relaxé » en vert.
- La bulle dit « une relaxe, un non-lieu ou un classement a été prononcé ».
- Or une alternative aux poursuites n'est ni une relaxe, ni un non-lieu, ni un classement sans suite.

**Aucune valeur exacte n'existe dans l'enum `statut_judiciaire`.** Je n'ai donc préparé aucune migration GO. Options à trancher :

| Option | Ce que la carte afficherait | Coût |
|---|---|---|
| A. Migration vers `enquête` | « En cours », pour l'enquête sur la mort, comme la fiche | Une migration GO via le circuit `sny-correction-donnees`. Le volet clos reste porté par la fiche (inconnues). |
| B. Migration vers `à qualifier` | « À qualifier » (orange) | Moins exact, et l'affaire sort de la vue publique v2 |
| C. Nouvelle valeur d'enum, par exemple `alternative aux poursuites` | Un libellé exact | Changement de code : `ALTER TYPE`, puis les libellés dans index.astro, territoires.ts, etat-wording.ts, FicheUnique et les ENUMS des scripts. C'est une PR distincte. |

Recommandation : A. C'est la seule option exacte avec l'enum actuel. Le chip de la fiche (« Enquête ») et la carte seraient alors alignés.

## 2-4. Tarnos (FR-2026-0115)

Matière : `data/fiches-enrichissements/FR-2026-0115.json`.
- Empreinte : 05f44d689b750122 → d362869bcf03d43c.
- Le plan ajoute 4 étapes et en retire 2.
- Cette matière remplace le `regenerer` qui était prévu.

**Avenant n° 1.** Preuve : le procès-verbal (PV) texte du conseil du 10/11, https://www.ville-tarnos.fr/wp-content/uploads/2026/12/03-Proces-Verbal-10-11-2026.pdf, point 2026-11-164 (p. 14-24).
- Le PV dit : « APPROUVE l'avenant n°1 … AUTORISE M. le Maire à signer ».
- Résultat du vote : 32 votants, 26 pour, 6 abstentions.
- La matière retire « sera soumise au vote ». Elle n'affirme ni la signature ni l'application.
- La délibération elle-même est un PDF scanné, non lu.

**Partie civile, 24/08.** Preuve : le PV texte du conseil du 22/09, https://www.ville-tarnos.fr/wp-content/uploads/2026/11/Proces-Verbal.pdf.
- La liste des décisions du maire porte « 301 24/08 Constitution de partie civile » au sujet du centre de loisirs.
- En p. 2, le maire dit : « nous nous sommes portés partie civile dans le courant du mois d'août ».
- La décision 2026-301 est scannée, non lue.
- Réserve : j'ai lu le passage de la liste et l'intervention, pas les 56 pages.
- La matière contient une étape datée du 24/08.

**Parquet de Dax.**
- L'étape servie ne contient aucun chiffre.
- L'inconnue servie qui comptait les chefs de mise en examen est remplacée par une formulation sans nombre.
- Résiduel : le slug de l'URL La Provence contient un nombre. Cette source porte une étape, donc elle ne peut pas être retirée.

**Autres ajouts de la matière :**
- la réunion du 15/07, qui a bien eu lieu (Ville, page du 12/10) ;
- le communiqué du 17/07 annonçant une cellule médico-psychologique et des permanences ADAVEM (Association d'aide aux victimes), sans affirmer qu'elles ont eu lieu.

## 5. Montauban (FR-2026-0150) — première fiche limitée à la maternelle

- **Moyen :** `designee`. Le chemin est `proposer-premieres-fiches --case FR-2026-0150 --sans-delai`, puis `generer-fiche` sur les sources Neon de l'affaire.
- **Sources :** Le Figaro, France 24, InfOccitanie, Le Dauphiné et Ouest-France (20-21/11), qui rapportent la mise en examen.
- **Aucun mécanisme n'exclut une source.** Le garde-fou est donc le clic : il faut rejeter toute proposition qui attribue à la procédure de la maternelle la décision du 1/12 ou l'audience renvoyée de la procédure distincte. Si une telle étape passe, une révision `retirer_etapes` pourra la retirer ensuite.
- **PR 259 :** FR-2026-0150 n'est pas dans `data/premieres-fiches-reserves.json`. Il n'y a donc rien à lever. Le rattrapage de la PR 259 la proposerait aussi ; il ne faut pas lancer les deux.

## 6. Courbevoie (FR-2026-0143)

La matière validée le 27/11 vit dans Neon. Les GO 107ce96e et 7e837dd9 sont en NO_DESTINATION, et la matière n'est pas dans le dépôt.

Compléments, d'après Le Figaro du 14/12 (lu) :
- « une enquête judiciaire est en cours » : l'état `enquête` reste exact ;
- une mission d'information municipale a été validée le 14/12 ;
- quatre animateurs sont suspendus, alors que la fiche vise un animateur : le périmètre est à vérifier au clic, sans élargir.

Le vœu du 7/12 est un PDF scanné, non lu.

Le chemin `designee` ne prend pas `fiches-sources-extra.json`. Les compléments viendront donc après la première fiche, par enrichissement.

## 7. Beauvais (FR-2026-0149)

Le lieu reste « non nommé ».
- L'article de L'Observateur nomme le centre et compte les familles. Il est donc retiré de `data/fiches-sources-extra.json`, et le `regenerer` est abandonné.
- Matière d'enrichissement sans nom ni nombre : empreinte e01f1cc21374792a → 909e156eae372afd. Elle contient l'inconnue « Lieu des faits allégués : non établi par les sources lues ».
- Aucune matière préparée ne contredit la décision.

## 8. Paris 13e (FR-2026-0151) — parole en double : BLOQUÉ (circuit)

**Preuve lue en entier :** franceinfo, publié le 14/12/2026, en accès libre.
- Le texte passe de « explique cette mère » à « poursuit Cassandre » : c'est la même personne.
- Le témoignage est situé mi-novembre.

**Le problème.**
- L'événement 0cfab5504386 (« cette mère ») fait double emploi avec a36318a513ff et c9b2a716ede3.
- Les trois sont datés de 2026-09.

**Pourquoi c'est bloqué.**
- Ces paroles viennent de `state_proposals.facts` (ACCEPT).
- `sny-correction-donnees` n'accepte que les tables cases, sources et reviews.
- `neutraliser-faits-non-etayes` refuse les faits ACCEPT.

**Ce qui est prêt.** Une proposition SQL gardée, non applicable en l'état : `docs/industrialisation/propositions/037_fr_2026_0151_parole_doublon.sql.txt`.

**Pour débloquer :** ouvrir `state_proposals` au circuit de correction, ce qui demande une PR de scripts distincte.

## 9. Affaire FR-2026-0016 — fiche courte depuis le Hub : REFUSÉE

**Motif.** Les critères ne sont pas remplis.
- Les sources de l'affaire sont Le Parisien du 20/03 et Mediapart, tous deux réservés aux abonnés.
- L'article du Parisien n'est lu qu'en partie. La règle des hubs interdit de citer un article payant.
- La seule source libre lue en entier, *Les Pros de la petite enfance* (24/03), ne nomme ni la crèche ni l'arrondissement. L'identité avec l'affaire est très probable, mais elle n'est pas établie (DOSSIERS_EDITORIAUX_GO §2).
- La matière du Hub repose sur ces mêmes sources : elle n'est pas autonome.

**Circuit quand une source libre nommant la crèche sera lue en entier :**
1. `node scripts/proposer-fiche.mjs FR-2026-0016 --ecrire`
2. `node scripts/telegram-v0.mjs nouvelle <id>`

La réserve de la PR 259 reste en place.

## Commandes, dans l'ordre

À lancer après la fusion de la PR 258, puis de cette PR.

Lancer une commande à la fois : le groupe de concurrence ne garde qu'un seul run en attente.

Préfixe commun : `gh workflow run sny-maj-fiches.yml --repo 06adretn11/sousnosyeux --ref main`

1. `-f case=FR-2026-0061 -f enrichir=true` (PR 258)
2. `-f case=FR-2026-0137 -f enrichir=true` (PR 258)
3. `-f case=FR-2026-0154 -f enrichir=true` (PR 258)
4. `-f case=FR-2026-0157 -f enrichir=true` (PR 258)
5. `-f case=FR-2026-0115 -f enrichir=true` (remplace le regenerer 0115)
6. `-f case=FR-2026-0149 -f enrichir=true` (remplace le regenerer 0149)
7. `-f case=FR-2026-0155 -f enrichir=true`
8. `-f case=FR-2026-0005 -f regenerer=true` (PR 258)
9. `-f case=FR-2026-0148 -f regenerer=true` (PR 258)
10. `-f case=FR-2026-0143 -f designee=true`
11. `-f case=FR-2026-0150 -f designee=true` (contrôle au clic, voir §5)

Chaque run produit une proposition Telegram. Rien n'est publié sans le clic de l'éditeur.

Si une fiche a changé entre-temps, le plan refuse la matière (empreinte de base) : il faut alors la refaire.
