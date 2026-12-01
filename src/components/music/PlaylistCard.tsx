import { Play } from 'lucide-react';
import { motion } from 'motion/react';
import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Playlist } from '../../types/music';
import { Artwork } from '../common/Artwork';

interface PlaylistCardProps {
  playlist: Playlist;
}

export const PlaylistCard = memo(function PlaylistCard({ playlist }: PlaylistCardProps) {
  const to = playlist.isUserCreated
    ? `/playlists/${encodeURIComponent(playlist.id)}`
    : `/playlist/${playlist.provider}/${encodeURIComponent(playlist.providerPlaylistId ?? playlist.id)}`;

  const grid = playlist.artworkGrid && playlist.artworkGrid.length >= 4 ? playlist.artworkGrid : null;

  return (
    <motion.div
      data-gsap-card
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
    >
      <Link
        to={to}
        className="group block rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] hover:bg-zinc-50 dark:hover:bg-[#1B2025] p-3 transition-colors"
      >
        <div className="relative aspect-square rounded-lg overflow-hidden mb-3">
          {grid ? (
            <div className="grid grid-cols-2 grid-rows-2 w-full h-full">
              {grid.slice(0, 4).map((url, idx) => (
                <Artwork
                  key={idx}
                  src={url}
                  alt={playlist.name}
                  className="w-full h-full object-cover"
                />
              ))}
            </div>
          ) : (
            <Artwork
              src={playlist.artworkUrl}
              alt={playlist.name}
              kind="playlist"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              iconSize={28}
            />
          )}

          <div className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-[#B7FF3C] text-[#080A0C] shadow-lg flex items-center justify-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all">
            <Play size={15} fill="currentColor" className="ml-0.5" />
          </div>
        </div>

        <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
          {playlist.name}
        </p>
        <p className="text-xs text-zinc-500 dark:text-[#A4A9B0] truncate mt-0.5">
          {playlist.trackCount} {playlist.trackCount === 1 ? 'track' : 'tracks'}
          {playlist.creatorName ? ` · ${playlist.creatorName}` : ''}
        </p>
      </Link>
    </motion.div>
  );
});
