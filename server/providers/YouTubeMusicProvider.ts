import type { ProviderStatus, Track } from '../../src/types/music';

/**
 * Isolated Unofficial InnerTube / YouTube Music Adapter.
 *
 * Per architecture and legal/stability guidelines:
 * - InnerTube is an unofficial internal client interface, NOT an officially supported public API.
 * - Disabled by default (ENABLE_UNOFFICIAL_INNERTUBE=true required to opt in).
 * - Never bypasses authentication, DRM, subscriptions, or access restrictions.
 * - Clearly reports disabled/unsupported status when not enabled.
 */
export function getYouTubeMusicStatus(): ProviderStatus {
  const enabled = process.env.ENABLE_UNOFFICIAL_INNERTUBE === 'true';
  return {
    id: 'youtube-music',
    name: 'YouTube Music (InnerTube Adapter)',
    available: false,
    configured: enabled,
    statusLabel: enabled ? 'Isolated / No Upstream Key' : 'Isolated & Disabled',
    capabilities: ['Catalog architecture placeholder (no DRM/auth bypass)'],
    limitations:
      'Unofficial InnerTube interface is isolated and disabled by default because it is not a stable public API and does not provide authorized redistributable audio streams.',
    docsUrl: 'https://github.com/yt-dlp/yt-dlp',
  };
}

export async function searchYouTubeMusicIsolated(_query: string): Promise<{
  supported: false;
  reason: string;
  tracks: Track[];
}> {
  return {
    supported: false,
    reason:
      'Unofficial InnerTube integration is isolated and disabled by default to preserve stability and respect platform access boundaries.',
    tracks: [],
  };
}
