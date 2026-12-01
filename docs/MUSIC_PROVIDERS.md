# Music Providers

MelodyX combines multiple open and official APIs behind a unified normalization layer (`server/MusicService.ts`) and explicitly surfaces stream capabilities on every track (`full`, `preview-30s`, `metadata-only`, or `unsupported`).

## Provider Overview

### 1. Audius (`server/providers/AudiusProvider.ts`)
- **Capabilities**: Full-length audio streaming, trending tracks & playlists, track/user/playlist search, artist/album/playlist details.
- **Authentication**: Public discovery API (optional `AUDIUS_API_KEY` supported server-side).
- **Streaming**: Resolves `/v1/tracks/:id/stream` redirects server-side via `/api/stream/audius/:id` so HTML5 `<audio>` streams directly from Audius content nodes.

### 2. Apple iTunes Search (`server/providers/AppleSearchProvider.ts`)
- **Capabilities**: Broad global catalog search (songs, artists, albums), high-resolution artwork (`600x600`), artist/album lookup, official 30-second AAC previews.
- **Authentication**: None required.
- **Limitations**: Audio playback is limited to 30-second previews (`isPreviewOnly: true`). Clearly labeled in track rows and the player.

### 3. Jamendo (`server/providers/JamendoProvider.ts`)
- **Capabilities**: Independent Creative Commons full-length streams and albums.
- **Authentication**: Requires `JAMENDO_CLIENT_ID` in the server environment.
- **Behavior when unconfigured**: Reports `Unconfigured` in `/api/providers` and returns empty arrays without errors.

### 4. MusicBrainz & Cover Art Archive (`server/providers/MusicBrainzProvider.ts`)
- **Capabilities**: Encyclopedic artist and release metadata plus album cover lookups.
- **Rate Limiting**: Enforces a minimum 1.1-second spacing between upstream requests with a compliant `User-Agent` (`MUSICBRAINZ_USER_AGENT`) and long-lived SQLite caching.

### 5. LRCLIB (`server/providers/LrclibProvider.ts`)
- **Capabilities**: Synced LRC (`[mm:ss.xx]`) and plain-text lyrics lookups used in `/now-playing`.

### 6. Unofficial YouTube Music Adapter (`server/providers/YouTubeMusicProvider.ts`)
- **Status**: Disabled by default (`ENABLE_UNOFFICIAL_INNERTUBE=false`). Isolated behind a feature flag because unofficial InnerTube scraping is unsupported and subject to upstream changes.
