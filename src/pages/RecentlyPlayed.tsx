import { Clock, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState } from '../components/common/EmptyState';
import { TrackRow } from '../components/music/TrackRow';
import {
  clearListeningHistory,
  getRecentlyPlayed,
} from '../database/repositories/libraryRepository';
import type { Track } from '../types/music';
import { formatRelativeDate } from '../utils/format';

export function RecentlyPlayed({ onAddToPlaylist }: { onAddToPlaylist: (t: Track) => void }) {
  const [history, setHistory] = useState<{ track: Track; playedAt: number }[]>([]);

  useEffect(() => {
    getRecentlyPlayed(60).then(setHistory).catch(() => {});
  }, []);

  const handleClear = async () => {
    await clearListeningHistory();
    setHistory([]);
  };

  const tracks = history.map((h) => h.track);

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
            Recently Played
          </h1>
          <p className="text-sm text-zinc-500 dark:text-[#A4A9B0] mt-1">
            Your local listening history stored privately in IndexedDB.
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={() => void handleClear()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] text-xs font-medium text-zinc-600 dark:text-[#A4A9B0] hover:text-red-400"
          >
            <Trash2 size={14} />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No listening history yet"
          description="Tracks you play will appear here with timestamps so you can easily revisit them."
        />
      ) : (
        <div className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] divide-y divide-zinc-200 dark:divide-[#282E33]">
          {history.map((entry, idx) => (
            <TrackRow
              key={`${entry.track.id}-${entry.playedAt}`}
              track={entry.track}
              index={idx}
              listContext={tracks}
              onAddToPlaylist={onAddToPlaylist}
              extraRight={
                <span className="hidden lg:inline text-[11px] text-zinc-400 dark:text-[#A4A9B0] mr-2 whitespace-nowrap">
                  {formatRelativeDate(entry.playedAt)}
                </span>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
