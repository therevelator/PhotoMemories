import { ImageFormat, Skia, type SkImage, type SkSurface } from '@shopify/react-native-skia';

import { presetById } from '@/constants/presets';
import { cropFor, drawScene, layoutFor, type Box, type Scene } from './compose';
import { withExif } from './exif';
import { stampFonts } from './fonts';
import { readPhoto } from './files';
import type { Photo } from './types';

/** Long side of the image the capture sheet draws from. */
const PREVIEW_SIZE = 1600;
const THUMB_WIDTH = 540;
const JPEG_QUALITY = 95;

export interface PreviewImage {
  image: SkImage;
  /** Size of the original, already turned upright. */
  width: number;
  height: number;
  brightness: (area: Box, layoutPhoto: Box, crop: Box) => number;
}

async function decode(file: string): Promise<SkImage> {
  const data = Skia.Data.fromBytes(await readPhoto(file));
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (!image) throw new Error('This photo could not be opened');
  return image;
}

function draw(surface: SkSurface | null, paint: (surface: SkSurface) => void): SkImage {
  if (!surface) throw new Error('Not enough memory to draw this photo');
  paint(surface);
  surface.flush();
  const snapshot = surface.makeImageSnapshot();
  const image = snapshot.makeNonTextureImage() ?? snapshot;
  surface.dispose();
  return image;
}

/** The GPU is far quicker, but some phones cannot hold a full-size photo in one texture. */
const largeSurface = (w: number, h: number) => Skia.Surface.MakeOffscreen(w, h) ?? Skia.Surface.Make(w, h);

const resize = (image: SkImage, width: number, height: number) =>
  draw(Skia.Surface.Make(width, height), (s) => {
    s.getCanvas().drawImageRectOptions(
      image,
      Skia.XYWHRect(0, 0, image.width(), image.height()),
      Skia.XYWHRect(0, 0, width, height),
      1,
      2,
      null,
    );
  });

const GRID = 24;

/** Reads a small grid of luminance once, so Auto contrast costs nothing per redraw. */
function brightnessGrid(image: SkImage): number[] {
  const small = resize(image, GRID, GRID);
  const pixels = small.readPixels();
  if (!pixels) return Array<number>(GRID * GRID).fill(0.5);
  const scale = pixels instanceof Float32Array ? 1 : 255;
  return Array.from({ length: GRID * GRID }, (_, i) => {
    const [r, g, b] = [pixels[i * 4]!, pixels[i * 4 + 1]!, pixels[i * 4 + 2]!];
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / scale;
  });
}

function brightnessReader(image: SkImage, width: number, height: number): PreviewImage['brightness'] {
  const grid = brightnessGrid(image);
  return (area, photo, crop) => {
    const cell = (value: number, size: number) => Math.min(GRID - 1, Math.max(0, Math.floor((value / size) * GRID)));
    const toX = (x: number) => crop.x + ((x - photo.x) / photo.width) * crop.width;
    const toY = (y: number) => crop.y + ((y - photo.y) / photo.height) * crop.height;
    let sum = 0;
    let count = 0;
    for (let y = cell(toY(area.y), height); y <= cell(toY(area.y + area.height), height); y++) {
      for (let x = cell(toX(area.x), width); x <= cell(toX(area.x + area.width), width); x++) {
        sum += grid[y * GRID + x]!;
        count++;
      }
    }
    return sum / count;
  };
}

export async function loadPreview(file: string): Promise<PreviewImage> {
  const full = await decode(file);
  const [width, height] = [full.width(), full.height()];
  const k = Math.min(1, PREVIEW_SIZE / Math.max(width, height));
  const image = resize(full, Math.round(width * k), Math.round(height * k));
  full.dispose();
  return { image, width, height, brightness: brightnessReader(image, width, height) };
}

type Renderable = Pick<Photo, 'aspect' | 'overlay' | 'note'> & Scene['telemetry'];

/** The scene for a photo at its full size. `scale` maps the full-size crop onto a smaller image. */
export function sceneFor(photo: Renderable, source: Omit<PreviewImage, 'image'>): { scene: Scene; crop: Box } {
  const crop = cropFor(source.width, source.height, photo.aspect);
  const layout = layoutFor(crop.width, crop.height, presetById(photo.overlay.presetId));
  return {
    crop,
    scene: {
      layout,
      overlay: photo.overlay,
      telemetry: photo,
      note: photo.note,
      fonts: stampFonts(),
      brightness: (area) => source.brightness(area, layout.photo, crop),
    },
  };
}

export const scaleBox = (b: Box, k: number): Box => ({ x: b.x * k, y: b.y * k, width: b.width * k, height: b.height * k });

/** Draws the finished photo at the camera's full resolution, with EXIF, plus a thumbnail. */
export async function renderPhoto(photo: Photo & Renderable): Promise<{ jpeg: Uint8Array; thumb: Uint8Array }> {
  const full = await decode(photo.originalFile);
  const [width, height] = [full.width(), full.height()];
  const { scene, crop } = sceneFor(photo, { width, height, brightness: brightnessReader(full, width, height) });

  const finished = draw(largeSurface(scene.layout.width, scene.layout.height), (s) =>
    drawScene(s.getCanvas(), full, crop, scene),
  );
  full.dispose();
  const jpeg = withExif(finished.encodeToBytes(ImageFormat.JPEG, JPEG_QUALITY), photo, photo.note.trim());

  const k = THUMB_WIDTH / finished.width();
  const small = resize(finished, THUMB_WIDTH, Math.round(finished.height() * k));
  finished.dispose();
  const thumb = small.encodeToBytes(ImageFormat.JPEG, 80);
  small.dispose();
  return { jpeg, thumb };
}
