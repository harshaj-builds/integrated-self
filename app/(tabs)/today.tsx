import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import Storage from 'expo-sqlite/kv-store';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Button, CalendarIcon, CheckIcon, ErrorView, InfoBox, LoadingView, PathIcon, PulseIcon, RowCard, SoonCard, t, Toast,
} from '@/components';
import { takeToast } from '@/lib/toast';
import { countedTries, dayPart, pathProgress, weekInfo } from '@/engine';
import { useAsync } from '@/lib/useAsync';
import { enqueue, onQueueChange } from '@/lib/queue';
import { newKey, takeWelcomeBack } from '@/onboarding/store';
import { colors, fonts, functionColors, minTapTarget, radius, spacing, type } from '@/theme';
import { fnLabel, greeting, measureLine, pathCard, triesLogged } from '@/week/copy';
import { loadWeek, startProposed, type WeekData } from '@/week/data';
import { track } from '@/telemetry/analytics';

// docs/mockups/Today.png
export default function Today() {
  const [welcomeBack] = useState(takeWelcomeBack);
  const q = useAsync(loadWeek, []);
  const [toast, setToast] = useState<string | null>(null);
  const hideToast = useCallback(() => setToast(null), []);
  // Refresh when coming back from a modal or when queued writes sync.
  useFocusEffect(useCallback(() => {
    q.reload();
    const m = takeToast(); // "Check-in saved"
    if (m) setToast(m);
    return onQueueChange(q.reload);
  }, [q.reload]));

  // Last day of the week, or the first open after it: show the Week summary once a day.
  const cur = q.data?.current;
  const summaryKey = cur?.status === 'active' && q.data && weekInfo(cur.start_date, cur.length_days, q.data.today, q.data.cfg).showSummary
    ? `${cur.id}:${q.data.today}` : null;
  useEffect(() => {
    if (!summaryKey) return;
    try {
      if (Storage.getItemSync('week-summary-shown') === summaryKey) return;
      Storage.setItemSync('week-summary-shown', summaryKey);
    } catch { /* show it anyway */ }
    router.push('/week-summary');
  }, [summaryKey]);

  if (q.loading && !q.data) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const d = q.data;
  const now = new Date();
  const dateLine = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: d.tz });
  const hour = Number(now.toLocaleString('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: d.tz }));
  const path = pathCard(pathProgress(d.type, d.states, d.cfg));

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={t.secondary}>{dateLine}</Text>
            <Text style={[t.title, styles.greeting]} accessibilityRole="header">{d.firstWeek ? `Welcome, ${d.name}.` : greeting(dayPart(hour, d.cfg), d.name)}</Text>
          </View>
          <Pressable style={styles.avatar} onPress={() => router.push('/settings')} accessibilityRole="button" accessibilityLabel="Settings">
            <Text style={styles.avatarText}>{(d.name.trim()[0] ?? '').toUpperCase()}</Text>
          </Pressable>
        </View>

        {welcomeBack ? (
          <InfoBox accessibilityRole="alert"><Text style={t.note}>Welcome back. We kept your existing wheel.</Text></InfoBox>
        ) : null}

        <FocusCard d={d} onChanged={q.reload} />

        {!d.firstWeek ? (
          <RowCard icon={<PathIcon />} iconBg={colors.tint} title={path.title} line={path.line} onPress={() => router.push('/path')} />
        ) : null}
        {d.checkinOpensOn ? (
          <View style={styles.soon} accessible accessibilityLabel={`Weekly check-in. Your first one opens ${weekday(d.checkinOpensOn)}`}>
            <View style={styles.soonIcon}><CalendarIcon /></View>
            <View style={styles.flex}>
              <Text style={styles.soonTitle}>Weekly check-in</Text>
              <Text style={t.secondary}>{`Your first one opens ${weekday(d.checkinOpensOn)}`}</Text>
            </View>
          </View>
        ) : !d.checkinDone ? (
          <RowCard
            icon={<CheckIcon />} iconBg={colors.tint} title="Weekly check-in"
            line={`${d.cfg.checkinQuestionsPerWeek} questions · about ${d.cfg.checkinMinutes} minutes`}
            action="Start" onPress={() => router.push('/check-in')}
          />
        ) : null}
        {d.firstWeek ? <SoonCard /> : null}
        <RowCard
          icon={<PulseIcon color={functionColors.Se.fg} />} iconBg={functionColors.Se.bg}
          title="Feeling stressed?" line="60-second reset" onPress={() => router.push('/reset')}
        />
      </ScrollView>
      {toast ? <Toast message={toast} onDone={hideToast} /> : null}
    </SafeAreaView>
  );
}

