import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button, ErrorView, FunctionPill, InfoBox, LoadingView, ModalHeader, Screen, t } from '@/components';
import type { Stage } from '@/engine';
import { useAsync } from '@/lib/useAsync';
import { colors, fonts, radius, spacing, type } from '@/theme';
import { roleBadge, whyThisOne } from '@/week/copy';
import { loadWeek, startProposed } from '@/week/data';

// docs/mockups/This week's experiment.png
export default function Experiment() {
  const q = useAsync(loadWeek, []);
  const [busy, setBusy] = useState(false);
  if (q.loading) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const d = q.data;
  const cur = d.current;
  if (!cur) return <ErrorView error={new Error('No experiment this week')} onRetry={q.reload} />;
  const e = cur.experiment;
  const fn = e.function;
  const stage = d.states[fn].stage as Stage | null;
  const phase = d.focus?.phase ?? 1;

  async function start() {
    setBusy(true);
    try {
      await startProposed(cur!, d.today);
      router.back();
    } catch (err) {
      Alert.alert((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      footer={
        <>
          {cur.status === 'proposed' ? <Button label="Start this experiment" loading={busy} onPress={start} /> : null}
          <Button label="Pick a different one" variant="link" onPress={() => router.push('/library')} />
        </>
      }
    >
      <ModalHeader />
      <FunctionPill fn={fn} label={roleBadge(fn, d.type)} />
      <Text style={t.title} accessibilityRole="header">This week's experiment</Text>

      <View style={styles.card}>
        <Text style={styles.text}>{e.text}</Text>
        <Text style={t.secondary}>{`${cur.length_days} days · log each try, even the awkward ones`}</Text>
      </View>

      <InfoBox>
        <Text style={t.note}>
          <Text style={t.noteStrong}>Why this one: </Text>
          {whyThisOne(fn, stage, phase, d.type, e)}
        </Text>
      </InfoBox>

      {e.steps.length ? (
        <>
          <Text style={[t.label, styles.planLabel]}>Your plan</Text>
          <View style={styles.plan}>
            {e.steps.map((step, i) => (
              <View key={i} style={[styles.step, i > 0 && styles.stepBorder]}>
                <View style={styles.num}><Text style={styles.numText}>{i + 1}</Text></View>
                <Text style={[t.body, styles.flex]}>{step}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, padding: spacing.xl - 4, gap: spacing.md },
  text: { fontFamily: fonts.serifRegular, fontSize: 22, lineHeight: 28, color: colors.text },
  planLabel: { marginTop: spacing.sm },
  plan: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.lg },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.lg },
  stepBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.primary },
  flex: { flex: 1 },
});
