import { parseTtml } from '../../../src/services/lyrics/parsers';
import type { NormalizedLyrics } from '../../../src/types/lyrics';
import { safeFetchLyricsJson } from '../http';
import { buildTrackCacheKey, scoreLyricsCandidate, type TrackLookupQuery } from '../matcher';
import type { LyricsProvider, LyricsProviderDescriptor } from './types';

const BETTERLYRICS_BASE = 'https://lyrics-api.boidu.dev';

interface BetterLyricsApiResponse {
  ttml?: string;
  lyrics?: string;
  track?: string;
  artist?: string;
  album?: string;
  duration?: number;
  error?: string;
}

const DESCRIPTOR: LyricsProviderDescriptor = {
  id: 'betterlyrics',
  name: 'BetterLyrics',
  enabled: true,
  configured: true,
  statusLabel: 'Connected (Word-Level TTML)',
  formats: ['word-ttml', 'lrc', 'plain'],
  supportsWordSync: true,
  supportsISRC: false,
  canCopy: false,
  limitations:
    'Public TTML endpoint covers mainstream tracks; syllable timings are read-only and cannot be copied/exported.',
  docsUrl: 'https://better-lyrics.boidu.dev/',
};

export class BetterLyricsProvider implements LyricsProvider {
  public readonly descriptor = DESCRIPTOR;

  public async searchCandidates(
    query: TrackLookupQuery,
    _limit = 3
  ): Promise<NormalizedLyrics[]> {
    const title = query.title.trim();
    const artist = query.artist.trim();
    if (!title || !artist) return [];

    const params = new URLSearchParams({
      s: title,
      a: artist,
    });
    if (query.album?.trim()) params.set('al', query.album.trim());
    if (query.durationSec && query.durationSec > 0) {
      params.set('d', String(Math.round(query.durationSec)));
    }

    const res = await safeFetchLyricsJson<BetterLyricsApiResponse>(
      'betterlyrics',
      `${BETTERLYRICS_BASE}/getLyrics?${params.toString()}`
    );
    if (!res?.ttml) return [];

    const parsed = parseTtml(res.ttml);
    if (!parsed || parsed.lines.length === 0) return [];

    const match = scoreLyricsCandidate(query, {
      title: res.track || title,
      artist: res.artist || artist,
      album: res.album || query.album,
      durationSec: res.duration || query.durationSec,
      language: parsed.language,
    });
    if (!match.accepted) return [];

    const now = Date.now();
    const ttlMs = 12 * 60 * 60 * 1000;
    const trackKey = buildTrackCacheKey(query);

    return [
      {
        id: `betterlyrics-${trackKey}`,
        trackKey,
        provider: 'betterlyrics',
        providerLabel: 'BetterLyrics',
        format: parsed.format,
        timingMode: parsed.timingMode,
        trackName: res.track || title,
        artistName: res.artist || artist,
        albumName: res.album || query.album,
        durationSec: res.duration || query.durationSec,
        language: parsed.language,
        instrumental: false,
        lines: parsed.lines,
        plainText: parsed.plainText,
        hasTranslation: parsed.hasTranslation,
        hasRomanization: parsed.hasRomanization,
        matchConfidence: match.confidence,
        matchReasons: match.reasons,
        canCopy: false,
        attribution: 'Word-synced TTML lyrics via BetterLyrics API',
        fetchedAt: now,
        expiresAt: now + ttlMs,
      },
    ];
  }
}
