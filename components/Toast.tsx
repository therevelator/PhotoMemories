import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, type } from '@/constants/theme';
import { useStore } from '@/utils/store';
import { toastStore } from '@/utils/toast';

const native = Platform.OS !== 'web';

export function Toast() {
  const toast = useStore(toastStore, (t) => t);
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!toast) return;
    const show = Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: native }),
      Animated.delay(2600),
      Animated.timing(opacity, { toValue: 0, duration: 260, useNativeDriver: native }),
    ]);
    show.start();
    return () => show.stop();
  }, [toast, opacity]);

  if (!toast) return null;
  return (
    <Animated.View accessibilityLiveRegion="polite" style={[styles.toast, { top: insets.top + 64, opacity }]}>
      <Text style={type.body}>{toast.text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '88%',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.field,
    pointerEvents: 'none',
  },
});
