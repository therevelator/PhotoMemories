import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';

import { PRESETS } from '@/constants/presets';
import { colors, fonts, HIT } from '@/constants/theme';
import type { OverlayConfig, PresetId } from '@/utils/types';
import { tick } from './controls';

/** Picking a film also picks the HUD style designed for it. */
export function PresetStrip({
  value,
  onChange,
}: {
  value: PresetId;
  onChange: (change: Pick<OverlayConfig, 'presetId' | 'hudStyle'>) => void;
}) {
  const { width } = useWindowDimensions();
  const scroll = useRef<ScrollViewInstance>(null);
  const centres = useRef<Partial<Record<PresetId, number>>>({});

  const centre = (id: PresetId, animated: boolean) => {
    const x = centres.current[id];
    if (x !== undefined) scroll.current?.scrollTo({ x: x - width / 2, animated });
  };
  useEffect(() => centre(value, true));

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={{ paddingHorizontal: width / 2 - 40 }}
    >
      {PRESETS.map((p) => {
        const selected = p.id === value;
        return (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            accessibilityLabel={`${p.name} film`}
            accessibilityState={{ selected }}
            onLayout={({ nativeEvent: { layout } }) => {
              centres.current[p.id] = layout.x + layout.width / 2;
              if (selected) centre(p.id, false);
            }}
            onPress={() => {
              tick();
              onChange({ presetId: p.id, hudStyle: p.hudStyle });
            }}
            style={styles.item}
          >
            <Text style={[styles.name, selected && styles.selected]}>{p.name}</Text>
            <View style={[styles.mark, selected && { backgroundColor: colors.lcd }]} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: { flexGrow: 0 },
  item: { height: HIT, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', gap: 5 },
  name: { fontFamily: fonts.strong, fontSize: 15, color: 'rgba(242,243,241,0.62)' },
  selected: { color: colors.text },
  mark: { width: 4, height: 4, borderRadius: 2 },
});
