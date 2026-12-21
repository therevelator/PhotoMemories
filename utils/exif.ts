import { wallClock } from './formatters';
import type { Telemetry } from './types';

type Entry = { tag: number; type: number; count: number; data: number[] };

const u16 = (n: number) => [(n >> 8) & 255, n & 255];
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];

const utf8 = (s: string) => Array.from(new TextEncoder().encode(s));
const ascii = (tag: number, s: string): Entry => {
  const data = [...utf8(s), 0];
  return { tag, type: 2, count: data.length, data };
};
const bytes = (tag: number, data: number[], type = 1): Entry => ({ tag, type, count: data.length, data });
const short = (tag: number, n: number): Entry => ({ tag, type: 3, count: 1, data: u16(n) });
const long = (tag: number, n: number): Entry => ({ tag, type: 4, count: 1, data: u32(n) });
const rationals = (tag: number, values: [number, number][]): Entry => ({
  tag,
  type: 5,
  count: values.length,
  data: values.flatMap(([n, d]) => [...u32(n), ...u32(d)]),
});

const directorySize = (entries: Entry[]) =>
  2 + entries.length * 12 + 4 + entries.reduce((sum, e) => sum + (e.data.length > 4 ? e.data.length + (e.data.length % 2) : 0), 0);

function directory(entries: Entry[], offset: number): number[] {
  const sorted = [...entries].sort((a, b) => a.tag - b.tag);
  const head: number[] = u16(sorted.length);
  const overflow: number[] = [];
  const overflowStart = offset + 2 + sorted.length * 12 + 4;
  for (const e of sorted) {
    head.push(...u16(e.tag), ...u16(e.type), ...u32(e.count));
    if (e.data.length <= 4) {
      head.push(...e.data, ...Array<number>(4 - e.data.length).fill(0));
    } else {
      head.push(...u32(overflowStart + overflow.length));
      overflow.push(...e.data);
      if (e.data.length % 2) overflow.push(0);
    }
  }
  return [...head, ...u32(0), ...overflow];
}

const degreesMinutesSeconds = (value: number): [number, number][] => {
  const total = Math.round(Math.abs(value) * 3_600_000);
  return [
    [Math.floor(total / 3_600_000), 1],
    [Math.floor((total % 3_600_000) / 60_000), 1],
    [total % 60_000, 1000],
  ];
};

/** JPEG segments hold 64 KB. The note is cut well below that, on a whole character. */
const MAX_NOTE = 2000;

/**
 * Returns the JPEG with time, position, heading and note written as EXIF, so other gallery
 * apps can sort, map and search it. Expects a file with no EXIF of its own, as Skia encodes.
 */
export function withExif(jpeg: Uint8Array, t: Telemetry, noteText: string): Uint8Array {
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error('Not a JPEG file');
  const note = Array.from(noteText).slice(0, MAX_NOTE).join('');

  const stamp = wallClock(t).toISOString().slice(0, 19).replace(/-/g, ':').replace('T', ' ');
  const abs = Math.abs(t.utcOffset);
  const zone = `${t.utcOffset < 0 ? '-' : '+'}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;

  const exif: Entry[] = [bytes(0x9000, utf8('0232'), 7), ascii(0x9003, stamp), ascii(0x9004, stamp), ascii(0x9011, zone)];
  if (note) {
    const utf16 = Array.from({ length: note.length }, (_, i) => u16(note.charCodeAt(i))).flat();
    exif.push(bytes(0x9286, [...utf8('UNICODE'), 0, ...utf16], 7));
  }

  const gps: Entry[] = [];
  if (t.latitude !== null && t.longitude !== null) {
    gps.push(
      bytes(0, [2, 3, 0, 0]),
      ascii(1, t.latitude < 0 ? 'S' : 'N'),
      rationals(2, degreesMinutesSeconds(t.latitude)),
      ascii(3, t.longitude < 0 ? 'W' : 'E'),
      rationals(4, degreesMinutesSeconds(t.longitude)),
    );
    if (t.altitude !== null) {
      gps.push(bytes(5, [t.altitude < 0 ? 1 : 0]), rationals(6, [[Math.round(Math.abs(t.altitude) * 100), 100]]));
    }
  }
  if (t.heading !== null) gps.push(ascii(16, 'M'), rationals(17, [[Math.round(t.heading * 100), 100]]));

  const main = (exifAt: number, gpsAt: number): Entry[] => [
    ...(note ? [ascii(0x010e, note)] : []),
    short(0x0112, 1),
    ascii(0x0131, 'FieldNote'),
    ascii(0x0132, stamp),
    long(0x8769, exifAt),
    ...(gps.length ? [long(0x8825, gpsAt)] : []),
  ];
  const mainAt = 8;
  const exifAt = mainAt + directorySize(main(0, 0));
  const gpsAt = exifAt + directorySize(exif);
  const tiff = [
    ...[0x4d, 0x4d, 0, 42],
    ...u32(mainAt),
    ...directory(main(exifAt, gpsAt), mainAt),
    ...directory(exif, exifAt),
    ...(gps.length ? directory(gps, gpsAt) : []),
  ];

  const payload = [...utf8('Exif'), 0, 0, ...tiff];
  const segment = [0xff, 0xe1, ...u16(payload.length + 2), ...payload];
  const out = new Uint8Array(jpeg.length + segment.length);
  out.set(jpeg.subarray(0, 2), 0);
  out.set(segment, 2);
  out.set(jpeg.subarray(2), 2 + segment.length);
  return out;
}
