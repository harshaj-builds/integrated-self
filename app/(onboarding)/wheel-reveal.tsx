import { Redirect, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button, FunctionBadge, InfoBox, Screen, StepHeader, t, Wheel } from '@/components';
import { supabase } from '@/db/client';
import {
  decideFocus, FUNCTIONS, FUNCTION_NAMES, mainFour, rawStage, scoreBaseline, STAGE_NAMES,
  type FunctionCode, type Snapshots, type Stage,
} from '@/engine';
import { cachedConfig } from '@/lib/config';
import { afterSignIn } from '@/onboarding/flow';
import { readLocal } from '@/onboarding/store';
import { colors, fonts, radius, spacing, type } from '@/theme';
import { track } from '@/telemetry/analytics';

/** Starting wheel from local answers, with the shared engine. Nothing leaves the device. */
function localWheel() {
  const local = readLocal();
  if (!local?.type || !local.baseline?.completedAt) return null;
  const cfg = cachedConfig();
  const byFn: Partial<Record<FunctionCode, number[]>> = {};
  for (const item of local.baseline.items) {
    const a = local.baseline.answers[item.id];
    if (a) (byFn[item.function] ??= []).push(a.value);
  }
  const results = scoreBaseline(byFn, cfg);
  const states = Object.fromEntries(
    FUNCTIONS.map((f) => {
      const r = results[f];
      return [f, r?.status === 'complete' ? { measured: true, stage: rawStage(r.T), score: r.T } : { measured: false, stage: null, score: null }];
    }),
  ) as Snapshots;
  const focus = decideFocus({ type: local.type, states, current: null, today: '', isWeekBoundary: false, cfg });
  return { type: local.type, states, focus: focus.function, cfg };
}

// docs/mockups/Starting wheel reveal.png
export default function WheelReveal() {
  const w = useMemo(localWheel, []);
  const [busy, setBusy] = useState(false);
  if (!w) return <Redirect href="/baseline" />;

  async function onSave() {
    track('onboarding_step_completed', { step: 'wheel' });
    const { data } = await supabase.auth.getSession();
    if (!data.session) return router.push('/save-progress');
    // Already signed in (came back to finish onboarding): upload now.
    setBusy(true);
    try {
      router.replace(await afterSignIn());
    } catch (e) {
      Alert.alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const focusName = `${FUNCTION_NAMES[w.focus]} (${w.focus})`;

  return (
    <Screen footer={<Button label="Save my wheel" loading={busy} onPress={onSave} />}>
      <StepHeader label="Step 2 of 4 · Your starting wheel" step={2} />
      <Text style={[t.title, styles.title]} accessibilityRole="header">Here is where you start</Text>
      <Text style={t.lead}>From your 12 answers. This is a starting point, and it moves as you practice.</Text>

      <Wheel states={w.states} focus={null} cfg={w.cfg} size={232} />

      <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.legendItem}><View style={styles.dot} /><Text style={styles.legendText}>Measured</Text></View>
        <View style={styles.legendItem}><View style={styles.dashed} /><Text style={styles.legendText}>Not measured yet</Text></View>
      </View>

      <View style={styles.grid}>
        {mainFour(w.type).map((f) => (
          <View key={f} style={styles.card} accessible accessibilityLabel={`${FUNCTION_NAMES[f]} (${f}), ${STAGE_NAMES[w.states[f].stage as Stage]}`}>
            <FunctionBadge code={f} shape="circle" size={32} />
            <View style={styles.cardText}>
              <Text style={styles.cardName}>{FUNCTION_NAMES[f]}</Text>
              <Text style={styles.cardStage}>{STAGE_NAMES[w.states[f].stage as Stage]}</Text>
            </View>
          </View>
        ))}
      </View>

      <InfoBox style={styles.focusBox}>
        <Text style={styles.focusText}>
          <Text style={styles.focusStrong}>{`Your first focus is ${focusName},`}</Text>
          {' the lowest of your main four. The four open circles sit outside your main stack. You can measure them later from your wheel.'}
        </Text>
      </InfoBox>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.sm },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary },
  dashed: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.control },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 2 },
  card: {
    flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
  },
  cardText: { flex: 1 },
  focusBox: { padding: spacing.md + 2 },
  focusText: { fontFamily: fonts.body, fontSize: type.caption + 1, lineHeight: 20, color: colors.text },
  focusStrong: { fontFamily: fonts.bodySemiBold, fontSize: type.caption + 1, lineHeight: 20, color: colors.text },
  cardName: { fontFamily: fonts.bodySemiBold, fontSize: type.caption + 1, color: colors.text },
  cardStage: { fontFamily: fonts.body, fontSize: type.caption, color: colors.textSecondary },
  legendText: { fontFamily: fonts.body, fontSize: type.caption, color: colors.textSecondary },
});
