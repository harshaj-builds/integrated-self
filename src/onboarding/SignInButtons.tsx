import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { SignInCancelled, signInWithApple, signInWithGoogle } from '@/auth';
import { AppleLogo, Button, GoogleMark, MailIcon, t } from '@/components';
import { colors, spacing } from '@/theme';
import { afterSignIn } from './flow';

type Props = { name?: string; disabled?: boolean };

/** Apple, Google and email buttons from "Save your progress", shared with "Welcome back". */
export function SignInButtons({ name, disabled }: Props) {
  const [busy, setBusy] = useState<null | 'apple' | 'google'>(null);

  async function run(kind: 'apple' | 'google') {
    if (disabled || busy) return;
    setBusy(kind);
    try {
      if (kind === 'apple') await signInWithApple(name);
      else await signInWithGoogle(name);
      router.replace(await afterSignIn(name));
    } catch (e) {
      if (!(e instanceof SignInCancelled)) Alert.alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={styles.wrap}>
      <Button label="Continue with Apple" variant="dark" icon={<AppleLogo />} loading={busy === 'apple'} disabled={disabled || !!busy} onPress={() => run('apple')} />
      <Button label="Continue with Google" variant="secondary" icon={<GoogleMark />} loading={busy === 'google'} disabled={disabled || !!busy} onPress={() => run('google')} />
      <Button
        label="Continue with email"
        variant="secondary"
        icon={<MailIcon />}
        disabled={disabled || !!busy}
        onPress={() => router.push({ pathname: '/email', params: name ? { name } : {} })}
      />
    </View>
  );
}

export function TermsLine() {
  return (
    <Text style={[t.caption, t.center]}>
      By continuing you agree to the <Text style={styles.link}>Terms</Text> and <Text style={styles.link}>Privacy Policy</Text>. You can export or delete your data any time.
    </Text>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  link: { color: colors.primary, textDecorationLine: 'underline', fontWeight: '600' },
});
