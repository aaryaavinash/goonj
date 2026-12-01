import { useQuery } from '@tanstack/react-query';
import gsap from 'gsap';
import { Clock, Compass, Flame, Play, Sparkles } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CardSkeletonGrid } from '../components/common/Skeleton';
import { AlbumCard } from '../components/music/AlbumCard';
import { ArtistCard } from '../components/music/ArtistCard';
import { PlaylistCard } from '../components/music/PlaylistCard';
import { TrackCard } from '../components/music/TrackCard';
import { APP_CONFIG } from '../config/appConfig';
import { getLikedSongs, getRecentlyPlayed } from '../database/repositories/libraryRepository';
import { fetchHomeFeed, searchCatalog } from '../services/music/musicApi';
import { usePlayer } from '../services/player/PlayerContext';
import type { Track } from '../types/music';

interface HomeProps {
  onAddToPlaylist: (track: Track) => void;
}

export function Home({ onAddToPlaylist }: HomeProps) {
  const { playList, playTrack } = usePlayer();
  const [recentTracks, setRecentTracks] = useState<Track[]>([]);
  const [topGenre, setTopGenre] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const { data: feed, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['home-feed'],
    queryFn: ({ signal }) => fetchHomeFeed(signal),
    staleTime: 4 * 60 * 1000,
  });

  useEffect(() => {
    Promise.all([getRecentlyPlayed(12), getLikedSongs()])
      .then(([recent, liked]) => {
        const deduped: Track[] = [];
        const seen = new Set<string>();
        const genreCounts = new Map<string, number>();

        for (const r of recent) {
          if (!seen.has(r.track.id)) {
            seen.add(r.track.id);
            deduped.push(r.track);
          }
          if (r.track.genre) {
            genreCounts.set(r.track.genre, (genreCounts.get(r.track.genre) ?? 0) + 1);
          }
        }
        for (const l of liked) {
          if (l.track.genre) {
            genreCounts.set(l.track.genre, (genreCounts.get(l.track.genre) ?? 0) + 2);
          }
        }
        setRecentTracks(deduped.slice(0, 6));

        let bestGenre: string | null = null;
        let bestCount = 0;
        for (const [g, count] of genreCounts.entries()) {
          if (count > bestCount) {
            bestCount = count;
            bestGenre = g;
          }
        }
        setTopGenre(bestGenre);
      })
      .catch(() => {});
  }, []);

  const { data: recommendedData } = useQuery({
    queryKey: ['recommended-genre', topGenre],
    queryFn: ({ signal }) => searchCatalog(topGenre!, 'songs', signal),
    enabled: Boolean(topGenre),
    staleTime: 10 * 60 * 1000,
  });

  const recommendedTracks = useMemo(() => {
    if (recommendedData?.tracks && recommendedData.tracks.length > 0) {
      return recommendedData.tracks.slice(0, 6);
    }
    return feed?.trendingTracks.slice(6, 12) ?? [];
  }, [recommendedData, feed]);

  // GSAP orchestrated hero entrance
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-hero-img]', {
        scale: 1.07,
        opacity: 0.25,
        duration: 0.85,
        ease: 'power3.out',
        clearProps: 'transform',
      });
      gsap.from('[data-hero-el]', {
        y: 16,
        opacity: 0,
        duration: 0.52,
        stagger: 0.07,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  // GSAP subtle stagger when feed cards appear
  useEffect(() => {
    if (!feed || isLoading) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('[data-gsap-stagger-section] [data-gsap-card]');
      if (cards.length > 0) {
        gsap.from(cards.slice(0, 12), {
          y: 12,
          opacity: 0,
          duration: 0.36,
          stagger: 0.03,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        });
      }
    }, rootRef);
    return () => ctx.revert();
  }, [Boolean(feed), isLoading]);

  return (
    <div ref={rootRef} className="space-y-9 pb-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-[#101316] min-h-[250px] sm:min-h-[280px] flex items-center">
        <img
          data-hero-img
          src={APP_CONFIG.heroArtwork}
          alt="Listening room"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#080A0C] via-[#080A0C]/85 to-[#080A0C]/40" />

        <div className="relative z-10 p-6 sm:p-10 max-w-2xl space-y-4">
          <div data-hero-el className="inline-flex items-center gap-2 text-xs font-semibold text-[#54E68A]">
            <Sparkles size={14} />
            <span>Free &amp; Open Streaming</span>
          </div>
          <h1 data-hero-el className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
            {APP_CONFIG.tagline}
          </h1>
          <p data-hero-el className="text-sm sm:text-base text-[#A4A9B0] max-w-lg">
            {APP_CONFIG.subtitle} Stream independent artists, discover albums, and build local playlists instantly.
          </p>
          <div data-hero-el className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/explore"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B7FF3C] text-[#080A0C] text-sm font-semibold hover:brightness-95 transition-all whitespace-nowrap"
            >
              <Compass size={16} />
              <span>Explore Music</span>
            </Link>
            {feed && feed.trendingTracks.length > 0 && (
              <button
                type="button"
                onClick={() => playList(feed.trendingTracks, 0)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#282E33] bg-[#15191D]/90 text-white text-sm font-medium hover:bg-[#1B2025] transition-colors whitespace-nowrap"
              >
                <Play size={15} fill="currentColor" className="text-[#B7FF3C]" />
                <span>Play Trending</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {isError && (
        <div className="rounded-xl border border-red-800/60 bg-red-950/30 p-5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-red-200">
            {error instanceof Error ? error.message : 'Unable to load music catalog.'}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-4 py-2 rounded-lg bg-[#B7FF3C] text-[#080A0C] text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Recently Played */}
      {recentTracks.length > 0 && (
        <section aria-labelledby="recent-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock size={18} className="text-[#54E68A]" />
              <h2 id="recent-heading" className="text-xl font-bold text-zinc-900 dark:text-white">
                Recently Played
              </h2>
            </div>
            <Link to="/recent" className="text-xs font-semibold text-zinc-500 dark:text-[#A4A9B0] hover:text-[#B7FF3C]">
              See all →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {recentTracks.map((track) => (
              <TrackCard
                key={track.id}
                track={track}
                listContext={recentTracks}
                onAddToPlaylist={onAddToPlaylist}
              />
            ))}
          </div>
        </section>
      )}

      {/* Trending Now */}
      <section data-gsap-stagger-section aria-labelledby="trending-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame size={18} className="text-[#B7FF3C]" />
            <h2 id="trending-heading" className="text-xl font-bold text-zinc-900 dark:text-white">
              Trending Now
            </h2>
          </div>
          <Link to="/trending" className="text-xs font-semibold text-zinc-500 dark:text-[#A4A9B0] hover:text-[#B7FF3C]">
            See all →
          </Link>
        </div>

        {isLoading ? (
          <CardSkeletonGrid count={6} />
        ) : (
          <div className="flex md:grid md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 overflow-x-auto pb-2 md:pb-0">
            {(feed?.trendingTracks ?? []).slice(0, 6).map((track) => (
              <div key={track.id} className="w-44 md:w-auto shrink-0">
                <TrackCard
                  track={track}
                  listContext={feed?.trendingTracks ?? []}
                  onAddToPlaylist={onAddToPlaylist}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Popular Playlists */}
      {(isLoading || (feed?.popularPlaylists.length ?? 0) > 0) && (
        <section data-gsap-stagger-section aria-labelledby="playlists-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 id="playlists-heading" className="text-xl font-bold text-zinc-900 dark:text-white">
              Popular Playlists
            </h2>
            <Link to="/playlists" className="text-xs font-semibold text-zinc-500 dark:text-[#A4A9B0] hover:text-[#B7FF3C]">
              See all →
            </Link>
          </div>
          {isLoading ? (
            <CardSkeletonGrid count={6} />
          ) : (
            <div className="flex md:grid md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 overflow-x-auto pb-2 md:pb-0">
              {(feed?.popularPlaylists ?? []).slice(0, 6).map((pl) => (
                <div key={pl.id} className="w-44 md:w-auto shrink-0">
                  <PlaylistCard playlist={pl} />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Popular Artists */}
      {(isLoading || (feed?.popularArtists.length ?? 0) > 0) && (
        <section aria-labelledby="artists-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 id="artists-heading" className="text-xl font-bold text-zinc-900 dark:text-white">
              Popular Artists
            </h2>
            <Link to="/artists" className="text-xs font-semibold text-zinc-500 dark:text-[#A4A9B0] hover:text-[#B7FF3C]">
              See all →
            </Link>
          </div>
          {isLoading ? (
            <CardSkeletonGrid count={6} />
          ) : (
            <div className="flex md:grid md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 overflow-x-auto pb-2 md:pb-0">
              {(feed?.popularArtists ?? []).slice(0, 6).map((artist) => (
                <div key={artist.id} className="w-40 md:w-auto shrink-0">
                  <ArtistCard artist={artist} />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* New Releases */}
      {(isLoading || (feed?.newReleases.length ?? 0) > 0) && (
        <section aria-labelledby="releases-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 id="releases-heading" className="text-xl font-bold text-zinc-900 dark:text-white">
              New Releases
            </h2>
            <Link to="/albums" className="text-xs font-semibold text-zinc-500 dark:text-[#A4A9B0] hover:text-[#B7FF3C]">
              See all →
            </Link>
          </div>
          {isLoading ? (
            <CardSkeletonGrid count={6} />
          ) : (
            <div className="flex md:grid md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4 overflow-x-auto pb-2 md:pb-0">
              {(feed?.newReleases ?? []).slice(0, 6).map((album) => (
                <div key={album.id} className="w-44 md:w-auto shrink-0">
                  <AlbumCard album={album} />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Recommended For You */}
      {recommendedTracks.length > 0 && (
        <section aria-labelledby="recommended-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 id="recommended-heading" className="text-xl font-bold text-zinc-900 dark:text-white">
                Recommended For You
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#A4A9B0] mt-0.5">
                {topGenre
                  ? `Based on your recent ${topGenre} listening`
                  : 'Curated tracks ready for instant playback'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => playTrack(recommendedTracks[0], recommendedTracks)}
              className="text-xs font-semibold text-[#B7FF3C] hover:underline"
            >
              Play all
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {recommendedTracks.map((track) => (
              <TrackCard
                key={track.id}
                track={track}
                listContext={recommendedTracks}
                onAddToPlaylist={onAddToPlaylist}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
