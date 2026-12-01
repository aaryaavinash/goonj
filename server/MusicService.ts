import { EXPLORE_GENRES } from '../src/config/appConfig';
import type {
  Album,
  Artist,
  HomeFeedData,
  LyricsData,
  Playlist,
  ProviderStatus,
  SearchResults,
  Track,
} from '../src/types/music';
import {
  getAppleAlbumDetail,
  getAppleArtistDetail,
  searchAppleAlbums,
  searchAppleArtists,
  searchAppleTracks,
} from './providers/AppleSearchProvider';
import {
  getAudiusArtistDetail,
  getAudiusPlaylistDetail,
  getAudiusTrack,
  getAudiusTrendingPlaylists,
  getAudiusTrendingTracks,
  searchAudiusArtists,
  searchAudiusPlaylists,
  searchAudiusTracks,
} from './providers/AudiusProvider';
import {
  getJamendoTrending,
  isJamendoConfigured,
  searchJamendoTracks,
} from './providers/JamendoProvider';
import { getLyricsFromLrclib } from './providers/LrclibProvider';
import {
  searchMusicBrainzArtists,
  searchMusicBrainzReleases,
} from './providers/MusicBrainzProvider';
import { getYouTubeMusicStatus } from './providers/YouTubeMusicProvider';

export function getAllProviderStatuses(): ProviderStatus[] {
  const jamendoConfigured = isJamendoConfigured();
  return [
    {
      id: 'audius',
      name: 'Audius Discovery API',
      available: true,
      configured: true,
      statusLabel: 'Connected (Full Streaming)',
      capabilities: [
        'Full-length audio streaming',
        'Trending tracks & playlists',
        'Track, artist & playlist search',
        'High-res artwork',
      ],
      limitations:
        'Catalog consists of independent and creator-published tracks on the Audius network.',
      docsUrl: 'https://docs.audius.co/api/',
    },
    {
      id: 'apple',
      name: 'Apple Search API',
      available: true,
      configured: true,
      statusLabel: 'Connected (Metadata & 30s Previews)',
      capabilities: [
        'Global catalog metadata search',
        'Albums & artist discographies',
        '600x600 album artwork',
        '30-second AAC audio previews',
      ],
      limitations:
        'Provides metadata and 30-second previews only — not full-length audio streaming.',
      docsUrl: 'https://performance-partners.apple.com/search-api',
    },
    {
      id: 'lrclib',
      name: 'LRCLIB Lyrics API',
      available: true,
      configured: true,
      statusLabel: 'Connected (Synced & Plain Lyrics)',
      capabilities: ['Timed LRC lyrics', 'Plain text lyrics', 'Instrumental flags'],
      limitations: 'Community-indexed lyrics database; availability varies per track.',
      docsUrl: 'https://lrclib.net/',
    },
    {
      id: 'musicbrainz',
      name: 'MusicBrainz & Cover Art Archive',
      available: true,
      configured: true,
      statusLabel: 'Connected (Rate-Limited Metadata)',
      capabilities: ['Artist disambiguation', 'Release metadata', 'Cover Art Archive artwork'],
      limitations: 'Strict 1 request/second rate limit; metadata and artwork only (no audio).',
      docsUrl: 'https://musicbrainz.org/doc/MusicBrainz_API',
    },
    {
      id: 'jamendo',
      name: 'Jamendo API v3.0',
      available: jamendoConfigured,
      configured: jamendoConfigured,
      statusLabel: jamendoConfigured
        ? 'Connected (Creative Commons Streaming)'
        : 'Requires JAMENDO_CLIENT_ID',
      capabilities: ['Creative Commons full streaming', 'Popularity charts', 'Tag search'],
      limitations: jamendoConfigured
        ? 'Creative Commons licensed independent catalog.'
        : 'Requires server-side JAMENDO_CLIENT_ID environment variable to activate.',
      docsUrl: 'https://developer.jamendo.com/v3.0/docs',
    },
    getYouTubeMusicStatus(),
  ];
}

