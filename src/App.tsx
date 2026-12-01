import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AmbientLightLayer } from './components/ambient/AmbientLightLayer';
import { PlaylistPickerModal } from './components/common/PlaylistPickerModal';
import { CardSkeletonGrid } from './components/common/Skeleton';
import { BottomPlayer } from './components/layout/BottomPlayer';
import { MobileNavigation } from './components/layout/MobileNavigation';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { useLenisScroll } from './hooks/useLenisScroll';
import { Home } from './pages/Home';
import { AmbientLightProvider } from './services/ambient/AmbientLightProvider';
import { PlayerProvider, usePlayer } from './services/player/PlayerContext';
import type { Track } from './types/music';

// Route-level code splitting for secondary pages to keep initial bundle lean
const Search = lazy(() => import('./pages/Search').then((m) => ({ default: m.Search })));
const Explore = lazy(() => import('./pages/Explore').then((m) => ({ default: m.Explore })));
const Trending = lazy(() => import('./pages/Trending').then((m) => ({ default: m.Trending })));
const Artists = lazy(() => import('./pages/Artists').then((m) => ({ default: m.Artists })));
const ArtistDetails = lazy(() =>
  import('./pages/ArtistDetails').then((m) => ({ default: m.ArtistDetails }))
);
const Albums = lazy(() => import('./pages/Albums').then((m) => ({ default: m.Albums })));
const AlbumDetails = lazy(() =>
  import('./pages/AlbumDetails').then((m) => ({ default: m.AlbumDetails }))
);
const Genres = lazy(() => import('./pages/Genres').then((m) => ({ default: m.Genres })));
const GenreDetails = lazy(() =>
  import('./pages/GenreDetails').then((m) => ({ default: m.GenreDetails }))
);
const LikedSongs = lazy(() =>
  import('./pages/LikedSongs').then((m) => ({ default: m.LikedSongs }))
);
const Playlists = lazy(() =>
  import('./pages/Playlists').then((m) => ({ default: m.Playlists }))
);
const PlaylistDetails = lazy(() =>
  import('./pages/PlaylistDetails').then((m) => ({ default: m.PlaylistDetails }))
);
const RecentlyPlayed = lazy(() =>
  import('./pages/RecentlyPlayed').then((m) => ({ default: m.RecentlyPlayed }))
);
const Queue = lazy(() => import('./pages/Queue').then((m) => ({ default: m.Queue })));
const NowPlaying = lazy(() =>
  import('./pages/NowPlaying').then((m) => ({ default: m.NowPlaying }))
);
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })));
const About = lazy(() => import('./pages/About').then((m) => ({ default: m.About })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RouteFallback() {
  return (
    <div className="space-y-6 pb-10">
      <div className="h-8 w-52 rounded-lg bg-zinc-200 dark:bg-[#15191D] animate-pulse" />
      <CardSkeletonGrid count={6} />
    </div>
  );
}

function AppShell() {
  const [pickerTrack, setPickerTrack] = useState<Track | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const location = useLocation();
  const scrollWrapperRef = useRef<HTMLElement | null>(null);
  const scrollContentRef = useRef<HTMLDivElement | null>(null);

  const { togglePlayPause, seekBy, toggleMute } = usePlayer();

  useLenisScroll(scrollWrapperRef, scrollContentRef, location.pathname);

  // Global keyboard shortcuts (NowPlaying handles Space/Arrows/Escape itself)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (location.pathname === '/now-playing') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekBy(10);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-10);
      } else if (e.key.toLowerCase() === 'm') {
        toggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [location.pathname, togglePlayPause, seekBy, toggleMute]);

  const handleAddedToPlaylist = useCallback((playlistName: string) => {
    setToast(`Added to "${playlistName}"`);
    window.setTimeout(() => setToast(null), 3000);
  }, []);

  return (
    <div className="relative flex h-screen w-full overflow-hidden bg-zinc-50 dark:bg-[#080A0C] text-zinc-900 dark:text-white">
      <AmbientLightLayer variant="app-backdrop" />

      <div className="relative z-10 flex h-full w-full min-w-0">
        <Sidebar />

        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          <Topbar />

        <main
          ref={scrollWrapperRef}
          className="flex-1 overflow-y-auto custom-scroll px-4 sm:px-6 lg:px-8 pt-6 pb-[148px] md:pb-[104px]"
        >
          <div ref={scrollContentRef}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                <Suspense fallback={<RouteFallback />}>
                  <Routes location={location}>
                    <Route path="/" element={<Home onAddToPlaylist={setPickerTrack} />} />
                    <Route path="/search" element={<Search onAddToPlaylist={setPickerTrack} />} />
                    <Route path="/explore" element={<Explore onAddToPlaylist={setPickerTrack} />} />
                    <Route path="/trending" element={<Trending onAddToPlaylist={setPickerTrack} />} />
                    <Route path="/artists" element={<Artists />} />
                    <Route
                      path="/artist/:provider/:id"
                      element={<ArtistDetails onAddToPlaylist={setPickerTrack} />}
                    />
                    <Route path="/albums" element={<Albums />} />
                    <Route
                      path="/album/:provider/:id"
                      element={<AlbumDetails onAddToPlaylist={setPickerTrack} />}
                    />
                    <Route path="/genres" element={<Genres />} />
                    <Route
                      path="/genres/:slug"
                      element={<GenreDetails onAddToPlaylist={setPickerTrack} />}
                    />
                    <Route path="/liked" element={<LikedSongs onAddToPlaylist={setPickerTrack} />} />
                    <Route path="/playlists" element={<Playlists />} />
                    <Route
                      path="/playlists/:id"
                      element={<PlaylistDetails onAddToPlaylist={setPickerTrack} />}
                    />
                    <Route
                      path="/playlist/:provider/:id"
                      element={<PlaylistDetails onAddToPlaylist={setPickerTrack} />}
                    />
                    <Route
                      path="/recent"
                      element={<RecentlyPlayed onAddToPlaylist={setPickerTrack} />}
                    />
                    <Route path="/queue" element={<Queue />} />
                    <Route
                      path="/now-playing"
                      element={<NowPlaying onAddToPlaylist={setPickerTrack} />}
                    />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="/about" element={<About />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
        </div>
      </div>

      <BottomPlayer />
      <MobileNavigation />

      <PlaylistPickerModal
        track={pickerTrack}
        onClose={() => setPickerTrack(null)}
        onAdded={handleAddedToPlaylist}
      />

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            role="status"
            className="fixed top-20 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#54E68A]/40 bg-[#101316] text-white text-xs font-medium shadow-xl"
          >
            <CheckCircle2 size={15} className="text-[#54E68A]" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <PlayerProvider>
          <AmbientLightProvider>
            <BrowserRouter>
              <AppShell />
            </BrowserRouter>
          </AmbientLightProvider>
        </PlayerProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
