import type {
  LyricsCandidateSummary,
  LyricsFormat,
  LyricsProviderHealth,
  LyricsProviderId,
  LyricsTrackResponse,
  NormalizedLyrics,
} from '../../src/types/lyrics';
import {
  getCachedLyricsRecord,
  getLyricsCacheStats,
  invalidateCachedLyricsByKey,
  invalidateCachedLyricsByTrackId,
  setCachedLyricsRecord,
} from '../db';
import { lyricsHealth, RateLimitError } from './http';
import { buildTrackCacheKey, type TrackLookupQuery } from './matcher';
import { BetterLyricsProvider } from './providers/BetterLyricsProvider';
import { KugouLyricsProvider } from './providers/KugouLyricsProvider';
import { LrclibLyricsProvider } from './providers/LrclibLyricsProvider';
import {
  createOptionalGatewayProviders,
  fetchGeniusSongInfo,
  getDisabledProviderDescriptors,
} from './providers/OptionalLyricsProviders';
import { toProviderHealth, type LyricsProvider } from './providers/types';

const FORMAT_RANK: Record<LyricsFormat, number> = {
  'word-ttml': 5,
  'word-richsync': 5,
  'enhanced-lrc': 4,
  lrc: 3,
  plain: 1,
};

function candidateQualityScore(item: NormalizedLyrics): number {
  const tier = item.instrumental && item.lines.length === 0 ? 2 : FORMAT_RANK[item.format] ?? 1;
  const translationBonus = item.hasTranslation ? 4 : 0;
  return tier * 100 + item.matchConfidence + translationBonus;
}

export function toCandidateSummary(item: NormalizedLyrics): LyricsCandidateSummary {
  return {
    id: item.id,
    provider: item.provider,
    providerLabel: item.providerLabel,
    format: item.format,
    timingMode: item.timingMode,
    trackName: item.trackName,
    artistName: item.artistName,
    albumName: item.albumName,
    durationSec: item.durationSec,
    language: item.language,
    matchConfidence: item.matchConfidence,
    matchReasons: item.matchReasons,
  };
}

export interface LookupLyricsOptions {
  preferredProvider?: LyricsProviderId;
  candidateId?: string;
  refresh?: boolean;
}

export class LyricsOrchestrator {
  private readonly providers: LyricsProvider[];
  private readonly inFlight = new Map<string, Promise<LyricsTrackResponse>>();

  constructor(customProviders?: LyricsProvider[]) {
    this.providers =
      customProviders ?? [
        new BetterLyricsProvider(),
        new LrclibLyricsProvider(),
        new KugouLyricsProvider(),
        ...createOptionalGatewayProviders(),
      ];
  }

  public getProviderHealthList(): LyricsProviderHealth[] {
    const active = this.providers.map((p) =>
      toProviderHealth(p.descriptor, lyricsHealth.getSnapshot(p.descriptor.id))
    );
    const extra = getDisabledProviderDescriptors().map((d) =>
      toProviderHealth(d, lyricsHealth.getSnapshot(d.id))
    );
    return [...active, ...extra];
  }

  public getStatusSummary() {
    const cache = getLyricsCacheStats();
    const providers = this.getProviderHealthList();
    return {
      ok: true,
      cache,
      enabledProviders: providers.filter((p) => p.enabled).length,
      totalProviders: providers.length,
      providers,
    };
  }

  public invalidateCache(trackIdOrKey: { trackId?: string; cacheKey?: string }): number {
    let removed = 0;
    if (trackIdOrKey.trackId) {
      removed += invalidateCachedLyricsByTrackId(trackIdOrKey.trackId);
    }
    if (trackIdOrKey.cacheKey) {
      removed += invalidateCachedLyricsByKey(trackIdOrKey.cacheKey);
    }
    return removed;
  }

