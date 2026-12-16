export type AnimationId = 'lightfall' | 'three-point' | 'neon-tunnel' | 'kiri-kanan';

export interface AnimationOption {
  id: AnimationId;
  label: string;
  engineLabel: string;
  description: string;
}

export const ANIMATION_OPTIONS: AnimationOption[] = [
  {
    id: 'lightfall',
    label: 'Lightfall Shader',
    engineLabel: 'OGL WebGL',
    description: 'Aliran garis cahaya raymarched dengan interaksi mouse & glow.',
  },
  {
    id: 'three-point',
    label: '3-Point Speed Lines',
    engineLabel: 'Three.js + Bloom',
    description: 'Tiga lajur speedline neon bergerak menuju kamera.',
  },
  {
    id: 'neon-tunnel',
    label: 'Neon Light Tunnel',
    engineLabel: 'Three.js + Bloom',
    description: 'Terowongan kabel serat optik S-curve dengan partikel cahaya.',
  },
  {
    id: 'kiri-kanan',
    label: 'Speed Lines Kiri-Kanan',
    engineLabel: 'Three.js + Bloom',
    description: 'Garis kecepatan horizontal multi-baris dengan OrbitControls.',
  },
];

export interface LightfallSettings {
  colors: [string, string, string];
  bgColor: string;
  speed: number;
  streakCount: number;
  streakWidth: number;
  streakLength: number;
  density: number;
  zoom: number;
  glow: number;
  twinkle: number;
  bgGlow: number;
  opacity: number;
  mouseEnabled: boolean;
  mouseStrength: number;
  mouseRadius: number;
  mouseDampening: number;
}

export interface ThreePointSettings {
  trackDistanceLeft: number;
  trackDistanceMiddle: number;
  trackDistanceRight: number;
  lineWidth: number;
  lineLength: number;
  countPerTrack: number;
  speed: number;
  zFar: number;
  zNear: number;
  colorLeft: string;
  colorMiddle: string;
  colorRight: string;
  bgColor: string;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
}

export interface NeonTunnelSettings {
  speed: number;
  numCables: number;
  tunnelRadius: number;
  particleCount: number;
  particleSize: number;
  colorCore: string;
  bgColor: string;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
}

export interface KiriKananSettings {
  speed: number;
  lineLength: number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  verticalLines: number;
  linesPerRow: number;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  opacityMin: number;
  opacityMax: number;
  zSpread: number;
  mouseEnabled: boolean;
  bgColor: string;
  palette: string[];
}

export interface AllAnimationSettings {
  lightfall: LightfallSettings;
  'three-point': ThreePointSettings;
  'neon-tunnel': NeonTunnelSettings;
  'kiri-kanan': KiriKananSettings;
}

export const DEFAULT_SETTINGS: AllAnimationSettings = {
  lightfall: {
    colors: ['#A6C8FF', '#5227FF', '#FF9FFC'],
    bgColor: '#0A29FF',
    speed: 0.5,
    streakCount: 2,
    streakWidth: 1.0,
    streakLength: 1.0,
    density: 0.6,
    zoom: 3.0,
    glow: 1.0,
    twinkle: 1.0,
    bgGlow: 0.5,
    opacity: 1.0,
    mouseEnabled: true,
    mouseStrength: 0.5,
    mouseRadius: 1.0,
    mouseDampening: 0.15,
  },
  'three-point': {
    trackDistanceLeft: 4.0,
    trackDistanceMiddle: 0.0,
    trackDistanceRight: 4.0,
    lineWidth: 0.6,
    lineLength: 5.0,
    countPerTrack: 35,
    speed: 0.8,
    zFar: 50,
    zNear: -30,
    colorLeft: '#0044ff',
    colorMiddle: '#00ddff',
    colorRight: '#8866ff',
    bgColor: '#020510',
    bloomStrength: 1.8,
    bloomRadius: 0.4,
    bloomThreshold: 0.85,
  },
  'neon-tunnel': {
    speed: 0.001,
    numCables: 30,
    tunnelRadius: 2.5,
    particleCount: 800,
    particleSize: 0.25,
    colorCore: '#00ffff',
    bgColor: '#050510',
    bloomStrength: 1.5,
    bloomRadius: 0.4,
    bloomThreshold: 0.85,
  },
  'kiri-kanan': {
    speed: 0.25,
    lineLength: 4.0,
    xMin: -15,
    xMax: 15,
    yMin: -6,
    yMax: 6,
    verticalLines: 40,
    linesPerRow: 15,
    bloomStrength: 1.2,
    bloomRadius: 0.3,
    bloomThreshold: 0.8,
    opacityMin: 0.2,
    opacityMax: 0.7,
    zSpread: 3.0,
    mouseEnabled: false,
    bgColor: '#020510',
    palette: ['#0055ff', '#0088ff', '#00aaff', '#00ffff', '#8888ff', '#ffffff'],
  },
};

export interface ExportResolution {
  id: '720p' | '1080p' | '4k';
  label: string;
  width: number;
  height: number;
}

export const EXPORT_RESOLUTIONS: ExportResolution[] = [
  { id: '720p', label: '1280 × 720 (HD)', width: 1280, height: 720 },
  { id: '1080p', label: '1920 × 1080 (Full HD)', width: 1920, height: 1080 },
  { id: '4k', label: '3840 × 2160 (4K)', width: 3840, height: 2160 },
];
