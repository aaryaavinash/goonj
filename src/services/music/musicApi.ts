import type {
  LyricsCandidateSummary,
  LyricsProviderHealth,
  LyricsProviderId,
  LyricsTrackResponse,
  NormalizedLyrics,
} from '../../types/lyrics';
import type {
  Album,
  Artist,
  HomeFeedData,
  LyricsData,
  Playlist,
  ProviderStatus,
  SearchResults,
  Track,
} from '../../types/music';
import { EXPLORE_GENRES } from '../../config/appConfig';

async function apiGet<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function fetchHomeFeed(signal?: AbortSignal) {
  return apiGet<HomeFeedData>('/api/home', signal);
}

export function fetchTrending(
  genre?: string,
  time: 'week' | 'month' | 'allTime' = 'week',
  signal?: AbortSignal
) {
  const params = new URLSearchParams({ time });
  if (genre && genre !== 'All') params.set('genre', genre);
  return apiGet<{
    tracks: Track[];
    playlists: Playlist[];
    artists: Artist[];
    albums: Album[];
  }>(`/api/trending?${params.toString()}`, signal);
}

export function searchCatalog(query: string, category = 'all', signal?: AbortSignal) {
  const params = new URLSearchParams({ q: query, category });
  return apiGet<SearchResults>(`/api/search?${params.toString()}`, signal);
}

export function fetchGenreDetail(slug: string, signal?: AbortSignal) {
  return apiGet<{
    genre: (typeof EXPLORE_GENRES)[number];
    tracks: Track[];
    albums: Album[];
  }>(`/api/genres/${encodeURIComponent(slug)}`, signal);
}

export function fetchArtistDetail(provider: string, id: string, signal?: AbortSignal) {
  return apiGet<{
    artist: Artist;
    tracks: Track[];
    albums: Album[];
  }>(`/api/artists/${encodeURIComponent(provider)}/${encodeURIComponent(id)}`, signal);
}

export function fetchAlbumDetail(provider: string, id: string, signal?: AbortSignal) {
  return apiGet<{
    album: Album;
    tracks: Track[];
  }>(`/api/albums/${encodeURIComponent(provider)}/${encodeURIComponent(id)}`, signal);
}

export function fetchPlaylistDetail(provider: string, id: string, signal?: AbortSignal) {
  return apiGet<Playlist>(
    `/api/playlists/${encodeURIComponent(provider)}/${encodeURIComponent(id)}`,
    signal
  );
}

export function fetchLyrics(trackName: string, artistName: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ track: trackName, artist: artistName });
  return apiGet<{ lyrics: LyricsData | null }>(
    `/api/lyrics?${params.toString()}`,
    signal
  );
}

export function fetchRichTrackLyrics(
  params: {
    trackId?: string;
    title: string;
    artist: string;
    album?: string;
    durationSec?: number;
    isrc?: string;
    language?: string;
    provider?: LyricsProviderId;
    candidateId?: string;
    refresh?: boolean;
  },
  signal?: AbortSignal
) {
  const q = new URLSearchParams({
    title: params.title,
    artist: params.artist,
  });
  if (params.trackId) q.set('trackId', params.trackId);
  if (params.album) q.set('album', params.album);
  if (params.durationSec && params.durationSec > 0) {
    q.set('duration', String(Math.round(params.durationSec)));
  }
  if (params.isrc) q.set('isrc', params.isrc);
  if (params.language) q.set('language', params.language);
  if (params.provider) q.set('provider', params.provider);
  if (params.candidateId) q.set('candidateId', params.candidateId);
  if (params.refresh) q.set('refresh', '1');
  return apiGet<LyricsTrackResponse>(`/api/lyrics/track?${q.toString()}`, signal);
}

export function searchLyricsCandidates(
  params: {
    title: string;
    artist?: string;
    album?: string;
    durationSec?: number;
    language?: string;
    provider?: LyricsProviderId;
  },
  signal?: AbortSignal
) {
  const q = new URLSearchParams({ title: params.title });
  if (params.artist) q.set('artist', params.artist);
  if (params.album) q.set('album', params.album);
  if (params.durationSec) q.set('duration', String(Math.round(params.durationSec)));
  if (params.language) q.set('language', params.language);
  if (params.provider) q.set('provider', params.provider);
  return apiGet<{
    candidates: LyricsCandidateSummary[];
    items: NormalizedLyrics[];
    providersTried: LyricsTrackResponse['providersTried'];
  }>(`/api/lyrics/search?${q.toString()}`, signal);
}

export function fetchLyricsProviders(signal?: AbortSignal) {
  return apiGet<{ providers: LyricsProviderHealth[] }>('/api/lyrics/providers', signal);
}

export async function invalidateLyricsCache(trackId: string): Promise<void> {
  await fetch(`/api/lyrics/cache/${encodeURIComponent(trackId)}`, { method: 'DELETE' });
}

export async function reportIncorrectLyrics(params: {
  trackKey: string;
  trackId?: string;
  provider: string;
  reason: string;
  details?: string;
}): Promise<{ ok: boolean }> {
  const res = await fetch('/api/lyrics/report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Failed to submit lyrics report');
  return res.json();
}

export function fetchProviderStatuses(signal?: AbortSignal) {
  return apiGet<{ providers: ProviderStatus[] }>('/api/providers', signal);
}

export async function clearServerMetadataCache(): Promise<{ clearedEntries: number }> {
  const res = await fetch('/api/cache/clear', { method: 'POST' });
  if (!res.ok) throw new Error('Failed to clear server cache');
  return res.json();
}
