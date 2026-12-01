# Ambient Light Troubleshooting

## Audio Reactivity Status Shows "Paused", "Idle", or "Unsupported"

- **Paused**: Audio playback is currently paused. Press Play on any streamable track to resume live FFT analysis.
- **Idle**: Either Ambient Light is disabled, `Audio Reactivity` is toggled off, or the active mode is `Artwork` / `Minimal` (FFT analysis runs only in `Audio Reactive` and `Cinematic` modes).
- **Battery Saver / Reduced Motion**: FFT animation is intentionally paused when Performance is set to `Battery Saver` or the OS `prefers-reduced-motion` accessibility setting is enabled.
- **Unsupported / Static Glow Fallback**:
  1. If a third-party stream server does not send `Access-Control-Allow-Origin` headers, `AudioEngine` automatically falls back to playing the stream without `crossOrigin="anonymous"` so playback succeeds without interruption; Web Audio frequency data is unavailable for that track and Ambient Light gracefully falls back to artwork-derived colors.
  2. Browser autoplay policies require at least one user interaction (clicking Play/controls) before an `AudioContext` can transition out of `suspended` state.

## Artwork Colors Show "Harmonized Fallback" Instead of "Extracted from Track Art"

- Some external image hosts restrict CORS pixel reads (`ctx.getImageData`), or the track may lack an artwork URL.
- `extractPaletteFromArtworkUrl` catches `SecurityError` and timeout conditions cleanly and generates a deterministic harmonious fallback palette seeded from the track metadata so the UI never fails or flashes blank.
- You can also switch off **Automatic Artwork Colors** in **Settings → Ambient Light System** to select any custom manual hex color.

## Playback Stutter or High GPU Usage on Older Hardware

- Open **Settings → Ambient Light System** and switch **Performance Preset** to **Balanced** or **Battery Saver**.
- Lower **Blur Radius** (e.g. `36px–48px`) or disable **Subtle Ambient Particles**.
