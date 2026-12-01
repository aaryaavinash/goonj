# Ambient Light Architecture

## Single Audio Pipeline Guarantee

MelodyX enforces a strict single-element audio architecture inside `src/services/player/AudioEngine.ts`:

```
HTMLAudioElement (single global instance)
   ├── crossOrigin = "anonymous" (with automatic non-CORS retry fallback if needed)
   ├── standard playback output when Web Audio reactivity is idle/disabled
   └── lazy MediaElementAudioSourceNode -> AnalyserNode (fftSize 512) -> AudioContext.destination
```

- Calling `ensureAnalyser()` creates the `AudioContext` and `MediaElementAudioSourceNode` at most once per `AudioEngine` lifecycle.
- No secondary `<audio>` element is ever created.
- Navigating between routes or toggling fullscreen `/now-playing` never unmounts `PlayerProvider` or `AmbientLightProvider`, so playback and ambient lighting remain uninterrupted.
- If an external stream rejects `crossOrigin="anonymous"` before `MediaElementAudioSourceNode` is attached, `AudioEngine` retries seamlessly without `crossOrigin` so audio playback is never blocked.

## Component & Hook Pipeline

1. **Data & Defaults (`src/types/ambient.ts`, `src/database/repositories/libraryRepository.ts`)**
   - Defines `AmbientSettings`, `AmbientPalette`, `AmbientMode`, and `AmbientPerformanceLevel`.
   - Persists settings under `melodyx_preferences_v1.ambient` in `localStorage` with nested defaults merging.

2. **Color Extraction (`src/services/ambient/artworkPalette.ts`, `src/hooks/useArtworkPalette.ts`)**
   - Validates artwork URLs via `isSafeArtworkUrl()` (blocks `javascript:`, `data:`, non-local `http:`, and private/metadata IP ranges).
   - Quantizes downsampled `32×32` `ImageData` pixels into dominant, distinct secondary, accent, and deep surface tint colors.
   - Caches up to 64 extracted palettes in an in-memory LRU cache (`paletteCache`).
   - Falls back deterministically to curated harmonious palettes (`buildFallbackPalette`) when artwork is missing or CORS-restricted.
   - Crossfades smoothly between palettes via `requestAnimationFrame` (`lerpPalette`).

3. **Audio Frequency Analysis (`src/hooks/useAudioAnalysis.ts`)**
   - Exposes `computeFrequencyBands()` for bass, mid, treble, and composite energy.
   - Throttles `requestAnimationFrame` updates based on performance preset (`~60fps` on `high`, `~30fps` on `balanced`, disabled on `battery-saver` or `prefers-reduced-motion`).
   - Mutates `--ambient-*` CSS variables directly on registered `HTMLElement` nodes via `registerReactiveElement`, avoiding React component tree re-renders during playback.

4. **State Provider & Layers (`src/services/ambient/AmbientLightProvider.tsx`, `src/components/ambient/AmbientLightLayer.tsx`)**
   - Synchronizes `--ambient-primary`, `--ambient-secondary`, `--ambient-accent`, and `--ambient-surface` variables to `document.documentElement`.
   - Renders variant-tailored layers (`app-backdrop`, `bottom-player`, `fullscreen`) compatible with both Light (`#F6F8FA`) and Dark (`#080A0C`) UI themes.
