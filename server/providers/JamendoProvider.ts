import type { Track } from '../../src/types/music';
import { fetchJsonWithRetry, withCacheAndDedup } from '../db';

const JAMENDO_BASE = 'https://api.jamendo.com/v3.0';

interface JamendoTrack {
  id: string;
  name: string;
  duration: number;
  artist_id: string;
  artist_name: string;
  album_name: string;
  album_id: string;
  releasedate: string;
  audio: string;
  image: string;
  shareurl: string;
}

export function isJamendoConfigured(): boolean {
  return Boolean(process.env.JAMENDO_CLIENT_ID?.trim());
}

export async function searchJamendoTracks(query: string, limit = 15): Promise<Track[]> {
  const clientId = process.env.JAMENDO_CLIENT_ID?.trim();
  if (!clientId) return [];

  const key = `jamendo:search:${query.toLowerCase()}:${limit}`;
  return withCacheAndDedup(key, 'jamendo', 5 * 60 * 1000, async () => {
    const params = new URLSearchParams({
      client_id: clientId,
      format: 'json',
      limit: String(limit),
      search: query,
      include: 'musicinfo',
      audioformat: 'mp32',
    });
    const res = await fetchJsonWithRetry<{ results: JamendoTrack[] }>(
      `${JAMENDO_BASE}/tracks/?${params.toString()}`
    );
    return (res.results ?? []).map((t) => ({
      id: `jamendo:${t.id}`,
      provider: 'jamendo',
      providerTrackId: t.id,
      title: t.name,
      artist: t.artist_name,
      artistId: `jamendo:${t.artist_id}`,
      album: t.album_name || undefined,
      albumId: t.album_id ? `jamendo:${t.album_id}` : undefined,
      artworkUrl: t.image || undefined,
      durationSec: t.duration || 0,
      releaseDate: t.releasedate || undefined,
      streamUrl: t.audio || undefined,
      streamCapability: t.audio ? 'full' : 'metadata-only',
      isPreviewOnly: false,
      permalink: t.shareurl || undefined,
    }));
  });
}

export async function getJamendoTrending(limit = 15): Promise<Track[]> {
  const clientId = process.env.JAMENDO_CLIENT_ID?.trim();
  if (!clientId) return [];

  const key = `jamendo:trending:${limit}`;
  return withCacheAndDedup(key, 'jamendo', 10 * 60 * 1000, async () => {
    const params = new URLSearchParams({
      client_id: clientId,
      format: 'json',
      limit: String(limit),
      order: 'popularity_week',
      audioformat: 'mp32',
    });
    const res = await fetchJsonWithRetry<{ results: JamendoTrack[] }>(
      `${JAMENDO_BASE}/tracks/?${params.toString()}`
    );
    return (res.results ?? []).map((t) => ({
      id: `jamendo:${t.id}`,
      provider: 'jamendo',
      providerTrackId: t.id,
      title: t.name,
      artist: t.artist_name,
      artistId: `jamendo:${t.artist_id}`,
      album: t.album_name || undefined,
      albumId: t.album_id ? `jamendo:${t.album_id}` : undefined,
      artworkUrl: t.image || undefined,
      durationSec: t.duration || 0,
      releaseDate: t.releasedate || undefined,
      streamUrl: t.audio || undefined,
      streamCapability: t.audio ? 'full' : 'metadata-only',
      isPreviewOnly: false,
      permalink: t.shareurl || undefined,
    }));
  });
}
