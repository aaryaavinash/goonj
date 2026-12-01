import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Edit3,
  ListMusic,
  Play,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Artwork } from '../components/common/Artwork';
import { EmptyState } from '../components/common/EmptyState';
import { TrackRowSkeleton } from '../components/common/Skeleton';
import { TrackRow } from '../components/music/TrackRow';
import {
  deleteUserPlaylist,
  getUserPlaylistById,
  removeTrackFromUserPlaylist,
  reorderUserPlaylistTracks,
  updateUserPlaylistMeta,
} from '../database/repositories/libraryRepository';
import { fetchPlaylistDetail } from '../services/music/musicApi';
import { usePlayer } from '../services/player/PlayerContext';
import type { Playlist, Track } from '../types/music';

export function PlaylistDetails({ onAddToPlaylist }: { onAddToPlaylist: (t: Track) => void }) {
  const { provider, id = '' } = useParams();
  const isLocal = !provider;
  const navigate = useNavigate();
  const { playList } = usePlayer();

  const [localPlaylist, setLocalPlaylist] = useState<Playlist | null>(null);
  const [loadingLocal, setLoadingLocal] = useState(isLocal);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const loadLocal = async () => {
    setLoadingLocal(true);
    const pl = await getUserPlaylistById(id);
    setLocalPlaylist(pl);
    if (pl) {
      setEditName(pl.name);
      setEditDesc(pl.description);
    }
    setLoadingLocal(false);
  };

  useEffect(() => {
    if (isLocal && id) {
      void loadLocal();
    }
  }, [isLocal, id]);

  const { data: remotePlaylist, isLoading: loadingRemote } = useQuery({
    queryKey: ['playlist', provider, id],
    queryFn: ({ signal }) => fetchPlaylistDetail(provider!, id, signal),
    enabled: !isLocal && Boolean(provider && id),
  });

  const playlist = isLocal ? localPlaylist : remotePlaylist ?? null;
  const isLoading = isLocal ? loadingLocal : loadingRemote;

  if (isLoading) {
    return (
      <div className="space-y-6 pb-10">
        <div className="h-52 rounded-2xl bg-zinc-200 dark:bg-[#15191D] animate-pulse" />
        <TrackRowSkeleton count={6} />
      </div>
    );
  }

  if (!playlist) {
    return (
      <EmptyState
        icon={ListMusic}
        title="Playlist not found"
        description="This playlist may have been deleted or is unavailable."
        action={
          <button
            type="button"
            onClick={() => navigate('/playlists')}
            className="px-4 py-2 rounded-lg bg-[#B7FF3C] text-[#080A0C] text-xs font-semibold"
          >
            Back to Playlists
          </button>
        }
      />
    );
  }

  const tracks = playlist.tracks ?? [];
  const grid = playlist.artworkGrid && playlist.artworkGrid.length >= 4 ? playlist.artworkGrid : null;

  const handleSaveMeta = async (e: FormEvent) => {
    e.preventDefault();
    await updateUserPlaylistMeta(playlist.id, editName, editDesc);
    setEditing(false);
    await loadLocal();
  };

  const handleDelete = async () => {
    await deleteUserPlaylist(playlist.id);
    navigate('/playlists');
  };

  const handleRemoveTrack = async (trackId: string) => {
    await removeTrackFromUserPlaylist(playlist.id, trackId);
    await loadLocal();
  };

  const handleMove = async (fromIdx: number, dir: -1 | 1) => {
    await reorderUserPlaylistTracks(playlist.id, fromIdx, fromIdx + dir);
    await loadLocal();
  };

  return (
    <div className="space-y-8 pb-10">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white"
      >
        <ArrowLeft size={14} />
        <span>Back</span>
      </button>

      <section className="rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-6 sm:p-8 flex flex-col sm:flex-row items-center sm:items-end gap-6">
        <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-xl overflow-hidden shrink-0 border border-zinc-200 dark:border-[#282E33]">
          {grid ? (
            <div className="grid grid-cols-2 grid-rows-2 w-full h-full">
              {grid.slice(0, 4).map((url, idx) => (
                <Artwork key={idx} src={url} alt={playlist.name} className="w-full h-full object-cover" />
              ))}
            </div>
          ) : (
            <Artwork
              src={playlist.artworkUrl}
              alt={playlist.name}
              kind="playlist"
              className="w-full h-full object-cover"
              iconSize={40}
            />
          )}
        </div>

        <div className="flex-1 min-w-0 text-center sm:text-left space-y-3">
          <p className="text-xs font-semibold text-[#54E68A]">
            {isLocal ? 'Local Playlist' : `${playlist.provider} Playlist`}
          </p>

          {editing ? (
            <form onSubmit={(e) => void handleSaveMeta(e)} className="space-y-2 max-w-md">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-1.5 text-sm rounded-lg border border-zinc-300 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316]"
              />
              <input
                type="text"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                placeholder="Description..."
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-zinc-300 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316]"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-[#B7FF3C] text-[#080A0C] text-xs font-semibold"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-300 dark:border-[#282E33] text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white">
                {playlist.name}
              </h1>
              {playlist.description && (
                <p className="text-sm text-zinc-600 dark:text-[#A4A9B0] max-w-2xl">
                  {playlist.description}
                </p>
              )}
              <p className="text-xs text-zinc-500 dark:text-[#A4A9B0]">
                {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
                {playlist.creatorName ? ` · Created by ${playlist.creatorName}` : ''}
              </p>
            </>
          )}

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => playList(tracks, 0, false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B7FF3C] text-[#080A0C] text-sm font-semibold disabled:opacity-40"
            >
              <Play size={16} fill="currentColor" />
              <span>Play</span>
            </button>
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => playList(tracks, 0, true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-zinc-300 dark:border-[#282E33] bg-zinc-50 dark:bg-[#1B2025] text-sm font-medium disabled:opacity-40"
            >
              <Shuffle size={15} />
              <span>Shuffle</span>
            </button>

            {isLocal && (
              <>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  aria-label="Edit playlist details"
                  className="p-2.5 rounded-full border border-zinc-300 dark:border-[#282E33] text-zinc-600 dark:text-[#A4A9B0] hover:text-white"
                >
                  <Edit3 size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  aria-label="Delete playlist"
                  className="p-2.5 rounded-full border border-zinc-300 dark:border-[#282E33] text-zinc-600 dark:text-[#A4A9B0] hover:text-red-400"
                >
                  <Trash2 size={15} />
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {tracks.length === 0 ? (
        <EmptyState
          icon={ListMusic}
          title="Playlist is empty"
          description="Use the + button on any song in Search, Trending, or Home to add songs to this playlist."
        />
      ) : (
        <div className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] divide-y divide-zinc-200 dark:divide-[#282E33]">
          {tracks.map((track, idx) => (
            <TrackRow
              key={`${track.id}-${idx}`}
              track={track}
              index={idx}
              listContext={tracks}
              onAddToPlaylist={onAddToPlaylist}
              extraRight={
                isLocal ? (
                  <div className="flex items-center gap-0.5 mr-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void handleMove(idx, -1)}
                      aria-label="Move track up"
                      className="p-1 text-zinc-400 hover:text-white disabled:opacity-25"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === tracks.length - 1}
                      onClick={() => void handleMove(idx, 1)}
                      aria-label="Move track down"
                      className="p-1 text-zinc-400 hover:text-white disabled:opacity-25"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveTrack(track.id)}
                      aria-label={`Remove ${track.title}`}
                      className="p-1 text-zinc-400 hover:text-red-400"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ) : null
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
