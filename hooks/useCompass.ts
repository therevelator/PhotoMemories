import { Accelerometer, Magnetometer } from 'expo-sensors';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { cameraHeading, smooth, type Vector } from '@/utils/compass';
import { createStore, type Store } from '@/utils/store';

/** Magnetic bearing of the camera in whole degrees, or null without a compass. */
export const headingStore: Store<number | null> = createStore<number | null>(null);

const SAMPLE_MS = 100;
const PUBLISH_MS = 250;

/** At rest, Android reports acceleration pointing up and iOS reports it pointing down. */
const UP = Platform.OS === 'ios' ? -1 : 1;

export function useCompass(enabled: boolean, facing: 'front' | 'back') {
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    let up: Vector | null = null;
    let magnetic: Vector | null = null;
    const cleanup: (() => void)[] = [];

    async function start() {
      const available = await Promise.all([Accelerometer.isAvailableAsync(), Magnetometer.isAvailableAsync()]);
      if (!live || available.includes(false)) return;
      Accelerometer.setUpdateInterval(SAMPLE_MS);
      Magnetometer.setUpdateInterval(SAMPLE_MS);
      const a = Accelerometer.addListener(({ x, y, z }) => {
        up = smooth(up, { x: x * UP, y: y * UP, z: z * UP });
      });
      const m = Magnetometer.addListener(({ x, y, z }) => {
        magnetic = smooth(magnetic, { x, y, z });
      });
      const timer = setInterval(() => {
        if (!up || !magnetic) return;
        const heading = cameraHeading(up, magnetic, facing);
        headingStore.set(heading === null ? null : Math.round(heading) % 360);
      }, PUBLISH_MS);
      cleanup.push(
        () => a.remove(),
        () => m.remove(),
        () => clearInterval(timer),
      );
    }
    start().catch(() => undefined);

    return () => {
      live = false;
      cleanup.forEach((stop) => stop());
      headingStore.set(null);
    };
  }, [enabled, facing]);
}
