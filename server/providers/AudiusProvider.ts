import type { Album, Artist, Playlist, Track } from '../../src/types/music';
import { fetchJsonWithRetry, withCacheAndDedup } from '../db';

const AUDIUS_BASE = 'https://api.audius.co/v1';

interface AudiusUser {
  id: string;
  name: string;
  handle: string;
  bio?: string;
  location?: string;
  follower_count?: number;
  track_count?: number;
  is_verified?: boolean;
  profile_picture?: Record<string, string>;
  cover_photo?: Record<string, string>;
}

interface AudiusTrack {
  id: string;
  title: string;
  duration: number;
  genre?: string;
  release_date?: string;
  permalink?: string;
  artwork?: Record<string, string>;
  user: AudiusUser;
  is_streamable?: boolean;
  access?: { stream?: boolean };
}

interface AudiusPlaylist {
  id: string;
  playlist_name: string;
  description?: string;
  artwork?: Record<string, string>;
  is_album?: boolean;
  release_date?: string;
  track_count?: number;
  user: AudiusUser;
  tracks?: AudiusTrack[];
}

function getHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (process.env.AUDIUS_API_KEY) {
    headers['x-api-key'] = process.env.AUDIUS_API_KEY;
  }
  return headers;
}

function pickArtwork(map?: Record<string, unknown>): string | undefined {
  if (!map || typeof map !== 'object') return undefined;
  const preferred = ['480x480', '1000x1000', '150x150', '640x', '2000x'];
  for (const key of preferred) {
    const val = map[key];
    if (typeof val === 'string' && val.startsWith('http')) {
      return val;
    }
  }
  return undefined;
}

export function normalizeAudiusTrack(t: AudiusTrack): Track {
  const streamable = t.access?.stream !== false && t.is_streamable !== false;
  return {
    id: `audius:${t.id}`,
    provider: 'audius',
    providerTrackId: t.id,
    title: t.title || 'Untitled Track',
    artist: t.user?.name || t.user?.handle || 'Unknown Artist',
    artistId: t.user?.id ? `audius:${t.user.id}` : undefined,
    artworkUrl: pickArtwork(t.artwork) ?? pickArtwork(t.user?.profile_picture),
    durationSec: Number.isFinite(t.duration) ? Math.max(0, Math.round(t.duration)) : 0,
    genre: t.genre || undefined,
    releaseDate: t.release_date || undefined,
    streamUrl: streamable ? `/api/stream/audius/${encodeURIComponent(t.id)}` : undefined,
    streamCapability: streamable ? 'full' : 'unsupported',
    isPreviewOnly: false,
    permalink: t.permalink ? `https://audius.co${t.permalink}` : undefined,
  };
}

export function normalizeAudiusArtist(u: AudiusUser): Artist {
  return {
    id: `audius:${u.id}`,
    provider: 'audius',
    providerArtistId: u.id,
    name: u.name || u.handle || 'Unknown Artist',
    bio: u.bio || undefined,
    imageUrl: pickArtwork(u.profile_picture),
    bannerUrl: pickArtwork(u.cover_photo),
    location: u.location || undefined,
    followerCount: typeof u.follower_count === 'number' ? u.follower_count : undefined,
    trackCount: typeof u.track_count === 'number' ? u.track_count : undefined,
    verified: Boolean(u.is_verified),
  };
}

export function normalizeAudiusPlaylist(p: AudiusPlaylist): Playlist {
  const tracks = Array.isArray(p.tracks) ? p.tracks.map(normalizeAudiusTrack) : undefined;
  return {
    id: `audius:${p.id}`,
    provider: 'audius',
    providerPlaylistId: p.id,
    name: p.playlist_name || 'Untitled Playlist',
    description: p.description || (p.is_album ? 'Album release on Audius' : 'Curated playlist on Audius'),
    artworkUrl: pickArtwork(p.artwork) ?? tracks?.[0]?.artworkUrl,
    creatorName: p.user?.name || p.user?.handle,
    trackCount: p.track_count ?? tracks?.length ?? 0,
    tracks,
  };
}

