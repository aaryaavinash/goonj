import { APP_CONFIG } from '../../config/appConfig';
import type { AmbientSettings } from '../../types/ambient';
import { PlayerPreferences, Playlist, RepeatMode, Track } from '../../types/music';
import { db, SavedQueueState, toPlaylistModel, UserPlaylistRecord } from '../db';

const PREFS_KEY = 'melodyx_preferences_v1';

export const DEFAULT_AMBIENT_SETTINGS: AmbientSettings = {
  enabled: true,
  mode: 'artwork',
  performance: 'balanced',
  intensity: 0.72,
  brightness: 1.0,
  blur: 72,
  audioReactive: true,
  bassSensitivity: 1.1,
  midSensitivity: 0.95,
  trebleSensitivity: 0.85,
  animationSpeed: 1.0,
  autoArtworkColors: true,
  manualColor: '#54E68A',
  particlesEnabled: false,
};

export const DEFAULT_PREFERENCES: PlayerPreferences = {
  theme: 'dark',
  autoplay: true,
  defaultVolume: APP_CONFIG.defaultVolume,
  shuffle: false,
  repeat: 'all',
  crossfadeSec: 0,
  lyricsMode: 'cinematic',
  lyricsFontSize: 'md',
  lyricsAlignment: 'left',
  showTranslation: true,
  showRomanization: true,
  ambient: DEFAULT_AMBIENT_SETTINGS,
};

export function loadPreferences(): PlayerPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<PlayerPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      ambient: {
        ...DEFAULT_AMBIENT_SETTINGS,
        ...(parsed.ambient ?? {}),
      },
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: PlayerPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

// Liked Songs
export async function getLikedSongs(): Promise<{ track: Track; likedAt: number }[]> {
  const rows = await db.likedSongs.orderBy('likedAt').reverse().toArray();
  return rows.map((r) => ({ track: r.track, likedAt: r.likedAt }));
}

export async function isTrackLiked(trackId: string): Promise<boolean> {
  const found = await db.likedSongs.get(trackId);
  return Boolean(found);
}

export async function toggleLikeTrack(track: Track): Promise<boolean> {
  const existing = await db.likedSongs.get(track.id);
  if (existing) {
    await db.likedSongs.delete(track.id);
    return false;
  }
  await db.likedSongs.put({ id: track.id, track, likedAt: Date.now() });
  return true;
}

export async function clearLikedSongs(): Promise<void> {
  await db.likedSongs.clear();
}

// User Playlists
export async function getUserPlaylists(): Promise<Playlist[]> {
  const rows = await db.playlists.orderBy('updatedAt').reverse().toArray();
  return rows.map(toPlaylistModel);
}

export async function getUserPlaylistById(id: string): Promise<Playlist | null> {
  const row = await db.playlists.get(id);
  return row ? toPlaylistModel(row) : null;
}

