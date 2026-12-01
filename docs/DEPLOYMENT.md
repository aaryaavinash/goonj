# Deployment Guide

MelodyX runs as a single Node.js + Express process serving both the API (`/api/*`) and the React SPA frontend on port `3000` (or `process.env.PORT`).

## Requirements

- **Node.js `>= 22.x`** (required for the built-in `node:sqlite` `DatabaseSync` module — no native C++ compilation step needed).
- Outbound HTTPS access from the server host to `api.audius.co`, `itunes.apple.com`, `lrclib.net`, and optionally `api.jamendo.com` / `musicbrainz.org`.

## Environment Variables

Configure via `.env` or host environment variables:

```env
PORT=3000
NODE_ENV=production
AUDIUS_API_KEY=
JAMENDO_CLIENT_ID=
MUSICBRAINZ_USER_AGENT="MelodyX/1.0 (https://melodyx.local)"
ENABLE_UNOFFICIAL_INNERTUBE=false
```

## Build & Run Commands

```bash
# 1. Install dependencies
npm install

# 2. Type-check and build the Vite frontend into dist/
npm run lint
npm run build

# 3. Start the production Express server
npm run start
```

## Persistence Notes

- The SQLite cache file is created at `data/music_cache.sqlite` relative to the working directory. Ensure the runtime directory is writable, or it will safely fall back to `:memory:`.
- `GET /api/health` can be used as a readiness/liveness probe; it returns HTTP `200` with `{ ok: true, cache, providers }`.
