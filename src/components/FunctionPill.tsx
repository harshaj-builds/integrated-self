import { StyleSheet, Text, View } from 'react-native';
import { fonts, functionColors, radius, spacing, type, type FunctionCode } from '@/theme';

/** Tinted pill with a dot: "Fe · Connection · your growth edge". */
export function FunctionPill({ fn, label }: { fn: FunctionCode; label: string }) {
  const c = functionColors[fn];
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }]}>
      <View style={[styles.dot, { backgroundColor: c.fg }]} />
      <Text style={[styles.text, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontFamily: fonts.bodySemiBold, fontSize: type.small },
});
