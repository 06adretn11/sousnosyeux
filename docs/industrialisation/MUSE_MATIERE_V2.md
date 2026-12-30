# Qualité de la matière Muse : lire toute la publication

État : proposition du 30/12/2026. Le moteur sait lire le nouveau champ ; Muse ne le remplit pas encore.

## Constat

Mesure sur les 77 publications uniques reçues en 20 jours :

| Ce qui a été relevé | Publications |
|---|---|
| Vidéos (reels) | 35, **toutes lues par leur seule légende** |
| Publications décrites comme sans légende | 8 |
| Résumé contenant une citation entre guillemets | 11 |
| Lien vers une source extérieure | 4 |
| Longueur du résumé | médiane 372 caractères, maximum 736 |

Le format actuel ne porte qu'un résumé. Il ne permet pas de savoir combien de visuels d'un carrousel ont été lus, ni si le son a été écouté, ni si une citation est exacte.

## Champ proposé : `lecture`

Facultatif, ajouté à chaque publication. Le fichier reste en `version: 1` : le lecteur en production ignore un champ inconnu, donc Muse peut commencer avant la fusion.

```json
"lecture": {
  "support": "mixte",
  "legende": { "presente": true, "texte": "texte intégral de la légende" },
  "visuels": { "total": 8, "lus": 8, "textes": [ { "rang": 1, "texte": "texte inscrit sur le visuel" } ] },
  "audio": { "parole": true, "transcription": "paroles, mot pour mot", "complet": true }
}
```

`support` vaut `image`, `carrousel`, `video` ou `mixte`. `total` et `lus` se remplissent toujours, même quand un visuel ne porte aucun texte.

## Ce que le moteur en fait

Code : `scripts/lib/lecture-muse.mjs`.

| Couverture | Cas | Effet |
|---|---|---|
| COMPLETE | légende, tous les visuels et le son relevés | traitement normal |
| PARTIELLE | un élément manque | jamais « prête » : intervention humaine, et le message dit ce qui manque |
| INCONNUE | champ absent ou mal formé | traitement actuel, avec l'avertissement existant |

Une fonction vérifie qu'une citation se retrouve mot pour mot dans la légende, un visuel ou le son. **Elle est testée mais pas encore branchée** sur la rédaction : la brancher n'a de sens qu'une fois les premières lectures reçues.

Une lecture complète ne prouve ni les faits, ni l'identité du compte.

## Consigne à donner à Muse

> Pour chaque publication, ouvre l'original et remplis le champ `lecture`.
> 1. Recopie la légende en entier, sans la résumer.
> 2. Fais défiler tout le carrousel. Indique le nombre total de visuels et le nombre réellement lus, puis recopie le texte de chaque visuel avec son rang.
> 3. Pour une vidéo, écoute le son en entier et transcris les paroles mot pour mot. S'il n'y a que de la musique, mets `parole: false`. Si tu n'as pas pu écouter, laisse `audio` vide : ne déduis jamais les paroles de la légende.
> 4. Dans la synthèse, garde les chiffres, dates, noms d'institutions et demandes précises, et dis qui parle. Ne mets entre guillemets que des mots exacts.
> 5. Si une source est citée ou montrée, renseigne `source_primaire_url`.
> 6. N'inscris jamais le nom d'une personne mise en cause, le nom ou l'image d'un enfant, un nombre exact d'enfants ou un détail graphique. Remplace le passage par `[retiré]`.
> 7. Le témoignage d'une victime ou d'un parent non public ne se transcrit pas : indique seulement « témoignage ».

Le point 7 donne une lecture volontairement partielle : la publication va donc à l'éditeur.

## Confidentialité

Les textes intégraux restent dans le dépôt privé de Muse. Le moteur ne transporte que la couverture et les textes en mémoire ; ils ne doivent être ni journalisés, ni écrits en base, ni publiés tels quels. La conservation de transcriptions de paroles peut contenir des données personnelles : durée proposée de 12 mois, **à trancher par Adrien**.

## Mise en service

1. **Essai sur 6 publications** déjà connues : 2 carrousels, 2 vidéos parlées, 1 vidéo musicale, 1 image. Comparer à l'original, à la main.
2. Critères : légende exacte, nombre de visuels exact, aucune parole inventée, aucun nom interdit. Une seule parole inventée arrête l'essai.
3. Si l'essai est bon, remplir le champ pour toutes les nouvelles publications.
4. Relire ensuite les publications utiles déjà reçues. Les fichiers existants ne sont jamais réécrits : la relecture passe par un nouveau fichier, et demande la reprise décrite dans la PR 290, car le moteur considère aujourd'hui ces publications comme déjà lues.

**Non vérifié :** la capacité de Muse à écouter une vidéo et à parcourir un carrousel entier. C'est l'objet de l'essai. Si Muse n'y parvient pas, la publication reste « lecture partielle » et l'éditeur ouvre l'original.
