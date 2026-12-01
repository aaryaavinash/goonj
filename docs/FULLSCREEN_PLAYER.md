# Full-Screen Cinematic Lyrics Player (`NowPlaying`)

## Entry & Continuity

Users can open `/now-playing` from the dedicated **Fullscreen Lyrics** (`Mic2`) button or **Full-screen player** (`Maximize2`) button in `BottomPlayer` on desktop, tablet, and mobile. Playback continues seamlessly without interruption or restart.

## Display Modes

1. **Cinematic (`cinematic`)**:
   - **Desktop**: Split 2-column stage with a large rounded square album cover (`360px–430px` depending on viewport) + integrated transport, progress scrubber, like, and volume controls on the left, and a spacious scrollable lyrics canvas on the right over a dynamic blurred album artwork backdrop.
   - **Mobile**: Artwork at top, title/artist/like below it, scrollable lyrics underneath, and toggleable lyrics controls.
2. **Karaoke (`karaoke`)**:
   - Wide centered stage with compact header artwork thumbnail and large prominent typography (`text-3xl`–`text-5xl`) featuring word-by-word progressive accent fill, optional translation/romanization lines, and a floating bottom transport dock.
3. **Minimal (`minimal`)**:
   - Distraction-free typographic stage with no large album artwork, showing active and adjacent lines cleanly with a floating bottom transport dock.

## Interactive Controls & Keyboard Shortcuts

- **Click any timed lyric** to seek directly to that timestamp.
- **Controls Bar (`src/components/lyrics/LyricsControlsBar.tsx`)**:
  - Mode switcher (`Cinematic`, `Karaoke`, `Minimal`)
  - Sync offset adjustments (`-100ms`, `+100ms`, `Reset`)
  - Playback speed (`0.75x`, `1x`, `1.25x`, `1.5x`)
  - Font size (`S`, `M`, `L`), Alignment (`Left`, `Center`)
  - Translation & Romanization toggles (shown when supplied by provider)
  - Source/Language candidate switcher, Copy Lyrics (when `canCopy: true`), Refresh/Retry, Report Incorrect Lyrics, Hide Lyrics, and Browser Fullscreen API toggle.
- **Keyboard Shortcuts** (ignored inside text inputs):
  - `Space`: Play / Pause
  - `ArrowLeft` / `ArrowRight`: Seek `-5s` / `+5s`
  - `ArrowUp` / `ArrowDown`: Volume `+5%` / `-5%`
  - `Escape`: Exit fullscreen / navigate back
