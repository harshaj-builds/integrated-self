import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput } from 'react-native';
import { sendMagicLink } from '@/auth';
import { Button, PlaceholderScreen } from '@/components';
import { colors, fonts, radius, spacing } from '@/theme';

// TODO(copy): there is no mockup for the email step. Strings below are placeholders
// reused from "Save your progress" and must be replaced when the mockup exists.
export default function EmailSignIn() {
  const { name } = useLocalSearchParams<{ name?: string }>();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    try {
      await sendMagicLink(email, name);
      setSent(true);
    } catch (e) {
      Alert.alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PlaceholderScreen title="Continue with email">
      <TextInput
        value={email}
        onChangeText={setEmail}
        style={styles.input}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        accessibilityLabel="Email"
        placeholder="you@example.com"
        placeholderTextColor={colors.textSecondary}
      />
      {sent ? <Text style={styles.sent}>{email}</Text> : null}
      <Button label="Continue with email" onPress={send} disabled={busy || !email.includes('@')} />
      <Button label="Back" variant="secondary" onPress={() => router.back()} />
    </PlaceholderScreen>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg,
    backgroundColor: colors.card, paddingHorizontal: spacing.lg, fontFamily: fonts.body, fontSize: 17, color: colors.text,
  },
  sent: { fontFamily: fonts.body, fontSize: 16, color: colors.textSecondary },
});
