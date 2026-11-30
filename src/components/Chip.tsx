import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts, minTapTarget, radius, spacing } from '@/theme';

type Props = { label: string; selected?: boolean; onPress?: () => void };

// Placeholder. Match docs/mockups before using in a real screen.
export function Chip({ label, selected = false, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.base, selected && styles.selected]}
    >
      <Text style={[styles.label, selected && styles.labelSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTapTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    justifyContent: 'center',
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  label: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  labelSelected: { color: colors.onPrimary },
});
