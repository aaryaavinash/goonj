# Lyrics Backend API Reference

All lyrics routes are mounted on the Express backend (`server/lyrics/routes.ts`) and share strict input bounds validation and SSRF host protection.

## Endpoints

### `GET /api/lyrics/track`
Resolves the highest-ranked synchronized or plain lyrics for a track, plus alternatives and optional Genius song context.

**Query Parameters**:
- `title` or `track` (required, max 200 chars)
- `artist` (optional, max 200 chars)
- `album`, `isrc`, `language`, `trackId`, `duration` (seconds, `< 7200`)
- `provider` (optional filter: `lrclib`, `betterlyrics`, `kugou`, `youlyplus`, `liriqo`, `paxsenix`)
- `candidateId` (optional explicit candidate ID selection)
- `refresh` (`1` or `true` to bypass and refresh SQLite cache)

**Response (`LyricsTrackResponse`)**:
```json
{
  "lyrics": { "id": "...", "format": "word-ttml", "timingMode": "word", "lines": [...] },
  "alternatives": [{ "id": "...", "provider": "lrclib", "matchConfidence": 95 }],
  "songInfo": null,
  "providersTried": [{ "provider": "betterlyrics", "status": "hit", "latencyMs": 142 }],
  "fromCache": false
}
```

### `GET /api/lyrics/search`
Searches all active providers and returns ranked matching candidates (`candidates`, `items`, `providersTried`).

### `GET /api/lyrics/providers`
Returns capability flags, status labels, enabled/configured state, and runtime latency/rate-limit telemetry for all 9 provider adapters.

### `GET /api/lyrics/status`
Returns aggregate SQLite cache counts (`entries`, `reports`), enabled provider count, and provider health snapshot.

### `DELETE /api/lyrics/cache/:trackId`
Invalidates cached lyrics entries associated with `trackId`.

### `POST /api/lyrics/report`
Records a user report for incorrect or out-of-sync lyrics (`{ trackKey, trackId?, provider, reason, details? }`) and invalidates cached entries for `trackId` when supplied.

### `GET /api/lyrics`
Legacy endpoint (`?track=...&artist=...`) retained for backward compatibility with `{ lyrics: LyricsData | null }`.
