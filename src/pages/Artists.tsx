import { useQuery } from '@tanstack/react-query';
import { Search, UserRound } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '../components/common/EmptyState';
import { CardSkeletonGrid } from '../components/common/Skeleton';
import { ArtistCard } from '../components/music/ArtistCard';
import { fetchHomeFeed, searchCatalog } from '../services/music/musicApi';

export function Artists() {
  const [query, setQuery] = useState('');

  const { data: homeFeed, isLoading: loadingHome } = useQuery({
    queryKey: ['home-feed'],
    queryFn: ({ signal }) => fetchHomeFeed(signal),
    staleTime: 4 * 60 * 1000,
  });

  const { data: searchRes, isLoading: loadingSearch } = useQuery({
    queryKey: ['artists-search', query.trim()],
    queryFn: ({ signal }) => searchCatalog(query.trim(), 'artists', signal),
    enabled: query.trim().length > 1,
    staleTime: 2 * 60 * 1000,
  });

  const artists = query.trim().length > 1 ? searchRes?.artists ?? [] : homeFeed?.popularArtists ?? [];
  const isLoading = query.trim().length > 1 ? loadingSearch : loadingHome;

  return (
    <div className="space-y-7 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
            Artists
          </h1>
          <p className="text-sm text-zinc-500 dark:text-[#A4A9B0] mt-1">
            Discover independent creators and catalog artists.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter or search artists..."
            className="w-full pl-9 pr-3.5 py-2 text-sm rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#B7FF3C]"
          />
        </div>
      </div>

      {isLoading ? (
        <CardSkeletonGrid count={12} />
      ) : artists.length === 0 ? (
        <EmptyState
          icon={UserRound}
          title="No artists found"
          description="Try searching for a different artist name."
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
          {artists.map((artist) => (
            <ArtistCard key={artist.id} artist={artist} />
          ))}
        </div>
      )}
    </div>
  );
}
