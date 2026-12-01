import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing, type } from '@/theme';

type Props = { label: string; selected: boolean; onPress: () => void };

/** Radio option card (Baseline question, tests). */
export function OptionRow({ label, selected, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      style={[styles.card, selected && styles.selected]}
    >
      <View style={[styles.ring, selected && styles.ringOn]}>{selected ? <View style={styles.dot} /> : null}</View>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  selected: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.selectedFill, paddingHorizontal: spacing.lg - 1 },
  ring: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.control, alignItems: 'center', justifyContent: 'center' },
  ringOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.onPrimary },
  label: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: type.body, color: colors.text },
});
