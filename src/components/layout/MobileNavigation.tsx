import { Compass, Heart, Home, ListMusic, Search } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const MOBILE_TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/liked', label: 'Liked', icon: Heart },
  { to: '/playlists', label: 'Playlists', icon: ListMusic },
];

export function MobileNavigation() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 h-[60px] border-t border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#080A0C] grid grid-cols-5 items-center"
    >
      {MOBILE_TABS.map((tab) => {
        const Icon = tab.icon;
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 h-full text-[11px] font-medium transition-colors ${
                isActive
                  ? 'text-emerald-700 dark:text-[#B7FF3C]'
                  : 'text-zinc-500 dark:text-[#A4A9B0]'
              }`
            }
          >
            <Icon size={18} />
            <span>{tab.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
