import { Heart, ListPlus, MoreHorizontal, Pause, Play, Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePlayer } from '../../services/player/PlayerContext';
import type { Track } from '../../types/music';
import { formatDuration } from '../../utils/format';
import { Artwork } from '../common/Artwork';

interface TrackCardProps {
  track: Track;
  listContext: Track[];
  onAddToPlaylist: (track: Track) => void;
}

export const TrackCard = memo(function TrackCard({
  track,
  listContext,
  onAddToPlaylist,
}: TrackCardProps) {
  const { currentTrack, isPlaying, likedIds, playTrack, toggleLike, addToQueue } = usePlayer();
  const [menuOpen, setMenuOpen] = useState(false);

  const isCurrent = currentTrack?.id === track.id;
  const isTrackPlaying = isCurrent && isPlaying;
  const isLiked = likedIds.has(track.id);

  const artistLink = track.artistId
    ? `/artist/${track.artistId.split(':')[0]}/${track.artistId.split(':')[1]}`
    : null;

  return (
    <motion.div
      data-gsap-card
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="group relative rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] hover:bg-zinc-50 dark:hover:bg-[#1B2025] p-3 transition-colors"
    >
      <div className="relative aspect-square rounded-lg overflow-hidden mb-3">
        <Artwork
          src={track.artworkUrl}
          alt={track.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          iconSize={28}
        />

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => playTrack(track, listContext)}
          aria-label={isTrackPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className={`absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#B7FF3C] text-[#080A0C] shadow-lg flex items-center justify-center transition-all hover:scale-105 ${
            isTrackPlaying
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0'
          }`}
        >
          {isTrackPlaying ? (
            <Pause size={16} fill="currentColor" />
          ) : (
            <Play size={16} fill="currentColor" className="ml-0.5" />
          )}
        </motion.button>
      </div>

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => playTrack(track, listContext)}
            className={`block w-full text-left text-sm font-semibold truncate hover:underline ${
              isCurrent
                ? 'text-emerald-700 dark:text-[#B7FF3C]'
                : 'text-zinc-900 dark:text-white'
            }`}
          >
            {track.title}
          </button>
          <div className="text-xs text-zinc-500 dark:text-[#A4A9B0] truncate mt-0.5">
            {artistLink ? (
              <Link to={artistLink} className="hover:underline">
                {track.artist}
              </Link>
            ) : (
              <span>{track.artist}</span>
            )}
            <span> · {formatDuration(track.durationSec)}</span>
          </div>
          {track.isPreviewOnly && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">
              30s Preview · Apple Search
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Track options"
          className="p-1 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-white shrink-0"
        >
          <MoreHorizontal size={16} />
        </button>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 4 }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            onMouseLeave={() => setMenuOpen(false)}
            className="absolute right-3 bottom-12 z-30 w-44 rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#1B2025] shadow-xl py-1"
          >
            <button
              type="button"
              onClick={() => {
                void toggleLike(track);
                setMenuOpen(false);
              }}
              className="w-full text-left px-3.5 py-2 text-xs text-zinc-800 dark:text-white hover:bg-zinc-100 dark:hover:bg-[#282E33]/60 flex items-center gap-2"
            >
              <Heart
                size={13}
                fill={isLiked ? 'currentColor' : 'none'}
                className={isLiked ? 'text-[#B7FF3C]' : ''}
              />
              <span>{isLiked ? 'Remove Like' : 'Like Song'}</span>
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
    </motion.div>
  );
});
