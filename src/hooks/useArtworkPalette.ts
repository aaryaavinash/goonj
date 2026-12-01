import { useEffect, useRef, useState } from 'react';
import {
  buildFallbackPalette,
  DEFAULT_FALLBACK_PALETTE,
  extractPaletteFromArtworkUrl,
  generateManualPalette,
  lerpPalette,
} from '../services/ambient/artworkPalette';
import type { AmbientPalette } from '../types/ambient';

export function useArtworkPalette(params: {
  artworkUrl?: string;
  trackSeed?: string;
  autoArtworkColors: boolean;
  manualColor: string;
  enabled: boolean;
  reducedMotion: boolean;
}) {
  const {
    artworkUrl,
    trackSeed,
    autoArtworkColors,
    manualColor,
    enabled,
    reducedMotion,
  } = params;

  const [palette, setPalette] = useState<AmbientPalette>(() =>
    autoArtworkColors
      ? buildFallbackPalette(trackSeed)
      : generateManualPalette(manualColor)
  );
  const currentPaletteRef = useRef<AmbientPalette>(palette);
  currentPaletteRef.current = palette;
  const rafRef = useRef<number>(0);

  const animatePaletteTo = (target: AmbientPalette) => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }

    if (reducedMotion || !enabled) {
      setPalette(target);
      return;
    }

    const startPalette = currentPaletteRef.current;
    const startTime = performance.now();
    const durationMs = 850;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / durationMs);
      // Smooth cubic ease-out
      const eased = 1 - Math.pow(1 - rawT, 3);
      const interpolated = lerpPalette(startPalette, target, eased);
      setPalette(interpolated);

      if (rawT < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = 0;
      }
    };

    rafRef.current = window.requestAnimationFrame(step);
  };

  useEffect(() => {
    if (!enabled) {
      setPalette(DEFAULT_FALLBACK_PALETTE);
      return;
    }

    if (!autoArtworkColors) {
      animatePaletteTo(generateManualPalette(manualColor));
      return;
    }

    let cancelled = false;
    extractPaletteFromArtworkUrl(artworkUrl, trackSeed).then((extracted) => {
      if (!cancelled) {
        animatePaletteTo(extracted);
      }
    });

    return () => {
      cancelled = true;
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [artworkUrl, trackSeed, autoArtworkColors, manualColor, enabled, reducedMotion]);

  return palette;
}
