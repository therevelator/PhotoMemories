import { Canvas, createPicture, Picture, type SkPicture } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';

import { headingStore } from '@/hooks/useCompass';
import { fixStore } from '@/hooks/useLocationTelemetry';
import { readTelemetry } from '@/hooks/usePhotoCapture';
import { drawFinish, drawHud, type Box, type Layout } from '@/utils/compose';
import { stampFonts } from '@/utils/fonts';
import type { Corner, OverlayConfig, Telemetry } from '@/utils/types';
import { tick } from './controls';

/** Redraws at most this often, however fast the sensors report. */
const REFRESH_MS = 250;

function useLiveTelemetry(): Telemetry {
  const [telemetry, setTelemetry] = useState(readTelemetry);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      timer ??= setTimeout(() => {
        timer = null;
        setTelemetry(readTelemetry());
      }, REFRESH_MS);
    };
    const clock = setInterval(refresh, 1000);
    const stops = [fixStore.subscribe(refresh), headingStore.subscribe(refresh)];
    return () => {
      stops.forEach((stop) => stop());
      clearInterval(clock);
      if (timer) clearTimeout(timer);
    };
  }, []);
  return telemetry;
}

/** Film light, grain and frame over the live camera. Redrawn only when the look changes. */
export const LiveFinish = memo(function LiveFinish({ layout, overlay }: { layout: Layout; overlay: OverlayConfig }) {
  const telemetry = useLiveTelemetry();
  // Only the blueprint frame prints a reading, so other films keep one picture.
  const reading = overlay.presetId === 'blueprint' ? telemetry : null;
  const picture = useMemo(
    () => createPicture((canvas) => drawFinish(canvas, { layout, overlay, telemetry: reading ?? readTelemetry(), fonts: stampFonts() }, true)),
    [layout, overlay, reading],
  );
  return (
    <Canvas style={styles.canvas}>
      <Picture picture={picture} />
    </Canvas>
  );
});

const nearestCorner = (box: Box, { photo }: Layout, dx: number, dy: number): Corner => {
  const x = box.x + dx + box.width / 2 - photo.x;
  const y = box.y + dy + box.height / 2 - photo.y;
  return `${y < photo.height / 2 ? 't' : 'b'}${x < photo.width / 2 ? 'l' : 'r'}` as Corner;
};

function recordHud(layout: Layout, overlay: OverlayConfig, telemetry: Telemetry): { picture: SkPicture; box: Box | null } {
  let box: Box | null = null;
  const picture = createPicture((canvas) => {
    box = drawHud(canvas, { layout, overlay, telemetry, note: '', fonts: stampFonts() });
  });
  return { picture, box };
}

/** The live HUD. Drag it and it settles in the nearest corner. */
export function HUD({
  layout,
  overlay,
  onCorner,
}: {
  layout: Layout;
  overlay: OverlayConfig;
  onCorner: (corner: Corner) => void;
}) {
  const telemetry = useLiveTelemetry();
  const [offset] = useState(() => new Animated.ValueXY());

  const { picture, box } = useMemo(() => recordHud(layout, overlay, telemetry), [layout, overlay, telemetry]);

  const latest = useRef({ box, layout, overlay, onCorner });
  useEffect(() => {
    latest.current = { box, layout, overlay, onCorner };
  });

  // eslint-disable-next-line react-hooks/refs -- `latest` is only read when a drag ends
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: Animated.event([null, { dx: offset.x, dy: offset.y }], { useNativeDriver: false }),
      onPanResponderRelease: (_, { dx, dy }) => {
        const now = latest.current;
        const corner = now.box ? nearestCorner(now.box, now.layout, dx, dy) : now.overlay.corner;
        if (corner !== now.overlay.corner && now.box) {
          tick();
          const target = cornerPosition(now.box, now.layout, now.overlay.corner, corner);
          // Carry on from where the finger left it, now measured from the new corner.
          offset.setValue({ x: now.box.x + dx - target.x, y: now.box.y + dy - target.y });
          now.onCorner(corner);
        }
        Animated.spring(offset, { toValue: { x: 0, y: 0 }, useNativeDriver: false, bounciness: 4 }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(offset, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
      },
    }),
  );

  return (
    <Animated.View style={[styles.fill, styles.through, { transform: offset.getTranslateTransform() }]}>
      <Canvas style={styles.canvas}>
        <Picture picture={picture} />
      </Canvas>
      {box ? (
        <View
          {...pan.panHandlers}
          accessible
          accessibilityLabel="Photo information. Drag to another corner."
          style={{ position: 'absolute', left: box.x, top: box.y, width: box.width, height: box.height }}
        />
      ) : null}
    </Animated.View>
  );
}

/** Where the box will sit once it belongs to another corner: the same margins, mirrored. */
function cornerPosition(box: Box, { photo }: Layout, from: Corner, to: Corner) {
  const mirrorX = from[1] !== to[1];
  const mirrorY = from[0] !== to[0];
  return {
    x: mirrorX ? 2 * photo.x + photo.width - box.x - box.width : box.x,
    y: mirrorY ? 2 * photo.y + photo.height - box.y - box.height : box.y,
  };
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  canvas: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  through: { pointerEvents: 'box-none' },
});
