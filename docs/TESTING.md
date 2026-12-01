# Testing & Verification

## Static Verification

Run TypeScript type-checking and Vite production bundling:

```bash
npm run lint
npm run build
```

## Runtime API Verification

Start the server (`npm run dev` or `npm run start`) and verify live endpoints on `http://localhost:3000`:

1. **Health & Providers**
   - `GET /api/health` returns `200` with `{ ok: true, cache: { entries }, providers: [...] }`.
   - `GET /api/providers` lists `audius`, `apple`, `jamendo`, `musicbrainz`, `lrclib`, and `youtube-music`.
2. **Discovery & Search**
   - `GET /api/home` returns trending tracks, popular playlists, popular artists, and new releases.
   - `GET /api/search?q=electronic` returns normalized tracks, artists, albums, and playlists.
   - `GET /api/genres/lo-fi` returns tracks and albums for the `lo-fi` genre.
3. **Lyrics & Stream Redirect**
   - `GET /api/lyrics?track=Blinding%20Lights&artist=The%20Weeknd` returns synced/plain lyrics from LRCLIB.
   - `GET /api/stream/audius/:id` redirects (`302`) to a signed Audius content-node audio stream and rejects malformed IDs with `400`.
4. **SQLite Cache Persistence**
   - Calling `GET /api/home` twice populates `data/music_cache.sqlite` and reduces subsequent latency.
   - `POST /api/cache/clear` empties `api_cache` cleanly.

## Browser & Playback Checklist

- Navigate across `/`, `/search`, `/explore`, `/trending`, `/artists`, `/albums`, `/genres`, `/liked`, `/playlists`, `/recent`, `/queue`, `/now-playing`, `/settings`, `/about`.
- Verify audio continues playing seamlessly across route transitions.
- Verify keyboard shortcuts (`Space` play/pause, `ArrowLeft`/`ArrowRight` seek 10s, `M` mute) do not hijack typing inside search or playlist inputs.
- Verify liking tracks, creating/reordering/deleting playlists, and theme switching (`dark` / `light` / `system`) persist across page reloads.
