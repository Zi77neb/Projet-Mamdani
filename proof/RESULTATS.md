# Preuves navigateur du formulaire joueur

## Environnement vérifié

- Modèle sélectionné: `Milieu central · v3`
- Dimensions: 7 en service; Distribution inclut précision, passes longues et passes sous pression
- Serveur: `http://127.0.0.1:8000/`
- Navigateur: Chromium via Playwright
- Mode testé: saisie complète
- Stockage ancien supprimé avant le test

## Résultat bout en bout

- Joueur: `Joueur de preuve`
- Minutes: `900`
- Profil: `Organisateur`
- Précision des passes: `82 %`
- Score affiché: `68,46 / 100`
- Catégorie: `Bon`
- Fiabilité: `70 %`
- Intervalle: `61,46 – 75,46`
- Décision: `Suivre de près`
- Profil adapté: `Box-to-box`, `74,23 / 100`

## Cas d'erreur

Quand `passes_completed = 150` and `passes_attempted = 100`, le message bloquant est:

`La valeur réussie/gagnée ne peut pas dépasser le total.`

Le calcul est autorisé après correction à `410` réussies et `500` tentées.

## Captures

- `player-form-complet.png`: aperçu complet du formulaire
- `player-section-1-identite.png`: identité
- `player-section-2-passes.png`: passes
- `player-section-3-creation.png`: progression et création
- `player-section-4-defense.png`: défense et duels
- `player-section-5-ball.png`: gestion du ballon
- `player-section-6-summary.png`: récapitulatif
- `player-result-calcul.png`: résultat final

## Test automatisé

`npm run test:ui` est passé: 1 test sur 1 en Chromium, avec aperçu live, validation bloquante and calcul final.
