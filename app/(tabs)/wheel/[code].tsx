import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Button, ChevronLeft, CheckCircleIcon, DashedCircle, ErrorView, FunctionPill, InfoBox, LoadingView, LockIcon, Screen, Segmented, t, WarningIcon } from '@/components';
import {
  countedTries, FUNCTIONS, FUNCTION_NAMES, positionOf, practiceLists, readingRows, retestInfo, ROLES, scoreChart, STAGE_NAMES, weekInfo,
  type FunctionCode, type Stage,
} from '@/engine';
import { useAsync } from '@/lib/useAsync';
import { colors, fonts, functionColors, minTapTarget, radius, spacing, type } from '@/theme';
import { loadFunction, type FunctionData } from '@/wheel/data';
import { ordinal, practiceTitle, readingLine, shortDate, STAGE_LINES, STALE_LINE, withoutPeriod } from '@/wheel/copy';
import { ScoreChart } from '@/wheel/ScoreChart';
import { triesLogged } from '@/week/copy';

// docs/mockups/Fe · Overview.png, Fe · Practice.png, Fe · Progress.png, Se · not measured yet.png.
type Tab = 'overview' | 'practice' | 'progress';

export default function FunctionDetail() {
  const { code, tab: initialTab } = useLocalSearchParams<{ code: string; tab?: Tab }>();
  const fn = (FUNCTIONS as readonly string[]).includes(code) ? (code as FunctionCode) : null;
  const q = useAsync(() => (fn ? loadFunction(fn) : Promise.reject(new Error('Unknown function'))), [fn]);
  useFocusEffect(useCallback(() => q.reload(), [q.reload]));
  const [tab, setTab] = useState<Tab>(initialTab ?? 'overview');

  if (q.loading && !q.data) return <LoadingView />;
  if (q.error || !q.data || !fn) return <ErrorView error={q.error} onRetry={q.reload} />;
  const d = q.data;
  const s = d.states[fn];
  const measured = s.measured && s.stage !== null;
  return (
    <Screen edges={['top']}>
      <Pressable onPress={() => router.back()} style={styles.back} accessibilityRole="button" accessibilityLabel="Back to Wheel" hitSlop={8}>
        <ChevronLeft color={colors.primary} size={22} />
        <Text style={styles.backText}>Wheel</Text>
      </Pressable>
      <Header d={d} fn={fn} measured={measured} showTagline={!measured || tab === 'overview'} />
      {measured ? (
        <>
          <Segmented
            label="Sections" value={tab} onChange={setTab}
            options={[{ key: 'overview', label: 'Overview' }, { key: 'practice', label: 'Practice' }, { key: 'progress', label: 'Progress' }]}
          />
          {tab === 'overview' ? <Overview d={d} fn={fn} stage={s.stage as Stage} /> : null}
          {tab === 'practice' ? <Practice d={d} fn={fn} stage={s.stage as Stage} /> : null}
          {tab === 'progress' ? <Progress d={d} fn={fn} stage={s.stage as Stage} /> : null}
        </>
      ) : (
        <NotMeasured d={d} fn={fn} />
      )}
    </Screen>
  );
}

function Header({ d, fn, measured, showTagline }: { d: FunctionData; fn: FunctionCode; measured: boolean; showTagline: boolean }) {
  const pos = positionOf(d.type, fn);
  const role = ROLES[pos].name;
  const tagline = d.fnContent[fn]?.tagline;
  return (
    <View style={styles.headerBlock}>
      <FunctionPill fn={fn} label={measured ? `${fn} · ${role}` : `${fn} · ${role} · ${ordinal(pos)} for ${d.type}`} />
      <Text style={[t.display, styles.title]} accessibilityRole="header">{FUNCTION_NAMES[fn]}</Text>
      {tagline && showTagline ? <Text style={t.lead}>{tagline}</Text> : null}
    </View>
  );
}

