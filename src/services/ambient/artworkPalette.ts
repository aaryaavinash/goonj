import type { AmbientPalette, RGBColor } from '../../types/ambient';

const PALETTE_CACHE_LIMIT = 64;
const paletteCache = new Map<string, AmbientPalette>();

const FALLBACK_PALETTES: Omit<AmbientPalette, 'isFallback' | 'sourceUrl'>[] = [
  {
    primary: { r: 84, g: 230, b: 138 }, // #54E68A emerald
    secondary: { r: 29, g: 78, b: 216 }, // deep cobalt
    accent: { r: 183, g: 255, b: 60 }, // #B7FF3C lime
    surfaceTint: { r: 14, g: 32, b: 28 },
  },
  {
    primary: { r: 56, g: 189, b: 248 }, // sky
    secondary: { r: 99, g: 102, b: 241 }, // indigo
    accent: { r: 163, g: 230, b: 53 }, // crisp lime
    surfaceTint: { r: 14, g: 24, b: 42 },
  },
  {
    primary: { r: 245, g: 158, b: 11 }, // warm amber
    secondary: { r: 190, g: 24, b: 93 }, // muted rose
    accent: { r: 253, g: 224, b: 71 },
    surfaceTint: { r: 34, g: 20, b: 16 },
  },
  {
    primary: { r: 45, g: 212, b: 191 }, // teal
    secondary: { r: 14, g: 116, b: 144 }, // cyan-slate
    accent: { r: 183, g: 255, b: 60 },
    surfaceTint: { r: 12, g: 30, b: 34 },
  },
];

export const DEFAULT_FALLBACK_PALETTE: AmbientPalette = {
  ...FALLBACK_PALETTES[0],
  isFallback: true,
};

/**
 * Validates artwork URLs so untrusted scripts or private-network hosts cannot be loaded
 * into DOM <img> or offscreen <canvas> elements.
 */
export function isSafeArtworkUrl(raw?: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;

  // Allow relative local paths (e.g. /src/assets/...)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    // Block HTTP except localhost/127.0.0.1 dev servers
    if (parsed.protocol === 'http:' && host !== 'localhost' && host !== '127.0.0.1') {
      return false;
    }
    // Block metadata/private network IPs from external hosts
    if (
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function hexToRgb(hex: string): RGBColor {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return { r: 84, g: 230, b: 138 };
  }
  const n = Number.parseInt(full, 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

export function rgbToCss(c: RGBColor, alpha = 1): string {
  const r = Math.max(0, Math.min(255, Math.round(c.r)));
  const g = Math.max(0, Math.min(255, Math.round(c.g)));
  const b = Math.max(0, Math.min(255, Math.round(c.b)));
  if (alpha >= 0.999) return `rgb(${r}, ${g}, ${b})`;
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

export function rgbToTriple(c: RGBColor): string {
  return `${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}`;
}

export function lerpColor(a: RGBColor, b: RGBColor, t: number): RGBColor {
  const clamped = Math.max(0, Math.min(1, t));
  return {
    r: a.r + (b.r - a.r) * clamped,
    g: a.g + (b.g - a.g) * clamped,
    b: a.b + (b.b - a.b) * clamped,
  };
}

export function lerpPalette(a: AmbientPalette, b: AmbientPalette, t: number): AmbientPalette {
  return {
    primary: lerpColor(a.primary, b.primary, t),
    secondary: lerpColor(a.secondary, b.secondary, t),
    accent: lerpColor(a.accent, b.accent, t),
    surfaceTint: lerpColor(a.surfaceTint, b.surfaceTint, t),
    isFallback: b.isFallback,
    sourceUrl: b.sourceUrl,
  };
}

function rgbToHsl(c: RGBColor): [number, number, number] {
  const r = c.r / 255;
  const g = c.g / 255;
  const b = c.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): RGBColor {
  const hue = ((h % 1) + 1) % 1;
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return {
    r: Math.round(hue2rgb(hue + 1 / 3) * 255),
    g: Math.round(hue2rgb(hue) * 255),
    b: Math.round(hue2rgb(hue - 1 / 3) * 255),
  };
}

function colorDistance(a: RGBColor, b: RGBColor): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function refineForAmbient(color: RGBColor, minL = 0.36, maxL = 0.64): RGBColor {
  const [h, s, l] = rgbToHsl(color);
  // Keep saturation smooth (avoid garish neon) and luminance pleasant
  const nextS = s < 0.08 ? s : Math.min(0.76, Math.max(0.32, s));
  const nextL = Math.min(maxL, Math.max(minL, l));
  return hslToRgb(h, nextS, nextL);
}

/**
 * Generates a cohesive multi-layer palette from a single user-selected manual hex color.
 */
export function generateManualPalette(hexColor: string): AmbientPalette {
  const base = hexToRgb(hexColor);
  const [h, s, l] = rgbToHsl(base);
  const primary = refineForAmbient(base, 0.38, 0.62);
  const secondary = hslToRgb((h + 0.14) % 1, Math.min(0.7, Math.max(0.28, s * 0.85)), Math.max(0.24, l * 0.65));
  const accent = hslToRgb((h + 0.88) % 1, Math.min(0.82, Math.max(0.45, s)), 0.62);
  const surfaceTint = hslToRgb(h, Math.min(0.45, s * 0.6), 0.12);

  return {
    primary,
    secondary,
    accent,
    surfaceTint,
    isFallback: false,
  };
}

/**
 * Generates a deterministic harmonious fallback palette when artwork is missing or CORS-blocked.
 */
export function buildFallbackPalette(seedText?: string): AmbientPalette {
  if (!seedText) return DEFAULT_FALLBACK_PALETTE;
  let hash = 0;
  for (let i = 0; i < seedText.length; i += 1) {
    hash = (hash * 31 + seedText.charCodeAt(i)) | 0;
  }
  const chosen = FALLBACK_PALETTES[Math.abs(hash) % FALLBACK_PALETTES.length];
  return {
    ...chosen,
    isFallback: true,
  };
}

/**
 * Quantizes raw RGBA ImageData pixels into dominant, complementary secondary,
 * accent, and deep ambient surface colors.
 */
export function extractDominantColorsFromPixels(
  data: Uint8ClampedArray | number[]
): Omit<AmbientPalette, 'isFallback' | 'sourceUrl'> | null {
  const buckets = new Map<string, { count: number; weight: number; r: number; g: number; b: number }>();

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] ?? 255;
    if (a < 140) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const lum = (max + min) / 510;
    const sat = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255) || 1);

    // Down-weight pure black / pure white pixels unless artwork is grayscale
    if (lum < 0.06 || lum > 0.94) continue;

    const qr = Math.round(r / 24) * 24;
    const qg = Math.round(g / 24) * 24;
    const qb = Math.round(b / 24) * 24;
    const key = `${qr},${qg},${qb}`;

    const pixelWeight = 1 + sat * 2.2;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.weight += pixelWeight;
      existing.r += r;
      existing.g += g;
      existing.b += b;
    } else {
      buckets.set(key, { count: 1, weight: pixelWeight, r, g, b });
    }
  }

  if (buckets.size === 0) return null;

  const sorted = Array.from(buckets.values())
    .map((entry) => ({
      color: {
        r: Math.round(entry.r / entry.count),
        g: Math.round(entry.g / entry.count),
        b: Math.round(entry.b / entry.count),
      },
      score: entry.weight,
    }))
    .sort((a, b) => b.score - a.score);

  const primaryRaw = sorted[0].color;
  const primary = refineForAmbient(primaryRaw, 0.36, 0.62);

  // Find a sufficiently distinct secondary hue
  const secondaryCandidate =
    sorted.find((item) => colorDistance(item.color, primaryRaw) > 65)?.color ??
    (() => {
      const [h, s, l] = rgbToHsl(primary);
      return hslToRgb((h + 0.16) % 1, s, Math.max(0.24, l * 0.72));
    })();
  const secondary = refineForAmbient(secondaryCandidate, 0.26, 0.54);

  // Accent hue (either 3rd distinct bucket or subtle shift)
  const accentCandidate =
    sorted.find(
      (item) =>
        colorDistance(item.color, primaryRaw) > 80 &&
        colorDistance(item.color, secondaryCandidate) > 60
    )?.color ??
    (() => {
      const [h, s] = rgbToHsl(primary);
      return hslToRgb((h + 0.5) % 1, Math.min(0.75, Math.max(0.4, s)), 0.58);
    })();
  const accent = refineForAmbient(accentCandidate, 0.45, 0.68);

  const [ph, ps] = rgbToHsl(primary);
  const surfaceTint = hslToRgb(ph, Math.min(0.42, ps * 0.55), 0.11);

  return { primary, secondary, accent, surfaceTint };
}