export async function getHomeFeed(): Promise<HomeFeedData> {
  const [audiusTracksRes, audiusPlaylistsRes, appleAlbumsRes, jamendoRes] =
    await Promise.allSettled([
      getAudiusTrendingTracks(undefined, 'week', 18),
      getAudiusTrendingPlaylists(10),
      searchAppleAlbums('2025 new music', 10),
      getJamendoTrending(6),
    ]);

  const audiusTracks =
    audiusTracksRes.status === 'fulfilled' ? audiusTracksRes.value : [];
  const jamendoTracks = jamendoRes.status === 'fulfilled' ? jamendoRes.value : [];
  const trendingTracks = [...audiusTracks, ...jamendoTracks];

  const popularPlaylists =
    audiusPlaylistsRes.status === 'fulfilled' ? audiusPlaylistsRes.value : [];

  // Derive popular artists from trending tracks with profile artwork (deduplicated)
  const seenArtists = new Set<string>();
  const popularArtists: Artist[] = [];
  for (const t of trendingTracks) {
    if (!t.artistId || seenArtists.has(t.artistId)) continue;
    seenArtists.add(t.artistId);
    popularArtists.push({
      id: t.artistId,
      provider: t.provider,
      providerArtistId: t.artistId.split(':')[1] ?? t.artistId,
      name: t.artist,
      imageUrl: t.artworkUrl,
      genres: t.genre ? [t.genre] : undefined,
    });
    if (popularArtists.length >= 12) break;
  }

  const newReleases =
    appleAlbumsRes.status === 'fulfilled' ? appleAlbumsRes.value : [];

  return {
    trendingTracks,
    popularPlaylists,
    popularArtists,
    newReleases,
    providerStatuses: getAllProviderStatuses(),
  };
}

export async function searchAllProviders(
  query: string,
  category = 'all'
): Promise<SearchResults> {
  const q = query.trim();
  if (!q) {
    return {
      query: '',
      tracks: [],
      artists: [],
      albums: [],
      playlists: [],
      providerWarnings: [],
    };
  }

  const warnings: string[] = [];
  const wantTracks = category === 'all' || category === 'songs';
  const wantArtists = category === 'all' || category === 'artists';
  const wantAlbums = category === 'all' || category === 'albums';
  const wantPlaylists = category === 'all' || category === 'playlists';

  const [
    audiusTracksR,
    appleTracksR,
    jamendoTracksR,
    audiusArtistsR,
    appleArtistsR,
    appleAlbumsR,
    audiusPlaylistsR,
    mbArtistsR,
    mbReleasesR,
  ] = await Promise.allSettled([
    wantTracks ? searchAudiusTracks(q, 18) : Promise.resolve([]),
    wantTracks ? searchAppleTracks(q, 12) : Promise.resolve([]),
    wantTracks && isJamendoConfigured() ? searchJamendoTracks(q, 10) : Promise.resolve([]),
    wantArtists ? searchAudiusArtists(q, 10) : Promise.resolve([]),
    wantArtists ? searchAppleArtists(q, 8) : Promise.resolve([]),
    wantAlbums ? searchAppleAlbums(q, 14) : Promise.resolve([]),
    wantPlaylists ? searchAudiusPlaylists(q, 10) : Promise.resolve([]),
    wantArtists && category === 'artists' ? searchMusicBrainzArtists(q, 5) : Promise.resolve([]),
    wantAlbums && category === 'albums' ? searchMusicBrainzReleases(q, 5) : Promise.resolve([]),
  ]);

  if (audiusTracksR.status === 'rejected') warnings.push('Audius search temporarily unavailable.');
  if (appleTracksR.status === 'rejected') warnings.push('Apple Search API temporarily unavailable.');

  const tracks: Track[] = [
    ...(audiusTracksR.status === 'fulfilled' ? audiusTracksR.value : []),
    ...(jamendoTracksR.status === 'fulfilled' ? jamendoTracksR.value : []),
    ...(appleTracksR.status === 'fulfilled' ? appleTracksR.value : []),
  ];

  const artistsMap = new Map<string, Artist>();
  const rawArtists = [
    ...(audiusArtistsR.status === 'fulfilled' ? audiusArtistsR.value : []),
    ...(appleArtistsR.status === 'fulfilled' ? appleArtistsR.value : []),
    ...(mbArtistsR.status === 'fulfilled' ? mbArtistsR.value : []),
  ];
  for (const a of rawArtists) {
    if (!artistsMap.has(a.id)) artistsMap.set(a.id, a);
  }

  const albums: Album[] = [
    ...(appleAlbumsR.status === 'fulfilled' ? appleAlbumsR.value : []),
    ...(mbReleasesR.status === 'fulfilled' ? mbReleasesR.value : []),
  ];

  const playlists: Playlist[] =
    audiusPlaylistsR.status === 'fulfilled' ? audiusPlaylistsR.value : [];

  return {
    query: q,
    tracks,
    artists: Array.from(artistsMap.values()),
    albums,
    playlists,
    providerWarnings: warnings,
  };
}

