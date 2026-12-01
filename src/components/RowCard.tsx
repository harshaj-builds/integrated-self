import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';
import { ChevronRight } from './icons';

type Props = {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  line: string;
  onPress: () => void;
  /** Right side: a chevron (default) or a small action like "Start". */
  action?: string;
  accessibilityHint?: string;
};

/** Icon + title + line card used on Today. The whole card is the tap target. */
export function RowCard({ icon, iconBg, title, line, onPress, action, accessibilityHint }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${line}${action ? `. ${action}` : ''}`}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.icon, { backgroundColor: iconBg }]}>{icon}</View>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.line}>{line}</Text>
      </View>
      {action ? (
        <View style={styles.action}><Text style={styles.actionText}>{action}</Text></View>
      ) : (
        <ChevronRight />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg - 2, minHeight: minTapTarget,
    backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border,
  },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, color: colors.text },
  line: { fontFamily: fonts.body, fontSize: type.small, lineHeight: 20, color: colors.textSecondary },
  action: { minHeight: minTapTarget, paddingHorizontal: spacing.lg, borderRadius: radius.md, backgroundColor: colors.tint, justifyContent: 'center' },
  actionText: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.primary },
});