  public async searchCandidates(
    query: TrackLookupQuery,
    preferredProvider?: LyricsProviderId
  ): Promise<{
    candidates: NormalizedLyrics[];
    providersTried: LyricsTrackResponse['providersTried'];
  }> {
    const activeProviders = this.providers.filter(
      (p) =>
        p.descriptor.enabled &&
        (!preferredProvider || p.descriptor.id === preferredProvider)
    );

    const providersTried: LyricsTrackResponse['providersTried'] = [];
    const collected: NormalizedLyrics[] = [];

    const settled = await Promise.allSettled(
      activeProviders.map(async (provider) => {
        const started = Date.now();
        if (lyricsHealth.isRateLimited(provider.descriptor.id)) {
          providersTried.push({
            provider: provider.descriptor.id,
            status: 'rate-limited',
            note: 'Temporarily cooling down after upstream HTTP 429',
          });
          return [] as NormalizedLyrics[];
        }
        try {
          const hits = await provider.searchCandidates(query, 5);
          providersTried.push({
            provider: provider.descriptor.id,
            status: hits.length > 0 ? 'hit' : 'miss',
            latencyMs: Date.now() - started,
          });
          return hits;
        } catch (err) {
          const is429 = err instanceof RateLimitError;
          providersTried.push({
            provider: provider.descriptor.id,
            status: is429 ? 'rate-limited' : 'error',
            latencyMs: Date.now() - started,
            note: err instanceof Error ? err.message : 'Lookup error',
          });
          return [] as NormalizedLyrics[];
        }
      })
    );

    for (const res of settled) {
      if (res.status === 'fulfilled') {
        collected.push(...res.value);
      }
    }

    collected.sort((a, b) => candidateQualityScore(b) - candidateQualityScore(a));
    return { candidates: collected, providersTried };
  }

  public async lookupTrackLyrics(
    query: TrackLookupQuery,
    options: LookupLyricsOptions = {}
  ): Promise<LyricsTrackResponse> {
    const cleanTitle = query.title.trim();
    if (!cleanTitle) {
      return {
        lyrics: null,
        alternatives: [],
        songInfo: null,
        providersTried: [],
        fromCache: false,
      };
    }

    const baseKey = buildTrackCacheKey(query);
    const cacheKey = `${baseKey}::p=${options.preferredProvider ?? 'auto'}::c=${options.candidateId ?? 'best'}`;

    if (options.refresh) {
      invalidateCachedLyricsByKey(cacheKey);
      if (query.trackId) invalidateCachedLyricsByTrackId(query.trackId);
    } else {
      const cached = getCachedLyricsRecord<LyricsTrackResponse>(cacheKey);
      if (cached) {
        return {
          ...cached,
          fromCache: true,
          lyrics: cached.lyrics ? { ...cached.lyrics, fromCache: true } : null,
        };
      }
    }

    const pending = this.inFlight.get(cacheKey);
    if (pending) {
      return pending;
    }

    const promise = (async (): Promise<LyricsTrackResponse> => {
      try {
        const [{ candidates, providersTried }, songInfo] = await Promise.all([
          this.searchCandidates(query, options.preferredProvider),
          fetchGeniusSongInfo(query),
        ]);

        const chosen =
          (options.candidateId
            ? candidates.find((c) => c.id === options.candidateId)
            : undefined) ??
          candidates[0] ??
          null;

        const alternatives = candidates.map(toCandidateSummary);
        const response: LyricsTrackResponse = {
          lyrics: chosen,
          alternatives,
          songInfo,
          providersTried,
          fromCache: false,
        };

        const allFailed =
          providersTried.length > 0 &&
          providersTried.every((p) => p.status === 'error' || p.status === 'rate-limited');

        if (chosen) {
          setCachedLyricsRecord({
            cacheKey,
            trackId: query.trackId,
            provider: chosen.provider,
            format: chosen.format,
            language: chosen.language,
            confidence: chosen.matchConfidence,
            payload: response,
            ttlMs: 12 * 60 * 60 * 1000,
          });
        } else if (!allFailed) {
          // Cache clean misses briefly (5 min) without permanently caching transient errors
          setCachedLyricsRecord({
            cacheKey,
            trackId: query.trackId,
            provider: 'none',
            format: 'plain',
            language: query.language,
            confidence: 0,
            payload: response,
            ttlMs: 5 * 60 * 1000,
          });
        }

        return response;
      } finally {
        this.inFlight.delete(cacheKey);
      }
    })();

    this.inFlight.set(cacheKey, promise);
    return promise;
  }
}

export const defaultLyricsOrchestrator = new LyricsOrchestrator();
