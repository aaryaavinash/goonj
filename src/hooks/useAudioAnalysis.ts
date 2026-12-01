import { useCallback, useEffect, useRef, useState } from 'react';
import type { AmbientSettings, AudioAnalysisStatus } from '../types/ambient';

export interface FrequencyBandMetrics {
  bass: number;
  mid: number;
  treble: number;
  energy: number;
}

/**
 * Pure frequency band computation exported for unit tests.
 * Aggregates FFT bins into bass, mid, and treble bands normalized to 0..1.
 */
export function computeFrequencyBands(
  bins: Uint8Array,
  sampleRate = 44100,
  fftSize = 512,
  sensitivities = { bass: 1, mid: 1, treble: 1 }
): FrequencyBandMetrics {
  if (bins.length === 0) {
    return { bass: 0, mid: 0, treble: 0, energy: 0 };
  }

  const hzPerBin = sampleRate / fftSize;
  let bassSum = 0;
  let bassCount = 0;
  let midSum = 0;
  let midCount = 0;
  let trebleSum = 0;
  let trebleCount = 0;

  for (let i = 0; i < bins.length; i += 1) {
    const hz = i * hzPerBin;
    const val = bins[i] / 255;
    if (hz >= 20 && hz < 250) {
      bassSum += val;
      bassCount += 1;
    } else if (hz >= 250 && hz < 2200) {
      midSum += val;
      midCount += 1;
    } else if (hz >= 2200 && hz <= 12000) {
      trebleSum += val;
      trebleCount += 1;
    }
  }

  const rawBass = bassCount > 0 ? bassSum / bassCount : 0;
  const rawMid = midCount > 0 ? midSum / midCount : 0;
  const rawTreble = trebleCount > 0 ? trebleSum / trebleCount : 0;

  const bass = Math.min(1, rawBass * sensitivities.bass);
  const mid = Math.min(1, rawMid * sensitivities.mid);
  const treble = Math.min(1, rawTreble * sensitivities.treble);
  const energy = Math.min(1, bass * 0.5 + mid * 0.32 + treble * 0.18);

  return { bass, mid, treble, energy };
}

function resetTargetCssVars(el: HTMLElement | null): void {
  if (!el) return;
  el.style.setProperty('--ambient-bass', '0');
  el.style.setProperty('--ambient-mid', '0');
  el.style.setProperty('--ambient-treble', '0');
  el.style.setProperty('--ambient-energy', '0');
  el.style.setProperty('--ambient-scale', '1');
  el.style.setProperty('--ambient-shift-x', '0px');
  el.style.setProperty('--ambient-shift-y', '0px');
}

export function useAudioAnalysis(params: {
  settings: AmbientSettings;
  isPlaying: boolean;
  reducedMotion: boolean;
  ensureAudioAnalyser: () => { analyser: AnalyserNode; context: AudioContext } | null;
}) {
  const { settings, isPlaying, reducedMotion, ensureAudioAnalyser } = params;

  const [status, setStatus] = useState<AudioAnalysisStatus>('idle');
  const metricsRef = useRef<FrequencyBandMetrics>({ bass: 0, mid: 0, treble: 0, energy: 0 });
  const targetElementsRef = useRef<Set<HTMLElement>>(new Set());
  const binsBufferRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const registerReactiveElement = useCallback((el: HTMLElement | null) => {
    if (!el) return () => {};
    targetElementsRef.current.add(el);
    return () => {
      targetElementsRef.current.delete(el);
      resetTargetCssVars(el);
    };
  }, []);

  const wantsAudioAnalysis =
    settings.enabled &&
    settings.audioReactive &&
    (settings.mode === 'reactive' || settings.mode === 'cinematic') &&
    settings.performance !== 'battery-saver' &&
    !reducedMotion;

  useEffect(() => {
    if (!settings.enabled || !settings.audioReactive) {
      setStatus('idle');
      for (const el of targetElementsRef.current) resetTargetCssVars(el);
      return;
    }
    if (reducedMotion) {
      setStatus('reduced-motion');
      for (const el of targetElementsRef.current) resetTargetCssVars(el);
      return;
    }
    if (settings.performance === 'battery-saver') {
      setStatus('battery-saver');
      for (const el of targetElementsRef.current) resetTargetCssVars(el);
      return;
    }
    if (!wantsAudioAnalysis) {
      setStatus('idle');
      for (const el of targetElementsRef.current) resetTargetCssVars(el);
      return;
    }
    if (!isPlaying) {
      setStatus('paused');
      for (const el of targetElementsRef.current) resetTargetCssVars(el);
      return;
    }

    const setup = ensureAudioAnalyser();
    if (!setup) {
      setStatus('unsupported');
      return;
    }

    const { analyser, context } = setup;
    if (!binsBufferRef.current || binsBufferRef.current.length !== analyser.frequencyBinCount) {
      binsBufferRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    }

    setStatus('active');

    let rafId = 0;
    let lastDrawTime = 0;
    let phase = 0;

    const loop = (now: number) => {
      const cfg = settingsRef.current;
      const minIntervalMs = cfg.performance === 'high' ? 16 : 34; // ~60fps High vs ~30fps Balanced

      if (now - lastDrawTime >= minIntervalMs) {
        const dt = Math.min(0.1, (now - (lastDrawTime || now)) / 1000);
        lastDrawTime = now;

        const bins = binsBufferRef.current!;
        analyser.getByteFrequencyData(bins);

        const next = computeFrequencyBands(bins, context.sampleRate, analyser.fftSize, {
          bass: cfg.bassSensitivity,
          mid: cfg.midSensitivity,
          treble: cfg.trebleSensitivity,
        });

        // Smooth decay to prevent harsh flickering
        const prev = metricsRef.current;
        const smoothed: FrequencyBandMetrics = {
          bass: prev.bass * 0.72 + next.bass * 0.28,
          mid: prev.mid * 0.74 + next.mid * 0.26,
          treble: prev.treble * 0.74 + next.treble * 0.26,
          energy: prev.energy * 0.75 + next.energy * 0.25,
        };
        metricsRef.current = smoothed;

        phase += dt * cfg.animationSpeed * (0.6 + smoothed.energy * 1.4);
        const scale = 1 + smoothed.bass * 0.085 * cfg.intensity;
        const shiftX = Math.sin(phase) * (8 + smoothed.mid * 18) * cfg.intensity;
        const shiftY = Math.cos(phase * 0.8) * (6 + smoothed.treble * 14) * cfg.intensity;

        for (const el of targetElementsRef.current) {
          el.style.setProperty('--ambient-bass', smoothed.bass.toFixed(3));
          el.style.setProperty('--ambient-mid', smoothed.mid.toFixed(3));
          el.style.setProperty('--ambient-treble', smoothed.treble.toFixed(3));
          el.style.setProperty('--ambient-energy', smoothed.energy.toFixed(3));
          el.style.setProperty('--ambient-scale', scale.toFixed(4));
          el.style.setProperty('--ambient-shift-x', `${shiftX.toFixed(1)}px`);
          el.style.setProperty('--ambient-shift-y', `${shiftY.toFixed(1)}px`);
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [settings.enabled, settings.audioReactive, settings.performance, wantsAudioAnalysis, isPlaying, reducedMotion, ensureAudioAnalyser]);

  return {
    analysisStatus: status,
    metricsRef,
    registerReactiveElement,
  };
}
