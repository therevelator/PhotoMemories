import * as Location from 'expo-location';

export interface Address {
  street: string | null;
  city: string | null;
}

const TIMEOUT = 8000;

/** Null when offline, timed out, or the place has no address. */
export async function lookUpAddress(latitude: number, longitude: number): Promise<Address | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const results = await Promise.race([
      Location.reverseGeocodeAsync({ latitude, longitude }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Address lookup timed out')), TIMEOUT);
      }),
    ]);
    const place = results[0];
    if (!place) return null;
    const street = [place.street, place.streetNumber].filter(Boolean).join(' ') || place.name || null;
    const city = place.city ?? place.district ?? place.subregion ?? place.region ?? place.country ?? null;
    return street || city ? { street, city } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function distanceMetres(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const rad = Math.PI / 180;
  const x = (b.longitude - a.longitude) * rad * Math.cos(((a.latitude + b.latitude) / 2) * rad);
  const y = (b.latitude - a.latitude) * rad;
  return Math.hypot(x, y) * 6_371_000;
}