function Overview({ d, fn, stage }: { d: FunctionData; fn: FunctionCode; stage: Stage }) {
  const retest = retestInfo(d.lastTest[fn] ?? null, d.today, d.cfg);
  const role = ROLES[positionOf(d.type, fn)].name.toLowerCase();
  const thisWeek = d.current?.experiment.function === fn;
  return (
    <>
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={t.heading} accessibilityRole="header">Where you are</Text>
          <View style={styles.chip}><Text style={styles.chipText}>{`Stage ${stage} of 5`}</Text></View>
        </View>
        {([1, 2, 3, 4, 5] as Stage[]).map((st) => {
          const here = st === stage;
          return (
            <View key={st} style={[styles.stageRow, here && styles.stageHere]} accessible accessibilityLabel={`${STAGE_NAMES[st]}${here ? ', you are here' : ''}. ${STAGE_LINES[st]}`}>
              <View style={[styles.stageDot, st < stage && styles.dotPast, here && styles.dotHere]} />
              <View style={styles.flex}>
                <Text style={[styles.stageName, st < stage && styles.stagePast]}>{here ? `${STAGE_NAMES[st]} · you are here` : STAGE_NAMES[st]}</Text>
                <Text style={styles.stageLine}>{STAGE_LINES[st]}</Text>
              </View>
            </View>
          );
        })}
        <View style={styles.divider} />
        <View style={styles.retest}>
          <View style={styles.flex}>
            {retest ? (
              <>
                <Text style={t.body}>{`Last tested ${shortDate(retest.lastTestOn)}`}</Text>
                <Text style={styles.small}>{retest.stale ? STALE_LINE : `Next retest suggested from ${shortDate(retest.suggestedFrom)}`}</Text>
              </>
            ) : null}
          </View>
          <Pressable
            onPress={() => router.push(`/test?function=${fn}`)} style={({ pressed }) => [styles.outlineBtn, pressed && { opacity: 0.8 }]}
            accessibilityRole="button" accessibilityLabel={`Retake ${fn} test`}
          >
            <Text style={styles.outlineText}>Retake test</Text>
          </Pressable>
        </View>
      </View>
      <Expression d={d} fn={fn} watchTitle={`Watch for, as your ${role}`} />
      {thisWeek ? <Button label={`See this week's ${fn} experiment`} onPress={() => router.push('/experiment')} /> : null}
    </>
  );
}

