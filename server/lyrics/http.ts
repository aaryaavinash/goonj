import net from 'net';
import type { LyricsProviderId } from '../../src/types/lyrics';

const STATIC_ALLOWED_HOSTS = new Set<string>([
  'lrclib.net',
  'lyrics-api.boidu.dev',
  'lyrics.kugou.com',
  'krcs.kugou.com',
  'api.genius.com',
]);

export function isPrivateOrLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::1'
  ) {
    return true;
  }

  const ipType = net.isIP(host);
  if (ipType === 4) {
    const parts = host.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
  } else if (ipType === 6) {
    if (host === '::1' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) {
      return true;
    }
  }

  return false;
}

export function validateOptionalHttpsEndpoint(rawUrl?: string): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (isPrivateOrLocalHost(parsed.hostname)) return null;
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function assertSafeLyricsUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error(`Blocked non-HTTPS lyrics URL: ${parsed.protocol}`);
  }
  if (isPrivateOrLocalHost(parsed.hostname)) {
    throw new Error(`Blocked private or loopback host: ${parsed.hostname}`);
  }

  const configuredHosts = [
    process.env.YOULYPLUS_API_URL,
    process.env.LIRIQUO_API_URL,
    process.env.PAXSENIX_API_URL,
  ]
    .map((u) => validateOptionalHttpsEndpoint(u))
    .filter((u): u is string => Boolean(u))
    .map((u) => new URL(u).hostname.toLowerCase());

  const host = parsed.hostname.toLowerCase();
  if (!STATIC_ALLOWED_HOSTS.has(host) && !configuredHosts.includes(host)) {
    throw new Error(`Host "${host}" is not on the lyrics provider allowlist`);
  }
  return parsed;
}

export class RateLimitError extends Error {
  public readonly retryAfterSec: number;
  constructor(provider: string, retryAfterSec: number) {
    super(`${provider} rate limited (retry after ${retryAfterSec}s)`);
    this.retryAfterSec = retryAfterSec;
  }
}

export interface ProviderRuntimeStats {
  successCount: number;
  failureCount: number;
  rateLimitedUntil: number | null;
  lastError: string | null;
  totalLatencyMs: number;
  samples: number;
}

class LyricsHealthTracker {
  private stats = new Map<LyricsProviderId, ProviderRuntimeStats>();

  private ensure(id: LyricsProviderId): ProviderRuntimeStats {
    let entry = this.stats.get(id);
    if (!entry) {
      entry = {
        successCount: 0,
        failureCount: 0,
        rateLimitedUntil: null,
        lastError: null,
        totalLatencyMs: 0,
        samples: 0,
      };
      this.stats.set(id, entry);
    }
    return entry;
  }

  public isRateLimited(id: LyricsProviderId): boolean {
    const entry = this.stats.get(id);
    if (!entry || !entry.rateLimitedUntil) return false;
    if (Date.now() >= entry.rateLimitedUntil) {
      entry.rateLimitedUntil = null;
      return false;
    }
    return true;
  }

  public recordSuccess(id: LyricsProviderId, latencyMs: number): void {
    const entry = this.ensure(id);
    entry.successCount += 1;
    entry.totalLatencyMs += latencyMs;
    entry.samples += 1;
    entry.lastError = null;
  }

  public recordFailure(id: LyricsProviderId, error: string, retryAfterSec?: number): void {
    const entry = this.ensure(id);
    entry.failureCount += 1;
    entry.lastError = error;
    if (retryAfterSec && retryAfterSec > 0) {
      entry.rateLimitedUntil = Date.now() + retryAfterSec * 1000;
    }
  }

  public getSnapshot(id: LyricsProviderId): {
    successCount: number;
    failureCount: number;
    rateLimitedUntil: number | null;
    lastError: string | null;
    avgLatencyMs: number | null;
  } {
    const entry = this.ensure(id);
    const activeLimit =
      entry.rateLimitedUntil && entry.rateLimitedUntil > Date.now()
        ? entry.rateLimitedUntil
        : null;
    return {
      successCount: entry.successCount,
      failureCount: entry.failureCount,
      rateLimitedUntil: activeLimit,
      lastError: entry.lastError,
      avgLatencyMs:
        entry.samples > 0 ? Math.round(entry.totalLatencyMs / entry.samples) : null,
    };
  }
}

export const lyricsHealth = new LyricsHealthTracker();

// Simple semaphore to cap concurrent outbound upstream requests
class ConcurrencySemaphore {
  private active = 0;
  private queue: (() => void)[] = [];
  constructor(private readonly maxConcurrent: number) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.active >= this.maxConcurrent) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.active += 1;
    try {
      return await fn();
    } finally {
      this.active -= 1;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

const upstreamSemaphore = new ConcurrencySemaphore(2);

function parseRetryAfterSeconds(header: string | null): number {
  if (!header) return 30;
  const numeric = Number(header);
  if (Number.isFinite(numeric) && numeric > 0) return Math.min(300, Math.ceil(numeric));
  const dateMs = Date.parse(header);
  if (Number.isFinite(dateMs)) {
    const diff = Math.ceil((dateMs - Date.now()) / 1000);
    if (diff > 0) return Math.min(300, diff);
  }
  return 30;
}

export async function safeFetchLyricsJson<T>(
  providerId: LyricsProviderId,
  url: string,
  init: RequestInit = {},
  options: { retries?: number; timeoutMs?: number } = {}
): Promise<T | null> {
  const safeUrl = assertSafeLyricsUrl(url);
  if (lyricsHealth.isRateLimited(providerId)) {
    throw new RateLimitError(providerId, 15);
  }

  const retries = options.retries ?? 1;
  const timeoutMs = options.timeoutMs ?? 7500;

  return upstreamSemaphore.run(async () => {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const started = Date.now();
      try {
        const res = await fetch(safeUrl.toString(), {
          ...init,
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            'User-Agent': 'MelodyX/1.0 (+https://melodyx.local)',
            ...(init.headers || {}),
          },
        });

        const latency = Date.now() - started;

        if (res.status === 404) {
          lyricsHealth.recordSuccess(providerId, latency);
          return null;
        }

        if (res.status === 429) {
          const retrySec = parseRetryAfterSeconds(res.headers.get('Retry-After'));
          const err = new RateLimitError(providerId, retrySec);
          lyricsHealth.recordFailure(providerId, err.message, retrySec);
          throw err;
        }

        if (res.status >= 500) {
          throw new Error(`${providerId} upstream HTTP ${res.status}`);
        }

        if (!res.ok) {
          throw new Error(`${providerId} HTTP ${res.status}`);
        }

        const data = (await res.json()) as T;
        lyricsHealth.recordSuccess(providerId, latency);
        return data;
      } catch (err) {
        lastErr = err;
        if (err instanceof RateLimitError) {
          throw err;
        }
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 250 * Math.pow(2, attempt)));
        }
      } finally {
        clearTimeout(timer);
      }
    }

    const msg = lastErr instanceof Error ? lastErr.message : 'Upstream fetch failed';
    lyricsHealth.recordFailure(providerId, msg);
    throw lastErr instanceof Error ? lastErr : new Error(msg);
  });
}
