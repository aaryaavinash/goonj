import type express from 'express';
import type { LyricsProviderId } from '../../src/types/lyrics';
import { getUnifiedLyrics } from '../MusicService';
import { recordLyricsReport } from '../db';
import { defaultLyricsOrchestrator, toCandidateSummary } from './LyricsOrchestrator';

const VALID_LYRICS_PROVIDERS = new Set<LyricsProviderId>([
  'lrclib',
  'betterlyrics',
  'kugou',
  'youlyplus',
  'liriqo',
  'genius',
  'unison',
  'simpmusic',
  'paxsenix',
]);

function readBoundedString(val: unknown, maxLen = 200): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function readOptionalProvider(val: unknown): LyricsProviderId | undefined {
  if (typeof val !== 'string') return undefined;
  const clean = val.trim().toLowerCase() as LyricsProviderId;
  return VALID_LYRICS_PROVIDERS.has(clean) ? clean : undefined;
}

export function registerLyricsRoutes(
  app: express.Express,
  orchestrator = defaultLyricsOrchestrator
): void {
  // Legacy LRCLIB-compatible endpoint
  app.get('/api/lyrics', async (req, res) => {
    try {
      const track = readBoundedString(req.query.track, 200);
      const artist = readBoundedString(req.query.artist, 200);
      if (!track) {
        res.status(400).json({ error: 'Missing track parameter' });
        return;
      }
      const lyrics = await getUnifiedLyrics(track, artist);
      res.json({ lyrics });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Lyrics lookup failed',
      });
    }
  });

  // Rich Multi-Provider Lyrics Track Lookup
  app.get('/api/lyrics/track', async (req, res) => {
    try {
      const title = readBoundedString(req.query.title ?? req.query.track, 200);
      const artist = readBoundedString(req.query.artist, 200);
      if (!title) {
        res.status(400).json({ error: 'Missing title or track parameter' });
        return;
      }
      const durationRaw = Number(req.query.duration);
      const durationSec =
        Number.isFinite(durationRaw) && durationRaw > 0 && durationRaw < 7200
          ? durationRaw
          : undefined;

      const payload = await orchestrator.lookupTrackLyrics(
        {
          trackId: readBoundedString(req.query.trackId, 120) || undefined,
          title,
          artist,
          album: readBoundedString(req.query.album, 200) || undefined,
          durationSec,
          isrc: readBoundedString(req.query.isrc, 32) || undefined,
          language: readBoundedString(req.query.language, 16) || undefined,
        },
        {
          preferredProvider: readOptionalProvider(req.query.provider),
          candidateId: readBoundedString(req.query.candidateId, 160) || undefined,
          refresh: req.query.refresh === '1' || req.query.refresh === 'true',
        }
      );
      res.json(payload);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Lyrics track lookup failed',
      });
    }
  });

  // Multi-Candidate Lyrics Search
  app.get('/api/lyrics/search', async (req, res) => {
    try {
      const title = readBoundedString(req.query.title ?? req.query.track ?? req.query.q, 200);
      const artist = readBoundedString(req.query.artist, 200);
      if (!title) {
        res.status(400).json({ error: 'Missing title or q parameter' });
        return;
      }
      const durationRaw = Number(req.query.duration);
      const durationSec =
        Number.isFinite(durationRaw) && durationRaw > 0 && durationRaw < 7200
          ? durationRaw
          : undefined;

      const { candidates, providersTried } = await orchestrator.searchCandidates(
        {
          title,
          artist,
          album: readBoundedString(req.query.album, 200) || undefined,
          durationSec,
          isrc: readBoundedString(req.query.isrc, 32) || undefined,
          language: readBoundedString(req.query.language, 16) || undefined,
        },
        readOptionalProvider(req.query.provider)
      );

      res.json({
        candidates: candidates.map(toCandidateSummary),
        items: candidates,
        providersTried,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Lyrics search failed',
      });
    }
  });

  app.get('/api/lyrics/providers', (_req, res) => {
    res.json({ providers: orchestrator.getProviderHealthList() });
  });

  app.get('/api/lyrics/status', (_req, res) => {
    res.json(orchestrator.getStatusSummary());
  });

  app.delete('/api/lyrics/cache/:trackId', (req, res) => {
    const trackId = readBoundedString(req.params.trackId, 120);
    if (!trackId) {
      res.status(400).json({ error: 'Invalid trackId' });
      return;
    }
    const invalidated = orchestrator.invalidateCache({ trackId });
    res.json({ ok: true, trackId, invalidated });
  });

  app.post('/api/lyrics/report', (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const trackKey = readBoundedString((body as { trackKey?: unknown }).trackKey, 240);
    const trackId = readBoundedString((body as { trackId?: unknown }).trackId, 120) || undefined;
    const provider = readBoundedString((body as { provider?: unknown }).provider, 40) || 'unknown';
    const reason = readBoundedString((body as { reason?: unknown }).reason, 120);
    const details = readBoundedString((body as { details?: unknown }).details, 400) || undefined;

    if (!trackKey || !reason) {
      res.status(400).json({ error: 'Missing required trackKey or reason' });
      return;
    }

    recordLyricsReport({ trackKey, trackId, provider, reason, details });
    if (trackId) {
      orchestrator.invalidateCache({ trackId });
    }
    res.json({ ok: true });
  });
}
