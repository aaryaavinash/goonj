import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import {
  parseLrcOrEnhancedLrc,
  parseLrclibRichSync,
  parsePlainLyrics,
  parseTtml,
} from '../src/services/lyrics/parsers';
import { findActiveLineIndex } from '../src/hooks/useLyricsSync';
import {
  assertSafeLyricsUrl,
  RateLimitError,
  validateOptionalHttpsEndpoint,
} from '../server/lyrics/http';
import { scoreLyricsCandidate } from '../server/lyrics/matcher';
import { LyricsOrchestrator } from '../server/lyrics/LyricsOrchestrator';
import type { LyricsProvider } from '../server/lyrics/providers/types';
import { registerLyricsRoutes } from '../server/lyrics/routes';
import type { NormalizedLyrics } from '../src/types/lyrics';

function makeNormalized(overrides: Partial<NormalizedLyrics>): NormalizedLyrics {
  const now = Date.now();
  return {
    id: overrides.id ?? 'mock-1',
    trackKey: overrides.trackKey ?? 'v2:artist::song::d200::lany',
    provider: overrides.provider ?? 'lrclib',
    providerLabel: overrides.providerLabel ?? 'LRCLIB',
    format: overrides.format ?? 'lrc',
    timingMode: overrides.timingMode ?? 'line',
    trackName: overrides.trackName ?? 'Blinding Lights',
    artistName: overrides.artistName ?? 'The Weeknd',
    durationSec: overrides.durationSec ?? 200,
    instrumental: overrides.instrumental ?? false,
    lines: overrides.lines ?? [
      { id: '1', text: 'I said ooh, I am blinded by the lights', startMs: 27000, endMs: 31000 },
    ],
    plainText: overrides.plainText ?? 'I said ooh, I am blinded by the lights',
    hasTranslation: overrides.hasTranslation ?? false,
    hasRomanization: overrides.hasRomanization ?? false,
    matchConfidence: overrides.matchConfidence ?? 95,
    matchReasons: overrides.matchReasons ?? ['Exact title match', 'Exact artist match'],
    canCopy: overrides.canCopy ?? true,
    attribution: overrides.attribution ?? 'Test Provider',
    fetchedAt: now,
    expiresAt: now + 60_000,
    ...overrides,
  };
}

