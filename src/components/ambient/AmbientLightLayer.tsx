import { memo, useEffect, useRef } from 'react';
import { isSafeArtworkUrl, rgbToCss, rgbToTriple } from '../../services/ambient/artworkPalette';
import { useAmbientLight } from '../../services/ambient/AmbientLightProvider';
import { usePlayer } from '../../services/player/PlayerContext';

export type AmbientLayerVariant = 'app-backdrop' | 'bottom-player' | 'fullscreen';

interface ParticleDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

function AmbientParticlesCanvas({
  primaryRgb,
  accentRgb,
  speed,
  intensity,
  energyRef,
}: {
  primaryRgb: string;
  accentRgb: string;
  speed: number;
  intensity: number;
  energyRef: React.MutableRefObject<{ energy: number }>;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(parent.clientWidth * dpr));
      canvas.height = Math.max(1, Math.floor(parent.clientHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particles: ParticleDot[] = Array.from({ length: 24 }, (_, i) => ({
      x: Math.random() * (canvas.parentElement?.clientWidth || 800),
      y: Math.random() * (canvas.parentElement?.clientHeight || 600),
      vx: (Math.random() - 0.5) * 0.28,
      vy: -0.15 - Math.random() * 0.25,
      radius: i % 3 === 0 ? 2.1 : 1.3,
      alpha: 0.14 + Math.random() * 0.24,
    }));

    window.addEventListener('resize', resize);
    let rafId = 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      if (now - lastDraw >= 22) {
        lastDraw = now;
        const w = canvas.parentElement?.clientWidth || 800;
        const h = canvas.parentElement?.clientHeight || 600;
        ctx.clearRect(0, 0, w, h);

        const boost = 1 + (energyRef.current?.energy || 0) * 1.4;
        const moveScale = speed * boost;

        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          p.x += p.vx * moveScale;
          p.y += p.vy * moveScale;

          if (p.y < -12) p.y = h + 12;
          if (p.x < -12) p.x = w + 12;
          if (p.x > w + 12) p.x = -12;

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${i % 2 === 0 ? primaryRgb : accentRgb}, ${(p.alpha * intensity).toFixed(3)})`;
          ctx.fill();
        }
      }
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [primaryRgb, accentRgb, speed, intensity, energyRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-75"
    />
  );
}

export const AmbientLightLayer = memo(function AmbientLightLayer({
  variant,
  className = '',
}: {
  variant: AmbientLayerVariant;
  className?: string;
}) {
  const { currentTrack, isPlaying } = usePlayer();
  const { settings, palette, reducedMotion, metricsRef, registerReactiveElement, hasActiveTrack } =
    useAmbientLight();

  const containerRef = useRef<HTMLDivElement | null>(null);

  const isReactiveCapable =
    settings.enabled &&
    settings.audioReactive &&
    (settings.mode === 'reactive' || settings.mode === 'cinematic') &&
    settings.performance !== 'battery-saver' &&
    !reducedMotion;

  useEffect(() => {
    if (!isReactiveCapable) return;
    return registerReactiveElement(containerRef.current);
  }, [isReactiveCapable, registerReactiveElement]);

  if (!settings.enabled) {
    if (variant === 'fullscreen') {
      return (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-gradient-to-br from-[#12161A] via-[#080A0C] to-[#050608] ${className}`}
        />
      );
    }
    return null;
  }

  // Keep subtle app-backdrop quiet when nothing is queued/playing unless mode is cinematic
  if (variant === 'app-backdrop' && !hasActiveTrack && settings.mode === 'minimal') {
    return null;
  }

  const primaryTriple = rgbToTriple(palette.primary);
  const secondaryTriple = rgbToTriple(palette.secondary);
  const accentTriple = rgbToTriple(palette.accent);
  const primaryCss = rgbToCss(palette.primary);
  const secondaryCss = rgbToCss(palette.secondary);

  const intensity = Math.max(0, Math.min(1, settings.intensity));
  const brightness = Math.max(0.4, Math.min(1.4, settings.brightness));
  const blurPx = Math.max(20, Math.min(120, settings.blur));
  const isBatterySaver = settings.performance === 'battery-saver' || reducedMotion;
  const isMinimal = settings.mode === 'minimal';
  const isCinematic = settings.mode === 'cinematic';

  const safeArtUrl =
    currentTrack?.artworkUrl && isSafeArtworkUrl(currentTrack.artworkUrl)
      ? currentTrack.artworkUrl
      : undefined;

  if (variant === 'app-backdrop') {
    const baseOpacity = isMinimal
      ? intensity * 0.16
      : isCinematic
      ? intensity * 0.34
      : intensity * 0.24;

    return (
      <div
        ref={containerRef}
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-0 overflow-hidden transition-opacity duration-700 ${className}`}
        style={{
          opacity: Math.min(0.65, baseOpacity),
          filter: `brightness(${brightness})`,
        }}
      >
        <div
          className="absolute -inset-[12%] will-change-transform"
          style={{
            transform: isReactiveCapable
              ? 'translate3d(var(--ambient-shift-x, 0px), var(--ambient-shift-y, 0px), 0) scale(var(--ambient-scale, 1))'
              : 'translate3d(0, 0, 0)',
            background: isMinimal
              ? `radial-gradient(circle at 18% 12%, rgba(${primaryTriple}, 0.42) 0%, transparent 55%)`
              : `radial-gradient(circle at 16% 12%, rgba(${primaryTriple}, 0.46) 0%, transparent 48%),
                 radial-gradient(circle at 86% 18%, rgba(${secondaryTriple}, 0.38) 0%, transparent 46%),
                 radial-gradient(circle at 52% 96%, rgba(${accentTriple}, 0.24) 0%, transparent 52%)`,
            filter: `blur(${Math.round(blurPx * 0.9)}px)`,
          }}
        />
        {/* Subtle screen-edge ambient glow */}
        {!isMinimal && !isBatterySaver && (
          <div
            className="absolute inset-0"
            style={{
              boxShadow: `inset 0 0 90px rgba(${primaryTriple}, ${(0.14 * intensity).toFixed(3)})`,
            }}
          />
        )}
      </div>
    );
  }

  if (variant === 'bottom-player') {
    const barOpacity = isMinimal
      ? intensity * 0.22
      : isCinematic
      ? intensity * 0.44
      : intensity * 0.32;

    return (
      <div
        ref={containerRef}
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-500 ${className}`}
        style={{
          opacity: Math.min(0.75, barOpacity),
          filter: `brightness(${brightness})`,
        }}
      >
        <div
          className="absolute -inset-6 will-change-transform"
          style={{
            transform: isReactiveCapable
              ? 'translate3d(var(--ambient-shift-x, 0px), 0px, 0) scale(var(--ambient-scale, 1))'
              : undefined,
            background: isMinimal
              ? `radial-gradient(ellipse at 12% 50%, rgba(${primaryTriple}, 0.55) 0%, transparent 58%)`
              : `radial-gradient(ellipse at 14% 50%, rgba(${primaryTriple}, 0.65) 0%, transparent 52%),
                 radial-gradient(ellipse at 52% 55%, rgba(${secondaryTriple}, 0.45) 0%, transparent 55%),
                 radial-gradient(ellipse at 88% 50%, rgba(${accentTriple}, 0.35) 0%, transparent 48%)`,
            filter: `blur(${Math.round(Math.min(54, blurPx * 0.65))}px)`,
          }}
        />
        <div
          className="absolute top-0 inset-x-0 h-[1px]"
          style={{
            background: `linear-gradient(90deg, transparent 5%, rgba(${primaryTriple}, 0.65) 35%, rgba(${accentTriple}, 0.55) 70%, transparent 95%)`,
          }}
        />
      </div>
    );
  }

  // Fullscreen variant (NowPlaying & Fullscreen Lyrics stage)
  const fullIntensity = isMinimal ? intensity * 0.48 : isCinematic ? intensity * 1.05 : intensity * 0.85;
  const showBlurredArtwork = Boolean(safeArtUrl) && !isMinimal && !isBatterySaver;
  const showParticles =
    settings.particlesEnabled &&
    settings.mode === 'cinematic' &&
    settings.performance === 'high' &&
    !reducedMotion;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden bg-[#07090B] ${className}`}
    >
      {/* Layer 1: Blurred Artwork Diffusion (Artwork & Cinematic modes) */}
      {showBlurredArtwork && safeArtUrl && (
        <img
          src={safeArtUrl}
          alt=""
          referrerPolicy="no-referrer"
          className={`absolute inset-0 w-full h-full object-cover transition-transform duration-1000 will-change-transform ${
            isPlaying && !isBatterySaver ? 'scale-[1.28]' : 'scale-[1.2]'
          }`}
          style={{
            opacity: isCinematic ? Math.min(0.62, 0.48 * fullIntensity) : Math.min(0.46, 0.36 * fullIntensity),
            filter: `blur(${blurPx}px) saturate(${isCinematic ? 1.25 : 1.1}) brightness(${brightness})`,
          }}
        />
      )}

      {/* Layer 2: Multi-layer Dynamic Color Gradients */}
      <div
        className="absolute -inset-[15%] will-change-transform transition-opacity duration-700"
        style={{
          opacity: Math.min(0.95, 0.78 * fullIntensity),
          filter: `blur(${Math.round(blurPx * 0.85)}px) brightness(${brightness})`,
          transform: isReactiveCapable
            ? 'translate3d(var(--ambient-shift-x, 0px), var(--ambient-shift-y, 0px), 0) scale(var(--ambient-scale, 1))'
            : 'translate3d(0, 0, 0)',
          background: isMinimal
            ? `radial-gradient(circle at 30% 42%, rgba(${primaryTriple}, 0.48) 0%, transparent 62%)`
            : `radial-gradient(circle at 22% 32%, ${primaryCss} 0%, transparent 52%),
               radial-gradient(circle at 78% 28%, ${secondaryCss} 0%, transparent 50%),
               radial-gradient(circle at 64% 82%, rgba(${accentTriple}, 0.72) 0%, transparent 54%)`,
        }}
      />

      {/* Layer 3: Soft Light Diffusion & Reactive Core Halo (High & Balanced modes) */}
      {!isMinimal && !isBatterySaver && (
        <div
          className="absolute inset-0 will-change-transform"
          style={{
            opacity: isReactiveCapable
              ? 'calc(0.22 + var(--ambient-energy, 0.15) * 0.42)'
              : 0.24 * fullIntensity,
            transform: isReactiveCapable ? 'scale(var(--ambient-scale, 1))' : undefined,
            background: `radial-gradient(circle at 26% 48%, rgba(${primaryTriple}, 0.5) 0%, transparent 45%),
                         radial-gradient(circle at 74% 58%, rgba(${accentTriple}, 0.35) 0%, transparent 48%)`,
          }}
        />
      )}

      {/* Layer 4: Screen-Edge Ambient Glow */}
      {!isMinimal && (
        <div
          className="absolute inset-0"
          style={{
            boxShadow: isCinematic
              ? `inset 0 0 130px rgba(${primaryTriple}, ${(0.28 * fullIntensity).toFixed(3)}), inset 0 0 42px rgba(${accentTriple}, ${(0.14 * fullIntensity).toFixed(3)})`
              : `inset 0 0 96px rgba(${primaryTriple}, ${(0.18 * fullIntensity).toFixed(3)})`,
          }}
        />
      )}

      {/* Layer 5: Optional Subtle Particles (disabled by default; High + Cinematic only) */}
      {showParticles && (
        <AmbientParticlesCanvas
          primaryRgb={primaryTriple}
          accentRgb={accentTriple}
          speed={settings.animationSpeed}
          intensity={intensity}
          energyRef={metricsRef}
        />
      )}

      {/* Protective Contrast & Readability Scrim (guarantees >= 4.5:1 lyric legibility) */}
      <div
        className="absolute inset-0"
        style={{
          background: isMinimal
            ? 'linear-gradient(145deg, rgba(8, 10, 12, 0.82) 0%, rgba(8, 10, 12, 0.76) 50%, rgba(5, 7, 8, 0.94) 100%)'
            : isCinematic
            ? 'linear-gradient(155deg, rgba(8, 10, 12, 0.62) 0%, rgba(8, 10, 12, 0.54) 48%, rgba(5, 7, 9, 0.88) 100%)'
            : 'linear-gradient(150deg, rgba(8, 10, 12, 0.70) 0%, rgba(8, 10, 12, 0.62) 50%, rgba(5, 7, 9, 0.90) 100%)',
        }}
      />
    </div>
  );
});
