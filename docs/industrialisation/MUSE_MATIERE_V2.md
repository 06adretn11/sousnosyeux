# Qualité de la matière Muse : lire toute la publication

État au 30/12/2026 : le moteur lit le champ `lecture` et s'en sert. Muse ne le remplit pas encore, et ses capacités ne sont pas vérifiées.

## Constat

Mesure sur les 77 publications uniques reçues en 20 jours :

| Ce qui a été relevé | Publications |
|---|---|
| Vidéos (reels) | 35, **toutes lues par leur seule légende** |
| Publications décrites comme sans légende | 8 |
| Résumé contenant une citation entre guillemets | 11 |
| Lien vers une source extérieure | 4 |

## Champ `lecture`

Facultatif, ajouté à chaque publication. Le fichier reste en `version: 1` : un lecteur ancien ignore un champ inconnu.

```json
"lecture": {
  "support": "mixte",
  "legende": { "presente": true, "texte": "texte intégral de la légende" },
  "visuels": { "total": 8, "lus": 8, "textes": [ { "rang": 1, "texte": "texte inscrit sur le visuel" } ] },
  "audio": { "parole": true, "methode": "ecoute", "complet": true, "extraits": [ { "debut": "00:42", "texte": "mots exacts" } ] }
}
```

- `support` : `image`, `carrousel`, `video` ou `mixte`.
- `methode` : `ecoute` (son entendu) ou `sous_titres` (texte affiché dans la vidéo). Rien d'autre.
- `complet: true` : le son a été suivi du début à la fin.
- `extraits` : cinq au plus, 400 caractères au plus chacun. La transcription intégrale n'est pas demandée.

## Effet dans le moteur

Code : `scripts/lib/lecture-muse.mjs` et `scripts/lib/contributions.mjs`.

| Couverture | Cas | Effet |
|---|---|---|
| COMPLETE | légende, tous les visuels et le son lus | traitement normal |
| PARTIELLE | un élément manque | jamais « prête » ; le message dit ce qui manque |
| INCONNUE | champ absent ou mal formé | **même traitement que PARTIELLE** : l'absence de déclaration ne vaut pas lecture |

Si le texte proposé s'appuie sur une image ou sur un propos filmé non lu en entier, le bouton VALIDATE n'apparaît pas.

**Citations.** Le contrôle est branché avant toute proposition automatique. Chaque passage entre guillemets doit se retrouver mot pour mot dans la légende, un visuel ou un extrait du son. Sinon, aucun texte n'est à valider.

**Textes rédigés à la main.** Ils déclarent leur lecture. Une lecture partielle n'est admise que si l'instruction dit pourquoi l'élément manquant n'est pas nécessaire. Toute citation porte son origine.

Une lecture complète ne prouve ni les faits, ni l'identité du compte.

## Conservation

Décision d'Adrien, 31/12/2026 : les transcriptions intégrales réalisées pour l'essai sont supprimées dès la comparaison terminée, 30 jours au plus. Les autres durées restent des propositions.

| Élément | Où | Durée |
|---|---|---|
| Couverture (quels éléments ont été lus) | archive privée | celle de l'archive |
| Extraits cités, avec leur minute | archive privée | tant que la contribution est en attente ou publiée |
| Transcription intégrale | **hors de l'archive**, seulement pendant l'essai | **décidé** : supprimée dès la comparaison terminée, 30 jours au plus |
| Témoignage d'une victime ou d'un parent non public | nulle part | jamais relevé |

Pourquoi ne pas mettre les transcriptions dans l'archive : elle est un dépôt git. Effacer un fichier n'en efface pas l'historique. La même limite vaut pour les extraits : leur suppression effective demanderait une réécriture de l'historique.

## Si Muse n'entend pas le son

Dans l'ordre :

1. sous-titres affichés dans la vidéo (`methode: "sous_titres"`) ;
2. même contenu publié ailleurs par l'acteur : son site, sa chaîne YouTube avec sous-titres, le compte rendu ou la vidéo d'un conseil municipal ;
3. écoute humaine du passage utile, avec sa minute ;
4. demande de transcription à l'acteur, après accord d'Adrien.

Exclu : télécharger automatiquement les vidéos d'Instagram, ou contourner une connexion.

## Mise en service

1. Essai sur six publications, avec la consigne remise à Adrien. Les résultats ne vont pas dans l'archive.
2. Comparaison humaine. Une parole inventée, ou un « complet » faux, arrête l'essai.
3. Si l'essai est concluant : remplir le champ pour les nouvelles publications.
4. Les publications déjà reçues restent éligibles (`stock_depuis`). Leur relecture passe par un nouveau fichier ; les fichiers existants ne sont jamais réécrits.