export function normalizeAudiusAlbum(p: AudiusPlaylist): Album {
  const year = p.release_date ? new Date(p.release_date).getFullYear() : undefined;
  return {
    id: `audius:${p.id}`,
    provider: 'audius',
    providerAlbumId: p.id,
    title: p.playlist_name || 'Untitled Album',
    artist: p.user?.name || p.user?.handle || 'Unknown Artist',
    artistId: p.user?.id ? `audius:${p.user.id}` : undefined,
    artworkUrl: pickArtwork(p.artwork),
    releaseDate: p.release_date,
    releaseYear: year && Number.isFinite(year) ? year : undefined,
    trackCount: p.track_count ?? p.tracks?.length,
  };
}

export async function getAudiusTrendingTracks(
  genre?: string,
  time: 'week' | 'month' | 'allTime' = 'week',
  limit = 20
): Promise<Track[]> {
  const key = `audius:trending:${genre || 'all'}:${time}:${limit}`;
  return withCacheAndDedup(key, 'audius', 5 * 60 * 1000, async () => {
    const params = new URLSearchParams({
      time,
      limit: String(limit),
    });
    if (genre && genre !== 'All') {
      params.set('genre', genre);
    }
    const res = await fetchJsonWithRetry<{ data: AudiusTrack[] }>(
      `${AUDIUS_BASE}/tracks/trending?${params.toString()}`,
      { headers: getHeaders() }
    );
    return (res.data ?? []).map(normalizeAudiusTrack);
  });
}

export async function getAudiusTrendingPlaylists(limit = 12): Promise<Playlist[]> {
  const key = `audius:trending_playlists:${limit}`;
  return withCacheAndDedup(key, 'audius', 5 * 60 * 1000, async () => {
    const res = await fetchJsonWithRetry<{ data: AudiusPlaylist[] }>(
      `${AUDIUS_BASE}/playlists/trending?limit=${limit}`,
      { headers: getHeaders() }
    );
    return (res.data ?? []).map(normalizeAudiusPlaylist);
  });
}

export async function searchAudiusTracks(query: string, limit = 20): Promise<Track[]> {
  const key = `audius:search:tracks:${query.toLowerCase()}:${limit}`;
  return withCacheAndDedup(key, 'audius', 3 * 60 * 1000, async () => {
    const params = new URLSearchParams({ query, limit: String(limit) });
    const res = await fetchJsonWithRetry<{ data: AudiusTrack[] }>(
      `${AUDIUS_BASE}/tracks/search?${params.toString()}`,
      { headers: getHeaders() }
    );
    return (res.data ?? []).map(normalizeAudiusTrack);
  });
}

export async function searchAudiusArtists(query: string, limit = 12): Promise<Artist[]> {
  const key = `audius:search:artists:${query.toLowerCase()}:${limit}`;
  return withCacheAndDedup(key, 'audius', 3 * 60 * 1000, async () => {
    const params = new URLSearchParams({ query, limit: String(limit) });
    const res = await fetchJsonWithRetry<{ data: AudiusUser[] }>(
      `${AUDIUS_BASE}/users/search?${params.toString()}`,
      { headers: getHeaders() }
    );
    return (res.data ?? []).map(normalizeAudiusArtist);
  });
}

export async function searchAudiusPlaylists(query: string, limit = 10): Promise<Playlist[]> {
  const key = `audius:search:playlists:${query.toLowerCase()}:${limit}`;
  return withCacheAndDedup(key, 'audius', 3 * 60 * 1000, async () => {
    const params = new URLSearchParams({ query, limit: String(limit) });
    const res = await fetchJsonWithRetry<{ data: AudiusPlaylist[] }>(
      `${AUDIUS_BASE}/playlists/search?${params.toString()}`,
      { headers: getHeaders() }
    );
    return (res.data ?? []).map(normalizeAudiusPlaylist);
  });
}

