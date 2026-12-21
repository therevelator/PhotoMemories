export const colors = {
  ink: '#0B0C0D',
  raised: '#151718',
  field: '#1E2122',
  text: '#F2F3F1',
  textMuted: '#A3A8A7',
  hairline: 'rgba(255,255,255,0.12)',
  glass: 'rgba(16,18,19,0.62)',
  lcd: '#FF8A2B',
  danger: '#FF6B5E',
};

export const fonts = {
  body: 'Barlow-Medium',
  strong: 'Barlow-SemiBold',
  mono: 'B612Mono',
};

export const type = {
  title: { fontFamily: fonts.strong, fontSize: 24, lineHeight: 30, color: colors.text },
  heading: { fontFamily: fonts.strong, fontSize: 17, lineHeight: 22, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.text },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.textMuted },
  data: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 19, color: colors.text },
} as const;

/** Minimum comfortable touch target. */
export const HIT = 44;
