import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { colors } from '@/constants/theme';

const liquid = isLiquidGlassAvailable();

/** Apple's glass where the system has it, a translucent panel with a lit edge everywhere else. */
export function Glass({ style, ...props }: ViewProps) {
  if (liquid) return <GlassView glassEffectStyle="regular" colorScheme="dark" style={style} {...props} />;
  return <View style={[styles.fallback, style]} {...props} />;
}

const styles = StyleSheet.create({
  fallback: { backgroundColor: colors.glass, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline },
});
