import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Compass, Play, Shuffle } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { CardSkeletonGrid, TrackRowSkeleton } from '../components/common/Skeleton';
import { AlbumCard } from '../components/music/AlbumCard';
import { TrackRow } from '../components/music/TrackRow';
import { fetchGenreDetail } from '../services/music/musicApi';
import { usePlayer } from '../services/player/PlayerContext';
import type { Track } from '../types/music';

export function GenreDetails({ onAddToPlaylist }: { onAddToPlaylist: (t: Track) => void }) {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const { playList } = usePlayer();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['genre', slug],
    queryFn: ({ signal }) => fetchGenreDetail(slug, signal),
    enabled: Boolean(slug),
  });

  if (isLoading) {
    return (
      <div className="space-y-6 pb-10">
        <div className="h-40 rounded-2xl bg-zinc-200 dark:bg-[#15191D] animate-pulse" />
        <TrackRowSkeleton count={8} />
      </div>
    );
  }

  if (isError || !data?.genre) {
    return (
      <EmptyState
        icon={Compass}
        title="Genre not found"
        description="This genre could not be loaded."
        action={
          <button
            type="button"
            onClick={() => navigate('/genres')}
            className="px-4 py-2 rounded-lg bg-[#B7FF3C] text-[#080A0C] text-xs font-semibold"
          >
            Browse Genres
          </button>
        }
      />
    );
  }

  const { genre, tracks, albums } = data;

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

      <section
        style={{
          background: `linear-gradient(135deg, ${genre.accentFrom}, ${genre.accentTo})`,
        }}
        className="rounded-2xl border border-white/10 p-6 sm:p-8 text-white space-y-3"
      >
        <p className="text-xs font-semibold text-white/80">Genre Channel</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold">{genre.name}</h1>
        <p className="text-sm text-white/85 max-w-2xl">{genre.description}</p>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            disabled={tracks.length === 0}
            onClick={() => playList(tracks, 0, false)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B7FF3C] text-[#080A0C] text-sm font-semibold disabled:opacity-40"
          >
            <Play size={16} fill="currentColor" />
            <span>Play {genre.name}</span>
          </button>
          <button
            type="button"
            disabled={tracks.length === 0}
            onClick={() => playList(tracks, 0, true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-black/30 border border-white/20 text-white text-sm font-medium disabled:opacity-40"
          >
            <Shuffle size={15} />
            <span>Shuffle</span>
          </button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Tracks</h2>
        {tracks.length === 0 ? (
          <EmptyState
            icon={Compass}
            title="No tracks found"
            description="No tracks were returned for this genre right now."
          />
        ) : (
          <div className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] divide-y divide-zinc-200 dark:divide-[#282E33]">
            {tracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                listContext={tracks}
                onAddToPlaylist={onAddToPlaylist}
              />
            ))}
          </div>
        )}
      </section>

      {albums.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Featured Albums</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
