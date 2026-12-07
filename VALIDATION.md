# Validation scientifique

## État actuel

Aucune donnée réelle de recrutements, avis d'entraîneurs ou suivi saisonnier n'est fournie dans le dépôt. Les scores, seuils, poids et distributions actuels sont donc des hypothèses de démonstration à calibrer. Ils ne doivent pas être présentés comme validés scientifiquement.

## Résultats disponibles

Les tests Node portent sur la cohérence du moteur: validation du modèle, formules brutes, données manquantes, répartition Mamdani, fiabilité, monotonie et couverture des profils. Ils ne mesurent pas la qualité prédictive du recrutement.

## Protocole réel

Préparer un CSV contenant au minimum `name`, `score` et `coach_rank`. Pour mesurer l'accord de décision, ajouter `recommended` et `coach_category`.

Exécuter:

```sh
python validate_model.py joueurs_validation.csv
```

Le script calcule la corrélation de Spearman score/classement, le taux d'accord des recommandations et une matrice d'accord entraîneur/modèle.

## Ablation et backtesting

Une validation complète doit retirer une dimension à la fois et mesurer la variation de la corrélation. Si des saisons historiques sont disponibles, comparer le score d'une saison à la progression ou au statut observé la saison suivante. Le protocole doit conserver une séparation entre données d'entraînement et données de test.

## Limites

Le résultat CM Fuzzy est une aide à la décision. Il ne remplace pas l'avis des entraîneurs, l'observation en match, les tests physiques ni une évaluation médicale ou psychologique.
