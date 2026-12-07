# Présenter CM Fuzzy

La page **Présentation** de l’application contient l’exposé avec les tableaux et les exemples chiffrés. Sa source est [pages/presentation.html](pages/presentation.html).

## Idée du projet

CM Fuzzy transforme des comptages bruts de performance en une estimation d’adéquation au poste de milieu central sur 100. Le modèle CM v3 couvre la distribution, la progression, la création, la défense, les duels, la gestion du ballon et l’impact offensif.

## Fonctionnement

1. Le recruteur choisit la version du modèle CM et le profil tactique.
2. La fiche et le CSV proposent les métriques déclarées dans cette version.
3. Le moteur valide les valeurs, puis calcule les degrés d’appartenance des variables. Une même valeur peut être moyenne et élevée à des degrés différents.
4. Les règles Mamdani s’activent. Le moteur tronque et agrège leurs sorties, puis calcule le centre de gravité.
5. Le résultat global provient d’une sortie Mamdani dédiée à chaque profil. La fiche montre la catégorie, les valeurs intermédiaires, les règles actives, la fiabilité et l’intervalle.

## Exemples

- **Démonstration** · Les joueurs synthétiques permettent de vérifier les formules, les profils et les règles. Ils ne représentent ni recrutement réel ni validation scientifique.
- **Sorties par profil** · Un même joueur peut être évalué comme organisateur, box-to-box, sentinelle or meneur créatif selon les règles expertes du profil.
- **Configuration** · Une métrique ajoutée apparaît dans la fiche et dans le modèle CSV après publication. Lorsqu’une règle l’utilise, la fiche détaille son degré et la force de la règle. Les résultats antérieurs gardent leur version d’origine.

Les configurations initiales reposent sur des hypothèses illustratives et peuvent être étalonnées sur des données réelles. Le dépôt fournit actuellement les données synthétiques de démonstration, les scripts de calibration et de validation, mais aucune population réelle, aucun avis d'entraîneur ni résultat prédictif validé.

La procédure d’édition, les limites et les formats sont décrits dans le [README](README.md), [GUIDE_UTILISATEUR.md](GUIDE_UTILISATEUR.md) et [VALIDATION.md](VALIDATION.md).
