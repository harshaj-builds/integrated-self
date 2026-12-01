import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, ErrorView, FunctionPill, InfoBox, LoadingView, ModalHeader, Screen, t } from '@/components';
import { countedTries, STAGE_NAMES, triesByFeel, weekInfo, type Stage } from '@/engine';
import { useAsync } from '@/lib/useAsync';
import { colors, fonts, radius, spacing, type } from '@/theme';
import { fnLabel } from '@/week/copy';
import { loadWeek, startNextWeek, suggestedNext } from '@/week/data';

type Choice = 'keep' | 'next' | 'library';

// docs/mockups/Week summary.png
export default function WeekSummary() {
  const q = useAsync(async () => {
    const d = await loadWeek();
    return { d, next: await suggestedNext(d) };
  }, []);
  const [choice, setChoice] = useState<Choice>('next');
  const [busy, setBusy] = useState(false);

  if (q.loading) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const { d, next } = q.data;
  const cur = d.current;
  if (!cur || cur.status !== 'active') return <ErrorView error={new Error('No experiment this week')} onRetry={q.reload} />;
  const fn = cur.experiment.function;
  const stage = (d.states[fn].stage ?? cur.experiment.stage) as Stage;
  const stageName = STAGE_NAMES[stage];
  const moved = d.states[fn].stage !== null && d.states[fn].stage !== cur.experiment.stage;
  const w = weekInfo(cur.start_date, cur.length_days, d.today, d.cfg);
  const total = countedTries(d.tries, d.cfg).counted.length;
  const feel = triesByFeel(d.tries, d.cfg);
  const felt = feel.awkward + feel.okay + feel.good;
  const picked: Choice = choice === 'next' && !next ? 'keep' : choice;

  const options: { key: Choice; title: string; line: string }[] = [
    { key: 'keep', title: 'Keep this one another week', line: 'Good if it still feels forced' },
    ...(next ? [{ key: 'next' as const, title: `Try the next ${stageName} experiment`, line: `Suggested: ${next.short_text ?? next.text}` }] : []),
    { key: 'library', title: 'Pick from the library', line: `Any experiment that suits ${stageName}` },
  ];

  async function go() {
    if (picked === 'library') return router.push({ pathname: '/library', params: { mode: 'next' } });
    setBusy(true);
    try {
      await startNextWeek(d, cur!, picked);
      router.back();
    } catch (e) {
      Alert.alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen footer={<Button label="Start next week" loading={busy} onPress={go} />}>
      <ModalHeader title={`Day ${Math.min(w.dayNumber, cur.length_days)} of ${cur.length_days}`} />
      <FunctionPill fn={fn} label={fnLabel(fn)} />
      <Text style={t.title} accessibilityRole="header">{`You ran the experiment ${total} ${total === 1 ? 'time' : 'times'} this week`}</Text>

      <View style={styles.card} accessible accessibilityLabel={`${feel.awkward} Awkward, ${feel.okay} Okay, ${feel.good} Good`}>
        <View style={styles.bar}>
          {felt === 0 ? <View style={[styles.seg, { flex: 1, backgroundColor: colors.track }]} /> : null}
          {feel.awkward ? <View style={[styles.seg, { flex: feel.awkward, backgroundColor: colors.illustrationFill }]} /> : null}
          {feel.okay ? <View style={[styles.seg, { flex: feel.okay, backgroundColor: colors.illustrationStroke }]} /> : null}
          {feel.good ? <View style={[styles.seg, { flex: feel.good, backgroundColor: colors.primary }]} /> : null}
        </View>
        <View style={styles.counts}>
          {([['awkward', 'Awkward'], ['okay', 'Okay'], ['good', 'Good']] as const).map(([k, label]) => (
            <View key={k} style={styles.count}>
              <Text style={styles.countNum}>{feel[k]}</Text>
              <Text style={t.secondary}>{label}</Text>
            </View>
          ))}
        </View>
      </View>

      <InfoBox>
        <Text style={t.note}>
          {moved
            ? `Your stage moved to ${stageName} this week. The new stage applies from next week's experiment.`
            : `Your stage stays at ${stageName} for now. Tries show practice; stages move when a check-in or test agrees.`}
        </Text>
      </InfoBox>

      <Text style={[t.label, styles.next]}>What next?</Text>
      <View style={styles.options} accessibilityRole="radiogroup">
        {options.map((o) => {
          const on = picked === o.key;
          return (
            <Pressable
              key={o.key} onPress={() => setChoice(o.key)} style={[styles.option, on && styles.optionOn]}
              accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${o.title}. ${o.line}`}
            >
              <View style={[styles.ring, on && styles.ringOn]}>{on ? <View style={styles.dot} /> : null}</View>
              <View style={styles.flex}>
                <Text style={styles.optTitle}>{o.title}</Text>
                <Text style={t.secondary}>{o.line}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, padding: spacing.xl - 4, gap: spacing.lg },
  bar: { flexDirection: 'row', height: 12, gap: 2, borderRadius: radius.pill, overflow: 'hidden' },
  seg: { height: '100%' },
  counts: { flexDirection: 'row' },
  count: { flex: 1, alignItems: 'center', gap: 2 },
  countNum: { fontFamily: fonts.serifRegular, fontSize: type.title, color: colors.text },
  next: { marginTop: spacing.sm, fontSize: type.bodyLarge },
  options: { gap: spacing.md },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.lg, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  optionOn: { borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.selectedFill, padding: spacing.lg - 1 },
  ring: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.control, alignItems: 'center', justifyContent: 'center' },
  ringOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.onPrimary },
  optTitle: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, color: colors.text },
  flex: { flex: 1, gap: 2 },
});
