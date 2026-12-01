import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';
import { ChevronLeft } from './icons';

type Props = {
  /** e.g. "Step 1 of 4 · Your type" */
  label: string;
  step?: number;
  of?: number;
  onBack?: () => void;
  /** Baseline style: back chevron, centred label, dashes on the right. */
  centered?: boolean;
};

/** Step line with the dashed step indicator from the onboarding mockups. */
export function StepHeader({ label, step, of = 4, onBack, centered }: Props) {
  return (
    <View style={styles.row}>
      {onBack ? (
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={styles.back} hitSlop={8}>
          <ChevronLeft />
        </Pressable>
      ) : null}
      <Text style={[styles.label, centered && styles.centered]} accessibilityRole="header">
        {label}
      </Text>
      {step ? (
        <View
          style={styles.dashes}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Step ${step} of ${of}`}
          accessibilityValue={{ min: 1, max: of, now: step }}
        >
          {Array.from({ length: of }, (_, i) => (
            <View key={i} style={[styles.dash, { backgroundColor: i < step ? colors.primary : colors.track }]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTapTarget, gap: spacing.sm },
  back: { width: minTapTarget, height: minTapTarget, justifyContent: 'center', marginLeft: -spacing.md + 4 },
  label: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: type.small, color: colors.textSecondary },
  centered: { textAlign: 'center' },
  dashes: { flexDirection: 'row', gap: 4 },
  dash: { width: 16, height: 4, borderRadius: radius.pill },
});
