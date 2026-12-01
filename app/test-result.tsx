import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, CloseIcon, ErrorView, InfoBox, LoadingView, Screen, t } from '@/components';
import { experimentBox, resultText, withinNext, withinStart, withinTitle } from '@/assess/copy';
import { loadTestResult } from '@/assess/data';
import { FUNCTION_NAMES, resultLine, STAGE_NAMES, withinBand, type FunctionCode, type Stage, type StageEvent } from '@/engine';
import { useAsync } from '@/lib/useAsync';
import { colors, fonts, functionColors, minTapTarget, radius, spacing, type } from '@/theme';
import { shortDate, practiceTitle } from '@/wheel/copy';

const parseEvent = (raw?: string): StageEvent | null => {
  try {
    return raw ? (JSON.parse(raw) as StageEvent) : null;
  } catch {
    return null;
  }
};

// docs/mockups/Test result.png
export default function TestResult() {
  const p = useLocalSearchParams<{ function: string; session: string; event?: string }>();
  const fn = p.function as FunctionCode;
  const q = useAsync(() => loadTestResult(fn, p.session, parseEvent(p.event)), [fn, p.session, p.event]);

  if (q.loading) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const r = q.data;
  const line = resultLine(r.event, r.previous?.score ?? null, r.score, r.cfg);
  const moved = r.event.kind === 'moved' ? { from: r.event.from, to: r.event.to } : null;
  const box = r.experiment ? experimentBox(practiceTitle(r.experiment), r.stage, moved) : null;
  const next = withinNext(r.stage);
  const now = withinBand(r.score, r.stage);
  const before = r.previous ? withinBand(r.previous.score, r.stage) : null;

  return (
    <Screen
      footer={
        <View style={styles.buttons}>
          <Button label="See my wheel" style={styles.wheel} onPress={() => { router.dismissAll(); router.navigate('/wheel'); }} />
          <Button label="Done" variant="secondary" style={styles.done} onPress={() => router.back()} />
        </View>
      }
    >
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.icon} accessibilityRole="button" accessibilityLabel="Close">
          <CloseIcon />
        </Pressable>
        <View style={[styles.dot, { backgroundColor: functionColors[fn].fg }]} />
        <Text style={styles.heading} accessibilityRole="header">{`${fn} · ${FUNCTION_NAMES[fn]}`}</Text>
        <Text style={styles.date}>{shortDate(r.date)}</Text>
      </View>

      <Card style={styles.card}>
        <Text style={t.secondary}>Your stage</Text>
        <Text style={styles.stage}>{STAGE_NAMES[r.stage]}</Text>
        <Stepper stage={r.stage} />
        <View style={styles.ends}>
          <Text style={styles.endText}>{STAGE_NAMES[1]}</Text>
          <Text style={styles.endText}>{STAGE_NAMES[5]}</Text>
        </View>
        {r.stageLine ? <Text style={[t.bodyLarge, styles.stageLine]}>{r.stageLine}</Text> : null}
      </Card>

      <Card style={styles.card}>
        <Text style={t.heading}>{withinTitle(r.stage)}</Text>
        <Within before={before} now={now} />
        <View style={styles.ends}>
          <Text style={styles.endText}>{withinStart(r.stage)}</Text>
          {next ? <Text style={styles.endText}>{next}</Text> : null}
        </View>
        <View style={styles.legend}>
          {r.previous ? (
            <View style={styles.legendItem}>
              <View style={styles.openDot} />
              <Text style={t.body}>{shortDate(r.previous.date)}</Text>
            </View>
          ) : null}
          <View style={styles.legendItem}>
            <View style={styles.fullDot} />
            <Text style={t.body}>{shortDate(r.date)}</Text>
          </View>
        </View>
        <Text style={t.secondary}>{resultText(line, fn)}</Text>
      </Card>

      {box ? (
        <InfoBox>
          <Text style={t.bodyStrong}>{box.heading}</Text>
          <Text style={t.body}>{box.body}</Text>
        </InfoBox>
      ) : null}
    </Screen>
  );
}

