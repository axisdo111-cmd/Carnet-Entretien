<p align="center">
  <img src="assets/images/icon.png" width="140" alt="Logo Carnet Auto" />
</p>

<h1 align="center">Carnet Auto</h1>

<p align="center">
  Le carnet d'entretien de vos véhicules, dans la poche.<br />
  Pleins, entretiens, pannes, consommation et coûts — pour un particulier comme pour une flotte professionnelle.
</p>

<p align="center">
  <img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo" />
  <img alt="React Native" src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" />
  <img alt="Android" src="https://img.shields.io/badge/Android-prioritaire-3DDC84?logo=android&logoColor=white" />
  <img alt="Données locales" src="https://img.shields.io/badge/données-100%25%20locales-8A6D3B" />
</p>

---

## Pourquoi

Carnet Auto remplace le carnet papier de la boîte à gants, sans en perdre le charme : l'interface reprend
l'aspect d'un vieux carnet d'entretien (papier jauni, marge rouge, fiches bristol, écriture manuscrite).

**Aucun compte, aucun serveur.** Toutes les données restent sur le téléphone, dans une base SQLite locale.
L'export CSV permet de les sauvegarder ou de les ouvrir dans un tableur.

## Fonctionnalités

### Véhicules
- Plusieurs véhicules : photo (appareil photo ou galerie), nom, marque, modèle, année, immatriculation,
  **VIN** (contrôle des 17 caractères), carburant (ancien nom et étiquette européenne : SP95 / E10,
  Gazole / B7, SP98 / E5, Superéthanol / E85, GPL, électrique, hybride essence), usage personnel ou professionnel, capacité du réservoir,
  kilométrage initial, date de 1re mise en circulation.
- Fiche véhicule avec trois pictogrammes d'accès rapide (📊 analyse, ⛽ registre carburant, ＋ ajout d'un plein), relevé des coûts
  (carburant, entretiens, réparations, coût au km), derniers remplacements (vidange, filtres) et alertes d'échéance.
- Historique en trois intercalaires (pleins, entretiens, pannes) présenté en **Rolodex** : la fiche la plus récente
  en tête, les bandeaux « date · dépense » des deux suivantes en dessous ; on glisse vers le haut pour remonter
  le temps, vers le bas pour revenir. Toucher une fiche l'ouvre pour la corriger.

### Pleins de carburant
- Saisie : date, kilométrage (avec **rappel du dernier plein**), montant total, volume, **plein complet ou partiel**.
- Station **géolocalisée automatiquement**, nom saisi à la main ou pré-rempli si une station connue est à moins de 250 m,
  ouverture dans Google Maps.
