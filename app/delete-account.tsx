import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { deleteMyAccount, exportMyData } from '@/auth';
import { BackLink, Button, Card, Screen, t } from '@/components';
import { colors, fonts, radius, spacing, type } from '@/theme';

// docs/mockups/Delete account.png
const DELETES = [
  'Your wheel and its history',
  'Test, check-in and reset answers',
  'Logged tries, notes and saved moments',
  'Outside-view answers people gave you',
];

export default function DeleteAccount() {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState<null | 'export' | 'delete'>(null);
  const confirmed = typed === 'DELETE';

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

  async function onDelete() {
    if (!confirmed || busy) return;
    setBusy('delete');
    try {
      await deleteMyAccount();
      router.dismissAll();
      router.replace('/welcome');
    } catch (e) {
      Alert.alert((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <Screen
      footer={
        <>
          <Button label="Delete account" variant="danger" disabled={!confirmed || busy !== null} loading={busy === 'delete'} onPress={onDelete} />
          <Button label="Keep my account" variant="link" disabled={busy === 'delete'} onPress={() => router.back()} />
        </>
      }
    >
      <BackLink label="Back" />
      <Text style={[t.display, styles.title]} accessibilityRole="header">Delete your account?</Text>
      <Text style={t.lead}>This cannot be undone. Everything is removed from our servers within 30 days.</Text>

      <Card style={styles.card}>
        <Text style={t.bodyStrong}>This deletes</Text>
        {DELETES.map((d) => (
          <View key={d} style={styles.bullet}>
            <Text style={t.bodyLarge} accessibilityElementsHidden importantForAccessibility="no">·</Text>
            <Text style={[t.bodyLarge, styles.flex]}>{d}</Text>
          </View>
        ))}
      </Card>

      <Button label="Export my data first" variant="secondary" loading={busy === 'export'} disabled={busy !== null} onPress={onExport} />

      <Text style={[t.bodyStrong, styles.label]} nativeID="confirm-label">Type DELETE to confirm</Text>
      <TextInput
        value={typed}
        onChangeText={setTyped}
        placeholder="DELETE"
        placeholderTextColor={colors.textSecondary}
        autoCapitalize="characters"
        autoCorrect={false}
        style={styles.input}
        accessibilityLabel="Type DELETE to confirm"
        accessibilityLabelledBy="confirm-label"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: -spacing.xs },
  card: { gap: spacing.sm, padding: spacing.lg + 2 },
  bullet: { flexDirection: 'row', gap: spacing.md, paddingLeft: spacing.xs },
  flex: { flex: 1 },
  label: { marginTop: spacing.sm },
  input: {
    minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.card,
    paddingHorizontal: spacing.lg, fontFamily: fonts.bodyMedium, fontSize: type.bodyLarge, color: colors.text,
  },
});
