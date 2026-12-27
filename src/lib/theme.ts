/**
 * Premium tamna paleta — matte black/charcoal pozadina, champagne gold kao jedina akcentna boja
 * (umjesto dosadašnje zelene), ostalo neutralno. Ista imena tokena kao prije, da svi ekrani koji
 * već koriste colors.* automatski dobiju novi izgled bez dodatnih izmjena.
 */
export const colors = {
  bg: '#0B0B0D',
  card: '#17171C',
  cardElevated: '#1F1F26',
  border: '#2A2A32',
  textPrimary: '#F2EEE3',
  textSecondary: '#9B98A0',
  textMuted: '#B6B3BA',

  primary: '#D4AF6A',
  primaryTint: '#2A2418',

  warning: '#E0954A',
  warningTint: '#2E2015',
  warningText: '#E0954A',

  danger: '#E0574C',
  dark: '#000000',

  success: '#6FBF83',
  successTint: '#16251A',
};

/**
 * Semantička boja stanja napretka prema cilju (0 = nema napretka, 1 = cilj postignut),
 * kao kod WHOOP/Oura — umjesto da sve uvijek bude zlatno, boja signalizira "dobro/oprez/loše".
 * Zlatna ostaje za "u tijeku" (normalno stanje), da brend i dalje bude zlatan, ne šaren.
 */
export function progressStatusColor(progress: number, { overIsBad = false }: { overIsBad?: boolean } = {}): string {
  if (overIsBad && progress > 1.15) return colors.danger;
  if (progress >= 0.9) return colors.success;
  if (progress >= 0.5) return colors.primary;
  return colors.warning;
}

/** Inter — ista obitelj fontova kao u dizajn-konceptu. Učitava se preko @expo-google-fonts/inter. */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
};

/** Jedinstvena tipografska ljestvica — koristiti umjesto ručnog fontSize/fontWeight po ekranima. */
export const typography = {
  display: { fontFamily: fonts.extrabold, fontSize: 34, lineHeight: 40 },
  h1: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30 },
  h2: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21 },
  label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
};

/** Jedinstvena ljestvica razmaka — 4px grid. */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 36 };

/** Jedinstvena ljestvica zaobljenosti rubova. */
export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 };
