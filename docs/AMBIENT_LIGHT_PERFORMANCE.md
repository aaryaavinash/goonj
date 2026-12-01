# Ambient Light Performance & Accessibility Guide

## Performance Presets

1. **High (`high`)**
   - Web Audio `AnalyserNode` polling runs up to ~60 FPS (`16ms` interval).
   - Enables multi-layer radial diffusion, screen-edge ambient glow, blurred artwork backdrops, and optional Canvas ambient particles (when `particlesEnabled` is also turned on in `cinematic` mode).

2. **Balanced (`balanced`, Default)**
   - Throttles FFT analysis and CSS transform updates to ~30 FPS (`34ms` interval).
   - Uses hardware-accelerated GPU `transform: translate3d(...) scale(...)` and `opacity` layers without particle canvas rendering.

3. **Battery Saver (`battery-saver`)**
   - Halts the `requestAnimationFrame` FFT analysis loop completely (`analysisStatus = 'battery-saver'`).
   - Skips animated palette crossfades, omits blurred full-bleed `<img>` backdrops and secondary glow halos, and renders static artwork-derived colors with minimal GPU/CPU cost.

## Zero-Re-Render Reactive Loop

During active playback in `reactive` or `cinematic` mode, `useAudioAnalysis` writes numeric CSS custom properties directly onto registered DOM layer nodes rather than calling React `setState` on every frame. This keeps Lyrics scrolling (`useLyricsSync`), React Query caches, and transport controls responsive even on lower-power laptops and mobile devices.

## Reduced Motion & Contrast Compliance

- **OS `prefers-reduced-motion: reduce`**: Automatically stops continuous FFT reactive motion, particle rendering, and animated RGB palette transitions (`analysisStatus = 'reduced-motion'`).
- **Readability Scrims**: `AmbientLightLayer` renders a protective dark gradient overlay in `fullscreen` mode and keeps `app-backdrop` and `bottom-player` glow opacities bounded so primary text and controls preserve high contrast in both light and dark modes.
