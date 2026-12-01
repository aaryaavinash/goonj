# Lyrics Providers & Matching Pipeline

## Provider Registry

| Provider | Status | Formats | Word Sync | Copy Allowed | Notes |
| --- | --- | --- | --- | --- | --- |
| **BetterLyrics** (`betterlyrics`) | Active | `word-ttml`, `lrc`, `plain` | Yes | No | Public TTML API (`lyrics-api.boidu.dev`) with native syllable/word spans, speaker agents, and translations. |
| **LRCLIB** (`lrclib`) | Active | `word-richsync`, `enhanced-lrc`, `lrc`, `plain` | Yes | Yes | Community catalog (`lrclib.net/api`) supporting RichSync `lyricsfile` word timings, standard LRC, plain lyrics, and instrumental flags. |
| **KuGou** (`kugou`) | Active | `lrc`, `plain` | No | Yes | Broad global/Asian LRC catalog (`lyrics.kugou.com`). Candidates are scored strictly prior to download. |
| **YouLyPlus** (`youlyplus`) | Optional | `word-ttml`, `enhanced-lrc`, `lrc`, `plain` | Yes | No | Enabled when `YOULYPLUS_API_URL` is configured with a public HTTPS endpoint. |
| **LiriQo** (`liriqo`) | Optional | `word-ttml`, `enhanced-lrc`, `lrc`, `plain` | Yes | No | Enabled when `LIRIQUO_API_URL` is configured with a public HTTPS endpoint. |
| **Genius Song Info** (`genius`) | Optional | Metadata only | No | No | Enabled when `GENIUS_ACCESS_TOKEN` is configured; adds verified song context links without scraping unauthorized lyrics. |
| **Paxsenix** (`paxsenix`) | Disabled | `word-ttml`, `lrc`, `plain` | Yes | No | Disabled by default unless an authorized self-hosted `PAXSENIX_API_URL` is set. |
| **SimpMusic** (`simpmusic`) | Disabled | `lrc`, `plain` | No | No | Upstream returns HTTP 403 outside the official SimpMusic mobile client; kept disabled. |
| **Unison** (`unison`) | Disabled | `lrc` | No | No | No public unauthenticated REST search endpoint. |

## Track Matching Rules (`server/lyrics/matcher.ts`)

Candidates are scored on a 0–100 scale and rejected below **55**:
1. **ISRC match** (+40 when supplied by catalog metadata)
2. **Normalized Title comparison** (exact, parenthetical-stripped core match, token Jaccard similarity)
3. **Artist similarity** (heavy `-32` penalty on mismatched artists)
4. **Duration delta** (`<= 2s` +15 pts, `> 20s` -24 pts)
5. **Album & Language preference**
6. **Version mismatch rejection**: Penalizes unexpected `live`, `remix`, `acoustic`, `cover`, `sped up`, `slowed`, or `instrumental` tags unless also requested by the track title/album.

## Attribution & Licensing

Each response embeds `attribution` and `canCopy` metadata so read-only TTML/gateway providers remain properly credited and cannot be bulk-exported via the Copy button.
