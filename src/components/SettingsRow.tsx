import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { colors, fonts, radius, spacing, type } from '@/theme';
import { ChevronRight } from './icons';

/** Grouped rows (docs/mockups/Settings.png). */
export function SettingsGroup({ children }: { children: React.ReactNode }) {
  return <View style={styles.group}>{children}</View>;
}

type Props = {
  label: string;
  value?: string;
  hint?: string;
  onPress?: () => void;
  /** A switch instead of a chevron. */
  toggle?: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean };
  first?: boolean;
  right?: React.ReactNode;
};

export function SettingsRow({ label, value, hint, onPress, toggle, first, right }: Props) {
  const body = (
    <>
      <View style={styles.text}>
        <Text style={[styles.label, hint ? styles.labelStrong : null]}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      {value ? <Text style={styles.value}>{value}</Text> : null}
      {right}
      {toggle ? (
        <Switch
          value={toggle.value} onValueChange={toggle.onChange} disabled={toggle.disabled}
          trackColor={{ true: colors.primary, false: colors.primaryDisabled }} ios_backgroundColor={colors.primaryDisabled}
          accessibilityLabel={label}
        />
      ) : onPress ? (
        <ChevronRight />
      ) : null}
    </>
  );
  const style = [styles.row, !first && styles.divider];
  if (toggle || !onPress) return <View style={style}>{body}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [...style, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={value ? `${label}, ${value}` : label}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, paddingHorizontal: spacing.lg + 2, paddingVertical: spacing.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  pressed: { backgroundColor: colors.mutedFill },
  text: { flex: 1, gap: 2 },
  label: { fontFamily: fonts.bodyMedium, fontSize: type.bodyLarge, color: colors.text },
  labelStrong: { fontFamily: fonts.bodySemiBold },
  hint: { fontFamily: fonts.body, fontSize: type.small, color: colors.textSecondary },
  value: { fontFamily: fonts.body, fontSize: type.bodyLarge, color: colors.textSecondary },
});
