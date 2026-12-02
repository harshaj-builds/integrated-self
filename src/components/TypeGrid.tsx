import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FUNCTION_NAMES, mainFour, TYPES, type PersonalityType } from '@/engine';
import { colors, fonts, radius, spacing, type } from '@/theme';
import { FunctionBadge } from './FunctionBadge';
import { t } from './typography';

/** The 16 types and the picked type's main four (docs/mockups/Type picker.png). Onboarding and Settings. */
export function TypeGrid({ picked, onPick }: { picked: PersonalityType | null; onPick: (t: PersonalityType) => void }) {
  return (
    <>
      <View style={styles.grid} accessibilityRole="radiogroup">
        {TYPES.map((ty) => {
          const on = ty === picked;
          return (
            <Pressable
              key={ty}
              onPress={() => onPick(ty)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={ty.split('').join(' ')}
              style={[styles.tile, on && styles.tileOn]}
            >
              <Text style={[styles.tileText, on && styles.tileTextOn]}>{ty}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.hint}>
        {picked ? (
          <View style={styles.four} accessible accessibilityLabel={mainFour(picked).map((f) => `${FUNCTION_NAMES[f]} (${f})`).join(', ')}>
            {mainFour(picked).map((f) => (
              <View key={f} style={styles.fn}>
                <FunctionBadge code={f} shape="circle" size={40} />
                <Text style={styles.fnName} numberOfLines={2}>{FUNCTION_NAMES[f]}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[t.secondary, t.center]}>Pick a type to see the four functions it leans on most.</Text>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 1, marginTop: spacing.xs },
  tile: {
    width: '23%', flexGrow: 1, minHeight: 44, paddingVertical: spacing.md, borderRadius: radius.md + 2,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
  },
  tileOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tileText: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.text },
  tileTextOn: { color: colors.onPrimary },
  hint: {
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, borderRadius: radius.lg,
    padding: spacing.lg, minHeight: 68, justifyContent: 'center',
  },
  four: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  fn: { flex: 1, alignItems: 'center', gap: spacing.xs },
  fnName: { fontFamily: fonts.bodyMedium, fontSize: type.caption, color: colors.text, textAlign: 'center' },
});
