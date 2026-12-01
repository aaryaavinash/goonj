import { parseLrcOrEnhancedLrc } from '../../../src/services/lyrics/parsers';
import type { NormalizedLyrics } from '../../../src/types/lyrics';
import { safeFetchLyricsJson } from '../http';
import { buildTrackCacheKey, scoreLyricsCandidate, type TrackLookupQuery } from '../matcher';
import type { LyricsProvider, LyricsProviderDescriptor } from './types';

const KUGOU_SEARCH_URL = 'https://lyrics.kugou.com/search';
const KUGOU_DOWNLOAD_URL = 'https://lyrics.kugou.com/download';

interface KugouCandidate {
  id: string;
  accesskey: string;
  song?: string;
  singer?: string;
  duration?: number; // milliseconds
  score?: number;
  language?: string;
}

interface KugouSearchResponse {
  status?: number;
  candidates?: KugouCandidate[];
}

interface KugouDownloadResponse {
  status?: number;
  content?: string;
  fmt?: string;
}

const DESCRIPTOR: LyricsProviderDescriptor = {
  id: 'kugou',
  name: 'KuGou Lyrics',
  enabled: true,
  configured: true,
  statusLabel: 'Connected (Synced LRC)',
  formats: ['lrc', 'plain'],
  supportsWordSync: false,
  supportsISRC: false,
  canCopy: true,
  limitations: 'Broad international & Asian catalog; strict fuzzy matching applied to prevent cover mismatches.',
  docsUrl: 'https://lyrics.kugou.com/',
};

export class KugouLyricsProvider implements LyricsProvider {
  public readonly descriptor = DESCRIPTOR;

  public async searchCandidates(
    query: TrackLookupQuery,
    limit = 3
  ): Promise<NormalizedLyrics[]> {
    const title = query.title.trim();
    const artist = query.artist.trim();
    if (!title) return [];

    const keyword = artist ? `${artist} - ${title}` : title;
    const searchParams = new URLSearchParams({
      ver: '1',
      man: 'yes',
      client: 'pc',
      keyword,
    });
    if (query.durationSec && query.durationSec > 0) {
      searchParams.set('duration', String(Math.round(query.durationSec * 1000)));
    }

    const searchRes = await safeFetchLyricsJson<KugouSearchResponse>(
      'kugou',
      `${KUGOU_SEARCH_URL}?${searchParams.toString()}`
    );
    const rawCandidates = searchRes?.candidates ?? [];
    if (rawCandidates.length === 0) return [];

    // Score metadata before downloading content
    const scoredCandidates = rawCandidates
      .map((cand) => {
        const durSec = cand.duration ? Math.round(cand.duration / 1000) : undefined;
        const match = scoreLyricsCandidate(query, {
          title: cand.song || '',
          artist: cand.singer || '',
          durationSec: durSec,
          language: cand.language,
        });
        return { cand, durSec, match };
      })
      .filter((item) => item.match.accepted)
      .sort((a, b) => b.match.confidence - a.match.confidence)
      .slice(0, limit);

    if (scoredCandidates.length === 0) return [];

    const results: NormalizedLyrics[] = [];
    const now = Date.now();
    const ttlMs = 12 * 60 * 60 * 1000;
    const trackKey = buildTrackCacheKey(query);

    for (const { cand, durSec, match } of scoredCandidates) {
      if (!cand.id || !cand.accesskey) continue;
      const dlParams = new URLSearchParams({
        ver: '1',
        client: 'pc',
        id: cand.id,
        accesskey: cand.accesskey,
        fmt: 'lrc',
        charset: 'utf8',
      });

      const dl = await safeFetchLyricsJson<KugouDownloadResponse>(
        'kugou',
        `${KUGOU_DOWNLOAD_URL}?${dlParams.toString()}`
      );
      if (!dl?.content) continue;

      let decoded = '';
      try {
        decoded = Buffer.from(dl.content, 'base64').toString('utf8');
      } catch {
        continue;
      }

      const parsed = parseLrcOrEnhancedLrc(decoded);
      if (parsed.lines.length === 0) continue;

      results.push({
        id: `kugou-${cand.id}`,
        trackKey,
        provider: 'kugou',
        providerLabel: 'KuGou',
        format: parsed.format,
        timingMode: parsed.timingMode,
        trackName: cand.song || title,
        artistName: cand.singer || artist,
        durationSec: durSec,
        language: cand.language || parsed.language,
        instrumental: false,
        lines: parsed.lines,
        plainText: parsed.plainText,
        rawSyncedLrc: parsed.timingMode !== 'plain' ? decoded : undefined,
        hasTranslation: parsed.hasTranslation,
        hasRomanization: parsed.hasRomanization,
        matchConfidence: match.confidence,
        matchReasons: match.reasons,
        canCopy: true,
        attribution: 'Synced LRC provided by KuGou Lyrics',
        fetchedAt: now,
        expiresAt: now + ttlMs,
      });
    }

    return results;
  }
}
