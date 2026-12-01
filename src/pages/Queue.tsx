import { ArrowDown, ArrowUp, GripVertical, ListVideo, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Artwork } from '../components/common/Artwork';
import { EmptyState } from '../components/common/EmptyState';
import { usePlayer } from '../services/player/PlayerContext';
import { formatDuration } from '../utils/format';

export function Queue() {
  const {
    queue,
    currentTrack,
    currentIndex,
    playTrack,
    removeFromQueue,
    reorderQueue,
    clearQueue,
  } = usePlayer();

  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const upcoming = queue
    .map((track, index) => ({ track, index }))
    .filter(({ index }) => index !== currentIndex);

  return (
    <div className="space-y-7 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
            Listening Queue
          </h1>
          <p className="text-sm text-zinc-500 dark:text-[#A4A9B0] mt-1">
            Drag and drop or use controls to reorder upcoming tracks.
          </p>
        </div>

        {queue.length > 1 && (
          <button
            type="button"
            onClick={clearQueue}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] text-xs font-medium text-zinc-600 dark:text-[#A4A9B0] hover:text-red-400"
          >
            <Trash2 size={14} />
            <span>Clear Upcoming</span>
          </button>
        )}
      </div>

      {queue.length === 0 ? (
        <EmptyState
          icon={ListVideo}
          title="Your queue is empty"
          description="Play any song, album, or playlist to fill the listening queue."
        />
      ) : (
        <div className="space-y-6">
          {currentTrack && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#A4A9B0]">
                Now Playing
              </h2>
              <div className="rounded-xl border border-[#B7FF3C]/35 bg-[#B7FF3C]/8 p-3.5 flex items-center gap-4">
                <Artwork
                  src={currentTrack.artworkUrl}
                  alt={currentTrack.title}
                  className="w-12 h-12 rounded-lg"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-[#B7FF3C] truncate">
                    {currentTrack.title}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-[#A4A9B0] truncate">
                    {currentTrack.artist}
                  </p>
                </div>
                <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-[#A4A9B0]">
                  {formatDuration(currentTrack.durationSec)}
                </span>
              </div>
            </section>
          )}

          <section className="space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#A4A9B0]">
              Up Next ({upcoming.length})
            </h2>

            {upcoming.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-[#A4A9B0]">
                No upcoming tracks queued. Add songs from any page.
              </p>
            ) : (
              <div className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] divide-y divide-zinc-200 dark:divide-[#282E33]">
                {upcoming.map(({ track, index }) => (
                  <div
                    key={`${track.id}-${index}`}
                    draggable
                    onDragStart={() => setDragIndex(index)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null && dragIndex !== index) {
                        reorderQueue(dragIndex, index);
                      }
                      setDragIndex(null);
                    }}
                    className={`flex items-center gap-3 px-4 py-2.5 transition-colors ${
                      dragIndex === index
                        ? 'opacity-50 bg-zinc-100 dark:bg-[#1B2025]'
                        : 'hover:bg-zinc-50 dark:hover:bg-[#1B2025]/60'
                    }`}
                  >
                    <GripVertical size={16} className="text-zinc-400 cursor-grab shrink-0" />

                    <button
                      type="button"
                      onClick={() => playTrack(track, queue)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <Artwork
                        src={track.artworkUrl}
                        alt={track.title}
                        className="w-10 h-10 rounded-lg"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-zinc-900 dark:text-white truncate">
                          {track.title}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-[#A4A9B0] truncate">
                          {track.artist}
                        </p>
                      </div>
                    </button>

                    <span className="hidden sm:inline font-mono text-xs tabular-nums text-zinc-500 dark:text-[#A4A9B0]">
                      {formatDuration(track.durationSec)}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => reorderQueue(index, index - 1)}
                        aria-label="Move up"
                        className="p-1.5 text-zinc-400 hover:text-white disabled:opacity-25"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={index === queue.length - 1}
                        onClick={() => reorderQueue(index, index + 1)}
                        aria-label="Move down"
                        className="p-1.5 text-zinc-400 hover:text-white disabled:opacity-25"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromQueue(index)}
                        aria-label="Remove from queue"
                        className="p-1.5 text-zinc-400 hover:text-red-400"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