- À la validation : **distance parcourue** depuis le plein précédent, **prix au litre** et consommation.
- Registre des achats : date, montant payé, prix à la pompe (€/L), consommation (L/100 km).
- Consommation calculée par la méthode **plein à plein** (les pleins partiels sont cumulés jusqu'au plein complet suivant).
  Les interruptions d'historique (pleins non saisis) sont détectées et exclues des calculs.

### Entretiens
- Date, kilométrage, opérations : vidange, filtres à **huile / air / habitacle / gazole / essence**, freins, courroie, pneus…
- Garage, coût, prochaine échéance (kilométrage ou date) avec alertes « bientôt » / « en retard ».

### Pannes et réparations
- Symptômes, diagnostic ou code défaut, travaux effectués, garage, main-d'œuvre.
- **Pièces changées** : désignation, référence, quantité, prix unitaire — total calculé.
- Statut en cours / réparé.

### Analyse et bilan
- Un véhicule ou **tous**, sur 12 mois, 24 mois, 5 ans ou tout l'historique.
- Bilan : distance, carburant consommé, consommation moyenne, prix moyen du litre, coût carburant au km,
  coût total au km, **distance par litre**, **distance par euro**, dépenses, **bilan CO₂** (total et g/km).
- Comparaison entre véhicules.
- Graphiques mensuels (dépenses, kilomètres, consommation, prix du carburant, CO₂) ou vue en liste.

### Correction des saisies
- Toute saisie (plein, entretien, panne) se **corrige ou se supprime** en touchant sa ligne (« ✎ Modifier »).
- Juste après un plein, le bouton **Corriger cette saisie** rouvre ce qui vient d'être enregistré.

### Import et export CSV
- **Import** d'un historique existant, avec aperçu par véhicule, association à un véhicule existant ou création,
  et doublons ignorés (réimporter un fichier plus récent n'ajoute que les nouvelles lignes).
- **Export** par véhicule ou pour tous : historique complet (réimportable) et bilan mensuel,
  partagés via le menu Android (Drive, e-mail, Fichiers…).

Format reconnu (séparateur `;`, `,` ou tabulation ; dates `jj/mm/aaaa` ou `aaaa-mm-jj` ; virgule décimale acceptée) :

```csv
Date;Véhicule;Rubrique;Dépense;Prix;Volume (L);Kilométrage précédent (km);Kilométrage (km);Kilométrage parcouru (km);Plein partiel;Commentaire
14/03/2025;Ma voiture;Carburant;62,40;1,789;34,88;45210;45890;680;;
```

Les colonnes sont reconnues par leur nom ; l'ordre n'a pas d'importance. Si l'un des trois montants
(dépense, prix, volume) manque, il est déduit des deux autres.

## Installation

### Prérequis
- [Node.js](https://nodejs.org/) 20 ou plus récent
- Un téléphone Android avec **[Expo Go](https://play.google.com/store/apps/details?id=host.exp.exponent)** compatible SDK 58,
  ou un émulateur Android (Android Studio)

### Lancer en développement

```bash
git clone git@github.com:axisdo111-cmd/Carnet-Entretien.git
cd Carnet-Entretien
npm install
npx expo start
```

Scannez le QR code avec Expo Go (PC et téléphone sur le même Wi-Fi ; sinon `npx expo start --tunnel`).
Dans Expo Go, l'icône affichée est celle d'Expo : le logo de l'application n'apparaît que dans un APK.

### Construire un APK installable

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

Profils (`eas.json`) : `development` et `preview` produisent un APK, `production` un App Bundle pour le Play Store.
Chaque profil écoute le canal EAS Update du même nom.

### Mettre à jour sans réinstaller (EAS Update)

Une modification qui ne touche que le code JavaScript / TypeScript (écrans, calculs, migrations SQLite…)
se publie à distance, sans nouvel APK :

```bash
npx eas-cli@latest update --channel preview --environment preview --message "Description de la correction"
```

L'application télécharge la mise à jour au lancement et l'applique au lancement suivant
(fermer puis rouvrir l'app deux fois).

La version d'exécution suit la politique `fingerprint` : elle est calculée à partir de la partie native.
Ajouter un module natif, modifier un plugin ou la configuration `app.json` change cette empreinte :
il faut alors reconstruire un APK, et les mises à jour publiées ne visent que les APK compatibles.

## Structure du projet

Un dossier par rôle, un fichier par thème. Chaque fichier commence par un commentaire qui dit
à quoi il sert, et chaque fonction ou composant est documenté (rôle, paramètres, valeur renvoyée).

```
src/
├── app/                      écrans (Expo Router : un fichier = une route)
│   ├── _layout.tsx             polices, thème, base de données, pile d'écrans
│   ├── index.tsx               accueil : liste des véhicules
│   ├── vehicle/[id].tsx        fiche véhicule
│   ├── vehicle-form.tsx        création / modification d'un véhicule
│   ├── fuel-list.tsx           registre des achats de carburant
│   ├── fuel-form.tsx           saisie / correction d'un plein
│   ├── maintenance-form.tsx    saisie / correction d'un entretien
│   ├── repair-form.tsx         saisie / correction d'une panne
│   ├── analysis.tsx            analyse, graphiques et export
│   └── import.tsx              import d'un historique CSV
├── components/
│   ├── ui/                     bibliothèque « carnet papier »
│   │   ├── paper.tsx             page, fiche, écran de formulaire, chargement
│   │   ├── text.tsx              textes, titres, lignes de registre, états vides
│   │   ├── buttons.tsx           tampons encreurs (texte, pictogramme, ajout flottant)
│   │   ├── fields.tsx            champs de saisie, date, options
│   │   ├── decor.tsx             tampons, photo scotchée
│   │   ├── rolodex.tsx           pile de fiches feuilletée d'un geste (historique)
│   │   └── icons.tsx             pictogrammes SVG
│   ├── vehicle/                accueil et fiche véhicule (carte, fiches et bandeaux d'historique, intercalaires)
│   ├── fuel/                   formulaire de plein (rappel, complet/partiel, station, récapitulatif)
│   └── analysis/               bilan, comparaison, graphique mensuel, liste des mois
├── db/                       base SQLite locale
│   ├── schema.ts               tables et migrations versionnées
│   ├── core.ts                 écriture générique
│   ├── vehicles.ts · fuel.ts · maintenance.ts · repairs.ts   une table par fichier
│   ├── import.ts · analysis.ts                               import CSV, données d'analyse
│   └── index.ts                point d'entrée (`@/db`)
├── hooks/                    rechargement des données à l'affichage d'un écran
├── lib/                      logique sans interface (testable avec Node)
│   ├── types.ts · constants.ts · format.ts
│   ├── stats.ts                consommation plein à plein, trous d'historique
│   ├── due-alerts.ts           échéances d'entretien
│   ├── analytics.ts            agrégats mensuels, bilan, CO₂, exports CSV
│   ├── csv-import.ts           lecture des fichiers CSV
│   └── geo.ts · location.ts · photo.ts · files.ts · share.ts
└── constants/theme.ts        couleurs, polices, espacements
assets/                       icônes, écran de démarrage, textures papier
scripts/generate-icons.py     génère icône et écran de démarrage depuis un logo carré
```

## Personnalisation

- **Logo** : remplacez l'image puis régénérez les icônes :
  `python3 scripts/generate-icons.py "docs/Carnet-d'entretien.jpeg"` (nécessite Pillow).
- **Facteurs CO₂** : `CO2_FACTORS` dans `src/lib/analytics.ts`, en kg de CO₂ par litre (ou par kWh) :

  | Carburant | kg CO₂ / unité |
  |---|---|
  | Gazole / B7 | 2,65 / L |
  | SP98 / E5 | 2,31 / L |
  | SP95 / E10, Hybride (essence) | 2,24 / L |
  | Superéthanol / E85 | 1,61 / L |
  | GPL | 1,66 / L |
  | Électrique | 0,06 / kWh |

  Ce sont des valeurs indicatives de combustion : le bilan est une estimation, pas une mesure.

## Technologies

Expo SDK 58 · React Native 0.88 · React 19 · TypeScript · Expo Router · expo-sqlite · expo-location ·
expo-image-picker · expo-file-system · expo-sharing · react-native-svg · polices Google Fonts
(IM Fell English, Special Elite, Kalam).

## Vérifications

```bash
npx tsc --noEmit     # types
npx expo lint        # lint
npx expo-doctor      # dépendances et configuration
```

## Licence

Distribué sous licence [MIT](LICENSE) — © 2026 moncv.net.
