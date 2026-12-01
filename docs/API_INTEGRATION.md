# Backend API Integration

All client data fetches go through `src/services/music/musicApi.ts` to the Express backend (`/api/*`), keeping API keys, upstream retries, rate limits, and SQLite caching strictly on the server.

## Endpoints

| Method & Path | Description |
| --- | --- |
| `GET /api/health` | Returns `{ ok, cache, providers }` health and SQLite entry count. |
| `GET /api/providers` | Returns live `ProviderStatus[]` for all adapters. |
| `GET /api/home` | Returns trending tracks, popular playlists, popular artists, new releases, and provider statuses. |
| `GET /api/trending?genre=&time=week\|month\|allTime` | Returns filtered trending tracks, playlists, artists, and albums. |
| `GET /api/search?q=&category=all\|songs\|artists\|albums\|playlists` | Queries enabled providers in parallel and returns normalized `SearchResults` plus any `providerWarnings`. |
| `GET /api/genres/:slug` | Loads tracks and albums for a configured `EXPLORE_GENRES` slug. |
| `GET /api/artists/:provider/:id` | Loads artist profile, top tracks, and albums. |
| `GET /api/albums/:provider/:id` | Loads album details and tracklist. |
| `GET /api/playlists/:provider/:id` | Loads curated provider playlist details and tracks. |
| `GET /api/tracks/:provider/:id` | Loads normalized metadata for a single track. |
| `GET /api/lyrics?track=&artist=` | Fetches synced/plain lyrics from LRCLIB. |
| `GET /api/stream/audius/:id` | Validates Audius track ID (`^[a-zA-Z0-9_-]{2,32}$`) and responds with a `302` redirect to the resolved stream URL. |
| `POST /api/cache/clear` | Clears all rows in the server SQLite `api_cache` table. |

## Security Safeguards

- Upstream IDs are validated before constructing external requests (strict alphanumeric regex for Audius IDs, numeric regex for Apple/iTunes IDs, slug sanitization for genres).
- Optional API credentials (`AUDIUS_API_KEY`, `JAMENDO_CLIENT_ID`) are read exclusively from `process.env` on the server and are never exposed to client bundles.
- All SQLite statements in `server/db.ts` use prepared parameterized queries (`db.prepare(...)`).
