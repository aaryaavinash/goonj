import type { LyricsData } from '../../src/types/music';
import { fetchJsonWithRetry, withCacheAndDedup } from '../db';

const LRCLIB_BASE = 'https://lrclib.net/api';

interface LrcLibRecord {
  id: number;
  trackName: string;
  artistName: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string;
  syncedLyrics?: string;
}

export async function getLyricsFromLrclib(
  trackName: string,
  artistName: string
): Promise<LyricsData | null> {
  const cleanTrack = trackName.trim();
  const cleanArtist = artistName.trim();
  if (!cleanTrack) return null;

  const key = `lrclib:${cleanArtist.toLowerCase()}::${cleanTrack.toLowerCase()}`;
  return withCacheAndDedup(key, 'lrclib', 60 * 60 * 1000, async () => {
    const query = cleanArtist ? `${cleanTrack} ${cleanArtist}` : cleanTrack;
    const url = `${LRCLIB_BASE}/search?q=${encodeURIComponent(query)}`;
    try {
      const results = await fetchJsonWithRetry<LrcLibRecord[]>(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'MelodyX/1.0 (https://melodyx.local)',
        },
      });
      const match = results.find((r) => r.syncedLyrics || r.plainLyrics) ?? results[0];
      if (!match) return null;

      return {
        provider: 'lrclib',
        trackName: match.trackName,
        artistName: match.artistName,
        albumName: match.albumName,
        instrumental: Boolean(match.instrumental),
        plainLyrics: match.plainLyrics || undefined,
        syncedLyrics: match.syncedLyrics || undefined,
      };
    } catch {
      return null;
    }
  });
}
