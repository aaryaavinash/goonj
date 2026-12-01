import {
  Activity,
  Clock,
  Compass,
  Disc3,
  Flame,
  Grid2x2,
  Heart,
  Home,
  Info,
  ListMusic,
  ListVideo,
  Search,
  Settings,
  UserRound,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { memo } from 'react';
import { NavLink } from 'react-router-dom';
import { APP_CONFIG } from '../../config/appConfig';

const MAIN_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/trending', label: 'Trending', icon: Flame },
  { to: '/artists', label: 'Artists', icon: UserRound },
  { to: '/albums', label: 'Albums', icon: Disc3 },
  { to: '/genres', label: 'Genres', icon: Grid2x2 },
];

const LIBRARY_NAV = [
  { to: '/liked', label: 'Liked Songs', icon: Heart },
  { to: '/playlists', label: 'Your Playlists', icon: ListMusic },
  { to: '/recent', label: 'Recently Played', icon: Clock },
  { to: '/queue', label: 'Listening Queue', icon: ListVideo },
];

function SidebarNavItem({
  to,
  label,
  icon: Icon,
  end,
}: {
  to: string;
  label: string;
  icon: typeof Home;
  end?: boolean;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
          isActive
            ? 'text-zinc-900 dark:text-[#B7FF3C]'
            : 'text-zinc-600 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100/70 dark:hover:bg-[#1B2025]/50'
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="sidebar-active-bg"
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              className="absolute inset-0 rounded-xl bg-[#B7FF3C]/12 border border-[#B7FF3C]/25 pointer-events-none"
            />
          )}
          <Icon size={17} className="relative z-10 shrink-0" />
          <span className="relative z-10">{label}</span>
        </>
      )}
    </NavLink>
  );
}

export const Sidebar = memo(function Sidebar() {
  return (
    <aside className="hidden md:flex w-[250px] shrink-0 flex-col border-r border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#101316] h-full overflow-y-auto custom-scroll">
      {/* Brand */}
      <div className="px-5 pt-5 pb-4 flex items-center gap-2.5">
        <NavLink to="/" className="flex items-center gap-2.5 focus-visible:outline-none">
          <div className="w-8 h-8 rounded-lg bg-[#B7FF3C]/15 border border-[#B7FF3C]/30 flex items-center justify-center text-[#54E68A]">
            <Activity size={18} strokeWidth={2.4} />
          </div>
          <span className="text-lg font-bold tracking-tight text-zinc-900 dark:text-white whitespace-nowrap">
            {APP_CONFIG.appName}
          </span>
        </NavLink>
      </div>

      {/* Main Nav */}
      <div className="px-3 space-y-6 flex-1">
        <nav aria-label="Main navigation" className="space-y-1">
          {MAIN_NAV.map((item) => (
            <SidebarNavItem
              key={item.to}
              to={item.to}
              label={item.label}
              icon={item.icon}
              end={item.end}
            />
          ))}
        </nav>

        <div>
          <p className="px-3.5 mb-2 text-xs font-semibold text-zinc-400 dark:text-[#A4A9B0]/80">
            Library
          </p>
          <nav aria-label="Library navigation" className="space-y-1">
            {LIBRARY_NAV.map((item) => (
              <SidebarNavItem
                key={item.to}
                to={item.to}
                label={item.label}
                icon={item.icon}
              />
            ))}
          </nav>
        </div>
      </div>

      {/* Bottom Links + 100% Free Card */}
      <div className="px-3 pt-4 pb-5 space-y-3 border-t border-zinc-200 dark:border-[#282E33] mt-4">
        <div className="space-y-1">
          <SidebarNavItem to="/settings" label="Settings" icon={Settings} />
          <SidebarNavItem to="/about" label="About" icon={Info} />
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#15191D] p-3.5 text-center">
          <div className="w-7 h-7 mx-auto mb-2 rounded-full bg-[#B7FF3C]/15 flex items-center justify-center text-[#B7FF3C]">
            <Zap size={14} fill="currentColor" />
          </div>
          <p className="text-xs font-bold text-zinc-900 dark:text-white">
            {APP_CONFIG.freeBadgeTitle}
          </p>
          <p className="text-[11px] text-zinc-500 dark:text-[#A4A9B0] mt-1 leading-relaxed">
            No Ads. No Login.
            <br />
            Just Music.
          </p>
        </div>
      </div>
    </aside>
  );
});
