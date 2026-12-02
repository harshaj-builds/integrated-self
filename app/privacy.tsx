import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { exportMyData } from '@/auth';
import { BackLink, Button, ErrorView, LoadingView, Screen, SettingsGroup, SettingsRow, t } from '@/components';
import { useAsync } from '@/lib/useAsync';
import { setConsent } from '@/reflect/data';
import { loadSettings } from '@/settings/data';
import { analyticsEnabled, setAnalyticsEnabled } from '@/telemetry/analytics';
import { colors, radius, spacing } from '@/theme';

// docs/mockups/Privacy and data.png. "Share anonymous usage data" is kept on this phone and off by default.
export default function Privacy() {
  const q = useAsync(loadSettings, []);
  useFocusEffect(useCallback(() => q.reload(), [q.reload]));
  const [busy, setBusy] = useState<null | 'consent' | 'export' | 'usage'>(null);
  const [usage, setUsage] = useState(analyticsEnabled);

  if (q.loading && !q.data) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const d = q.data;

  async function toggleAi(allow: boolean) {
    setBusy('consent');
    try {
      await setConsent(allow);
      q.reload();
    } catch (e) {
      Alert.alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function toggleUsage(on: boolean) {
    setBusy('usage');
    setUsage(on);
    try {
      await setAnalyticsEnabled(on);
    } finally {
      setUsage(analyticsEnabled());
      setBusy(null);
    }
  }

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

  return (
    <Screen
      footer={
        <>
          <Button label="Export my data" variant="secondary" loading={busy === 'export'} onPress={onExport} />
          <Text style={[t.caption, t.center]}>Your download opens now. The link works for 24 hours.</Text>
          <Button label="Delete account and all data" variant="dangerLink" onPress={() => router.push('/delete-account')} />
        </>
      }
    >
      <BackLink label="Settings" />
      <Text style={[t.display, styles.title]} accessibilityRole="header">Privacy and data</Text>

      <View style={styles.card}>
        <Text style={t.bodyStrong}>What we store</Text>
        <Text style={t.body}>
          Your type, test and check-in answers, your wheel history, the tries you log, reset answers, and any moments or notes you write.
        </Text>
        <Text style={[t.bodyStrong, styles.gap]}>Who can see it</Text>
        <Text style={t.body}>Only you. People you invite answer questions about you, but never see your data.</Text>
        <Text style={[t.bodyStrong, styles.gap]}>AI reads in Reflect</Text>
        <Text style={t.body}>
          When you tap "See what was in play", that one moment's text and its kind are sent to Anthropic, our AI provider, to write the read. Your name, email, wheel and other moments are not sent.
        </Text>
      </View>

      <SettingsGroup>
        <SettingsRow
          first label="AI reads in Reflect" hint="Off means moments are saved without a read"
          toggle={{ value: d.aiConsent === true, onChange: toggleAi, disabled: busy === 'consent' }}
        />
        <SettingsRow
          label="Share anonymous usage data" hint="Helps us improve; never includes your writing"
          toggle={{ value: usage, onChange: toggleUsage, disabled: busy === 'usage' }}
        />
        <SettingsRow label="Outside view invites" onPress={() => router.push('/invites')} />
      </SettingsGroup>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: spacing.xs },
  card: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, padding: spacing.lg + 2, gap: spacing.xs },
  gap: { marginTop: spacing.md },
});