/** Five stage dots; filled up to the current stage, which has a halo. */
function Stepper({ stage }: { stage: Stage }) {
  return (
    <View style={styles.stepper} accessible accessibilityLabel={`Stage ${stage} of 5`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <View key={s} style={[styles.stepCell, s === 5 && styles.stepLast]}>
          {s < 5 ? <View style={[styles.connector, { backgroundColor: s < stage ? colors.primary : colors.track }]} /> : null}
          <View style={[styles.halo, s === stage && { backgroundColor: colors.tint }]}>
            <View style={[styles.stepDot, s <= stage ? styles.stepOn : styles.stepOff]} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Track across one stage band: the earlier reading (open dot) and this one (filled). */
function Within({ before, now }: { before: number | null; now: number }) {
  const lo = before === null ? now : Math.min(before, now);
  const hi = before === null ? now : Math.max(before, now);
  return (
    <View style={styles.within} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.withinTrack} />
      <View style={[styles.withinFill, { left: `${lo * 100}%`, width: `${(hi - lo) * 100}%` }]} />
      {before !== null ? <View style={[styles.marker, styles.markerOpen, { left: `${before * 100}%` }]} /> : null}
      <View style={[styles.marker, styles.markerNow, { left: `${now * 100}%` }]}>
        <View style={styles.markerInner} />
      </View>
    </View>
  );
}

const DOT = 30;
const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', minHeight: minTapTarget, gap: spacing.sm },
  icon: { width: minTapTarget, height: minTapTarget, justifyContent: 'center', marginLeft: -spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  heading: { flex: 1, fontFamily: fonts.serifRegular, fontSize: type.heading + 2, color: colors.text },
  date: { fontFamily: fonts.body, fontSize: type.body, color: colors.textSecondary },
  card: { gap: spacing.md, padding: spacing.lg + 2 },
  stage: { fontFamily: fonts.serifRegular, fontSize: 36, lineHeight: 44, color: colors.text, marginTop: -spacing.xs },
  stageLine: { marginTop: spacing.xs },
  stepper: { flexDirection: 'row', alignItems: 'center', height: DOT },
  stepCell: { flex: 1, justifyContent: 'center' },
  stepLast: { flex: 0, width: DOT },
  connector: { position: 'absolute', left: DOT / 2, right: -DOT / 2, height: 2 },
  halo: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center' },
  stepDot: { width: 18, height: 18, borderRadius: 9 },
  stepOn: { backgroundColor: colors.primary },
  stepOff: { backgroundColor: colors.card, borderWidth: 2, borderColor: colors.track },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -spacing.xs },
  endText: { fontFamily: fonts.body, fontSize: type.small, color: colors.textSecondary },
  within: { height: 28, justifyContent: 'center', marginTop: spacing.sm, marginHorizontal: 12 },
  withinTrack: { position: 'absolute', left: -12, right: -12, height: 6, borderRadius: radius.pill, backgroundColor: colors.track },
  withinFill: { position: 'absolute', height: 6, backgroundColor: colors.illustrationFillStrong },
  marker: { position: 'absolute', width: 24, height: 24, borderRadius: 12, marginLeft: -12, alignItems: 'center', justifyContent: 'center' },
  markerOpen: { backgroundColor: colors.card, borderWidth: 3, borderColor: colors.control, width: 20, height: 20, marginLeft: -10 },
  markerNow: { backgroundColor: colors.card, borderWidth: 2, borderColor: colors.primary },
  markerInner: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.primary },
  legend: { flexDirection: 'row', gap: spacing.xl },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  openDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2.5, borderColor: colors.control },
  fullDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary },
  buttons: { flexDirection: 'row', gap: spacing.md },
  wheel: { flex: 2 },
  done: { flex: 1 },
});
