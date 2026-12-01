import {
  AlignCenter,
  AlignLeft,
  Check,
  Copy,
  EyeOff,
  Flag,
  Globe,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Subtitles,
} from 'lucide-react';
import { useState } from 'react';
import type {
  LyricsAlignment,
  LyricsCandidateSummary,
  LyricsDisplayMode,
  LyricsFontSize,
  NormalizedLyrics,
} from '../../types/lyrics';

interface LyricsControlsBarProps {
  lyrics: NormalizedLyrics | null;
  alternatives: LyricsCandidateSummary[];
  mode: LyricsDisplayMode;
  fontSize: LyricsFontSize;
  alignment: LyricsAlignment;
  offsetMs: number;
  playbackRate: number;
  showTranslation: boolean;
  showRomanization: boolean;
  isBrowserFullscreen: boolean;
  hideLyrics: boolean;
  onModeChange: (mode: LyricsDisplayMode) => void;
  onFontSizeChange: (size: LyricsFontSize) => void;
  onAlignmentChange: (align: LyricsAlignment) => void;
  onOffsetAdjust: (deltaMs: number) => void;
  onOffsetReset: () => void;
  onPlaybackRateChange: (rate: number) => void;
  onToggleTranslation: () => void;
  onToggleRomanization: () => void;
  onSelectCandidate: (candidate: LyricsCandidateSummary) => void;
  onRetry: () => void;
  onToggleBrowserFullscreen: () => void;
  onToggleHideLyrics: () => void;
  onReportSubmit: (reason: string, details?: string) => Promise<void>;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];

