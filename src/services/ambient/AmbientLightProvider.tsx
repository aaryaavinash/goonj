import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { DEFAULT_AMBIENT_SETTINGS } from '../../database/repositories/libraryRepository';
import { useArtworkPalette } from '../../hooks/useArtworkPalette';
import { FrequencyBandMetrics, useAudioAnalysis } from '../../hooks/useAudioAnalysis';
import type {
  AmbientPalette,
  AmbientSettings,
  AudioAnalysisStatus,
} from '../../types/ambient';
import { usePlayer } from '../player/PlayerContext';
import { rgbToCss, rgbToTriple } from './artworkPalette';

interface AmbientLightContextValue {
  settings: AmbientSettings;
  palette: AmbientPalette;
  reducedMotion: boolean;
  analysisStatus: AudioAnalysisStatus;
  metricsRef: React.MutableRefObject<FrequencyBandMetrics>;
  hasActiveTrack: boolean;
  registerReactiveElement: (el: HTMLElement | null) => () => void;
  updateAmbientSettings: (patch: Partial<AmbientSettings>) => void;
  resetAmbientSettings: () => void;
}

const AmbientLightContext = createContext<AmbientLightContextValue | null>(null);

export function AmbientLightProvider({ children }: { children: ReactNode }) {
  const {
    currentTrack,
    isPlaying,
    preferences,
    updatePreferences,
    ensureAudioAnalyser,
    resumeAudioAnalysis,
  } = usePlayer();

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const settings = useMemo<AmbientSettings>(
    () => ({
      ...DEFAULT_AMBIENT_SETTINGS,
      ...(preferences.ambient ?? {}),
    }),
    [preferences.ambient]
  );

  const trackSeed = currentTrack
    ? `${currentTrack.id}:${currentTrack.title}:${currentTrack.artist}`
    : 'melodyx-idle';

  const palette = useArtworkPalette({
    artworkUrl: currentTrack?.artworkUrl,
    trackSeed,
    autoArtworkColors: settings.autoArtworkColors,
    manualColor: settings.manualColor,
    enabled: settings.enabled,
    reducedMotion: reducedMotion || settings.performance === 'battery-saver',
  });

  const { analysisStatus, metricsRef, registerReactiveElement } = useAudioAnalysis({
    settings,
    isPlaying,
    reducedMotion,
    ensureAudioAnalyser,
  });

  // Resume Web Audio context cleanly when playback is active and reactive mode wants analysis
  useEffect(() => {
    if (
      isPlaying &&
      settings.enabled &&
      settings.audioReactive &&
      (settings.mode === 'reactive' || settings.mode === 'cinematic')
    ) {
      resumeAudioAnalysis();
    }
  }, [isPlaying, settings.enabled, settings.audioReactive, settings.mode, resumeAudioAnalysis]);

  // Publish extracted palette colors as root CSS custom properties for smooth styling
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement.style;
    root.setProperty('--ambient-primary', rgbToCss(palette.primary));
    root.setProperty('--ambient-secondary', rgbToCss(palette.secondary));
    root.setProperty('--ambient-accent', rgbToCss(palette.accent));
    root.setProperty('--ambient-surface', rgbToCss(palette.surfaceTint));
    root.setProperty('--ambient-primary-rgb', rgbToTriple(palette.primary));
    root.setProperty('--ambient-secondary-rgb', rgbToTriple(palette.secondary));
    root.setProperty('--ambient-accent-rgb', rgbToTriple(palette.accent));
    root.setProperty('--ambient-surface-rgb', rgbToTriple(palette.surfaceTint));
  }, [palette]);

  const updateAmbientSettings = useCallback(
    (patch: Partial<AmbientSettings>) => {
      const next: AmbientSettings = {
        ...DEFAULT_AMBIENT_SETTINGS,
        ...(preferences.ambient ?? {}),
        ...patch,
      };
      updatePreferences({ ambient: next });
    },
    [preferences.ambient, updatePreferences]
  );

  const resetAmbientSettings = useCallback(() => {
    updatePreferences({ ambient: { ...DEFAULT_AMBIENT_SETTINGS } });
  }, [updatePreferences]);

  const value = useMemo<AmbientLightContextValue>(
    () => ({
      settings,
      palette,
      reducedMotion,
      analysisStatus,
      metricsRef,
      hasActiveTrack: Boolean(currentTrack),
      registerReactiveElement,
      updateAmbientSettings,
      resetAmbientSettings,
    }),
    [
      settings,
      palette,
      reducedMotion,
      analysisStatus,
      metricsRef,
      currentTrack,
      registerReactiveElement,
      updateAmbientSettings,
      resetAmbientSettings,
    ]
  );

  return <AmbientLightContext.Provider value={value}>{children}</AmbientLightContext.Provider>;
}

export function useAmbientLight(): AmbientLightContextValue {
  const ctx = useContext(AmbientLightContext);
  if (!ctx) {
    throw new Error('useAmbientLight must be used inside AmbientLightProvider');
  }
  return ctx;
}
