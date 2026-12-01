export type ProviderId =
  | 'audius'
  | 'apple'
  | 'jamendo'
  | 'musicbrainz'
  | 'lrclib'
  | 'youtube-music';

export type StreamCapability = 'full' | 'preview-30s' | 'metadata-only' | 'unsupported';

export interface ProviderStatus {
  id: ProviderId;
  name: string;
  available: boolean;
  configured: boolean;
  statusLabel: string;
  capabilities: string[];
  limitations: string;
  docsUrl: string;
}

export interface Track {
  id: string;
  provider: ProviderId;
  providerTrackId: string;
  title: string;
  artist: string;
  artistId?: string;
  album?: string;
  albumId?: string;
  artworkUrl?: string;
  durationSec: number;
  genre?: string;
  releaseDate?: string;
  streamUrl?: string;
  streamCapability: StreamCapability;
  isPreviewOnly?: boolean;
  permalink?: string;
  isrc?: string;
}

export interface Artist {
  id: string;
  provider: ProviderId;
  providerArtistId: string;
  name: string;
  bio?: string;
  imageUrl?: string;
  bannerUrl?: string;
  location?: string;
  followerCount?: number;
  trackCount?: number;
  genres?: string[];
  verified?: boolean;
}

export interface Album {
  id: string;
  provider: ProviderId;
  providerAlbumId: string;
  title: string;
  artist: string;
  artistId?: string;
  artworkUrl?: string;
  releaseDate?: string;
  releaseYear?: number;
  trackCount?: number;
  genre?: string;
  isSingle?: boolean;
}

export interface Playlist {
  id: string;
  provider: ProviderId | 'local';
  providerPlaylistId?: string;
  name: string;
  description: string;
  artworkUrl?: string;
  artworkGrid?: string[];
  creatorName?: string;
  trackCount: number;
  tracks?: Track[];
  isUserCreated?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export interface LyricsData {
  provider: 'lrclib';
  trackName: string;
  artistName: string;
  albumName?: string;
  instrumental: boolean;
  plainLyrics?: string;
  syncedLyrics?: string;
}

export interface SearchResults {
  query: string;
  tracks: Track[];
  artists: Artist[];
  albums: Album[];
  playlists: Playlist[];
  providerWarnings: string[];
}

export interface HomeFeedData {
  trendingTracks: Track[];
  popularPlaylists: Playlist[];
  popularArtists: Artist[];
  newReleases: Album[];
  providerStatuses: ProviderStatus[];
}

import type { AmbientSettings } from './ambient';

export type RepeatMode = 'off' | 'all' | 'one';
export type ThemePreference = 'dark' | 'light' | 'system';

export interface PlayerPreferences {
  theme: ThemePreference;
  autoplay: boolean;
  defaultVolume: number;
  shuffle: boolean;
  repeat: RepeatMode;
  crossfadeSec: number;
  lyricsMode?: 'cinematic' | 'karaoke' | 'minimal';
  lyricsFontSize?: 'sm' | 'md' | 'lg';
  lyricsAlignment?: 'left' | 'center';
  showTranslation?: boolean;
  showRomanization?: boolean;
  ambient?: AmbientSettings;
}
