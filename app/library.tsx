import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ErrorView, LoadingView, Screen, t } from '@/components';
import { practiceTitle } from '@/wheel/copy';
import { FUNCTIONS, isLocked, STAGE_NAMES, type FunctionCode, type Stage } from '@/engine';
import { useAsync } from '@/lib/useAsync';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';
import { loadExperiments, loadWeek, startNextWeek, swapTo, toEngine, type ExperimentRow } from '@/week/data';

type Filter = 'stage' | 'all' | 'other';

/** "Unlocks at Practicing: Name the mood in the room out loud, and 2 more" (docs/spec.md "Empty states"). */
function unlocksLine(all: ExperimentRow[]): string {
  const locked = all.filter((e) => e.unlock_stage === all[0]!.unlock_stage); // the next unlock only
  const shown = locked.slice(0, 2).map(practiceTitle);
  const more = locked.length - shown.length;
  const list = more > 0 ? `${shown.join(', ')}, and ${more} more` : shown.join(' and ');
  return `Unlocks at ${STAGE_NAMES[locked[0]!.unlock_stage!]}: ${list}`;
}

// docs/mockups/Experiment library.png. mode=next comes from Week summary ("Pick from the library").
// function=<code> comes from the empty Practice tab ("Browse the library"): that function, all stages.
export default function Library() {
  const { mode, function: fnParam, filter: filterParam } = useLocalSearchParams<{ mode?: 'next'; function?: string; filter?: 'stage' }>();
  const pinned = (FUNCTIONS as readonly string[]).includes(fnParam ?? '') ? (fnParam as FunctionCode) : undefined;
  const q = useAsync(async () => {
    const [d, all] = await Promise.all([loadWeek(), loadExperiments()]);
    return { d, all };
  }, []);
  // Pinned to a function: all stages, unless ?filter=stage (Reflect, when it is the focus).
  const [filter, setFilter] = useState<Filter>(pinned && filterParam !== 'stage' ? 'all' : 'stage');
  const [busy, setBusy] = useState<string | null>(null);

  if (q.loading) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const { d, all } = q.data;
  const fn: FunctionCode | undefined = pinned ?? d.current?.experiment.function ?? d.focus?.function;
  if (!fn) return <ErrorView error={new Error('No focus yet')} onRetry={q.reload} />;
  const stageOf = (f: FunctionCode) => (d.states[f].stage ?? 1) as Stage;
  const fnStage = stageOf(fn);
  const locked = (e: ExperimentRow) => isLocked(toEngine(e), stageOf(e.function));

  const shown = all.filter((e) => {
    if (locked(e)) return false;
    if (filter === 'stage') return e.function === fn && e.stage === fnStage;
    if (filter === 'all') return e.function === fn;
    return e.function !== fn;
  });
  const lockedHere = all
    .filter((e) => e.function === fn && locked(e) && (filter !== 'stage' || e.stage === fnStage))
    .sort((a, b) => (a.unlock_stage ?? 0) - (b.unlock_stage ?? 0) || a.sort_order - b.sort_order);
  const currentId = mode === 'next' ? null : d.current?.experiment_id;

  async function choose(e: ExperimentRow) {
    setBusy(e.id);
    try {
      if (mode === 'next' && d.current) await startNextWeek(d, d.current, { experimentId: e.id });
      else await swapTo(d, e.id);
      router.dismissAll();
    } catch (err) {
      Alert.alert((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const chips: { key: Filter; label: string }[] = [
    { key: 'stage', label: `${fn} · ${STAGE_NAMES[fnStage]}` },
    { key: 'all', label: `${fn} · all stages` },
    { key: 'other', label: 'Other functions' },
  ];

  return (
    <Screen>
      <View style={styles.titleRow}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
          <ChevronLeft />
        </Pressable>
        <Text style={[t.title, styles.title]} accessibilityRole="header">Pick an experiment</Text>
      </View>
      <Text style={t.lead}>Each one is matched to a function and a stage. Swapping keeps your week's day count.</Text>

      <View style={styles.chips} accessibilityRole="tablist">
        {chips.map((c) => {
          const on = c.key === filter;
          return (
            <Pressable
              key={c.key} onPress={() => setFilter(c.key)} accessibilityRole="tab" accessibilityState={{ selected: on }}
              style={[styles.chip, on && styles.chipOn]}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{c.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {shown.map((e) => {
        const isCurrent = e.id === currentId;
        return (
          <View key={e.id} style={styles.card}>
            <Text style={styles.cardText}>{e.text}</Text>
            <View style={styles.cardRow}>
              <View style={styles.tags}>
                <Text style={styles.tag}>{`Suits ${STAGE_NAMES[e.stage]}`}</Text>
                {e.tags.map((tg) => <Text key={tg} style={styles.tag}>{tg}</Text>)}
              </View>
              {isCurrent ? (
                <Text style={styles.current}>Current</Text>
              ) : (
                <Pressable
                  onPress={() => choose(e)} disabled={!!busy} style={styles.choose}
                  accessibilityRole="button" accessibilityLabel={`Choose: ${e.text}`} accessibilityState={{ busy: busy === e.id }}
                >
                  <Text style={styles.chooseText}>Choose</Text>
                </Pressable>
              )}
            </View>
          </View>
        );
      })}

      {lockedHere.length && lockedHere[0]!.unlock_stage ? (
        <View style={styles.locked}>
          <Text style={t.bodyStrong}>{`${lockedHere.length} more unlock at ${STAGE_NAMES[lockedHere[0]!.unlock_stage!]}`}</Text>
          <Text style={t.secondary}>{unlocksLine(lockedHere)}</Text>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  back: { width: minTapTarget, height: minTapTarget, justifyContent: 'center', marginLeft: -spacing.sm },
  title: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: minTapTarget, paddingHorizontal: spacing.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.text },
  chipTextOn: { color: colors.onPrimary },
  card: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, padding: spacing.lg + 2, gap: spacing.md },
  cardText: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, lineHeight: 22, color: colors.text },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tags: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tag: { fontFamily: fonts.body, fontSize: type.caption, color: colors.textSecondary, backgroundColor: colors.background, borderRadius: radius.sm + 2, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs },
  current: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.text },
  choose: { minHeight: minTapTarget, paddingHorizontal: spacing.lg, borderRadius: radius.md, backgroundColor: colors.tint, justifyContent: 'center' },
  chooseText: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.primary },
  locked: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, borderRadius: radius.lg + 4, padding: spacing.lg + 2, gap: spacing.xs },
});
