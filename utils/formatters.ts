import type { AspectRatio, CoordFormat, DateFormat, Telemetry } from './types';

const pad = (n: number, width = 2) => String(n).padStart(width, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type Moment = Pick<Telemetry, 'takenAt' | 'utcOffset'>;

/** A Date whose UTC fields read as the wall clock where the photo was taken. */
export const wallClock = ({ takenAt, utcOffset }: Moment) => new Date(takenAt + utcOffset * 60_000);

export function formatDate(m: Moment, format: DateFormat): string {
  const d = wallClock(m);
  const [y, mo, day] = [d.getUTCFullYear(), pad(d.getUTCMonth() + 1), pad(d.getUTCDate())];
  if (format === 'iso') return `${y}-${mo}-${day}`;
  if (format === 'us') return `${mo}/${day}/${y}`;
  return `${day}.${mo}.${y}`;
}

export function formatTime(m: Moment, hour12: boolean): string {
  const d = wallClock(m);
  const minutes = pad(d.getUTCMinutes());
  const h = d.getUTCHours();
  if (!hour12) return `${pad(h)}:${minutes}`;
  return `${h % 12 || 12}:${minutes} ${h < 12 ? 'AM' : 'PM'}`;
}

/** Digits and apostrophe only, which is what a seven-segment display can show. */
export function formatFilmDate(m: Moment, format: DateFormat): string {
  const d = wallClock(m);
  const year = `'${pad(d.getUTCFullYear() % 100)}`;
  const month = String(d.getUTCMonth() + 1);
  const day = String(d.getUTCDate());
  if (format === 'iso') return `${year} ${month} ${day}`;
  if (format === 'us') return `${month} ${day} ${year}`;
  return `${day} ${month} ${year}`;
}

/** Seven segments can form A and P, so 12-hour film stamps end in those. */
export function formatFilmTime(m: Moment, hour12: boolean): string {
  return formatTime(m, hour12).replace(/ ([AP])M$/, ' $1');
}

export function formatDayHeading(m: Moment): string {
  const d = wallClock(m);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function dms(value: number, positive: string, negative: string): string {
  // Round once, on the total, so 59.96" carries into the minutes instead of printing 60.0".
  const tenths = Math.round(Math.abs(value) * 36_000);
  const degrees = Math.floor(tenths / 36_000);
  const minutes = Math.floor((tenths % 36_000) / 600);
  const seconds = ((tenths % 600) / 10).toFixed(1);
  return `${degrees}°${pad(minutes)}'${seconds.padStart(4, '0')}"${value < 0 ? negative : positive}`;
}

const dd = (value: number, positive: string, negative: string) =>
  `${Math.abs(value).toFixed(5)}° ${value < 0 ? negative : positive}`;

export function formatLatitude(value: number, format: CoordFormat) {
  return (format === 'dms' ? dms : dd)(value, 'N', 'S');
}

export function formatLongitude(value: number, format: CoordFormat) {
  return (format === 'dms' ? dms : dd)(value, 'E', 'W');
}

export function formatCoords(t: Pick<Telemetry, 'latitude' | 'longitude'>, format: CoordFormat): string | null {
  if (t.latitude === null || t.longitude === null) return null;
  return `${formatLatitude(t.latitude, format)}  ${formatLongitude(t.longitude, format)}`;
}

/** Signed decimal degrees, as map apps accept them. Six decimals is about 11 cm, finer than any phone's GPS. */
export function formatExactCoords(t: Pick<Telemetry, 'latitude' | 'longitude'>): [string, string] | null {
  if (t.latitude === null || t.longitude === null) return null;
  return [`Lat ${t.latitude.toFixed(6)}`, `Long ${t.longitude.toFixed(6)}`];
}

export const formatAltitude = (metres: number | null) => (metres === null ? null : `${Math.round(metres)} m`);

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function formatHeading(degrees: number | null): string | null {
  if (degrees === null) return null;
  const whole = ((Math.round(degrees) % 360) + 360) % 360;
  return `${pad(whole, 3)}° ${POINTS[Math.round(whole / 45) % 8]}`;
}

export const formatAddress = (t: Pick<Telemetry, 'street' | 'city'>) =>
  [t.street, t.city].filter(Boolean).join(', ') || null;

/** Long side divided by short side. */
export const aspectValue: Record<AspectRatio, number> = { '4:3': 4 / 3, '16:9': 16 / 9, '1:1': 1 };
