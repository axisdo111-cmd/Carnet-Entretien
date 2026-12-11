# Carnet Auto — gestionnaire de véhicules

Application mobile (Android en priorité, testée pour Galaxy S23 Ultra) de suivi de véhicules,
pour particuliers comme professionnels. Données stockées **localement** sur le téléphone (SQLite).

## Fonctionnalités

- **Véhicules** : photo (appareil photo ou galerie), nom, marque, modèle, année, immatriculation,
  VIN (contrôle 17 caractères), carburant, usage perso/pro, réservoir, kilométrage initial, 1re mise en circulation.
- **Pleins** : date, kilométrage, carburant (rappel de celui du véhicule), quantité, montant payé ↔ prix/L
  (calcul automatique), plein complet/partiel, station géolocalisée automatiquement + nom saisi
  (pré-rempli si une station connue est à moins de 250 m), ouverture dans Google Maps.
- **Entretiens** : date, kilométrage, opérations (vidange, filtres huile/air/habitacle/gazole/essence, freins,
  courroie, pneus…), garage, coût, prochaine échéance (km ou date) avec alertes.
- **Pannes / réparations** : symptômes, diagnostic/code défaut, travaux, garage, main-d'œuvre,
  pièces changées (désignation, référence, quantité, prix), total, statut en cours/réparé.
- **Tableau de bord par véhicule** : consommation moyenne (méthode plein à plein), coûts par poste,
  coût au km, derniers remplacements de filtres/vidange.

- **Import CSV** (bouton « Importer » / « Importer un historique ») : reprend l'historique d'un autre carnet
  (colonnes reconnues par leur nom : Date, Véhicule, Rubrique, Dépense, Prix, Volume, Kilométrage, Plein partiel,
  Commentaire…). Aperçu par véhicule, association à un véhicule existant ou création, doublons ignorés
  (réimporter un export plus récent n'ajoute que les nouvelles lignes).

- **Analyse** (accueil → « Analyse & bilan », ou fiche véhicule → « Analyser ce véhicule ») : tous véhicules ou un seul,
  sur 12 mois / 24 mois / 5 ans / tout. Bilan (distance, consommation, prix moyen, coût carburant/km, coût total/km,
  distance par litre et par euro, CO₂), comparaison par véhicule, graphiques mensuels (dépenses, km, consommation,
  prix, CO₂) ou liste, extraction CSV (historique réimportable, bilan mensuel). Facteurs CO₂ : `src/lib/analytics.ts`.

## Apparence

Thème « carnet d'entretien ancien » : papier jauni (`assets/paper/`), marge rouge, fiches bristol, écriture manuscrite
(Kalam) pour les données, machine à écrire (Special Elite) pour les libellés, titres imprimés (IM Fell English).
Icône et écran de démarrage générés depuis `docs/Carnet-d'entretien.jpeg` :
`python3 scripts/generate-icons.py "docs/Carnet-d'entretien.jpeg"` (à relancer si le logo change).

## Stack

Expo SDK 58 · React Native · TypeScript · Expo Router · expo-sqlite · expo-location · expo-image-picker · expo-file-system.

```
src/
  app/            écrans (Expo Router)
  components/ui.tsx  composants d'interface
  db/             schéma SQLite (migrations) + requêtes
  lib/            types, constantes, formats, calcul de consommation, photo, localisation
```

## Lancer sur le téléphone

1. Installer **Expo Go** depuis le Play Store sur le S23 Ultra.
2. `npm install` puis `npx expo start`
3. Scanner le QR code avec Expo Go (PC et téléphone sur le même Wi-Fi, sinon `npx expo start --tunnel`).

## Générer un APK installable

```
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

## Vérifications

```
npx tsc --noEmit
npx expo lint
npx expo-doctor
```
# Carnet-Entretien
