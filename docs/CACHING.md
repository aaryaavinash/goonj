# Caching Strategy

MelodyX implements a multi-tier caching pipeline to keep search and browsing responsive while respecting upstream provider rate limits.

## Tier 1: Client Query Cache (`@tanstack/react-query`)

- Home feed queries (`['home-feed']`) and genre/detail queries use a 4–30 minute `staleTime` depending on data volatility (e.g., 4 minutes for home/trending feeds, 30 minutes for lyrics).
- `refetchOnWindowFocus` is disabled globally in `App.tsx` to avoid redundant network chatter.
- `AbortSignal` is wired through every `musicApi.ts` call so rapid typing in the Search bar cancels superseded in-flight requests cleanly.

## Tier 2: Server In-Flight Deduplication (`inFlight` Map)

- `withCacheAndDedup(cacheKey, provider, ttlMs, fetcher)` in `server/db.ts` checks if an identical `cacheKey` is already fetching upstream. Concurrent callers share the single pending promise rather than triggering duplicate upstream API calls.

## Tier 3: Persistent Server SQLite Cache (`api_cache`)

- Valid JSON responses are stored in `data/music_cache.sqlite` with provider-specific TTLs (typically minutes for trending/search, longer for stable artist/album/lyrics lookups).
- Expired rows are cleaned automatically when `getCacheStats()` runs, and users or developers can wipe all cached server entries on demand via `POST /api/cache/clear` (also exposed in `Settings -> Clear Metadata Caches`).

## Tier 4: Upstream Retry & Backoff

- `fetchJsonWithRetry()` wraps `fetch` with an `AbortController` timeout (default `9000ms`) and exponential backoff retries (`300ms`, `600ms`) on transient HTTP `429` or `5xx` responses.
