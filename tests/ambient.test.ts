import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_AMBIENT_SETTINGS,
  DEFAULT_PREFERENCES,
  loadPreferences,
} from '../src/database/repositories/libraryRepository';
import { computeFrequencyBands } from '../src/hooks/useAudioAnalysis';
import {
  buildFallbackPalette,
  extractDominantColorsFromPixels,
  generateManualPalette,
  hexToRgb,
  isSafeArtworkUrl,
  lerpColor,
  lerpPalette,
  rgbToCss,
} from '../src/services/ambient/artworkPalette';

describe('Ambient Light URL Safety Guard', () => {
  it('allows safe relative paths, HTTPS URLs, and localhost HTTP dev URLs', () => {
    assert.equal(isSafeArtworkUrl('/assets/cover.png'), true);
    assert.equal(isSafeArtworkUrl('https://is1-ssl.mzstatic.com/image/thumb/cover.jpg'), true);
    assert.equal(isSafeArtworkUrl('http://localhost:3000/cover.jpg'), true);
    assert.equal(isSafeArtworkUrl('http://127.0.0.1:3000/cover.jpg'), true);
  });

  it('blocks javascript:, data:, protocol-relative, non-local HTTP, and private IP URLs', () => {
    assert.equal(isSafeArtworkUrl('javascript:alert(1)'), false);
    assert.equal(isSafeArtworkUrl('data:text/html,<script>alert(1)</script>'), false);
    assert.equal(isSafeArtworkUrl('//evil.example.com/art.png'), false);
    assert.equal(isSafeArtworkUrl('http://example.com/art.jpg'), false);
    assert.equal(isSafeArtworkUrl('https://169.254.169.254/latest/meta-data'), false);
    assert.equal(isSafeArtworkUrl('https://10.0.0.5/internal.png'), false);
    assert.equal(isSafeArtworkUrl('https://192.168.1.10/art.png'), false);
    assert.equal(isSafeArtworkUrl('https://172.16.0.1/art.png'), false);
    assert.equal(isSafeArtworkUrl(''), false);
    assert.equal(isSafeArtworkUrl(undefined), false);
  });
});

describe('Artwork Color Extraction, Fallback & Interpolation', () => {
  it('extracts dominant, secondary, and accent colors from RGBA pixel buffers', () => {
    // Construct a 4x4 synthetic image: mostly warm coral + deep teal corner
    const pixels: number[] = [];
    for (let i = 0; i < 12; i += 1) {
      pixels.push(230, 82, 68, 255); // coral-red dominant
    }
    for (let i = 0; i < 4; i += 1) {
      pixels.push(24, 154, 178, 255); // teal distinct secondary
    }

    const extracted = extractDominantColorsFromPixels(pixels);
    assert.ok(extracted);
    assert.ok(extracted.primary.r > extracted.primary.b);
    assert.ok(extracted.secondary.b > extracted.secondary.r || extracted.secondary.g > extracted.secondary.r);
    assert.ok(extracted.surfaceTint.r <= 60 && extracted.surfaceTint.g <= 60 && extracted.surfaceTint.b <= 60);
  });

  it('returns null gracefully when pixels are fully transparent or clipped white/black', () => {
    const emptyPixels = new Uint8ClampedArray([
      255, 255, 255, 255,
      0, 0, 0, 255,
      120, 40, 200, 0,
    ]);
    assert.equal(extractDominantColorsFromPixels(emptyPixels), null);
  });

  it('builds deterministic fallback palettes and manual color palettes', () => {
    const fbA = buildFallbackPalette('track-123:Artist');
    const fbB = buildFallbackPalette('track-123:Artist');
    assert.equal(fbA.isFallback, true);
    assert.deepEqual(fbA, fbB);

    const manual = generateManualPalette('#38BDF8');
    assert.equal(manual.isFallback, false);
    assert.ok(manual.primary.b > manual.primary.r);
    assert.deepEqual(hexToRgb('#B7FF3C'), { r: 183, g: 255, b: 60 });
    assert.equal(rgbToCss({ r: 84, g: 230, b: 138 }), 'rgb(84, 230, 138)');
  });

  it('smoothly interpolates colors and palettes across transition progress t in [0..1]', () => {
    const mid = lerpColor({ r: 0, g: 100, b: 200 }, { r: 100, g: 200, b: 0 }, 0.5);
    assert.deepEqual(mid, { r: 50, g: 150, b: 100 });

    const p1 = generateManualPalette('#FF0000');
    const p2 = generateManualPalette('#0000FF');
    const start = lerpPalette(p1, p2, 0);
    const end = lerpPalette(p1, p2, 1);
    assert.deepEqual(start.primary, p1.primary);
    assert.deepEqual(end.primary, p2.primary);
  });
});

