import { Activity, Film, Image as ImageIcon, Minimize, Settings2, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAmbientLight } from '../../services/ambient/AmbientLightProvider';
import { rgbToCss } from '../../services/ambient/artworkPalette';
import type { AmbientMode } from '../../types/ambient';

const MODE_ITEMS: { id: AmbientMode; label: string; icon: typeof Sparkles }[] = [
  { id: 'artwork', label: 'Artwork', icon: ImageIcon },
  { id: 'reactive', label: 'Reactive', icon: Activity },
  { id: 'minimal', label: 'Minimal', icon: Minimize },
  { id: 'cinematic', label: 'Cinematic', icon: Film },
];

export function AmbientLightControls() {
  const { settings, palette, analysisStatus, updateAmbientSettings } = useAmbientLight();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activeLabel = settings.enabled
    ? MODE_ITEMS.find((m) => m.id === settings.mode)?.label ?? 'Ambient'
    : 'Off';

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Ambient light controls"
        title="Ambient Light Controls"
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
          settings.enabled
            ? 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
            : 'bg-white/5 hover:bg-white/10 border-white/10 text-white/65'
        }`}
      >
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/30"
          style={{
            backgroundColor: settings.enabled ? rgbToCss(palette.primary) : 'transparent',
          }}
        />
        <Sparkles size={13} className={settings.enabled ? 'text-[#B7FF3C]' : 'text-white/50'} />
        <span className="hidden md:inline">{activeLabel}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 mt-2 w-72 rounded-2xl border border-white/15 bg-[#101316]/95 backdrop-blur-2xl p-4 shadow-2xl z-40 space-y-3.5 text-white"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={14} className="text-[#B7FF3C]" />
                <span className="text-xs font-semibold">Ambient Light</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.enabled}
                aria-label="Toggle ambient light"
                onClick={() => updateAmbientSettings({ enabled: !settings.enabled })}
                className={`w-10 h-5 rounded-full p-0.5 transition-colors ${
                  settings.enabled ? 'bg-[#B7FF3C]' : 'bg-[#282E33]'
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-[#080A0C] transition-transform ${
                    settings.enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {MODE_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = settings.mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!settings.enabled}
                    onClick={() => updateAmbientSettings({ mode: item.id })}
                    className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors disabled:opacity-40 ${
                      active
                        ? 'border-[#B7FF3C] bg-[#B7FF3C]/15 text-[#B7FF3C]'
                        : 'border-white/10 bg-white/5 text-white/75 hover:text-white'
                    }`}
                  >
                    <Icon size={13} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-white/70">
                <span>Glow Intensity</span>
                <span className="font-mono tabular-nums">
                  {Math.round(settings.intensity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                disabled={!settings.enabled}
                value={settings.intensity}
                aria-label="Ambient intensity"
                onChange={(e) =>
                  updateAmbientSettings({ intensity: Number.parseFloat(e.target.value) })
                }
                style={{
                  background: `linear-gradient(to right, #B7FF3C ${settings.intensity * 100}%, rgba(255,255,255,0.2) ${settings.intensity * 100}%)`,
                }}
                className="mx-range w-full h-1 rounded-full"
              />
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-white/10">
              <div>
                <p className="text-xs font-medium text-white">Audio Reactive</p>
                <p className="text-[10px] text-white/55 capitalize">
                  Status: {analysisStatus.replace('-', ' ')}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                disabled={!settings.enabled}
                aria-checked={settings.audioReactive}
                aria-label="Toggle audio reactivity"
                onClick={() => updateAmbientSettings({ audioReactive: !settings.audioReactive })}
                className={`w-9 h-5 rounded-full p-0.5 transition-colors disabled:opacity-40 ${
                  settings.audioReactive ? 'bg-[#54E68A]' : 'bg-[#282E33]'
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-[#080A0C] transition-transform ${
                    settings.audioReactive ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <Link
              to="/settings#ambient-light"
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-white/8 hover:bg-white/12 text-[11px] font-semibold text-white/90 transition-colors"
            >
              <Settings2 size={12} />
              <span>All Ambient Settings</span>
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
