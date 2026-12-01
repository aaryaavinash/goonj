# Local Browser Storage

MelodyX requires zero registration or server-side user accounts. All personal library data lives inside your browser.

## 1. IndexedDB (`MelodyXBrowserDB` via Dexie)

Managed through `src/database/repositories/libraryRepository.ts`:

- **Liked Songs (`likedSongs`)**: Stores liked track snapshots sorted reverse-chronologically by `likedAt`.
- **Custom Playlists (`playlists`)**: Full client-side CRUD — create playlists, edit name/description, add or remove tracks, reorder tracks up/down, and delete playlists.
- **Listening History (`recentlyPlayed`)**: Records played tracks automatically when playback starts, capped at the most recent 150 entries.
- **Search History (`searchHistory`)**: Stores recent queries (case-insensitively deduplicated) for one-click recall on `/search`.
- **Queue State (`queueState`)**: Saves the active queue, current index, playback position, shuffle toggle, and repeat mode every ~5 seconds so refreshing the browser restores your session.
- **Metadata Cache (`metadataCache`)**: Optional client-side metadata store clearable from `Settings`.

## 2. `localStorage` (`melodyx_preferences_v1`)

Stores lightweight synchronous preferences so theme and initial volume apply immediately on boot:

- `theme`: `'dark' | 'light' | 'system'` (default: `'dark'`)
- `autoplay`: `boolean` (default: `true`)
- `defaultVolume`: `number` (`0..1`, default: `0.8`)
- `shuffle`: `boolean` (default: `false`)
- `repeat`: `'off' | 'all' | 'one'` (default: `'all'`)
- `crossfadeSec`: `number` (default: `0`)

All browser data can be selectively wiped from **Settings -> Local Data & Caching**.
