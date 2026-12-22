import {
  formatCoords,
  formatDate,
  formatExactCoords,
  formatFilmDate,
  formatFilmTime,
  formatHeading,
  formatLatitude,
  formatTime,
} from '@/utils/formatters';

// 21 Dec 2026 22:34 UTC is already the 22nd in Bucharest.
const bucharest = { takenAt: Date.UTC(2026, 11, 21, 22, 34), utcOffset: 120 };

test('uses the clock of the place, not of the phone reading it', () => {
  expect(formatDate(bucharest, 'eu')).toBe('22.12.2026');
  expect(formatDate(bucharest, 'us')).toBe('12/22/2026');
  expect(formatDate(bucharest, 'iso')).toBe('2026-12-22');
  expect(formatTime(bucharest, false)).toBe('00:34');
});

test('12-hour time handles midnight and noon', () => {
  expect(formatTime(bucharest, true)).toBe('12:34 AM');
  expect(formatTime({ ...bucharest, utcOffset: 14 * 60 }, true)).toBe('12:34 PM');
});

test('film stamps only use characters a seven-segment display has', () => {
  expect(formatFilmDate(bucharest, 'eu')).toBe("22 12 '26");
  expect(formatFilmTime(bucharest, true)).toBe('12:34 A');
});

test('coordinates show the hemisphere and carry rounded seconds', () => {
  const place = { latitude: -33.85678, longitude: 151.2153 };
  expect(formatCoords(place, 'dd')).toBe('33.85678° S  151.21530° E');
  expect(formatCoords(place, 'dms')).toBe('33°51\'24.4"S  151°12\'55.1"E');
  expect(formatLatitude(44.999999, 'dms')).toBe('45°00\'00.0"N');
  expect(formatCoords({ latitude: null, longitude: null }, 'dd')).toBeNull();
});

test('exact coordinates keep six decimals and their sign', () => {
  expect(formatExactCoords({ latitude: 44.43225, longitude: 26.1005612 })).toEqual(['Lat 44.432250', 'Long 26.100561']);
  expect(formatExactCoords({ latitude: -33.85678, longitude: -0.5 })).toEqual(['Lat -33.856780', 'Long -0.500000']);
  expect(formatExactCoords({ latitude: null, longitude: null })).toBeNull();
});

test('heading wraps to north', () => {
  expect(formatHeading(359.7)).toBe('000° N');
  expect(formatHeading(225)).toBe('225° SW');
  expect(formatHeading(null)).toBeNull();
});
