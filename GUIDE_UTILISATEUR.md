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
