import { useQuery } from '@tanstack/react-query';
import gsap from 'gsap';
import {
  AlertCircle,
  ArrowLeft,
  Disc3,
  ExternalLink,
  Heart,
  ListMusic,
  Loader2,
  Mic2,
  Minimize2,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Artwork } from '../components/common/Artwork';
import { EmptyState } from '../components/common/EmptyState';
import { LyricsControlsBar } from '../components/lyrics/LyricsControlsBar';
import { LyricsLineRenderer } from '../components/lyrics/LyricsLineRenderer';
import {
  getTrackLyricsOffsetMs,
  saveTrackLyricsOffsetMs,
} from '../database/repositories/libraryRepository';
import { useLyricsSync } from '../hooks/useLyricsSync';
import {
  fetchRichTrackLyrics,
  reportIncorrectLyrics,
} from '../services/music/musicApi';
import { usePlayer, usePlayerProgress } from '../services/player/PlayerContext';
import type {
  LyricsAlignment,
  LyricsCandidateSummary,
  LyricsDisplayMode,
  LyricsFontSize,
  LyricsProviderId,
} from '../types/lyrics';
import type { Track } from '../types/music';
import { formatDuration } from '../utils/format';

export function NowPlaying({ onAddToPlaylist }: { onAddToPlaylist: (track: Track) => void }) {
  const navigate = useNavigate();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const artworkWrapRef = useRef<HTMLDivElement | null>(null);
  const lyricsScrollRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  const {
    currentTrack,
    isPlaying,
    isBuffering,
    volume,
    isMuted,
    isShuffled,
    repeatMode,
    playbackError,
    likedIds,
    preferences,
    playbackRate,
    togglePlayPause,
    nextTrack,
    prevTrack,
    seek,
    seekBy,
    getExactTimeSec,
    setPlaybackRate,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    toggleLike,
    updatePreferences,
  } = usePlayer();
  const { currentTime, duration } = usePlayerProgress();

  const [selectedCandidateId, setSelectedCandidateId] = useState<string | undefined>(undefined);
  const [selectedProvider, setSelectedProvider] = useState<LyricsProviderId | undefined>(undefined);
  const [refreshNonce, setRefreshNonce] = useState<number>(0);
  const [offsetMs, setOffsetMs] = useState<number>(0);
  const [hideLyrics, setHideLyrics] = useState<boolean>(false);
  const [showMobileControls, setShowMobileControls] = useState<boolean>(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState<boolean>(false);
  const [userScrollingPaused, setUserScrollingPaused] = useState<boolean>(false);
  const userScrollTimerRef = useRef<number | null>(null);

  const mode: LyricsDisplayMode = preferences.lyricsMode ?? 'cinematic';
  const fontSize: LyricsFontSize = preferences.lyricsFontSize ?? 'md';
  const alignment: LyricsAlignment = preferences.lyricsAlignment ?? 'left';
  const showTranslation = preferences.showTranslation ?? true;
  const showRomanization = preferences.showRomanization ?? true;

  const reducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    []
  );

  // Reset per-track overrides & load persisted sync offset when track changes
  useEffect(() => {
    setSelectedCandidateId(undefined);
    setSelectedProvider(undefined);
    setRefreshNonce(0);
    setUserScrollingPaused(false);
    if (!currentTrack?.id) {
      setOffsetMs(0);
      return;
    }
    let active = true;
    getTrackLyricsOffsetMs(currentTrack.id).then((saved) => {
      if (active) setOffsetMs(saved);
    });
    return () => {
      active = false;
    };
  }, [currentTrack?.id]);

  // Subtle GSAP scale & depth cue on album cover when playback starts/pauses
  useEffect(() => {
    const el = artworkWrapRef.current;
    if (!el || reducedMotion) return;
    const tween = gsap.to(el, {
      scale: isPlaying ? 1 : 0.96,
      duration: 0.45,
      ease: 'power2.out',
    });
    return () => {
      tween.kill();
    };
  }, [isPlaying, currentTrack?.id, mode, reducedMotion]);

  // Track browser Fullscreen state changes (including native Escape exit)
  useEffect(() => {
    const onFsChange = () => {
      setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleBrowserFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (stageRef.current?.requestFullscreen) {
        await stageRef.current.requestFullscreen();
      }
    } catch {
      // Sandboxed iframe may block Fullscreen API; fail gracefully
    }
  }, []);

  const handleExitPlayer = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
    navigate(-1);
  }, [navigate]);

  // Keyboard shortcuts inside Fullscreen Lyrics Experience
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
        seekBy(5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-5);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setVolume(Math.min(1, volume + 0.05));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setVolume(Math.max(0, volume - 0.05));
      } else if (e.code === 'Escape') {
        if (!document.fullscreenElement) {
          e.preventDefault();
          navigate(-1);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlayPause, seekBy, setVolume, volume, navigate]);

  const {
    data: lyricsResponse,
    isLoading: loadingLyrics,
    isFetching: fetchingLyrics,
    error: lyricsError,
    refetch: refetchLyrics,
  } = useQuery({
    queryKey: [
      'rich-lyrics',
      currentTrack?.id,
      currentTrack?.title,
      currentTrack?.artist,
      selectedProvider ?? 'auto',
      selectedCandidateId ?? 'best',
      refreshNonce,
    ],
    queryFn: ({ signal }) =>
      fetchRichTrackLyrics(
        {
          trackId: currentTrack!.id,
          title: currentTrack!.title,
          artist: currentTrack!.artist,
          album: currentTrack!.album,
          durationSec: currentTrack!.durationSec,
          isrc: currentTrack!.isrc,
          provider: selectedProvider,
          candidateId: selectedCandidateId,
          refresh: refreshNonce > 0,
        },
        signal
      ),
    enabled: Boolean(currentTrack?.title),
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });

  const lyrics = lyricsResponse?.lyrics ?? null;
  const alternatives = lyricsResponse?.alternatives ?? [];
  const songInfo = lyricsResponse?.songInfo ?? null;
  const lines = lyrics?.lines ?? [];
  const timingMode = lyrics?.timingMode ?? 'plain';

  const { activeLineIndex, subscribeTime, getEffectiveTimeMs } = useLyricsSync({
    lines,
    timingMode,
    isPlaying,
    currentTimeSec: currentTime,
    offsetMs,
    getExactTimeSec,
  });

  // Smooth auto-scroll to active line unless user manually scrolled recently
  useEffect(() => {
    if (activeLineIndex < 0 || userScrollingPaused || hideLyrics) return;
    const el = lineRefs.current[activeLineIndex];
    if (el) {
      el.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }
  }, [activeLineIndex, userScrollingPaused, hideLyrics, mode, reducedMotion]);

  const handleManualScroll = useCallback(() => {
    if (timingMode === 'plain') return;
    setUserScrollingPaused(true);
    if (userScrollTimerRef.current) {
      window.clearTimeout(userScrollTimerRef.current);
    }
    userScrollTimerRef.current = window.setTimeout(() => {
      setUserScrollingPaused(false);
    }, 4500);
  }, [timingMode]);

  useEffect(() => {
    return () => {
      if (userScrollTimerRef.current) {
        window.clearTimeout(userScrollTimerRef.current);
      }
    };
  }, []);

  const handleOffsetAdjust = useCallback(
    (deltaMs: number) => {
      setOffsetMs((prev) => {
        const next = Math.max(-15_000, Math.min(15_000, prev + deltaMs));
        if (currentTrack?.id) void saveTrackLyricsOffsetMs(currentTrack.id, next);
        return next;
      });
    },
    [currentTrack?.id]
  );

  const handleOffsetReset = useCallback(() => {
    setOffsetMs(0);
    if (currentTrack?.id) void saveTrackLyricsOffsetMs(currentTrack.id, 0);
  }, [currentTrack?.id]);

  const handleSeekToMs = useCallback(
    (ms: number) => {
      const targetSec = Math.max(0, (ms - offsetMs) / 1000);
      seek(targetSec);
      setUserScrollingPaused(false);
    },
    [offsetMs, seek]
  );

  const handleSelectCandidate = useCallback((cand: LyricsCandidateSummary) => {
    setSelectedProvider(cand.provider);
    setSelectedCandidateId(cand.id);
  }, []);

  const handleRetryLyrics = useCallback(() => {
    setRefreshNonce((n) => n + 1);
    void refetchLyrics();
  }, [refetchLyrics]);

  const handleReportSubmit = useCallback(
    async (reason: string, details?: string) => {
      if (!lyrics) return;
      await reportIncorrectLyrics({
        trackKey: lyrics.trackKey,
        trackId: currentTrack?.id,
        provider: lyrics.provider,
        reason,
        details,
      });
    },
    [lyrics, currentTrack?.id]
  );

  if (!currentTrack) {
    return (
      <div className="py-12">
        <EmptyState
          icon={Disc3}
          title="Nothing is playing right now"
          description="Pick any song from Home, Search, or Trending to launch the full-screen cinematic player and synchronized lyrics."
          action={
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#B7FF3C] text-[#080A0C] text-xs font-semibold"
            >
              Browse Music
            </Link>
          }
        />
      </div>
    );
  }

  const totalDur = duration || currentTrack.durationSec || 0;
  const progressPct = totalDur > 0 ? Math.min(100, (currentTime / totalDur) * 100) : 0;
  const isLiked = likedIds.has(currentTrack.id);

  const artistLink = currentTrack.artistId
    ? `/artist/${currentTrack.artistId.split(':')[0]}/${currentTrack.artistId.split(':')[1]}`
    : null;
  const albumLink = currentTrack.albumId
    ? `/album/${currentTrack.albumId.split(':')[0]}/${currentTrack.albumId.split(':')[1]}`
    : null;

  const lyricsStatusLabel = lyrics
    ? lyrics.instrumental
      ? 'Instrumental'
      : lyrics.timingMode === 'word'
      ? `Word Sync · ${lyrics.providerLabel}`
      : lyrics.timingMode === 'line'
      ? `Line Sync · ${lyrics.providerLabel}`
      : `Plain Lyrics · ${lyrics.providerLabel}`
    : 'Lyrics';

  const renderLyricsStage = () => {
    if (hideLyrics) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-center space-y-3 py-10">
          <Mic2 size={32} className="text-white/35" />
          <p className="text-sm font-medium text-white/75">Lyrics hidden</p>
          <button
            type="button"
            onClick={() => setHideLyrics(false)}
            className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors"
          >
            Show Lyrics
          </button>
        </div>
      );
    }

    if (loadingLyrics) {
      return (
        <div className="flex flex-col items-center justify-center h-full gap-3 py-12 text-white/70">
          <Loader2 size={24} className="animate-spin text-[#B7FF3C]" />
          <p className="text-sm font-medium">Loading synchronized lyrics...</p>
          <div className="w-full max-w-md space-y-3 pt-4 opacity-40">
            <div className="h-7 w-4/5 rounded-lg bg-white/15 animate-pulse" />
            <div className="h-7 w-3/5 rounded-lg bg-white/10 animate-pulse" />
            <div className="h-7 w-11/12 rounded-lg bg-white/10 animate-pulse" />
          </div>
        </div>
      );
    }

    if (lyricsError) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-center space-y-3 py-10 px-4">
          <AlertCircle size={32} className="text-red-400" />
          <p className="text-sm font-semibold text-white">Unable to fetch lyrics right now</p>
          <p className="text-xs text-white/60 max-w-sm">
            {lyricsError instanceof Error ? lyricsError.message : 'Network error loading lyrics.'}
          </p>
          <button
            type="button"
            onClick={handleRetryLyrics}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#B7FF3C] text-[#080A0C] text-xs font-semibold"
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      );
    }

    if (lyrics?.instrumental) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-center space-y-3 py-12 px-4">
          <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
            <Music size={28} className="text-[#54E68A]" />
          </div>
          <p className="text-lg font-bold text-white">Instrumental Track</p>
          <p className="text-xs text-white/65 max-w-xs">
            This recording is verified as an instrumental piece with no vocal lyrics.
          </p>
        </div>
      );
    }

    if (!lyrics || lines.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-center space-y-3 py-12 px-4">
          <Mic2 size={32} className="text-white/40" />
          <p className="text-base font-semibold text-white">No lyrics available for this track</p>
          <p className="text-xs text-white/60 max-w-sm">
            We checked LRCLIB, BetterLyrics, and KuGou for &ldquo;{currentTrack.title}&rdquo; by{' '}
            {currentTrack.artist} without a confident match.
          </p>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleRetryLyrics}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors"
            >
              <RefreshCw size={13} />
              <span>Retry Search</span>
            </button>
            {songInfo?.url && (
              <a
                href={songInfo.url}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#B7FF3C] transition-colors"
              >
                <span>Genius Info</span>
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="relative h-full flex flex-col">
        {lyrics.timingMode === 'plain' && (
          <div className="mb-3 inline-flex items-center self-start gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-white/75">
            <span>Plain Lyrics (unsynchronized — timestamps are not fabricated)</span>
          </div>
        )}

        {userScrollingPaused && lyrics.timingMode !== 'plain' && (
          <div className="sticky top-2 z-20 flex justify-center pointer-events-none">
            <button
              type="button"
              onClick={() => {
                setUserScrollingPaused(false);
                const el = lineRefs.current[activeLineIndex];
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className="pointer-events-auto px-3.5 py-1.5 rounded-full bg-[#B7FF3C] text-[#080A0C] text-[11px] font-bold shadow-lg"
            >
              Resync Auto-Scroll
            </button>
          </div>
        )}

        <div
          ref={lyricsScrollRef}
          data-lenis-prevent
          onWheel={handleManualScroll}
          onTouchMove={handleManualScroll}
          className="flex-1 overflow-y-auto custom-scroll mx-lyrics-mask pr-2 py-10 sm:py-16 space-y-3 sm:space-y-4"
        >
          {lines.map((line, i) => (
            <LyricsLineRenderer
              key={line.id}
              line={line}
              index={i}
              activeIndex={activeLineIndex}
              timingMode={timingMode}
              displayMode={mode}
              fontSize={fontSize}
              alignment={alignment}
              showTranslation={showTranslation}
              showRomanization={showRomanization}
              subscribeTime={subscribeTime}
              getEffectiveTimeMs={getEffectiveTimeMs}
              onSeekToMs={handleSeekToMs}
              lineRef={(el) => {
                lineRefs.current[i] = el;
              }}
              reducedMotion={reducedMotion}
            />
          ))}

          {/* Source Attribution Footer */}
          <div className="pt-8 pb-4 text-[11px] text-white/40 flex flex-wrap items-center justify-between gap-2 border-t border-white/10">
            <span>{lyrics.attribution}</span>
            {songInfo?.url && (
              <a
                href={songInfo.url}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 text-[#B7FF3C]/80 hover:text-[#B7FF3C]"
              >
                <span>Song Context on Genius</span>
                <ExternalLink size={11} />
              </a>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      ref={stageRef}
      className="relative rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-[#080A0C] text-white overflow-hidden min-h-[calc(100vh-110px)] lg:h-[calc(100vh-92px)] flex flex-col select-none"
    >
      {/* Dynamic Blurred Album Artwork Backdrop */}
      {currentTrack.artworkUrl ? (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={currentTrack.artworkUrl}
            alt=""
            className={`w-full h-full object-cover scale-125 blur-3xl opacity-45 transition-transform duration-1000 ${
              isPlaying && !reducedMotion ? 'scale-[1.32]' : 'scale-125'
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#080A0C]/75 via-[#080A0C]/65 to-[#050708]/95" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_28%_40%,rgba(183,255,60,0.06),transparent_55%)]" />
        </div>
      ) : (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#15191D] via-[#080A0C] to-[#050608]" />
      )}

      {/* Top Minimal Header */}
      <header className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-8 py-3.5 border-b border-white/10 bg-black/20 backdrop-blur-md">
        <button
          type="button"
          onClick={() => void handleExitPlayer()}
          aria-label="Exit fullscreen player"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-white/85 hover:text-white transition-colors"
        >
          <ArrowLeft size={15} />
          <span className="hidden sm:inline">Exit Fullscreen</span>
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/10 text-[11px] font-medium text-white/85 truncate">
            <Mic2 size={12} className="text-[#B7FF3C] shrink-0" />
            <span className="truncate">{lyricsStatusLabel}</span>
            {fetchingLyrics && !loadingLyrics && (
              <Loader2 size={11} className="animate-spin text-[#B7FF3C]" />
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMobileControls((v) => !v)}
            aria-label="Toggle lyrics controls"
            className="lg:hidden p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80"
          >
            <SlidersHorizontal size={15} />
          </button>

          <Link
            to="/queue"
            aria-label="Open queue"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white/90 transition-colors"
          >
            <ListMusic size={14} />
            <span className="hidden sm:inline">Queue</span>
          </Link>
        </div>
      </header>

      {/* Main Content Stage */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col">
        {mode === 'cinematic' ? (
          /* MODE A: CINEMATIC (Desktop: 2-column Artwork + Controls Left, Lyrics Right; Mobile: Artwork top + Lyrics below) */
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 px-5 sm:px-10 py-5 lg:py-8 items-center">
            {/* LEFT AREA: Large Square Album Cover (400-500px on desktop) + Track Info & Transport */}
            <div
              className={`${
                hideLyrics
                  ? 'lg:col-span-12 max-w-lg mx-auto'
                  : 'lg:col-span-5 xl:col-span-5 max-w-[460px] mx-auto w-full'
              } flex flex-col items-center space-y-4 lg:space-y-5`}
            >
              <div
                ref={artworkWrapRef}
                className="w-56 h-56 sm:w-72 sm:h-72 lg:w-[360px] lg:h-[360px] xl:w-[430px] xl:h-[430px] rounded-2xl overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.65)] border border-white/15 bg-white/5"
              >
                <Artwork
                  src={currentTrack.artworkUrl}
                  alt={currentTrack.title}
                  className="w-full h-full object-cover"
                  iconSize={64}
                  priority
                />
              </div>

              {/* Track Title, Artist, Like & Add */}
              <div className="w-full flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="text-lg sm:text-2xl font-bold text-white truncate">
                    {currentTrack.title}
                  </h1>
                  <div className="text-xs sm:text-sm text-white/70 truncate mt-0.5">
                    {artistLink ? (
                      <Link to={artistLink} className="hover:text-white hover:underline">
                        {currentTrack.artist}
                      </Link>
                    ) : (
                      currentTrack.artist
                    )}
                    {currentTrack.album && (
                      <>
                        {' · '}
                        {albumLink ? (
                          <Link to={albumLink} className="hover:text-white hover:underline">
                            {currentTrack.album}
                          </Link>
                        ) : (
                          currentTrack.album
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.85 }}
                    onClick={() => void toggleLike(currentTrack)}
                    aria-label={isLiked ? 'Unlike song' : 'Like song'}
                    className={`p-2 rounded-xl transition-colors ${
                      isLiked ? 'text-[#B7FF3C]' : 'text-white/60 hover:text-white'
                    }`}
                  >
                    <Heart size={20} fill={isLiked ? 'currentColor' : 'none'} />
                  </motion.button>
                  <button
                    type="button"
                    onClick={() => onAddToPlaylist(currentTrack)}
                    aria-label="Add to playlist"
                    className="p-2 rounded-xl text-white/60 hover:text-white transition-colors"
                  >
                    <Plus size={20} />
                  </button>
                </div>
              </div>

              {playbackError && (
                <div
                  role="alert"
                  className="w-full rounded-xl border border-red-700/60 bg-red-950/50 px-3 py-2 text-xs text-red-200 flex items-center gap-2"
                >
                  <AlertCircle size={14} className="text-red-400 shrink-0" />
                  <span className="truncate">{playbackError}</span>
                </div>
              )}

              {/* Scrubber */}
              <div className="w-full space-y-1">
                <input
                  type="range"
                  min={0}
                  max={totalDur || 100}
                  step={0.25}
                  value={Math.min(currentTime, totalDur || 100)}
                  aria-label="Seek playback position"
                  onChange={(e) => seek(parseFloat(e.target.value))}
                  style={{
                    background: `linear-gradient(to right, #B7FF3C ${progressPct}%, rgba(255, 255, 255, 0.22) ${progressPct}%)`,
                  }}
                  className="mx-range w-full h-1.5 rounded-full"
                />
                <div className="flex justify-between font-mono text-[11px] tabular-nums text-white/65">
                  <span>{formatDuration(currentTime)}</span>
                  <span>-{formatDuration(Math.max(0, totalDur - currentTime))}</span>
                </div>
              </div>

              {/* Transport */}
              <div className="flex items-center justify-between w-full max-w-xs">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  aria-label="Toggle shuffle"
                  className={`p-2 rounded-lg transition-colors ${
                    isShuffled ? 'text-[#B7FF3C]' : 'text-white/55 hover:text-white'
                  }`}
                >
                  <Shuffle size={17} />
                </button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={prevTrack}
                  aria-label="Previous track"
                  className="p-2 rounded-lg text-white/85 hover:text-white"
                >
                  <SkipBack size={22} fill="currentColor" />
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-13 h-13 rounded-full bg-white text-[#080A0C] hover:bg-[#B7FF3C] flex items-center justify-center shadow-xl transition-colors"
                >
                  {isBuffering ? (
                    <Loader2 size={21} className="animate-spin" />
                  ) : isPlaying ? (
                    <Pause size={22} fill="currentColor" />
                  ) : (
                    <Play size={22} fill="currentColor" className="ml-0.5" />
                  )}
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={nextTrack}
                  aria-label="Next track"
                  className="p-2 rounded-lg text-white/85 hover:text-white"
                >
                  <SkipForward size={22} fill="currentColor" />
                </motion.button>

                <button
                  type="button"
                  onClick={cycleRepeat}
                  aria-label={`Repeat mode: ${repeatMode}`}
                  className={`p-2 rounded-lg transition-colors ${
                    repeatMode !== 'off' ? 'text-[#B7FF3C]' : 'text-white/55 hover:text-white'
                  }`}
                >
                  {repeatMode === 'one' ? <Repeat1 size={17} /> : <Repeat size={17} />}
                </button>
              </div>

              {/* Volume */}
              <div className="hidden sm:flex items-center gap-3 w-full max-w-xs">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="text-white/60 hover:text-white"
                >
                  {isMuted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={isMuted ? 0 : volume}
                  aria-label="Volume"
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  style={{
                    background: `linear-gradient(to right, #FFFFFF ${(isMuted ? 0 : volume) * 100}%, rgba(255, 255, 255, 0.2) ${(isMuted ? 0 : volume) * 100}%)`,
                  }}
                  className="mx-range flex-1 h-1 rounded-full"
                />
              </div>
            </div>

            {/* RIGHT AREA: Scrollable Lyrics Container */}
            {!hideLyrics && (
              <div className="lg:col-span-7 xl:col-span-7 h-[380px] sm:h-[440px] lg:h-[calc(100vh-230px)] min-h-0 flex flex-col">
                {renderLyricsStage()}
              </div>
            )}
          </div>
        ) : (
          /* MODE B (KARAOKE) & MODE C (MINIMAL) */
          <div className="flex-1 min-h-0 flex flex-col max-w-5xl w-full mx-auto px-5 sm:px-10 py-4">
            {/* Compact Header Info (Minimal hides artwork completely; Karaoke shows compact thumbnail) */}
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/10">
              <div className="flex items-center gap-3.5 min-w-0">
                {mode === 'karaoke' && (
                  <div
                    ref={artworkWrapRef}
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden border border-white/15 shrink-0 shadow-lg"
                  >
                    <Artwork
                      src={currentTrack.artworkUrl}
                      alt={currentTrack.title}
                      className="w-full h-full object-cover"
                      iconSize={20}
                      priority
                    />
                  </div>
                )}
                <div className="min-w-0">
                  <h1 className="text-base sm:text-xl font-bold text-white truncate">
                    {currentTrack.title}
                  </h1>
                  <p className="text-xs sm:text-sm text-white/65 truncate">
                    {currentTrack.artist}
                    {currentTrack.album ? ` · ${currentTrack.album}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.85 }}
                  onClick={() => void toggleLike(currentTrack)}
                  aria-label={isLiked ? 'Unlike song' : 'Like song'}
                  className={`p-2 rounded-xl ${
                    isLiked ? 'text-[#B7FF3C]' : 'text-white/60 hover:text-white'
                  }`}
                >
                  <Heart size={18} fill={isLiked ? 'currentColor' : 'none'} />
                </motion.button>
              </div>
            </div>

            {/* Lyrics Stage */}
            <div className="flex-1 min-h-0">{renderLyricsStage()}</div>
          </div>
        )}
      </div>

      {/* Bottom Floating Player (visible in Karaoke/Minimal or compact on Cinematic) + Lyrics Controls Bar */}
      <div className="relative z-20 px-4 sm:px-8 pb-4 pt-2 space-y-2.5 bg-gradient-to-t from-black/80 via-black/45 to-transparent">
        {/* Floating Transport Dock for Karaoke & Minimal modes */}
        <AnimatePresence>
          {mode !== 'cinematic' && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.18 }}
              className="max-w-3xl mx-auto rounded-2xl border border-white/15 bg-black/55 backdrop-blur-2xl px-4 py-2.5 flex flex-col sm:flex-row items-center gap-3 shadow-2xl"
            >
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={prevTrack}
                  aria-label="Previous track"
                  className="p-2 rounded-lg text-white/80 hover:text-white"
                >
                  <SkipBack size={18} fill="currentColor" />
                </button>
                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-10 h-10 rounded-full bg-[#B7FF3C] text-[#080A0C] flex items-center justify-center"
                >
                  {isBuffering ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : isPlaying ? (
                    <Pause size={18} fill="currentColor" />
                  ) : (
                    <Play size={18} fill="currentColor" className="ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={nextTrack}
                  aria-label="Next track"
                  className="p-2 rounded-lg text-white/80 hover:text-white"
                >
                  <SkipForward size={18} fill="currentColor" />
                </button>
              </div>

              <div className="flex items-center gap-2.5 flex-1 w-full">
                <span className="font-mono text-[11px] tabular-nums text-white/65 w-10 text-right">
                  {formatDuration(currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={totalDur || 100}
                  step={0.25}
                  value={Math.min(currentTime, totalDur || 100)}
                  aria-label="Playback progress"
                  onChange={(e) => seek(parseFloat(e.target.value))}
                  style={{
                    background: `linear-gradient(to right, #B7FF3C ${progressPct}%, rgba(255, 255, 255, 0.22) ${progressPct}%)`,
                  }}
                  className="mx-range flex-1 h-1.5 rounded-full"
                />
                <span className="font-mono text-[11px] tabular-nums text-white/65 w-10">
                  {formatDuration(totalDur)}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void toggleLike(currentTrack)}
                  aria-label={isLiked ? 'Unlike song' : 'Like song'}
                  className={`p-2 rounded-lg ${isLiked ? 'text-[#B7FF3C]' : 'text-white/65 hover:text-white'}`}
                >
                  <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} />
                </button>
                <Link
                  to="/queue"
                  aria-label="Queue"
                  className="p-2 rounded-lg text-white/65 hover:text-white"
                >
                  <ListMusic size={16} />
                </Link>
                <button
                  type="button"
                  onClick={() => void handleExitPlayer()}
                  aria-label="Exit fullscreen"
                  className="p-2 rounded-lg text-white/65 hover:text-white"
                >
                  <Minimize2 size={16} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Lyrics Display Controls (always shown on desktop, toggled cleanly on mobile) */}
        <div className={`${showMobileControls ? 'block' : 'hidden'} lg:block max-w-6xl mx-auto`}>
          <LyricsControlsBar
            lyrics={lyrics}
            alternatives={alternatives}
            mode={mode}
            fontSize={fontSize}
            alignment={alignment}
            offsetMs={offsetMs}
            playbackRate={playbackRate}
            showTranslation={showTranslation}
            showRomanization={showRomanization}
            isBrowserFullscreen={isBrowserFullscreen}
            hideLyrics={hideLyrics}
            onModeChange={(nextMode) => updatePreferences({ lyricsMode: nextMode })}
            onFontSizeChange={(sz) => updatePreferences({ lyricsFontSize: sz })}
            onAlignmentChange={(align) => updatePreferences({ lyricsAlignment: align })}
            onOffsetAdjust={handleOffsetAdjust}
            onOffsetReset={handleOffsetReset}
            onPlaybackRateChange={setPlaybackRate}
            onToggleTranslation={() =>
              updatePreferences({ showTranslation: !showTranslation })
            }
            onToggleRomanization={() =>
              updatePreferences({ showRomanization: !showRomanization })
            }
            onSelectCandidate={handleSelectCandidate}
            onRetry={handleRetryLyrics}
            onToggleBrowserFullscreen={() => void toggleBrowserFullscreen()}
            onToggleHideLyrics={() => setHideLyrics((v) => !v)}
            onReportSubmit={handleReportSubmit}
          />
        </div>
      </div>
    </div>
  );
}
