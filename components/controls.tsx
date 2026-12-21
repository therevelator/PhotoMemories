import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Switch, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fonts, HIT, type } from '@/constants/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export const tick = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
};

export function IconButton({
  icon,
  label,
  onPress,
  color = colors.text,
  size = 22,
  children,
}: {
  icon?: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  size?: number;
  children?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tick();
        onPress();
      }}
      style={({ pressed }) => [styles.icon, pressed && styles.pressed]}
    >
      {icon ? <Ionicons name={icon} size={size} color={color} /> : children}
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  kind = 'secondary',
  busy = false,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
  busy?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const ink = kind === 'primary' ? colors.ink : kind === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.button, kind === 'primary' && styles.primary, pressed && styles.pressed, style]}
    >
      {busy ? <ActivityIndicator color={ink} /> : icon ? <Ionicons name={icon} size={18} color={ink} /> : null}
      <Text style={[styles.buttonText, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={6}
      onPress={() => {
        tick();
        onPress();
      }}
      style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && styles.pressed]}
    >
      <Text style={[styles.chipText, selected && { color: colors.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function SwitchRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={type.body}>{label}</Text>
        {hint ? <Text style={type.small}>{hint}</Text> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.lcd, false: colors.field }}
        thumbColor={colors.text}
        ios_backgroundColor={colors.field}
      />
    </View>
  );
}

export function EmptyState({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <Text style={type.title}>{title}</Text>
      <Text style={[type.body, { color: colors.textMuted }]}>{body}</Text>
      {children ? <View style={{ marginTop: 12, gap: 12 }}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  icon: { minWidth: HIT, height: HIT, alignItems: 'center', justifyContent: 'center' },
  button: {
    minHeight: 50,
    paddingHorizontal: 20,
    borderRadius: 14,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.field,
  },
  primary: { backgroundColor: colors.text },
  buttonText: { fontFamily: fonts.strong, fontSize: 16 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center', backgroundColor: colors.field },
  chipOn: { backgroundColor: colors.text },
  chipText: { fontFamily: fonts.strong, fontSize: 14, color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56, paddingVertical: 8 },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: 32, gap: 8 },
});
