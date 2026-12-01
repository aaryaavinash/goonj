# Audio Player Engine

MelodyX runs a single persistent `AudioEngine` (`src/services/player/AudioEngine.ts`) inside `PlayerProvider` (`src/services/player/PlayerContext.tsx`) mounted at the application root so playback continues uninterrupted across all route changes.

## Engine Architecture (`AudioEngine`)

- Uses a single `HTMLAudioElement` (`preload = 'metadata'`) with listeners for `timeupdate`, `loadedmetadata`, `waiting`, `canplay`, `playing`, `pause`, `ended`, and `error`.
- Translates native `MediaError` codes (`MEDIA_ERR_NETWORK`, `MEDIA_ERR_SRC_NOT_SUPPORTED`, `MEDIA_ERR_DECODE`) and `DOMException` autoplay/abort errors into clear user-facing alerts.
- Supports `setOutputDevice(sinkId)` via `HTMLAudioElement.setSinkId` when exposed by the browser (`supportsOutputSelection()`).

## Queue, Persistence & Resilience (`PlayerContext`)

- **Queue Operations**: `playTrack`, `playList`, `addToQueue`, `playNextInQueue`, `removeFromQueue`, `reorderQueue`, `clearQueue`.
- **Playback Modes**: Shuffle toggle, Repeat (`off` -> `all` -> `one`), autoplay next track, volume & mute.
- **Session Restoration**: Saves queue state and playback timestamp to IndexedDB (`queueState`) and restores it via `loadOnly()` on app reload without unexpected autoplay.
- **Audius Stream URL Refresh**: If an Audius stream URL expires or errors during playback, `PlayerContext` retries once with `/api/stream/audius/:id?r=<timestamp>` to fetch a fresh signed content-node redirect.
- **Global Shortcuts (`src/App.tsx`)**: `Space` (play/pause), `ArrowLeft`/`ArrowRight` (seek -/+ 10s), `M` (mute), automatically ignored when focus is inside text inputs or selects.
