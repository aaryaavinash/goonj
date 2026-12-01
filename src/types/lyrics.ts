export type LyricsProviderId =
  | 'lrclib'
  | 'betterlyrics'
  | 'kugou'
  | 'youlyplus'
  | 'liriqo'
  | 'genius'
  | 'unison'
  | 'simpmusic'
  | 'paxsenix';

export type LyricsFormat =
  | 'word-ttml'
  | 'word-richsync'
  | 'enhanced-lrc'
  | 'lrc'
  | 'plain';

export type LyricsTimingMode = 'word' | 'line' | 'plain';

export interface LyricWord {
  text: string;
  startMs: number;
  endMs: number;
  /** Whether a space should follow this token when rendering inline */
  spaceAfter?: boolean;
}

export interface LyricLine {
  id: string;
  text: string;
  startMs: number | null;
  endMs: number | null;
  agent?: string;
  songPart?: string;
  isBackground?: boolean;
  words?: LyricWord[];
  translation?: string;
  romanization?: string;
}

export interface LyricsCandidateSummary {
  id: string;
  provider: LyricsProviderId;
  providerLabel: string;
  format: LyricsFormat;
  timingMode: LyricsTimingMode;
  trackName: string;
  artistName: string;
  albumName?: string;
  durationSec?: number;
  language?: string;
  matchConfidence: number;
  matchReasons: string[];
}

export interface GeniusSongInfo {
  title: string;
  artist: string;
  url: string;
  releaseDate?: string;
  headerImageUrl?: string;
  annotationSummary?: string;
}

export interface NormalizedLyrics {
  id: string;
  trackKey: string;
  provider: LyricsProviderId;
  providerLabel: string;
  format: LyricsFormat;
  timingMode: LyricsTimingMode;
  trackName: string;
  artistName: string;
  albumName?: string;
  durationSec?: number;
  language?: string;
  instrumental: boolean;
  lines: LyricLine[];
  plainText?: string;
  rawSyncedLrc?: string;
  hasTranslation: boolean;
  hasRomanization: boolean;
  matchConfidence: number;
  matchReasons: string[];
  canCopy: boolean;
  attribution: string;
  fetchedAt: number;
  expiresAt: number;
  fromCache?: boolean;
}

export interface LyricsProviderHealth {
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
  successCount: number;
  failureCount: number;
  rateLimitedUntil: number | null;
  lastError: string | null;
  avgLatencyMs: number | null;
}

export interface LyricsTrackResponse {
  lyrics: NormalizedLyrics | null;
  alternatives: LyricsCandidateSummary[];
  songInfo: GeniusSongInfo | null;
  providersTried: {
    provider: LyricsProviderId;
    status: 'hit' | 'miss' | 'error' | 'rate-limited' | 'skipped';
    latencyMs?: number;
    note?: string;
  }[];
  fromCache: boolean;
}

export type LyricsDisplayMode = 'cinematic' | 'karaoke' | 'minimal';
export type LyricsFontSize = 'sm' | 'md' | 'lg';
export type LyricsAlignment = 'left' | 'center';
