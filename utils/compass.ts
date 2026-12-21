export interface Vector {
  x: number;
  y: number;
  z: number;
}

const cross = (a: Vector, b: Vector): Vector => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

const unit = (v: Vector): Vector | null => {
  const length = Math.hypot(v.x, v.y, v.z);
  return length < 1e-6 ? null : { x: v.x / length, y: v.y / length, z: v.z / length };
};

/**
 * Compass bearing of the camera, corrected for however the phone is tilted.
 *
 * Axes are the device's own: x right, y towards the top edge, z out of the screen.
 * `up` points away from the ground. The usual "top edge" heading is meaningless with the
 * phone held upright to take a photo, so this uses the way the lens points instead, and
 * falls back to the top edge when the lens looks almost straight up or down.
 */
export function cameraHeading(up: Vector, magnetic: Vector, facing: 'front' | 'back'): number | null {
  const u = unit(up);
  if (!u) return null;
  const east = unit(cross(magnetic, u));
  if (!east) return null;
  const north = cross(u, east);

  const useTopEdge = Math.abs(u.z) > 0.9;
  const lens = facing === 'back' ? -1 : 1;
  const [e, n] = useTopEdge ? [east.y, north.y] : [lens * east.z, lens * north.z];
  return normalizeDegrees((Math.atan2(e, n) * 180) / Math.PI);
}

export const normalizeDegrees = (d: number) => ((d % 360) + 360) % 360;

export const smooth = (previous: Vector | null, next: Vector, weight = 0.25): Vector =>
  previous
    ? {
        x: previous.x + (next.x - previous.x) * weight,
        y: previous.y + (next.y - previous.y) * weight,
        z: previous.z + (next.z - previous.z) * weight,
      }
    : next;
