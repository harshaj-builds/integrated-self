import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { SCREENSHOT_DRIVER } from '@/dev/screenshotDriver';
import { StyleSheet, Text, View } from 'react-native';
import { Button, CheckRow, ErrorView, InfoBox, LoadingView, ModalHeader, Screen, t } from '@/components';
import { loadCheckin, submitCheckin } from '@/assess/data';
import { useAsync } from '@/lib/useAsync';
import { queueToast } from '@/lib/toast';
import { colors, radius, spacing } from '@/theme';
import { track } from '@/telemetry/analytics';

// docs/mockups/Weekly check-in.png. Answers stay in memory until the last question; closing discards them.
export default function CheckIn() {
  // Dev and screenshot builds only: ?q=2&stem=When%20something&pick=Fe,Ti opens a question with picks made.
  const params = useLocalSearchParams<{ q?: string; stem?: string; pick?: string }>();
  const dev = (__DEV__ || SCREENSHOT_DRIVER) && params.q ? { at: Number(params.q) - 1, stem: params.stem ?? '', pick: (params.pick ?? '').split(',') } : null;
  const d = useAsync(() => loadCheckin(dev ? { at: dev.at, stem: dev.stem } : undefined), []);
  const [index, setIndex] = useState(0);
  const [picks, setPicks] = useState<Record<string, number[]>>({});
  useEffect(() => {
    if (!dev || !d.data) return;
    const q = d.data.questions[dev.at];
    if (!q) return;
    setIndex(dev.at);
    setPicks({ [q.id]: q.options.filter((o) => o.function && dev.pick.includes(o.function)).map((o) => o.index) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.data]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  if (d.loading) return <LoadingView />;
  if (d.error || !d.data) return <ErrorView error={d.error} onRetry={d.reload} />;
  const data = d.data;
  if (error) return <ErrorView error={error} onRetry={() => setError(null)} />;

  const qs = data.questions;
  const q = qs[index]!;
  const mine = picks[q.id] ?? [];

  function toggle(i: number) {
    setPicks((p) => {
      const cur = p[q.id] ?? [];
      return { ...p, [q.id]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] };
    });
  }

  async function advance(skip: boolean) {
    const next = skip ? { ...picks, [q.id]: [] } : picks;
    if (skip) setPicks(next);
    if (index + 1 < qs.length) return setIndex(index + 1);
    setSaving(true);
    try {
      await submitCheckin(data, next); // saved on the phone even when offline
      track('checkin_completed', { picks_count: Object.values(next).reduce((n, p) => n + p.length, 0) });
      queueToast('Check-in saved');
      router.back();
    } catch (e) {
      setError(e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen
      footer={
        <View style={styles.buttons}>
          <Button label="Skip" variant="secondary" style={styles.skip} disabled={saving} onPress={() => advance(true)} />
          <Button label="Next" style={styles.next} disabled={mine.length === 0} loading={saving} onPress={() => advance(false)} />
        </View>
      }
    >
      <ModalHeader title={`Weekly check-in · ${index + 1} of ${qs.length}`} />
      <View
        style={styles.steps} accessible accessibilityRole="progressbar"
        accessibilityLabel={`Question ${index + 1} of ${qs.length}`} accessibilityValue={{ min: 1, max: qs.length, now: index + 1 }}
      >
        {qs.map((x, i) => (
          <View key={x.id} style={[styles.step, { backgroundColor: i < index ? colors.primary : i === index ? colors.illustrationStroke : colors.track }]} />
        ))}
      </View>
      <Text style={[t.title, styles.title]} accessibilityRole="header">{q.stem}</Text>
      <Text style={t.lead}>Select all that apply.</Text>
      <View style={styles.options}>
        {q.options.map((o) => (
          <CheckRow key={o.index} label={o.label} checked={mine.includes(o.index)} onPress={() => toggle(o.index)} />
        ))}
      </View>
      <InfoBox style={styles.info}>
        <Text style={t.note}>Each pick adds a small nudge to one function. Nothing goes down because you skipped an option.</Text>
      </InfoBox>
    </Screen>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm },
  step: { flex: 1, height: 4, borderRadius: radius.pill },
  title: { marginTop: spacing.md, fontSize: 26, lineHeight: 31 },
  options: { gap: spacing.md, marginTop: spacing.xs },
  info: { marginTop: spacing.sm },
  buttons: { flexDirection: 'row', gap: spacing.md },
  skip: { flex: 1 },
  next: { flex: 2 },
});
