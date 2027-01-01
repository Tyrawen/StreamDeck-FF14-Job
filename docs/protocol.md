# Protocole WebSocket local (Dalamud ↔ Stream Deck)

Le plugin Dalamud écoute en local uniquement sur :

```text
ws://127.0.0.1:42069/
```

*(Le port est configurable dans la fenêtre de configuration du plugin Dalamud.)*

## Messages : Dalamud → Stream Deck

### `state`
Envoyé à la connexion du client Stream Deck, puis à chaque changement de job / état de connexion.

```json
{
  "type": "state",
  "loggedIn": true,
  "jobId": 19,
  "jobAbbreviation": "PLD",
  "jobName": "Paladin",
  "role": "Tank",
  "characterName": "Alex Example",
  "isMounted": false
}
```

| Champ | Type | Description |
| :--- | :--- | :--- |
| `loggedIn` | `boolean` | `true` si un personnage est connecté en jeu |
| `jobId` | `number` | ID `ClassJob` FF14 (`0` si déconnecté) |
| `jobAbbreviation` | `string` | Abréviation (ex. `PLD`, `WHM`, `SAM`) |
| `jobName` | `string` | Nom du job |
| `role` | `string` | `Tank`, `Healer`, `Melee`, `Ranged`, `Caster`, `Crafter`, `Gatherer`, `Unknown` |
| `characterName` | `string` | Nom du personnage actif |

### `ack`
Réponse optionnelle à une action exécutée par le plugin Dalamud.

```json
{
  "type": "ack",
  "action": "switchJob",
  "ok": true,
  "message": "Switched to PLD"
}
```

---

## Messages : Stream Deck → Dalamud

### `getState`
Demande l'état courant immédiatement.

```json
{ "type": "getState" }
```

### `switchJob`
Change vers un job via le premier *gear set* correspondant (ou exécute un `gearsetIndex` spécifique si fourni).

```json
{ "type": "switchJob", "jobId": 19, "jobAbbreviation": "PLD" }
```

### `openWindow`
Ouvre une fenêtre du jeu sans raccourci clavier (via la commande slash correspondante ou un `MainCommand`).

```json
{ "type": "openWindow", "windowId": "dutyfinder" }
```

IDs supportés par défaut :
- `dutyfinder` → `/dutyfinder` (Outil de mission / Roulettes)
- `character` → `/character` (Personnage)
- `inventory` → `/inventory` (Inventaire)
- `armoury` → `/armoury` (Arsenal)
- `map` → `/map` (Carte)
- `partyfinder` → `/partyfinder` (Recherche d'équipe)
- `journal` → `/journal` (Journal de quêtes)
- `craftinglog` → `/craftinglog` (Carnet d'artisanat)
- `gatheringlog` → `/gatheringlog` (Carnet de récolte)
- `timers` → `/timers` (Échéances)
- `teleport` → `/teleport` (Téléportation)
- `macros` → `/macros` (Macros)
- `friends` → `/friendlist` (Amis)
- `fc` → `/freecompany` (Compagnie libre)
- `retainers` → `/retainerlist` (Servants)

### `sendCommand`
Exécute une commande slash personnalisée dans le jeu.

```json
{ "type": "sendCommand", "command": "/dutyfinder" }
```

### `useMount`
Invoque une monture (ou en descend si déjà monté) via `ActionManager`.

```json
{ "type": "useMount", "mode": "roulette", "mountId": 0 }
```

- `mode` : `"roulette"` (défaut), `"favorites"`, ou `"dismount"`
- `mountId` : optionnel (`> 0` pour invoquer une monture précise par son ID)
