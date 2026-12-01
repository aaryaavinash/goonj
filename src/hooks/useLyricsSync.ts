import { useCallback, useEffect, useRef, useState } from 'react';
import type { LyricLine, LyricsTimingMode } from '../types/lyrics';

/**
 * Binary-searches sorted lyric lines for the active index at `effectiveMs`.
 * Adds a small lookahead tolerance (80ms) for crisp visual transition on beat.
 */
export function findActiveLineIndex(
  lines: LyricLine[],
  effectiveMs: number,
  lookaheadMs = 80
): number {
  if (lines.length === 0) return -1;
  const target = effectiveMs + lookaheadMs;
  let lo = 0;
  let hi = lines.length - 1;
  let best = -1;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const start = lines[mid].startMs;
    if (start === null) {
      lo = mid + 1;
      continue;
    }
    if (start <= target) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return best;
}

export type TimeListener = (effectiveMs: number) => void;

export function useLyricsSync(params: {
  lines: LyricLine[];
  timingMode: LyricsTimingMode;
  isPlaying: boolean;
  currentTimeSec: number;
  offsetMs: number;
  getExactTimeSec: () => number;
}) {
  const { lines, timingMode, isPlaying, currentTimeSec, offsetMs, getExactTimeSec } = params;

  const [activeLineIndex, setActiveLineIndex] = useState<number>(-1);
  const activeIdxRef = useRef<number>(-1);
  const effectiveTimeMsRef = useRef<number>(0);
  const listenersRef = useRef<Set<TimeListener>>(new Set());

  const linesRef = useRef(lines);
  linesRef.current = lines;
  const offsetRef = useRef(offsetMs);
  offsetRef.current = offsetMs;

  const subscribeTime = useCallback((listener: TimeListener) => {
    listenersRef.current.add(listener);
    // Notify immediately with latest timestamp
    listener(effectiveTimeMsRef.current);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  const getEffectiveTimeMs = useCallback(() => effectiveTimeMsRef.current, []);

  const updateTick = useCallback(
    (rawSec: number) => {
      const effectiveMs = Math.max(0, rawSec * 1000 + offsetRef.current);
      effectiveTimeMsRef.current = effectiveMs;

      if (timingMode !== 'plain' && linesRef.current.length > 0) {
        const nextIdx = findActiveLineIndex(linesRef.current, effectiveMs);
        if (nextIdx !== activeIdxRef.current) {
          activeIdxRef.current = nextIdx;
          setActiveLineIndex(nextIdx);
        }
      } else if (activeIdxRef.current !== -1) {
        activeIdxRef.current = -1;
        setActiveLineIndex(-1);
      }

      if (listenersRef.current.size > 0) {
        for (const listener of listenersRef.current) {
          listener(effectiveMs);
        }
      }
    },
    [timingMode]
  );

  // Sync immediately when paused time, offset, or lyrics change (e.g., seek / track switch)
  useEffect(() => {
    updateTick(isPlaying ? getExactTimeSec() : currentTimeSec);
  }, [lines, timingMode, currentTimeSec, offsetMs, isPlaying, getExactTimeSec, updateTick]);

  // Reset active index when track lines change cleanly
  useEffect(() => {
    const initialMs = Math.max(0, getExactTimeSec() * 1000 + offsetRef.current);
    effectiveTimeMsRef.current = initialMs;
    const nextIdx =
      timingMode !== 'plain' && lines.length > 0
        ? findActiveLineIndex(lines, initialMs)
        : -1;
    activeIdxRef.current = nextIdx;
    setActiveLineIndex(nextIdx);
  }, [lines, timingMode, getExactTimeSec]);

  // 60fps requestAnimationFrame loop ONLY while actively playing synchronized lyrics
  useEffect(() => {
    if (!isPlaying || timingMode === 'plain' || lines.length === 0) {
      return;
    }

    let rafId = 0;
    const tick = () => {
      updateTick(getExactTimeSec());
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, timingMode, lines.length, getExactTimeSec, updateTick]);

  return {
    activeLineIndex,
    subscribeTime,
    getEffectiveTimeMs,
  };
}
