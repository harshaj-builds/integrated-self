import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts, minTapTarget, spacing, type } from '@/theme';
import { ChevronLeft } from './icons';

/** "‹ Today", "‹ Settings", "‹ Back" (docs/mockups/Settings.png, Privacy and data.png, Delete account.png). */
export function BackLink({ label, onPress }: { label: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress ?? (() => router.back())} hitSlop={8} style={styles.back} accessibilityRole="button" accessibilityLabel={`Back to ${label}`}>
      <ChevronLeft size={22} color={colors.primary} />
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { minHeight: minTapTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start', marginLeft: -spacing.xs },
  text: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge + 1, color: colors.primary },
});
