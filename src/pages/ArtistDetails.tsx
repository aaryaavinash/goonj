import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Play, Shuffle, UserRound } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Artwork } from '../components/common/Artwork';
import { EmptyState } from '../components/common/EmptyState';
import { TrackRowSkeleton } from '../components/common/Skeleton';
import { AlbumCard } from '../components/music/AlbumCard';
import { ArtistCard } from '../components/music/ArtistCard';
import { TrackRow } from '../components/music/TrackRow';
import { fetchArtistDetail, searchCatalog } from '../services/music/musicApi';
import { usePlayer } from '../services/player/PlayerContext';
import type { Track } from '../types/music';

export function ArtistDetails({ onAddToPlaylist }: { onAddToPlaylist: (t: Track) => void }) {
  const { provider = 'audius', id = '' } = useParams();
  const navigate = useNavigate();
  const { playList } = usePlayer();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['artist', provider, id],
    queryFn: ({ signal }) => fetchArtistDetail(provider, id, signal),
    enabled: Boolean(provider && id),
  });

  const relatedQueryTerm = data?.artist?.genres?.[0] || data?.artist?.name || '';
  const { data: relatedData } = useQuery({
    queryKey: ['related-artists', relatedQueryTerm],
    queryFn: ({ signal }) => searchCatalog(relatedQueryTerm, 'artists', signal),
    enabled: Boolean(relatedQueryTerm),
  });

  if (isLoading) {
    return (
      <div className="space-y-6 pb-10">
        <div className="h-52 rounded-2xl bg-zinc-200 dark:bg-[#15191D] animate-pulse" />
        <TrackRowSkeleton count={6} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <EmptyState
        icon={UserRound}
        title="Artist unavailable"
        description={
          error instanceof Error
            ? error.message
            : 'Unable to load artist metadata from this provider.'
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

  const { artist, tracks, albums } = data;
  const fullAlbums = albums.filter((a) => (a.trackCount ?? 2) > 1);
  const singles = albums.filter((a) => a.trackCount === 1);
  const relatedArtists = (relatedData?.artists ?? [])
    .filter((a) => a.id !== artist.id)
    .slice(0, 6);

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

      {/* Artist Header */}
      <section className="relative overflow-hidden rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-6 sm:p-8 flex flex-col sm:flex-row items-center sm:items-end gap-6">
        <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden ring-2 ring-[#282E33] shrink-0">
          <Artwork
            src={artist.imageUrl}
            alt={artist.name}
            kind="artist"
            className="w-full h-full object-cover"
            iconSize={40}
          />
        </div>

        <div className="flex-1 min-w-0 text-center sm:text-left space-y-3">
          <p className="text-xs font-semibold text-[#54E68A]">
            {artist.provider.toUpperCase()} Artist
            {artist.location ? ` · ${artist.location}` : ''}
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white truncate">
            {artist.name}
          </h1>
          {artist.bio && (
            <p className="text-sm text-zinc-600 dark:text-[#A4A9B0] max-w-2xl line-clamp-2">
              {artist.bio}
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
              <span>Play</span>
            </button>
            <button
              type="button"
              disabled={tracks.length === 0}
              onClick={() => playList(tracks, 0, true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-zinc-300 dark:border-[#282E33] bg-zinc-50 dark:bg-[#1B2025] text-zinc-900 dark:text-white text-sm font-medium disabled:opacity-40"
            >
              <Shuffle size={15} />
              <span>Shuffle</span>
            </button>
          </div>
        </div>
      </section>

      {/* Popular Tracks */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Popular Tracks</h2>
        {tracks.length === 0 ? (
          <EmptyState
            icon={UserRound}
            title="No tracks listed"
            description="This artist has not published playable tracks on this provider."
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

      {/* Albums */}
      {fullAlbums.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Albums</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {fullAlbums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </section>
      )}

      {/* Singles */}
      {singles.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Singles</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {singles.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        </section>
      )}

      {/* Related Artists */}
      {relatedArtists.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Related Artists</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {relatedArtists.map((rel) => (
              <ArtistCard key={rel.id} artist={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
