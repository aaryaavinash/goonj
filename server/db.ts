import fs from 'fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS api_cache (
    cache_key TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    data TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_api_cache_expires ON api_cache(expires_at);

  CREATE TABLE IF NOT EXISTS provider_config (
    provider_id TEXT PRIMARY KEY,
    enabled INTEGER NOT NULL DEFAULT 1,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS metadata_index (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    provider TEXT NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT,
    payload TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS lyrics_cache (
    cache_key TEXT PRIMARY KEY,
    track_id TEXT,
    provider TEXT NOT NULL,
    format TEXT NOT NULL,
    language TEXT,
    confidence REAL NOT NULL,
    payload TEXT NOT NULL,
    fetched_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_lyrics_cache_track ON lyrics_cache(track_id);
  CREATE INDEX IF NOT EXISTS idx_lyrics_cache_expires ON lyrics_cache(expires_at);

  CREATE TABLE IF NOT EXISTS lyrics_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    track_key TEXT NOT NULL,
    track_id TEXT,
    provider TEXT NOT NULL,
    reason TEXT NOT NULL,
    details TEXT,
    created_at INTEGER NOT NULL
  );
`;

let db: DatabaseSync;

try {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  db = new DatabaseSync(path.join(DATA_DIR, 'music_cache.sqlite'));
  db.exec(`PRAGMA journal_mode = WAL;\n${SCHEMA_SQL}`);
} catch {
  db = new DatabaseSync(':memory:');
  db.exec(SCHEMA_SQL);
}

const getCacheStmt = db.prepare(
  'SELECT data, expires_at FROM api_cache WHERE cache_key = ?'
);
const setCacheStmt = db.prepare(
  `INSERT INTO api_cache (cache_key, provider, data, expires_at, created_at)
   VALUES (?, ?, ?, ?, ?)
   ON CONFLICT(cache_key) DO UPDATE SET
     data = excluded.data,
     expires_at = excluded.expires_at,
     created_at = excluded.created_at`
);
const deleteExpiredStmt = db.prepare('DELETE FROM api_cache WHERE expires_at < ?');
const clearAllCacheStmt = db.prepare('DELETE FROM api_cache');
const countCacheStmt = db.prepare('SELECT COUNT(*) as total FROM api_cache');

const getLyricsCacheStmt = db.prepare(
  'SELECT payload, expires_at FROM lyrics_cache WHERE cache_key = ?'
);
const getLyricsCacheByTrackIdStmt = db.prepare(
  'SELECT payload, expires_at FROM lyrics_cache WHERE track_id = ? ORDER BY fetched_at DESC LIMIT 1'
);
const setLyricsCacheStmt = db.prepare(
  `INSERT INTO lyrics_cache (cache_key, track_id, provider, format, language, confidence, payload, fetched_at, expires_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
   ON CONFLICT(cache_key) DO UPDATE SET
     track_id = excluded.track_id,
     provider = excluded.provider,
     format = excluded.format,
     language = excluded.language,
     confidence = excluded.confidence,
     payload = excluded.payload,
     fetched_at = excluded.fetched_at,
     expires_at = excluded.expires_at`
);
const deleteLyricsCacheByKeyStmt = db.prepare('DELETE FROM lyrics_cache WHERE cache_key = ?');
const deleteLyricsCacheByTrackIdStmt = db.prepare('DELETE FROM lyrics_cache WHERE track_id = ?');
const deleteExpiredLyricsStmt = db.prepare('DELETE FROM lyrics_cache WHERE expires_at < ?');
const countLyricsCacheStmt = db.prepare('SELECT COUNT(*) as total FROM lyrics_cache');
const clearAllLyricsCacheStmt = db.prepare('DELETE FROM lyrics_cache');
const insertLyricsReportStmt = db.prepare(
  `INSERT INTO lyrics_reports (track_key, track_id, provider, reason, details, created_at)
   VALUES (?, ?, ?, ?, ?, ?)`
);
const countLyricsReportsStmt = db.prepare('SELECT COUNT(*) as total FROM lyrics_reports');

const inFlight = new Map<string, Promise<unknown>>();

export function getCachedValue<T>(key: string): T | null {
  const row = getCacheStmt.get(key) as { data: string; expires_at: number } | undefined;
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    return null;
  }
  try {
    return JSON.parse(row.data) as T;
  } catch {
    return null;
  }
}

export function setCachedValue(
  key: string,
  provider: string,
  value: unknown,
  ttlMs: number
): void {
  const now = Date.now();
  setCacheStmt.run(key, provider, JSON.stringify(value), now + ttlMs, now);
}

export function clearServerCache(): { clearedEntries: number } {
  const before = (countCacheStmt.get() as { total: number }).total;
  const beforeLyrics = (countLyricsCacheStmt.get() as { total: number }).total;
  clearAllCacheStmt.run();
  clearAllLyricsCacheStmt.run();
  return { clearedEntries: before + beforeLyrics };
}

export function getCacheStats(): { entries: number; lyricsEntries: number } {
  const now = Date.now();
  deleteExpiredStmt.run(now);
  deleteExpiredLyricsStmt.run(now);
  const row = countCacheStmt.get() as { total: number };
  const lyricsRow = countLyricsCacheStmt.get() as { total: number };
  return { entries: row.total, lyricsEntries: lyricsRow.total };
}

export function getCachedLyricsRecord<T>(cacheKey: string): T | null {
  const row = getLyricsCacheStmt.get(cacheKey) as
    | { payload: string; expires_at: number }
    | undefined;
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    deleteLyricsCacheByKeyStmt.run(cacheKey);
    return null;
  }
  try {
    return JSON.parse(row.payload) as T;
  } catch {
    return null;
  }
}

export function getCachedLyricsByTrackId<T>(trackId: string): T | null {
  const row = getLyricsCacheByTrackIdStmt.get(trackId) as
    | { payload: string; expires_at: number }
    | undefined;
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    return null;
  }
  try {
    return JSON.parse(row.payload) as T;
  } catch {
    return null;
  }
}

export function setCachedLyricsRecord(params: {
  cacheKey: string;
  trackId?: string;
  provider: string;
  format: string;
  language?: string;
  confidence: number;
  payload: unknown;
  ttlMs: number;
}): void {
  const now = Date.now();
  setLyricsCacheStmt.run(
    params.cacheKey,
    params.trackId ?? null,
    params.provider,
    params.format,
    params.language ?? null,
    params.confidence,
    JSON.stringify(params.payload),
    now,
    now + params.ttlMs
  );
}

export function invalidateCachedLyricsByKey(cacheKey: string): number {
  const result = deleteLyricsCacheByKeyStmt.run(cacheKey);
  return Number(result.changes ?? 0);
}

export function invalidateCachedLyricsByTrackId(trackId: string): number {
  const result = deleteLyricsCacheByTrackIdStmt.run(trackId);
  return Number(result.changes ?? 0);
}

export function getLyricsCacheStats(): { entries: number; reports: number } {
  deleteExpiredLyricsStmt.run(Date.now());
  const entries = (countLyricsCacheStmt.get() as { total: number }).total;
  const reports = (countLyricsReportsStmt.get() as { total: number }).total;
  return { entries, reports };
}

export function recordLyricsReport(params: {
  trackKey: string;
  trackId?: string;
  provider: string;
  reason: string;
  details?: string;
}): void {
  insertLyricsReportStmt.run(
    params.trackKey,
    params.trackId ?? null,
    params.provider,
    params.reason,
    params.details ?? null,
    Date.now()
  );
}

export async function withCacheAndDedup<T>(
  cacheKey: string,
  provider: string,
  ttlMs: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const cached = getCachedValue<T>(cacheKey);
  if (cached !== null) {
    return cached;
  }

  const pending = inFlight.get(cacheKey);
  if (pending) {
    return pending as Promise<T>;
  }

  const promise = (async () => {
    try {
      const result = await fetcher();
      setCachedValue(cacheKey, provider, result, ttlMs);
      return result;
    } finally {
      inFlight.delete(cacheKey);
    }
  })();

  inFlight.set(cacheKey, promise);
  return promise;
}

export async function fetchJsonWithRetry<T>(
  url: string,
  init: RequestInit = {},
  retries = 2,
  timeoutMs = 9000
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        ...init,
        signal: controller.signal,
      });

      if (res.status === 429 || res.status >= 500) {
        throw new Error(`Upstream HTTP ${res.status}`);
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        const delayMs = 300 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Upstream request failed');
}
