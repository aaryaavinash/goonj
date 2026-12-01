# MelodyX — 100% Free Music Streaming Web Application

MelodyX is a free, ad-free, open music streaming web application built with React, TypeScript, Tailwind CSS v4, Express, SQLite (`node:sqlite`), and IndexedDB (`dexie`). There are no user accounts, subscriptions, paywalls, or advertisements.

## Core Principles

- **100% Free & Open**: Zero login screens, zero ads, zero artificial playback limits.
- **Real Audio & Metadata**: Powered by Audius (full-length independent audio streams), Apple iTunes Search (metadata + official 30-second AAC previews), optional Jamendo Creative Commons tracks, and MusicBrainz + Cover Art Archive metadata.
- **Cinematic Full-Screen Lyrics Engine**: 60 FPS word-by-word (`TTML`, `LRCLIB RichSync`, `Enhanced LRC`), line-by-line (`LRC`), and plain lyrics across **Cinematic**, **Karaoke**, and **Minimal** modes powered by BetterLyrics, LRCLIB, KuGou, and optional self-hosted providers.
- **Adaptive Ambient Light System**: Artwork color extraction, Web Audio `AnalyserNode` reactivity (bass/mid/treble), **Artwork**, **Reactive**, **Minimal**, and **Cinematic** lighting modes, and `High` / `Balanced` / `Battery Saver` performance presets across the app, bottom player, and fullscreen lyrics view.
- **Persistent Multi-Page Playback**: Audio runs inside a global `AudioEngine` and `PlayerContext` so music continues uninterrupted while opening fullscreen lyrics or browsing across routes.
- **Privacy-First Local Library**: Liked songs, custom playlists, listening history, search history, queue state, per-track lyrics sync offsets, and user preferences are persisted locally in the browser via IndexedDB and `localStorage`.
- **Fast Caching Proxy**: An Express backend (`server.ts`) deduplicates concurrent upstream requests and caches normalized responses in SQLite (`data/music_cache.sqlite`).

## Quick Start

```bash
npm install
npm run dev
```

The Express + Vite development server starts on `http://localhost:3000`.

### Production Build & Start

```bash
npm run build
npm run start
```

### Optional Environment Variables

Copy `.env.example` to `.env` if you want to customize server-side keys:

- `AUDIUS_API_KEY` (optional): App identifier/key for Audius API requests.
- `JAMENDO_CLIENT_ID` (optional): Enables Jamendo Creative Commons track & album search.
- `MUSICBRAINZ_USER_AGENT` (optional): Custom User-Agent string for MusicBrainz API compliance.
- `ENABLE_UNOFFICIAL_INNERTUBE` (`false` by default): Explicitly toggles the isolated `YouTubeMusicProvider` adapter.
- `GENIUS_ACCESS_TOKEN` (optional): Enables Genius song metadata and verified context links (kept strictly server-side).
- `YOULYPLUS_API_URL`, `LIRIQUO_API_URL`, `PAXSENIX_API_URL` (optional): Public HTTPS endpoints for self-hosted lyrics gateways.

### Known Lyrics Limitations & Attribution

- Word-level syllable sync is displayed only when supplied natively by BetterLyrics (`word-ttml`), LRCLIB RichSync (`word-richsync`), or Enhanced LRC (`enhanced-lrc`). Plain lyrics never have artificial timestamps generated.
- SimpMusic (`403` client-restricted) and Unison (no public REST endpoint) are honestly marked disabled in the provider status dashboard (`Settings`).
- Read-only TTML/gateway providers disallow bulk copying (`canCopy: false`) while preserving clear source attribution.

## Documentation Index

Detailed engineering documentation lives in `/docs`:

- [Architecture](docs/ARCHITECTURE.md)
- [UI Design System](docs/UI_DESIGN.md)
- [Music Providers](docs/MUSIC_PROVIDERS.md)
- [API Integration](docs/API_INTEGRATION.md)
- [Database Schemas](docs/DATABASE.md)
- [Caching Strategy](docs/CACHING.md)
- [Audio Player Engine](docs/AUDIO_PLAYER.md)
- [Local Browser Storage](docs/LOCAL_STORAGE.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Testing & Verification](docs/TESTING.md)
- [Known Limitations](docs/KNOWN_LIMITATIONS.md)
- [Lyrics Engine Architecture](docs/LYRICS_ENGINE.md)
- [Lyrics Providers & Matching](docs/LYRICS_PROVIDERS.md)
- [Lyrics Formats & Parsers](docs/LYRICS_FORMATS.md)
- [Lyrics Synchronization](docs/LYRICS_SYNCHRONIZATION.md)
- [Fullscreen Lyrics Player](docs/FULLSCREEN_PLAYER.md)
- [Lyrics Caching & Storage](docs/LYRICS_CACHE.md)
- [Lyrics Backend API](docs/LYRICS_API.md)
- [Ambient Light System](docs/AMBIENT_LIGHT.md)
- [Ambient Light Architecture](docs/AMBIENT_LIGHT_ARCHITECTURE.md)
- [Ambient Light Settings](docs/AMBIENT_LIGHT_SETTINGS.md)
- [Ambient Light Performance](docs/AMBIENT_LIGHT_PERFORMANCE.md)
- [Ambient Light Troubleshooting](docs/AMBIENT_LIGHT_TROUBLESHOOTING.md)
