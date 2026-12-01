import { Maximize2, Moon, Search, Sun } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { APP_CONFIG } from '../../config/appConfig';
import { usePlayer } from '../../services/player/PlayerContext';

export function Topbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { preferences, updatePreferences } = usePlayer();

  const urlQuery = location.pathname === '/search' ? searchParams.get('q') ?? '' : '';
  const [query, setQuery] = useState(urlQuery);

  useEffect(() => {
    if (location.pathname === '/search') {
      setQuery(urlQuery);
    }
  }, [location.pathname, urlQuery]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search');
  };

  const isDark =
    preferences.theme === 'dark' ||
    (preferences.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 dark:border-[#282E33] bg-white/90 dark:bg-[#080A0C]/90 backdrop-blur-md px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
      <Link
        to="/"
        className="md:hidden text-base font-bold tracking-tight text-zinc-900 dark:text-white whitespace-nowrap shrink-0"
      >
        {APP_CONFIG.appName}
      </Link>

      <form onSubmit={handleSubmit} className="relative flex-1 max-w-xl">
        <Search
          size={16}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-[#A4A9B0] pointer-events-none"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            if (location.pathname === '/search') {
              navigate(val.trim() ? `/search?q=${encodeURIComponent(val)}` : '/search', {
                replace: true,
              });
            }
          }}
          placeholder="Search songs, artists, albums..."
          aria-label="Search music"
          className="w-full pl-10 pr-4 py-2 text-sm rounded-full border border-zinc-200 dark:border-[#282E33] bg-zinc-100/80 dark:bg-[#15191D] text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-[#A4A9B0] focus:outline-none focus:ring-2 focus:ring-[#B7FF3C]"
        />
      </form>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => updatePreferences({ theme: isDark ? 'light' : 'dark' })}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Light mode' : 'Dark mode'}
          className="w-9 h-9 rounded-full border border-zinc-200 dark:border-[#282E33] bg-zinc-100 dark:bg-[#15191D] text-zinc-700 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white flex items-center justify-center transition-colors"
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <Link
          to="/now-playing"
          aria-label="Open full-screen player"
          title="Full-screen player"
          className="w-9 h-9 rounded-full border border-zinc-200 dark:border-[#282E33] bg-zinc-100 dark:bg-[#15191D] text-zinc-700 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white flex items-center justify-center transition-colors"
        >
          <Maximize2 size={15} />
        </Link>
      </div>
    </header>
  );
}
