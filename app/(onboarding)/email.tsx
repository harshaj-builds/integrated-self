import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { isReviewEmail, sendMagicLink, signInWithReviewPassword } from '@/auth';
import { afterSignIn } from '@/onboarding/flow';
import { Button, PlaceholderScreen } from '@/components';
import { colors, fonts, radius, spacing } from '@/theme';

// No mockup exists for this step. Copy approved by the user on 2026-11-30 as interim
// wording; replace when the mockup lands.
const COPY = {
  sent: 'Check your email. Tap the link on this iPhone to sign in.',
  tooMany: 'Too many tries. Wait a few minutes and try again.',
};
const RESEND_SECONDS = 60;

function friendlyError(e: unknown): string {
  const err = e as { status?: number; code?: string; message?: string };
  if (err.status === 429 || err.code === 'over_email_send_rate_limit' || err.code === 'over_request_rate_limit') {
    return COPY.tooMany;
  }
  return err.message ?? String(e);
}

export default function EmailSignIn() {
  const { name } = useLocalSearchParams<{ name?: string }>();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const [password, setPassword] = useState('');
  // App Review demo accounts only (docs/spec.md "Reviewer sign-in"); every other email is unchanged.
  const review = isReviewEmail(email);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function send() {
    if (busy || wait > 0) return;
    setBusy(true);
    setError(null);
    try {
      await sendMagicLink(email, name);
      setSent(true);
      setWait(RESEND_SECONDS);
    } catch (e) {
      setSent(false);
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  async function signInReview() {
    if (busy || !password) return;
    setBusy(true);
    setError(null);
    try {
      await signInWithReviewPassword(email, password);
      router.replace(await afterSignIn());
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PlaceholderScreen title="Continue with email">
      <TextInput
        value={email}
        onChangeText={(t) => {
          setEmail(t);
          setError(null);
        }}
        style={styles.input}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        accessibilityLabel="Email"
        placeholder="you@example.com"
        placeholderTextColor={colors.textSecondary}
        editable={!busy}
      />
      {review ? (
        <TextInput
          value={password}
          onChangeText={(t) => {
            setPassword(t);
            setError(null);
          }}
          style={styles.input}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          accessibilityLabel="Password"
          placeholder="Password"
          placeholderTextColor={colors.textSecondary}
          editable={!busy}
          onSubmitEditing={signInReview}
        />
      ) : null}
      {sent && !review ? (
        <Text style={styles.sent} accessibilityLiveRegion="polite">
          {COPY.sent}
        </Text>
      ) : null}
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="assertive">
          {error}
        </Text>
      ) : null}
      {review ? (
        <Button label="Sign in" onPress={signInReview} loading={busy} disabled={busy || !password} style={busy || !password ? { opacity: 0.5 } : undefined} />
      ) : (
        <Button
          label={wait > 0 ? `Continue with email (${wait})` : 'Continue with email'}
          onPress={send}
          disabled={busy || wait > 0 || !email.includes('@')}
          style={busy || wait > 0 || !email.includes('@') ? { opacity: 0.5 } : undefined}
        />
      )}
      <Button label="Back" variant="secondary" onPress={() => router.back()} />
    </PlaceholderScreen>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.lg,
    fontFamily: fonts.body,
    fontSize: 17,
    color: colors.text,
  },
  sent: { fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 22, color: colors.text },
  error: { fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 22, color: colors.danger },
});
