# CM Fuzzy · Scouting des milieux centraux

CM Fuzzy évalue l’adéquation d’un joueur au poste de milieu central à partir de métriques, de fonctions d’appartenance et de règles Mamdani configurables. Le modèle fourni distingue les profils organisateur, box-to-box et défensif.

## Démarrer

Ouvrir [index.html](index.html) dans un navigateur récent. Choisir une version du modèle de milieu central en haut de l’application, puis ouvrir **Nouveau joueur**. La fiche présente le score sur 100, la catégorie, les degrés d’appartenance, les règles actives et, pour un modèle pondéré, la contribution de chaque dimension.

Pour utiliser une origine locale stable si le navigateur restreint le stockage des fichiers ouverts directement, lancer depuis le dossier du projet :

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Puis ouvrir `http://127.0.0.1:8000/` dans le navigateur. L’application utilise le stockage local de cette origine et peut exporter l’espace de travail en JSON.

## Configurer le modèle de milieu central

1. Sélectionner une version du modèle, puis ouvrir **Moteur flou**. **Nouveau modèle CM** crée un brouillon minimal et **Dupliquer ce modèle** reprend les réglages en cours.
2. Modifier l’identité, les métriques, les règles ou les catégories dans les formulaires. Chaque formulaire écrit dans le brouillon JSON. Les modifications s’appliquent au modèle après publication.
3. Ajouter une métrique avec un identifiant comme `duels`, une unité et une plage valide. Ajouter ou modifier au moins une condition qui l’utilise dans une règle ou ajouter une formule qui la référence. Une métrique nouvelle peut être collectée indépendamment des règles.
4. Utiliser la configuration complète pour ajouter des étapes, des coefficients ou des profils. Cliquer sur **Vérifier**, puis **Publier une version**. Le classement et le formulaire basculent sur la nouvelle version. Les anciennes évaluations restent consultables en sélectionnant leur version.
5. Exporter le modèle ou l’espace complet depuis **Sauvegardes JSON**. Un modèle importé devient un brouillon à publier.

### Format du modèle

| Champ | Contenu |
| --- | --- |
| `id`, `label`, `revision`, `minimumMinutes` | Identifiant `cm`, libellé du modèle, version calculée à la publication et filtre de minutes par défaut. |
| `metrics` | Valeurs saisies. Pour chaque métrique, définir `id`, `label`, `unit`, `range` et `terms`. `example` est facultatif. |
| `range`, `scale`, `direction` | `range` valide la mesure brute. `scale: [min,max]` normalise et borne à 0–100. Avec `direction: "lower"`, une valeur brute faible reçoit une valeur normalisée élevée. En l’absence de `scale`, les fonctions utilisent directement l’unité brute. |
| `terms` | Objets `{id, label, points}`. Trois points strictement croissants définissent un triangle. Quatre points ordonnés définissent un trapèze, y compris un plateau au bord de la plage. |
| `nodes` | Étapes dans leur ordre de calcul. Une étape dérivée déclare `combine: {idVariable: coefficient}` et utilise les valeurs brutes des entrées. Une étape Mamdani déclare `rules`. |
| `rules` | Chaque règle est un objet tel que `{"when":{"passing":"high","duels":"high"},"op":"and","then":"great"}`. Les conditions visent des métriques ou les sorties d’étapes précédentes. Les opérateurs disponibles sont `and` et `or`. |
| `final` | `categories` sur 0–100, plus `output` pour choisir une sortie Mamdani ou `profiles` pour appliquer des poids à différentes sorties Mamdani sur 0–100. Les poids d’un profil doivent totaliser 100 %. |

Le moteur borne seulement les valeurs **normalisées**. Les champs hors de leur plage valide, incomplets ou non numériques sont rejetés. Une évaluation valide sans règle active reste consultable avec un avertissement et un statut « non calculable ». Les catégories et les règles actives figurent dans la fiche. Une configuration peut comporter des zones non couvertes, à repérer en testant ses valeurs usuelles et ses bornes.

## CSV et classement

**Modèle CSV** génère les en-têtes du poste et de la version actifs, suivis d’un exemple. Le CSV utilise la virgule comme séparateur, le point pour les décimales et les guillemets autour des champs qui contiennent une virgule. Les champs `name`, `minutes` et les métriques sont obligatoires. Pour un modèle pondéré, `profile` peut contenir l’identifiant d’un profil du poste. Une cellule de profil vide utilise le premier profil configuré. Une ligne invalide annule l’import et l’interface indique sa cause.

Le classement n’utilise que les évaluations du poste et de la version actifs. On peut filtrer par nom, minutes ou profil. Les résultats non calculables apparaissent sans rang. **Exporter CSV** télécharge le classement filtré. **Imprimer le classement** ouvre l’impression du navigateur, avec option PDF selon le système.

## Modèle fourni et limites

Le modèle CM contient huit métriques, cinq dimensions floues et trois profils pondérés. Le jeu de démonstration reprend les cinq joueurs du prototype. La vue **Présentation** détaille le calcul du score de 60,38 et reprend le calcul de 60,43 de l’exemple fourni.

Si un espace sauvegardé par une ancienne version contient des modèles d’autres postes, ils restent dans sa sauvegarde JSON. L’interface propose les modèles CM de l’espace.

Les seuils, les règles et la précision des scores demandent un étalonnage sur des données de recrutement validées. Le filtre de minutes aide à comparer des volumes d’observation. Le contexte de compétition et la définition des métriques doivent être pris en compte dans cette validation.

## Structure et vérification

| Chemin | Rôle |
| --- | --- |
| [pages/](pages/) et [templates/layout.html](templates/layout.html) | Sources HTML des cinq vues et structure commune. |
| [build.py](build.py) | Assemble les vues dans `index.html` avec Python. |
| [js/model.js](js/model.js), [js/fuzzy.js](js/fuzzy.js), [js/evaluation.js](js/evaluation.js) | Validation des configurations et joueurs, inférence Mamdani et calcul du résultat. |
| [js/data.js](js/data.js), [js/store.js](js/store.js), [js/csv.js](js/csv.js) | Modèles initiaux, versions, sauvegardes et échanges CSV. |
| [js/ui/](js/ui/), [app.js](app.js), [css/](css/) | Éditeur, navigation, rendu des vues et mise en page. |
| [PRESENTATION_PROJET.md](PRESENTATION_PROJET.md) | Repères pour présenter le projet. |
| [Guide CM](Guide_logique_floue_milieu_central_CM.docx) et [Étude arrière latéral](SIFarrièreLATERAL.pdf) | Documents méthodologiques fournis. |

Après une modification du HTML, générer l’entrée navigateur et vérifier le moteur :

```sh
python build.py
python build.py --check
node --test tests/scouting.test.js
```
