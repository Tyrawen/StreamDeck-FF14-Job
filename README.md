# StreamDeck FF14 Job (Static Companion)

Outils Stream Deck pour Final Fantasy XIV : un plugin Dalamud dédié qui expose un serveur WebSocket local (`ws://127.0.0.1:42069/`) et le plugin Elgato Stream Deck associé.

## Contenu

- `dalamud-plugin/` : Plugin Dalamud **Static Companion** (`/staticcompanion`), dédié uniquement au pont WebSocket Stream Deck (changement de job via gearset, état du job actif, ouverture de fenêtres, commandes en jeu).
- `streamdeck-plugin/` : Plugin Stream Deck (`com.staticcompanion.ffxiv.sdPlugin`) avec les actions **Changer de Job**, **Job Actif** et **Ouvrir Fenêtre**, ainsi qu'un profil préconfiguré (`FFXIV Jobs.streamDeckProfile`) créant automatiquement les 7 dossiers de rôles/classes (Tank, Heal, DPS Melee, DPS Range, DPS Caster, Artisan, Récolteur).
- `docs/protocol.md` : Spécification du protocole WebSocket local (`Dalamud ↔ Stream Deck`).
- `repo.json` : Manifeste de dépôt personnalisé Dalamud.

## Installation (sans aucun build)

### 1. Plugin Dalamud
1. Dans Dalamud, ouvre **Paramètres → Expérimental → Dépôts personnalisés de plugins**.
2. Ajoute l'URL :
   ```text
   https://raw.githubusercontent.com/Tyrawen/StreamDeck-FF14-Job/main/repo.json
   ```
3. Installe **Static Companion** depuis l'installateur de plugins Dalamud.
4. Utilise `/staticcompanion` en jeu pour vérifier le statut ou changer le port WebSocket (défaut : `42069`).

### 2. Plugin Stream Deck (1 clic)
1. Télécharge `com.staticcompanion.ffxiv.streamDeckPlugin` depuis la [dernière Release GitHub](https://github.com/Tyrawen/StreamDeck-FF14-Job/releases/latest).
2. **Double-clique** sur le fichier `.streamDeckPlugin` : l'application Elgato Stream Deck installe automatiquement le plugin et propose d'importer le profil **FFXIV Jobs** (avec les 7 dossiers de rôles déjà prêts).
3. *(Optionnel — si le profil ne se crée pas automatiquement sur un autre modèle de Stream Deck)* : télécharge `FFXIV-Jobs.streamDeckProfile` depuis la même Release et importe-le via **Stream Deck → Paramètres → Profils → Importer…** (logiciel Stream Deck `6.5+` requis).

## Build local

### Plugin Dalamud
```powershell
$env:DALAMUD_HOME = "$env:APPDATA\XIVLauncher\addon\Hooks\dev"
cd dalamud-plugin
dotnet build -c Release
```

### Plugin Stream Deck
```powershell
cd streamdeck-plugin
npm ci
npm run build
```
