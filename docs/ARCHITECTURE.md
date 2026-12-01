# Architecture Overview

MelodyX is structured as a full-stack TypeScript application served on a single port (`3000`) by Express (`server.ts`). In development, Vite runs in middleware mode inside Express; in production, Express serves the compiled `dist/` bundle alongside `/api/*` endpoints.

## High-Level Layers

1. **Presentation & Routing (`src/App.tsx`, `src/pages/*`, `src/components/*`)**
   - Uses `react-router-dom` with 18 dedicated views (`Home`, `Search`, `Explore`, `Trending`, `Artists`, `ArtistDetails`, `Albums`, `AlbumDetails`, `Genres`, `GenreDetails`, `LikedSongs`, `Playlists`, `PlaylistDetails`, `RecentlyPlayed`, `Queue`, `NowPlaying`, `Settings`, `About`).
   - Persistent layout shell keeps `Sidebar`, `Topbar`, `BottomPlayer`, and `MobileNavigation` mounted while routes swap inside `<main>`.
   - `@tanstack/react-query` manages client-side query caching, loading states, retries, and `AbortSignal` cancellation.

2. **Client Audio & Local Persistence (`src/services/player/*`, `src/database/*`)**
   - `AudioEngine` wraps a single HTML5 `HTMLAudioElement` instance and exposes play, pause, seek, volume, mute, output device selection (`setSinkId`), and event callbacks.
   - `PlayerContext` coordinates queue state, shuffle/repeat logic, Audios stream URL refresh on expiry, keyboard shortcuts, and automatic logging to IndexedDB (`MelodyXBrowserDB` via Dexie).

3. **Backend Aggregation & Caching (`server.ts`, `server/MusicService.ts`, `server/db.ts`)**
   - Normalizes heterogeneous upstream provider payloads into unified `Track`, `Artist`, `Album`, `Playlist`, and `LyricsData` models defined in `src/types/music.ts`.
   - Uses Node's built-in `node:sqlite` (`DatabaseSync`) for persistent TTL metadata caching and an in-memory `inFlight` map to deduplicate simultaneous identical queries.

4. **Modular Provider Adapters (`server/providers/*`)**
   - `AudiusProvider.ts` — full-length streams, trending charts, playlists, artists, albums, stream redirect resolution.
   - `AppleSearchProvider.ts` — global catalog search, artist/album lookup, 30-second AAC previews.
   - `JamendoProvider.ts` — Creative Commons catalog search when `JAMENDO_CLIENT_ID` is configured.
   - `MusicBrainzProvider.ts` — rate-limited artist/release metadata + Cover Art Archive artwork.
   - `LrclibProvider.ts` — synced LRC and plain lyrics retrieval.
   - `YouTubeMusicProvider.ts` — isolated optional adapter disabled unless `ENABLE_UNOFFICIAL_INNERTUBE=true`.
