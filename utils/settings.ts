import { useMemo } from 'react';

import { DEFAULT_PROFILES } from '@/constants/presets';
import { readSetting, writeSetting } from './database';
import { createStore, useStore } from './store';
import type { AspectRatio, OverlayConfig, Profile } from './types';

export interface Settings {
  profiles: Profile[];
  activeProfileId: string;
  dualSave: boolean;
  autoLocation: boolean;
  /** Applies on top of whichever profile is in use. */
  exactCoords: boolean;
  liveFilm: boolean;
  grid: boolean;
  flash: 'off' | 'auto' | 'on';
  aspect: AspectRatio;
}

const DEFAULTS: Settings = {
  profiles: DEFAULT_PROFILES,
  activeProfileId: 'travel',
  dualSave: false,
  autoLocation: true,
  exactCoords: false,
  liveFilm: true,
  grid: false,
  flash: 'off',
  aspect: '4:3',
};

const KEY = 'settings';

function load(): Settings {
  try {
    const saved = JSON.parse(readSetting(KEY) ?? '{}') as Partial<Settings>;
    const merged = { ...DEFAULTS, ...saved };
    return merged.profiles.length ? merged : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export const settings = createStore<Settings>(load());
settings.subscribe(() => writeSetting(KEY, JSON.stringify(settings.get())));

export const useSetting = <K extends keyof Settings>(key: K) => useStore(settings, (s) => s[key]);

export const updateSettings = (change: Partial<Settings>) => settings.set((s) => ({ ...s, ...change }));

const activeOf = (s: Settings) => s.profiles.find((p) => p.id === s.activeProfileId) ?? s.profiles[0]!;

export const activeProfile = () => activeOf(settings.get());
export const useActiveProfile = () => useStore(settings, activeOf);

/** The active profile's overlay together with the settings that apply to every profile. */
export const shootingOverlay = (): OverlayConfig => ({ ...activeProfile().overlay, exactCoords: settings.get().exactCoords });

export function useShootingOverlay(): OverlayConfig {
  const { overlay } = useActiveProfile();
  const exactCoords = useSetting('exactCoords');
  return useMemo(() => ({ ...overlay, exactCoords }), [overlay, exactCoords]);
}

/** Changes made while shooting are remembered by the profile in use. */
export function updateOverlay(change: Partial<OverlayConfig>) {
  settings.set((s) => {
    const active = activeOf(s);
    return {
      ...s,
      profiles: s.profiles.map((p) => (p.id === active.id ? { ...p, overlay: { ...p.overlay, ...change } } : p)),
    };
  });
}

export function addProfile(name: string) {
  settings.set((s) => {
    const profile: Profile = { id: `p${Date.now().toString(36)}`, name, overlay: activeOf(s).overlay };
    return { ...s, profiles: [...s.profiles, profile], activeProfileId: profile.id };
  });
}

export const renameProfile = (id: string, name: string) =>
  settings.set((s) => ({ ...s, profiles: s.profiles.map((p) => (p.id === id ? { ...p, name } : p)) }));

export function deleteProfile(id: string) {
  settings.set((s) => {
    const profiles = s.profiles.filter((p) => p.id !== id);
    if (!profiles.length) return s;
    return { ...s, profiles, activeProfileId: s.activeProfileId === id ? profiles[0]!.id : s.activeProfileId };
  });
}
