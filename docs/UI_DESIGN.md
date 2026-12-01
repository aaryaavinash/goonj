# UI Design System

MelodyX uses a dark-first visual system implemented with Tailwind CSS v4 (`@tailwindcss/vite`) and custom class-based theme switching (`@custom-variant dark (&:where(.dark, .dark *));` in `src/index.css`).

## Color Palette

| Token | Dark Value | Usage |
| --- | --- | --- |
| Main Background | `#080A0C` | App canvas & sticky header backdrop |
| Secondary Background | `#101316` | Desktop sidebar, modals, secondary surfaces |
| Card Background | `#15191D` | Track cards, playlist cards, list containers |
| Elevated Surface | `#1B2025` | Hover states, secondary buttons |
| Primary Accent | `#B7FF3C` | Play buttons, active indicators, progress bars |
| Secondary Accent | `#54E68A` | Active icons, verified/status indicators |
| Primary Text | `#FFFFFF` | Headings and primary labels |
| Secondary Text | `#A4A9B0` | Artist names, durations, secondary copy |
| Borders | `#282E33` | Subtle 1px structural dividers |

Light mode is available as an optional setting (`Settings -> Appearance` or Topbar theme toggle) and supports `dark`, `light`, and `system` preferences.

## Typography & Iconography

- **UI Font**: `Inter` loaded via Google Fonts in `index.html`.
- **Tabular Timestamps**: `JetBrains Mono` with `tabular-nums` on playback timers and track durations so widths never jitter during playback.
- **Icons**: `lucide-react` used consistently across navigation, player transport, modals, and cards.

## Layout Structure

- **Left Sidebar (`250px` fixed on `md:`+)**: Brand logo + centrally configured name (`APP_CONFIG.appName`), primary navigation, library section, Settings/About, and the `"100% Free / No Ads. No Login. Just Music."` info card.
- **Main Content Area**: Sticky top search bar + theme/full-screen actions above a scrollable route outlet.
- **Persistent Bottom Player**: Fixed footer (`82px` desktop, `68px` above the `60px` mobile tab bar) providing artwork, track info, Like toggle, transport controls, seek bar, volume slider, audio output selector, queue link, and full-screen toggle.
