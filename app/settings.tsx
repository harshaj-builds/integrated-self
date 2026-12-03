import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useFocusEffect, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { exportMyData, signOut } from '@/auth';
import { BackLink, Button, ErrorView, InfoBox, LoadingView, Screen, SettingsGroup, SettingsRow, Sheet, t } from '@/components';
import { flush, pendingCount } from '@/lib/queue';
import { useAsync } from '@/lib/useAsync';
import { loadSettings, setFollowup, setName, setReminder } from '@/settings/data';
import { appVersion, FEEDBACK_COPY, openFeedbackDraft } from '@/settings/feedback';
import { sendTestCrash } from '@/telemetry/crash';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';

const toDate = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h!, m!, 0, 0);
  return d;
};
const toHHMM = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const display = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// docs/mockups/Settings.png (no 988 row and no Experiment length row in v1: docs/spec.md "Settings").
export default function Settings() {
  const q = useAsync(loadSettings, []);
  useFocusEffect(useCallback(() => q.reload(), [q.reload]));
  const [sheet, setSheet] = useState<null | 'name' | 'reminder'>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [time, setTime] = useState(new Date());
  const [busy, setBusy] = useState<null | 'save' | 'off' | 'export' | 'logout'>(null);

  if (q.loading && !q.data) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const d = q.data;

  const run = async (what: NonNullable<typeof busy>, fn: () => Promise<unknown>) => {
    setBusy(what);
    try {
      await fn();
      setSheet(null);
      q.reload();
    } catch (e) {
      Alert.alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  async function onExport() {
    setBusy('export');
    try {
      const { url } = await exportMyData();
      await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      Alert.alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function onLogout() {
    setBusy('logout');
    await flush().catch(() => {});
    const out = async () => {
      await signOut();
      router.replace('/welcome');
    };
    if (pendingCount() === 0) return out();
    setBusy(null);
    Alert.alert('Log out?', "Some entries haven't synced yet and will be lost.", [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => out() },
    ]);
  }

  return (
    <Screen
      footer={
        <>
          <Button label="Log out" variant="secondary" loading={busy === 'logout'} onPress={onLogout} />
          <Button label="Delete account" variant="dangerLink" onPress={() => router.push('/delete-account')} />
        </>
      }
    >
      <BackLink label="Today" />
      <Text style={[t.display, styles.title]} accessibilityRole="header">Settings</Text>

      <View style={styles.profile}>
        <View style={styles.avatar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={styles.initial}>{(d.name || '?').slice(0, 1).toUpperCase()}</Text>
        </View>
        <Text style={styles.name} numberOfLines={1}>{d.name}</Text>
        <Pressable
          onPress={() => { setNameDraft(d.name); setSheet('name'); }}
          hitSlop={8} style={styles.edit} accessibilityRole="button" accessibilityLabel="Edit name"
        >
          <Text style={styles.editText}>Edit</Text>
        </Pressable>
      </View>

      <SettingsGroup>
        <SettingsRow first label="Your type" value={d.type ?? ''} onPress={() => router.push('/change-type')} />
        <SettingsRow
          label="Daily reminder"
          value={d.remindersEnabled ? display(toDate(d.reminderTime)) : 'Off'}
          onPress={() => { setTime(toDate(d.reminderTime)); setSheet('reminder'); }}
        />
        <SettingsRow
          label="Check in 1 hour after a reset"
          toggle={{ value: d.followupEnabled, onChange: (v) => run('save', () => setFollowup(v)) }}
        />
      </SettingsGroup>

      <SettingsGroup>
        <SettingsRow first label="Privacy and data" onPress={() => router.push('/privacy')} />
        <SettingsRow label="Export my data" onPress={busy ? undefined : onExport} />
        <SettingsRow label="How this works" onPress={() => router.push('/how-this-works')} />
      </SettingsGroup>

      {__DEV__ ? (
        // Development builds only (not in preview or App Store builds): checks the Sentry setup.
        <SettingsGroup>
          <SettingsRow
            first label="Send test crash"
            onPress={() => {
              const id = sendTestCrash();
              Alert.alert(id ? `Sent to Sentry: ${id.slice(0, 8)}` : 'Sentry is not set up (no DSN in app.json)');
            }}
          />
          <SettingsRow label="Stage replay" onPress={() => router.push('/dev/stages' as Href)} />
        </SettingsGroup>
      ) : null}

      <InfoBox>
        <Text style={t.body}>
          Cognitive functions are a lens for self-reflection, not a clinical or scientific measure. If you are struggling, a professional or someone you trust can help more than an app.
        </Text>
      </InfoBox>

      {/* Long press opens a feedback mail draft (hidden action, docs/spec.md "Settings"). */}
      <Pressable
        onLongPress={async () => {
          if (!(await openFeedbackDraft())) Alert.alert(FEEDBACK_COPY.noMailTitle, FEEDBACK_COPY.noMail, [{ text: FEEDBACK_COPY.ok }]);
        }}
        style={styles.version} accessibilityHint={FEEDBACK_COPY.versionHint}
      >
        <Text style={styles.versionText}>{FEEDBACK_COPY.version(appVersion().version, appVersion().build)}</Text>
      </Pressable>

      <Sheet visible={sheet === 'name'} title="Your name" onClose={() => setSheet(null)}>
        <TextInput
          value={nameDraft} onChangeText={setNameDraft} maxLength={40} autoFocus autoCapitalize="words" autoCorrect={false}
          textContentType="givenName" style={styles.input} accessibilityLabel="Your name"
        />
        <Button label="Save" disabled={!nameDraft.trim()} loading={busy === 'save'} onPress={() => run('save', () => setName(nameDraft))} />
        <Button label="Cancel" variant="link" onPress={() => setSheet(null)} />
      </Sheet>

      <Sheet visible={sheet === 'reminder'} title="Daily reminder" onClose={() => setSheet(null)}>
        <DateTimePicker value={time} mode="time" display="spinner" onChange={(_, v) => v && setTime(v)} textColor={colors.text} />
        <Button label="Save" loading={busy === 'save'} disabled={!!busy} onPress={() => run('save', () => setReminder(toHHMM(time)))} />
        {d.remindersEnabled ? (
          <Button label="Turn off reminders" variant="link" loading={busy === 'off'} disabled={!!busy} onPress={() => run('off', () => setReminder(null))} />
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: spacing.xs },
  profile: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.lg, backgroundColor: colors.card, borderRadius: radius.lg + 4,
    borderWidth: 1, borderColor: colors.border, padding: spacing.lg,
  },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: fonts.serifRegular, fontSize: type.title - 2, color: colors.primary },
  name: { flex: 1, fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge + 2, color: colors.text },
  edit: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.xs },
  version: { minHeight: minTapTarget, alignItems: 'center', justifyContent: 'center' },
  versionText: { fontFamily: fonts.body, fontSize: type.small, color: colors.textSecondary },
  editText: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, color: colors.primary },
  input: {
    minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.card,
    paddingHorizontal: spacing.lg, fontFamily: fonts.bodyMedium, fontSize: type.bodyLarge, color: colors.text,
  },
});
