import { withExif } from '@/utils/exif';
import type { Telemetry } from '@/utils/types';

const telemetry: Telemetry = {
  takenAt: Date.UTC(2026, 11, 21, 22, 34, 5),
  utcOffset: 120,
  latitude: -33.85678,
  longitude: 151.2153,
  altitude: 12.5,
  accuracy: 4,
  heading: 225,
  street: null,
  city: null,
  addressStatus: 'pending',
};
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const text = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join('');

test('adds one segment straight after the file header and keeps the rest', () => {
  const out = withExif(jpeg, telemetry, 'hello');
  expect([...out.slice(0, 4)]).toEqual([0xff, 0xd8, 0xff, 0xe1]);
  const length = (out[4]! << 8) | out[5]!;
  expect([...out.slice(4 + length)]).toEqual([0xff, 0xe0, 1, 2, 3]);
  expect(text(out)).toContain('2026:12:22 00:34:05');
});

test('a very long note still fits one segment', () => {
  const out = withExif(jpeg, telemetry, '📷'.repeat(5000));
  expect((out[4]! << 8) | out[5]!).toBeLessThan(65_536);
  expect([...out.slice(-5)]).toEqual([0xff, 0xe0, 1, 2, 3]);
});

test('refuses anything that is not a JPEG', () => {
  expect(() => withExif(Uint8Array.from([1, 2]), telemetry, '')).toThrow('Not a JPEG');
});
