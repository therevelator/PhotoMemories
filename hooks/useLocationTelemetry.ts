import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { distanceMetres, lookUpAddress, type Address } from '@/utils/geocode';
import { createStore, type Store } from '@/utils/store';

export interface Fix {
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy: number | null;
  /** Null until it has been looked up for this place. */
  address: Address | null;
}

/** Read by the HUD and the shutter. Not React state, so a new fix never re-renders the camera screen. */
export const fixStore: Store<Fix | null> = createStore<Fix | null>(null);

/** Look the address up again after moving this far. */
const MOVED_METRES = 40;
const RETRY_MS = 15_000;

export type LocationState = 'off' | 'asking' | 'denied' | 'disabled' | 'on';

export function useLocationTelemetry(enabled: boolean) {
  const [state, setState] = useState<LocationState>('asking');
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (!enabled) {
      fixStore.set(null);
      return;
    }
    let live = true;
    let subscription: Location.LocationSubscription | null = null;
    let found: { at: Fix; address: Address } | null = null;
    let lastLookup = 0;
    let looking = false;

    async function onFix({ coords }: Location.LocationObject) {
      if (!live) return;
      const fix: Fix = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        altitude: coords.altitude,
        accuracy: coords.accuracy,
        address: null,
      };
      if (found && distanceMetres(found.at, fix) < MOVED_METRES) fix.address = found.address;
      fixStore.set(fix);
      if (fix.address || looking || Date.now() - lastLookup < RETRY_MS) return;

      looking = true;
      lastLookup = Date.now();
      const address = await lookUpAddress(fix.latitude, fix.longitude);
      looking = false;
      if (!live || !address) return;
      found = { at: fix, address };
      const latest = fixStore.get();
      if (latest && distanceMetres(latest, fix) < MOVED_METRES) fixStore.set({ ...latest, address });
    }

    async function start() {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!live) return;
      if (!granted) return setState('denied');
      if (!(await Location.hasServicesEnabledAsync())) return setState('disabled');
      setState('on');
      const watch = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 0 },
        onFix,
      );
      if (live) subscription = watch;
      else watch.remove();
    }
    start().catch(() => live && setState('disabled'));

    // A fix from before the app was put away could be from somewhere else entirely.
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'background') fixStore.set(null);
      if (next === 'active' && !subscription) retry();
    });

    return () => {
      live = false;
      subscription?.remove();
      appState.remove();
    };
  }, [enabled, attempt, retry]);

  return { state: enabled ? state : ('off' as const), retry };
}