export async function getAudiusTrack(id: string): Promise<Track | null> {
  if (!/^[a-zA-Z0-9_-]{2,32}$/.test(id)) return null;
  const key = `audius:track:${id}`;
  return withCacheAndDedup(key, 'audius', 10 * 60 * 1000, async () => {
    const res = await fetchJsonWithRetry<{ data: AudiusTrack }>(
      `${AUDIUS_BASE}/tracks/${encodeURIComponent(id)}`,
      { headers: getHeaders() }
    );
    return res.data ? normalizeAudiusTrack(res.data) : null;
  });
}

export async function getAudiusArtistDetail(id: string): Promise<{
  artist: Artist;
  tracks: Track[];
  albums: Album[];
} | null> {
  if (!/^[a-zA-Z0-9_-]{2,32}$/.test(id)) return null;
  const key = `audius:artist:${id}`;
  return withCacheAndDedup(key, 'audius', 10 * 60 * 1000, async () => {
    const [userRes, tracksRes, albumsRes] = await Promise.all([
      fetchJsonWithRetry<{ data: AudiusUser }>(
        `${AUDIUS_BASE}/users/${encodeURIComponent(id)}`,
        { headers: getHeaders() }
      ),
      fetchJsonWithRetry<{ data: AudiusTrack[] }>(
        `${AUDIUS_BASE}/users/${encodeURIComponent(id)}/tracks?limit=30`,
        { headers: getHeaders() }
      ),
      fetchJsonWithRetry<{ data: AudiusPlaylist[] }>(
        `${AUDIUS_BASE}/users/${encodeURIComponent(id)}/albums?limit=15`,
        { headers: getHeaders() }
      ).catch(() => ({ data: [] as AudiusPlaylist[] })),
    ]);
    if (!userRes.data) return null;
    return {
      artist: normalizeAudiusArtist(userRes.data),
      tracks: (tracksRes.data ?? []).map(normalizeAudiusTrack),
      albums: (albumsRes.data ?? []).map(normalizeAudiusAlbum),
    };
  });
}

export async function getAudiusPlaylistDetail(id: string): Promise<Playlist | null> {
  if (!/^[a-zA-Z0-9_-]{2,32}$/.test(id)) return null;
  const key = `audius:playlist:${id}`;
  return withCacheAndDedup(key, 'audius', 10 * 60 * 1000, async () => {
    const [plRes, tracksRes] = await Promise.all([
      fetchJsonWithRetry<{ data: AudiusPlaylist[] }>(
        `${AUDIUS_BASE}/playlists/${encodeURIComponent(id)}`,
        { headers: getHeaders() }
      ),
      fetchJsonWithRetry<{ data: AudiusTrack[] }>(
        `${AUDIUS_BASE}/playlists/${encodeURIComponent(id)}/tracks`,
        { headers: getHeaders() }
      ).catch(() => ({ data: [] as AudiusTrack[] })),
    ]);
    const item = plRes.data?.[0];
    if (!item) return null;
    const normalized = normalizeAudiusPlaylist(item);
    if (!normalized.tracks || normalized.tracks.length === 0) {
      normalized.tracks = (tracksRes.data ?? []).map(normalizeAudiusTrack);
    }
    return normalized;
  });
}

export async function resolveAudiusStreamUrl(id: string): Promise<string | null> {
  if (!/^[a-zA-Z0-9_-]{2,32}$/.test(id)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${AUDIUS_BASE}/tracks/${encodeURIComponent(id)}/stream`, {
      method: 'GET',
      redirect: 'manual',
      headers: getHeaders(),
      signal: controller.signal,
    });
    const location = res.headers.get('location');
    if (location && location.startsWith('https://')) {
      return location;
    }
    return `${AUDIUS_BASE}/tracks/${encodeURIComponent(id)}/stream`;
  } finally {
    clearTimeout(timer);
  }
}