export async function getTrendingByFilter(
  genre?: string,
  time: 'week' | 'month' | 'allTime' = 'week'
): Promise<{
  tracks: Track[];
  playlists: Playlist[];
  artists: Artist[];
  albums: Album[];
}> {
  const [tracksR, playlistsR, albumsR] = await Promise.allSettled([
    getAudiusTrendingTracks(genre, time, 24),
    getAudiusTrendingPlaylists(10),
    searchAppleAlbums(genre && genre !== 'All' ? `${genre} music` : 'top hits', 10),
  ]);

  const tracks = tracksR.status === 'fulfilled' ? tracksR.value : [];
  const playlists = playlistsR.status === 'fulfilled' ? playlistsR.value : [];
  const albums = albumsR.status === 'fulfilled' ? albumsR.value : [];

  const artistMap = new Map<string, Artist>();
  for (const t of tracks) {
    if (t.artistId && !artistMap.has(t.artistId)) {
      artistMap.set(t.artistId, {
        id: t.artistId,
        provider: t.provider,
        providerArtistId: t.artistId.split(':')[1] ?? t.artistId,
        name: t.artist,
        imageUrl: t.artworkUrl,
        genres: t.genre ? [t.genre] : undefined,
      });
    }
  }

  return {
    tracks,
    playlists,
    artists: Array.from(artistMap.values()).slice(0, 12),
    albums,
  };
}

export async function getGenreFeed(slug: string): Promise<{
  genre: (typeof EXPLORE_GENRES)[number] | null;
  tracks: Track[];
  albums: Album[];
}> {
  const genre = EXPLORE_GENRES.find((g) => g.slug === slug) ?? null;
  if (!genre) {
    return { genre: null, tracks: [], albums: [] };
  }

  const [audiusByGenreR, audiusSearchR, appleTracksR, appleAlbumsR] =
    await Promise.allSettled([
      genre.audiusGenre
        ? getAudiusTrendingTracks(genre.audiusGenre, 'month', 14)
        : Promise.resolve([]),
      searchAudiusTracks(genre.searchTerm, 12),
      searchAppleTracks(genre.searchTerm, 10),
      searchAppleAlbums(genre.searchTerm, 10),
    ]);

  const trackMap = new Map<string, Track>();
  for (const res of [audiusByGenreR, audiusSearchR, appleTracksR]) {
    if (res.status === 'fulfilled') {
      for (const t of res.value) {
        if (!trackMap.has(t.id)) trackMap.set(t.id, t);
      }
    }
  }

  return {
    genre,
    tracks: Array.from(trackMap.values()),
    albums: appleAlbumsR.status === 'fulfilled' ? appleAlbumsR.value : [],
  };
}

export async function getUnifiedArtist(provider: string, id: string) {
  if (provider === 'audius') {
    return getAudiusArtistDetail(id);
  }
  if (provider === 'apple') {
    return getAppleArtistDetail(id);
  }
  return null;
}

export async function getUnifiedAlbum(provider: string, id: string) {
  if (provider === 'apple') {
    return getAppleAlbumDetail(id);
  }
  if (provider === 'audius') {
    const pl = await getAudiusPlaylistDetail(id);
    if (!pl) return null;
    return {
      album: {
        id: pl.id,
        provider: 'audius' as const,
        providerAlbumId: id,
        title: pl.name,
        artist: pl.creatorName || 'Audius Artist',
        artworkUrl: pl.artworkUrl,
        trackCount: pl.trackCount,
      },
      tracks: pl.tracks ?? [],
    };
  }
  return null;
}

export async function getUnifiedPlaylist(provider: string, id: string) {
  if (provider === 'audius') {
    return getAudiusPlaylistDetail(id);
  }
  return null;
}

export async function getUnifiedTrack(provider: string, id: string) {
  if (provider === 'audius') {
    return getAudiusTrack(id);
  }
  return null;
}

export async function getUnifiedLyrics(
  trackName: string,
  artistName: string
): Promise<LyricsData | null> {
  const { defaultLyricsOrchestrator } = await import('./lyrics/LyricsOrchestrator');
  const res = await defaultLyricsOrchestrator.lookupTrackLyrics({
    title: trackName,
    artist: artistName,
  });
  if (!res.lyrics) {
    return getLyricsFromLrclib(trackName, artistName);
  }
  return {
    provider: 'lrclib',
    trackName: res.lyrics.trackName,
    artistName: res.lyrics.artistName,
    albumName: res.lyrics.albumName,
    instrumental: res.lyrics.instrumental,
    plainLyrics: res.lyrics.plainText,
    syncedLyrics: res.lyrics.rawSyncedLrc,
  };
}
