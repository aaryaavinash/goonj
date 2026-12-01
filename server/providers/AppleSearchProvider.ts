import type { Album, Artist, Track } from '../../src/types/music';
import { fetchJsonWithRetry, withCacheAndDedup } from '../db';

const ITUNES_BASE = 'https://itunes.apple.com';

interface ItunesResult {
  wrapperType?: string;
  kind?: string;
  artistId?: number;
  collectionId?: number;
  trackId?: number;
  artistName?: string;
  collectionName?: string;
  trackName?: string;
  previewUrl?: string;
  artworkUrl100?: string;
  releaseDate?: string;
  trackCount?: number;
  trackTimeMillis?: number;
  primaryGenreName?: string;
}

function upscaleArtwork(url?: string): string | undefined {
  if (!url) return undefined;
  return url.replace(/\/\d+x\d+bb\./, '/600x600bb.');
}

export function normalizeAppleTrack(item: ItunesResult): Track {
  const idStr = String(item.trackId ?? item.collectionId ?? Math.random());
  return {
    id: `apple:${idStr}`,
    provider: 'apple',
    providerTrackId: idStr,
    title: item.trackName || item.collectionName || 'Untitled',
    artist: item.artistName || 'Unknown Artist',
    artistId: item.artistId ? `apple:${item.artistId}` : undefined,
    album: item.collectionName || undefined,
    albumId: item.collectionId ? `apple:${item.collectionId}` : undefined,
    artworkUrl: upscaleArtwork(item.artworkUrl100),
    durationSec: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : 30,
    genre: item.primaryGenreName || undefined,
    releaseDate: item.releaseDate || undefined,
    streamUrl: item.previewUrl || undefined,
    streamCapability: item.previewUrl ? 'preview-30s' : 'metadata-only',
    isPreviewOnly: true,
  };
}

export function normalizeAppleAlbum(item: ItunesResult): Album {
  const idStr = String(item.collectionId ?? '');
  const year = item.releaseDate ? new Date(item.releaseDate).getFullYear() : undefined;
  return {
    id: `apple:${idStr}`,
    provider: 'apple',
    providerAlbumId: idStr,
    title: item.collectionName || 'Untitled Album',
    artist: item.artistName || 'Unknown Artist',
    artistId: item.artistId ? `apple:${item.artistId}` : undefined,
    artworkUrl: upscaleArtwork(item.artworkUrl100),
    releaseDate: item.releaseDate,
    releaseYear: year && Number.isFinite(year) ? year : undefined,
    trackCount: item.trackCount,
    genre: item.primaryGenreName,
  };
}

export function normalizeAppleArtist(item: ItunesResult): Artist {
  const idStr = String(item.artistId ?? '');
  return {
    id: `apple:${idStr}`,
    provider: 'apple',
    providerArtistId: idStr,
    name: item.artistName || 'Unknown Artist',
    genres: item.primaryGenreName ? [item.primaryGenreName] : undefined,
  };
}

export async function searchAppleTracks(query: string, limit = 16): Promise<Track[]> {
  const key = `apple:search:tracks:${query.toLowerCase()}:${limit}`;
  return withCacheAndDedup(key, 'apple', 10 * 60 * 1000, async () => {
    const params = new URLSearchParams({
      term: query,
      media: 'music',
      entity: 'song',
      limit: String(limit),
    });
    const res = await fetchJsonWithRetry<{ results: ItunesResult[] }>(
      `${ITUNES_BASE}/search?${params.toString()}`
    );
    return (res.results ?? []).map(normalizeAppleTrack);
  });
}

export async function searchAppleAlbums(query: string, limit = 14): Promise<Album[]> {
  const key = `apple:search:albums:${query.toLowerCase()}:${limit}`;
  return withCacheAndDedup(key, 'apple', 15 * 60 * 1000, async () => {
    const params = new URLSearchParams({
      term: query,
      media: 'music',
      entity: 'album',
      limit: String(limit),
    });
    const res = await fetchJsonWithRetry<{ results: ItunesResult[] }>(
      `${ITUNES_BASE}/search?${params.toString()}`
    );
    return (res.results ?? [])
      .filter((r) => Boolean(r.collectionId))
      .map(normalizeAppleAlbum);
  });
}

export async function searchAppleArtists(query: string, limit = 10): Promise<Artist[]> {
  const key = `apple:search:artists:${query.toLowerCase()}:${limit}`;
  return withCacheAndDedup(key, 'apple', 15 * 60 * 1000, async () => {
    const params = new URLSearchParams({
      term: query,
      media: 'music',
      entity: 'musicArtist',
      limit: String(limit),
    });
    const res = await fetchJsonWithRetry<{ results: ItunesResult[] }>(
      `${ITUNES_BASE}/search?${params.toString()}`
    );
    return (res.results ?? [])
      .filter((r) => Boolean(r.artistId))
      .map(normalizeAppleArtist);
  });
}

export async function getAppleAlbumDetail(collectionId: string): Promise<{
  album: Album;
  tracks: Track[];
} | null> {
  if (!/^\d{3,16}$/.test(collectionId)) return null;
  const key = `apple:album:${collectionId}`;
  return withCacheAndDedup(key, 'apple', 30 * 60 * 1000, async () => {
    const res = await fetchJsonWithRetry<{ results: ItunesResult[] }>(
      `${ITUNES_BASE}/lookup?id=${encodeURIComponent(collectionId)}&entity=song`
    );
    const items = res.results ?? [];
    const albumItem = items.find((i) => i.wrapperType === 'collection');
    if (!albumItem) return null;
    const tracks = items
      .filter((i) => i.wrapperType === 'track')
      .map(normalizeAppleTrack);
    return {
      album: normalizeAppleAlbum(albumItem),
      tracks,
    };
  });
}

export async function getAppleArtistDetail(artistId: string): Promise<{
  artist: Artist;
  tracks: Track[];
  albums: Album[];
} | null> {
  if (!/^\d{3,16}$/.test(artistId)) return null;
  const key = `apple:artist:${artistId}`;
  return withCacheAndDedup(key, 'apple', 30 * 60 * 1000, async () => {
    const [songsRes, albumsRes] = await Promise.all([
      fetchJsonWithRetry<{ results: ItunesResult[] }>(
        `${ITUNES_BASE}/lookup?id=${encodeURIComponent(artistId)}&entity=song&limit=15`
      ),
      fetchJsonWithRetry<{ results: ItunesResult[] }>(
        `${ITUNES_BASE}/lookup?id=${encodeURIComponent(artistId)}&entity=album&limit=15`
      ),
    ]);

    const artistItem =
      songsRes.results?.find((r) => r.wrapperType === 'artist') ??
      albumsRes.results?.find((r) => r.wrapperType === 'artist');
    if (!artistItem) return null;

    const albums = (albumsRes.results ?? [])
      .filter((r) => r.wrapperType === 'collection')
      .map(normalizeAppleAlbum);

    const tracks = (songsRes.results ?? [])
      .filter((r) => r.wrapperType === 'track')
      .map(normalizeAppleTrack);

    const artist = normalizeAppleArtist(artistItem);
    artist.imageUrl = albums[0]?.artworkUrl ?? tracks[0]?.artworkUrl;

    return { artist, tracks, albums };
  });
}
