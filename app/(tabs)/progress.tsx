import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, ErrorView, InfoIcon, LoadingView, SoonCard, t } from '@/components';
import { FUNCTION_NAMES, type Stage } from '@/engine';
import { useAsync } from '@/lib/useAsync';
import { loadProgress } from '@/progress/data';
import { colors, fonts, functionColors, minTapTarget, radius, spacing, type } from '@/theme';
import { ScoreChart } from '@/wheel/ScoreChart';

const monthName = (ym: string) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });

// docs/mockups/Progress.png. Cards below their threshold are hidden (docs/spec.md "Progress metrics").
export default function Progress() {
  const q = useAsync(loadProgress, []);
  useFocusEffect(useCallback(() => q.reload(), [q.reload]));
  const [width, setWidth] = useState(0);

  if (q.loading && !q.data) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const d = q.data;
  const fn = d.focus?.function;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <Text style={t.display} accessibilityRole="header">Progress</Text>
        <Text style={[t.lead, styles.sub]}>What is changing in your life</Text>

        {/* First week (docs/spec.md "Empty states"): the soon card instead of the stats. */}
        {d.firstWeek || (!d.catchStress && !d.chart && !d.resetsHelp && !d.onPurpose) ? <SoonCard /> : null}

        {!d.firstWeek && (d.catchStress) ? (
          <View style={styles.card}>
            <Text style={t.heading}>You catch stress sooner</Text>
            <Text style={t.bodyLarge}>{`In ${d.catchStress.early} of your last ${d.catchStress.total} resets, you started before it built up.`}</Text>
            <View style={styles.dotsRow}>
              <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {Array.from({ length: d.cfg.catchStressLastN }, (_, i) => (
                  <View key={i} style={[styles.dot, { backgroundColor: i < d.catchStress!.early ? colors.primary : colors.track }]} />
                ))}
              </View>
              {d.catchStress.comparison ? (
                <Text style={t.secondary}>{`Was ${d.catchStress.comparison.early} of ${d.catchStress.comparison.total} in ${monthName(d.catchStress.comparison.month)}`}</Text>
              ) : null}
            </View>
            <View style={styles.source}>
              <View style={styles.sourceIcon}><InfoIcon /></View>
              <Text style={[t.caption, styles.flex]}>From "How early did you catch it?" at the end of each reset</Text>
            </View>
          </View>
        ) : null}

        {!d.firstWeek && (d.chart && fn) ? (
          <View style={styles.card}>
            <View style={styles.chartHead}>
              <Text style={[t.heading, styles.flex]}>{`${FUNCTION_NAMES[fn]} (${fn}) score`}</Text>
              <Text style={t.secondary}>Last 8 weeks</Text>
            </View>
            {width ? (
              <ScoreChart
                fn={fn} stage={(d.states[fn].stage ?? 1) as Stage} start={d.chart.start} today={d.today}
                days={d.chart.days} markers={d.chart.markers} width={width - 2 * (spacing.xl - 4) - 2 * spacing.lg - 2}
              />
            ) : null}
            <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={[styles.diamond, { backgroundColor: functionColors[fn].fg }]} />
              <Text style={[t.caption, styles.flex]}>Tests set the score; weekly check-ins nudge it</Text>
            </View>
          </View>
        ) : null}

        {!d.firstWeek && (d.resetsHelp || d.onPurpose) ? (
          <View style={[styles.card, styles.stack]}>
            {d.resetsHelp ? (
              <View style={styles.part}>
                <Text style={styles.partTitle}>Your resets help</Text>
                <Text style={t.bodyLarge}>{`${d.resetsHelp.helped} of ${d.resetsHelp.answered} resets helped, at least a little.`}</Text>
                <Text style={t.caption}>From the 1-hour check after each reset</Text>
              </View>
            ) : null}
            {d.onPurpose ? (
              <View style={[styles.part, d.resetsHelp && styles.partDivider]}>
                <Text style={styles.partTitle}>{`You use ${FUNCTION_NAMES[d.onPurpose.function]} on purpose`}</Text>
                <Text style={t.bodyLarge}>{`${d.onPurpose.tries} tries this month. ${d.onPurpose.okayOrGood} felt okay or good.`}</Text>
                <Text style={t.caption}>From the tries you log on Today</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <Pressable
          onPress={() => router.push('/invite')}
          style={({ pressed }) => [styles.card, styles.invite, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
          accessibilityLabel={`Want an outside view? Invite someone you trust to answer ${d.cfg.peerItemsPerInvite} questions`}
        >
          <View style={styles.flex}>
            <Text style={styles.partTitle}>Want an outside view?</Text>
            <Text style={t.secondary}>{`Invite someone you trust to answer ${d.cfg.peerItemsPerInvite} questions`}</Text>
          </View>
          <ChevronRight />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl - 4, paddingTop: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.md },
  sub: { marginTop: -spacing.xs },
  flex: { flex: 1 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, padding: spacing.lg + 2, gap: spacing.sm },
  dotsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  dots: { flexDirection: 'row', gap: spacing.sm - 2 },
  dot: { width: 14, height: 14, borderRadius: 7 },
  source: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  sourceIcon: { paddingTop: 3 },
  chartHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  diamond: { width: 11, height: 11, transform: [{ rotate: '45deg' }] },
  stack: { padding: 0, gap: 0 },
  part: { padding: spacing.lg + 2, gap: spacing.xs },
  partDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  partTitle: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge + 1, color: colors.text },
  invite: { flexDirection: 'row', alignItems: 'center', minHeight: minTapTarget },
});
