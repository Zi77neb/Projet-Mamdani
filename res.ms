# CM Fuzzy — Évaluation des milieux centraux par inférence de Mamdani

Document de référence pour un rapport académique et une présentation. Le périmètre fonctionnel correspond au modèle embarqué **Milieu central, révision 3**. Les résultats numériques proviennent de données de démonstration.

## Table des matières

1. [Contexte et objectifs](#contexte-et-objectifs)
2. [Fondements théoriques](#fondements-théoriques)
3. [Entrées et normalisation](#entrées-et-normalisation)
4. [Modélisation et règles](#modélisation-et-règles)
5. [Algorithme](#algorithme)
6. [Architecture et utilisation](#architecture-et-utilisation)
7. [Expérimentations et figures](#expérimentations-et-figures)
8. [Tests et validation](#tests-et-validation)
9. [Limites et perspectives](#limites-et-perspectives)
10. [Conclusion](#conclusion)
11. [Mise à jour pour le rapport et la présentation](#mise-à-jour-pour-le-rapport-et-la-présentation)

## Contexte et objectifs

CM Fuzzy est une application web de scouting pour le poste de milieu central au football. Elle répond à la question suivante. Comment synthétiser des statistiques de nature et d’échelle différentes en une évaluation interprétable pour un rôle tactique donné ? Une même performance peut soutenir plusieurs appréciations simultanément. La logique floue permet de conserver ces degrés pendant le calcul et de les rattacher à des règles lisibles.

L’objectif principal est de calculer un score sur 100 par profil. Les objectifs secondaires sont de rendre les étapes traçables, comparer des évaluations dans une même révision, signaler les données insuffisantes et permettre l’expérimentation sur les paramètres. Les usages comprennent l’évaluation individuelle, l’import d’un lot, le classement filtré, la comparaison de profils et la publication d’une configuration révisée. Les quatre profils sont Organisateur, Box-to-box, Sentinelle défensive et Meneur créatif.

## Fondements théoriques

En logique classique, une proposition prend une valeur binaire. Un ensemble classique est décrit par une indicatrice dans $\{0,1\}$. Un ensemble flou $A$ sur un univers de discours $U$ est défini par $\mu_A:U\to[0,1]$. Le degré $\mu_A(x)$ mesure la compatibilité de $x$ avec le terme $A$. Plusieurs termes peuvent avoir des degrés simultanément positifs, et leur somme peut différer de 1. Un degré d’appartenance exprime une compatibilité sémantique, tandis qu’une probabilité décrit l’incertitude d’un événement.

Une variable linguistique associe un univers numérique, des termes linguistiques et leurs fonctions d’appartenance. Par exemple, la précision normalisée est définie sur $[0,100]$ et admet les termes Faible, Moyen et Élevé. La fuzzification évalue chaque fonction sur une valeur précise. Une règle **IF–THEN** relie un antécédent, formé d’une ou plusieurs conditions, à un conséquent. Dans Mamdani, le conséquent est un ensemble flou. L’inférence calcule l’activation, l’implication adapte la courbe du conséquent, l’agrégation combine les courbes et la défuzzification produit une valeur numérique.

Pour les conventions sélectionnées ici, ET vaut $\min(u,v)$ et OU vaut $\max(u,v)$. La négation standard s’écrit $1-u$ en théorie. Le format du moteur accepte ET et OU, avec ET par défaut, et le modèle embarqué utilise ET et des antécédents simples. La négation ne figure pas dans le langage de règles du projet.

## Entrées et normalisation

### Données collectées

Le moteur exige un nom et un nombre entier de minutes $m\ge0$. Un profil valide est requis pour CM v3. Le seuil de 900 minutes est un filtre initial de comparaison. Le code de configuration déclare aussi les catégories d’âge U15, U17, U19 et senior. Les paramètres du moteur embarqué sont communs à ces catégories.

Le tableau indique les champs bruts, leurs exemples tels que définis dans le modèle et leur statut à la saisie. La plage par défaut est $[0,5000]$. Les champs xA, contributions au but, possession et xG ont pour plage $[0,100]$. La validation du moteur autorise des valeurs finies décimales dans ces plages.

| Domaine | Champs obligatoires et exemples | Champs facultatifs et exemples |
| --- | --- | --- |
| Passes | passes_completed 410, passes_attempted 500 | long_passes_completed 45, long_passes_attempted 60, pressure_passes_completed 30, pressure_passes_attempted 40 |
| Progression et création | key_passes_total 21, prog_passes_total 72, prog_carries_total 34 | xa_total 1,8, sca_total 30 |
| Défense | recoveries_total 68, interceptions_total 18 | team_possession 52, defensive_duels_won 25, defensive_duels_total 50, aerial_duels_won 12, aerial_duels_total 25 |
| Ballon | | turnovers_total 20, dribbles_won 15, dribbles_attempted 22 |
| Attaque | | goal_contrib_total 2,5, shots_on_target_total 8, xg_total 3 |

### Formules et paramètres

Pour un numérateur $n$, un dénominateur $d$, un total $T$ et une possession d’équipe $p$ en pourcentage, les formules exécutées sont

$$
\operatorname{ratio}(n,d)=100n/d,\qquad
\operatorname{per90}(T,m)=90T/m,\qquad
\operatorname{padj}(T,p)=50T/(100-p).
$$

Le ratio requiert $d>0$, le taux par 90 requiert $m>0$ et l’ajustement requiert $p<100$. Une donnée nécessaire absente ou un dénominateur nul rend la métrique indisponible. Le formulaire et le moteur rejettent un numérateur supérieur au total. La formule défensive emploie le **total brut**. L’unité affichée « / 90 » pour les deux métriques défensives diverge de cette implémentation, puisque $m$ est absent de leur formule.

Si $x$ désigne la mesure calculée et $[L,H]$ son échelle, la normalisation est

$$
z=100\min\{1,\max\{0,(x-L)/(H-L)\}\}.
$$

Pour les pertes, le moteur utilise $100-z$. La plage de mesure valide est contrôlée avant normalisation. Le plafonnement concerne l’échelle, et une mesure hors de la plage valide provoque une erreur.

| Métrique | Formule et entrées | Plage valide | Échelle $[L,H]$ | Facultative pour la propagation |
| --- | --- | --- | --- | --- |
| passing | Ratio des passes réussies sur tentées | [0,100] | [65,92] | |
| long_passing | Ratio des passes longues | [0,100] | [45,85] | Oui |
| pressure_passing | Ratio des passes sous pression | [0,100] | [40,80] | Oui |
| key_passes | Par 90, key_passes_total | [0,100] | [0,5] | |
| progressive_passes | Par 90, prog_passes_total | [0,100] | [2,10] | |
| progressive_carries | Par 90, prog_carries_total | [0,100] | [1,6] | |
| recoveries | Ajustement de recoveries_total avec team_possession | [0,500] | [3,10] | |
| interceptions | Ajustement de interceptions_total avec team_possession | [0,500] | [0,5 ; 4] | |
| xa | Par 90, xa_total | [0,10] | [0,1] | |
| contributions | Par 90, goal_contrib_total | [0,100] | [0,2] | |
| defensive_duels | Ratio des duels défensifs gagnés sur disputés | [0,100] | [35,75] | |
| aerial_duels | Ratio des duels aériens gagnés sur disputés | [0,100] | [25,70] | |
| turnovers | Par 90, turnovers_total, sens inversé | [0,100] | [0,8] | |
| dribble_success | Ratio des dribbles réussis sur tentés | [0,100] | [30,80] | |
| sca | Par 90, sca_total | [0,100] | [1,8] | Oui |
| shots_on_target | Par 90, shots_on_target_total | [0,100] | [0,3] | |
| xg | Par 90, xg_total | [0,10] | [0 ; 0,8] | Oui |

Les rapports sont exprimés en pourcentage. Les taux par 90 sont des événements ou des quantités cumulées rapportés à 90 minutes. Les 17 variables linguistiques issues des métriques et les trois indices utilisent le même univers normalisé $[0,100]$. Les sources Wyscout, InStat, StatsBomb et Opta sont mentionnées comme fournisseurs possibles dans la configuration. L’application exploite la saisie ou le CSV local.

## Modélisation et règles

### Fonctions d’appartenance

Un trapèze $T(a,b,c,d)$ est défini sur son univers par

$$
\mu(x)=
\begin{cases}
0 & x<a\text{ ou }x>d,\\
1 & b\le x\le c,\\
(x-a)/(b-a) & a\le x<b,\\
(d-x)/(d-c) & c<x\le d.
\end{cases}
$$

Les paramètres $a,d$ bornent le support et $b,c$ délimitent le plateau. Un triangle $T(a,b,d)$ correspond à $c=b$, où $b$ est le sommet. Une épaule gauche a $a=b$ et inclut le bord gauche à degré 1. Une épaule droite a $c=d$ et inclut le bord droit à degré 1. Dans ces deux cas, la branche de pente correspondante a un domaine vide et le moteur n’évalue aucune division par zéro.

| Famille | Identifiant | Terme | Points | Forme et comportement |
| --- | --- | --- | --- | --- |
| Métriques et indices | low | Faible | [0,0,25,45] | Épaule gauche, plateau jusqu’à 25 |
| | mid | Moyen | [30,50,70] | Triangle, maximum à 50 |
| | high | Élevé | [55,75,100,100] | Épaule droite, plateau dès 75 |
| Sorties Mamdani | poor | Faible | [0,0,28,46] | Épaule gauche, plateau jusqu’à 28 |
| | fair | Modéré | [7,25,45,63] | Trapèze, plateau de 25 à 45 |
| | average | Moyen | [22,40,60,78] | Trapèze, plateau de 40 à 60 |
| | good | Bon | [37,55,75,93] | Trapèze, plateau de 55 à 75 |
| | great | Élevé | [54,72,100,100] | Épaule droite, plateau dès 72 |
| Catégories du score final | weak | Faible | [0,0,22,42] | Épaule gauche, plateau jusqu’à 22 |
| | medium | Moyen | [30,50,70] | Triangle, maximum à 50 |
| | good | Bon | [58,72,86] | Triangle, maximum à 72 |
| | excellent | Excellent | [78,88,100,100] | Épaule droite, plateau dès 88 |

Les sorties Mamdani et les catégories finales partagent l’univers $[0,100]$. Le terme sélectionné par la classification maximise le degré strictement positif. En cas d’égalité le premier terme configuré l’emporte. La catégorie finale utilise la troisième famille du tableau. Les étages intermédiaires réutilisent tous les degrés de la deuxième famille, y compris les termes qui ne sont pas affichés comme catégorie dominante.

### Indices et dimensions

Les indices utilisent les valeurs **avant** normalisation des métriques. Une métrique facultative indisponible contribue par zéro à la somme. Les coefficients ne sont pas renormalisés.

| Indice | Combinaison | Plage valide | Échelle |
| --- | --- | --- | --- |
| distribution_index | passing + 0,5 long_passing + 0,5 pressure_passing | [0,300] | [0,100] |
| creative_index | 0,65 key_passes + 7 xa + 0,5 sca | [0,135] | [0,5 ; 3,2] |
| attack_index | 70 shots_on_target + 35 contributions + 100 xg | [0,4200] | [5,35] |

| Étage 1 | Identifiant | Entrées dans l’ordre | Règles |
| --- | --- | --- | --- |
| Distribution | distribution | distribution_index | 3 |
| Progression | progression | progressive_passes, progressive_carries | 9 |
| Création | creation | creative_index | 3 |
| Défense | defense | recoveries, interceptions | 9 |
| Duels et jeu aérien | duels | defensive_duels, aerial_duels | 9 |
| Gestion du ballon | ball_security | dribble_success, turnovers | 9 |
| Offensif | offense | attack_index | 3 |

À une entrée, **IF** entrée is low **THEN** poor, **IF** entrée is mid **THEN** average, **IF** entrée is high **THEN** great. À deux entrées, chaque case signifie **IF** entrée 1 is terme de ligne **AND** entrée 2 is terme de colonne **THEN** terme de la case. Par exemple, **IF** passes progressives is mid **AND** courses progressives is low **THEN** progression is fair.

| Entrée 1 / entrée 2 | low | mid | high |
| --- | --- | --- | --- |
| low | poor | fair | average |
| mid | fair | average | good |
| high | average | good | great |

### Regroupements et profils

Au deuxième étage, ball_play combine distribution puis progression. impact combine creation puis offense. Chacun comporte 25 règles engendrées par $k=\operatorname{round}((i+j)/2)$ pour les indices $i,j\in\{0,\ldots,4\}$ des termes dans l’ordre poor, fair, average, good, great. Un demi-entier est arrondi vers le haut. La matrice donne les conséquents selon la même lecture IF–AND–THEN.

| Entrée 1 / entrée 2 | poor | fair | average | good | great |
| --- | --- | --- | --- | --- | --- |
| poor | poor | fair | fair | average | average |
| fair | fair | fair | average | average | good |
| average | fair | average | average | good | good |
| good | average | average | good | good | great |
| great | average | good | good | great | great |

Le troisième étage comporte les règles expertes suivantes, présentées dans l’ordre du code. Les identifiants de profil sont respectivement organisateur, box, sentinelle et meneur_creatif.

| Sortie | N° | IF | THEN |
| --- | --- | --- | --- |
| final_organisateur | 1 | ball_play great ET impact great | great |
| | 2 | ball_play good ET impact good | good |
| | 3 | ball_play great ET impact average | good |
| | 4 | ball_security poor | fair |
| final_box | 1 | defense great ET impact great | great |
| | 2 | defense good ET impact good | good |
| | 3 | defense average ET impact average | average |
| | 4 | defense poor | poor |
| final_sentinelle | 1 | defense great ET ball_play good | great |
| | 2 | defense good ET ball_play average | good |
| | 3 | defense average | average |
| | 4 | defense poor | poor |
| | 5 | ball_security poor | fair |
| final_meneur_creatif | 1 | creation great ET impact great | great |
| | 2 | creation good ET ball_play good | good |
| | 3 | creation average ET impact average | average |
| | 4 | creation poor | fair |

CM v3 contient 13 nœuds Mamdani et 112 règles ($45+50+17$), plus trois nœuds arithmétiques. Les quatre sorties finales sont calculées dans l’ordre des nœuds. Le profil sélectionne le nœud utilisé comme score. Le moteur prend aussi en charge d’anciennes configurations à sortie unique ou à moyenne pondérée de sorties Mamdani, avec poids total de 100 %. La pondération des regroupements porte sur l’index des termes dans la génération des règles, et les coefficients des trois indices portent sur les métriques brutes.

## Algorithme

1. **Réception et validation.** Le formulaire ou le parseur CSV construit un joueur. validatePlayer contrôle le nom, les minutes, le profil et les valeurs brutes, puis calcule les métriques. validate contrôle séparément les plages, les termes, les références et l’ordre des dépendances du modèle.
2. **Fuzzification.** measured normalise les valeurs ayant une échelle et appelle degrees pour établir tous les degrés. Une valeur indisponible reste null. Les indices sont calculés et fuzzifiés selon le même principe.
3. **Évaluation.** infer attribue à chaque règle $r$ l’activation $\alpha_r=\min_i\mu_{A_{ri}}(x_i)$ pour ET, ou le maximum pour OU. Seules les activations positives figurent dans la trace. Si une entrée non facultative utilisée par une règle du nœud manque, evaluate désactive le nœud entier, même si certaines règles ne mentionnent pas cette entrée.
4. **Implication et agrégation.** Chaque conséquent $B_r$ est tronqué par $\mu_r(y)=\min(\alpha_r,\mu_{B_r}(y))$. L’enveloppe supérieure $\mu_{\rm agg}(y)=\max_r\mu_r(y)$ est la sortie floue. Le moteur conserve d’abord la plus forte activation par terme de sortie. Cette optimisation est exacte car $\max_r\min(\alpha_r,\mu_B)=\min(\max_r\alpha_r,\mu_B)$ pour un même conséquent $B$.
5. **Défuzzification.** Le centre de gravité est $y^*=\int y\mu_{\rm agg}(y)\,dy/\int\mu_{\rm agg}(y)\,dy$. Une aire nulle renvoie null. Après calcul, la valeur précise est fuzzifiée de nouveau si elle alimente un étage ultérieur.
6. **Sortie.** Le moteur sélectionne la sortie du profil, borne le score, classe celui-ci et calcule des indicateurs complémentaires. Une règle active est traçable par numéro local, antécédents, conséquent et activation.

### Calcul numérique du centroïde

La fonction centroid ramène l’univers de sortie à $[0,1]$. Elle ajoute les sommets et les abscisses où chaque courbe rencontre son niveau de troncature. Sur chaque intervalle, deux échantillons intérieurs identifient la droite de chaque terme. Le moteur découpe encore l’intervalle aux intersections de ces droites pour calculer leur maximum. La hauteur est affine entre deux bornes successives $u,v$, de hauteurs $h_u,h_v$. L’aire et le premier moment sur ce segment valent

$$
A=\frac{v-u}{2}(h_u+h_v),\qquad
M=\frac{v-u}{6}\left[(2u+v)h_u+(u+2v)h_v\right].
$$

La somme des moments divisée par la somme des aires donne le centroïde normalisé, qui est reconverti dans l’univers initial. Le calcul intègre l’enveloppe affine par morceaux sans grille uniforme, à la précision des nombres flottants.

### Fiabilité, intervalle et décision

Avec $q$ le nombre de métriques disponibles divisé par 17, le modèle utilise $R=\operatorname{round}(60\min(m/1800,1)+40q)$. Les métriques facultatives entrent dans ce taux. La marge est de 10 points pour $R<60$, de 7 pour $60\le R<80$, et de 5 pour $R\ge80$. L’intervalle indicatif $[s-\delta,s+\delta]$ est borné à $[0,100]$. Il s’agit d’une convention métier sans niveau de confiance statistique estimé.

| Condition examinée dans cet ordre | Recommandation |
| --- | --- |
| Score indisponible ou $R<60$ | Données insuffisantes, suivre |
| $s\ge75$ | Recruter |
| $60\le s<75$ | Suivre de près |
| $45\le s<60$ | À revoir |
| $s<45$ | Écarté provisoirement |

Les deux meilleurs et deux moins bons scores de dimensions disponibles, comparés après remise sur une échelle commune, constituent les forces et faiblesses affichées.

~~~mermaid
flowchart TD
  A["Joueur et configuration"] --> B{"Saisie valide ?"}
  B -->|Non| C["Afficher les erreurs"]
  B -->|Oui| D["Calculer et fuzzifier les métriques"]
  D --> E["Calculer et fuzzifier les indices"]
  E --> F["Évaluer les nœuds Mamdani dans l'ordre"]
  F --> G{"Sortie du profil disponible ?"}
  G -->|Oui| H["Score, catégorie et intervalle"]
  G -->|Non| I["Score indisponible et avertissement"]
  H --> J["Fiabilité, recommandation et trace"]
  I --> J
~~~

~~~mermaid
flowchart LR
  A["Valeurs numériques"] --> B["Degrés d'appartenance"]
  B --> C["Activation des règles"]
  R["Base de règles"] --> C
  C --> D["Troncature des conséquents"]
  D --> E["Maximum point par point"]
  E --> F["Centre de gravité"]
  F --> G["Sortie numérique"]
  G --> H["Fuzzification pour l'étage suivant"]
~~~

## Architecture et utilisation

CM Fuzzy fonctionne dans un navigateur avec HTML, CSS et JavaScript natif. Les scripts partagent le namespace CMFuzzy. Le serveur HTTP Python facultatif sert les fichiers statiques, tandis que l’évaluation et les sauvegardes courantes s’exécutent dans le navigateur. Python fournit aussi les scripts hors ligne. Node.js exécute les tests de logique et Playwright pilote Chromium pour les tests d’interface.

| Fichier ou module | Responsabilité |
| --- | --- |
| index.html, templates/layout.html, pages/ | Point d’entrée assemblé, coque commune et fragments Tableau de bord, Nouveau joueur, Classement, Moteur flou et Présentation |
| build.py | Assemble les vues. Le mode --check compare leur assemblage à index.html. |
| styles.css, css/ | Styles communs et propres à chaque vue |
| app.js | Initialise l’espace, sélectionne la révision, relie les contrôles aux calculs, actualise le classement et gère les imports et exports |
| js/data.js | Paramètres CM v3, cinq joueurs synthétiques, exemples bruts et modèle minimal starter |
| js/model.js | validate et validatePlayer, vérification des dépendances, validation du schéma et transformation des statistiques |
| js/fuzzy.js | membership, degrees, classify, infer et intégration du centroïde |
| js/evaluation.js | evaluate et evaluateProfile, orchestration métier, trace, complétude, intervalle et recommandation |
| js/store.js | Contrôle, sauvegarde et restauration JSON, versionnement et association joueur–modèle |
| js/csv.js | Détection virgule ou point-virgule, guillemets, décimales, erreurs par ligne, modèle et export |
| js/ranking.js | Évaluation par révision, tri décroissant, comparaison des profils et sensibilité des anciens modèles pondérés |
| js/ui/player.js et player-v2.js | Rendu de résultat et formulaire enrichi pour les statistiques brutes, aperçu des ratios et taux, validation des paires, brouillon et comparaison des profils |
| js/ui/dashboard.js et ranking.js | Statistiques du lot, radar des dimensions, classement et accès à la fiche |
| js/ui/rules.js et presentation.js | Édition du brouillon, tracé des fonctions, validation, publication, sauvegardes et catalogue des règles |
| js/ui/navigation.js et dom.js | Changement de vue, sélection, formatage et messages d’interface |
| package.json, playwright.config.js, Dockerfile.playwright | Commandes de build et de tests, configuration navigateur et environnement de test |
| calibrate.py et validate_model.py | Outils hors ligne de calcul des percentiles et de comparaison aux évaluateurs |
| README.md, GUIDE_UTILISATEUR.md, PRESENTATION_PROJET.md, VALIDATION.md | Guide technique, prise en main, support de présentation et protocole scientifique |
| proof/ et CM-Fuzzy-proof.zip | Captures, compte rendu navigateur et archive de preuves |
| Guide_logique_floue_milieu_central_CM.docx et SIFarrièreLATERAL.pdf | Références méthodologiques locales. Le PDF porte sur un autre poste. Les paramètres exécutés sont établis à partir des modules JavaScript. |

~~~mermaid
flowchart LR
  T["Gabarit et fragments HTML"] --> P["build.py"]
  P --> I["index.html et CSS"]
  I --> U["Vues JavaScript"]
  U <--> A["app.js"]
  A --> S["Stockage et versions"]
  S <--> L["localStorage"]
  A --> E["Évaluation"]
  D["Configurations et exemples"] --> S
  E --> M["Validation des mesures"]
  E --> F["Moteur Mamdani"]
  A --> C["CSV et classement"]
~~~

~~~mermaid
flowchart TD
  A["Formulaire ou CSV"] --> B["Joueur validé"]
  B --> C["Métriques"]
  C --> D["Trois indices"]
  C --> E["Sept dimensions"]
  D --> E
  E --> F["Deux regroupements"]
  E --> G["Quatre sorties de profil"]
  F --> G
  G --> H["Fiche et classement"]
  B --> S["Enregistrement lié à la révision"]
  S <--> J["Sauvegarde JSON"]
  H --> K["Export CSV ou impression"]
~~~

Le classement filtre par révision, minutes, profil et nom. Il affiche les scores non calculables sans rang. Pour les profils à sortie dédiée, l’analyse par profil recalcule chaque joueur sous chaque profil. Les enregistrements sont associés au couple identifiant–révision. Le stockage local est propre à l’origine du navigateur et l’export JSON conserve l’espace. La restauration peut remplacer la copie locale de la révision embarquée par la définition livrée avec l’application, un point à considérer pour la reproductibilité historique.

Le CSV attend au minimum name, minutes et les colonnes brutes obligatoires avec préfixe raw_. Un profil absent prend la première valeur configurée lors de l’import. L’interface annule le lot si une ligne est invalide. L’export de classement utilise la sélection visible et l’impression s’appuie sur la boîte de dialogue du navigateur.

~~~sh
python -m http.server 8000 --bind 127.0.0.1
python build.py --check
npm test
npm run test:ui
~~~

Ouvrir http://127.0.0.1:8000/ après avoir lancé le serveur depuis la racine. La configuration Playwright lance son propre serveur sur 4173 et requiert la dépendance de développement et son navigateur.

## Expérimentations et figures

### Joueurs livrés avec le modèle

Les cinq fiches sont générées dans data.js à partir de statistiques synthétiques. Le générateur transforme une partie des taux par 90 en totaux et arrondit les comptages utilisés pour produire les rapports. Résultats recalculés directement avec evaluate en JavaScript.

| Démonstration | Minutes | Profil saisi | Score / 100 | Fiabilité |
| --- | --- | --- | --- | --- |
| L. Martin | 1 480 | Organisateur | 72,75 | 89 % |
| Y. Koné | 1 320 | Box-to-box | 74,23 | 84 % |
| A. Benali | 1 710 | Sentinelle défensive | 74,23 | 97 % |
| T. Silva | 960 | Organisateur | 72,75 | 72 % |
| M. Duarte | 1 180 | Box-to-box | 74,23 | 79 % |

Toutes ces sorties sont classées Bon et conduisent à Suivre de près. Les égalités illustrent la compression des scores par les plateaux et la base de règles. Ces cinq observations ne permettent aucune conclusion sur les performances du système en recrutement.

### Exemple de calcul reproductible

Le modèle produit un CSV d’exemple avec 1 200 minutes, profil Organisateur et les 24 valeurs brutes du tableau d’entrées. Le moteur a été exécuté à partir du CSV produit par template et relu par parse.

1. La précision est $100(410/500)=82$. Sa valeur normalisée est $100(82-65)/(92-65)=62,96296$, et ses degrés (low, mid, high) valent $(0;0,35185;0,39815)$. Les passes longues et sous pression valent toutes deux 75 %.
2. L’indice Distribution vaut $82+0,5(75)+0,5(75)=157$, ramené à 100. La troisième règle de Distribution a une activation de 1 et produit great. Sur $[54,72]$ la sortie forme un triangle d’aire 9 et de centre horizontal 66, puis un rectangle d’aire 28 et de centre 86 sur $[72,100]$. Le centroïde vaut $(9(66)+28(86))/37=81,13514$. À ce point, good vaut 0,65916 et great vaut 1.
3. Les passes et courses progressives valent $72(90/1200)=5,4$ et $34(90/1200)=2,55$, soit 42,5 et 31 après normalisation. Leurs deux couples (low, mid) valent $(0,125;0,625)$ et $(0,70;0,05)$. Les règles 1, 2, 4 et 5 fournissent respectivement poor à 0,125, fair à 0,05, fair à 0,625 et average à 0,05. L’agrégation retient fair à 0,625. Le centroïde de la progression est 34,82824.
4. L’indice de création vaut $0,65(1,575)+7(0,135)+0,5(2,25)=3,09375$, soit 96,06481 après normalisation. L’indice offensif vaut $70(0,6)+35(0,1875)+100(0,225)=71,0625$, ramené à 100. Les récupérations et interceptions ajustées valent respectivement 70,83333 et 18,75, toutes deux ramenées à 100.
5. Les deux regroupements calculés valent 58,89514 et 74,23056. Pour Jeu avec ballon, les règles actives sont 16, 17, 18, 21, 22 et 23. Après regroupement par terme, les forces de average et good sont 0,65916 et 1. Pour Impact offensif, les règles actives sont 19, 20, 24 et 25, et les forces de good et great sont 0,65916 et 1.
6. La fuzzification de Jeu avec ballon donne good à 1 et great à 0,27195199. Impact offensif donne average à 0,20941314, good à 1 et great à 1. Les trois règles actives du profil Organisateur produisent donc great à $h=0,27195199$, good à 1 et good à 0,20941314. Le maximum des deux règles good vaut 1.
7. Le trapèze good a une aire de 38 et un moment de 2 470. L’enveloppe avec great tronqué ajoute au-delà de $x_0=93-18h$ un triangle d’aire $9h^2$ sur $[x_0,93]$ et un rectangle d’aire $7h$ sur $[93,100]$. Le quotient vaut

$$
s=\frac{2470+9h^2(93-6h)+7h(96,5)}{38+9h^2+7h}
  \simeq 66,91072.
$$

8. La catégorie Bon a pour degré $(66,91072-58)/14\simeq0,63648$, contre environ 0,15446 pour Moyen. Les 17 métriques sont disponibles, d’où $R=60(1200/1800)+40=80$. La marge vaut 5 et l’intervalle affichable est $[61,91;71,91]$. La recommandation est Suivre de près.

| Dimension de cet exemple | Score / 100 | Règles actives |
| --- | --- | --- |
| Distribution | 81,14 | 3 |
| Progression | 34,83 | 1, 2, 4, 5 |
| Création | 81,14 | 3 |
| Défense | 81,14 | 9 |
| Duels et jeu aérien | 42,50 | 2, 5 |
| Gestion du ballon | 81,14 | 9 |
| Offensif | 81,14 | 3 |

Avec la même fiche, Box-to-box, Sentinelle défensive et Meneur créatif ont chacun donné 74,23056, fiabilité 80 %, catégorie Bon et recommandation Suivre de près. Le changement de profil sélectionne un autre résultat sur les mêmes données.

### Preuve navigateur consignée dans le dépôt

Le compte rendu proof/RESULTATS.md documente une saisie complète à 900 minutes, profil Organisateur et précision 82 %. Il indique un score de **68,46**, la catégorie **Bon**, **70 %** de fiabilité, l’intervalle **61,46–75,46**, la décision **Suivre de près** et un profil adapté Box-to-box à **74,23**. Le compte rendu consigne le blocage de 150 passes réussies pour 100 tentées, puis la correction à 410 pour 500. Ces chiffres proviennent d’une saisie distincte de la ligne CSV à 1 200 minutes.

### Figures à produire pour le rapport et les diapositives

| Figure | Informations à afficher |
| --- | --- |
| Fonctions d’appartenance | Trois panneaux sur $[0,100]$ pour les entrées, les sorties Mamdani et les catégories. Marquer les sommets, les plateaux et les recouvrements. |
| Fuzzification de la précision | Positionner 62,96 sur les courbes low, mid et high et reporter les trois degrés. |
| Activation de la progression | Quatre barres de hauteur 0,125, 0,05, 0,625 et 0,05, avec numéro et conséquent. |
| Agrégation du score Organisateur | Tracer good et great tronqué à 0,27195, leur enveloppe maximum et le centroïde 66,91. |
| Lecture de la fiche | Radar des sept dimensions, fiabilité et intervalle, puis comparaison des quatre profils de l’exemple CSV. |
| Résultats de démonstration | Barres ou points pour les cinq scores et annotation claire du caractère synthétique. |

L’éditeur affiche déjà un tracé échantillonné des termes et le tableau de bord propose le radar. Les figures d’agrégation et de centroïde peuvent être reconstruites à partir des coordonnées et du calcul ci-dessus. Pour un exposé court, enchaîner la problématique, le graphe des étages, la fuzzification, une règle, l’agrégation, le résultat et le protocole de validation.

## Tests et validation

| Vérification | Périmètre |
| --- | --- |
| tests/characterization.test.js | Modèle embarqué v3, exemples, ratios, taux par 90, ajustement défensif, import, champs manquants, fiabilité, modèle minimal, centroïde étroit, profils et identifiants invalides |
| tests/scouting.test.js | Tests actifs sur OU, dépendances, et intégration d’une sortie étroite. Une partie des scénarios historiques v2 est marquée test.skip. |
| tests/player-ui.spec.js | Saisie complète sous Chromium, aperçu 82 %, erreur de paire, correction et résultat. Le dépôt consigne une exécution réussie. |
| build.py --check | L’entrée HTML assemblée correspond aux gabarits et fragments. |

La vérification locale de l’assemblage a réussi. La suite mise à jour totalise **17 tests moteur réussis, 0 échec et 6 scénarios historiques ignorés**. Le test du formulaire et le parcours de référence, d’édition et d’attestation ont réussi sous Chromium dans Docker sans réseau. [Journal Docker](proof/tests-docker.txt)

L’assertion de monotonie explicite emploie le modèle starter à un seul indicateur. Plusieurs assertions sur les profils autorisent un résultat null. Une validation de couverture de CM v3 doit donc mesurer directement la fréquence des sorties manquantes et tester les transitions autour des seuils. Les tests unitaires évaluent la cohérence logicielle. La qualité de l’aide à la décision requiert des observations indépendantes.

Pour la validation externe, préparer un CSV avec score et coach_rank, accompagné d’un identifiant de joueur approprié. Ajouter recommended et coach_category pour mesurer l’accord de décision. validate_model.py calcule Spearman par corrélation de Pearson des rangs moyens, le taux d’accord et les effectifs de confusion. Si coach_rank donne 1 au meilleur joueur, le signe attendu d’une bonne concordance avec des scores élevés est négatif. Comparer sur une période indépendante, mesurer l’accord entre entraîneurs et utiliser une validation temporelle si un suivi ultérieur existe. Étudier aussi la sensibilité aux données manquantes et les ablations par dimension.

calibrate.py prévoit les percentiles 5, 25, 50, 75 et 95, par catégorie et tranche d’âge, via interpolation linéaire entre statistiques d’ordre. Le JSON produit est destiné à une analyse hors ligne. Le lecteur détecte désormais les séparateurs virgule et point-virgule avant de lire le fichier. Un test local sur un CSV à décimales françaises a vérifié une médiane de 2 à partir des valeurs 1,5 et 2,5.

**À compléter** — jeu de données indépendant, provenance, définitions exactes des événements, tailles des cohortes, évaluations d’entraîneurs et mesures d’accord. Aucun résultat empirique sur des recrutements réels n’est fourni avec le projet.

## Limites et perspectives

- **Ajustement défensif.** L’utilisation de totaux dans padj accroît mécaniquement la mesure avec le volume joué et peut saturer les échelles. L’exemple montre les deux entrées à 100. Confirmer l’unité souhaitée et comparer expérimentalement le calcul actuel à un taux ajusté par 90 minutes.
- **Seuils fixes.** Les échelles et les coefficients proviennent d’hypothèses. Le plafonnement des indices Distribution et Offensif dans l’exemple montre une perte de différenciation. Estimer les plages sur une population de référence, par âge, niveau et fournisseur si les effectifs le permettent.
- **Couverture hiérarchique.** Les règles finales sont clairsemées. L’absence d’une entrée non facultative bloque un nœud entier. Une donnée brute facultative peut produire une métrique indispensable à un profil. Tester des grilles et des masques de données manquantes, puis préciser avec les entraîneurs les conditions que chaque profil doit couvrir.
- **Influence des dimensions.** Le score des duels est calculé et affiché. Les regroupements et les règles finales de CM v3 ne le référencent pas, si bien que cette dimension n’affecte pas le score des profils. La gestion du ballon agit par des règles de niveau poor dans deux profils. Confirmer l’intention tactique et tester les effets d’une modification des règles.
- **Comparabilité et incertitude.** Les profils reposent sur des bases de règles différentes et l’intervalle est heuristique. Vérifier la comparabilité des scores avant d’interpréter le classement global. Mesurer la stabilité par rééchantillonnage de matchs si des observations détaillées deviennent disponibles.
- **Traçabilité et données personnelles.** Archiver les paramètres de chaque révision avec les résultats de l’étude. Pour un rapport ou une démonstration publique, employer des profils synthétiques ou des identifiants pseudonymisés. Le score sert à orienter l’observation sportive et doit être discuté avec les encadrants.

**À valider avec le responsable du projet** — le titre académique officiel, les conventions défensives et fournisseurs de données, le rôle souhaité des duels, les règles et seuils experts, la population étudiée et les critères de validation externe.

## Conclusion

CM Fuzzy montre comment associer des statistiques de football et des connaissances expertes dans un système d’aide à la décision interprétable. Les trois indices, sept dimensions, deux regroupements et quatre sorties de profil rendent explicite le chemin des données vers la décision. Les expériences synthétiques reproduisent ce calcul et montrent à la fois l’intérêt de la trace et l’effet de la saturation. Une étude indépendante devra établir la pertinence des paramètres et la stabilité des recommandations en conditions de recrutement.

## Mise à jour pour le rapport et la présentation

Les nouveautés étendent le parcours d’évaluation autour du modèle CM v3. Les tableaux de fonctions d’appartenance et de règles précédents restent la description du modèle livré. La v4 citée ci-dessous est créée pendant le test pour illustrer le versionnement.

### Éléments à intégrer au rapport

| Partie | Contenu à ajouter | Preuve |
| --- | --- | --- |
| Architecture et flux de données | Ajouter l’écran **Population de référence**. Le CSV brut est validé, prévisualisé puis confirmé après contrôle des doublons. Chaque jeu conserve sa source et sa licence. Le moteur recalcule les métriques et scores dans la révision active. Les échanges comprennent aussi le gabarit CSV vierge, les résultats CSV et JSON, la liste CSV des joueurs et la configuration JSON. | [Capture du comparateur](proof/reference-comparaison.png) |
| Méthode de comparaison | Calculer les quantiles P5, P25, P50, P75 et P95 par ligue et catégorie. Pour un joueur, restreindre la cohorte au même profil, à la même ligue et à la même catégorie. Le percentile est $100(n_{<}+n_{=}/2)/n$, où $n$ compte les scores valides. Le comparateur utilise les rangs moyens pour les ex æquo de Spearman. L’écart signé et l’erreur absolue moyenne s’appliquent aux notes comparables sur 100. Avec un classement où 1 désigne le meilleur, une corrélation négative peut correspondre à un bon accord. | [CSV synthétique](proof/reference-synthetique.csv), [tests moteur](proof/tests-moteur.txt) |
| Configuration et traçabilité | L’éditeur permet de modifier les données brutes, les métriques avec formules, les étapes, les règles, les profils et les seuils. La grille vérifie la couverture, les conclusions multiples et les baisses entre niveaux linguistiques adjacents. La comparaison rejoue les dossiers dans le brouillon et signale les entrées manquantes. La publication met à jour le formulaire, le CSV et la trace tout en conservant les évaluations sous leur révision d’origine. | [Capture de l’éditeur](proof/editeur-comparaison.png), [parcours navigateur](proof/tests-parcours.txt) |
| Restitution | Ajouter l’**Attestation d’évaluation** A4, en français et en anglais, avec logo et couleur configurables. La première page présente l’identité et le résultat. La deuxième détaille les dimensions et la cohorte. La troisième expose les données, les formules et les règles actives. La quatrième présente la méthodologie, les signatures et le QR contenant l’empreinte SHA-256. La vérification s’effectue dans l’espace qui contient l’évaluation enregistrée. | [PDF Alpha FR](proof/attestation-alpha.pdf), [PDF Bêta EN](proof/attestation-beta.pdf), [captures des pages](proof/VERIFICATION.md) |
| Résultats et limites | La cohorte fictive U19 de la ligue synthétique A donne quatre paires, un Spearman de 0,95 et une erreur absolue moyenne de 8,88 points. Ces valeurs illustrent le parcours et la lecture des statistiques sur des données fictives. Le contrôle de monotonie est limité à la grille des niveaux purs. La validation externe sur des joueurs et avis réels reste à réaliser. | [Comparateur](proof/reference-comparaison.png), [journal Docker](proof/tests-docker.txt) |

### Diapositives à ajouter ou à adapter

1. **Architecture de l’application.** Prolonger le schéma Mamdani existant par les sorties Classement, Comparaison à une population et Attestation. Relier chaque évaluation et son export à la révision du modèle.
2. **Comparaison sur une cohorte synthétique.** Montrer la capture du nuage de points, les filtres et les quatre paires U19. Afficher la mention « données synthétiques » sur la diapositive et expliquer en une phrase le rang percentile.
3. **Édition et versionnement.** Illustrer le test avec le nouveau comptage `courses_test`, la métrique `courses90` et la règle 5 du profil Organisateur. Montrer la propagation au formulaire, au CSV et à la trace, puis la consultation du résultat v3.
4. **Attestation et validation logicielle.** Montrer la page de synthèse et la page de calcul du PDF Alpha. Indiquer que les deux exemples comptent quatre pages, puis citer les 17 tests moteur et les deux parcours Chromium réussis dans Docker sans réseau. Conserver la distinction entre tests logiciels et validation sur données réelles.

Les scores des attestations sont **72,44/100 pour Alpha en v3** et **72,75/100 pour Bêta en v4**. Ce sont des saisies de démonstration distinctes du CSV à 1 200 minutes expliqué précédemment. Le [ZIP des preuves](CM-Fuzzy-proof.zip) regroupe les captures, les PDF, le jeu synthétique et les journaux.
