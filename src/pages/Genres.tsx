import gsap from 'gsap';
import { Grid2x2 } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { EXPLORE_GENRES } from '../config/appConfig';

export function Genres() {
  const gridRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-genre-card]', {
        y: 16,
        opacity: 0,
        duration: 0.38,
        stagger: 0.035,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, gridRef);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={gridRef} className="space-y-6 pb-10">
      <div>
        <div className="flex items-center gap-2 text-[#54E68A] text-xs font-semibold mb-1">
          <Grid2x2 size={15} />
          <span>Music Categories</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
          Genres
        </h1>
        <p className="text-sm text-zinc-500 dark:text-[#A4A9B0] mt-1">
          Select any genre to open its dedicated tracklist and album shelf.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {EXPLORE_GENRES.map((genre) => (
          <Link
            key={genre.slug}
            data-genre-card
            to={`/genres/${genre.slug}`}
            style={{
              background: `linear-gradient(135deg, ${genre.accentFrom}, ${genre.accentTo})`,
            }}
            className="rounded-xl border border-white/10 p-6 flex flex-col justify-between min-h-[130px] hover:brightness-110 hover:-translate-y-0.5 transition-all duration-200"
          >
            <h2 className="text-lg font-bold text-white">{genre.name}</h2>
            <p className="text-xs text-white/80 mt-2">{genre.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
