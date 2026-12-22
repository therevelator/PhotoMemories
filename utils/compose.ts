import {
  BlendMode,
  ClipOp,
  FilterMode,
  MipmapMode,
  PaintStyle,
  Skia,
  TextAlign,
  TileMode,
  type SkCanvas,
  type SkImage,
  type SkParagraph,
  type SkRect,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';

import { presetById, type FilmPreset } from '@/constants/presets';
import {
  aspectValue,
  formatAddress,
  formatAltitude,
  formatCoords,
  formatDate,
  formatExactCoords,
  formatFilmDate,
  formatFilmTime,
  formatHeading,
  formatLatitude,
  formatLongitude,
  formatTime,
} from './formatters';
import type { AspectRatio, OverlayConfig, Telemetry } from './types';

/**
 * One drawing routine serves the viewfinder, the capture sheet and the full-resolution file,
 * so what is shown is what is saved. All coordinates are output pixels; a preview scales the
 * canvas. Sizes are in `u`, one hundredth of the photo's short side.
 */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Layout {
  width: number;
  height: number;
  /** Where the photo sits. It equals the whole canvas unless the preset has a frame around it. */
  photo: Box;
}

export interface Scene {
  layout: Layout;
  overlay: OverlayConfig;
  telemetry: Telemetry;
  note: string;
  fonts: SkTypefaceFontProvider;
  /** Average brightness (0 to 1) of part of the photo. Without it, Auto uses the dark panel. */
  brightness?: (area: Box) => number;
}

const LCD = '#FF8A2B';

const rectOf = (b: Box): SkRect => Skia.XYWHRect(b.x, b.y, b.width, b.height);
const unitOf = (photo: Box) => Math.min(photo.width, photo.height) / 100;

/** Largest centred area of the requested shape, keeping the way the phone was held. */
export function cropFor(width: number, height: number, aspect: AspectRatio): Box {
  const long = aspectValue[aspect];
  const target = width > height ? long : 1 / long;
  const w = Math.round(Math.min(width, height * target));
  const h = Math.round(Math.min(height, width / target));
  return { x: Math.round((width - w) / 2), y: Math.round((height - h) / 2), width: w, height: h };
}

export function layoutFor(photoWidth: number, photoHeight: number, preset: FilmPreset): Layout {
  if (preset.frame !== 'instant') {
    return {
      width: photoWidth,
      height: photoHeight,
      photo: { x: 0, y: 0, width: photoWidth, height: photoHeight },
    };
  }
  const short = Math.min(photoWidth, photoHeight);
  const margin = Math.round(short * 0.06);
  return {
    width: photoWidth + margin * 2,
    height: photoHeight + margin + Math.round(short * 0.25),
    photo: { x: margin, y: margin, width: photoWidth, height: photoHeight },
  };
}

export function drawPhoto(canvas: SkCanvas, image: SkImage, crop: Box, photo: Box, preset: FilmPreset) {
  const paint = Skia.Paint();
  if (preset.matrix) paint.setColorFilter(Skia.ColorFilter.MakeMatrix(preset.matrix));
  canvas.drawImageRectOptions(image, rectOf(crop), rectOf(photo), FilterMode.Linear, MipmapMode.Linear, paint);
}

/** Light, vignette, grain, frame and guide lines: everything that does not change with the clock. */
export function drawFinish(
  canvas: SkCanvas,
  scene: Pick<Scene, 'layout' | 'overlay' | 'telemetry' | 'fonts'>,
  /** Over the live camera there is nothing to blend with, so light and grain are drawn fainter. */
  live = false,
) {
  const strength = live ? 0.3 : 1;
  const { layout } = scene;
  const { photo } = layout;
  const preset = presetById(scene.overlay.presetId);
  const area = rectOf(photo);
  const reach = Math.hypot(photo.width, photo.height) / 2;

  if (preset.warmLight > 0) {
    const paint = Skia.Paint();
    paint.setBlendMode(BlendMode.SoftLight);
    paint.setShader(
      Skia.Shader.MakeRadialGradient(
        Skia.Point(photo.x + photo.width * 0.8, photo.y + photo.height * 0.1),
        reach * 1.6,
        [Skia.Color(`rgba(255,190,110,${preset.warmLight * 2 * strength})`), Skia.Color('rgba(255,160,90,0)')],
        [0, 1],
        TileMode.Clamp,
      ),
    );
    canvas.drawRect(area, paint);
  }

  if (preset.vignette > 0) {
    const paint = Skia.Paint();
    paint.setShader(
      Skia.Shader.MakeRadialGradient(
        Skia.Point(photo.x + photo.width / 2, photo.y + photo.height / 2),
        reach,
        [0, 0.22, 1].map((k) => Skia.Color(`rgba(0,0,0,${preset.vignette * k})`)),
        [0.3, 0.68, 1],
        TileMode.Clamp,
      ),
    );
    canvas.drawRect(area, paint);
  }

  if (preset.grain > 0) {
    const frequency = 2.6 / unitOf(photo);
    const paint = Skia.Paint();
    paint.setBlendMode(BlendMode.Overlay);
    paint.setShader(Skia.Shader.MakeFractalNoise(frequency, frequency, 2, 7, 0, 0));
    // One noise channel, spread around mid grey, fully opaque before the grain strength.
    const k = 1.9;
    const lift = 0.5 - 0.5 * k;
    paint.setColorFilter(
      Skia.ColorFilter.MakeMatrix([k, 0, 0, 0, lift, k, 0, 0, 0, lift, k, 0, 0, 0, lift, 0, 0, 0, 0, preset.grain * strength]),
    );
    canvas.drawRect(area, paint);
  }

  if (preset.frame === 'instant') {
    const paper = Skia.Paint();
    paper.setColor(Skia.Color('#F6F4EE'));
    canvas.save();
    canvas.clipRect(area, ClipOp.Difference, true);
    canvas.drawRect(Skia.XYWHRect(0, 0, layout.width, layout.height), paper);
    canvas.restore();
    const edge = Skia.Paint();
    edge.setStyle(PaintStyle.Stroke);
    edge.setStrokeWidth(unitOf(photo) * 0.25);
    edge.setColor(Skia.Color('rgba(0,0,0,0.16)'));
    canvas.drawRect(area, edge);
  }

  if (preset.frame === 'blueprint') drawBlueprint(canvas, scene);
}

function drawBlueprint(
  canvas: SkCanvas,
  { layout: { photo }, overlay, telemetry, fonts }: Pick<Scene, 'layout' | 'overlay' | 'telemetry' | 'fonts'>,
) {
  const u = unitOf(photo);
  const inset = 3.2 * u;
  const [l, t, r, b] = [photo.x + inset, photo.y + inset, photo.x + photo.width - inset, photo.y + photo.height - inset];
  const line = Skia.Paint();
  line.setAntiAlias(true);
  line.setStyle(PaintStyle.Stroke);
  line.setStrokeWidth(0.22 * u);
  line.setColor(Skia.Color('rgba(222,238,250,0.8)'));
  canvas.drawRect(Skia.XYWHRect(l, t, r - l, b - t), line);

  const tick = (r - l) / 20;
  for (let i = 1, x = l + tick; x < r - tick / 2; i++, x += tick) {
    const size = (i % 5 === 0 ? 2 : 1) * u;
    canvas.drawLine(x, t, x, t + size, line);
    canvas.drawLine(x, b, x, b - size, line);
  }
  for (let i = 1, y = t + tick; y < b - tick / 2; i++, y += tick) {
    const size = (i % 5 === 0 ? 2 : 1) * u;
    canvas.drawLine(l, y, l + size, y, line);
    canvas.drawLine(r, y, r - size, y, line);
  }

  const [cx, cy] = [photo.x + photo.width / 2, photo.y + photo.height / 2];
  const [gap, arm] = [1.6 * u, 6 * u];
  canvas.drawLine(cx - arm, cy, cx - gap, cy, line);
  canvas.drawLine(cx + gap, cy, cx + arm, cy, line);
  canvas.drawLine(cx, cy - arm, cx, cy - gap, line);
  canvas.drawLine(cx, cy + gap, cx, cy + arm, line);

  if (!overlay.fields.coords || telemetry.latitude === null || telemetry.longitude === null) return;
  const label = (text: string) => {
    const p = paragraph(fonts, text, { family: 'mono', size: 2 * u, color: 'rgba(222,238,250,0.95)' });
    p.layout(photo.width);
    return p;
  };
  // Printed on the edge away from the HUD, so the two never collide.
  const y = overlay.corner[0] === 't' ? b - 5.4 * u : t + 2.8 * u;
  const lat = label(formatLatitude(telemetry.latitude, overlay.coordFormat));
  const lng = label(formatLongitude(telemetry.longitude, overlay.coordFormat));
  lat.paint(canvas, l + 3 * u, y);
  lng.paint(canvas, r - 3 * u - lng.getLongestLine(), y);
}

type Family = 'medium' | 'strong' | 'mono' | 'hand' | 'lcd';

interface TextOptions {
  family: Family;
  size: number;
  color: string;
  align?: TextAlign;
  maxLines?: number;
  shadow?: { color: string; blur: number };
}

function paragraph(fonts: SkTypefaceFontProvider, text: string, o: TextOptions): SkParagraph {
  const color = Skia.Color(o.color);
  return Skia.ParagraphBuilder.Make({ textAlign: o.align ?? TextAlign.Left, maxLines: o.maxLines ?? 1, ellipsis: '…' }, fonts)
    .pushStyle({
      // `medium` is second so symbols missing from the display faces still use a bundled font.
      fontFamilies: [o.family, 'medium'],
      fontSize: o.size,
      color,
      ...(o.shadow && {
        shadows: [{ color: Skia.Color(o.shadow.color), blurRadius: o.shadow.blur, offset: Skia.Point(0, 0) }],
      }),
    })
    .addText(text)
    .build();
}

interface Row extends Omit<TextOptions, 'align' | 'color' | 'shadow'> {
  text: string;
  tone: 'main' | 'quiet';
  gapBefore: number;
}

function hudRows({ overlay, telemetry, note }: Scene, u: number, film: boolean): Row[] {
  const { fields } = overlay;
  const framed = presetById(overlay.presetId).frame === 'instant';
  const rows: Row[] = [];
  const add = (text: string | null | false, row: Omit<Row, 'text'>) => {
    if (text) rows.push({ ...row, text });
  };

  if (film) {
    const stamp = [
      fields.date && formatFilmDate(telemetry, overlay.dateFormat),
      fields.time && formatFilmTime(telemetry, overlay.hour12),
    ].filter(Boolean);
    add(stamp.join('  '), { family: 'lcd', size: 4 * u, tone: 'main', gapBefore: 0 });
  } else {
    add(fields.time && formatTime(telemetry, overlay.hour12), { family: 'strong', size: 8 * u, tone: 'main', gapBefore: 0 });
    // The instant frame prints the date and place on its margin instead.
    add(fields.date && !framed && formatDate(telemetry, overlay.dateFormat), {
      family: 'medium',
      size: 3.6 * u,
      tone: 'main',
      gapBefore: 0,
    });
  }
  add(fields.address && !framed && formatAddress(telemetry), {
    family: 'medium',
    size: 3.3 * u,
    tone: 'main',
    gapBefore: 1.2 * u,
    maxLines: 2,
  });
  if (overlay.exactCoords) {
    formatExactCoords(telemetry)?.forEach((line, i) =>
      add(line, { family: 'mono', size: 3.2 * u, tone: 'main', gapBefore: (i ? 0.3 : 1.2) * u }),
    );
  } else {
    add(fields.coords && formatCoords(telemetry, overlay.coordFormat), {
      family: 'mono',
      size: 2.8 * u,
      tone: 'quiet',
      gapBefore: 1.2 * u,
    });
  }
  add(
    [fields.altitude && formatAltitude(telemetry.altitude), fields.heading && formatHeading(telemetry.heading)]
      .filter(Boolean)
      .join('   '),
    { family: 'mono', size: 2.8 * u, tone: 'quiet', gapBefore: 0.5 * u },
  );
  add(overlay.showNote && !framed && note.trim(), {
    family: 'strong',
    size: 3.6 * u,
    tone: 'main',
    gapBefore: 1.6 * u,
    maxLines: 2,
  });
  add(overlay.watermark.trim(), { family: 'medium', size: 2.6 * u, tone: 'quiet', gapBefore: 1.2 * u });
  return rows;
}

/** Draws the HUD and returns the area it covers, or null when there is nothing to show. */
export function drawHud(canvas: SkCanvas, scene: Scene): Box | null {
  const { layout, overlay, fonts } = scene;
  const { photo } = layout;
  const preset = presetById(overlay.presetId);
  const u = unitOf(photo);

  if (preset.frame === 'instant') drawInstantCaption(canvas, scene, u);

  const film = overlay.hudStyle === 'film';
  const rows = hudRows(scene, u, film);
  if (!rows.length) return null;
  if (rows[0]) rows[0].gapBefore = 0;

  // Measure first: the panel hugs its longest line.
  const maxWidth = Math.min(photo.width * 0.72, 76 * u);
  const measured = rows.map((row) => {
    const p = paragraph(fonts, row.text, { ...row, color: '#fff' });
    p.layout(maxWidth);
    return { width: p.getLongestLine(), height: p.getHeight() };
  });
  const textWidth = Math.min(maxWidth, Math.ceil(Math.max(...measured.map((m) => m.width)) + 0.5 * u));
  const textHeight = rows.reduce((sum, row, i) => sum + row.gapBefore + measured[i]!.height, 0);

  const auto = overlay.hudStyle === 'auto';
  const panel = auto || overlay.hudStyle === 'dark' || overlay.hudStyle === 'light';
  const padding = panel ? 3.2 * u : 0;
  const margin = (preset.frame === 'blueprint' ? 7.5 : panel ? 4 : 5) * u;
  const box: Box = { x: 0, y: 0, width: textWidth + padding * 2, height: textHeight + padding * 2 };
  const right = overlay.corner[1] === 'r';
  box.x = right ? photo.x + photo.width - margin - box.width : photo.x + margin;
  box.y = overlay.corner[0] === 'b' ? photo.y + photo.height - margin - box.height : photo.y + margin;

  const behind = scene.brightness?.(box) ?? 0;
  const light = overlay.hudStyle === 'light' || (auto && scene.brightness !== undefined && behind < 0.4);
  if (panel) drawPanel(canvas, box, u, light);
  else drawScrim(canvas, box, photo);

  const ink = film ? LCD : light ? '#101314' : '#FFFFFF';
  const quiet = film ? LCD : light ? 'rgba(16,19,20,0.72)' : 'rgba(255,255,255,0.78)';
  const shadow = panel
    ? undefined
    : film
      ? { color: 'rgba(255,90,0,0.75)', blur: 1.1 * u }
      : { color: 'rgba(0,0,0,0.65)', blur: 1 * u };

  let y = box.y + padding;
  rows.forEach((row, i) => {
    y += row.gapBefore;
    const p = paragraph(fonts, row.text, {
      ...row,
      color: row.tone === 'main' ? ink : quiet,
      align: right ? TextAlign.Right : TextAlign.Left,
      shadow,
    });
    p.layout(textWidth);
    p.paint(canvas, box.x + padding, y);
    y += measured[i]!.height;
  });
  return box;
}

function drawPanel(canvas: SkCanvas, box: Box, u: number, light: boolean) {
  const area = rectOf(box);
  const shape = Skia.RRectXY(area, 3 * u, 3 * u);

  canvas.save();
  canvas.clipRRect(shape, ClipOp.Intersect, true);
  canvas.saveLayer(undefined, area, Skia.ImageFilter.MakeBlur(2.4 * u, 2.4 * u, TileMode.Mirror, null));
  const fill = Skia.Paint();
  fill.setColor(Skia.Color(light ? 'rgba(250,251,249,0.66)' : 'rgba(14,16,17,0.5)'));
  canvas.drawRect(area, fill);
  canvas.restore();
  canvas.restore();

  const edge = Skia.Paint();
  edge.setAntiAlias(true);
  edge.setStyle(PaintStyle.Stroke);
  edge.setStrokeWidth(0.2 * u);
  edge.setColor(Skia.Color(light ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.2)'));
  canvas.drawRRect(shape, edge);
}

/** A soft shade behind loose text, so it reads on bright or busy photos. */
function drawScrim(canvas: SkCanvas, box: Box, photo: Box) {
  const reach = Math.max(box.width, box.height * 1.4) * 0.95;
  const paint = Skia.Paint();
  paint.setShader(
    Skia.Shader.MakeRadialGradient(
      Skia.Point(box.x + box.width / 2, box.y + box.height / 2),
      reach,
      [0.62, 0.48, 0].map((a) => Skia.Color(`rgba(0,0,0,${a})`)),
      [0, 0.45, 1],
      TileMode.Clamp,
    ),
  );
  canvas.drawRect(rectOf(photo), paint);
}

function drawInstantCaption(canvas: SkCanvas, { layout, overlay, telemetry, note, fonts }: Scene, u: number) {
  const { photo } = layout;
  const width = photo.width - 4 * u;
  const x = photo.x + 2 * u;
  const top = photo.y + photo.height;
  const caption = overlay.showNote ? note.trim() : '';
  const facts = [
    overlay.fields.date && formatDate(telemetry, overlay.dateFormat),
    overlay.fields.address && formatAddress(telemetry),
  ]
    .filter(Boolean)
    .join('   ');

  const space = layout.height - top;
  const parts: SkParagraph[] = [];
  if (caption) parts.push(paragraph(fonts, caption, { family: 'hand', size: 9.5 * u, color: '#24282B', align: TextAlign.Center }));
  if (facts) parts.push(paragraph(fonts, facts, { family: 'medium', size: 3.1 * u, color: '#6A6E70', align: TextAlign.Center }));
  parts.forEach((p) => p.layout(width));
  const total = parts.reduce((sum, p) => sum + p.getHeight(), 0);
  let y = top + (space - total) / 2 - 0.6 * u;
  for (const p of parts) {
    p.paint(canvas, x, y);
    y += p.getHeight();
  }
}

export function drawScene(canvas: SkCanvas, image: SkImage, crop: Box, scene: Scene) {
  drawPhoto(canvas, image, crop, scene.layout.photo, presetById(scene.overlay.presetId));
  drawFinish(canvas, scene);
  drawHud(canvas, scene);
}
