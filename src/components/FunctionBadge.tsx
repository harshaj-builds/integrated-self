import { StyleSheet, Text, View } from 'react-native';
import { FUNCTION_NAMES } from '@/engine';
import { fonts, functionColors, radius, spacing, type FunctionCode } from '@/theme';

type Props = { code: FunctionCode; shape?: 'tag' | 'circle'; size?: number };

/** Function code on its tint. `circle` is the round badge on the wheel and reveal cards. */
export function FunctionBadge({ code, shape = 'tag', size = 44 }: Props) {
  const c = functionColors[code];
  const label = `${FUNCTION_NAMES[code]} (${code})`;
  if (shape === 'circle') {
    return (
      <View
        style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: c.bg }]}
        accessibilityLabel={label}
      >
        <Text style={[styles.label, { color: c.fg, fontSize: Math.round(size * 0.38) }]} allowFontScaling={false}>
          {code}
        </Text>
      </View>
    );
  }
  return (
    <View style={[styles.tag, { backgroundColor: c.bg }]} accessibilityLabel={label}>
      <Text style={[styles.label, { color: c.fg }]}>{code}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.sm, alignSelf: 'flex-start' },
  circle: { alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
});
