import { StyleSheet, View } from 'react-native';
import { colors, radius } from '@/theme';

/** Stages 1 to 5 per docs/spec.md "Stages". `null` means not measured, which is not stage 1. */
export type Stage = 1 | 2 | 3 | 4 | 5;

type Props = { stage: Stage | null; color?: string };

/** Five short dashes, filled up to the stage (docs/mockups/Wheel.png rows). */
export function StageBar({ stage, color = colors.primary }: Props) {
  return (
    <View
      style={styles.row}
      accessibilityRole="progressbar"
      accessibilityValue={stage === null ? undefined : { min: 1, max: 5, now: stage }}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={[styles.seg, { backgroundColor: stage !== null && i <= stage ? color : colors.track }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  seg: { width: 18, height: 4, borderRadius: radius.pill },
});
