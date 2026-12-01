import {
  Activity,
  BatteryCharging,
  Film,
  Gauge,
  Image as ImageIcon,
  Minimize,
  Palette,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useAmbientLight } from '../../services/ambient/AmbientLightProvider';
import { rgbToCss } from '../../services/ambient/artworkPalette';
import type { AmbientMode, AmbientPerformanceLevel } from '../../types/ambient';

const MODES: {
  id: AmbientMode;
  label: string;
  description: string;
  icon: typeof Sparkles;
}[] = [
  {
    id: 'artwork',
    label: 'Artwork Ambient',
    description: 'Extracts dominant & complementary colors from album art with soft crossfades.',
    icon: ImageIcon,
  },
  {
    id: 'reactive',
    label: 'Audio Reactive',
    description: 'Uses Web Audio FFT bands (bass, mid, treble) to pulse glow and subtle drift.',
    icon: Activity,
  },
  {
    id: 'minimal',
    label: 'Minimal Ambient',
    description: 'Single calm color glow with almost zero movement and minimal CPU overhead.',
    icon: Minimize,
  },
  {
    id: 'cinematic',
    label: 'Cinematic Ambient',
    description: 'Full-screen multi-layer blurred artwork, edge lighting, and optional reactivity.',
    icon: Film,
  },
];

const PRESETS: {
  id: AmbientPerformanceLevel;
  label: string;
  detail: string;
  icon: typeof Zap;
}[] = [
  { id: 'high', label: 'High', detail: '~60 FPS + particles', icon: Zap },
  { id: 'balanced', label: 'Balanced', detail: '~30 FPS optimized', icon: Gauge },
  { id: 'battery-saver', label: 'Battery Saver', detail: 'Static glow, no loop', icon: BatteryCharging },
];

const MANUAL_SWATCHES = ['#54E68A', '#B7FF3C', '#38BDF8', '#818CF8', '#F59E0B', '#FB7185'];

