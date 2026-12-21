import type { HudStyle, OverlayConfig, PresetId, Profile } from '@/utils/types';

/** A 4x5 colour matrix, row by row (R, G, B, A), offsets in 0..1. */
export type ColorMatrix = number[];

export interface FilmPreset {
  id: PresetId;
  name: string;
  /** HUD style chosen when the preset is picked. It can be changed afterwards. */
  hudStyle: HudStyle;
  matrix: ColorMatrix | null;
  /** Strengths from 0 to 1. */
  grain: number;
  vignette: number;
  warmLight: number;
  frame: 'none' | 'instant' | 'blueprint';
  /** Blend layers that approximate `matrix` over the live camera, which cannot be filtered itself. */
  live: { color: string; mode: 'saturation' | 'soft-light' | 'multiply' | 'overlay' }[];
}

const LUMA = [0.2126, 0.7152, 0.0722];

/** Saturation, then contrast around mid grey, then a gain and lift for each channel. */
export function grade(o: {
  saturation: number;
  contrast: number;
  gain: [number, number, number];
  lift: [number, number, number];
}): ColorMatrix {
  const rows = [0, 1, 2].flatMap((row) => {
    const k = o.contrast * o.gain[row]!;
    const mix = LUMA.map((l, col) => k * (l * (1 - o.saturation) + (row === col ? o.saturation : 0)));
    return [...mix, 0, 0.5 * (1 - o.contrast) * o.gain[row]! + o.lift[row]!];
  });
  return [...rows, 0, 0, 0, 1, 0];
}

export const PRESETS: FilmPreset[] = [
  {
    id: 'clean',
    name: 'Clean',
    hudStyle: 'dark',
    matrix: null,
    grain: 0,
    vignette: 0,
    warmLight: 0,
    frame: 'none',
    live: [],
  },
  {
    id: 'warm35',
    name: '35mm Warm',
    hudStyle: 'film',
    matrix: grade({ saturation: 0.88, contrast: 1.04, gain: [1.04, 0.945, 0.86], lift: [0.03, 0.02, 0.03] }),
    grain: 0.3,
    vignette: 0.32,
    warmLight: 0.28,
    frame: 'none',
    live: [{ color: 'rgba(255,170,90,0.35)', mode: 'soft-light' }],
  },
  {
    id: 'noir',
    name: 'Noir',
    hudStyle: 'minimal',
    matrix: grade({ saturation: 0, contrast: 1.26, gain: [1, 1, 1], lift: [-0.02, -0.02, -0.02] }),
    grain: 0.2,
    vignette: 0.42,
    warmLight: 0,
    frame: 'none',
    live: [
      { color: '#808080', mode: 'saturation' },
      { color: 'rgba(128,128,128,0.25)', mode: 'overlay' },
    ],
  },
  {
    id: 'instant',
    name: 'Instant',
    hudStyle: 'minimal',
    matrix: grade({ saturation: 0.82, contrast: 0.92, gain: [1.02, 1.01, 0.96], lift: [0.035, 0.035, 0.045] }),
    grain: 0.08,
    vignette: 0.2,
    warmLight: 0.12,
    frame: 'instant',
    live: [{ color: 'rgba(255,225,190,0.22)', mode: 'soft-light' }],
  },
  {
    id: 'blueprint',
    name: 'Field Blueprint',
    hudStyle: 'minimal',
    matrix: grade({ saturation: 0.32, contrast: 0.98, gain: [0.8, 0.89, 0.99], lift: [0.015, 0.03, 0.06] }),
    grain: 0,
    vignette: 0.2,
    warmLight: 0,
    frame: 'blueprint',
    live: [{ color: 'rgba(150,190,225,0.55)', mode: 'multiply' }],
  },
];

export const presetById = (id: PresetId) => PRESETS.find((p) => p.id === id) ?? PRESETS[0]!;

export const HUD_STYLES: { id: HudStyle; name: string }[] = [
  { id: 'auto', name: 'Auto' },
  { id: 'dark', name: 'Frosted dark' },
  { id: 'light', name: 'Frosted light' },
  { id: 'minimal', name: 'Minimal' },
  { id: 'film', name: 'Film date' },
];

const base: OverlayConfig = {
  presetId: 'clean',
  hudStyle: 'dark',
  corner: 'bl',
  fields: { time: true, date: true, address: true, coords: true, altitude: true, heading: true },
  dateFormat: 'eu',
  hour12: false,
  coordFormat: 'dd',
  showNote: true,
  watermark: '',
};

export const DEFAULT_PROFILES: Profile[] = [
  {
    id: 'travel',
    name: 'Travel',
    overlay: { ...base, fields: { ...base.fields, coords: false, altitude: false, heading: false } },
  },
  { id: 'field', name: 'Field Work', overlay: { ...base, dateFormat: 'iso', coordFormat: 'dms' } },
  {
    id: 'minimal',
    name: 'Minimal',
    overlay: {
      ...base,
      hudStyle: 'minimal',
      corner: 'br',
      fields: { time: true, date: true, address: false, coords: false, altitude: false, heading: false },
    },
  },
];
