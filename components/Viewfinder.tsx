import { CameraView } from 'expo-camera';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Animated, Easing, PanResponder, Platform, StyleSheet, View } from 'react-native';

import { presetById } from '@/constants/presets';
import { colors } from '@/constants/theme';
import { aspectValue } from '@/utils/formatters';
import { layoutFor, type Layout } from '@/utils/compose';
import type { AspectRatio, Corner, OverlayConfig } from '@/utils/types';
import { HUD, LiveFinish } from './HUD';

/** The largest upright composition, frame included, that fits the space. */
export function fitLayout(width: number, height: number, aspect: AspectRatio, overlay: OverlayConfig): Layout {
  const preset = presetById(overlay.presetId);
  const base = layoutFor(1000, 1000 * aspectValue[aspect], preset);
  const k = Math.min(width / base.width, height / base.height);
  return layoutFor(Math.floor(1000 * k), Math.floor(1000 * aspectValue[aspect] * k), preset);
}

/** Blend modes need Android 10. On older phones the live view keeps its natural colour. */
const canBlend = Platform.OS !== 'android' || Number(Platform.Version) >= 29;

/** `focusPoint` comes from patches/expo-camera. The third number makes a repeat tap count as new. */
type FocusPoint = [x: number, y: number, tap: number];

const spread = (touches: readonly { pageX: number; pageY: number }[]) =>
  touches.length < 2 ? 0 : Math.hypot(touches[0]!.pageX - touches[1]!.pageX, touches[0]!.pageY - touches[1]!.pageY);

export function Viewfinder({
  camera,
  layout,
  overlay,
  facing,
  flash,
  grid,
  liveFilm,
  active,
  onCorner,
}: {
  camera: RefObject<CameraView | null>;
  layout: Layout;
  overlay: OverlayConfig;
  facing: 'front' | 'back';
  flash: 'off' | 'auto' | 'on';
  grid: boolean;
  liveFilm: boolean;
  active: boolean;
  onCorner: (corner: Corner) => void;
}) {
  const { photo } = layout;
  const [zoom, setZoom] = useState(0);
  const [focus, setFocus] = useState<FocusPoint | null>(null);
  const live = useRef({ zoom, photo });
  useEffect(() => {
    live.current = { zoom, photo };
  });

  // eslint-disable-next-line react-hooks/refs -- `live` is only read when a gesture happens
  const [gestures] = useState(() => {
    let start = 0;
    let startZoom = 0;
    let pinched = false;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        start = 0;
        pinched = false;
      },
      onPanResponderMove: ({ nativeEvent }) => {
        const distance = spread(nativeEvent.touches);
        if (!distance) {
          start = 0;
          return;
        }
        if (!start) {
          start = distance;
          startZoom = live.current.zoom;
          pinched = true;
        }
        setZoom(Math.min(1, Math.max(0, startZoom + Math.log2(distance / start) * 0.25)));
      },
      onPanResponderRelease: ({ nativeEvent }, { dx, dy }) => {
        if (pinched || Math.hypot(dx, dy) > 10) return;
        const { width, height } = live.current.photo;
        setFocus([nativeEvent.locationX / width, nativeEvent.locationY / height, Date.now()]);
      },
    });
  });

  const preset = presetById(overlay.presetId);
  const frame = { position: 'absolute', left: photo.x, top: photo.y, width: photo.width, height: photo.height } as const;
  const focusProp = useMemo(() => (focus ? { focusPoint: focus } : {}), [focus]);

  return (
    <View style={{ width: layout.width, height: layout.height }}>
      <View style={[frame, styles.camera]}>
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing={facing}
          flash={flash}
          zoom={zoom}
          active={active}
          animateShutter={false}
          responsiveOrientationWhenOrientationLocked
          {...focusProp}
        />
        {liveFilm && canBlend
          ? preset.live.map((blend) => (
              <View
                key={blend.mode}
                style={[StyleSheet.absoluteFill, styles.passive, { backgroundColor: blend.color, mixBlendMode: blend.mode }]}
              />
            ))
          : null}
      </View>
      <LiveFinish layout={layout} overlay={overlay} />
      <View style={frame} {...gestures.panHandlers} accessible={false}>
        {grid ? <Grid /> : null}
        {focus ? <Reticle key={focus[2]} x={focus[0] * photo.width} y={focus[1] * photo.height} /> : null}
      </View>
      <HUD layout={layout} overlay={overlay} onCorner={onCorner} />
    </View>
  );
}

function Grid() {
  return (
    <View style={[StyleSheet.absoluteFill, styles.passive]}>
      {(['33.333%', '66.666%'] as const).map((at) => (
        <View key={at} style={StyleSheet.absoluteFill}>
          <View style={[styles.gridLine, { left: at, top: 0, bottom: 0, width: StyleSheet.hairlineWidth }]} />
          <View style={[styles.gridLine, { top: at, left: 0, right: 0, height: StyleSheet.hairlineWidth }]} />
        </View>
      ))}
    </View>
  );
}

const RETICLE = 72;

function Reticle({ x, y }: { x: number; y: number }) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 1100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [progress]);
  return (
    <Animated.View
      style={[
        styles.reticle,
        styles.passive,
        {
          left: x - RETICLE / 2,
          top: y - RETICLE / 2,
          opacity: progress.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
          transform: [{ scale: progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1.35, 1, 1] }) }],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  camera: { overflow: 'hidden', backgroundColor: '#000', isolation: 'isolate' },
  passive: { pointerEvents: 'none' },
  gridLine: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.45)' },
  reticle: {
    position: 'absolute',
    width: RETICLE,
    height: RETICLE,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.lcd,
  },
});