function storeCachedPalette(url: string, palette: AmbientPalette): void {
  if (paletteCache.size >= PALETTE_CACHE_LIMIT) {
    const oldestKey = paletteCache.keys().next().value;
    if (oldestKey) paletteCache.delete(oldestKey);
  }
  paletteCache.set(url, palette);
}

/**
 * Safely loads validated artwork URL with CORS anonymous mode and samples dominant palette.
 * Gracefully falls back when image loading fails or CORS denies pixel access.
 */
export async function extractPaletteFromArtworkUrl(
  artworkUrl?: string,
  fallbackSeed?: string
): Promise<AmbientPalette> {
  if (!artworkUrl || !isSafeArtworkUrl(artworkUrl)) {
    return buildFallbackPalette(fallbackSeed);
  }

  const cached = paletteCache.get(artworkUrl);
  if (cached) return cached;

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return buildFallbackPalette(fallbackSeed);
  }

  return new Promise<AmbientPalette>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    let settled = false;

    const finish = (palette: AmbientPalette) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(palette);
    };

    const timer = window.setTimeout(() => {
      finish(buildFallbackPalette(fallbackSeed));
    }, 4500);

    img.onload = () => {
      try {
        const size = 32;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          finish(buildFallbackPalette(fallbackSeed));
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const imageData = ctx.getImageData(0, 0, size, size).data;
        const extracted = extractDominantColorsFromPixels(imageData);
        if (!extracted) {
          finish(buildFallbackPalette(fallbackSeed));
          return;
        }
        const palette: AmbientPalette = {
          ...extracted,
          isFallback: false,
          sourceUrl: artworkUrl,
        };
        storeCachedPalette(artworkUrl, palette);
        finish(palette);
      } catch {
        // SecurityError from CORS-tainted canvas or decode issue -> graceful fallback
        finish(buildFallbackPalette(fallbackSeed));
      }
    };

    img.onerror = () => {
      finish(buildFallbackPalette(fallbackSeed));
    };

    img.src = artworkUrl;
  });
}
