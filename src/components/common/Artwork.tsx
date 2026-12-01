import { Disc3, Music2, UserRound } from 'lucide-react';
import { memo, useEffect, useState } from 'react';

interface ArtworkProps {
  src?: string;
  alt: string;
  kind?: 'track' | 'album' | 'artist' | 'playlist';
  className?: string;
  iconSize?: number;
  priority?: boolean;
}

export const Artwork = memo(function Artwork({
  src,
  alt,
  kind = 'track',
  className = 'w-12 h-12 rounded-lg',
  iconSize = 20,
  priority = false,
}: ArtworkProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        aria-label={alt}
        className={`bg-[#1B2025] dark:bg-[#1B2025] text-[#A4A9B0] flex items-center justify-center shrink-0 overflow-hidden border border-[#282E33] ${className}`}
      >
        {kind === 'artist' ? (
          <UserRound size={iconSize} strokeWidth={1.6} />
        ) : kind === 'album' ? (
          <Disc3 size={iconSize} strokeWidth={1.6} />
        ) : (
          <Music2 size={iconSize} strokeWidth={1.6} />
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover shrink-0 bg-[#15191D] ${className}`}
    />
  );
});
