# Vérification des trois volets

## Sorties de tests

- [Tests Node](tests-moteur.txt) — 17 réussites, six scénarios historiques ignorés, zéro échec.
- [Parcours navigateur](tests-parcours.txt) — import de référence, annulation, filtres, percentile, publication d’une règle et d’une métrique, CSV/JSON, trace, antériorité de la révision et impression PDF. Le test lit le texte des PDF générés.
- Vérification indépendante du QR — jsQR 1.4.0 a décodé `CMF:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef` à partir d’un SVG calculé par le générateur de l’application. Le test navigateur vérifie aussi une empreinte effective contre l’enregistrement.

## Population et éditeur

- [Comparaison modèle/référence, ligue fictive A](reference-comparaison.png)
- [Comparaison modèle publié et brouillon](editeur-comparaison.png)
- [Données synthétiques CM Fuzzy](reference-synthetique.csv) — six profils fictifs, source CM Fuzzy, licence CC0-1.0. Les noms, clubs, ligues et notes ont été créés pour le test.

## Attestations synthétiques

| Exemple | Fichier PDF | Page 1 | Page 2 | Page 3 | Page 4 |
| --- | --- | --- | --- | --- | --- |
| Alpha — v3, français, 72,44/100 | [PDF](attestation-alpha.pdf) | [Identité](attestation-alpha-page-1.png) | [Profil](attestation-alpha-page-2.png) | [Calcul](attestation-alpha-page-3.png) | [Vérification](attestation-alpha-page-4.png) |
| Bêta — v4, anglais, 72.75/100 | [PDF](attestation-beta.pdf) | [Identité](attestation-beta-page-1.png) | [Profil](attestation-beta-page-2.png) | [Calcul](attestation-beta-page-3.png) | [Vérification](attestation-beta-page-4.png) |

Les PNG sont des captures de la vue d’impression. Chacun des deux PDF générés contient quatre pages A4. Les empreintes et numéros sont propres aux enregistrements créés par le test.

## Conteneur hors réseau

[Sortie Docker complète](tests-docker.txt) — lancement avec `--network none`, 17 tests moteur réussis, six ignorés, et deux parcours Chromium réussis. Cette exécution crée ses propres références et empreintes. Les PDF et captures archivés ci-dessus proviennent de l’exécution locale dont les empreintes figurent dans [tests-parcours.txt](tests-parcours.txt).
