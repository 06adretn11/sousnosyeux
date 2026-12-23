---
statut: proposition de sujet — rien n'est rédigé, rien n'est publié
nature: page de demande générique (stratégie d'impressions, étape 3, décision du 14/12/2026)
sujet: soupcon-ecole-periscolaire-que-faire
propose_le: 2026-12-22
origine: opportunités remontées par la maintenance sociale (veille Muse, 11 → 22/12/2026) et sujet lois-protection-des-enfants-2026 (opportunité df557b17591135ef)
go_requis: GO éditorial sur ce sujet et cet angle → brouillon versionné ; puis GO sur le texte final → publication
---

# Proposition : « Soupçon de violence sur un enfant à l'école ou au périscolaire : que faire, à qui s'adresser, et ce qui se passe ensuite »

## Pourquoi ce sujet (ce qui est remonté de la maintenance sociale)

Veille Muse (dépôt SNY, 12 fichiers quotidiens du 11 au 22/12/2026, 54 publications lues). Les décomptes sont par thème. Aucun compte, aucun nom et aucun extrait n'est reproduit ici :

| Thème | Publications |
|---|---|
| école / enseignant | 20 |
| périscolaire / animateurs | 19 |
| formation / prévention | 17 |
| victimes / parole / témoignage | 16 |
| signalement / que faire / 119 | 12 |
| loi / Parlement | 12 |
| plainte / enquête / procès | 7 |
| honorabilité / antécédents | 4 |
| crèche / petite enfance | 0 |

Le moteur d'opportunités (`proposer-opportunites.mjs`, rejoué le 22/12 hors ligne sur ces fichiers) ne connaît qu'un sujet : la loi relative à la protection des enfants. Il est **déjà publié** (`/articles/loi-protection-des-enfants-2026/`, indexé). Cet article explique **ce qui change**. Il ne dit pas **quoi faire** quand un parent a un doute. C'est pourtant la question que la veille fait remonter le plus souvent, à l'école et au périscolaire.

La GSC ne mesure aujourd'hui que 3 requêtes génériques sur 28 j (5 impressions). La demande générique est donc **non mesurée**, pas nulle : le site n'a aucune page qui y répond.

## Angle proposé

Une page pratique, sans nom ni lieu, qui accompagne un parent pas à pas :
1. **Repérer et noter** : ce que l'enfant dit ou montre, sans l'interroger ni enquêter soi-même. Rien de graphique.
2. **À qui s'adresser, selon l'urgence et le cadre** : danger immédiat (17 / 112) ; enfance en danger (119) ; direction de l'école ou de l'accueil ; inspection académique ou organisateur du périscolaire ; plainte auprès de la police, de la gendarmerie ou du procureur.
3. **Ce qui se passe ensuite** : signalement, enquête, mesures conservatoires, et ce que la loi de 2026 ajoute (vérification des antécédents, information des parents au périscolaire, contrôles inopinés). Renvoi vers l'article publié.
4. **Les étapes d'une affaire**, avec le vocabulaire juste : allégation, plainte, enquête, mise en examen, procès, condamnation non définitive puis définitive, relaxe. C'est le vocabulaire du §4 et du `statut_judiciaire`.
5. **Être accompagné** : associations d'aide aux victimes et d'écoute (bloc « acteurs de terrain », chaque organisme cité depuis le registre `data/associations-watchlist.json`, identité vérifiée et page officielle lue), par exemple les associations d'aide aux victimes, les cellules d'écoute en milieu scolaire et les collectifs de parents du périscolaire.

## Sources officielles à relire avant toute rédaction (aucune citée sans lecture)

- allo119.gouv.fr (Service national d'accueil téléphonique de l'enfance en danger) ;
- service-public.gouv.fr (enfance en danger, porter plainte, aide aux victimes) ;
- education.gouv.fr (signalement de faits en milieu scolaire, rôle de l'inspection académique) ;
- la loi relative à la protection des enfants (texte adopté n° 53 du 17/12/2026), via les dossiers législatifs du Sénat (pjl25-911) et de l'Assemblée nationale, comme pour l'article publié.

## Contrôle de doctrine (CLAUDE.md §4)

- Aucune affaire, aucun nom, aucun lieu, aucun chiffre d'enfants, aucun détail graphique : la page est générique par construction.
- Présomption d'innocence rappelée à l'étape 4 ; vocabulaire judiciaire standardisé.
- Aucune affirmation en nom propre : chaque règle est attribuée à sa source officielle.
- La page n'est pas écrite pour une requête Google : elle répond à la question qui revient dans la veille. Son titre suit la règle D-01.

## Ce que coûte un GO

- **GO sujet** (cette proposition) : un brouillon versionné dans `docs/editorial/brouillons/`, sans route, sans sitemap et sans post, avec la matrice des sources.
- **GO texte** (plus tard, sur l'empreinte du brouillon) : projection, aperçu, publication et vérification, selon le circuit habituel.
- 0 €. Aucune infrastructure.

## Ce qui n'est pas proposé

- Une page « crèche / petite enfance » : la veille n'en a rien remonté sur la période (0 publication).
- Toute démarche auprès des associations citées : elle relève d'un GO éditorial séparé.