export function AmbientLightSettings() {
  const {
    settings,
    palette,
    reducedMotion,
    analysisStatus,
    updateAmbientSettings,
    resetAmbientSettings,
  } = useAmbientLight();

  const paletteSourceLabel = !settings.autoArtworkColors
    ? 'Manual Color'
    : palette.isFallback
    ? 'Harmonized Fallback'
    : 'Extracted from Track Art';

  return (
    <section
      id="ambient-light"
      className="rounded-2xl border border-zinc-200 dark:border-[#282E33] bg-white dark:bg-[#15191D] p-6 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles size={17} className="text-[#B7FF3C]" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
              Ambient Light System
            </h2>
          </div>
          <p className="text-xs text-zinc-500 dark:text-[#A4A9B0]">
            Adaptive artwork lighting, Web Audio reactive glow, and cinematic fullscreen atmosphere.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={resetAmbientSettings}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-[#282E33] text-xs font-medium text-zinc-600 dark:text-[#A4A9B0] hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <RotateCcw size={13} />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            aria-label="Enable Ambient Light"
            onClick={() => updateAmbientSettings({ enabled: !settings.enabled })}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
              settings.enabled ? 'bg-[#B7FF3C]' : 'bg-zinc-300 dark:bg-[#282E33]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white dark:bg-[#080A0C] transition-transform ${
                settings.enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Live Extracted Palette Preview */}
      <div className="rounded-xl border border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex -space-x-1.5">
            {[palette.primary, palette.secondary, palette.accent, palette.surfaceTint].map(
              (swatch, i) => (
                <span
                  key={i}
                  className="w-7 h-7 rounded-full border-2 border-white dark:border-[#101316] shadow-sm"
                  style={{ backgroundColor: rgbToCss(swatch) }}
                />
              )
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-zinc-900 dark:text-white">
              Active Ambient Palette ({paletteSourceLabel})
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-[#A4A9B0]">
              Analyser status: <span className="capitalize">{analysisStatus.replace('-', ' ')}</span>
              {reducedMotion ? ' · OS Reduced Motion Active' : ''}
            </p>
          </div>
        </div>

        <div
          className="h-9 w-28 rounded-lg border border-white/15 shrink-0"
          style={{
            background: `radial-gradient(circle at 25% 45%, ${rgbToCss(palette.primary)} 0%, transparent 65%), radial-gradient(circle at 80% 55%, ${rgbToCss(palette.secondary)} 0%, #080A0C 95%)`,
          }}
        />
      </div>

      <div className={!settings.enabled ? 'opacity-50 pointer-events-none space-y-6' : 'space-y-6'}>
        {/* Mode Selector */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#A4A9B0]">
            Ambient Mode
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MODES.map((m) => {
              const Icon = m.icon;
              const active = settings.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => updateAmbientSettings({ mode: m.id })}
                  className={`text-left p-3.5 rounded-xl border transition-colors ${
                    active
                      ? 'border-[#B7FF3C] bg-[#B7FF3C]/10'
                      : 'border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] hover:bg-zinc-100 dark:hover:bg-[#1B2025]'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Icon
                      size={15}
                      className={active ? 'text-[#B7FF3C]' : 'text-zinc-500 dark:text-[#A4A9B0]'}
                    />
                    <span className="text-xs font-semibold text-zinc-900 dark:text-white">
                      {m.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-[#A4A9B0] leading-relaxed">
                    {m.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Performance Preset */}
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-[#A4A9B0]">
            Performance Preset
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {PRESETS.map((p) => {
              const Icon = p.icon;
              const active = settings.performance === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => updateAmbientSettings({ performance: p.id })}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-[#54E68A] bg-[#54E68A]/10 text-zinc-900 dark:text-white'
                      : 'border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] text-zinc-600 dark:text-[#A4A9B0]'
                  }`}
                >
                  <Icon size={15} className={active ? 'text-[#54E68A]' : 'shrink-0'} />
                  <div>
                    <div className="text-xs font-semibold">{p.label}</div>
                    <div className="text-[10px] opacity-80">{p.detail}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Visual Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-zinc-900 dark:text-white">Intensity</span>
              <span className="font-mono tabular-nums text-zinc-500 dark:text-[#A4A9B0]">
                {Math.round(settings.intensity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.intensity}
              aria-label="Ambient intensity"
              onChange={(e) =>
                updateAmbientSettings({ intensity: Number.parseFloat(e.target.value) })
              }
              style={{
                background: `linear-gradient(to right, #B7FF3C ${settings.intensity * 100}%, rgba(164, 169, 176, 0.25) ${settings.intensity * 100}%)`,
              }}
              className="mx-range w-full h-1.5 rounded-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-zinc-900 dark:text-white">Brightness</span>
              <span className="font-mono tabular-nums text-zinc-500 dark:text-[#A4A9B0]">
                {Math.round(settings.brightness * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={1.4}
              step={0.05}
              value={settings.brightness}
              aria-label="Ambient brightness"
              onChange={(e) =>
                updateAmbientSettings({ brightness: Number.parseFloat(e.target.value) })
              }
              style={{
                background: `linear-gradient(to right, #B7FF3C ${((settings.brightness - 0.4) / 1.0) * 100}%, rgba(164, 169, 176, 0.25) ${((settings.brightness - 0.4) / 1.0) * 100}%)`,
              }}
              className="mx-range w-full h-1.5 rounded-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-zinc-900 dark:text-white">Blur Radius</span>
              <span className="font-mono tabular-nums text-zinc-500 dark:text-[#A4A9B0]">
                {settings.blur}px
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={120}
              step={4}
              value={settings.blur}
              aria-label="Ambient blur radius"
              onChange={(e) =>
                updateAmbientSettings({ blur: Number.parseInt(e.target.value, 10) })
              }
              style={{
                background: `linear-gradient(to right, #B7FF3C ${((settings.blur - 20) / 100) * 100}%, rgba(164, 169, 176, 0.25) ${((settings.blur - 20) / 100) * 100}%)`,
              }}
              className="mx-range w-full h-1.5 rounded-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-zinc-900 dark:text-white">Animation Speed</span>
              <span className="font-mono tabular-nums text-zinc-500 dark:text-[#A4A9B0]">
                {settings.animationSpeed.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.25}
              max={2}
              step={0.05}
              value={settings.animationSpeed}
              aria-label="Ambient animation speed"
              onChange={(e) =>
                updateAmbientSettings({ animationSpeed: Number.parseFloat(e.target.value) })
              }
              style={{
                background: `linear-gradient(to right, #B7FF3C ${((settings.animationSpeed - 0.25) / 1.75) * 100}%, rgba(164, 169, 176, 0.25) ${((settings.animationSpeed - 0.25) / 1.75) * 100}%)`,
              }}
              className="mx-range w-full h-1.5 rounded-full"
            />
          </div>
        </div>

        {/* Audio Reactivity & Sensitivity */}
        <div className="border-t border-zinc-200 dark:border-[#282E33] pt-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-white">
                Audio Reactivity (Web Audio Analyser)
              </p>
              <p className="text-xs text-zinc-500 dark:text-[#A4A9B0]">
                React to live bass, midrange, and treble energy in Reactive &amp; Cinematic modes.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.audioReactive}
              aria-label="Toggle audio reactivity"
              onClick={() => updateAmbientSettings({ audioReactive: !settings.audioReactive })}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                settings.audioReactive ? 'bg-[#54E68A]' : 'bg-zinc-300 dark:bg-[#282E33]'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white dark:bg-[#080A0C] transition-transform ${
                  settings.audioReactive ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div
            className={`grid grid-cols-1 sm:grid-cols-3 gap-4 ${
              !settings.audioReactive ? 'opacity-45 pointer-events-none' : ''
            }`}
          >
            {[
              { key: 'bassSensitivity' as const, label: 'Bass Sensitivity', val: settings.bassSensitivity },
              { key: 'midSensitivity' as const, label: 'Mid Sensitivity', val: settings.midSensitivity },
              { key: 'trebleSensitivity' as const, label: 'Treble Sensitivity', val: settings.trebleSensitivity },
            ].map((band) => (
              <div key={band.key} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-zinc-900 dark:text-white">{band.label}</span>
                  <span className="font-mono tabular-nums text-zinc-500 dark:text-[#A4A9B0]">
                    {band.val.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={band.val}
                  aria-label={band.label}
                  onChange={(e) =>
                    updateAmbientSettings({ [band.key]: Number.parseFloat(e.target.value) })
                  }
                  style={{
                    background: `linear-gradient(to right, #54E68A ${(band.val / 2) * 100}%, rgba(164, 169, 176, 0.25) ${(band.val / 2) * 100}%)`,
                  }}
                  className="mx-range w-full h-1.5 rounded-full"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Color Source & Optional Particles */}
        <div className="border-t border-zinc-200 dark:border-[#282E33] pt-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-white">
                Automatic Artwork Colors
              </p>
              <p className="text-xs text-zinc-500 dark:text-[#A4A9B0]">
                Sample dominant colors from track artwork. Disable to lock a custom manual color.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoArtworkColors}
              aria-label="Automatic artwork colors"
              onClick={() =>
                updateAmbientSettings({ autoArtworkColors: !settings.autoArtworkColors })
              }
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                settings.autoArtworkColors ? 'bg-[#B7FF3C]' : 'bg-zinc-300 dark:bg-[#282E33]'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white dark:bg-[#080A0C] transition-transform ${
                  settings.autoArtworkColors ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 dark:border-[#282E33] bg-zinc-50 dark:bg-[#101316] p-3.5">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-900 dark:text-white">
              <Palette size={15} className="text-[#54E68A]" />
              <span>Manual Ambient Color</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {MANUAL_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Select manual color ${hex}`}
                  onClick={() =>
                    updateAmbientSettings({ manualColor: hex, autoArtworkColors: false })
                  }
                  className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${
                    !settings.autoArtworkColors &&
                    settings.manualColor.toLowerCase() === hex.toLowerCase()
                      ? 'border-white ring-2 ring-[#B7FF3C]'
                      : 'border-white/20'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                aria-label="Custom ambient color picker"
                value={settings.manualColor}
                onChange={(e) =>
                  updateAmbientSettings({
                    manualColor: e.target.value,
                    autoArtworkColors: false,
                  })
                }
                className="w-8 h-7 rounded cursor-pointer bg-transparent border-0"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-white">
                Subtle Ambient Particles
              </p>
              <p className="text-xs text-zinc-500 dark:text-[#A4A9B0]">
                Optional low-density light motes in Cinematic fullscreen when Performance is set to High (disabled by default).
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.particlesEnabled}
              aria-label="Toggle subtle ambient particles"
              onClick={() =>
                updateAmbientSettings({ particlesEnabled: !settings.particlesEnabled })
              }
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                settings.particlesEnabled ? 'bg-[#B7FF3C]' : 'bg-zinc-300 dark:bg-[#282E33]'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white dark:bg-[#080A0C] transition-transform ${
                  settings.particlesEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
