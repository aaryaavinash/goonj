import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { clearServerCache, getCacheStats } from './server/db';
import { defaultLyricsOrchestrator } from './server/lyrics/LyricsOrchestrator';
import { registerLyricsRoutes } from './server/lyrics/routes';
import {
  getAllProviderStatuses,
  getGenreFeed,
  getHomeFeed,
  getTrendingByFilter,
  getUnifiedAlbum,
  getUnifiedArtist,
  getUnifiedPlaylist,
  getUnifiedTrack,
  searchAllProviders,
} from './server/MusicService';
import { resolveAudiusStreamUrl } from './server/providers/AudiusProvider';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // Health & Provider Status
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      cache: getCacheStats(),
      providers: getAllProviderStatuses(),
      lyrics: defaultLyricsOrchestrator.getStatusSummary(),
    });
  });

  app.get('/api/providers', (_req, res) => {
    res.json({ providers: getAllProviderStatuses() });
  });

  // Home Feed
  app.get('/api/home', async (_req, res) => {
    try {
      const feed = await getHomeFeed();
      res.json(feed);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load home feed',
      });
    }
  });

  // Trending
  app.get('/api/trending', async (req, res) => {
    try {
      const genre = typeof req.query.genre === 'string' ? req.query.genre : undefined;
      const timeRaw = typeof req.query.time === 'string' ? req.query.time : 'week';
      const time: 'week' | 'month' | 'allTime' =
        timeRaw === 'month' || timeRaw === 'allTime' ? timeRaw : 'week';
      const data = await getTrendingByFilter(genre, time);
      res.json(data);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load trending music',
      });
    }
  });

  // Search
  app.get('/api/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const category =
        typeof req.query.category === 'string' ? req.query.category : 'all';
      const results = await searchAllProviders(q, category);
      res.json(results);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Search failed',
      });
    }
  });

  // Genre Detail
  app.get('/api/genres/:slug', async (req, res) => {
    try {
      const slug = req.params.slug.replace(/[^a-z0-9-]/gi, '').toLowerCase();
      const feed = await getGenreFeed(slug);
      if (!feed.genre) {
        res.status(404).json({ error: 'Genre not found' });
        return;
      }
      res.json(feed);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load genre feed',
      });
    }
  });

  // Artist Detail
  app.get('/api/artists/:provider/:id', async (req, res) => {
    try {
      const { provider, id } = req.params;
      const detail = await getUnifiedArtist(provider, id);
      if (!detail) {
        res.status(404).json({ error: 'Artist not found' });
        return;
      }
      res.json(detail);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load artist',
      });
    }
  });

  // Album Detail
  app.get('/api/albums/:provider/:id', async (req, res) => {
    try {
      const { provider, id } = req.params;
      const detail = await getUnifiedAlbum(provider, id);
      if (!detail) {
        res.status(404).json({ error: 'Album not found' });
        return;
      }
      res.json(detail);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load album',
      });
    }
  });

  // Playlist Detail
  app.get('/api/playlists/:provider/:id', async (req, res) => {
    try {
      const { provider, id } = req.params;
      const playlist = await getUnifiedPlaylist(provider, id);
      if (!playlist) {
        res.status(404).json({ error: 'Playlist not found' });
        return;
      }
      res.json(playlist);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load playlist',
      });
    }
  });

  // Single Track Metadata
  app.get('/api/tracks/:provider/:id', async (req, res) => {
    try {
      const { provider, id } = req.params;
      const track = await getUnifiedTrack(provider, id);
      if (!track) {
        res.status(404).json({ error: 'Track not found' });
        return;
      }
      res.json(track);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load track',
      });
    }
  });

  registerLyricsRoutes(app);

  // Verified Audius Stream Redirect (strictly validated track ID)
  app.get('/api/stream/audius/:id', async (req, res) => {
    try {
      const id = req.params.id;
      if (!/^[a-zA-Z0-9_-]{2,32}$/.test(id)) {
        res.status(400).json({ error: 'Invalid track ID' });
        return;
      }
      const target = await resolveAudiusStreamUrl(id);
      if (!target) {
        res.status(404).json({ error: 'Audio stream unavailable' });
        return;
      }
      res.redirect(302, target);
    } catch {
      res.status(502).json({ error: 'Unable to resolve audio stream' });
    }
  });

  // Clear Server Cache
  app.post('/api/cache/clear', (_req, res) => {
    const result = clearServerCache();
    res.json(result);
  });

  // Vite dev middleware vs static production serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MelodyX server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