export async function createUserPlaylist(
  name: string,
  description = '',
  initialTracks: Track[] = []
): Promise<Playlist> {
  const now = Date.now();
  const record: UserPlaylistRecord = {
    id: `pl-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Untitled Playlist',
    description: description.trim(),
    tracks: initialTracks,
    createdAt: now,
    updatedAt: now,
  };
  await db.playlists.put(record);
  return toPlaylistModel(record);
}

export async function updateUserPlaylistMeta(
  id: string,
  name: string,
  description: string
): Promise<void> {
  const existing = await db.playlists.get(id);
  if (!existing) return;
  await db.playlists.put({
    ...existing,
    name: name.trim() || existing.name,
    description: description.trim(),
    updatedAt: Date.now(),
  });
}

export async function addTrackToUserPlaylist(playlistId: string, track: Track): Promise<boolean> {
  const existing = await db.playlists.get(playlistId);
  if (!existing) return false;
  if (existing.tracks.some((t) => t.id === track.id)) return false;
  await db.playlists.put({
    ...existing,
    tracks: [...existing.tracks, track],
    updatedAt: Date.now(),
  });
  return true;
}

export async function removeTrackFromUserPlaylist(
  playlistId: string,
  trackId: string
): Promise<void> {
  const existing = await db.playlists.get(playlistId);
  if (!existing) return;
  await db.playlists.put({
    ...existing,
    tracks: existing.tracks.filter((t) => t.id !== trackId),
    updatedAt: Date.now(),
  });
}

export async function reorderUserPlaylistTracks(
  playlistId: string,
  fromIndex: number,
  toIndex: number
): Promise<void> {
  const existing = await db.playlists.get(playlistId);
  if (!existing) return;
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= existing.tracks.length ||
    toIndex >= existing.tracks.length
  ) {
    return;
  }
  const next = [...existing.tracks];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  await db.playlists.put({
    ...existing,
    tracks: next,
    updatedAt: Date.now(),
  });
}

export async function deleteUserPlaylist(id: string): Promise<void> {
  await db.playlists.delete(id);
}

export async function clearAllUserPlaylists(): Promise<void> {
  await db.playlists.clear();
}

// Recently Played / Listening History
export async function recordTrackPlay(track: Track): Promise<void> {
  await db.recentlyPlayed.add({
    trackId: track.id,
    track,
    playedAt: Date.now(),
  });
  // Keep latest 150 history records
  const total = await db.recentlyPlayed.count();
  if (total > 150) {
    const oldest = await db.recentlyPlayed
      .orderBy('playedAt')
      .limit(total - 150)
      .primaryKeys();
    await db.recentlyPlayed.bulkDelete(oldest);
  }
}

export async function getRecentlyPlayed(limit = 40): Promise<{ track: Track; playedAt: number }[]> {
  const rows = await db.recentlyPlayed.orderBy('playedAt').reverse().limit(limit).toArray();
  return rows.map((r) => ({ track: r.track, playedAt: r.playedAt }));
}

export async function clearListeningHistory(): Promise<void> {
  await db.recentlyPlayed.clear();
}

// Search History
export async function recordSearchQuery(query: string): Promise<void> {
  const trimmed = query.trim();
  if (!trimmed) return;
  const existing = await db.searchHistory
    .filter((r) => r.query.toLowerCase() === trimmed.toLowerCase())
    .primaryKeys();
  if (existing.length > 0) {
    await db.searchHistory.bulkDelete(existing);
  }
  await db.searchHistory.add({ query: trimmed, searchedAt: Date.now() });
}

export async function getRecentSearches(limit = 10): Promise<string[]> {
  const rows = await db.searchHistory.orderBy('searchedAt').reverse().limit(limit).toArray();
  return rows.map((r) => r.query);
}

export async function clearSearchHistory(): Promise<void> {
  await db.searchHistory.clear();
}

// Queue State Persistence
export async function saveQueueState(state: {
  queue: Track[];
  currentIndex: number;
  currentTimeSec: number;
  repeatMode: RepeatMode;
  isShuffled: boolean;
}): Promise<void> {
  const record: SavedQueueState = {
    id: 'current',
    ...state,
    updatedAt: Date.now(),
  };
  await db.queueState.put(record);
}

export async function loadQueueState(): Promise<SavedQueueState | null> {
  const found = await db.queueState.get('current');
  return found ?? null;
}

export async function clearBrowserMetadataCache(): Promise<void> {
  await db.metadataCache.clear();
}

// Per-track Lyrics Sync Offset Persistence
export async function getTrackLyricsOffsetMs(trackId: string): Promise<number> {
  if (!trackId) return 0;
  try {
    const rec = await db.lyricsOffsets.get(trackId);
    return rec && Number.isFinite(rec.offsetMs) ? rec.offsetMs : 0;
  } catch {
    return 0;
  }
}

export async function saveTrackLyricsOffsetMs(trackId: string, offsetMs: number): Promise<void> {
  if (!trackId) return;
  const clamped = Math.max(-15_000, Math.min(15_000, Math.round(offsetMs)));
  if (clamped === 0) {
    await db.lyricsOffsets.delete(trackId).catch(() => {});
    return;
  }
  await db.lyricsOffsets.put({
    trackId,
    offsetMs: clamped,
    updatedAt: Date.now(),
  });
}
