import { useQuery } from '@tanstack/react-query';
import { Flame, Play } from 'lucide-react';
import { useState } from 'react';
import { AlbumCard } from '../components/music/AlbumCard';
import { ArtistCard } from '../components/music/ArtistCard';
import { PlaylistCard } from '../components/music/PlaylistCard';
import { TrackRow } from '../components/music/TrackRow';
import { CardSkeletonGrid, TrackRowSkeleton } from '../components/common/Skeleton';
import { fetchTrending } from '../services/music/musicApi';
import { usePlayer } from '../services/player/PlayerContext';
import type { Track } from '../types/music';

const GENRE_OPTIONS = ['All', 'Electronic', 'Hip-Hop/Rap', 'Pop', 'Rock', 'Lo-Fi', 'Ambient', 'Jazz'];
const TIME_OPTIONS: { id: 'week' | 'month' | 'allTime'; label: string }[] = [
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'allTime', label: 'All Time' },
];

export function Trending({ onAddToPlaylist }: { onAddToPlaylist: (t: Track) => void }) {
  const { playList } = usePlayer();
  const [genre, setGenre] = useState('All');
  const [timeRange, setTimeRange] = useState<'week' | 'month' | 'allTime'>('week');

  const { data, isLoading } = useQuery({
    queryKey: ['trending', genre, timeRange],
    queryFn: ({ signal }) => fetchTrending(genre, timeRange, signal),
    staleTime: 4 * 60 * 1000,
  });

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#B7FF3C] text-xs font-semibold mb-1">
            <Flame size={15} />
            <span>Live Provider Feed</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
            Trending Music
          </h1>
          <p className="text-sm text-zinc-500 dark:text-[#A4A9B0] mt-1">
            Trending songs, playlists, artists, and albums from connected providers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-[#15191D] border border-zinc-200 dark:border-[#282E33]">
            {TIME_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTimeRange(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  timeRange === t.id
                    ? 'bg-[#B7FF3C] text-[#080A0C]'
                    : 'text-zinc-600 dark:text-[#A4A9B0] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {data?.tracks && data.tracks.length > 0 && (
            <button
              type="button"
              onClick={() => playList(data.tracks, 0)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#B7FF3C] text-[#080A0C] text-xs font-semibold hover:brightness-95"
            >
              <Play size={14} fill="currentColor" />
              <span>Play All</span>
            </button>
          )}
        </div>
      </div>

      {/* Genre filter strip */}
      <div className="flex flex-wrap gap-2">
        {GENRE_OPTIONS.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGenre(g)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              genre === g
                ? 'border-[#B7FF3C] bg-[#B7FF3C]/12 text-zinc-900 dark:text-[#B7FF3C]'
                : 'border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] text-zinc-600 dark:text-[#A4A9B0]'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {/* Trending Songs */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Trending Songs</h2>
        {isLoading ? (
          <TrackRowSkeleton count={8} />
        ) : (
          <div className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] divide-y divide-zinc-200 dark:divide-[#282E33]">
            {(data?.tracks ?? []).map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                listContext={data?.tracks ?? []}
                onAddToPlaylist={onAddToPlaylist}
              />
            ))}
          </div>
        )}
      </section>

      {/* Popular Artists */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Popular Artists</h2>
        {isLoading ? (
          <CardSkeletonGrid count={6} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {(data?.artists ?? []).slice(0, 6).map((artist) => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        )}
      </section>

      {/* Trending Albums */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Trending Albums</h2>
        {isLoading ? (
          <CardSkeletonGrid count={6} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {(data?.albums ?? []).slice(0, 6).map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        )}
      </section>

      {/* Trending Playlists */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Trending Playlists</h2>
        {isLoading ? (
          <CardSkeletonGrid count={6} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {(data?.playlists ?? []).slice(0, 6).map((pl) => (
              <PlaylistCard key={pl.id} playlist={pl} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
