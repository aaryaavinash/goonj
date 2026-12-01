import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Check, Disc3, ListPlus, Play, Shuffle } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Artwork } from '../components/common/Artwork';
import { EmptyState } from '../components/common/EmptyState';
import { TrackRowSkeleton } from '../components/common/Skeleton';
import { TrackRow } from '../components/music/TrackRow';
import { createUserPlaylist } from '../database/repositories/libraryRepository';
import { fetchAlbumDetail } from '../services/music/musicApi';
import { usePlayer } from '../services/player/PlayerContext';
import type { Track } from '../types/music';
import { formatReleaseYear } from '../utils/format';

export function AlbumDetails({ onAddToPlaylist }: { onAddToPlaylist: (t: Track) => void }) {
  const { provider = 'apple', id = '' } = useParams();
  const navigate = useNavigate();
  const { playList } = usePlayer();
  const [savedToLibrary, setSavedToLibrary] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['album', provider, id],
    queryFn: ({ signal }) => fetchAlbumDetail(provider, id, signal),
    enabled: Boolean(provider && id),
  });

  if (isLoading) {
    return (
      <div className="space-y-6 pb-10">
        <div className="h-56 rounded-2xl bg-zinc-200 dark:bg-[#15191D] animate-pulse" />
        <TrackRowSkeleton count={8} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <EmptyState
        icon={Disc3}
        title="Album unavailable"
        description={
          error instanceof Error ? error.message : 'Could not load album tracklist.'
        }
        action={
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-4 py-2 rounded-lg bg-[#B7FF3C] text-[#080A0C] text-xs font-semibold"
          >
            Go Back
          </button>
        }
      />
    );
  }

  const { album, tracks } = data;
  const year = formatReleaseYear(album.releaseDate, album.releaseYear);
  const artistLink = album.artistId
    ? `/artist/${album.artistId.split(':')[0]}/${album.artistId.split(':')[1]}`
    : null;

  const handleSaveAlbum = async () => {
    await createUserPlaylist(
      `${album.title} — ${album.artist}`,
      `Saved album (${year || 'Release'})`,
      tracks
    );
    setSavedToLibrary(true);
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

      {/* Album Header */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-6 sm:p-8 flex flex-col sm:flex-row items-center sm:items-end gap-6">
        <Artwork
          src={album.artworkUrl}
          alt={album.title}
          kind="album"
          className="w-40 h-40 sm:w-48 sm:h-48 rounded-xl shadow-xl"
          iconSize={44}
        />

        <div className="flex-1 min-w-0 text-center sm:text-left space-y-3">
          <p className="text-xs font-semibold text-[#54E68A]">
            Album {album.genre ? `· ${album.genre}` : ''}
          </p>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white">
            {album.title}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-[#A4A9B0]">
            {artistLink ? (
              <Link to={artistLink} className="font-semibold text-zinc-900 dark:text-white hover:underline">
                {album.artist}
              </Link>
            ) : (
              <span className="font-semibold text-zinc-900 dark:text-white">{album.artist}</span>
            )}
            {year ? ` · ${year}` : ''}
            {` · ${tracks.length} tracks`}
          </p>

          {album.provider === 'apple' && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Apple Search provides 30-second audio previews for catalog tracks.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-1">
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => playList(tracks, 0, false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B7FF3C] text-[#080A0C] text-sm font-semibold disabled:opacity-40 hover:brightness-95"
            >
              <Play size={16} fill="currentColor" />
              <span>Play Album</span>
            </button>
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => playList(tracks, 0, true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-zinc-300 dark:border-[#282E33] bg-zinc-50 dark:bg-[#1B2025] text-zinc-900 dark:text-white text-sm font-medium disabled:opacity-40"
            >
              <Shuffle size={15} />
              <span>Shuffle</span>
            </button>
            <button
              type="button"
              disabled={tracks.length === 0 || savedToLibrary}
              onClick={() => void handleSaveAlbum()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-zinc-300 dark:border-[#282E33] bg-zinc-50 dark:bg-[#1B2025] text-zinc-900 dark:text-white text-sm font-medium disabled:opacity-70"
            >
              {savedToLibrary ? <Check size={15} className="text-[#54E68A]" /> : <ListPlus size={15} />}
              <span>{savedToLibrary ? 'Added to Library' : 'Add to Library'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Tracklist */}
      <section className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] divide-y divide-zinc-200 dark:divide-[#282E33]">
        {tracks.map((track, idx) => (
          <TrackRow
            key={track.id}
            track={track}
            index={idx}
            listContext={tracks}
            onAddToPlaylist={onAddToPlaylist}
          />
        ))}
      </section>
    </div>
  );
}
