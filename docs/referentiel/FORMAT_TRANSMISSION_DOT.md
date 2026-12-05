# Format de transmission Dot → SNY

**Version 1.0 — 05/12/2026.** Aucune intégration directe Dot → SNY n'existe : Dot restitue dans sa propre conversation et son registre est copié à la main
([VEILLE_ACTEURS_1.md](../industrialisation/VEILLE_ACTEURS_1.md) §1). Ce format rend la copie **immédiatement exploitable** : Adrien colle les blocs dans un
fichier, l'agent SNY lance `node scripts/remontees.mjs ajouter <fichier>` (plan, puis `--ecrire`). Les blocs invalides sont refusés avec leur raison ; un doublon
n'est jamais ajouté. Aucune infrastructure supplémentaire.

## Ce qu'une remontée est, et n'est pas

- Une **observation** sur une affaire, un Hub ou un composant de SNY, avec sa preuve publique. Elle entre au registre au statut `recue`.
- **Pas une source vérifiée** : SNY relit la page publique et la preuve avant tout diagnostic (règle E2 : seul le passage réellement lu compte).
- **Pas une autorisation de publier** : toute correction passe par un circuit existant et son GO.
- Les contacts, messages privés et le répertoire d'acteurs **restent dans le registre de Dot**. Le registre SNY est public : aucun e-mail, téléphone,
  nom de victime ou de mis en cause, ni nom de particulier ne doit y figurer (refus automatique pour e-mail et téléphone).

## Le bloc

Un bloc par observation. Les noms de champs sont fixes ; une ligne par champ ; aucune ligne vide à l'intérieur du bloc.

```markdown
### REMONTEE · <titre court : lieu — fait observé>
- emetteur : Dot, passe du JJ/MM/AAAA
- recu_le : AAAA-MM-JJ
- objet : <FR-2026-NNNN | POC-NN | hub:<territoire> | composant:<chemin>>
- observation : <ce que la page publique SNY dit, ce que la source dit, l'écart — 1 200 caractères max>
- preuves : https://… (média, date de publication, lu en entier / passage accessible / non lu) ; https://…
- type : <voir la liste ; « a_qualifier » si doute>
- regle : <E1 à E5 si identifiable, sinon « ? »>
- action : <suggestion : mise à jour de fiche, complément de Hub, aucune — 600 caractères max>
- statut : recue
```

| Champ | Contrôle à l'entrée |
|---|---|
| `objet` | identifiant présent dans `data/cases.json`, ou `hub:` d'un Hub existant (`landes`, `paris-11e`, `bordeaux-gironde`, …), ou `composant:` |
| `preuves` | au moins une URL **https** ; préciser la nature de lecture ; jamais une capture ni une source payante non lue présentée comme lue |
| `type` | `apport_documentaire` · `fiche_perimee` · `erreur_factuelle_editoriale` · `preuve_insuffisante` · `erreur_technique` · `regle_restrictive_ou_ambigue` · `decision_humaine_manquante` · `echec_publication_externe` · `a_qualifier` |
| `regle` | E1 périmètre et rattachement · E2 preuve et attribution · E3 dates et état judiciaire · E4 apport et continuité · E5 protection des personnes · `?` |
| `statut` | toujours `recue` : la qualification et la clôture sont faites par SNY |

**Déduplication** : même `objet`, mêmes URL de preuve (paramètres d'URL ignorés) **et même observation** (casse, accents et ponctuation ignorés) = même remontée,
non reprise. Une même source peut porter **plusieurs éléments distincts** (un bloc par élément) ou être **mise à jour** (préciser la date et le nouvel
élément dans l'observation) : ce ne sont pas des doublons. Ils sont ajoutés et signalés « même source que RM-… » pour être rapprochés à la qualification.

## Texte à ajouter au mandat de Dot

```text
REMONTÉES À SNY — TRANSMISSION GROUPÉE HEBDOMADAIRE
Chaque semaine, regroupe TOUTES tes remontées SNY dans UNE seule transmission : un fichier texte intitulé
« SNY_remontees_AAAA-MM-JJ.md » (date du lundi), qui ne contient que des blocs « ### REMONTEE ». S'il n'y a rien à remonter, écris une seule ligne :
« Aucune remontée SNY cette semaine. » (une absence de fichier n'est pas une absence de remontée).
Pour chaque complément documentaire, correction de fiche ou anomalie constatée sur sousnosyeux.org, un bloc au format suivant,
un bloc par élément (deux faits d'un même article = deux blocs), champs fixes, une ligne par champ :
### REMONTEE · <lieu — fait observé>
- emetteur : Dot, passe du <JJ/MM/AAAA>
- recu_le : <AAAA-MM-JJ>
- objet : <identifiant de fiche FR-2026-NNNN ou POC-NN, ou hub:<territoire>>
- observation : <ce que dit la page SNY, ce que dit la source, l'écart>
- preuves : <URL https> (<média>, <date>, <lu en entier | passage accessible | non lu>)
- type : <apport_documentaire | fiche_perimee | erreur_factuelle_editoriale | preuve_insuffisante | a_qualifier>
- regle : <E1 | E2 | E3 | E4 | E5 | ?>
- action : <suggestion>
- statut : recue
Ne transmets pas deux fois la même observation sans élément nouveau. Une source mise à jour = un nouveau bloc dont l'observation dit la date et le nouvel élément.
Indique toujours si tu as lu la source en entier, en partie ou pas du tout. Pas d'e-mail, de téléphone ni de nom de victime, de mis en cause ou de particulier.
Une remontée n'autorise aucune publication ; SNY relit la source avant toute correction.
```

**Réception côté SNY** (aucune édition de code) : `node scripts/remontees.mjs ajouter SNY_remontees_AAAA-MM-JJ.md` (plan) puis `--ecrire`.
Chaque bloc est validé (fermé par défaut : un bloc invalide fait refuser la transmission entière), dédoublonné, puis **qualifié automatiquement** :
rattachement (affaire publiée, fiche servie, preuve déjà citée), diagnostic déterministe (preuve non lue → relecture obligatoire), règle et **circuit existant**
(sny-maj-fiches, enrichissement, preparer-hub, PR + banc, arbitrage). La qualification automatique ne clôt jamais : une remontée reste ouverte jusqu'à
correction **vérifiée**, rejet motivé ou arbitrage explicite. Mesure sur l'historique : `node scripts/remontees.mjs rejouer`.

## Exemple réel (remontée du 23/11, réécrite à ce format)

```markdown
### REMONTEE · Tarnos — réunion publique du 15/07 tenue
- emetteur : Dot, passe du 23/11/2026
- recu_le : 2026-11-23
- objet : FR-2026-0115
- observation : La fiche présente la réunion du 15/07 comme annoncée ; la Ville écrit qu'elle a eu lieu. La tenue ne confirme pas la fermeture du centre.
- preuves : https://www.ville-tarnos.fr/actualites/les-actions-de-la-municipalite-a-la-suite-de-laffaire-du-centre-de-loisirs/ (Ville de Tarnos, 12/10/2026, lu en entier)
- type : fiche_perimee
- regle : E3
- action : mise à jour de fiche
- statut : recue
```

Entrée au registre : [RM-20261123-01](REMONTEES.md). Transmettre ce bloc aujourd'hui donnerait « déjà au registre » (déduplication).
