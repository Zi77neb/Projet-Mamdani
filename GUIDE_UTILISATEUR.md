# Guide utilisateur CM Fuzzy

## Évaluer un joueur

1. Choisir le profil tactique dans lequel lire le joueur.
2. Saisir les minutes observées.
3. Renseigner les données brutes disponibles. Les données marquées optionnelles peuvent être omises.
4. Calculer l'évaluation.

Lire le score avec sa fiabilité et son intervalle. Une fiabilité faible doit conduire à suivre le joueur plutôt qu'à prendre une décision définitive.

## Comprendre le résultat

- Le score traduit les dimensions floues du modèle sur 100.
- L'intervalle traduit une incertitude simplifiée, pas un intervalle statistique validé.
- Les forces et faiblesses décrivent les dimensions les plus hautes et les plus basses.
- La recommandation est une aide à la décision configurable.
- La trace détaille les règles Mamdani activées.

## Import CSV

Utiliser le bouton « Modèle CSV » pour obtenir les colonnes correspondant à la version active. Les colonnes brutes commencent par `raw_`. Les champs non disponibles peuvent être laissés vides lorsque les données sont déclarées optionnelles.

La virgule et le point-virgule sont acceptés pour l'import. Les erreurs sont signalées ligne par ligne.

## Interprétation responsable

CM Fuzzy ne mesure pas directement le potentiel humain, la motivation, la maturité ou la qualité technique observée hors métriques. Les seuils et règles actuels sont des hypothèses à calibrer avec des entraîneurs et des données réelles.

## Données personnelles

Pour des mineurs, obtenir l'accord parental lorsque la réglementation l'exige, limiter la collecte aux données utiles, définir une durée de conservation et utiliser la pseudonymisation lorsque cela est possible. Avant un usage réel, faire valider ces mesures par un professionnel compétent en protection des données.

## Importer et comparer une population de référence

1. Ouvrez **Population de référence**. Téléchargez le gabarit de la révision active ou chargez **Exemple synthétique**. Pour un CSV externe, indiquez le nom du jeu, la source, la licence et l’échelle de la valeur de référence.
2. Renseignez `name`, `minutes`, les champs bruts du modèle, puis `position` (`cm`), `age_category`, `league` et `season`. Les champs `profile`, `club`, `country`, `age` et `reference_value` sont facultatifs. Un profil vide sélectionne le premier profil configuré. Préférez un fichier par définition de note et unités homogènes. Pour des décimales à virgule, utilisez le point-virgule comme séparateur ou protégez les cellules avec des guillemets.
3. Ouvrez l’aperçu. Les erreurs de valeur et doublons bloquent la confirmation. Le bouton **Annuler** ferme l’aperçu. Pour un fichier de référence, un doublon est une identité identique dans le même poste, la même classe d’âge, la même ligue, la même saison, le même club et le même pays. Pour l’import du classement, la révision, le nom, le profil et les minutes servent de clé.
4. Sélectionnez le jeu actif et les filtres. L’écran présente les percentiles des scores et les valeurs appariées. Pour un rang où 1 désigne le meilleur joueur, un Spearman négatif peut indiquer une concordance. Les niveaux de recrutement acceptent aussi les libellés Écarter, À revoir, Suivre et Recruter, convertis dans cet ordre en 1–4. Pour les notes comparables sur 100, l’écart signé est score modèle moins note de référence et l’erreur affichée est la moyenne des valeurs absolues.
5. Renseignez la ligue et la catégorie dans la fiche joueur pour obtenir son rang percentile auprès du même profil. La taille de cohorte apparaît dans l’attestation. Si le groupe est vide ou si le score est indisponible, le percentile est indiqué comme indisponible.

Les exports sont disponibles dans **Classement** pour les évaluations et la liste des joueurs, et dans **Moteur flou** pour le modèle ou l’espace complet. Conservez localement les fichiers comprenant des informations personnelles.

## Modifier et contrôler un modèle

Dans **Moteur flou**, dupliquez la version, puis lisez le brouillon dans **Composants et diagnostic des règles**. Choisissez une donnée brute, une métrique, une étape, un profil ou les seuils. Pour une métrique calculée, utilisez `from` avec `{"type":"ratio","num":"reussis","den":"tentes"}`, `{"type":"per90","of":"actions"}` ou `{"type":"padj","of":"actions","possession":"team_possession"}` selon les champs déclarés. La formule `padj` emploie le total brut et la possession adverse. L’éditeur de règles permet de renseigner les conditions et la conclusion d’une étape.

La grille du diagnostic repère les combinaisons sans règle, à conséquents multiples et les baisses entre niveaux adjacents. Une règle générale et une règle spécifique peuvent délibérément se recouvrir. Choisissez une révision de comparaison pour contrôler le brouillon sur les joueurs déjà enregistrés. Une nouvelle donnée obligatoire peut rendre une ancienne fiche inévaluable dans le brouillon. Après **Publier une version**, vérifiez la nouvelle colonne dans le Modèle CSV vierge et dans le formulaire, puis ouvrez la trace du résultat. La révision d’origine reste consultable dans le sélecteur.

## Imprimer et vérifier l’attestation

Dans **Moteur flou → Attestations d’évaluation**, renseignez l’académie, la couleur, le logo PNG/JPEG si disponible, la langue et la date de calibration. Enregistrez les paramètres. Lancez une évaluation ou ouvrez un résultat depuis le classement, puis cliquez sur **Générer l’attestation PDF**. Dans la vue ouverte, cliquez sur **Imprimer / enregistrer en PDF**, choisissez A4 et Enregistrer au format PDF. Les réglages d’en-tête et de pied de page du navigateur peuvent être désactivés pour conserver la pagination du document.

Le code QR contient une chaîne `CMF:` suivie de l’empreinte. Copiez la chaîne scannée dans **Vérifier l’évaluation enregistrée**, dans l’espace contenant l’enregistrement et le modèle. L’empreinte relie le document au résultat et au modèle enregistrés. Elle ne constitue pas une signature d’autorité, et la vérification ne détermine pas si des éléments de mise en page ou une annotation du PDF ont été modifiés. Les évaluations de démonstration restent des exemples fictifs.
