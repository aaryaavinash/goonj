import { motion } from 'motion/react';
import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Album } from '../../types/music';
import { formatReleaseYear } from '../../utils/format';
import { Artwork } from '../common/Artwork';

interface AlbumCardProps {
  album: Album;
}

export const AlbumCard = memo(function AlbumCard({ album }: AlbumCardProps) {
  const year = formatReleaseYear(album.releaseDate, album.releaseYear);

  return (
    <motion.div
      data-gsap-card
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
    >
      <Link
        to={`/album/${album.provider}/${encodeURIComponent(album.providerAlbumId)}`}
        className="group block rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] hover:bg-zinc-50 dark:hover:bg-[#1B2025] p-3 transition-colors"
      >
        <div className="aspect-square rounded-lg overflow-hidden mb-3">
          <Artwork
            src={album.artworkUrl}
            alt={`${album.title} by ${album.artist}`}
            kind="album"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            iconSize={28}
          />
        </div>
        <p className="text-sm font-semibold text-zinc-900 dark:text-white truncate">
          {album.title}
        </p>
        <p className="text-xs text-zinc-500 dark:text-[#A4A9B0] truncate mt-0.5">
          {album.artist}
          {year ? ` · ${year}` : ''}
          {album.trackCount ? ` · ${album.trackCount} tracks` : ''}
        </p>
      </Link>
    </motion.div>
  );
});
