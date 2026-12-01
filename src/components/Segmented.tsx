import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';

type Props<K extends string> = { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void; label: string };

/** Pill segmented control (Wheel "Now / Now vs. a month ago", function detail tabs). */
export function Segmented<K extends string>({ options, value, onChange, label }: Props<K>) {
  return (
    <View style={styles.track} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key} onPress={() => onChange(o.key)} style={[styles.seg, on && styles.on]}
            accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={o.label}
          >
            <Text style={[styles.text, on && styles.textOn]} numberOfLines={1}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', backgroundColor: colors.tint, borderRadius: radius.md + 2, padding: 4, gap: 4 },
  seg: { flex: 1, minHeight: minTapTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md - 2, paddingHorizontal: spacing.sm },
  on: { backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  text: { fontFamily: fonts.bodyMedium, fontSize: type.body, color: colors.textSecondary },
  textOn: { fontFamily: fonts.bodySemiBold, color: colors.text },
});
