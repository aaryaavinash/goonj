import type { Album, Artist } from '../../src/types/music';
import { fetchJsonWithRetry, withCacheAndDedup } from '../db';

const MB_BASE = 'https://musicbrainz.org/ws/2';
const CAA_BASE = 'https://coverartarchive.org';

let lastMbCallAt = 0;

async function mbFetch<T>(url: string): Promise<T> {
  const now = Date.now();
  const wait = Math.max(0, 1100 - (now - lastMbCallAt));
  if (wait > 0) {
    await new Promise((r) => setTimeout(r, wait));
  }
  lastMbCallAt = Date.now();

  const userAgent =
    process.env.MUSICBRAINZ_USER_AGENT?.trim() ||
    'MelodyX/1.0 (https://melodyx.local)';

  return fetchJsonWithRetry<T>(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': userAgent,
    },
  }, 1, 7000);
}

interface MbArtistResult {
  id: string;
  name: string;
  disambiguation?: string;
  country?: string;
  tags?: { name: string }[];
}

interface MbReleaseResult {
  id: string;
  title: string;
  date?: string;
  'artist-credit'?: { name: string; artist?: { id: string } }[];
}

export async function searchMusicBrainzArtists(query: string, limit = 8): Promise<Artist[]> {
  const key = `mb:artists:${query.toLowerCase()}:${limit}`;
  return withCacheAndDedup(key, 'musicbrainz', 30 * 60 * 1000, async () => {
    try {
      const res = await mbFetch<{ artists: MbArtistResult[] }>(
        `${MB_BASE}/artist?query=${encodeURIComponent(query)}&fmt=json&limit=${limit}`
      );
      return (res.artists ?? []).map((a) => ({
        id: `musicbrainz:${a.id}`,
        provider: 'musicbrainz',
        providerArtistId: a.id,
        name: a.name,
        bio: a.disambiguation || undefined,
        location: a.country || undefined,
        genres: a.tags?.slice(0, 3).map((t) => t.name),
      }));
    } catch {
      return [];
    }
  });
}

export async function searchMusicBrainzReleases(query: string, limit = 8): Promise<Album[]> {
  const key = `mb:releases:${query.toLowerCase()}:${limit}`;
  return withCacheAndDedup(key, 'musicbrainz', 30 * 60 * 1000, async () => {
    try {
      const res = await mbFetch<{ releases: MbReleaseResult[] }>(
        `${MB_BASE}/release?query=${encodeURIComponent(query)}&fmt=json&limit=${limit}`
      );
      return (res.releases ?? []).map((r) => {
        const credit = r['artist-credit']?.[0];
        const year = r.date ? parseInt(r.date.slice(0, 4), 10) : undefined;
        return {
          id: `musicbrainz:${r.id}`,
          provider: 'musicbrainz',
          providerAlbumId: r.id,
          title: r.title,
          artist: credit?.name || 'Various Artists',
          artistId: credit?.artist?.id ? `musicbrainz:${credit.artist.id}` : undefined,
          artworkUrl: `${CAA_BASE}/release/${encodeURIComponent(r.id)}/front-250`,
          releaseDate: r.date,
          releaseYear: year && Number.isFinite(year) ? year : undefined,
        };
      });
    } catch {
      return [];
    }
  });
}
