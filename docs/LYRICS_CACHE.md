# Lyrics Caching & Persistence Strategy

## Server-Side SQLite Cache (`server/db.ts`)

Lyrics resolutions are cached in `data/music_cache.sqlite` inside two tables using prepared statements:

1. **`lyrics_cache`**:
   - Columns: `cache_key` (PK), `track_id`, `provider`, `format`, `language`, `confidence`, `payload`, `fetched_at`, `expires_at`.
   - Indexed on `track_id` and `expires_at`.
   - **TTL Policy**:
     - Matched lyrics hits: **12 hours** (`12 * 60 * 60 * 1000` ms).
     - Clean misses (`lyrics: null` where providers returned 404/no match): **5 minutes**.
     - Upstream failures (all providers errored or rate-limited with 429): **never cached** so transient outages recover immediately.
2. **`lyrics_reports`**:
   - Stores user feedback submissions (`track_key`, `track_id`, `provider`, `reason`, `details`, `created_at`) and automatically invalidates cached entries for `track_id`.

## Concurrent Request Deduplication

`LyricsOrchestrator` maintains an in-memory `inFlight` promise map keyed by normalized lookup key + provider/candidate filter so simultaneous requests for the same track share one upstream round-trip.

## Client-Side Persistence (`IndexedDB` & `localStorage`)

- **React Query** caches fetched lyrics per track/candidate for 30 minutes (`staleTime`).
- **Dexie IndexedDB (`MelodyXBrowserDB.lyricsOffsets`)** stores per-track millisecond sync offsets (`trackId`, `offsetMs`, `updatedAt`) so user timing adjustments persist across sessions.
- **Preferences (`localStorage`)** store `lyricsMode`, `lyricsFontSize`, `lyricsAlignment`, `showTranslation`, and `showRomanization`.
