import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';
import { BackLink, Button, ErrorView, LoadingView, Screen, t, TypeGrid } from '@/components';
import type { PersonalityType } from '@/engine';
import { useAsync } from '@/lib/useAsync';
import { changeType, loadSettings } from '@/settings/data';
import { spacing } from '@/theme';

// Settings > Your type: the onboarding type picker, then a confirm (docs/spec.md "Settings").
export default function ChangeType() {
  const q = useAsync(loadSettings, []);
  const [picked, setPicked] = useState<PersonalityType | null>(null);
  const [busy, setBusy] = useState(false);

  if (q.loading && !q.data) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const current = q.data.type;
  const choice = picked ?? current;

  function confirm() {
    if (!choice || choice === current) return router.back();
    Alert.alert(`Change your type to ${choice}?`, 'Your wheel, path and focus will be rearranged around the new type. Your scores stay.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Change type',
        onPress: async () => {
          setBusy(true);
          try {
            await changeType(choice);
            router.back();
          } catch (e) {
            Alert.alert((e as Error).message);
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  }

  return (
    <Screen footer={<Button label="Continue" disabled={!choice || choice === current} loading={busy} onPress={confirm} />}>
      <BackLink label="Settings" />
      <Text style={[t.title, styles.title]} accessibilityRole="header">Which type are you?</Text>
      <TypeGrid picked={choice} onPick={setPicked} />
    </Screen>
  );
}

const styles = StyleSheet.create({ title: { marginBottom: spacing.xs } });
