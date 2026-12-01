import { useQuery } from '@tanstack/react-query';
import gsap from 'gsap';
import { Compass } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { CardSkeletonGrid } from '../components/common/Skeleton';
import { AlbumCard } from '../components/music/AlbumCard';
import { TrackCard } from '../components/music/TrackCard';
import { EXPLORE_GENRES } from '../config/appConfig';
import { fetchHomeFeed } from '../services/music/musicApi';
import type { Track } from '../types/music';

export function Explore({ onAddToPlaylist }: { onAddToPlaylist: (t: Track) => void }) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { data: feed, isLoading } = useQuery({
    queryKey: ['home-feed'],
    queryFn: ({ signal }) => fetchHomeFeed(signal),
    staleTime: 4 * 60 * 1000,
  });

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-genre-tile]', {
        y: 14,
        opacity: 0,
        duration: 0.36,
        stagger: 0.03,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="space-y-9 pb-10">
      <div>
        <div className="flex items-center gap-2 text-[#54E68A] text-xs font-semibold mb-1">
          <Compass size={14} />
          <span>Explore Catalog</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
          Explore Music &amp; Genres
        </h1>
        <p className="text-sm text-zinc-500 dark:text-[#A4A9B0] mt-1">
          Dive into trending tracks, new releases, and curated genre rooms.
        </p>
      </div>

      {/* Genres Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Browse Genres</h2>
          <Link
            to="/genres"
            className="text-xs font-semibold text-zinc-500 dark:text-[#A4A9B0] hover:text-[#B7FF3C]"
          >
            View all genres →
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {EXPLORE_GENRES.map((genre) => (
            <Link
              key={genre.slug}
              data-genre-tile
              to={`/genres/${genre.slug}`}
              style={{
                background: `linear-gradient(135deg, ${genre.accentFrom}, ${genre.accentTo})`,
              }}
              className="group relative overflow-hidden rounded-xl border border-white/10 p-5 min-h-[112px] flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
            >
              <span className="text-base font-bold text-white">{genre.name}</span>
              <span className="text-xs text-white/80 line-clamp-2 mt-1">
                {genre.description}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Trending Music */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Trending Music</h2>
          <Link
            to="/trending"
            className="text-xs font-semibold text-zinc-500 dark:text-[#A4A9B0] hover:text-[#B7FF3C]"
          >
            See charts →
          </Link>
        </div>
        {isLoading ? (
          <CardSkeletonGrid count={6} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {(feed?.trendingTracks ?? []).slice(0, 6).map((track) => (
              <TrackCard
                key={track.id}
                track={track}
                listContext={feed?.trendingTracks ?? []}
                onAddToPlaylist={onAddToPlaylist}
              />
            ))}
          </div>
        )}
      </section>

      {/* New Releases */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">New Releases</h2>
          <Link
            to="/albums"
            className="text-xs font-semibold text-zinc-500 dark:text-[#A4A9B0] hover:text-[#B7FF3C]"
          >
            All albums →
          </Link>
        </div>
        {isLoading ? (
          <CardSkeletonGrid count={6} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {(feed?.newReleases ?? []).slice(0, 6).map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
