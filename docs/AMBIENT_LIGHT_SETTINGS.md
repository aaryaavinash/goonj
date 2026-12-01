# Ambient Light Settings & Controls

## Persistence

All Ambient Light settings are stored locally in browser `localStorage` inside `melodyx_preferences_v1` (`ambient` object) via `src/database/repositories/libraryRepository.ts` and `AmbientLightProvider`.

## Available Settings

| Setting | Key | Type | Default | Range / Options |
| --- | --- | --- | --- | --- |
| Ambient Light Master Switch | `enabled` | `boolean` | `true` | `true` / `false` |
| Ambient Mode | `mode` | `AmbientMode` | `'artwork'` | `'artwork'`, `'reactive'`, `'minimal'`, `'cinematic'` |
| Performance Preset | `performance` | `AmbientPerformanceLevel` | `'balanced'` | `'high'`, `'balanced'`, `'battery-saver'` |
| Glow Intensity | `intensity` | `number` | `0.72` | `0.0` – `1.0` |
| Brightness Multiplier | `brightness` | `number` | `1.0` | `0.4` – `1.4` |
| Blur Radius | `blur` | `number` | `72` | `20px` – `120px` |
| Audio Reactivity | `audioReactive` | `boolean` | `true` | `true` / `false` |
| Bass Sensitivity | `bassSensitivity` | `number` | `1.1` | `0.0` – `2.0` |
| Midrange Sensitivity | `midSensitivity` | `number` | `0.95` | `0.0` – `2.0` |
| Treble Sensitivity | `trebleSensitivity` | `number` | `0.85` | `0.0` – `2.0` |
| Animation Speed | `animationSpeed` | `number` | `1.0` | `0.25x` – `2.0x` |
| Automatic Artwork Colors | `autoArtworkColors` | `boolean` | `true` | `true` / `false` |
| Manual Color | `manualColor` | `string` | `'#54E68A'` | Any hex color `#RRGGBB` |
| Subtle Particles | `particlesEnabled` | `boolean` | `false` | `true` / `false` (`High` + `Cinematic` fullscreen only) |

## Quick Controls vs. Full Settings

- **Quick Controls (`src/components/ambient/AmbientLightControls.tsx`)**: Accessible directly from the `/now-playing` header bar for live mode switching, master toggle, intensity slider, audio reactivity switch, and deep-linking to `/settings#ambient-light`.
- **Full Settings (`src/components/ambient/AmbientLightSettings.tsx`)**: Available under `/settings`, including live extracted palette swatches, source indicator (`Extracted from Track Art`, `Manual Color`, or `Harmonized Fallback`), live analyser status, performance presets, frequency band sliders, and **Reset Defaults**.