describe('Web Audio Frequency Band Analysis', () => {
  it('returns zero metrics for empty or silent frequency buffers', () => {
    assert.deepEqual(computeFrequencyBands(new Uint8Array(0)), {
      bass: 0,
      mid: 0,
      treble: 0,
      energy: 0,
    });

    const silent = new Uint8Array(256).fill(0);
    assert.deepEqual(computeFrequencyBands(silent, 44100, 512), {
      bass: 0,
      mid: 0,
      treble: 0,
      energy: 0,
    });
  });

  it('aggregates bass, midrange, and treble bins accurately with sensitivity scaling', () => {
    // sampleRate=44100, fftSize=512 => hzPerBin ≈ 86.13 Hz
    // bin 1 (86Hz) -> bass; bin 10 (861Hz) -> mid; bin 40 (3445Hz) -> treble
    const bins = new Uint8Array(256).fill(0);
    bins[1] = 255; // full energy in one bass bin
    bins[2] = 255; // full energy in second bass bin (20..250Hz covers bins 1 & 2)
    bins[10] = 128;

    const metrics = computeFrequencyBands(bins, 44100, 512, {
      bass: 1.0,
      mid: 1.0,
      treble: 1.0,
    });
    assert.equal(metrics.bass, 1);
    assert.ok(metrics.mid > 0 && metrics.mid < 0.2);
    assert.equal(metrics.treble, 0);
    assert.ok(metrics.energy > 0.4);

    // Sensitivity clamping should never exceed 1.0
    const boosted = computeFrequencyBands(bins, 44100, 512, {
      bass: 2.0,
      mid: 2.0,
      treble: 2.0,
    });
    assert.equal(boosted.bass, 1);
    assert.ok(boosted.mid >= metrics.mid);
  });
});

describe('Ambient Light Settings Defaults & Persistence Merge', () => {
  it('ships with particles disabled by default and balanced performance', () => {
    assert.equal(DEFAULT_AMBIENT_SETTINGS.enabled, true);
    assert.equal(DEFAULT_AMBIENT_SETTINGS.mode, 'artwork');
    assert.equal(DEFAULT_AMBIENT_SETTINGS.performance, 'balanced');
    assert.equal(DEFAULT_AMBIENT_SETTINGS.particlesEnabled, false);
    assert.equal(DEFAULT_PREFERENCES.ambient?.particlesEnabled, false);
  });

  it('merges partial stored localStorage ambient preferences cleanly with defaults', () => {
    const store = new Map<string, string>();
    const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
    (globalThis as { localStorage: Storage }).localStorage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (k: string) => store.get(k) ?? null,
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      removeItem: (k: string) => {
        store.delete(k);
      },
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    try {
      store.set(
        'melodyx_preferences_v1',
        JSON.stringify({
          theme: 'light',
          ambient: { mode: 'cinematic', intensity: 0.9 },
        })
      );
      const loaded = loadPreferences();
      assert.equal(loaded.theme, 'light');
      assert.equal(loaded.ambient?.mode, 'cinematic');
      assert.equal(loaded.ambient?.intensity, 0.9);
      // Missing fields inherit defaults cleanly
      assert.equal(loaded.ambient?.particlesEnabled, false);
      assert.equal(loaded.ambient?.performance, 'balanced');
      assert.equal(loaded.ambient?.blur, DEFAULT_AMBIENT_SETTINGS.blur);
    } finally {
      if (prevStorage) {
        (globalThis as { localStorage: Storage }).localStorage = prevStorage;
      } else {
        delete (globalThis as { localStorage?: Storage }).localStorage;
      }
    }
  });
});