describe('Lyrics Parsers', () => {
  it('parses word-level TTML with syllable spacing, agents, songPart, and translations', () => {
    const sampleTtml = `
      <tt xmlns="http://www.w3.org/ns/ttml" itunes:timing="Word" xml:lang="en">
        <head>
          <metadata>
            <ttm:agent xml:id="v1"><ttm:name>Lead</ttm:name></ttm:agent>
            <iTunesMetadata>
              <translations>
                <text for="L1">Traducción línea uno</text>
              </translations>
            </iTunesMetadata>
          </metadata>
        </head>
        <body>
          <div itunes:songPart="Verse">
            <p begin="00:10.000" end="00:13.500" ttm:agent="v1" itunes:key="L1">
              <span begin="00:10.000" end="00:10.400">E</span><span begin="00:10.400" end="00:10.900">nough</span> <span begin="00:11.000" end="00:11.600">now</span>
            </p>
            <p begin="00:14.000" end="00:16.000" ttm:role="x-bg">
              <span begin="00:14.000" end="00:14.800">(Ooh)</span>
            </p>
          </div>
        </body>
      </tt>
    `;

    const parsed = parseTtml(sampleTtml);
    assert.ok(parsed);
    assert.equal(parsed.format, 'word-ttml');
    assert.equal(parsed.timingMode, 'word');
    assert.equal(parsed.language, 'en');
    assert.equal(parsed.hasTranslation, true);
    assert.equal(parsed.lines.length, 2);

    const first = parsed.lines[0];
    assert.equal(first.text, 'Enough now');
    assert.equal(first.agent, 'Lead');
    assert.equal(first.songPart, 'Verse');
    assert.equal(first.translation, 'Traducción línea uno');
    assert.equal(first.words?.length, 3);
    assert.equal(first.words?.[0].spaceAfter, false);
    assert.equal(first.words?.[1].spaceAfter, true);
    assert.equal(parsed.lines[1].isBackground, true);
  });

  it('parses LRCLIB RichSync YAML with native word timestamps', () => {
    const yaml = `
version: "1.0"
lines:
- text: "Blinded by the lights"
  start_ms: 27100
  end_ms: 30000
  words:
  - text: "Blinded "
    start_ms: 27100
    end_ms: 27800
  - text: "by "
    start_ms: 27800
    end_ms: 28200
  - text: "the "
    start_ms: 28200
    end_ms: 28500
  - text: "lights"
    start_ms: 28500
    end_ms: 29900
`;
    const parsed = parseLrclibRichSync(yaml);
    assert.ok(parsed);
    assert.equal(parsed.format, 'word-richsync');
    assert.equal(parsed.timingMode, 'word');
    assert.equal(parsed.lines.length, 1);
    assert.equal(parsed.lines[0].words?.length, 4);
    assert.equal(parsed.lines[0].words?.[0].text, 'Blinded');
    assert.equal(parsed.lines[0].words?.[0].startMs, 27100);
  });

  it('parses standard LRC with offset and multi-timestamp lines plus Enhanced LRC', () => {
    const lrc = `
[ti:Test Song]
[offset:500]
[00:10.00][00:40.00]Repeated chorus line
[00:20.00]<00:20.00>Word <00:20.50>by <00:21.00>word
`;
    const parsed = parseLrcOrEnhancedLrc(lrc);
    assert.equal(parsed.format, 'enhanced-lrc');
    assert.equal(parsed.timingMode, 'word');
    assert.equal(parsed.lines.length, 3);
    assert.equal(parsed.lines[0].startMs, 10500);
    assert.equal(parsed.lines[1].startMs, 20500);
    assert.equal(parsed.lines[2].startMs, 40500);
    assert.equal(parsed.lines[1].words?.length, 3);
  });

  it('keeps plain lyrics unsynchronized without fabricating timestamps', () => {
    const parsed = parsePlainLyrics('Line one\nLine two\n\nLine three');
    assert.equal(parsed.format, 'plain');
    assert.equal(parsed.timingMode, 'plain');
    assert.equal(parsed.lines.length, 3);
    for (const line of parsed.lines) {
      assert.equal(line.startMs, null);
      assert.equal(line.endMs, null);
    }
  });

  it('handles malformed TTML and corrupted LRC gracefully without throwing', () => {
    assert.equal(parseTtml('<tt><body><p>'), null);
    const fallback = parseLrcOrEnhancedLrc('[not:a:timestamp] Plain fallback text');
    assert.equal(fallback.format, 'plain');
    assert.equal(fallback.lines[0].startMs, null);
  });
});

describe('Track Matching & Scoring', () => {
  it('accepts exact title, artist, album, and duration matches with high confidence', () => {
    const res = scoreLyricsCandidate(
      {
        title: 'Blinding Lights',
        artist: 'The Weeknd',
        album: 'After Hours',
        durationSec: 200,
      },
      {
        title: 'Blinding Lights',
        artist: 'The Weeknd',
        album: 'After Hours',
        durationSec: 201,
      }
    );
    assert.equal(res.accepted, true);
    assert.ok(res.confidence >= 90);
  });

  it('rejects live, remix, cover, and wrong-artist mismatches', () => {
    const remix = scoreLyricsCandidate(
      { title: 'Blinding Lights', artist: 'The Weeknd', durationSec: 200 },
      { title: 'Blinding Lights (Club Remix)', artist: 'DJ Random', durationSec: 250 }
    );
    assert.equal(remix.accepted, false);
    assert.ok(remix.confidence < 55);

    const live = scoreLyricsCandidate(
      { title: 'Yellow', artist: 'Coldplay', durationSec: 266 },
      { title: 'Yellow (Live at Wembley)', artist: 'Coldplay', durationSec: 320 }
    );
    assert.equal(live.accepted, false);
  });
});

