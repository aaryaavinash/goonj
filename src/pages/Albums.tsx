import { useQuery } from '@tanstack/react-query';
import { Disc3, Search } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '../components/common/EmptyState';
import { CardSkeletonGrid } from '../components/common/Skeleton';
import { AlbumCard } from '../components/music/AlbumCard';
import { fetchHomeFeed, searchCatalog } from '../services/music/musicApi';

export function Albums() {
  const [query, setQuery] = useState('');

  const { data: homeFeed, isLoading: loadingHome } = useQuery({
    queryKey: ['home-feed'],
    queryFn: ({ signal }) => fetchHomeFeed(signal),
    staleTime: 4 * 60 * 1000,
  });

  const { data: searchRes, isLoading: loadingSearch } = useQuery({
    queryKey: ['albums-search', query.trim()],
    queryFn: ({ signal }) => searchCatalog(query.trim(), 'albums', signal),
    enabled: query.trim().length > 1,
    staleTime: 2 * 60 * 1000,
  });

  const albums = query.trim().length > 1 ? searchRes?.albums ?? [] : homeFeed?.newReleases ?? [];
  const isLoading = query.trim().length > 1 ? loadingSearch : loadingHome;

  return (
    <div className="space-y-7 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
            Albums
          </h1>
          <p className="text-sm text-zinc-500 dark:text-[#A4A9B0] mt-1">
            Browse releases, tracklists, and artwork across connected catalogs.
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
            placeholder="Search albums..."
            className="w-full pl-9 pr-3.5 py-2 text-sm rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#B7FF3C]"
          />
        </div>
      </div>

      {isLoading ? (
        <CardSkeletonGrid count={12} />
      ) : albums.length === 0 ? (
        <EmptyState
          icon={Disc3}
          title="No albums found"
          description="Try searching for a different album title or artist."
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
          {albums.map((album) => (
            <AlbumCard key={album.id} album={album} />
          ))}
        </div>
      )}
    </div>
  );
}
