import { StyleSheet, Text, View } from 'react-native';
import { fonts, functionColors, radius, spacing, type FunctionCode } from '@/theme';

type Props = { code: FunctionCode };

// Placeholder. Match docs/mockups before using in a real screen.
export function FunctionBadge({ code }: Props) {
  const c = functionColors[code];
  return (
    <View style={[styles.base, { backgroundColor: c.bg }]} accessibilityLabel={code}>
      <Text style={[styles.label, { color: c.fg }]}>{code}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.sm, alignSelf: 'flex-start' },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
});
