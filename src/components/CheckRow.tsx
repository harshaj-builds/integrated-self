import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing, type } from '@/theme';
import { CheckIcon } from './icons';

type Props = { label: string; checked: boolean; onPress: () => void };

/** Checkbox option card ("Select all that apply", docs/mockups/Weekly check-in.png). */
export function CheckRow({ label, checked, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      style={[styles.card, checked && styles.selected]}
    >
      <View style={[styles.box, checked && styles.boxOn]}>{checked ? <CheckIcon size={16} color={colors.onPrimary} /> : null}</View>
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
  box: { width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: colors.control, alignItems: 'center', justifyContent: 'center' },
  boxOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  label: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: type.body, lineHeight: 21, color: colors.text },
});
