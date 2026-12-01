import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, FunctionBadge, Screen, StepHeader, t } from '@/components';
import { FUNCTION_NAMES, mainFour, TYPES, type PersonalityType } from '@/engine';
import { readLocal, writeLocal } from '@/onboarding/store';
import { colors, fonts, radius, spacing, type } from '@/theme';

// docs/mockups/Type picker.png
export default function TypePicker() {
  const [picked, setPicked] = useState<PersonalityType | null>(() => readLocal()?.type ?? null);

  function onContinue() {
    if (!picked) return;
    writeLocal((cur) => ({
      ...cur,
      type: picked,
      typeSource: cur.type === picked ? cur.typeSource : 'picked',
      // A different type changes the main four, so the baseline starts over.
      baseline: cur.type === picked ? cur.baseline : undefined,
    }));
    router.push('/baseline');
  }

  return (
    <Screen
      footer={
        <>
          <Button label="Not sure? Find my type in 3 minutes" variant="secondary" onPress={() => router.push('/finder')} />
          <Button label="Continue" disabled={!picked} onPress={onContinue} />
          <Text style={[t.caption, t.center]}>Next, a 2-minute baseline sets your starting wheel.</Text>
        </>
      }
    >
      <StepHeader label="Step 1 of 4 · Your type" step={1} />
      <Text style={[t.title, styles.title]} accessibilityRole="header">Which type are you?</Text>
      <Text style={t.lead}>Pick your best guess. You can change it any time in Settings.</Text>

      <View style={styles.grid} accessibilityRole="radiogroup">
        {TYPES.map((ty) => {
          const on = ty === picked;
          return (
            <Pressable
              key={ty}
              onPress={() => setPicked(ty)}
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.lg },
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
