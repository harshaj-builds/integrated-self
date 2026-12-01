import { ActivityIndicator, Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'dark' | 'link' | 'danger' | 'dangerLink';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: ButtonVariant;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Overrides the label colour (e.g. outline button on the dark Today card). */
  textColor?: string;
};

const fills: Record<ButtonVariant, { bg?: string; border?: string; text: string }> = {
  primary: { bg: colors.primary, text: colors.onPrimary },
  secondary: { bg: colors.card, border: colors.border, text: colors.text },
  dark: { bg: colors.appleButton, text: colors.onPrimary },
  link: { text: colors.primary },
  danger: { bg: colors.danger, text: colors.onPrimary },
  dangerLink: { text: colors.danger },
};

/** Full-width button. Link variants are text-only but keep a 44pt tap target. */
export function Button({ label, variant = 'primary', loading, disabled, icon, style, textColor, accessibilityLabel, ...rest }: Props) {
  const f = fills[variant];
  const isLink = variant === 'link' || variant === 'dangerLink';
  const off = disabled || loading;
  const bg = variant === 'primary' && disabled ? colors.primaryDisabled : f.bg;
  const fg = textColor ?? (variant === 'primary' && disabled ? colors.onPrimaryDisabled : f.text);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      style={({ pressed }) => [
        isLink ? styles.link : styles.base,
        bg ? { backgroundColor: bg } : null,
        f.border ? { borderWidth: 1, borderColor: f.border } : null,
        pressed && !off && styles.pressed,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon}
          <Text style={[styles.label, { color: fg }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: { minHeight: minTapTarget, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md },
  pressed: { opacity: 0.85 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  label: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, textAlign: 'center' },
});
