import {
  parseLrcOrEnhancedLrc,
  parseLrclibRichSync,
  parsePlainLyrics,
} from '../../../src/services/lyrics/parsers';
import type { NormalizedLyrics } from '../../../src/types/lyrics';
import { safeFetchLyricsJson } from '../http';
import { buildTrackCacheKey, scoreLyricsCandidate, type TrackLookupQuery } from '../matcher';
import type { LyricsProvider, LyricsProviderDescriptor } from './types';

const LRCLIB_BASE = 'https://lrclib.net/api';

interface LrcLibRecord {
  id: number;
  trackName?: string;
  name?: string;
  artistName: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  hasWordSync?: boolean;
  lyricsfile?: string;
  plainLyrics?: string;
  syncedLyrics?: string;
}

const DESCRIPTOR: LyricsProviderDescriptor = {
  id: 'lrclib',
  name: 'LRCLIB',
  enabled: true,
  configured: true,
  statusLabel: 'Connected (RichSync Word, LRC & Plain)',
  formats: ['word-richsync', 'enhanced-lrc', 'lrc', 'plain'],
  supportsWordSync: true,
  supportsISRC: false,
  canCopy: true,
  limitations: 'Community-contributed lyrics database; RichSync word timing available on supported tracks.',
  docsUrl: 'https://lrclib.net/docs',
};

function normalizeRecord(
  record: LrcLibRecord,
  query: TrackLookupQuery,
  ttlMs: number
): NormalizedLyrics | null {
  const title = (record.trackName || record.name || '').trim();
  const artist = (record.artistName || '').trim();
  if (!title) return null;

  const match = scoreLyricsCandidate(query, {
    title,
    artist,
    album: record.albumName,
    durationSec: record.duration,
  });
  if (!match.accepted) return null;

  const trackKey = buildTrackCacheKey(query);
  const now = Date.now();

  if (record.instrumental && !record.syncedLyrics && !record.lyricsfile && !record.plainLyrics) {
    return {
      id: `lrclib-${record.id}`,
      trackKey,
      provider: 'lrclib',
      providerLabel: 'LRCLIB',
      format: 'plain',
      timingMode: 'plain',
      trackName: title,
      artistName: artist,
      albumName: record.albumName,
      durationSec: record.duration,
      instrumental: true,
      lines: [],
      plainText: '',
      hasTranslation: false,
      hasRomanization: false,
      matchConfidence: match.confidence,
      matchReasons: match.reasons,
      canCopy: true,
      attribution: 'Lyrics provided by LRCLIB (lrclib.net)',
      fetchedAt: now,
      expiresAt: now + ttlMs,
    };
  }

  let parsed = record.lyricsfile ? parseLrclibRichSync(record.lyricsfile) : null;
  if (!parsed && record.syncedLyrics) {
    parsed = parseLrcOrEnhancedLrc(record.syncedLyrics);
  }
  if (!parsed && record.plainLyrics) {
    parsed = parsePlainLyrics(record.plainLyrics);
  }

  if (!parsed || parsed.lines.length === 0) return null;

  return {
    id: `lrclib-${record.id}`,
    trackKey,
    provider: 'lrclib',
    providerLabel: 'LRCLIB',
    format: parsed.format,
    timingMode: parsed.timingMode,
    trackName: title,
    artistName: artist,
    albumName: record.albumName,
    durationSec: record.duration,
    language: parsed.language,
    instrumental: Boolean(record.instrumental),
    lines: parsed.lines,
    plainText: parsed.plainText || record.plainLyrics,
    rawSyncedLrc: record.syncedLyrics || undefined,
    hasTranslation: parsed.hasTranslation,
    hasRomanization: parsed.hasRomanization,
    matchConfidence: match.confidence,
    matchReasons: match.reasons,
    canCopy: true,
    attribution: 'Lyrics provided by LRCLIB (lrclib.net)',
    fetchedAt: now,
    expiresAt: now + ttlMs,
  };
}

export class LrclibLyricsProvider implements LyricsProvider {
  public readonly descriptor = DESCRIPTOR;

  public async searchCandidates(
    query: TrackLookupQuery,
    limit = 6
  ): Promise<NormalizedLyrics[]> {
    const cleanTitle = query.title.trim();
    const cleanArtist = query.artist.trim();
    if (!cleanTitle) return [];

    const ttlMs = 12 * 60 * 60 * 1000;
    const candidates: LrcLibRecord[] = [];
    const seenIds = new Set<number>();

    // 1. Exact /api/get when artist is provided (frequently carries `lyricsfile` word sync)
    if (cleanArtist) {
      const getParams = new URLSearchParams({
        track_name: cleanTitle,
        artist_name: cleanArtist,
      });
      if (query.album?.trim()) getParams.set('album_name', query.album.trim());
      if (query.durationSec && query.durationSec > 0) {
        getParams.set('duration', String(Math.round(query.durationSec)));
      }
      try {
        const direct = await safeFetchLyricsJson<LrcLibRecord>(
          'lrclib',
          `${LRCLIB_BASE}/get?${getParams.toString()}`
        );
        if (direct && typeof direct.id === 'number') {
          seenIds.add(direct.id);
          candidates.push(direct);
        }
      } catch {
        // Fall through to search endpoint
      }
    }

    // 2. Fallback /api/search for alternate versions or if /get missed
    const searchParams = new URLSearchParams({
      track_name: cleanTitle,
    });
    if (cleanArtist) searchParams.set('artist_name', cleanArtist);

    try {
      const results = await safeFetchLyricsJson<LrcLibRecord[]>(
        'lrclib',
        `${LRCLIB_BASE}/search?${searchParams.toString()}`
      );
      if (Array.isArray(results)) {
        for (const r of results) {
          if (typeof r.id === 'number' && !seenIds.has(r.id)) {
            seenIds.add(r.id);
            candidates.push(r);
          }
          if (candidates.length >= limit + 4) break;
        }
      }
    } catch {
      // If we already got /api/get hit, return that; otherwise propagate only if empty
      if (candidates.length === 0) throw new Error('LRCLIB search unavailable');
    }

    const normalized: NormalizedLyrics[] = [];
    for (const rec of candidates) {
      const item = normalizeRecord(rec, query, ttlMs);
      if (item) normalized.push(item);
      if (normalized.length >= limit) break;
    }

    return normalized;
  }
}
