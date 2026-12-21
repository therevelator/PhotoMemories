import { cameraHeading, type Vector } from '@/utils/compass';

/** World axes: x east, y north, z up. The field dips into the ground, as it does in Europe. */
const UP = [0, 0, 1];
const FIELD = [0, 22, -43];

/** Reads a world vector on a phone whose own axes are given in world terms. */
const onPhone = (v: number[], axes: { right: number[]; top: number[]; screen: number[] }): Vector => {
  const dot = (a: number[], b: number[]) => a.reduce((sum, n, i) => sum + n * b[i]!, 0);
  return { x: dot(v, axes.right), y: dot(v, axes.top), z: dot(v, axes.screen) };
};

const read = (axes: { right: number[]; top: number[]; screen: number[] }, facing: 'front' | 'back' = 'back') =>
  Math.round(cameraHeading(onPhone(UP, axes), onPhone(FIELD, axes), facing)!) % 360;

test('phone upright: the heading is where the lens points', () => {
  const north = { right: [1, 0, 0], top: [0, 0, 1], screen: [0, -1, 0] };
  const east = { right: [0, -1, 0], top: [0, 0, 1], screen: [-1, 0, 0] };
  expect(read(north)).toBe(0);
  expect(read(east)).toBe(90);
  expect(read(north, 'front')).toBe(180);
});

test('phone on its side still reads the lens direction', () => {
  expect(read({ right: [0, 0, 1], top: [0, 1, 0], screen: [-1, 0, 0] })).toBe(90);
});

test('phone flat: the heading is the top edge', () => {
  expect(read({ right: [0, -1, 0], top: [1, 0, 0], screen: [0, 0, 1] })).toBe(90);
});

test('no reading without a usable field', () => {
  expect(cameraHeading({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 0 }, 'back')).toBeNull();
});
