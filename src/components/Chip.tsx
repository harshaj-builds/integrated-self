import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** filled: selected is solid primary (Invite someone). outline: selected is tinted with a primary ring (Reflect). */
  variant?: 'filled' | 'outline';
  style?: StyleProp<ViewStyle>;
};

/** Pill choice (docs/mockups/Invite someone.png, Reflect.png). */
export function Chip({ label, selected = false, onPress, variant = 'filled', style }: Props) {
  const outline = variant === 'outline';
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.base, outline && styles.outlineBase, selected && (outline ? styles.outlineSelected : styles.selected), style]}
    >
      <Text style={[styles.label, selected && !outline && styles.labelSelected]} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTapTarget,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBase: { minHeight: 48, paddingHorizontal: spacing.xs },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  outlineSelected: { backgroundColor: colors.selectedFill, borderColor: colors.primary, borderWidth: 2, paddingHorizontal: spacing.xs - 1 },
  label: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.text },
  labelSelected: { color: colors.onPrimary },
});
