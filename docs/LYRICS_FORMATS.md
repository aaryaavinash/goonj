# Supported Lyrics Formats & Normalization

All upstream formats are parsed and normalized in `src/services/lyrics/parsers.ts` into a single `NormalizedLyrics` structure (`src/types/lyrics.ts`) with zero browser DOM dependencies, enabling safe execution in both Node.js and React.

## 1. Word-Level TTML (`word-ttml`)

- Parses `<tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="Word" xml:lang="...">`.
- Extracts `<ttm:agent>` speaker labels, `<div itunes:songPart="...">` section labels, `ttm:role="x-bg"` background vocals, and `<iTunesMetadata><translations>` line translations.
- Preserves syllable joins: adjacent `<span>` tags without intervening whitespace set `spaceAfter: false` (e.g., `E` + `nough` renders seamlessly as `Enough`).

## 2. LRCLIB RichSync (`word-richsync`)

- Parses LRCLIB's YAML-like `lyricsfile` payload (`version: "1.0"`, `lines:`, `words:` with exact `start_ms` and `end_ms`).
- Preserves trailing whitespace flags (`spaceAfter`) for exact inline spacing.

## 3. Enhanced LRC (`enhanced-lrc`) & Standard LRC (`lrc`)

- Supports `[mm:ss.xx]`, `[mm:ss.xxx]`, `[mm:ss:xx]` timestamps, multiple timestamps per line (e.g. `[00:12.00][01:05.00]Chorus`), and `[offset:+/-ms]` metadata tags.
- Detects inline `<mm:ss.xx>` word tags for `enhanced-lrc` word-level playback.
- Infers missing `endMs` cleanly from the next line's `startMs` (or `+4500ms` on the final line).

## 4. Plain Text (`plain`)

- Sets `timingMode: 'plain'` and `startMs: null` / `endMs: null` on every line.
- **No synthetic timestamps**: Plain lyrics are never artificially timed.

## 5. Error & Malformed Input Resilience

- Malformed XML/TTML falls back cleanly to `null` rather than throwing uncaught parser exceptions.
- Unparseable LRC files cleanly degrade to plain text lines.
