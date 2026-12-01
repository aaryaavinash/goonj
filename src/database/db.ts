import Dexie, { Table } from 'dexie';
import { Playlist, RepeatMode, Track } from '../types/music';

export interface LikedSongRecord {
  id: string;
  track: Track;
  likedAt: number;
}

export interface UserPlaylistRecord {
  id: string;
  name: string;
  description: string;
  tracks: Track[];
  createdAt: number;
  updatedAt: number;
}

export interface RecentlyPlayedRecord {
  id?: number;
  trackId: string;
  track: Track;
  playedAt: number;
}

export interface SearchHistoryRecord {
  id?: number;
  query: string;
  searchedAt: number;
}

export interface SavedQueueState {
  id: 'current';
  queue: Track[];
  currentIndex: number;
  currentTimeSec: number;
  repeatMode: RepeatMode;
  isShuffled: boolean;
  updatedAt: number;
}

export interface CachedMetadataRecord {
  key: string;
  payload: unknown;
  expiresAt: number;
}

export interface LyricsOffsetRecord {
  trackId: string;
  offsetMs: number;
  updatedAt: number;
}

class MelodyXDatabase extends Dexie {
  likedSongs!: Table<LikedSongRecord, string>;
  playlists!: Table<UserPlaylistRecord, string>;
  recentlyPlayed!: Table<RecentlyPlayedRecord, number>;
  searchHistory!: Table<SearchHistoryRecord, number>;
  queueState!: Table<SavedQueueState, string>;
  metadataCache!: Table<CachedMetadataRecord, string>;
  lyricsOffsets!: Table<LyricsOffsetRecord, string>;

  constructor() {
    super('MelodyXBrowserDB');
    this.version(1).stores({
      likedSongs: 'id, likedAt',
      playlists: 'id, updatedAt',
      recentlyPlayed: '++id, trackId, playedAt',
      searchHistory: '++id, query, searchedAt',
      queueState: 'id',
      metadataCache: 'key, expiresAt',
    });
    this.version(2).stores({
      likedSongs: 'id, likedAt',
      playlists: 'id, updatedAt',
      recentlyPlayed: '++id, trackId, playedAt',
      searchHistory: '++id, query, searchedAt',
      queueState: 'id',
      metadataCache: 'key, expiresAt',
      lyricsOffsets: 'trackId, updatedAt',
    });
  }
}

export const db = new MelodyXDatabase();

export function toPlaylistModel(record: UserPlaylistRecord): Playlist {
  const artworkGrid = Array.from(
    new Set(
      record.tracks
        .map((t) => t.artworkUrl)
        .filter((u): u is string => Boolean(u))
    )
  ).slice(0, 4);

  return {
    id: record.id,
    provider: 'local',
    name: record.name,
    description: record.description,
    artworkUrl: artworkGrid[0],
    artworkGrid,
    creatorName: 'You',
    trackCount: record.tracks.length,
    tracks: record.tracks,
    isUserCreated: true,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}
