# Database Schemas

MelodyX uses two complementary databases: a server-side SQLite cache (`node:sqlite`) for fast catalog metadata responses and a browser-side IndexedDB database (`dexie`) for personal user library data.

## 1. Server SQLite (`server/db.ts`)

Stored on disk at `data/music_cache.sqlite` (falling back to `:memory:` if disk write access is restricted), with WAL journaling enabled.

- **`api_cache`**
  - `cache_key` (`TEXT PRIMARY KEY`): Namespaced key (e.g., `audius:trending:all:week`).
  - `provider` (`TEXT NOT NULL`): Source provider identifier.
  - `data` (`TEXT NOT NULL`): JSON-serialized normalized response.
  - `expires_at` (`INTEGER NOT NULL`): Unix epoch timestamp in milliseconds (`idx_api_cache_expires` index).
  - `created_at` (`INTEGER NOT NULL`): Creation timestamp.
- **`provider_config`**
  - `provider_id` (`TEXT PRIMARY KEY`), `enabled` (`INTEGER`), `updated_at` (`INTEGER`).
- **`metadata_index`**
  - `id` (`TEXT PRIMARY KEY`), `kind` (`TEXT`), `provider` (`TEXT`), `title` (`TEXT`), `subtitle` (`TEXT`), `payload` (`TEXT`), `updated_at` (`INTEGER`).

## 2. Browser IndexedDB (`src/database/db.ts`)

Database name: `MelodyXBrowserDB` (Dexie v1).

- **`likedSongs`**: `id` (primary key), `track` (full `Track` snapshot), `likedAt`.
- **`playlists`**: `id` (primary key), `name`, `description`, `tracks` (`Track[]`), `createdAt`, `updatedAt`.
- **`recentlyPlayed`**: `++id` (auto-increment), `trackId`, `track`, `playedAt` (pruned to latest 150 records).
- **`searchHistory`**: `++id`, `query`, `searchedAt` (deduplicated case-insensitively on insert).
- **`queueState`**: `id` (`'current'`), `queue`, `currentIndex`, `currentTimeSec`, `repeatMode`, `isShuffled`, `updatedAt`.
- **`metadataCache`**: `key` (primary key), `payload`, `expiresAt`.
