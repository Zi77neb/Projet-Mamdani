# Présenter CM Fuzzy

La page **Présentation** de l’application contient l’exposé avec les tableaux et les exemples chiffrés. Sa source est [pages/presentation.html](pages/presentation.html).

## Idée du projet

CM Fuzzy transforme des données de performance en une estimation d’adéquation au poste de milieu central sur 100. Le modèle tient notamment compte des passes, de la progression par la conduite, de la création et de la défense.

## Fonctionnement

1. Le recruteur choisit la version du modèle CM et le profil tactique.
2. La fiche et le CSV proposent les métriques déclarées dans cette version.
3. Le moteur valide les valeurs, puis calcule les degrés d’appartenance des variables. Une même valeur peut être moyenne et élevée à des degrés différents.
4. Les règles Mamdani s’activent. Le moteur tronque et agrège leurs sorties, puis calcule le centre de gravité.
5. Le résultat global provient d’une étape Mamdani ou de la somme pondérée de plusieurs sorties Mamdani. La fiche montre la catégorie, les valeurs intermédiaires et les règles qui se sont activées.

## Exemples

- **Milieu central** · L. Martin obtient 72,42 en progression en combinant les niveaux de ses passes et de ses courses progressives. Avec les mêmes métriques, T. Silva obtient 68,70 comme organisateur et 59,75 comme milieu défensif.
- **Exemple complet** · Avec 82 % de précision des passes et les autres valeurs de l’exemple fourni, le moteur actuel obtient 60,38, catégorie « Moyen ». Les notes de dimension du document joint donnent 60,43 avec les mêmes poids. La page Présentation détaille les deux calculs.
- **Configuration** · Une métrique ajoutée apparaît dans la fiche et dans le modèle CSV après publication. Lorsqu’une règle l’utilise, la fiche détaille son degré et la force de la règle. Les résultats antérieurs gardent leur version d’origine.

Les configurations initiales reposent sur des hypothèses illustratives et peuvent être étalonnées sur des données réelles. La procédure d’édition et le format des modèles sont décrits dans le [README](README.md).
