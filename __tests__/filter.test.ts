import { DEFAULT_PROFILES } from '@/constants/presets';
import { filterPhotos } from '@/utils/filter';
import type { Photo } from '@/utils/types';

const photo = (id: string, change: Partial<Photo>): Photo => ({
  id,
  status: 'saved',
  takenAt: 1000,
  utcOffset: 0,
  latitude: null,
  longitude: null,
  altitude: null,
  accuracy: null,
  heading: null,
  street: null,
  city: null,
  addressStatus: 'none',
  note: '',
  aspect: '4:3',
  overlay: DEFAULT_PROFILES[0]!.overlay,
  originalFile: '',
  stampedFile: null,
  thumbFile: null,
  ...change,
});

const photos = [
  photo('a', { note: 'Coffee with Ana', street: 'Strada Lipscani 12', city: 'București' }),
  photo('b', { city: 'Brașov', takenAt: 5000 }),
];
const ids = (filter: Partial<Parameters<typeof filterPhotos>[1]>) =>
  filterPhotos(photos, { text: '', presetId: null, since: null, ...filter }).map((p) => p.id);

test('search covers note, street and city, without accents', () => {
  expect(ids({ text: 'bucuresti' })).toEqual(['a']);
  expect(ids({ text: 'ana lipscani' })).toEqual(['a']);
  expect(ids({ text: 'BRASOV' })).toEqual(['b']);
  expect(ids({ text: 'coffee brasov' })).toEqual([]);
});

test('filters combine', () => {
  expect(ids({ since: 2000 })).toEqual(['b']);
  expect(ids({ presetId: 'noir' })).toEqual([]);
  expect(ids({})).toEqual(['a', 'b']);
});
