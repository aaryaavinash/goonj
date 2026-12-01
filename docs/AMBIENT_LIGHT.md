# MelodyX Ambient Light System

## Overview

The Ambient Light System adds adaptive artwork-driven lighting, optional Web Audio frequency reactivity, and immersive fullscreen atmosphere across MelodyX without interrupting playback or compromising text legibility.

## Supported Modes

1. **Artwork Ambient (`artwork`)**
   - Automatically samples dominant, complementary secondary, and accent colors from the currently playing track's cover artwork using an offscreen 32×32 HTML5 Canvas quantizer.
   - Displays soft, multi-layer radial gradients behind the persistent bottom player, subtle edge lighting across the app shell, and a gently blurred artwork backdrop in the fullscreen player.
   - Smoothly crossfades RGB palettes over 850ms using cubic ease-out interpolation whenever tracks change.

2. **Audio Reactive (`reactive`)**
   - Connects a single lazy Web Audio `AnalyserNode` (`fftSize = 512`, `smoothingTimeConstant = 0.84`) to MelodyX's existing `HTMLAudioElement`.
   - Analyzes **Bass (20–250 Hz)**, **Midrange (250–2,200 Hz)**, and **Treble (2,200–12,000 Hz)** frequency bands with temporal decay smoothing to avoid visual jitter or harsh strobing.
   - Drives CSS custom properties (`--ambient-scale`, `--ambient-shift-x`, `--ambient-shift-y`, `--ambient-energy`) directly on ambient DOM layers at 0 React re-renders per frame.

3. **Minimal Ambient (`minimal`)**
   - Uses a calm, single-hue radial glow at reduced opacity with near-zero movement.
   - Disables secondary diffusion halos, blurred artwork layers, and continuous Web Audio analysis loops for maximum readability and minimal battery impact.

4. **Cinematic Ambient (`cinematic`)**
   - Combines artwork-derived multi-layer gradients, softly blurred cover art, screen-edge glow, soft light diffusion, optional audio-reactive motion, and optional subtle particles (`High` performance preset only; disabled by default) on the fullscreen `/now-playing` and synchronized lyrics stage.
   - Enforces protective dark gradient scrims behind lyrics and transport controls so text contrast remains legible (`>= 4.5:1`).

## Where Ambient Light Appears

- **App-wide Backdrop**: Subtle, low-opacity edge and corner wash tracking the current song across all routes (`src/App.tsx`).
- **Persistent Bottom Player**: Gentle horizontal radial glow beneath playback controls (`src/components/layout/BottomPlayer.tsx`).
- **Fullscreen Player & Lyrics (`/now-playing`)**: Full atmospheric stage paired with quick live controls (`AmbientLightControls`) so switching modes or adjusting intensity never restarts or pauses audio.
- **Settings (`/settings#ambient-light`)**: Full configuration panel with live palette swatch preview.
