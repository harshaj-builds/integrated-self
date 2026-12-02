import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, ChevronLeft, ErrorView, InfoBox, LoadingView, OptionRow, ProgressBar, Screen, t } from '@/components';
import { saveTest, startTest, submitTest, type TestSession } from '@/assess/data';
import { SCREENSHOT_DRIVER } from '@/dev/screenshotDriver';
import { minutesLeft, type FunctionCode } from '@/engine';
import { useAsync } from '@/lib/useAsync';
import { newKey } from '@/onboarding/store';
import { colors, fonts, functionColors, minTapTarget, spacing, type } from '@/theme';
import { track } from '@/telemetry/analytics';

// docs/mockups/Fe test question.png. Answers are saved on the phone as they are given and sent
// only when all are answered, so Back can change one. "Save for later" and "<" keep progress.
export default function Test() {
  const params = useLocalSearchParams<{ function?: string; q?: string; stem?: string; value?: string }>();
  const fn = params.function as FunctionCode;
  // Dev and screenshot builds only: ?q=5&value=1.5&stem=When%20someone opens question q with the
  // questions up to it answered and `stem` as the question text. Not saved.
  const dev = (__DEV__ || SCREENSHOT_DRIVER) && params.q ? { at: Number(params.q) - 1, stem: params.stem ?? '', value: Number(params.value ?? 1.5) } : null;
  const q = useAsync(() => startTest(fn), [fn]);
  const [s, setS] = useState<TestSession | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    if (!q.data) return;
    if (!dev) return setS(q.data.session);
    const items = [...q.data.session.items];
    const at = Math.min(dev.at, items.length - 1);
    if (dev.stem) items[at] = { ...items[at]!, stem: dev.stem };
    const answers = Object.fromEntries(items.slice(0, at + 1).map((i) => [i.id, { value: dev.value, key: newKey(), at: new Date().toISOString() }]));
    setS({ ...q.data.session, items, index: at, answers });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data]);

  if (q.loading || (q.data && !s)) return <LoadingView />;
  if (q.error || !q.data || !s) return <ErrorView error={q.error} onRetry={q.reload} />;
  if (error) return <ErrorView error={error} onRetry={() => { setError(null); finish(s); }} />;
  const cfg = q.data.cfg;
  const n = s.items.length;
  const item = s.items[s.index]!;
  const chosen = s.answers[item.id]?.value;

  function update(next: TestSession) {
    setS(next);
    saveTest(next);
  }

  function answer(value: number) {
    const prev = s!.answers[item.id];
    update({ ...s!, answers: { ...s!.answers, [item.id]: { value, key: prev?.key ?? newKey(), at: new Date().toISOString() } } });
  }

  async function finish(cur: TestSession) {
    setSending(true);
    try {
      const { event } = await submitTest(cur);
      track('test_completed', { function: cur.fn });
      router.replace({
        pathname: '/test-result',
        params: { function: cur.fn, session: cur.sessionId, ...(event ? { event: JSON.stringify(event) } : {}) },
      });
    } catch (e) {
      setError(e); // answers stay on the phone; Try again resends them
    } finally {
      setSending(false);
    }
  }

  function next() {
    if (s!.index + 1 < n) return update({ ...s!, index: s!.index + 1 });
    void finish(s!);
  }

  const close = () => router.back(); // progress is already saved

  return (
    <Screen
      footer={
        <>
          <InfoBox>
            <Text style={t.note}>
              Answers match the five stages, from not noticing to adjusting early. Each retake draws different questions from a larger bank.
            </Text>
          </InfoBox>
          <View style={styles.buttons}>
            <Button label="Back" variant="secondary" style={styles.back} disabled={sending}
              onPress={() => (s.index === 0 ? close() : update({ ...s, index: s.index - 1 }))} />
            <Button label="Next" style={styles.next} disabled={chosen === undefined} loading={sending} onPress={next} />
          </View>
        </>
      }
    >
      <View style={styles.header}>
        <Pressable onPress={close} hitSlop={8} style={styles.icon} accessibilityRole="button" accessibilityLabel="Back">
          <ChevronLeft />
        </Pressable>
        <View style={styles.titleWrap}>
          <View style={[styles.dot, { backgroundColor: functionColors[fn].fg }]} />
          <Text style={styles.heading} accessibilityRole="header">{`${fn} test`}</Text>
        </View>
        <Button label="Save for later" variant="link" onPress={close} style={styles.save} />
      </View>
      <View style={styles.meta}>
        <Text style={styles.metaText}>{`Question ${s.index + 1} of ${n}`}</Text>
        <Text style={styles.metaText}>{`About ${minutesLeft(n - s.index, cfg)} min left`}</Text>
      </View>
      <ProgressBar value={(s.index + 1) / n} />
      <Text style={[t.title, styles.title]}>{item.stem}</Text>
      <Text style={t.lead}>Think of the last few times.</Text>
      <View style={styles.options} accessibilityRole="radiogroup">
        {item.options.map((o) => (
          <OptionRow key={o.label} label={o.label} selected={chosen === o.level} onPress={() => answer(o.level!)} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', minHeight: minTapTarget },
  icon: { width: minTapTarget, height: minTapTarget, justifyContent: 'center', marginLeft: -spacing.sm },
  titleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  heading: { fontFamily: fonts.serifRegular, fontSize: type.heading + 2, color: colors.text },
  save: { paddingHorizontal: 0, marginRight: -spacing.xs },
  meta: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', marginTop: spacing.sm },
  metaText: { fontFamily: fonts.body, fontSize: type.small, color: colors.textSecondary },
  title: { marginTop: spacing.md, fontSize: 26, lineHeight: 31 },
  options: { gap: spacing.md, marginTop: spacing.xs },
  buttons: { flexDirection: 'row', gap: spacing.md },
  back: { flex: 1 },
  next: { flex: 2 },
});