describe('Sync Engine Helpers & SSRF Guard', () => {
  it('binary-searches active lyric line across seeks and offsets', () => {
    const lines = [
      { id: '1', text: 'First', startMs: 1000, endMs: 5000 },
      { id: '2', text: 'Second', startMs: 5000, endMs: 9000 },
      { id: '3', text: 'Third', startMs: 9000, endMs: 14000 },
    ];
    assert.equal(findActiveLineIndex(lines, 400), -1);
    assert.equal(findActiveLineIndex(lines, 1200), 0);
    assert.equal(findActiveLineIndex(lines, 5100), 1);
    assert.equal(findActiveLineIndex(lines, 9500), 2);
    // Seek backward cleanly resolves earlier line
    assert.equal(findActiveLineIndex(lines, 1500), 0);
  });

  it('blocks SSRF / private IP / non-HTTPS URLs', () => {
    assert.throws(() => assertSafeLyricsUrl('http://lrclib.net/api/get'));
    assert.throws(() => assertSafeLyricsUrl('https://127.0.0.1/secret'));
    assert.throws(() => assertSafeLyricsUrl('https://169.254.169.254/latest/meta-data'));
    assert.throws(() => assertSafeLyricsUrl('https://evil.example.com/lyrics'));
    assert.equal(validateOptionalHttpsEndpoint('http://localhost:8080'), null);
    assert.equal(validateOptionalHttpsEndpoint('https://10.0.0.5/api'), null);
    assert.equal(
      validateOptionalHttpsEndpoint('https://lyrics.example.org/api/'),
      'https://lyrics.example.org/api'
    );
  });
});

