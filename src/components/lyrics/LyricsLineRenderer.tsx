import { memo, useEffect, useRef } from 'react';
import type { TimeListener } from '../../hooks/useLyricsSync';
import type {
  LyricLine,
  LyricsAlignment,
  LyricsDisplayMode,
  LyricsFontSize,
  LyricsTimingMode,
} from '../../types/lyrics';

interface LyricsLineRendererProps {
  line: LyricLine;
  index: number;
  activeIndex: number;
  timingMode: LyricsTimingMode;
  displayMode: LyricsDisplayMode;
  fontSize: LyricsFontSize;
  alignment: LyricsAlignment;
  showTranslation: boolean;
  showRomanization: boolean;
  subscribeTime: (listener: TimeListener) => () => void;
  getEffectiveTimeMs: () => number;
  onSeekToMs: (ms: number) => void;
  lineRef?: (el: HTMLButtonElement | null) => void;
  reducedMotion: boolean;
}

const FONT_SIZE_MAP: Record<LyricsDisplayMode, Record<LyricsFontSize, string>> = {
  cinematic: {
    sm: 'text-xl sm:text-2xl leading-snug',
    md: 'text-2xl sm:text-3xl lg:text-[32px] leading-snug',
    lg: 'text-3xl sm:text-4xl lg:text-[38px] leading-tight',
  },
  karaoke: {
    sm: 'text-2xl sm:text-3xl leading-snug',
    md: 'text-3xl sm:text-4xl lg:text-[42px] leading-tight',
    lg: 'text-4xl sm:text-5xl lg:text-[50px] leading-tight',
  },
  minimal: {
    sm: 'text-lg sm:text-xl leading-relaxed',
    md: 'text-xl sm:text-2xl leading-relaxed',
    lg: 'text-2xl sm:text-3xl leading-snug',
  },
};

export const LyricsLineRenderer = memo(function LyricsLineRenderer({
  line,
  index,
  activeIndex,
  timingMode,
  displayMode,
  fontSize,
  alignment,
  showTranslation,
  showRomanization,
  subscribeTime,
  getEffectiveTimeMs,
  onSeekToMs,
  lineRef,
  reducedMotion,
}: LyricsLineRendererProps) {
  const isSynced = timingMode !== 'plain' && line.startMs !== null;
  const isActive = isSynced && index === activeIndex;
  const isPast = isSynced && activeIndex >= 0 && index < activeIndex;
  const distance = activeIndex >= 0 ? Math.abs(index - activeIndex) : 0;
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);

  // Drive progressive 60fps word highlight ONLY on the active line with native word timing
  useEffect(() => {
    const words = line.words;
    if (!isActive || !words || words.length === 0) {
      return;
    }

    const applyProgress = (effectiveMs: number) => {
      for (let i = 0; i < words.length; i += 1) {
        const el = wordRefs.current[i];
        if (!el) continue;
        const w = words[i];
        const spanDur = Math.max(40, w.endMs - w.startMs);
        let pct = 0;
        let state = 'upcoming';

        if (effectiveMs >= w.endMs) {
          pct = 100;
          state = 'done';
        } else if (effectiveMs > w.startMs) {
          pct = Math.min(100, Math.max(0, ((effectiveMs - w.startMs) / spanDur) * 100));
          state = 'speaking';
        }

        el.style.setProperty('--wp', `${pct.toFixed(1)}%`);
        el.dataset.state = state;
      }
    };

    applyProgress(getEffectiveTimeMs());
    return subscribeTime(applyProgress);
  }, [isActive, line.words, subscribeTime, getEffectiveTimeMs]);

  const sizeClass = FONT_SIZE_MAP[displayMode][fontSize];
  const alignClass = alignment === 'center' ? 'text-center items-center' : 'text-left items-start';

  const opacityClass = !isSynced
    ? 'text-white/90 font-medium'
    : isActive
    ? 'text-white font-bold opacity-100 scale-100'
    : isPast
    ? 'text-white/35 font-semibold hover:text-white/75'
    : distance === 1
    ? 'text-white/55 font-semibold hover:text-white/90'
    : distance === 2
    ? 'text-white/40 font-semibold hover:text-white/85'
    : 'text-white/28 font-semibold hover:text-white/75';

  // Gentle depth softness on distant inactive lines in cinematic desktop when motion is allowed
  const blurClass =
    displayMode === 'cinematic' &&
    isSynced &&
    !isActive &&
    !reducedMotion &&
    distance >= 2
      ? 'lg:blur-[0.45px] lg:hover:blur-none'
      : '';

  const showSongPart = Boolean(line.songPart && (isActive || index === 0));

  return (
    <button
      ref={lineRef}
      type="button"
      disabled={!isSynced}
      onClick={() => {
        if (isSynced && line.startMs !== null) {
          onSeekToMs(line.startMs);
        }
      }}
      className={`group flex flex-col w-full rounded-xl px-2 py-1.5 transition-all duration-300 ${alignClass} ${
        isSynced ? 'cursor-pointer' : 'cursor-default'
      } ${opacityClass} ${blurClass} ${
        line.isBackground ? 'text-[0.84em] opacity-80 italic' : ''
      }`}
    >
      {(showSongPart || (line.agent && isActive)) && (
        <div
          className={`flex items-center gap-2 mb-1 text-[11px] font-semibold uppercase tracking-wider ${
            isActive ? 'text-[#B7FF3C]' : 'text-white/45'
          }`}
        >
          {line.songPart && <span>{line.songPart}</span>}
          {line.agent && <span>· {line.agent}</span>}
        </div>
      )}

      <span className={`${sizeClass} tracking-tight`}>
        {isActive && line.words && line.words.length > 0
          ? line.words.map((word, wIdx) => {
              const needsSpace =
                word.spaceAfter !== undefined
                  ? word.spaceAfter
                  : wIdx < line.words!.length - 1;
              return (
                <span key={`${line.id}-w-${wIdx}`}>
                  <span
                    ref={(el) => {
                      wordRefs.current[wIdx] = el;
                    }}
                    data-mode={displayMode}
                    data-state="upcoming"
                    className="mx-karaoke-word"
                  >
                    {word.text}
                  </span>
                  {needsSpace ? ' ' : ''}
                </span>
              );
            })
          : line.text}
      </span>

      {showTranslation && line.translation && (
        <span
          className={`mt-1 text-sm sm:text-base font-normal transition-opacity ${
            isActive ? 'text-white/80' : 'text-white/40'
          }`}
        >
          {line.translation}
        </span>
      )}

      {showRomanization && line.romanization && (
        <span
          className={`mt-0.5 text-xs sm:text-sm font-normal italic transition-opacity ${
            isActive ? 'text-[#54E68A]/90' : 'text-white/35'
          }`}
        >
          {line.romanization}
        </span>
      )}
    </button>
  );
});
