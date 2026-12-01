import { StyleSheet, View } from 'react-native';
import { colors, radius } from '@/theme';

/** Thin progress bar (0..1). Decorative: pair it with a text label for VoiceOver. */
export function ProgressBar({ value }: { value: number }) {
  return (
    <View style={styles.track} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={[styles.fill, { width: `${Math.max(0, Math.min(1, value)) * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 5, borderRadius: radius.pill, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.primary },
});
