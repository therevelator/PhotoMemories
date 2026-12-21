import type { SkTypefaceFontProvider } from '@shopify/react-native-skia';

/** Families the renderer draws with. Names match `Family` in compose.ts. */
export const STAMP_FONTS = {
  medium: [require('@/assets/fonts/Barlow_500Medium.ttf')],
  strong: [require('@/assets/fonts/Barlow_600SemiBold.ttf')],
  mono: [require('@/assets/fonts/B612Mono_400Regular.ttf')],
  hand: [require('@/assets/fonts/Caveat_600SemiBold.ttf')],
  lcd: [require('@/assets/fonts/DSEG7Classic-Bold.ttf')],
};

export const UI_FONTS = {
  'Barlow-Medium': require('@/assets/fonts/Barlow_500Medium.ttf'),
  'Barlow-SemiBold': require('@/assets/fonts/Barlow_600SemiBold.ttf'),
  B612Mono: require('@/assets/fonts/B612Mono_400Regular.ttf'),
};

let provider: SkTypefaceFontProvider | null = null;

/** Set once by the root layout, before any screen mounts. */
export const setStampFonts = (p: SkTypefaceFontProvider) => {
  provider = p;
};

export function stampFonts(): SkTypefaceFontProvider {
  if (!provider) throw new Error('Stamp fonts are not loaded yet');
  return provider;
}