export function LyricsControlsBar({
  lyrics,
  alternatives,
  mode,
  fontSize,
  alignment,
  offsetMs,
  playbackRate,
  showTranslation,
  showRomanization,
  isBrowserFullscreen,
  hideLyrics,
  onModeChange,
  onFontSizeChange,
  onAlignmentChange,
  onOffsetAdjust,
  onOffsetReset,
  onPlaybackRateChange,
  onToggleTranslation,
  onToggleRomanization,
  onSelectCandidate,
  onRetry,
  onToggleBrowserFullscreen,
  onToggleHideLyrics,
  onReportSubmit,
}: LyricsControlsBarProps) {
  const [copied, setCopied] = useState(false);
  const [showCandidates, setShowCandidates] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState('Wrong lyrics or song mismatch');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSent, setReportSent] = useState(false);

  const handleCopy = async () => {
    if (!lyrics?.canCopy || !lyrics.plainText) return;
    try {
      await navigator.clipboard.writeText(lyrics.plainText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleReport = async () => {
    await onReportSubmit(reportReason, reportDetails.trim() || undefined);
    setReportSent(true);
    setShowReport(false);
    setReportDetails('');
    window.setTimeout(() => setReportSent(false), 2600);
  };

  return (
    <div className="relative flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/35 backdrop-blur-xl px-3 py-2 text-xs text-white/85">
      {/* Mode Switcher */}
      <div className="flex items-center gap-1 rounded-xl bg-white/5 p-0.5" role="tablist" aria-label="Lyrics display mode">
        {(['cinematic', 'karaoke', 'minimal'] as LyricsDisplayMode[]).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => onModeChange(m)}
            className={`px-2.5 py-1 rounded-lg capitalize font-medium transition-colors ${
              mode === m
                ? 'bg-[#B7FF3C] text-[#080A0C] font-semibold'
                : 'text-white/70 hover:text-white'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {/* Sync Offset + Playback Speed */}
      <div className="flex items-center gap-1.5">
        <div className="flex items-center rounded-lg bg-white/5 border border-white/10 px-1.5 py-0.5">
          <button
            type="button"
            onClick={() => onOffsetAdjust(-100)}
            title="Shift lyrics 100ms earlier"
            aria-label="Shift lyrics 100ms earlier"
            className="p-1 text-white/70 hover:text-white"
          >
            <Minus size={12} />
          </button>
          <span className="px-1.5 font-mono text-[11px] tabular-nums text-white/90 min-w-[54px] text-center">
            {offsetMs > 0 ? `+${offsetMs}ms` : `${offsetMs}ms`}
          </span>
          <button
            type="button"
            onClick={() => onOffsetAdjust(100)}
            title="Shift lyrics 100ms later"
            aria-label="Shift lyrics 100ms later"
            className="p-1 text-white/70 hover:text-white"
          >
            <Plus size={12} />
          </button>
          {offsetMs !== 0 && (
            <button
              type="button"
              onClick={onOffsetReset}
              title="Reset sync offset"
              aria-label="Reset sync offset"
              className="p-1 text-[#B7FF3C] hover:brightness-110"
            >
              <RotateCcw size={11} />
            </button>
          )}
        </div>

        <select
          aria-label="Playback speed"
          value={playbackRate}
          onChange={(e) => onPlaybackRateChange(parseFloat(e.target.value))}
          className="rounded-lg bg-white/5 border border-white/10 px-2 py-1 text-[11px] font-mono text-white/90 focus:outline-none focus:ring-1 focus:ring-[#B7FF3C]"
        >
          {SPEED_OPTIONS.map((rate) => (
            <option key={rate} value={rate} className="bg-[#101316] text-white">
              {rate}x
            </option>
          ))}
        </select>
      </div>

      {/* Typography, Source Switcher & Utility Actions */}
      <div className="flex items-center gap-1 flex-wrap">
        {/* Font Size */}
        <div className="flex items-center rounded-lg bg-white/5 p-0.5">
          {(['sm', 'md', 'lg'] as LyricsFontSize[]).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => onFontSizeChange(sz)}
              aria-label={`Lyrics font size ${sz}`}
              className={`px-1.5 py-0.5 rounded text-[11px] uppercase font-semibold ${
                fontSize === sz ? 'bg-white/20 text-white' : 'text-white/55 hover:text-white'
              }`}
            >
              {sz === 'sm' ? 'S' : sz === 'md' ? 'M' : 'L'}
            </button>
          ))}
        </div>

        {/* Alignment */}
        <button
          type="button"
          onClick={() => onAlignmentChange(alignment === 'left' ? 'center' : 'left')}
          aria-label={`Align lyrics ${alignment === 'left' ? 'center' : 'left'}`}
          title="Toggle lyrics alignment"
          className="p-1.5 rounded-lg bg-white/5 text-white/70 hover:text-white"
        >
          {alignment === 'left' ? <AlignLeft size={14} /> : <AlignCenter size={14} />}
        </button>

        {/* Translation & Romanization toggles when supplied */}
        {lyrics?.hasTranslation && (
          <button
            type="button"
            onClick={onToggleTranslation}
            title="Toggle translation"
            aria-label="Toggle translation"
            className={`p-1.5 rounded-lg transition-colors ${
              showTranslation ? 'bg-[#B7FF3C]/20 text-[#B7FF3C]' : 'bg-white/5 text-white/60 hover:text-white'
            }`}
          >
            <Subtitles size={14} />
          </button>
        )}

        {lyrics?.hasRomanization && (
          <button
            type="button"
            onClick={onToggleRomanization}
            title="Toggle romanization"
            aria-label="Toggle romanization"
            className={`p-1.5 rounded-lg transition-colors ${
              showRomanization ? 'bg-[#54E68A]/20 text-[#54E68A]' : 'bg-white/5 text-white/60 hover:text-white'
            }`}
          >
            <Sparkles size={14} />
          </button>
        )}

        {/* Source / Language / Candidate Switcher */}
        {alternatives.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setShowCandidates((v) => !v);
              setShowReport(false);
            }}
            title="Switch lyrics source or language"
            aria-label="Switch lyrics source or language"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 text-white/80 hover:text-white"
          >
            <Globe size={13} />
            <span className="hidden sm:inline">{lyrics?.providerLabel ?? 'Sources'}</span>
            <span className="text-[10px] text-white/50">({alternatives.length})</span>
          </button>
        )}

        {lyrics?.canCopy && lyrics.plainText && (
          <button
            type="button"
            onClick={handleCopy}
            title="Copy lyrics"
            aria-label="Copy lyrics"
            className="p-1.5 rounded-lg bg-white/5 text-white/70 hover:text-white"
          >
            {copied ? <Check size={14} className="text-[#54E68A]" /> : <Copy size={14} />}
          </button>
        )}

        <button
          type="button"
          onClick={onRetry}
          title="Refresh lyrics"
          aria-label="Refresh lyrics"
          className="p-1.5 rounded-lg bg-white/5 text-white/70 hover:text-white"
        >
          <RefreshCw size={14} />
        </button>

        {lyrics && (
          <button
            type="button"
            onClick={() => {
              setShowReport((v) => !v);
              setShowCandidates(false);
            }}
            title="Report incorrect lyrics"
            aria-label="Report incorrect lyrics"
            className={`p-1.5 rounded-lg bg-white/5 transition-colors ${
              reportSent ? 'text-[#54E68A]' : 'text-white/70 hover:text-white'
            }`}
          >
            {reportSent ? <Check size={14} /> : <Flag size={14} />}
          </button>
        )}

        <button
          type="button"
          onClick={onToggleHideLyrics}
          title={hideLyrics ? 'Show lyrics' : 'Hide lyrics'}
          aria-label={hideLyrics ? 'Show lyrics' : 'Hide lyrics'}
          className={`p-1.5 rounded-lg transition-colors ${
            hideLyrics ? 'bg-[#B7FF3C]/20 text-[#B7FF3C]' : 'bg-white/5 text-white/70 hover:text-white'
          }`}
        >
          <EyeOff size={14} />
        </button>

        <button
          type="button"
          onClick={onToggleBrowserFullscreen}
          title={isBrowserFullscreen ? 'Exit browser fullscreen' : 'Enter browser fullscreen'}
          aria-label={isBrowserFullscreen ? 'Exit browser fullscreen' : 'Enter browser fullscreen'}
          className="p-1.5 rounded-lg bg-white/5 text-white/70 hover:text-white"
        >
          {isBrowserFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
      </div>

      {/* Candidate / Language Selector Popover */}
      {showCandidates && (
        <div className="absolute right-0 bottom-full mb-2 w-80 max-w-[92vw] rounded-2xl border border-white/15 bg-[#101316]/95 backdrop-blur-2xl p-3 shadow-2xl z-30 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-white/60 px-1 pb-1 border-b border-white/10">
            <span>Select Lyrics Source / Language</span>
            <button type="button" onClick={() => setShowCandidates(false)} className="text-white/60 hover:text-white">
              Close
            </button>
          </div>
          <div className="max-h-56 overflow-y-auto custom-scroll space-y-1">
            {alternatives.map((cand) => {
              const selected = lyrics?.id === cand.id;
              return (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => {
                    onSelectCandidate(cand);
                    setShowCandidates(false);
                  }}
                  className={`w-full text-left rounded-xl px-2.5 py-2 transition-colors ${
                    selected
                      ? 'bg-[#B7FF3C]/15 border border-[#B7FF3C]/50 text-white'
                      : 'hover:bg-white/5 border border-transparent text-white/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs truncate">
                      {cand.providerLabel} · {cand.format}
                    </span>
                    <span className="font-mono text-[10px] text-[#54E68A] shrink-0">
                      {cand.matchConfidence}%
                    </span>
                  </div>
                  <div className="text-[11px] text-white/55 truncate mt-0.5">
                    {cand.trackName} — {cand.artistName}
                    {cand.language ? ` · ${cand.language.toUpperCase()}` : ''}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Report Incorrect Lyrics Popover */}
      {showReport && (
        <div className="absolute right-0 bottom-full mb-2 w-80 max-w-[92vw] rounded-2xl border border-white/15 bg-[#101316]/95 backdrop-blur-2xl p-3 shadow-2xl z-30 space-y-2.5">
          <div className="text-xs font-semibold text-white">Report Incorrect Lyrics</div>
          <select
            aria-label="Report reason"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            className="w-full rounded-lg bg-[#1B2025] border border-white/10 px-2.5 py-1.5 text-xs text-white"
          >
            <option value="Wrong lyrics or song mismatch">Wrong lyrics or song mismatch</option>
            <option value="Out of sync timing">Out of sync timing</option>
            <option value="Wrong language or missing lines">Wrong language or missing lines</option>
            <option value="Track is instrumental">Track is instrumental</option>
          </select>
          <textarea
            rows={2}
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
            placeholder="Optional notes..."
            className="w-full rounded-lg bg-[#1B2025] border border-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-white/40"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowReport(false)}
              className="px-2.5 py-1 rounded-lg bg-white/5 text-white/70 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleReport()}
              className="px-3 py-1 rounded-lg bg-[#B7FF3C] text-[#080A0C] font-semibold"
            >
              Submit Report
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
