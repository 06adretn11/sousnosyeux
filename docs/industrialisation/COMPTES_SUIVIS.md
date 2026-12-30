# Comptes suivis : référentiel et validation humaine

Données : `data/comptes-suivis.json`. Code : `scripts/lib/comptes-suivis.mjs`. Commande : `scripts/comptes-suivis.mjs`.

**Authentifier un compte dit qui parle. Cela ne valide aucune de ses affirmations.** Une contribution d'un compte authentifié reste attribuée à son auteur et passe toujours par une décision éditoriale.

## Statuts

| Statut | Sens |
|---|---|
| A_CONFIRMER | des éléments existent, personne n'a encore décidé |
| AUTHENTIFIE | un éditeur a validé l'identité, avec une preuve |
| REFUSE | le compte n'est pas celui de l'acteur, ou la preuve ne suffit pas |
| REVOQUE | validation retirée (compte cédé, renommé, piraté, abandonné) |

Une validation est datée, signée, motivée et porte une preuve : la page lue (`url`), **le lien exact relevé sur cette page** (`lien`), sa nature et sa date de lecture. Un site officiel sans lien vers ce compte précis ne suffit pas ; le code le refuse.

Un compte écarté parce que le site officiel renvoie ailleurs n'est pas présumé frauduleux : ancien nom, second compte ou tiers, la question reste ouverte.

 Elle se revoit au bout de 12 mois, avec une alerte 30 jours avant. Échue ou mal formée, elle ne compte plus : le compte repasse « à confirmer ». L'historique des décisions est conservé.

## Changement de comportement

Un pseudonyme qui ressemble à un nom présenté sur le site **ne vaut plus identification**. Deux comptes reconnus ainsi jusqu'ici attendent donc une validation.

## Effet sur les contributions

- Compte non authentifié : le contenu est **conservé**, sans message ni bouton (`EN_ATTENTE_IDENTITE`). Il repart dès que le compte est validé.
- La règle vaut aussi pour les textes rédigés à la main : le référentiel fait foi, à l'envoi, au clic et à l'intégration.
- Un clic sur VALIDATE ne vaut jamais authentification.
- Un contenu fondé sur la presse seule ne dépend d'aucun compte.

## Décider

Sans `--ecrire`, la commande montre l'effet sans rien changer.

```
node scripts/comptes-suivis.mjs
node scripts/comptes-suivis.mjs --valider <compte> --par "Nom" --motif "…" --preuve <type> --url <page lue> --lien <adresse Instagram relevée>
```

Même forme pour `--refuser`, `--revoquer` et `--rouvrir`. La décision devient effective quand le fichier est fusionné sur `main` : elle est donc relisible et réversible.

## Périmètre public

Ce fichier public ne contient que les comptes pour lesquels un élément de preuve public existe. Les comptes dont le titulaire n'est pas établi figurent dans un inventaire privé remis à Adrien : les nommer ici reviendrait à associer une personne à un compte sans preuve.
