import { Heart, Play, Search, Shuffle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { EmptyState } from '../components/common/EmptyState';
import { TrackRow } from '../components/music/TrackRow';
import { getLikedSongs } from '../database/repositories/libraryRepository';
import { usePlayer } from '../services/player/PlayerContext';
import type { Track } from '../types/music';

export function LikedSongs({ onAddToPlaylist }: { onAddToPlaylist: (t: Track) => void }) {
  const { likedIds, playList } = usePlayer();
  const [items, setItems] = useState<{ track: Track; likedAt: number }[]>([]);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'title' | 'artist'>('recent');

  useEffect(() => {
    getLikedSongs().then(setItems).catch(() => {});
  }, [likedIds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (!q) return true;
      return (
        item.track.title.toLowerCase().includes(q) ||
        item.track.artist.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.track.title.localeCompare(b.track.title));
    }
    if (sortBy === 'artist') {
      return [...list].sort((a, b) => a.track.artist.localeCompare(b.track.artist));
    }
    return list;
  }, [items, search, sortBy]);

  const tracks = useMemo(() => filtered.map((i) => i.track), [filtered]);

  return (
    <div className="space-y-6 pb-10">
      <section className="rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-gradient-to-br from-[#1B2025] to-[#101316] p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[#B7FF3C]/15 border border-[#B7FF3C]/35 flex items-center justify-center text-[#B7FF3C] shrink-0">
            <Heart size={36} fill="currentColor" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#54E68A]">Local Library</p>
            <h1 className="text-2xl sm:text-4xl font-extrabold mt-1">Liked Songs</h1>
            <p className="text-xs text-[#A4A9B0] mt-1">
              {items.length} {items.length === 1 ? 'song' : 'songs'} stored locally in your browser
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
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
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#282E33] bg-[#15191D] text-white text-sm font-medium disabled:opacity-40"
          >
            <Shuffle size={15} />
            <span>Shuffle</span>
          </button>
        </div>
      </section>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search liked songs..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#B7FF3C]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-[#15191D] border border-zinc-200 dark:border-[#282E33] self-start">
          {[
            { id: 'recent' as const, label: 'Recently Added' },
            { id: 'title' as const, label: 'Title' },
            { id: 'artist' as const, label: 'Artist' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortBy(opt.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                sortBy === opt.id
                  ? 'bg-[#B7FF3C] text-[#080A0C]'
                  : 'text-zinc-600 dark:text-[#A4A9B0]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {tracks.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No liked songs yet"
          description="Click the heart icon on any song while browsing or listening to save it here without signing in."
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
    </div>
  );
}
