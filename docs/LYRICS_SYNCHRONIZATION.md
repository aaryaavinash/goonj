# Real-Time Lyrics Synchronization Architecture

## Single Audio Source Principle

MelodyX maintains a single `HTMLAudioElement` inside `src/services/player/AudioEngine.ts`. `PlayerContext` exposes `getExactTimeSec()`, `seek()`, and `setPlaybackRate()` without duplicating audio elements or resetting playback position on route changes.

## 60 FPS Sync Loop (`src/hooks/useLyricsSync.ts`)

1. **Binary Search Active Line Detection**:
   - `findActiveLineIndex(lines, effectiveMs, lookaheadMs = 80)` performs an $O(\log N)$ binary search over sorted line timestamps.
   - `setActiveLineIndex` only updates React state when the active line index actually transitions, eliminating per-frame whole-tree re-renders.

2. **Imperative Word-Level Karaoke Progress**:
   - While `isPlaying` is true and `timingMode !== 'plain'`, `requestAnimationFrame` reads `getExactTimeSec()` and adds the per-track `offsetMs`.
   - It notifies active line subscribers (`subscribeTime`), which directly update `--wp` (`0%`–`100%`) and `data-state` (`upcoming` | `speaking` | `done`) on the active line's word `<span>` DOM nodes.
   - CSS `background-clip: text` (`mx-karaoke-word` in `src/index.css`) animates smooth left-to-right syllable highlighting at display refresh rate with GPU-friendly transitions.

3. **Edge Cases Handled**:
   - **Seeking**: Immediate sync tick recomputes active line and resets word progress whether playing or paused.
   - **Manual Scroll Pause**: Scrolling the lyrics panel pauses auto-centering for 4.5 seconds and exposes a `Resync Auto-Scroll` button.
   - **Playback Speed (`0.75x`, `1x`, `1.25x`, `1.5x`)**: `AudioEngine.setPlaybackRate()` sets both `playbackRate` and `defaultPlaybackRate`; `audio.currentTime` stays authoritative for sync.
   - **Per-Track Offset**: `-100ms` / `+100ms` / `Reset` controls persist per track in IndexedDB (`MelodyXBrowserDB.lyricsOffsets`).
   - **Reduced Motion**: Honors `prefers-reduced-motion` by disabling word lift/blur effects and switching smooth scrolling to instant jump.
