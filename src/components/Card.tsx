import { StyleSheet, View, type ViewProps } from 'react-native';
import { colors, radius, spacing } from '@/theme';

type Props = ViewProps & { tone?: 'light' | 'dark' };

// Placeholder. Match docs/mockups before using in a real screen.
export function Card({ tone = 'light', style, ...rest }: Props) {
  return <View style={[styles.base, tone === 'dark' ? styles.dark : styles.light, style]} {...rest} />;
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.lg, padding: spacing.lg },
  light: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  dark: { backgroundColor: colors.darkCard },
});
