# Known Limitations

1. **Apple iTunes Preview Limit (30s)**: Tracks sourced from Apple's official iTunes Search API play 30-second AAC previews rather than full-length songs. MelodyX labels these tracks with a `30s Preview` badge and falls back cleanly without bypassing licensing restrictions.
2. **Jamendo Optional Configuration**: Jamendo requires a `JAMENDO_CLIENT_ID` on the server. When unset, Jamendo returns no tracks and reports `Unconfigured` in `/api/providers` and Settings.
3. **MusicBrainz Strict Rate Limiting**: MusicBrainz limits unauthenticated/burst traffic aggressively and may occasionally return HTTP `503`. `MusicBrainzProvider` throttles calls to ~1 req/s and caches responses in SQLite, gracefully falling back to empty results when throttled.
4. **Audio Output Device Routing (`setSinkId`)**: Selecting an external speaker/headphone output device in the bottom player relies on `HTMLAudioElement.setSinkId` and `navigator.mediaDevices.enumerateDevices()`, which are supported in Chromium-based desktop browsers over HTTPS/localhost and hidden automatically where unsupported (e.g., Firefox/iOS Safari).
5. **Sequential Playback Without Audio Crossfade**: Because playback uses a single `HTMLAudioElement` (`AudioEngine`), tracks play sequentially without overlapping crossfade transitions.
6. **Local-Only User Library**: Liked songs, playlists, and listening history are stored in IndexedDB per browser profile. Clearing site data removes local playlists unless backed up externally.
7. **Unofficial InnerTube Adapter Disabled**: `YouTubeMusicProvider` is disabled by default (`ENABLE_UNOFFICIAL_INNERTUBE=false`) and is not relied upon for core streaming.
