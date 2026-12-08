# CM Fuzzy · Scouting des milieux centraux

CM Fuzzy évalue l’adéquation d’un joueur au poste de milieu central à partir de comptages bruts, de fonctions d’appartenance et de sorties Mamdani configurables. Le modèle CM v3 distingue l’organisateur, le box-to-box, la sentinelle défensive et le meneur créatif.

## Démarrer

Ouvrir [index.html](index.html) dans un navigateur récent. Choisir une version du modèle de milieu central en haut de l’application, puis ouvrir **Nouveau joueur**. La fiche présente le score sur 100, son intervalle, sa fiabilité, la catégorie, les dimensions, les règles actives, les forces, les faiblesses et la recommandation.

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
| `raw` et `metrics` | Les comptages bruts peuvent alimenter des métriques par `ratio`, `per90` ou `padj`. Les métriques calculées peuvent être optionnelles selon la disponibilité des données. |

Le moteur borne seulement les valeurs **normalisées**. Les champs hors de leur plage valide, incomplets ou non numériques sont rejetés. Une évaluation valide sans règle active reste consultable avec un avertissement et un statut « non calculable ». Les catégories et les règles actives figurent dans la fiche. Une configuration peut comporter des zones non couvertes, à repérer en testant ses valeurs usuelles et ses bornes.

## CSV et classement

**Modèle CSV vierge** génère les en-têtes du poste et de la version actifs. Le CSV utilise la virgule comme séparateur, le point pour les décimales et les guillemets autour des champs qui contiennent une virgule. Les champs `name`, `minutes` et les données obligatoires sont nécessaires. Les champs bruts commencent par `raw_`. `profile` contient l’identifiant du profil CM. Une cellule de profil vide utilise le premier profil configuré. Une ligne invalide annule l’import et l’interface indique sa cause.

Le classement n’utilise que les évaluations du poste et de la version actifs. On peut filtrer par nom, minutes ou profil. Les résultats non calculables apparaissent sans rang. **Exporter CSV** télécharge le classement filtré. **Imprimer le classement** ouvre l’impression du navigateur, avec option PDF selon le système.

## Modèle fourni et limites

Le modèle CM v3 contient des métriques étendues, plusieurs dimensions floues et quatre profils Mamdani experts. Le jeu de démonstration contient des données synthétiques clairement identifiées. Aucun nombre réel n’a été intégré comme donnée validée.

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
npm test
```

## Statut scientifique et données

Le modèle CM v3 contient des métriques étendues, des ajustements défensifs et quatre profils Mamdani. Toutes les échelles fixes, règles et seuils de décision sont des hypothèses à calibrer. Aucun fournisseur de données, avis d'entraîneur ou classement réel n'est inclus.

Pour produire une distribution de référence locale:

```sh
python calibrate.py joueurs.csv --output references/reference.json
```

Pour valider avec un CSV réel contenant `score` et `coach_rank`:

```sh
python validate_model.py joueurs_validation.csv
```

Voir [VALIDATION.md](VALIDATION.md) et [GUIDE_UTILISATEUR.md](GUIDE_UTILISATEUR.md). L'outil reste une aide à la décision, pas un verdict automatisé sur le potentiel d'un joueur.

## Comparaison, versionnement et attestations

- **Population de référence** accepte des CSV bruts liés au modèle sélectionné. Téléchargez le gabarit, indiquez le nom du jeu, sa source et sa licence, puis vérifiez l’aperçu avant confirmation. Les champs supplémentaires comprennent `position`, `age_category`, `league`, `season` et, au besoin, `club`, `country`, `age` et `reference_value`. L’exemple à six profils est fictif. [CSV synthétique](proof/reference-synthetique.csv)
- Les distributions affichent les P5/P25/P50/P75/P95 des scores par ligue et catégorie. La fiche d’un joueur le positionne dans le groupe du même profil, de la même catégorie et de la même ligue. Le rang percentile traite les ex æquo à mi-rang. L’écran présente les couples modèle/référence, Spearman et, pour une note comparable sur 100, l’écart signé et l’erreur absolue moyenne.
- **Classement** exporte les évaluations filtrées en CSV ou JSON ainsi que les entrées de la liste des joueurs en CSV. Le **Modèle CSV vierge** contient une ligne d’en-tête. **Moteur flou** exporte la configuration et l’espace complet au format JSON. La sauvegarde complète comprend les populations de référence.
- **Moteur flou → Composants et diagnostic des règles** permet de modifier le brouillon par composant et de prévisualiser les combinaisons. Le contrôle de monotonie couvre les niveaux linguistiques purs. Les résultats antérieurs restent associés à leur révision et la comparaison indique les joueurs dont le brouillon exige de nouvelles données.
- Chaque résultat propose **Générer l’attestation PDF**. La vue d’impression A4 tire les chiffres du moteur. Les paramètres locaux définissent l’académie, le logo, la couleur, la langue et la date de calibration. Le document utilise une police locale et des graphiques vectoriels. Le code QR contient l’empreinte SHA-256 à vérifier dans l’espace de travail contenant l’évaluation. [Police Atkinson Hyperlegible Next et licence OFL](assets/fonts/OFL.txt)

Les tests de parcours génèrent les PDF, contrôlent leur format et leur texte et produisent les huit captures dans `proof/`.

```sh
npm ci
npm test
npm run test:workflows
python build.py --check
```

Le test de parcours utilise Chromium de Playwright par défaut. Pour employer le Microsoft Edge déjà installé, définir `CM_FUZZY_BROWSER=msedge` avant de lancer la commande. L’image de `Dockerfile.playwright` contient le navigateur et exécute les tests sans accès à des services externes pendant les parcours. Les données de preuve et les limites de vérification figurent dans [res.md](res.md).

### Vérification Docker sans réseau

```sh
docker build -t cm-fuzzy-proof:local -f Dockerfile.playwright .
docker run --rm --network none --shm-size 256m cm-fuzzy-proof:local
```

La construction prépare les dépendances. Les tests du conteneur utilisent un serveur Node sur la boucle locale et le navigateur embarqué dans l’image. [Sortie de l’exécution hors réseau](proof/tests-docker.txt)
