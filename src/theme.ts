/**
 * Design tokens. Source: docs/mockups/*.png.
 * Do not add colours here that are not in the mockups.
 */

export const colors = {
  background: '#F1EEF8',
  card: '#FFFFFF',
  border: '#E4DFF0',
  primary: '#4B3F9E',
  darkCard: '#2A2356',
  text: '#1F1A3D',
  textSecondary: '#5E5873',
  onPrimary: '#FFFFFF',
  /** Destructive actions (Delete account in docs/mockups). Same hue as Se. */
  danger: '#A8301A',
  /** Apple button fill on docs/mockups/Save your progress.png. */
  appleButton: '#1F1A3D',
} as const;

export const functionCodes = ['Ti', 'Ne', 'Si', 'Fe', 'Te', 'Ni', 'Se', 'Fi'] as const;
export type FunctionCode = (typeof functionCodes)[number];

/** Per-function colours: `fg` for text, icons and marks; `bg` for tinted fills. */
export const functionColors: Record<FunctionCode, { fg: string; bg: string }> = {
  Ti: { fg: '#1F5BB8', bg: '#DCE7FB' },
  Ne: { fg: '#9A4F06', bg: '#FCEBD6' },
  Si: { fg: '#4F5C14', bg: '#E8EDD5' },
  Fe: { fg: '#A8266A', bg: '#FBE1EE' },
  Te: { fg: '#0E6A63', bg: '#D6F0EE' },
  Ni: { fg: '#5B37B0', bg: '#E9E1FA' },
  Se: { fg: '#A8301A', bg: '#FBE0DA' },
  Fi: { fg: '#6B4129', bg: '#EFE3DA' },
};

/** Font family names as registered in app/_layout.tsx. */
export const fonts = {
  serif: 'SourceSerif4_600SemiBold',
  serifRegular: 'SourceSerif4_400Regular',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

/** Minimum tap target, in points. Every pressable must meet this. */
export const minTapTarget = 44;

export const theme = { colors, functionColors, fonts, spacing, radius, minTapTarget } as const;
export type Theme = typeof theme;
