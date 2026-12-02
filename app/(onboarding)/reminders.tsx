import DateTimePicker from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Button, ErrorView, LoadingView, Screen, StepHeader, t } from '@/components';
import { supabase } from '@/db/client';
import { cachedConfig } from '@/lib/config';
import { useAsync } from '@/lib/useAsync';
import { requestPermission, syncDailyReminders } from '@/notifications';
import { colors, fonts, radius, spacing, type } from '@/theme';
import { track } from '@/telemetry/analytics';

const toDate = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h!, m!, 0, 0);
  return d;
};
const toHHMM = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const display = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// docs/mockups/Reminders.png
export default function Reminders() {
  const q = useAsync(async () => {
    const { data: auth } = await supabase.auth.getUser();
    const { data, error } = await supabase.from('users').select('id, reminder_time, followup_enabled').eq('id', auth.user!.id).single();
    if (error) throw error;
    return data;
  }, []);
  const [time, setTime] = useState<Date | null>(null);
  const [followup, setFollowup] = useState(true);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState<null | 'on' | 'off'>(null);

  useEffect(() => {
    if (q.data) {
      setTime(toDate(q.data.reminder_time));
      setFollowup(q.data.followup_enabled);
    }
  }, [q.data]);

  if (q.loading || !time) return q.error ? <ErrorView error={q.error} onRetry={q.reload} /> : <LoadingView />;

  async function finish(turnOn: boolean) {
    setBusy(turnOn ? 'on' : 'off');
    try {
      const patch: { onboarding_completed_at: string; reminders_enabled: boolean; reminder_time?: string; followup_enabled?: boolean } = {
        onboarding_completed_at: new Date().toISOString(),
        reminders_enabled: turnOn, // "Not now": Settings shows the daily reminder as Off
      };
      if (turnOn) {
        patch.reminder_time = toHHMM(time!);
        patch.followup_enabled = followup;
      }
      const { error } = await supabase.from('users').update(patch).eq('id', q.data!.id);
      if (error) throw error;
      if (turnOn && (await requestPermission())) await syncDailyReminders(cachedConfig());
      track('onboarding_step_completed', { step: 'reminders' });
      router.replace('/today');
    } catch (e) {
      Alert.alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen
      footer={
        <>
          <Button label="Turn on reminders" loading={busy === 'on'} disabled={!!busy} onPress={() => finish(true)} />
          <Button label="Not now" variant="link" disabled={!!busy} onPress={() => finish(false)} />
        </>
      }
    >
      <StepHeader label="Step 4 of 4 · Reminders" step={4} />
      <Text style={[t.title, styles.title]} accessibilityRole="header">A nudge that fits your day</Text>
      <Text style={t.lead}>Experiments work best when you remember them before the moment, not after.</Text>

      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>Daily experiment reminder</Text>
            <Text style={styles.rowSub}>One short reminder</Text>
          </View>
          <Pressable
            style={styles.timePill}
            onPress={() => setPicking((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={`Daily experiment reminder time, ${display(time)}`}
            accessibilityHint="Opens a time picker"
            accessibilityState={{ expanded: picking }}
          >
            <Text style={styles.timeText}>{display(time)}</Text>
          </Pressable>
        </View>
        {picking ? (
          <DateTimePicker value={time} mode="time" display="spinner" onChange={(_, d) => d && setTime(d)} textColor={colors.text} />
        ) : null}
        <View style={styles.divider} />
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle} nativeID="followupLabel">Check in after a stress reset</Text>
            <Text style={styles.rowSub}>One question an hour later: did it help?</Text>
          </View>
          <Switch
            value={followup}
            onValueChange={setFollowup}
            trackColor={{ true: colors.primary, false: colors.track }}
            accessibilityLabel="Check in after a stress reset"
            accessibilityLabelledBy="followupLabel"
          />
        </View>
      </View>

      <View style={styles.never}>
        <Text style={t.bodyStrong}>We never send</Text>
        <Text style={t.secondary}>Streak warnings, guilt messages or more than two notifications a day. You can change all of this in Settings.</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.lg },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg + 4, paddingHorizontal: spacing.lg, marginTop: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.text },
  rowSub: { fontFamily: fonts.body, fontSize: type.caption + 1, lineHeight: 19, color: colors.textSecondary },
  timePill: {
    minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.background, justifyContent: 'center',
  },
  timeText: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, color: colors.text },
  divider: { height: 1, backgroundColor: colors.border },
  never: { gap: spacing.sm, paddingHorizontal: spacing.xs, marginTop: spacing.sm },
});
