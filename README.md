# Lazy Ice

Interface web de visualisation musicale pour bureau Windows (destinée à être encapsulée dans Electron).

## Vues disponibles (routes par hash)

- **`#/`** *(par défaut)* — **Aperçu bureau** : cadre 16:9 simulant un fond d'écran sombre qui suit `settings.mode` (`glass` ou `mini`). La barre de test inclut le sélecteur `Mode`, `Lecture/Pause`, `Suivant`, `Spotify connecté / déconnecté`, `Simuler une erreur`, `Réglages`, la bascule `Moteur réel / Démo` et le voyant de connexion.
- **`#/main`** — **Lecteur en verre** *(vue principale, mode `glass`)* : grande fenêtre en verre dépoli (`~1000×640 px`, min `760×480 px`, coins `28 px`) avec fond d'ambiance flouté dérivant lentement, barre de progression **toujours interactive (seek)**, recherche Spotify (`Ctrl+K`), cover flow 3D (albums de l'artiste ou historique à gauche, file d'attente à droite), commandes clavier (`Espace`, `Ctrl+←`, `Ctrl+→`), lecture aléatoire / répétition / favori / volume, notifications glass et panneau latéral (**Paroles**, **File d'attente**, **Playlists**, **Récents**).
- **`#/halo`** — **Halo** : canevas plein écran affichant un halo lumineux le long des 4 bords aux couleurs de la pochette.
- **`#/player`** — **Mini-lecteur** *(mode `mini`)* : carte flottante en verre dépoli (`380×112 px`).
- **`#/lyrics`** — **Paroles bureau** *(mode `mini`)* : pile de 3 lignes animée (indicateur `• • •` sur les pauses > 4 s, défilement doux si `synced: false`).
- **`#/settings`** — **Réglages** : panneau en verre dépoli (`360×520 px`) incluant la section **Spotify** (connexion, guide Client ID, avatar, déconnexion), **Affichage**, **Halo** et les options du mode mini-lecteur.

## Intégration Spotify Premium (via le moteur)

Le moteur local (`ws://127.0.0.1:47800`) gère entièrement l'authentification OAuth et les jetons Spotify. L'interface ne reçoit **aucun token** et n'appelle jamais l'API Spotify directement (seules les images CDN `https://i.scdn.co/...` sont chargées en `<img src>`).

Lorsque Spotify est déconnecté, tout continue de fonctionner normalement via la session média Windows (y compris la barre de recherche temporelle `seek`). Les fonctionnalités Premium affichent simplement l'invitation « Connecte Spotify dans les réglages ».

### Messages reçus (moteur → UI)

- `spotifyAuth`: `{ connected, user, userImage, premium, configured, redirectUri, error }`
- `playback`: `{ shuffle, repeat: "off" | "track" | "context", liked, uri, contextUri }`
- `queue`: `{ items: Item[], current: Item | null }`
- `artistAlbums`: `{ artist, artistId, albums: Album[] }` (max 10)
- `searchResults`: `{ requestId, query, tracks, albums, artists, playlists, bestMatch }`
- `playlists`: `{ requestId, items: Playlist[] }`
- `tracks`: `{ requestId, uri, title, subtitle, cover, items, total, offset, hasMore }`
- `spotifyDone`: `{ action, requestId }`
- `error`: `{ message, code, action, requestId }` (affiché dans un toast glass 4 s ; `no_device` ajoute l'indice « Ouvre l'app Spotify sur ton PC »)

### Messages envoyés (UI → moteur)

- `{"type":"spotify","action":"login","clientId":"..."}` / `"logout"` / `"status"`
- `{"type":"search","requestId":"...","query":"..."}` (debounce 300 ms, min 2 caractères)
- `{"type":"getPlaylists","requestId":"..."}`
- `{"type":"getTracks","requestId":"...","uri":"...","offset":0}`
- `{"type":"getQueue"}` et `{"type":"getArtistAlbums","artistId":"..."}`
- `{"type":"command","action":"playUri","uri":"...","contextUri":"..."}`
- `{"type":"command","action":"addToQueue","uri":"spotify:track:..."}`
- `{"type":"command","action":"seek","positionMs":61000}` *(fonctionne aussi sans Spotify)*
- `{"type":"command","action":"shuffle","value":true}`
- `{"type":"command","action":"repeat","value":"off"|"track"|"context"}`
- `{"type":"command","action":"like","value":true,"uri":"..."}`
- `{"type":"command","action":"volume","value":0-100}`

*(Les messages historiques `track`, `state`, `palette`, `beat`, `lyrics`, `idle`, `settings` et les commandes `play`/`pause`/`toggle`/`next`/`previous` restent strictement inchangés.)*

### Clés `localStorage`

- `lazyice.settings` : préférences partagées entre fenêtres (`mode`, `glass`, `halo`, `player`, `lyrics`).
- `lazyice.spotifyClientId` : Client ID saisi par l'utilisateur dans les réglages.

## Pont optionnel `window.lazyIce`

```ts
type LazyIceBridge = {
  settingsChanged?: (settings: Settings) => void;
  openSettings?: () => void;
  minimize?: () => void;
  close?: () => void;
};
```

## Développement et compilation

```bash
npm install
npm run dev
npm run build
```

Les fichiers compilés dans `dist/` utilisent des chemins relatifs (`base: "./"`) pour être chargés directement depuis le disque par Electron.
