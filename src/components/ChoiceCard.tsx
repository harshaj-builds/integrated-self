import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts, radius, spacing, type } from '@/theme';

type Props = { letter: string; label: string; selected: boolean; onPress: () => void };

/** Lettered A/B choice card (Type finder). */
export function ChoiceCard({ letter, label, selected, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${letter}. ${label}`}
      style={[styles.card, selected && styles.selected]}
    >
      <Text style={styles.letter}>{letter}</Text>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  selected: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.selectedFill, padding: spacing.lg - 1 },
  letter: { fontFamily: fonts.bodySemiBold, fontSize: type.caption, color: colors.textSecondary },
  label: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, color: colors.text, lineHeight: 23 },
});
