import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  clearLikedSongs as dbClearLikedSongs,
  DEFAULT_AMBIENT_SETTINGS,
  getLikedSongs,
  loadPreferences,
  loadQueueState,
  recordTrackPlay,
  savePreferences,
  saveQueueState,
  toggleLikeTrack,
} from '../../database/repositories/libraryRepository';
import type { PlayerPreferences, RepeatMode, ThemePreference, Track } from '../../types/music';
import { AudioEngine } from './AudioEngine';

export interface AudioOutputDevice {
  deviceId: string;
  label: string;
}

interface PlayerProgressValue {
  currentTime: number;
  duration: number;
}

interface PlayerContextValue {
  currentTrack: Track | null;
  queue: Track[];
  currentIndex: number;
  isPlaying: boolean;
  isBuffering: boolean;
  volume: number;
  isMuted: boolean;
  isShuffled: boolean;
  repeatMode: RepeatMode;
  playbackError: string | null;
  likedIds: Set<string>;
  preferences: PlayerPreferences;
  outputDevices: AudioOutputDevice[];
  selectedOutputId: string;
  supportsOutputRouting: boolean;
  playbackRate: number;
  playTrack: (track: Track, newQueue?: Track[]) => void;
  playList: (tracks: Track[], startIndex?: number, shuffled?: boolean) => void;
  togglePlayPause: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seek: (seconds: number) => void;
  seekBy: (deltaSeconds: number) => void;
  getExactTimeSec: () => number;
  setPlaybackRate: (rate: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (track: Track) => void;
  playNextInQueue: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  toggleLike: (track: Track) => Promise<boolean>;
  refreshLikedSongs: () => Promise<void>;
  clearError: () => void;
  updatePreferences: (patch: Partial<PlayerPreferences>) => void;
  selectOutputDevice: (deviceId: string) => Promise<void>;
  resetAllLiked: () => Promise<void>;
  ensureAudioAnalyser: () => { analyser: AnalyserNode; context: AudioContext } | null;
  resumeAudioAnalysis: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);
const PlayerProgressContext = createContext<PlayerProgressValue>({
  currentTime: 0,
  duration: 0,
});

function applyThemeToDocument(theme: ThemePreference) {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const shouldBeDark = theme === 'dark' || (theme === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', shouldBeDark);
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<PlayerPreferences>(() => loadPreferences());
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(preferences.defaultVolume);
  const [isMuted, setIsMuted] = useState(false);
  const [isShuffled, setIsShuffled] = useState(preferences.shuffle);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>(preferences.repeat);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [outputDevices, setOutputDevices] = useState<AudioOutputDevice[]>([]);
  const [selectedOutputId, setSelectedOutputId] = useState<string>('default');
  const [supportsOutputRouting, setSupportsOutputRouting] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState<number>(1);

  const engineRef = useRef<AudioEngine | null>(null);
  const handleEndedRef = useRef<() => void>(() => {});
  const currentTrackRef = useRef<Track | null>(null);
  const currentTimeRef = useRef<number>(0);
  const retryCountRef = useRef<number>(0);

  const currentTrack =
    currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;
  currentTrackRef.current = currentTrack;
  currentTimeRef.current = currentTime;

  useEffect(() => {
    applyThemeToDocument(preferences.theme);
  }, [preferences.theme]);

  // Initialize Engine + restore saved queue & likes
  useEffect(() => {
    const engine = new AudioEngine({
      onTimeUpdate: (time, dur) => {
        currentTimeRef.current = time;
        setCurrentTime(time);
        if (dur > 0) setDuration(dur);
      },
      onBufferingChange: (buf) => setIsBuffering(buf),
      onPlayStateChange: (playing) => setIsPlaying(playing),
      onEnded: () => handleEndedRef.current(),
      onError: async (msg) => {
        const active = currentTrackRef.current;
        if (active?.provider === 'audius' && retryCountRef.current < 1) {
          retryCountRef.current += 1;
          const refreshedUrl = `/api/stream/audius/${encodeURIComponent(active.providerTrackId)}?r=${Date.now()}`;
          await engine.loadAndPlay(refreshedUrl, 0);
          return;
        }
        setPlaybackError(msg);
      },
    });

    engine.setVolume(preferences.defaultVolume);
    setSupportsOutputRouting(engine.supportsOutputSelection());
    engineRef.current = engine;

    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((devices) => {
          const outputs = devices
            .filter((d) => d.kind === 'audiooutput')
            .map((d, idx) => ({
              deviceId: d.deviceId,
              label: d.label || `Audio Output ${idx + 1}`,
            }));
          setOutputDevices(outputs);
        })
        .catch(() => {});
    }

    getLikedSongs()
      .then((rows) => setLikedIds(new Set(rows.map((r) => r.track.id))))
      .catch(() => {});

    loadQueueState()
      .then((saved) => {
        if (saved && saved.queue.length > 0) {
          setQueue(saved.queue);
          const idx = Math.max(0, Math.min(saved.currentIndex, saved.queue.length - 1));
          setCurrentIndex(idx);
          setRepeatMode(saved.repeatMode);
          setIsShuffled(saved.isShuffled);
          const track = saved.queue[idx];
          if (track?.streamUrl) {
            engine.loadOnly(track.streamUrl, saved.currentTimeSec || 0);
            setDuration(track.durationSec || 0);
            currentTimeRef.current = saved.currentTimeSec || 0;
            setCurrentTime(saved.currentTimeSec || 0);
          }
        }
      })
      .catch(() => {});

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Periodically save queue state every ~5s without forcing PlayerContext re-renders
  const timeBucket = Math.floor(currentTime / 5);
  useEffect(() => {
    if (queue.length === 0) return;
    const timer = window.setTimeout(() => {
      void saveQueueState({
        queue,
        currentIndex,
        currentTimeSec: currentTimeRef.current,
        repeatMode,
        isShuffled,
      });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [queue, currentIndex, repeatMode, isShuffled, timeBucket]);

  const startTrackAtIndex = useCallback((list: Track[], index: number) => {
    const track = list[index];
    if (!track) return;
    retryCountRef.current = 0;
    setPlaybackError(null);
    currentTimeRef.current = 0;
    setCurrentTime(0);
    setDuration(track.durationSec || 0);

    if (
      !track.streamUrl ||
      track.streamCapability === 'metadata-only' ||
      track.streamCapability === 'unsupported'
    ) {
      setIsPlaying(false);
      setPlaybackError(
        `"${track.title}" provides metadata only and does not include a playable audio stream from ${track.provider}.`
      );
      return;
    }

    void recordTrackPlay(track).catch(() => {});
    void engineRef.current?.loadAndPlay(track.streamUrl, 0);
  }, []);

  const playTrack = useCallback(
    (track: Track, newQueue?: Track[]) => {
      if (currentTrack?.id === track.id && (!newQueue || newQueue.length === 0)) {
        if (isPlaying) {
          engineRef.current?.pause();
        } else if (track.streamUrl) {
          void engineRef.current?.play();
        }
        return;
      }

      const targetQueue = newQueue && newQueue.length > 0 ? newQueue : [track];
      let idx = targetQueue.findIndex((t) => t.id === track.id);
      if (idx === -1) idx = 0;
      setQueue(targetQueue);
      setCurrentIndex(idx);
      startTrackAtIndex(targetQueue, idx);
    },
    [currentTrack, isPlaying, startTrackAtIndex]
  );

  const playList = useCallback(
    (tracks: Track[], startIndex = 0, shuffled = false) => {
      if (tracks.length === 0) return;
      setIsShuffled(shuffled);
      const chosenIdx = shuffled
        ? Math.floor(Math.random() * tracks.length)
        : Math.max(0, Math.min(startIndex, tracks.length - 1));
      setQueue(tracks);
      setCurrentIndex(chosenIdx);
      startTrackAtIndex(tracks, chosenIdx);
    },
    [startTrackAtIndex]
  );

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return;
    if (isPlaying) {
      engineRef.current?.pause();
    } else {
      if (!currentTrack.streamUrl) {
        setPlaybackError('This track does not have a playable audio stream.');
        return;
      }
      setPlaybackError(null);
      void engineRef.current?.play();
    }
  }, [currentTrack, isPlaying]);

  const advanceTrack = useCallback(
    (fromAutoEnd = false) => {
      if (queue.length === 0) return;
      if (fromAutoEnd && repeatMode === 'one' && currentIndex >= 0) {
        startTrackAtIndex(queue, currentIndex);
        return;
      }
      if (isShuffled && queue.length > 1) {
        let nextIdx = Math.floor(Math.random() * queue.length);
        if (nextIdx === currentIndex) {
          nextIdx = (currentIndex + 1) % queue.length;
        }
        setCurrentIndex(nextIdx);
        startTrackAtIndex(queue, nextIdx);
        return;
      }
      const nextIdx = currentIndex + 1;
      if (nextIdx < queue.length) {
        setCurrentIndex(nextIdx);
        startTrackAtIndex(queue, nextIdx);
      } else if (repeatMode === 'all') {
        setCurrentIndex(0);
        startTrackAtIndex(queue, 0);
      } else {
        engineRef.current?.pause();
      }
    },
    [queue, repeatMode, currentIndex, isShuffled, startTrackAtIndex]
  );

  const nextTrack = useCallback(() => {
    advanceTrack(false);
  }, [advanceTrack]);

  const prevTrack = useCallback(() => {
    if (currentTimeRef.current > 3) {
      engineRef.current?.seek(0);
      currentTimeRef.current = 0;
      setCurrentTime(0);
      return;
    }
    if (queue.length === 0) return;
    const prevIdx = currentIndex <= 0 ? queue.length - 1 : currentIndex - 1;
    setCurrentIndex(prevIdx);
    startTrackAtIndex(queue, prevIdx);
  }, [queue, currentIndex, startTrackAtIndex]);

  useEffect(() => {
    handleEndedRef.current = () => {
      if (preferences.autoplay) {
        advanceTrack(true);
      }
    };
  }, [advanceTrack, preferences.autoplay]);

  const seek = useCallback((seconds: number) => {
    const next = Math.max(0, seconds);
    engineRef.current?.seek(next);
    currentTimeRef.current = next;
    setCurrentTime(next);
  }, []);

  const seekBy = useCallback(
    (deltaSeconds: number) => {
      seek(currentTimeRef.current + deltaSeconds);
    },
    [seek]
  );

  const getExactTimeSec = useCallback(() => {
    return engineRef.current?.getExactTimeSec() ?? currentTimeRef.current;
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    const clamped = Math.max(0.5, Math.min(2, rate));
    setPlaybackRateState(clamped);
    engineRef.current?.setPlaybackRate(clamped);
  }, []);

  const setVolume = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(1, vol));
      setVolumeState(clamped);
      if (clamped > 0 && isMuted) {
        setIsMuted(false);
        engineRef.current?.setMuted(false);
      }
      engineRef.current?.setVolume(clamped);
    },
    [isMuted]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const toggleShuffle = useCallback(() => setIsShuffled((s) => !s), []);

  const cycleRepeat = useCallback(
    () => setRepeatMode((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')),
    []
  );

  const addToQueue = useCallback((track: Track) => {
    setQueue((prev) => {
      if (prev.length === 0) {
        setCurrentIndex(0);
        return [track];
      }
      return [...prev, track];
    });
  }, []);

  const playNextInQueue = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        if (prev.length === 0) {
          setCurrentIndex(0);
          return [track];
        }
        const copy = [...prev];
        copy.splice(Math.max(0, currentIndex + 1), 0, track);
        return copy;
      });
    },
    [currentIndex]
  );