function FocusCard({ d, onChanged }: { d: WeekData; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);

  if (d.measure) {
    return (
      <Pressable style={styles.dark} onPress={() => router.push({ pathname: '/test', params: { fn: d.measure! } })} accessibilityRole="button">
        <Text style={styles.darkLabel}>Your focus this week</Text>
        <Chip fn={d.measure} />
        <Text style={styles.darkTitle}>{measureLine(d.measure, d.cfg.itemsPerTest, d.cfg.testMinutes)}</Text>
      </Pressable>
    );
  }
  const cur = d.current;
  if (!cur) return null;
  const fn = cur.experiment.function;

  if (cur.status === 'proposed') {
    return (
      <View style={styles.dark}>
        <Pressable onPress={() => router.push('/experiment')} accessibilityRole="button" accessibilityHint="Opens this week's experiment" style={styles.darkBody}>
          <Text style={styles.darkLabel}>Your focus this week</Text>
          <Chip fn={fn} />
          <Text style={styles.darkTitle}>{cur.experiment.text}</Text>
        </Pressable>
        <Button
          label="Start this experiment" variant="secondary" loading={busy} style={styles.white}
          onPress={async () => {
            setBusy(true);
            try { await startProposed(cur, d.today); onChanged(); } finally { setBusy(false); }
          }}
        />
      </View>
    );
  }

  const w = weekInfo(cur.start_date, cur.length_days, d.today, d.cfg);
  const dayNumber = Math.max(1, Math.min(w.dayNumber, cur.length_days));
  const counted = countedTries(d.tries, d.cfg).counted.length;
  // Day 1 empty state: first experiment with no tries yet (docs/mockups/Empty state · Day 1.png).
  const firstNoTries = d.firstWeek && d.tries.length === 0 && !d.noMomentToday;

  return (
    <View style={styles.dark}>
      <Pressable onPress={() => router.push('/experiment')} accessibilityRole="button" accessibilityHint="Opens this week's experiment" style={styles.darkBody}>
        <View style={styles.darkRow}>
          <Text style={styles.darkLabel}>{d.firstWeek ? 'Your first experiment' : 'Your focus this week'}</Text>
          <Text style={styles.darkLabel}>{`Day ${dayNumber} of ${cur.length_days}`}</Text>
        </View>
        <Chip fn={fn} />
        <Text style={styles.darkTitle}>{cur.experiment.text}</Text>
        {firstNoTries ? (
          <Text style={styles.darkSecondary}>No tries yet. When the moment comes, try it, then log it here. Awkward counts.</Text>
        ) : (
        <View style={styles.darkRow}>
          <View style={styles.dots} accessible accessibilityLabel={`Day ${dayNumber} of ${cur.length_days}`}>
            {Array.from({ length: cur.length_days }, (_, i) => (
              <View
                key={i}
                style={[styles.dot, i + 1 < dayNumber ? styles.dotPast : i + 1 === dayNumber ? styles.dotToday : styles.dotFuture]}
              />
            ))}
          </View>
          <Text style={styles.darkSecondary}>{triesLogged(counted)}</Text>
        </View>
        )}
      </Pressable>
      {firstNoTries ? (
        <Button label="I tried it" variant="secondary" style={styles.white} onPress={() => router.push('/log-try')} />
      ) : d.noMomentToday ? (
        <Text style={styles.darkSecondary}>No moment today. That is fine.</Text>
      ) : (
        <View style={styles.buttons}>
          <Button label="I tried it" variant="secondary" style={[styles.white, styles.flex]} onPress={() => router.push('/log-try')} />
          <Button
            label="No moment yet" variant="secondary" style={[styles.outline, styles.flex]} textColor={colors.onPrimary} loading={busy}
            onPress={async () => {
              setBusy(true);
              try {
                await enqueue('no_moment_events', { user_id: d.uid, assignment_id: cur.id, date: d.today, idempotency_key: newKey() });
                track('no_moment_logged', {});
                onChanged();
              } finally { setBusy(false); }
            }}
          />
        </View>
      )}
    </View>
  );
}

function Chip({ fn }: { fn: Parameters<typeof fnLabel>[0] }) {
  return (
    <View style={styles.chip}>
      <View style={[styles.chipDot, { backgroundColor: functionColors[fn].bg }]} />
      <Text style={styles.chipText}>{fnLabel(fn)}</Text>
    </View>
  );
}

const weekday = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });

const styles = StyleSheet.create({
  soon: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.lg, backgroundColor: colors.mutedFill, borderRadius: radius.lg + 4,
    borderWidth: 1, borderColor: colors.border, padding: spacing.lg, minHeight: 64,
  },
  soonIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  soonTitle: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge + 2, color: colors.text },
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl - 4, paddingTop: spacing.xl, paddingBottom: spacing.xl, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.sm },
  headerText: { flex: 1, gap: spacing.xs },
  greeting: { fontSize: type.display - 2, lineHeight: (type.display - 2) * 1.2 },
  avatar: {
    width: minTapTarget + 2, height: minTapTarget + 2, borderRadius: 23, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, color: colors.primary },
  dark: { backgroundColor: colors.darkCard, borderRadius: radius.lg + 10, padding: spacing.xl - 4, gap: spacing.lg },
  darkBody: { gap: spacing.md },
  darkRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  darkLabel: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.onDarkSecondary },
  darkSecondary: { fontFamily: fonts.body, fontSize: type.body, color: colors.onDarkSecondary },
  darkTitle: { fontFamily: fonts.serifRegular, fontSize: 23, lineHeight: 29, color: colors.onPrimary },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start',
    backgroundColor: colors.darkChip, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2,
  },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontFamily: fonts.bodySemiBold, fontSize: type.small, color: colors.onPrimary },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  dotPast: { backgroundColor: colors.onPrimary },
  dotToday: { borderWidth: 2, borderColor: colors.onPrimary },
  dotFuture: { backgroundColor: colors.darkDotInactive },
  buttons: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1, paddingHorizontal: spacing.sm },
  white: { backgroundColor: colors.card, borderWidth: 0 },
  outline: { backgroundColor: 'transparent', borderColor: colors.darkOutline },
});
