import type {
  LyricsFormat,
  LyricsProviderHealth,
  LyricsProviderId,
  NormalizedLyrics,
} from '../../../src/types/lyrics';
import type { TrackLookupQuery } from '../matcher';

export interface LyricsProviderDescriptor {
  id: LyricsProviderId;
  name: string;
  enabled: boolean;
  configured: boolean;
  statusLabel: string;
  formats: LyricsFormat[];
  supportsWordSync: boolean;
  supportsISRC: boolean;
  canCopy: boolean;
  limitations: string;
  docsUrl: string;
}

export interface LyricsProvider {
  descriptor: LyricsProviderDescriptor;
  searchCandidates(
    query: TrackLookupQuery,
    limit?: number
  ): Promise<NormalizedLyrics[]>;
}

export function toProviderHealth(
  descriptor: LyricsProviderDescriptor,
  runtime: {
    successCount: number;
    failureCount: number;
    rateLimitedUntil: number | null;
    lastError: string | null;
    avgLatencyMs: number | null;
  }
): LyricsProviderHealth {
  return {
    ...descriptor,
    ...runtime,
  };
}
