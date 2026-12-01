import {
  parseLrcOrEnhancedLrc,
  parsePlainLyrics,
  parseTtml,
} from '../../../src/services/lyrics/parsers';
import type {
  GeniusSongInfo,
  LyricsProviderId,
  NormalizedLyrics,
} from '../../../src/types/lyrics';
import { safeFetchLyricsJson, validateOptionalHttpsEndpoint } from '../http';
import { buildTrackCacheKey, scoreLyricsCandidate, type TrackLookupQuery } from '../matcher';
import type { LyricsProvider, LyricsProviderDescriptor } from './types';

interface ExternalLyricsGatewayPayload {
  ttml?: string;
  syncedLyrics?: string;
  lrc?: string;
  plainLyrics?: string;
  lyrics?: string;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  language?: string;
  durationSec?: number;
}

class ConfiguredGatewayLyricsProvider implements LyricsProvider {
  public readonly descriptor: LyricsProviderDescriptor;
  private readonly baseUrl: string | null;

  constructor(options: {
    id: LyricsProviderId;
    name: string;
    envVarName: string;
    envValue?: string;
    docsUrl: string;
    limitations: string;
  }) {
    this.baseUrl = validateOptionalHttpsEndpoint(options.envValue);
    const isReady = Boolean(this.baseUrl);

    this.descriptor = {
      id: options.id,
      name: options.name,
      enabled: isReady,
      configured: isReady,
      statusLabel: isReady
        ? 'Connected (Self-Hosted HTTPS Endpoint)'
        : `Disabled (Set ${options.envVarName} to enable)`,
      formats: ['word-ttml', 'enhanced-lrc', 'lrc', 'plain'],
      supportsWordSync: true,
      supportsISRC: true,
      canCopy: false,
      limitations: options.limitations,
      docsUrl: options.docsUrl,
    };
  }

  public async searchCandidates(query: TrackLookupQuery): Promise<NormalizedLyrics[]> {
    if (!this.baseUrl || !query.title.trim()) return [];

    const params = new URLSearchParams({
      title: query.title.trim(),
      artist: query.artist.trim(),
    });
    if (query.album?.trim()) params.set('album', query.album.trim());
    if (query.durationSec) params.set('duration', String(Math.round(query.durationSec)));
    if (query.isrc) params.set('isrc', query.isrc.trim());

    const payload = await safeFetchLyricsJson<ExternalLyricsGatewayPayload>(
      this.descriptor.id,
      `${this.baseUrl}/lyrics?${params.toString()}`
    );
    if (!payload) return [];

    let parsed = payload.ttml ? parseTtml(payload.ttml) : null;
    if (!parsed && (payload.syncedLyrics || payload.lrc)) {
      parsed = parseLrcOrEnhancedLrc(payload.syncedLyrics || payload.lrc || '');
    }
    if (!parsed && (payload.plainLyrics || payload.lyrics)) {
      parsed = parsePlainLyrics(payload.plainLyrics || payload.lyrics || '');
    }
    if (!parsed || parsed.lines.length === 0) return [];

    const match = scoreLyricsCandidate(query, {
      title: payload.trackName || query.title,
      artist: payload.artistName || query.artist,
      album: payload.albumName || query.album,
      durationSec: payload.durationSec || query.durationSec,
      language: payload.language || parsed.language,
    });
    if (!match.accepted) return [];

    const now = Date.now();
    const trackKey = buildTrackCacheKey(query);
    return [
      {
        id: `${this.descriptor.id}-${trackKey}`,
        trackKey,
        provider: this.descriptor.id,
        providerLabel: this.descriptor.name,
        format: parsed.format,
        timingMode: parsed.timingMode,
        trackName: payload.trackName || query.title,
        artistName: payload.artistName || query.artist,
        albumName: payload.albumName || query.album,
        durationSec: payload.durationSec || query.durationSec,
        language: payload.language || parsed.language,
        instrumental: false,
        lines: parsed.lines,
        plainText: parsed.plainText,
        hasTranslation: parsed.hasTranslation,
        hasRomanization: parsed.hasRomanization,
        matchConfidence: match.confidence,
        matchReasons: match.reasons,
        canCopy: false,
        attribution: `Lyrics via ${this.descriptor.name}`,
        fetchedAt: now,
        expiresAt: now + 6 * 60 * 60 * 1000,
      },
    ];
  }
}

