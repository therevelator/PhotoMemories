import { useFonts as useStampFonts } from '@shopify/react-native-skia';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Toast } from '@/components/Toast';
import { colors } from '@/constants/theme';
import { setStampFonts, STAMP_FONTS, UI_FONTS } from '@/utils/fonts';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [uiReady, uiError] = useFonts(UI_FONTS);
  const provider = useStampFonts(STAMP_FONTS);
  if (provider) setStampFonts(provider);
  const ready = (uiReady || uiError) && provider;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: colors.ink }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ink } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="edit/[id]" options={{ animation: 'slide_from_bottom' }} />
        </Stack>
        <Toast />
      </View>
    </SafeAreaProvider>
  );
}
