import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing, type } from '@/theme';

/** Short confirmation pinned near the bottom; hides itself after `ms`. */
export function Toast({ message, onDone, ms = 2000 }: { message: string; onDone: () => void; ms?: number }) {
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(message);
    const id = setTimeout(onDone, ms);
    return () => clearTimeout(id);
  }, [message, ms, onDone]);
  return (
    <View style={styles.wrap} pointerEvents="none">
      <View style={styles.toast} accessibilityRole="alert">
        <Text style={styles.text}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: spacing.lg, alignItems: 'center' },
  toast: { backgroundColor: colors.darkCard, borderRadius: radius.pill, paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  text: { fontFamily: fonts.bodyMedium, fontSize: type.body, color: colors.onPrimary },
});