export function createOptionalGatewayProviders(): LyricsProvider[] {
  return [
    new ConfiguredGatewayLyricsProvider({
      id: 'youlyplus',
      name: 'YouLyPlus',
      envVarName: 'YOULYPLUS_API_URL',
      envValue: process.env.YOULYPLUS_API_URL,
      docsUrl: 'https://github.com/ibratabian17/YouLyPlus',
      limitations: 'Optional self-hosted YouLyPlus HTTPS backend; requires YOULYPLUS_API_URL.',
    }),
    new ConfiguredGatewayLyricsProvider({
      id: 'liriqo',
      name: 'LiriQo',
      envVarName: 'LIRIQUO_API_URL',
      envValue: process.env.LIRIQUO_API_URL,
      docsUrl: 'https://github.com/LiriQo',
      limitations: 'Optional self-hosted LiriQo HTTPS backend; requires LIRIQUO_API_URL.',
    }),
    new ConfiguredGatewayLyricsProvider({
      id: 'paxsenix',
      name: 'Paxsenix',
      envVarName: 'PAXSENIX_API_URL',
      envValue: process.env.PAXSENIX_API_URL,
      docsUrl: 'https://paxsenix.org/',
      limitations: 'Disabled by default; requires an authorized self-hosted PAXSENIX_API_URL.',
    }),
  ];
}

export function getDisabledProviderDescriptors(): LyricsProviderDescriptor[] {
  const hasGenius = Boolean(process.env.GENIUS_ACCESS_TOKEN?.trim());
  return [
    {
      id: 'genius',
      name: 'Genius Song Info',
      enabled: hasGenius,
      configured: hasGenius,
      statusLabel: hasGenius
        ? 'Connected (Metadata & Song Context Only)'
        : 'Optional (Set GENIUS_ACCESS_TOKEN)',
      formats: ['plain'],
      supportsWordSync: false,
      supportsISRC: false,
      canCopy: false,
      limitations:
        'Official Genius API provides song context, release dates, and links without unauthorized full-lyrics scraping.',
      docsUrl: 'https://docs.genius.com/',
    },
    {
      id: 'simpmusic',
      name: 'SimpMusic Lyrics',
      enabled: false,
      configured: false,
      statusLabel: 'Disabled (Client-Restricted API)',
      formats: ['lrc', 'plain'],
      supportsWordSync: false,
      supportsISRC: false,
      canCopy: false,
      limitations:
        'Upstream returns HTTP 403 outside the official SimpMusic mobile client.',
      docsUrl: 'https://github.com/maxrave-dev/SimpMusic',
    },
    {
      id: 'unison',
      name: 'Unison',
      enabled: false,
      configured: false,
      statusLabel: 'Disabled (No Public REST Endpoint)',
      formats: ['lrc'],
      supportsWordSync: false,
      supportsISRC: false,
      canCopy: false,
      limitations: 'Catalog integration without an open unauthenticated REST search API.',
      docsUrl: 'https://github.com/topics/synced-lyrics',
    },
  ];
}

interface GeniusSearchResponse {
  response?: {
    hits?: {
      result?: {
        id: number;
        title?: string;
        url?: string;
        release_date_for_display?: string;
        song_art_image_thumbnail_url?: string;
        primary_artist?: { name?: string };
      };
    }[];
  };
}

export async function fetchGeniusSongInfo(
  query: TrackLookupQuery
): Promise<GeniusSongInfo | null> {
  const token = process.env.GENIUS_ACCESS_TOKEN?.trim();
  if (!token || !query.title.trim()) return null;

  const q = query.artist.trim()
    ? `${query.title.trim()} ${query.artist.trim()}`
    : query.title.trim();

  try {
    const res = await safeFetchLyricsJson<GeniusSearchResponse>(
      'genius',
      `https://api.genius.com/search?q=${encodeURIComponent(q)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const hits = res?.response?.hits ?? [];
    for (const hit of hits) {
      const r = hit.result;
      if (!r?.title || !r.url) continue;
      const match = scoreLyricsCandidate(query, {
        title: r.title,
        artist: r.primary_artist?.name || '',
      });
      if (!match.accepted) continue;

      return {
        title: r.title,
        artist: r.primary_artist?.name || query.artist,
        url: r.url,
        releaseDate: r.release_date_for_display,
        headerImageUrl: r.song_art_image_thumbnail_url,
      };
    }
    return null;
  } catch {
    return null;
  }
}
