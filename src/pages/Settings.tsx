import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Database, ExternalLink, Mic2, Monitor, Moon, Sun, Trash2, Volume2, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AmbientLightSettings } from '../components/ambient/AmbientLightSettings';
import {
  clearAllUserPlaylists,
  clearBrowserMetadataCache,
  clearListeningHistory,
  clearSearchHistory,
} from '../database/repositories/libraryRepository';
import {
  clearServerMetadataCache,
  fetchLyricsProviders,
  fetchProviderStatuses,
} from '../services/music/musicApi';
import { usePlayer } from '../services/player/PlayerContext';
import type { RepeatMode, ThemePreference } from '../types/music';

export function Settings() {
  const { preferences, updatePreferences, resetAllLiked } = usePlayer();
  const [notice, setNotice] = useState<string | null>(null);
  const location = useLocation();

  useEffect(() => {
    if (location.hash === '#ambient-light') {
      const target = document.getElementById('ambient-light');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [location.hash]);

  const { data: providerData, isLoading: loadingProviders } = useQuery({
    queryKey: ['provider-statuses'],
    queryFn: ({ signal }) => fetchProviderStatuses(signal),
    staleTime: 60 * 1000,
  });

  const { data: lyricsProvidersData, isLoading: loadingLyricsProviders } = useQuery({
    queryKey: ['lyrics-provider-statuses'],
    queryFn: ({ signal }) => fetchLyricsProviders(signal),
    staleTime: 60 * 1000,
  });

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handleClearCaches = async () => {
    await Promise.all([clearBrowserMetadataCache(), clearServerMetadataCache()]);
    showNotice('Cleared browser and server SQLite metadata caches.');
  };

  const handleClearSearch = async () => {
    await clearSearchHistory();
    showNotice('Cleared recent search queries.');
  };

  const handleClearHistory = async () => {
    await clearListeningHistory();
    showNotice('Cleared local listening history.');
  };

  const handleClearPlaylists = async () => {
    await clearAllUserPlaylists();
    showNotice('Removed all custom local playlists.');
  };

  const handleClearLikes = async () => {
    await resetAllLiked();
    showNotice('Cleared all liked songs.');
  };

  const themeOptions: { value: ThemePreference; label: string; icon: typeof Moon }[] = [
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div className="space-y-8 pb-12 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
          Settings
        </h1>
        <p className="text-sm text-zinc-500 dark:text-[#A4A9B0] mt-1">
          Configure appearance, playback defaults, local IndexedDB storage, and inspect music sources.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[#54E68A]/40 bg-[#54E68A]/10 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-[#54E68A]"
        >
          {notice}
        </div>
      )}

      {/* Appearance */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-6 space-y-4">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
          Appearance
        </h2>
        <div className="grid grid-cols-3 gap-3 max-w-md">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const active = preferences.theme === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => updatePreferences({ theme: opt.value })}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#B7FF3C] bg-[#B7FF3C]/12 text-zinc-900 dark:text-[#B7FF3C]'
                    : 'border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] text-zinc-600 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                <Icon size={15} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Playback */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Volume2 size={17} className="text-[#54E68A]" />
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
            Playback Preferences
          </h2>
        </div>

        <div className="flex items-center justify-between gap-4 py-2 border-b border-zinc-200 dark:border-[#282E33]">
          <div>
            <p className="text-sm font-medium text-zinc-900 dark:text-white">Autoplay next track</p>
            <p className="text-xs text-zinc-500 dark:text-[#A4A9B0]">
              Automatically advance through your queue when a song finishes.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.autoplay}
            onClick={() => updatePreferences({ autoplay: !preferences.autoplay })}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
              preferences.autoplay ? 'bg-[#B7FF3C]' : 'bg-zinc-300 dark:bg-[#282E33]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white dark:bg-[#080A0C] transition-transform ${
                preferences.autoplay ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 py-2 border-b border-zinc-200 dark:border-[#282E33]">
          <div>
            <p className="text-sm font-medium text-zinc-900 dark:text-white">Default Volume</p>
            <p className="text-xs text-zinc-500 dark:text-[#A4A9B0]">
              Initial player level ({Math.round(preferences.defaultVolume * 100)}%).
            </p>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={preferences.defaultVolume}
            aria-label="Default volume"
            onChange={(e) => updatePreferences({ defaultVolume: parseFloat(e.target.value) })}
            style={{
              background: `linear-gradient(to right, #B7FF3C ${preferences.defaultVolume * 100}%, rgba(164, 169, 176, 0.25) ${preferences.defaultVolume * 100}%)`,
            }}
            className="mx-range w-36 h-1.5 rounded-full"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 py-2 border-b border-zinc-200 dark:border-[#282E33]">
          <div>
            <p className="text-sm font-medium text-zinc-900 dark:text-white">Default Repeat Mode</p>
            <p className="text-xs text-zinc-500 dark:text-[#A4A9B0]">
              Choose how the queue behaves at the end of a tracklist.
            </p>
          </div>
          <div className="flex gap-2">
            {(['off', 'all', 'one'] as RepeatMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => updatePreferences({ repeat: mode })}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold capitalize ${
                  preferences.repeat === mode
                    ? 'border-[#B7FF3C] bg-[#B7FF3C]/12 text-zinc-900 dark:text-[#B7FF3C]'
                    : 'border-zinc-200 dark:border-[#282E33] text-zinc-600 dark:text-[#A4A9B0]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 pt-1">
          <div>
            <p className="text-sm font-medium text-zinc-900 dark:text-white">Shuffle by default</p>
            <p className="text-xs text-zinc-500 dark:text-[#A4A9B0]">
              Note: HTML5 single-element streaming plays tracks sequentially without overlapping audio crossfade.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.shuffle}
            onClick={() => updatePreferences({ shuffle: !preferences.shuffle })}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
              preferences.shuffle ? 'bg-[#B7FF3C]' : 'bg-zinc-300 dark:bg-[#282E33]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white dark:bg-[#080A0C] transition-transform ${
                preferences.shuffle ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Ambient Light System */}
      <AmbientLightSettings />

      {/* Storage & Cache */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Database size={17} className="text-[#54E68A]" />
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
            Local Data &amp; Caching
          </h2>
        </div>
        <p className="text-xs text-zinc-500 dark:text-[#A4A9B0]">
          Your liked songs, playlists, search history, and queue stay strictly in your browser&apos;s IndexedDB.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => void handleClearCaches()}
            className="flex items-center justify-between px-4 py-3 rounded-xl border border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] hover:bg-zinc-100 dark:hover:bg-[#1B2025] text-xs font-semibold text-zinc-800 dark:text-white"
          >
            <span>Clear Metadata Caches</span>
            <Trash2 size={14} className="text-zinc-400" />
          </button>
          <button
            type="button"
            onClick={() => void handleClearSearch()}
            className="flex items-center justify-between px-4 py-3 rounded-xl border border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] hover:bg-zinc-100 dark:hover:bg-[#1B2025] text-xs font-semibold text-zinc-800 dark:text-white"
          >
            <span>Clear Search History</span>
            <Trash2 size={14} className="text-zinc-400" />
          </button>
          <button
            type="button"
            onClick={() => void handleClearHistory()}
            className="flex items-center justify-between px-4 py-3 rounded-xl border border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] hover:bg-zinc-100 dark:hover:bg-[#1B2025] text-xs font-semibold text-zinc-800 dark:text-white"
          >
            <span>Clear Listening History</span>
            <Trash2 size={14} className="text-zinc-400" />
          </button>
          <button
            type="button"
            onClick={() => void handleClearPlaylists()}
            className="flex items-center justify-between px-4 py-3 rounded-xl border border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] hover:bg-zinc-100 dark:hover:bg-[#1B2025] text-xs font-semibold text-zinc-800 dark:text-white"
          >
            <span>Delete All Custom Playlists</span>
            <Trash2 size={14} className="text-red-400" />
          </button>
          <button
            type="button"
            onClick={() => void handleClearLikes()}
            className="flex items-center justify-between px-4 py-3 rounded-xl border border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] hover:bg-zinc-100 dark:hover:bg-[#1B2025] text-xs font-semibold text-zinc-800 dark:text-white sm:col-span-2"
          >
            <span>Reset All Liked Songs</span>
            <Trash2 size={14} className="text-red-400" />
          </button>
        </div>
      </section>

      {/* Music Sources Status */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-6 space-y-4">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
          Configured Music Sources
        </h2>
        <p className="text-xs text-zinc-500 dark:text-[#A4A9B0]">
          Live status reported by the backend MusicService adapter layer. Optional API keys stay server-side only.
        </p>

        {loadingProviders ? (
          <div className="h-32 rounded-xl bg-zinc-100 dark:bg-[#101316] animate-pulse" />
        ) : (
          <div className="space-y-3">
            {(providerData?.providers ?? []).map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {p.available ? (
                      <CheckCircle2 size={15} className="text-[#54E68A] shrink-0" />
                    ) : (
                      <XCircle size={15} className="text-zinc-400 shrink-0" />
                    )}
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                      {p.name}
                    </span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                        p.available
                          ? 'bg-[#54E68A]/15 text-[#54E68A]'
                          : 'bg-zinc-200 dark:bg-[#1B2025] text-zinc-500 dark:text-[#A4A9B0]'
                      }`}
                    >
                      {p.statusLabel}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-[#A4A9B0]">{p.limitations}</p>
                  <p className="text-[11px] text-zinc-500 dark:text-[#A4A9B0]/80">
                    Capabilities: {p.capabilities.join(' · ')}
                  </p>
                </div>

                <a
                  href={p.docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#54E68A] hover:underline shrink-0"
                >
                  <span>Docs</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Lyrics Engine Providers */}
      <section className="rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Mic2 size={17} className="text-[#B7FF3C]" />
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
            Lyrics Engine Providers
          </h2>
        </div>
        <p className="text-xs text-zinc-500 dark:text-[#A4A9B0]">
          Multi-provider synchronized lyrics pipeline with strict track matching and SQLite caching.
        </p>

        {loadingLyricsProviders ? (
          <div className="h-32 rounded-xl bg-zinc-100 dark:bg-[#101316] animate-pulse" />
        ) : (
          <div className="space-y-3">
            {(lyricsProvidersData?.providers ?? []).map((lp) => (
              <div
                key={lp.id}
                className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {lp.enabled ? (
                      <CheckCircle2 size={15} className="text-[#54E68A] shrink-0" />
                    ) : (
                      <XCircle size={15} className="text-zinc-400 shrink-0" />
                    )}
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                      {lp.name}
                    </span>
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                        lp.enabled
                          ? 'bg-[#54E68A]/15 text-[#54E68A]'
                          : 'bg-zinc-200 dark:bg-[#1B2025] text-zinc-500 dark:text-[#A4A9B0]'
                      }`}
                    >
                      {lp.statusLabel}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-[#A4A9B0]">{lp.limitations}</p>
                  <p className="text-[11px] text-zinc-500 dark:text-[#A4A9B0]/80">
                    Formats: {lp.formats.join(', ')} · Word Sync: {lp.supportsWordSync ? 'Yes' : 'No'}
                    {lp.avgLatencyMs !== null ? ` · Avg ${lp.avgLatencyMs}ms` : ''}
                  </p>
                </div>

                <a
                  href={lp.docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#54E68A] hover:underline shrink-0"
                >
                  <span>Docs</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
