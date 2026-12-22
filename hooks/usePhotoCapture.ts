import type { CameraView } from 'expo-camera';
import { useCallback, useRef, useState, type RefObject } from 'react';

import { addCapture } from '@/utils/journal';
import { settings, shootingOverlay } from '@/utils/settings';
import type { Photo, Telemetry } from '@/utils/types';
import { headingStore } from './useCompass';
import { fixStore } from './useLocationTelemetry';

/** Everything the instruments read right now. */
export function readTelemetry(): Telemetry {
  const now = new Date();
  const fix = fixStore.get();
  return {
    takenAt: now.getTime(),
    utcOffset: -now.getTimezoneOffset(),
    latitude: fix?.latitude ?? null,
    longitude: fix?.longitude ?? null,
    altitude: fix?.altitude ?? null,
    accuracy: fix?.accuracy ?? null,
    heading: headingStore.get(),
    street: fix?.address?.street ?? null,
    city: fix?.address?.city ?? null,
    addressStatus: !fix ? 'none' : fix.address ? 'resolved' : 'pending',
  };
}

export function usePhotoCapture(camera: RefObject<CameraView | null>) {
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);

  const capture = useCallback(async (): Promise<Photo | null> => {
    if (!camera.current || locked.current) return null;
    locked.current = true;
    setBusy(true);
    try {
      // Locked at the moment of the press, not when the file is ready.
      const telemetry = readTelemetry();
      const overlay = shootingOverlay();
      const { aspect } = settings.get();
      const picture = await camera.current.takePictureAsync({
        quality: 1,
        exif: true,
        additionalExif:
          telemetry.latitude === null
            ? undefined
            : { GPSLatitude: telemetry.latitude, GPSLongitude: telemetry.longitude, GPSAltitude: telemetry.altitude ?? 0 },
      });
      return await addCapture(picture.uri, telemetry, overlay, aspect);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }, [camera]);

  return { capture, busy };
}
