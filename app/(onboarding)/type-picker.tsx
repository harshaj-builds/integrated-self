import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button, Screen, StepHeader, t, TypeGrid } from '@/components';
import type { PersonalityType } from '@/engine';
import { readLocal, writeLocal } from '@/onboarding/store';
import { spacing } from '@/theme';
import { track } from '@/telemetry/analytics';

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
    track('onboarding_step_completed', { step: 'type' });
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

      <TypeGrid picked={picked} onPick={setPicked} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.lg },
});
