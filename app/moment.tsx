import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, ChevronLeft, ErrorView, FunctionBadge, InfoBox, LoadingView, OfflineBanner, RetryIcon, Screen, t } from '@/components';
import { FUNCTION_NAMES, localDateOf, type FunctionCode } from '@/engine';
import { useOnline } from '@/lib/online';
import { useAsync } from '@/lib/useAsync';
import { byStrength, deleteMoment, getDraft, LIMIT_LINE, loadMoment, retryRead, saveMoment, setFit, type Moment } from '@/reflect/data';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';
import { loadWeek } from '@/week/data';
import { shortDate } from '@/wheel/copy';
import { track } from '@/telemetry/analytics';

export const SAFETY_LINE = "This sounds like a lot to carry. Reflect isn't the right tool for this moment. Please reach out to someone you trust or a professional.";

// docs/mockups/What was in play.png. A new read (not saved yet) comes from Reflect; a saved one by id.
export default function WhatWasInPlay() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const q = useAsync(async () => (id ? loadMoment(id) : getDraft()), [id]);
  const [m, setM] = useState<Moment | null>(null);
  const [busy, setBusy] = useState<'save' | 'find' | null>(null);
  const [error, setError] = useState<unknown>(null);
  const online = useOnline();
  const [retrying, setRetrying] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (q.loading) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error ?? new Error('No moment')} onRetry={q.reload} />;
  if (error) return <ErrorView error={error} onRetry={() => setError(null)} />;
  const moment = m ?? q.data;
  const saved = moment.id !== null;
  const date = shortDate(localDateOf(moment.created_at, Intl.DateTimeFormat().resolvedOptions().timeZone));

  async function fit(answer: 'yes' | 'not_quite') {
    setM({ ...moment, fit_feedback: answer });
    if (saved) await setFit(moment.id!, answer).catch(setError);
  }

  async function save() {
    setBusy('save');
    try {
      const newId = await saveMoment(moment);
      setM({ ...moment, id: newId });
      router.back();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  /** "Find an experiment for this": save, then the library for the function marked Light. */
  async function find() {
    setBusy('find');
    try {
      const newId = await saveMoment(moment);
      setM({ ...moment, id: newId });
      const fns = byStrength(moment.read!);
      const light = (fns.find((f) => f.strength === 'Light') ?? fns[fns.length - 1]!).code as FunctionCode;
      const week = await loadWeek();
      const atStage = week.focus?.function === light; // the focus: its current stage
      router.push({ pathname: '/library', params: { function: light, ...(atStage ? { filter: 'stage' } : {}) } });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  function confirmDelete() {
    Alert.alert('Delete this moment?', "This can't be undone.", [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteMoment(moment.id!).then(() => router.back(), setError) },
    ]);
  }

  const read = moment.read_status === 'ok' ? moment.read : null;

  // docs/mockups/Error state.png: the moment is saved; its read is made later or on "Try again".
  if (moment.read_status === 'pending') {
    async function tryAgain() {
      setRetrying(true);
      setNotice(null);
      try {
        track('ai_read_requested', { kind: moment.kind });
        const r = await retryRead(moment.id!);
        if (r.status === 'limit') setNotice(LIMIT_LINE);
        else if (r.status === 'gone') router.back();
        else q.reload();
      } catch {
        // Still offline or the read failed again: stays pending.
      } finally {
        setRetrying(false);
      }
    }
    return (
      <Screen
        footer={
          <>
            <Button label="Try again" loading={retrying} onPress={tryAgain} />
            <Button label="Back to Reflect" variant="link" onPress={() => router.back()} />
          </>
        }
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={8} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
            <ChevronLeft />
          </Pressable>
          <Text style={[t.title, styles.title]} accessibilityRole="header">What was in play</Text>
        </View>
        {!online ? <OfflineBanner /> : null}
        <Card style={styles.card}>
          <Text style={styles.happened}>What happened · saved</Text>
          <Text style={t.body}>{moment.text}</Text>
        </Card>
        <Card style={styles.failed}>
          <View style={styles.retryMark} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><RetryIcon size={28} /></View>
          <Text style={[t.heading, t.center]}>We could not get a read right now</Text>
          <Text style={[t.secondary, t.center]}>Your moment is saved. We will make the read when you are back online, or you can try again.</Text>
        </Card>
        {notice ? <InfoBox><Text style={t.note}>{notice}</Text></InfoBox> : null}
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        read ? (
          <View style={styles.buttons}>
            <Button label="Find an experiment for this" style={styles.find} loading={busy === 'find'} disabled={!!busy} onPress={find} />
            {!saved ? <Button label="Save" variant="secondary" style={styles.save} loading={busy === 'save'} disabled={!!busy} onPress={save} /> : null}
          </View>
        ) : undefined
      }
    >
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
          <ChevronLeft />
        </Pressable>
        <Text style={[t.title, styles.title]} accessibilityRole="header">What was in play</Text>
      </View>
      {read ? (
        <View style={styles.pill}><Text style={styles.pillText}>AI read · a lens, not a verdict</Text></View>
      ) : null}

      <Card style={styles.card}>
        <Text style={styles.happened}>{`What happened · ${date}`}</Text>
        <Text style={t.body}>{moment.text}</Text>
      </Card>

      {moment.read_status === 'safety' ? (
        <InfoBox><Text style={t.body}>{SAFETY_LINE}</Text></InfoBox>
      ) : null}

      {read ? (
        <>
          <Card style={styles.card}>
            <Text style={t.heading}>Functions in play</Text>
            {byStrength(read).map((f, i) => (
              <View key={f.code} style={[styles.fnRow, i > 0 && styles.fnDivider]}>
                <FunctionBadge code={f.code} shape="circle" size={32} />
                <View style={styles.fnText}>
                  <View style={styles.fnHead}>
                    <Text style={styles.fnName}>{FUNCTION_NAMES[f.code]}</Text>
                    <Text style={styles.strength}>{f.strength}</Text>
                  </View>
                  <Text style={t.secondary}>{f.line}</Text>
                </View>
              </View>
            ))}
          </Card>
          <InfoBox style={styles.tryBox}>
            <Text style={t.bodyStrong}>Try next time</Text>
            <Text style={t.body}>{read.try_next_time}</Text>
          </InfoBox>
          <View style={styles.fitRow}>
            <Text style={[t.body, styles.fitLabel]}>Does this read fit?</Text>
            <FitButton label="Yes" selected={moment.fit_feedback === 'yes'} onPress={() => fit('yes')} />
            <FitButton label="Not quite" selected={moment.fit_feedback === 'not_quite'} onPress={() => fit('not_quite')} />
          </View>
          <Text style={t.caption}>Reads are suggestions. They never change your wheel; only tests and check-ins do.</Text>
        </>
      ) : null}

      {saved ? <Button label="Delete" variant="dangerLink" onPress={confirmDelete} style={styles.delete} /> : null}
    </Screen>
  );
}

function FitButton({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={label}
      style={[styles.fit, selected && styles.fitOn]}
    >
      <Text style={[styles.fitText, selected && styles.fitTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  back: { width: minTapTarget, height: minTapTarget, justifyContent: 'center', marginLeft: -spacing.sm },
  title: { flex: 1 },
  pill: { alignSelf: 'flex-start', backgroundColor: colors.tint, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 },
  pillText: { fontFamily: fonts.bodySemiBold, fontSize: type.small, color: colors.primary },
  card: { gap: spacing.sm, padding: spacing.lg },
  happened: { fontFamily: fonts.bodySemiBold, fontSize: type.small, color: colors.textSecondary },
  fnRow: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm + 2 },
  fnDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  fnText: { flex: 1, gap: 2 },
  fnHead: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  fnName: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, color: colors.text },
  strength: { fontFamily: fonts.bodySemiBold, fontSize: type.small, color: colors.text },
  tryBox: { gap: spacing.xs },
  fitRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  fitLabel: { flex: 1, minWidth: 140 },
  fit: { minHeight: minTapTarget, paddingHorizontal: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, justifyContent: 'center' },
  fitOn: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.selectedFill, paddingHorizontal: spacing.lg - 1 },
  fitText: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.text },
  fitTextOn: { color: colors.primary },
  delete: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  failed: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl, paddingHorizontal: spacing.lg },
  retryMark: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  buttons: { flexDirection: 'row', gap: spacing.md },
  find: { flex: 2.4 },
  save: { flex: 1 },
});
