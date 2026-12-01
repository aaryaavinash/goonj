# MelodyX Synchronized Lyrics Engine

## Overview

MelodyX implements a multi-provider, format-normalized lyrics resolution and synchronization pipeline inspired by modern lyrics engines (Spicetify Lyrics Plus, Spicy Lyrics, BetterLyrics, Echo Music, BitChord, and LiriQo).

## Architecture

1. **Client Playback & Sync (`src/hooks/useLyricsSync.ts`, `src/pages/NowPlaying.tsx`)**:
   - Reads high-resolution playback time directly from MelodyX's single existing `HTMLAudioElement` via `PlayerContext.getExactTimeSec()`.
   - Never creates a secondary `<audio>` element or restarts audio when entering/exiting `/now-playing` or switching modes.
   - Applies per-track millisecond sync offsets persisted in browser IndexedDB (`MelodyXBrowserDB.lyricsOffsets`).

2. **Backend Orchestrator (`server/lyrics/LyricsOrchestrator.ts`)**:
   - Normalizes track lookup metadata (`trackId`, `title`, `artist`, `album`, `durationSec`, `isrc`, `language`).
   - Checks SQLite `lyrics_cache` before querying upstream providers.
   - Deduplicates concurrent in-flight lookups for identical keys.
   - Queries enabled providers under concurrency limits (`ConcurrencySemaphore` max 2 upstream requests) and SSRF host allowlist enforcement (`server/lyrics/http.ts`).
   - Scores every returned candidate using `scoreLyricsCandidate` (`server/lyrics/matcher.ts`) and selects the highest-ranked valid match (`word-ttml` / `word-richsync` > `enhanced-lrc` > `lrc` > `plain`).
   - Exposes alternative matched candidates so users can switch providers or languages live.

3. **Security & Compliance**:
   - All optional provider keys (`GENIUS_ACCESS_TOKEN`, `YOULYPLUS_API_URL`, `LIRIQUO_API_URL`, `PAXSENIX_API_URL`) stay strictly server-side in `process.env`.
   - Outbound requests enforce HTTPS, reject private/loopback/link-local IPs, and disable HTTP redirects (`redirect: 'manual'`).
   - Copy/export actions are restricted to providers with `canCopy: true`.
   - Unsynchronized plain lyrics never have artificial timestamps generated.
