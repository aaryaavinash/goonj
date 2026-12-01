import { motion } from 'motion/react';
import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Artist } from '../../types/music';
import { Artwork } from '../common/Artwork';

interface ArtistCardProps {
  artist: Artist;
}

export const ArtistCard = memo(function ArtistCard({ artist }: ArtistCardProps) {
  return (
    <motion.div
      data-gsap-card
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
    >
      <Link
        to={`/artist/${artist.provider}/${encodeURIComponent(artist.providerArtistId)}`}
        className="group flex flex-col items-center text-center rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] hover:bg-zinc-50 dark:hover:bg-[#1B2025] p-4 transition-colors"
      >
        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden mb-3 ring-1 ring-zinc-200 dark:ring-[#282E33]">
          <Artwork
            src={artist.imageUrl}
            alt={artist.name}
            kind="artist"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            iconSize={28}
          />
        </div>
        <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate w-full">
          {artist.name}
        </p>
        <p className="text-xs text-zinc-500 dark:text-[#A4A9B0] truncate w-full mt-0.5">
          {artist.genres?.[0] || artist.location || 'Artist'}
        </p>
      </Link>
    </motion.div>
  );
});