function Expression({ d, fn, watchTitle, why }: { d: FunctionData; fn: FunctionCode; watchTitle: string; why?: { title: string; text: string } }) {
  const healthy = d.fnContent[fn]?.healthy ?? [];
  const watch = d.roleContent[fn]?.watch_for ?? [];
  if (!why && healthy.length === 0 && watch.length === 0) return null;
  return (
    <View style={[styles.card, styles.lists]}>
      {why ? (
        <View style={styles.listBlock}>
          <Text style={styles.listTitle} accessibilityRole="header">{why.title}</Text>
          <Text style={t.bodyLarge}>{why.text}</Text>
        </View>
      ) : null}
      {healthy.length ? (
        <View style={styles.listBlock}>
          <Text style={styles.listTitle} accessibilityRole="header">Healthy expression</Text>
          {healthy.map((h) => (
            <View key={h} style={styles.listRow}><CheckCircleIcon /><Text style={[t.bodyLarge, styles.flex]}>{h}</Text></View>
          ))}
        </View>
      ) : null}
      {watch.length ? (
        <View style={styles.listBlock}>
          <Text style={styles.listTitle} accessibilityRole="header">{watchTitle}</Text>
          {watch.map((w) => (
            <View key={w} style={styles.listRow}><WarningIcon /><Text style={[t.bodyLarge, styles.flex]}>{w}</Text></View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Practice({ d, fn, stage }: { d: FunctionData; fn: FunctionCode; stage: Stage }) {
  const cur = d.current?.experiment.function === fn ? d.current : null;
  const lists = useMemo(
    () => practiceLists({
      library: d.engineLibrary,
      history: d.history.filter((a) => a.status !== 'proposed').map((a) => ({ experimentId: a.experiment_id, startDate: a.start_date })),
      fn, stage, currentExperimentId: cur?.experiment_id ?? null, today: d.today, cfg: d.cfg,
    }),
    [d, fn, stage, cur],
  );
  const unlockStage = lists.unlocks[0]?.unlockStage;
  // Fallback while content is missing (docs/spec.md "Empty states").
  const empty = !cur && !lists.upNext.length && !lists.unlocks.length;
  return (
    <>
      {empty ? (
        <View style={[styles.card, styles.emptyCard]}>
          <Text style={styles.thisWeek} accessibilityRole="header">{`No experiments for ${STAGE_NAMES[stage]} yet`}</Text>
          <Text style={[t.secondary, t.center]}>New ones are on the way. Your weekly experiment still counts.</Text>
          <Button label="Browse the library" variant="secondary" onPress={() => router.push(`/library?function=${fn}`)} />
        </View>
      ) : null}
      {cur ? (
        <>
          <Text style={t.section} accessibilityRole="header">This week</Text>
          <Pressable onPress={() => router.push('/experiment')} style={styles.card} accessibilityRole="button">
            <Text style={styles.thisWeek}>{practiceTitle(cur.experiment)}</Text>
            {cur.status === 'active' ? (
              <Text style={t.secondary}>
                {`Day ${weekInfo(cur.start_date, cur.length_days, d.today, d.cfg).dayNumber} of ${cur.length_days} · ${triesLogged(countedTries(d.tries, d.cfg).counted.length)}`}
              </Text>
            ) : null}
          </Pressable>
        </>
      ) : null}
      {lists.upNext.length ? (
        <>
          <Text style={t.section} accessibilityRole="header">{`Up next for ${STAGE_NAMES[stage]}`}</Text>
          <View style={styles.group}>
            {lists.upNext.map((id, i) => (
              <View key={id} style={[styles.groupRow, i > 0 && styles.rowBorder]}>
                <Text style={t.bodyLarge}>{withoutPeriod(d.byId.get(id)!.text)}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
      {unlockStage ? (
        <>
          <Text style={t.section} accessibilityRole="header">{`Unlocks at ${STAGE_NAMES[unlockStage]}`}</Text>
          <View style={[styles.group, styles.lockedGroup]}>
            {lists.unlocks.map((u, i) => (
              <View key={u.id} style={[styles.groupRow, styles.lockedRow, i > 0 && styles.rowBorder]} accessible accessibilityLabel={`Locked. ${withoutPeriod(d.byId.get(u.id)!.text)}`}>
                <LockIcon />
                <Text style={[t.bodyLarge, styles.locked, styles.flex]}>{withoutPeriod(d.byId.get(u.id)!.text)}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
      {d.doneBefore.length ? (
        <>
          <Text style={t.section} accessibilityRole="header">Done before</Text>
          <View style={styles.group}>
            {d.doneBefore.map((p, i) => (
              <View key={p.assignmentId} style={[styles.groupRow, styles.doneRow, i > 0 && styles.rowBorder]}>
                <Text style={[t.bodyLarge, styles.flex]}>{practiceTitle(p.experiment)}</Text>
                <Text style={t.secondary}>{`Week of ${shortDate(p.startDate)} · ${p.tries} ${p.tries === 1 ? 'try' : 'tries'}`}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </>
  );
}

function Progress({ d, fn, stage }: { d: FunctionData; fn: FunctionCode; stage: Stage }) {
  const { width } = useWindowDimensions();
  const chart = useMemo(() => scoreChart(fn, d.readings, d.today, d.cfg), [d, fn]);
  const rows = useMemo(() => readingRows(fn, d.readings), [d, fn]);
  return (
    <>
      {chart ? (
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={t.heading} accessibilityRole="header">{`${fn} score`}</Text>
            <Text style={t.secondary}>{`Last ${d.cfg.scoreChartWeeks} weeks`}</Text>
          </View>
          <ScoreChart fn={fn} stage={stage} start={chart.start} today={d.today} days={chart.days} markers={chart.markers} width={width - 2 * (spacing.xl - 4) - 2 * spacing.lg - 2} />
          <View style={styles.legendRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.legendItem}><View style={styles.scoreLine} /><Text style={t.secondary}>Score</Text></View>
            <View style={styles.legendItem}><View style={[styles.diamond, { backgroundColor: functionColors[fn].fg }]} /><Text style={t.secondary}>Test</Text></View>
          </View>
        </View>
      ) : null}
      {rows.length ? (
        <>
          <Text style={t.section} accessibilityRole="header">Readings</Text>
          <View style={styles.group}>
            {rows.map((r, i) => {
              const l = readingLine(r);
              return (
                <View key={`${r.date}-${i}`} style={[styles.groupRow, styles.readingRow, i > 0 && styles.rowBorder]} accessible accessibilityLabel={`${shortDate(r.date)}. ${l.label}, ${l.detail}`}>
                  <Text style={[t.secondary, styles.readingDate]}>{shortDate(r.date)}</Text>
                  <Text style={[t.bodyLarge, styles.flex]}><Text style={styles.bold}>{l.label}</Text>{` · ${l.detail}`}</Text>
                </View>
              );
            })}
          </View>
        </>
      ) : null}
      <InfoBox><Text style={t.note}>Tests set your score. Check-ins add small nudges. Your stage only changes when two readings in a row agree.</Text></InfoBox>
    </>
  );
}

function NotMeasured({ d, fn }: { d: FunctionData; fn: FunctionCode }) {
  const pos = positionOf(d.type, fn);
  const role = ROLES[pos].name.toLowerCase();
  const first = pos <= 4
    ? 'This one has no reading yet, so your wheel never guesses.'
    : 'Functions outside your main four start unmeasured, so your wheel never guesses.';
  const why = d.roleContent[fn]?.why?.replaceAll('{type}', d.type);
  return (
    <>
      <View style={[styles.card, styles.dashed]}>
        <View style={styles.nmHead}><DashedCircle /><Text style={styles.nmTitle}>Not measured yet</Text></View>
        <Text style={[t.bodyLarge, styles.nmText]}>{`${first} A short test places ${fn} on its five stages.`}</Text>
        <Button label={`Take the ${fn} test · about ${d.cfg.testMinutes} min`} onPress={() => router.push(`/test?function=${fn}`)} />
        <Text style={[t.caption, t.center]}>{`${d.cfg.itemsPerTest} questions. You can save and finish later.`}</Text>
      </View>
      <Expression d={d} fn={fn} watchTitle={`Watch for, as a ${role}`} why={why ? { title: `Why a ${role}`, text: why } : undefined} />
    </>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: minTapTarget, alignSelf: 'flex-start', marginTop: spacing.sm },
  backText: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge + 2, color: colors.primary },
  headerBlock: { gap: spacing.sm },
  title: { marginTop: spacing.xs },
  card: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, padding: spacing.lg + 2, gap: spacing.sm },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  chip: { backgroundColor: colors.tint, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 4 },
  chipText: { fontFamily: fonts.bodySemiBold, fontSize: type.small, color: colors.primary },
  stageRow: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  stageHere: { backgroundColor: colors.selectedFill },
  stageDot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.control, marginTop: 1 },
  dotPast: { backgroundColor: colors.control },
  dotHere: { backgroundColor: colors.primary, borderColor: colors.primary },
  stageName: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, color: colors.text },
  stagePast: { color: colors.textSecondary },
  stageLine: { fontFamily: fonts.body, fontSize: type.body, color: colors.textSecondary },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },
  retest: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  small: { fontFamily: fonts.body, fontSize: type.small, color: colors.textSecondary },
  outlineBtn: { minHeight: minTapTarget + 4, paddingHorizontal: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  outlineText: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.text },
  lists: { gap: spacing.lg },
  listBlock: { gap: spacing.sm },
  listTitle: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.text },
  listRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  flex: { flex: 1 },
  section: {},
  thisWeek: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge + 1, color: colors.text },
  group: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  lockedGroup: { backgroundColor: colors.mutedFill },
  groupRow: { paddingHorizontal: spacing.lg + 2, paddingVertical: spacing.md + 2 },
  lockedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  locked: { color: colors.textSecondary },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  legendRow: { flexDirection: 'row', gap: spacing.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  scoreLine: { width: 20, height: 3, borderRadius: 2, backgroundColor: colors.primary },
  diamond: { width: 10, height: 10, transform: [{ rotate: '45deg' }] },
  readingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  readingDate: { width: 60 },
  bold: { fontFamily: fonts.bodySemiBold },
  dashed: { borderStyle: 'dashed', borderWidth: 1.5, borderColor: colors.track, gap: spacing.md },
  nmHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  nmTitle: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge + 1, color: colors.text },
  nmText: { color: colors.textSecondary },
  emptyCard: { alignItems: 'center', gap: spacing.md },
});
