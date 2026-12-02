import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, ErrorView, InfoBox, LoadingView, OptionRow, ProgressBar, Screen, StepHeader, t } from '@/components';
import { mainFour, type PersonalityType } from '@/engine';
import { cachedConfig } from '@/lib/config';
import { useAsync } from '@/lib/useAsync';
import { loadItems } from '@/onboarding/items';
import { newKey, readLocal, shuffle, writeLocal, type LocalOnboarding } from '@/onboarding/store';
import { colors, fonts, spacing, type } from '@/theme';
import { track } from '@/telemetry/analytics';

const SECONDS_PER_QUESTION = 10; // "a 2-minute baseline" across 12 questions

/** Picks 3 items for each of the main four and shuffles them once. */
async function prepare(ty: PersonalityType): Promise<NonNullable<LocalOnboarding['baseline']>> {
  const existing = readLocal()?.baseline;
  if (existing?.items.length) return existing;
  const per = cachedConfig().baselineItemsPerFunction;
  const all = await loadItems('baseline');
  const chosen = mainFour(ty).flatMap((f) => all.filter((i) => i.function === f).slice(0, per));
  if (chosen.length < per * 4) throw new Error('Not enough baseline questions');
  const baseline = { sessionId: newKey(), items: shuffle(chosen), answers: {}, index: 0 };
  writeLocal((cur) => ({ ...cur, baseline }));
  return baseline;
}

// docs/mockups/Baseline question.png
export default function Baseline() {
  const ty = readLocal()?.type ?? null;
  const q = useAsync(() => (ty ? prepare(ty) : Promise.reject(new Error('No type'))), [ty]);
  const [index, setIndex] = useState(() => readLocal()?.baseline?.index ?? 0);
  const [answers, setAnswers] = useState(() => readLocal()?.baseline?.answers ?? {});

  if (!ty) return <Redirect href="/type-picker" />;
  if (q.loading) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;

  const items = q.data.items;
  const item = items[index]!;
  const chosen = answers[item.id]?.value;
  const left = (items.length - index) * SECONDS_PER_QUESTION;

  function answer(value: number) {
    // Saved on the device as each answer is given, so the baseline resumes.
    const prev = answers[item.id];
    const next = { ...answers, [item.id]: { value, key: prev?.key ?? newKey(), at: new Date().toISOString() } };
    setAnswers(next);
    writeLocal((cur) => ({ ...cur, baseline: { ...cur.baseline!, answers: next, index } }));
  }

  function go(to: number) {
    setIndex(to);
    writeLocal((cur) => ({ ...cur, baseline: { ...cur.baseline!, index: to } }));
  }

  function next() {
    if (index + 1 < items.length) return go(index + 1);
    writeLocal((cur) => ({ ...cur, baseline: { ...cur.baseline!, completedAt: new Date().toISOString() } }));
    track('onboarding_step_completed', { step: 'baseline' });
    router.push('/wheel-reveal');
  }

  return (
    <Screen
      footer={
        <>
          <InfoBox>
            <Text style={t.note}>Answers ask when you notice, which is how we place you on each function's five stages.</Text>
          </InfoBox>
          <View style={styles.buttons}>
            <Button label="Back" variant="secondary" style={styles.back} onPress={() => (index === 0 ? router.back() : go(index - 1))} />
            <Button label="Next" style={styles.next} disabled={chosen === undefined} onPress={next} />
          </View>
        </>
      }
    >
      <StepHeader label="Step 2 of 4 · Baseline" step={2} onBack={() => router.back()} centered />
      <View style={styles.meta}>
        <Text style={styles.metaText}>{`Question ${index + 1} of ${items.length}`}</Text>
        <Text style={styles.metaText}>{`About ${left} sec left`}</Text>
      </View>
      <ProgressBar value={(index + 1) / items.length} />
      <Text style={[t.title, styles.title]} accessibilityRole="header">{item.stem}</Text>
      <Text style={t.lead}>Think of the last few times this happened.</Text>
      <View style={styles.options} accessibilityRole="radiogroup">
        {item.options.map((o) => (
          <OptionRow key={o.label} label={o.label} selected={chosen === o.level} onPress={() => answer(o.level!)} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', marginTop: spacing.sm },
  metaText: { fontFamily: fonts.body, fontSize: type.small, color: colors.textSecondary },
  title: { marginTop: spacing.md },
  options: { gap: spacing.md, marginTop: spacing.xs },
  buttons: { flexDirection: 'row', gap: spacing.md },
  back: { flex: 1 },
  next: { flex: 2 },
});
