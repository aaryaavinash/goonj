import { Heart, ListPlus, MoreHorizontal, Pause, Play, Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePlayer } from '../../services/player/PlayerContext';
import type { Track } from '../../types/music';
import { formatDuration } from '../../utils/format';
import { Artwork } from '../common/Artwork';

interface TrackRowProps {
  track: Track;
  index: number;
  listContext: Track[];
  onAddToPlaylist: (track: Track) => void;
  extraRight?: React.ReactNode;
}

export const TrackRow = memo(function TrackRow({
  track,
  index,
  listContext,
  onAddToPlaylist,
  extraRight,
}: TrackRowProps) {
  const {
    currentTrack,
    isPlaying,
    likedIds,
    playTrack,
    toggleLike,
    addToQueue,
    playNextInQueue,
  } = usePlayer();

  const [menuOpen, setMenuOpen] = useState(false);
  const isCurrent = currentTrack?.id === track.id;
  const isTrackPlaying = isCurrent && isPlaying;
  const isLiked = likedIds.has(track.id);

  const artistLink = track.artistId
    ? `/artist/${track.artistId.split(':')[0]}/${track.artistId.split(':')[1]}`
    : null;

  return (
    <div
      onDoubleClick={() => playTrack(track, listContext)}
      className={`group grid grid-cols-[36px_minmax(0,1fr)_auto] sm:grid-cols-[40px_minmax(0,1.5fr)_minmax(0,1fr)_64px_104px] items-center gap-3 px-3 sm:px-4 py-2.5 transition-colors ${
        isCurrent
          ? 'bg-[#B7FF3C]/10 dark:bg-[#B7FF3C]/[0.08]'
          : 'hover:bg-zinc-100/80 dark:hover:bg-[#1B2025]/70'
      }`}
    >
      {/* Index / Play */}
      <div className="flex items-center justify-center">
        <button
          type="button"
          onClick={() => playTrack(track, listContext)}
          aria-label={isTrackPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
            isCurrent
              ? 'text-[#B7FF3C]'
              : 'text-zinc-500 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white'
          }`}
        >
          {isTrackPlaying ? (
            <Pause size={15} fill="currentColor" />
          ) : (
            <>
              <span className="font-mono text-xs tabular-nums group-hover:hidden">
                {String(index + 1).padStart(2, '0')}
              </span>
              <Play size={15} fill="currentColor" className="hidden group-hover:block ml-0.5" />
            </>
          )}
        </button>
      </div>

      {/* Artwork + Title + Artist */}
      <div className="flex items-center gap-3 min-w-0">
        <Artwork
          src={track.artworkUrl}
          alt={track.title}
          className="w-10 h-10 rounded-lg"
          iconSize={16}
        />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => playTrack(track, listContext)}
            className={`block text-left text-sm font-medium truncate max-w-full hover:underline ${
              isCurrent
                ? 'text-emerald-700 dark:text-[#B7FF3C]'
                : 'text-zinc-900 dark:text-white'
            }`}
          >
            {track.title}
          </button>
          <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-[#A4A9B0] truncate">
            {artistLink ? (
              <Link
                to={artistLink}
                className="hover:text-zinc-900 dark:hover:text-white hover:underline truncate"
              >
                {track.artist}
              </Link>
            ) : (
              <span className="truncate">{track.artist}</span>
            )}
            {track.isPreviewOnly && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-600 dark:text-amber-400">30s Preview</span>
              </>
            )}
            {track.streamCapability === 'metadata-only' && (
              <>
                <span aria-hidden="true">·</span>
                <span>Metadata Only</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Album / Genre */}
      <div className="hidden sm:block text-xs text-zinc-500 dark:text-[#A4A9B0] truncate">
        {track.album || track.genre || track.provider}
      </div>

      {/* Duration */}
      <div className="hidden sm:block text-right font-mono text-xs tabular-nums text-zinc-500 dark:text-[#A4A9B0]">
        {formatDuration(track.durationSec)}
      </div>

      {/* Actions */}
      <div className="relative flex items-center justify-end gap-1">
        {extraRight}
        <motion.button
          type="button"
          whileTap={{ scale: 0.85 }}
          onClick={() => void toggleLike(track)}
          aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
          className={`p-1.5 rounded-lg transition-colors ${
            isLiked
              ? 'text-[#B7FF3C]'
              : 'text-zinc-400 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white'
          }`}
        >
          <Heart size={15} fill={isLiked ? 'currentColor' : 'none'} />
        </motion.button>

        <button
          type="button"
          onClick={() => onAddToPlaylist(track)}
          title="Add to playlist"
          aria-label={`Add ${track.title} to playlist`}
          className="p-1.5 rounded-lg text-zinc-400 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white transition-colors"
        >
          <Plus size={15} />
        </button>

        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={`More options for ${track.title}`}
          className="p-1.5 rounded-lg text-zinc-400 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white transition-colors"
        >
          <MoreHorizontal size={15} />
        </button>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -4 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
              onMouseLeave={() => setMenuOpen(false)}
              className="absolute right-0 top-9 z-30 w-44 rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#1B2025] shadow-xl py-1"
            >
              <button
                type="button"
                onClick={() => {
                  playNextInQueue(track);
                  setMenuOpen(false);
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-zinc-800 dark:text-white hover:bg-zinc-100 dark:hover:bg-[#282E33]/60 flex items-center gap-2"
              >
                <Play size={13} />
                <span>Play Next</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  addToQueue(track);
                  setMenuOpen(false);
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-zinc-800 dark:text-white hover:bg-zinc-100 dark:hover:bg-[#282E33]/60 flex items-center gap-2"
              >
                <ListPlus size={13} />
                <span>Add to Queue</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddToPlaylist(track);
                  setMenuOpen(false);
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-zinc-800 dark:text-white hover:bg-zinc-100 dark:hover:bg-[#282E33]/60 flex items-center gap-2"
              >
                <Plus size={13} />
                <span>Add to Playlist</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
});