describe('LyricsOrchestrator Fallback, Ranking & Express Routes', () => {
  const failingProvider: LyricsProvider = {
    descriptor: {
      id: 'betterlyrics',
      name: 'Mock BetterLyrics (500)',
      enabled: true,
      configured: true,
      statusLabel: 'Test',
      formats: ['word-ttml'],
      supportsWordSync: true,
      supportsISRC: false,
      canCopy: false,
      limitations: '',
      docsUrl: 'https://example.com',
    },
    async searchCandidates() {
      throw new Error('Upstream 500');
    },
  };

  const rateLimitedProvider: LyricsProvider = {
    descriptor: {
      id: 'kugou',
      name: 'Mock KuGou (429)',
      enabled: true,
      configured: true,
      statusLabel: 'Test',
      formats: ['lrc'],
      supportsWordSync: false,
      supportsISRC: false,
      canCopy: true,
      limitations: '',
      docsUrl: 'https://example.com',
    },
    async searchCandidates() {
      throw new RateLimitError('kugou', 10);
    },
  };

  const workingProvider: LyricsProvider = {
    descriptor: {
      id: 'lrclib',
      name: 'Mock LRCLIB',
      enabled: true,
      configured: true,
      statusLabel: 'Test',
      formats: ['word-richsync', 'lrc', 'plain'],
      supportsWordSync: true,
      supportsISRC: false,
      canCopy: true,
      limitations: '',
      docsUrl: 'https://lrclib.net',
    },
    async searchCandidates(query) {
      if (query.title === 'NoLyricsTrack') return [];
      if (query.title === 'InstrumentalPiece') {
        return [
          makeNormalized({
            id: 'inst-1',
            trackName: 'InstrumentalPiece',
            artistName: query.artist,
            instrumental: true,
            format: 'plain',
            timingMode: 'plain',
            lines: [],
            plainText: '',
          }),
        ];
      }
      if (query.title === 'WordSyncedTrack') {
        return [
          makeNormalized({
            id: 'lrc-plain-1',
            format: 'lrc',
            timingMode: 'line',
            trackName: 'WordSyncedTrack',
            artistName: query.artist,
          }),
          makeNormalized({
            id: 'word-1',
            format: 'word-richsync',
            timingMode: 'word',
            trackName: 'WordSyncedTrack',
            artistName: query.artist,
            lines: [
              {
                id: 'line-1',
                text: 'Hello world',
                startMs: 1000,
                endMs: 3000,
                words: [
                  { text: 'Hello', startMs: 1000, endMs: 1800, spaceAfter: true },
                  { text: 'world', startMs: 1800, endMs: 2800, spaceAfter: false },
                ],
              },
            ],
          }),
        ];
      }
      return [
        makeNormalized({
          id: 'std-lrc-1',
          format: 'lrc',
          timingMode: 'line',
          trackName: query.title,
          artistName: query.artist,
        }),
      ];
    },
  };

  const orchestrator = new LyricsOrchestrator([
    failingProvider,
    rateLimitedProvider,
    workingProvider,
  ]);

  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    const app = express();
    app.use(express.json());
    registerLyricsRoutes(app, orchestrator);
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('falls back cleanly on 500 & 429 errors, prefers word-synced format, and hits SQLite cache', async () => {
    const first = await fetch(
      `${baseUrl}/api/lyrics/track?trackId=test:word-1&title=WordSyncedTrack&artist=Tester&refresh=1`
    ).then((r) => r.json());

    assert.equal(first.lyrics.id, 'word-1');
    assert.equal(first.lyrics.format, 'word-richsync');
    assert.equal(first.lyrics.timingMode, 'word');
    assert.equal(first.fromCache, false);
    assert.equal(first.alternatives.length, 2);

    const second = await fetch(
      `${baseUrl}/api/lyrics/track?trackId=test:word-1&title=WordSyncedTrack&artist=Tester`
    ).then((r) => r.json());
    assert.equal(second.fromCache, true);
    assert.equal(second.lyrics.id, 'word-1');
  });

  it('handles instrumental tracks and tracks with no lyrics gracefully', async () => {
    const inst = await fetch(
      `${baseUrl}/api/lyrics/track?title=InstrumentalPiece&artist=Composer&refresh=1`
    ).then((r) => r.json());
    assert.equal(inst.lyrics.instrumental, true);

    const missing = await fetch(
      `${baseUrl}/api/lyrics/track?title=NoLyricsTrack&artist=Nobody&refresh=1`
    ).then((r) => r.json());
    assert.equal(missing.lyrics, null);
  });

  it('validates input, searches candidates, reports bad lyrics, and invalidates cache', async () => {
    const badReq = await fetch(`${baseUrl}/api/lyrics/track`);
    assert.equal(badReq.status, 400);

    const search = await fetch(
      `${baseUrl}/api/lyrics/search?title=WordSyncedTrack&artist=Tester`
    ).then((r) => r.json());
    assert.equal(search.candidates.length, 2);

    const providers = await fetch(`${baseUrl}/api/lyrics/providers`).then((r) => r.json());
    assert.ok(Array.isArray(providers.providers));
    assert.ok(providers.providers.length >= 3);

    const status = await fetch(`${baseUrl}/api/lyrics/status`).then((r) => r.json());
    assert.equal(status.ok, true);

    const report = await fetch(`${baseUrl}/api/lyrics/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trackKey: 'v2:tester::wordsyncedtrack::d0::lany',
        trackId: 'test:word-1',
        provider: 'lrclib',
        reason: 'Out of sync timing',
      }),
    }).then((r) => r.json());
    assert.equal(report.ok, true);

    const delRes = await fetch(`${baseUrl}/api/lyrics/cache/test:word-1`, {
      method: 'DELETE',
    }).then((r) => r.json());
    assert.equal(delRes.ok, true);
  });
});
