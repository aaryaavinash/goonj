import { Activity, Database, Headphones, LockOpen, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { APP_CONFIG } from '../config/appConfig';

export function About() {
  return (
    <div className="space-y-8 pb-12 max-w-4xl">
      <div className="rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#B7FF3C]/15 border border-[#B7FF3C]/30 flex items-center justify-center text-[#54E68A]">
            <Activity size={20} strokeWidth={2.4} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
              About {APP_CONFIG.appName}
            </h1>
            <p className="text-sm text-zinc-500 dark:text-[#A4A9B0]">
              {APP_CONFIG.tagline} — {APP_CONFIG.subtitle}
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-zinc-600 dark:text-[#A4A9B0]">
          {APP_CONFIG.appName} is a 100% free, ad-free, open music streaming web application built
          without user accounts, paywalls, or artificial playback limits. Music discovery, full-track
          streaming, lyrics lookup, and library management run directly in your browser backed by a
          fast caching proxy server.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            to="/explore"
            className="px-5 py-2.5 rounded-full bg-[#B7FF3C] text-[#080A0C] text-xs font-semibold hover:brightness-95"
          >
            Explore Music
          </Link>
          <Link
            to="/settings"
            className="px-5 py-2.5 rounded-full border border-zinc-300 dark:border-[#282E33] text-xs font-semibold text-zinc-800 dark:text-white hover:bg-zinc-100 dark:hover:bg-[#1B2025]"
          >
            Inspect Provider Status
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-5 space-y-2">
          <LockOpen size={20} className="text-[#B7FF3C]" />
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            No Login, No Ads
          </h2>
          <p className="text-xs text-zinc-600 dark:text-[#A4A9B0] leading-relaxed">
            Start listening immediately without registering, tracking pixels, subscription tiers, or
            audio interruptions.
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-5 space-y-2">
          <Database size={20} className="text-[#54E68A]" />
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            Private Local Library
          </h2>
          <p className="text-xs text-zinc-600 dark:text-[#A4A9B0] leading-relaxed">
            Your liked songs, playlists, queue, search queries, and listening history are stored
            locally on your device via IndexedDB.
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-5 space-y-2">
          <ShieldCheck size={20} className="text-[#54E68A]" />
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            Honest Source Attribution
          </h2>
          <p className="text-xs text-zinc-600 dark:text-[#A4A9B0] leading-relaxed">
            Tracks clearly distinguish between full-length independent streams and 30-second catalog
            previews without fabricated charts or mock streams.
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Headphones size={18} className="text-[#B7FF3C]" />
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
            Supported Open Music Sources
          </h2>
        </div>

        <ul className="space-y-3 text-xs text-zinc-600 dark:text-[#A4A9B0] leading-relaxed">
          <li>
            <strong className="text-zinc-900 dark:text-white">Audius Public API:</strong> Provides
            full-length HTML5 audio streaming, trending charts, playlists, and artist profiles for
            independent creators.
          </li>
          <li>
            <strong className="text-zinc-900 dark:text-white">Apple iTunes Search API:</strong>{' '}
            Provides broad global catalog search, high-resolution album artwork, artist/album
            lookups, and official 30-second AAC previews.
          </li>
          <li>
            <strong className="text-zinc-900 dark:text-white">Jamendo API (Optional):</strong>{' '}
            Supports Creative Commons full-track catalog search when configured via server
            environment variable <code className="font-mono">JAMENDO_CLIENT_ID</code>.
          </li>
          <li>
            <strong className="text-zinc-900 dark:text-white">
              MusicBrainz &amp; Cover Art Archive:
            </strong>{' '}
            Provides encyclopedic artist and release metadata with SQLite caching and rate-limited
            queries.
          </li>
          <li>
            <strong className="text-zinc-900 dark:text-white">LRCLIB:</strong> Provides synced LRC
            and plain-text lyrics inside the full-screen player.
          </li>
        </ul>
      </section>
    </div>
  );
}
