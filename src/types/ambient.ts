export type AmbientMode = 'artwork' | 'reactive' | 'minimal' | 'cinematic';

export type AmbientPerformanceLevel = 'high' | 'balanced' | 'battery-saver';

export interface AmbientSettings {
  enabled: boolean;
  mode: AmbientMode;
  performance: AmbientPerformanceLevel;
  intensity: number; // 0..1
  brightness: number; // 0.4..1.4
  blur: number; // 20..120 px
  audioReactive: boolean;
  bassSensitivity: number; // 0..2
  midSensitivity: number; // 0..2
  trebleSensitivity: number; // 0..2
  animationSpeed: number; // 0.25..2
  autoArtworkColors: boolean;
  manualColor: string;
  particlesEnabled: boolean;
}

export interface RGBColor {
  r: number;
  g: number;
  b: number;
}

export interface AmbientPalette {
  primary: RGBColor;
  secondary: RGBColor;
  accent: RGBColor;
  surfaceTint: RGBColor;
  isFallback: boolean;
  sourceUrl?: string;
}

export type AudioAnalysisStatus =
  | 'active'
  | 'idle'
  | 'paused'
  | 'battery-saver'
  | 'reduced-motion'
  | 'unsupported';
