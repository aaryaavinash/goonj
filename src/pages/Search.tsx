import { useQuery } from '@tanstack/react-query';
import { Clock, Search as SearchIcon, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { CardSkeletonGrid, TrackRowSkeleton } from '../components/common/Skeleton';
import { AlbumCard } from '../components/music/AlbumCard';
import { ArtistCard } from '../components/music/ArtistCard';
import { PlaylistCard } from '../components/music/PlaylistCard';
import { TrackRow } from '../components/music/TrackRow';
import { APP_CONFIG, EXPLORE_GENRES } from '../config/appConfig';
import {
  clearSearchHistory,
  getRecentSearches,
  recordSearchQuery,
} from '../database/repositories/libraryRepository';
import { searchCatalog } from '../services/music/musicApi';
import type { Track } from '../types/music';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'genres', label: 'Genres' },
] as const;

const SUGGESTED_TERMS = ['Electronic', 'Ambient', 'Lo-Fi', 'Jazz', 'Classical', 'Acoustic'];

export function Search({ onAddToPlaylist }: { onAddToPlaylist: (t: Track) => void }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';
  const [inputValue, setInputValue] = useState(initialQ);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQ);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]['id']>('all');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    setInputValue(initialQ);
  }, [initialQ]);

  useEffect(() => {
    getRecentSearches(8).then(setRecentSearches).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = inputValue.trim();
      setDebouncedQuery(trimmed);
      if (trimmed) {
        setSearchParams({ q: trimmed }, { replace: true });
        void recordSearchQuery(trimmed).then(() =>
          getRecentSearches(8).then(setRecentSearches)
        );
      } else {
        setSearchParams({}, { replace: true });
      }
    }, APP_CONFIG.searchDebounceMs);
    return () => window.clearTimeout(timer);
  }, [inputValue, setSearchParams]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['search', debouncedQuery, category],
    queryFn: ({ signal }) => searchCatalog(debouncedQuery, category, signal),
    enabled: debouncedQuery.length > 0 && category !== 'genres',
    staleTime: 2 * 60 * 1000,
  });

  const matchingGenres = useMemo(() => {
    const q = debouncedQuery.toLowerCase();
    if (!q) return EXPLORE_GENRES;
    return EXPLORE_GENRES.filter(
      (g) => g.name.toLowerCase().includes(q) || g.description.toLowerCase().includes(q)
    );
  }, [debouncedQuery]);

  const handleClearHistory = async () => {
    await clearSearchHistory();
    setRecentSearches([]);
  };

  return (
    <div className="space-y-7 pb-10">
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">Search</h1>

        <div className="relative max-w-2xl">
          <SearchIcon
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-[#A4A9B0] pointer-events-none"
          />
          <input
            type="search"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Search songs, artists, albums, playlists, or genres..."
            autoFocus
            className="w-full pl-11 pr-4 py-3 text-sm rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-[#A4A9B0] focus:outline-none focus:ring-2 focus:ring-[#B7FF3C]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#B7FF3C] text-[#080A0C]'
                    : 'bg-zinc-100 dark:bg-[#15191D] border border-zinc-200 dark:border-[#282E33] text-zinc-700 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty Query State: Recent & Suggested Searches */}
      {!debouncedQuery && category !== 'genres' && (
        <div className="space-y-7">
          {recentSearches.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock size={16} className="text-[#54E68A]" />
                  <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                    Recent Searches
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void handleClearHistory()}
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-[#A4A9B0] hover:text-red-400"
                >
                  <Trash2 size={13} />
                  <span>Clear history</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setInputValue(term)}
                    className="px-3.5 py-1.5 rounded-lg border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] hover:bg-zinc-100 dark:hover:bg-[#1B2025] text-xs font-medium text-zinc-800 dark:text-white"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
              Browse Popular Genres &amp; Queries
            </h2>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_TERMS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setInputValue(term)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] hover:border-[#B7FF3C]/60 text-xs font-medium text-zinc-700 dark:text-[#A4A9B0] hover:text-white"
                >
                  {term}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Genre Tab or Matching Genres */}
      {(category === 'genres' || (debouncedQuery && matchingGenres.length > 0 && category === 'all')) && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Genres</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {matchingGenres.map((g) => (
              <Link
                key={g.slug}
                to={`/genres/${g.slug}`}
                style={{
                  background: `linear-gradient(135deg, ${g.accentFrom}, ${g.accentTo})`,
                }}
                className="rounded-xl p-4 border border-white/10 hover:brightness-110 transition-all"
              >
                <p className="text-sm font-bold text-white">{g.name}</p>
                <p className="text-xs text-white/75 mt-1 line-clamp-2">{g.description}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Search Results */}
      {debouncedQuery && category !== 'genres' && (
        <div className="space-y-8">
          {isError && (
            <div className="rounded-xl border border-red-800 bg-red-950/30 p-4 text-sm text-red-200">
              {error instanceof Error ? error.message : 'Search failed.'}
            </div>
          )}

          {data?.providerWarnings && data.providerWarnings.length > 0 && (
            <div className="rounded-xl border border-amber-800/50 bg-amber-950/20 px-4 py-2.5 text-xs text-amber-200">
              {data.providerWarnings.join(' ')}
            </div>
          )}

          {(category === 'all' || category === 'songs') && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Songs</h2>
              {isLoading ? (
                <TrackRowSkeleton count={6} />
              ) : (data?.tracks.length ?? 0) === 0 ? (
                <EmptyState
                  icon={SearchIcon}
                  title="No songs found"
                  description={`No tracks matched "${debouncedQuery}". Try a different artist or title.`}
                />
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
          )}

          {(category === 'all' || category === 'artists') && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Artists</h2>
              {isLoading ? (
                <CardSkeletonGrid count={6} />
              ) : (data?.artists.length ?? 0) > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
                  {(data?.artists ?? []).map((artist) => (
                    <ArtistCard key={artist.id} artist={artist} />
                  ))}
                </div>
              ) : category === 'artists' ? (
                <EmptyState
                  icon={SearchIcon}
                  title="No artists found"
                  description={`No artists matched "${debouncedQuery}".`}
                />
              ) : null}
            </section>
          )}

          {(category === 'all' || category === 'albums') && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Albums</h2>
              {isLoading ? (
                <CardSkeletonGrid count={6} />
              ) : (data?.albums.length ?? 0) > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
                  {(data?.albums ?? []).map((album) => (
                    <AlbumCard key={album.id} album={album} />
                  ))}
                </div>
              ) : category === 'albums' ? (
                <EmptyState
                  icon={SearchIcon}
                  title="No albums found"
                  description={`No albums matched "${debouncedQuery}".`}
                />
              ) : null}
            </section>
          )}

          {(category === 'all' || category === 'playlists') && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Playlists</h2>
              {isLoading ? (
                <CardSkeletonGrid count={6} />
              ) : (data?.playlists.length ?? 0) > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
                  {(data?.playlists ?? []).map((pl) => (
                    <PlaylistCard key={pl.id} playlist={pl} />
                  ))}
                </div>
              ) : category === 'playlists' ? (
                <EmptyState
                  icon={SearchIcon}
                  title="No playlists found"
                  description={`No playlists matched "${debouncedQuery}".`}
                />
              ) : null}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
