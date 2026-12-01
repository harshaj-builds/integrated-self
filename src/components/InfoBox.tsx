import { StyleSheet, View, type ViewProps } from 'react-native';
import { colors, radius, spacing } from '@/theme';

/** Lavender note box used under questions and on the wheel reveal. */
export function InfoBox({ style, ...rest }: ViewProps) {
  return <View style={[styles.box, style]} {...rest} />;
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.tint, borderRadius: radius.lg, padding: spacing.lg },
});