  const removeFromQueue = useCallback(
    (index: number) => {
      setQueue((prev) => {
        if (index < 0 || index >= prev.length) return prev;
        const copy = prev.filter((_, i) => i !== index);
        if (index < currentIndex) {
          setCurrentIndex((ci) => Math.max(0, ci - 1));
        } else if (index === currentIndex) {
          if (copy.length === 0) {
            engineRef.current?.pause();
            setCurrentIndex(-1);
          } else {
            const clampedIdx = Math.min(index, copy.length - 1);
            setCurrentIndex(clampedIdx);
            startTrackAtIndex(copy, clampedIdx);
          }
        }
        return copy;
      });
    },
    [currentIndex, startTrackAtIndex]
  );

  const reorderQueue = useCallback(
    (fromIndex: number, toIndex: number) => {
      setQueue((prev) => {
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= prev.length ||
          toIndex >= prev.length ||
          fromIndex === toIndex
        ) {
          return prev;
        }
        const copy = [...prev];
        const activeId = prev[currentIndex]?.id;
        const [moved] = copy.splice(fromIndex, 1);
        copy.splice(toIndex, 0, moved);
        if (activeId) {
          const newIdx = copy.findIndex((t) => t.id === activeId);
          if (newIdx !== -1) setCurrentIndex(newIdx);
        }
        return copy;
      });
    },
    [currentIndex]
  );

  const clearQueue = useCallback(() => {
    if (currentTrack) {
      setQueue([currentTrack]);
      setCurrentIndex(0);
    } else {
      setQueue([]);
      setCurrentIndex(-1);
    }
  }, [currentTrack]);

  const toggleLike = useCallback(async (track: Track) => {
    const liked = await toggleLikeTrack(track);
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (liked) next.add(track.id);
      else next.delete(track.id);
      return next;
    });
    return liked;
  }, []);

  const refreshLikedSongs = useCallback(async () => {
    const rows = await getLikedSongs();
    setLikedIds(new Set(rows.map((r) => r.track.id)));
  }, []);

  const resetAllLiked = useCallback(async () => {
    await dbClearLikedSongs();
    setLikedIds(new Set());
  }, []);

  const clearError = useCallback(() => setPlaybackError(null), []);

  const updatePreferences = useCallback((patch: Partial<PlayerPreferences>) => {
    setPreferences((prev) => {
      const next: PlayerPreferences = {
        ...prev,
        ...patch,
        ambient: patch.ambient
          ? {
              ...DEFAULT_AMBIENT_SETTINGS,
              ...(prev.ambient ?? {}),
              ...patch.ambient,
            }
          : prev.ambient,
      };
      savePreferences(next);
      if (patch.theme) applyThemeToDocument(patch.theme);
      if (typeof patch.defaultVolume === 'number') {
        setVolumeState(patch.defaultVolume);
        engineRef.current?.setVolume(patch.defaultVolume);
      }
      if (typeof patch.shuffle === 'boolean') setIsShuffled(patch.shuffle);
      if (patch.repeat) setRepeatMode(patch.repeat);
      return next;
    });
  }, []);

  const selectOutputDevice = useCallback(async (deviceId: string) => {
    const ok = await engineRef.current?.setOutputDevice(deviceId);
    if (ok) {
      setSelectedOutputId(deviceId);
    }
  }, []);

  const ensureAudioAnalyser = useCallback(() => {
    return engineRef.current?.ensureAnalyser() ?? null;
  }, []);

  const resumeAudioAnalysis = useCallback(() => {
    engineRef.current?.resumeAudioContext();
  }, []);

  const value = useMemo<PlayerContextValue>(
    () => ({
      currentTrack,
      queue,
      currentIndex,
      isPlaying,
      isBuffering,
      volume,
      isMuted,
      isShuffled,
      repeatMode,
      playbackError,
      likedIds,
      preferences,
      outputDevices,
      selectedOutputId,
      supportsOutputRouting,
      playbackRate,
      playTrack,
      playList,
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
      addToQueue,
      playNextInQueue,
      removeFromQueue,
      reorderQueue,
      clearQueue,
      toggleLike,
      refreshLikedSongs,
      clearError,
      updatePreferences,
      selectOutputDevice,
      resetAllLiked,
      ensureAudioAnalyser,
      resumeAudioAnalysis,
    }),
    [
      currentTrack,
      queue,
      currentIndex,
      isPlaying,
      isBuffering,
      volume,
      isMuted,
      isShuffled,
      repeatMode,
      playbackError,
      likedIds,
      preferences,
      outputDevices,
      selectedOutputId,
      supportsOutputRouting,
      playbackRate,
      playTrack,
      playList,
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
      addToQueue,
      playNextInQueue,
      removeFromQueue,
      reorderQueue,
      clearQueue,
      toggleLike,
      refreshLikedSongs,
      clearError,
      updatePreferences,
      selectOutputDevice,
      resetAllLiked,
      ensureAudioAnalyser,
      resumeAudioAnalysis,
    ]
  );

  const progressValue = useMemo<PlayerProgressValue>(
    () => ({ currentTime, duration }),
    [currentTime, duration]
  );

  return (
    <PlayerContext.Provider value={value}>
      <PlayerProgressContext.Provider value={progressValue}>
        {children}
      </PlayerProgressContext.Provider>
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}

export function usePlayerProgress(): PlayerProgressValue {
  return useContext(PlayerProgressContext);
}
