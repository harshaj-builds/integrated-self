import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, ChevronLeft, DashedCircle, ErrorView, InfoBox, LoadingView, Screen, t } from '@/components';
import { FUNCTION_NAMES, pathCards, STAGE_NAMES, type PathCard, type Stage } from '@/engine';
import { useAsync } from '@/lib/useAsync';
import { colors, fonts, functionColors, minTapTarget, radius, spacing, type } from '@/theme';
import { loadWheel, type WheelData } from '@/wheel/data';
import { stageLabel } from '@/wheel/copy';

// docs/mockups/Your path.png; card states from docs/spec.md "Wheel and function detail: copy rules".
const TITLES: Record<1 | 2 | 3, (target: Stage) => string> = {
  1: (s) => `Main four at ${STAGE_NAMES[s]}`,
  2: (s) => `Outside four at ${STAGE_NAMES[s]}`,
  3: (s) => `All eight at ${STAGE_NAMES[s]}`,
};

export default function Path() {
  const q = useAsync(loadWheel, []);
  if (q.loading && !q.data) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const d = q.data;
  const p = pathCards(d.type, d.states, d.focus?.function ?? null, d.cfg);
  return (
    <Screen>
      <Pressable onPress={() => router.back()} style={styles.back} accessibilityRole="button" accessibilityLabel="Back" hitSlop={8}>
        <ChevronLeft />
      </Pressable>
      <Text style={[t.title, styles.title]} accessibilityRole="header">Your path to integration</Text>
      <View style={styles.dark}>
        <Text style={styles.eyebrow}>What integrated means</Text>
        <Text style={styles.darkTitle}>You can reach for any of the eight on purpose when the moment calls for it, instead of defaulting to your home base.</Text>
        <Text style={styles.darkLine}>
          {p.current === 4 ? 'You are here' : `Reached when all eight are at ${STAGE_NAMES[d.cfg.integratedTargetStage as Stage]} or above.`}
        </Text>
      </View>
      {p.cards.map((c) => <PhaseCard key={c.phase} c={c} d={d} />)}
      <InfoBox>
        <Text style={t.note}>
          <Text style={t.noteStrong}>How your focus is picked: </Text>
          the lowest function in your current phase. It changes at most every two weeks, and only after two readings in a row agree.
        </Text>
      </InfoBox>
    </Screen>
  );
}

function PhaseCard({ c, d }: { c: PathCard; d: WheelData }) {
  const current = c.status === 'current';
  const sub =
    c.status === 'done' ? 'Done'
    : current ? `You are here · ${c.done} of ${c.total} done`
    : c.phase === 3 ? 'Integrated'
    : `Starts when phase ${c.phase - 1} is done · ${c.done} of ${c.total} there`;
  // Phase 3 lists all eight only while it is the current phase (mockup shows it collapsed).
  const showRows = c.phase !== 3 || current || c.status === 'done';
  return (
    <View style={[styles.card, current && styles.cardCurrent]} accessibilityRole="summary">
      <View style={styles.cardHead}>
        <View style={[styles.num, current && styles.numCurrent]}><Text style={[styles.numText, current && styles.numTextCurrent]}>{c.phase}</Text></View>
        <View style={styles.flex}>
          <Text style={styles.cardTitle} accessibilityRole="header">{TITLES[c.phase](c.target)}</Text>
          <Text style={styles.sub}>{sub}</Text>
        </View>
      </View>
      {current ? (
        <View style={styles.bar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: c.total, now: c.done }}>
          <View style={[styles.barFill, { width: `${(c.done / c.total) * 100}%` }]} />
        </View>
      ) : null}
      {showRows ? c.rows.map((r) => {
        const s = d.states[r.function];
        const stage = stageLabel(s.measured, s.stage as Stage | null, 'Not measured');
        const ticked = r.met || c.status === 'done';
        const focusColor = functionColors[r.function].fg;
        return (
          <View key={r.function} style={styles.row} accessible accessibilityLabel={`${FUNCTION_NAMES[r.function]}. ${r.focus ? 'Focus now. ' : ''}${stage}${ticked ? ', done' : ''}`}>
            {ticked ? (
              <View style={[styles.tick, { backgroundColor: current || c.status === 'done' ? colors.primary : colors.control }]}><Check size={14} /></View>
            ) : !r.measured ? (
              <DashedCircle size={26} />
            ) : (
              <View style={[styles.ring, r.focus && { borderColor: focusColor }]} />
            )}
            <Text style={[styles.rowName, r.focus && styles.rowFocus]}>{`${r.function} · ${FUNCTION_NAMES[r.function]}`}</Text>
            <Text style={[styles.rowStage, r.focus && { color: focusColor, fontFamily: fonts.bodySemiBold }]}>
              {r.focus ? `Focus now · ${stage}` : stage}
            </Text>
          </View>
        );
      }) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: type.title - 2, lineHeight: (type.title - 2) * 1.2 },
  back: { minHeight: minTapTarget, minWidth: minTapTarget, justifyContent: 'center', alignSelf: 'flex-start', marginTop: spacing.sm },
  dark: { backgroundColor: colors.darkCard, borderRadius: radius.lg + 8, padding: spacing.xl - 4, gap: spacing.sm },
  eyebrow: { fontFamily: fonts.bodySemiBold, fontSize: type.caption, letterSpacing: 0.8, color: colors.onDarkSecondary, textTransform: 'uppercase' },
  darkTitle: { fontFamily: fonts.serifRegular, fontSize: type.heading, lineHeight: 27, color: colors.onPrimary },
  darkLine: { fontFamily: fonts.body, fontSize: type.body, color: colors.onDarkSecondary },
  card: { backgroundColor: colors.card, borderRadius: radius.lg + 8, borderWidth: 1, borderColor: colors.border, padding: spacing.lg + 2, gap: spacing.sm },
  cardCurrent: { borderWidth: 2, borderColor: colors.primary, padding: spacing.lg + 1 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  num: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  numCurrent: { backgroundColor: colors.primary },
  numText: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.text },
  numTextCurrent: { color: colors.onPrimary },
  flex: { flex: 1 },
  sub: { fontFamily: fonts.body, fontSize: type.small, lineHeight: 19, color: colors.textSecondary },
  cardTitle: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, color: colors.text },
  bar: { height: 8, borderRadius: radius.pill, backgroundColor: colors.track, overflow: 'hidden', marginVertical: spacing.xs },
  barFill: { height: 8, borderRadius: radius.pill, backgroundColor: colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTapTarget },
  tick: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.control },
  rowName: { flex: 1, fontFamily: fonts.body, fontSize: type.body, color: colors.text },
  rowFocus: { fontFamily: fonts.bodySemiBold },
  rowStage: { fontFamily: fonts.body, fontSize: type.small, color: colors.textSecondary },
});
