import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SignInCancelled, signInWithApple, signInWithGoogle } from '@/auth';
import { colors, fonts, minTapTarget, radius, spacing } from '@/theme';

// docs/mockups/Save your progress.png
export default function SaveProgress() {
  const [name, setName] = useState('');
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState<null | 'apple' | 'google'>(null);

  async function run(kind: 'apple' | 'google') {
    if (!adult || busy) return;
    setBusy(kind);
    try {
      if (kind === 'apple') await signInWithApple(name);
      else await signInWithGoogle(name);
      router.replace('/today');
    } catch (e) {
      if (!(e instanceof SignInCancelled)) Alert.alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const disabled = !adult || busy !== null;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.step}>Step 3 of 4 · Save your progress</Text>
        <Text style={styles.title} accessibilityRole="header">Keep your wheel safe</Text>
        <Text style={styles.body}>An account saves your progress and moves it to a new phone.</Text>

        <Text style={styles.label}>What should we call you?</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          style={styles.input}
          autoComplete="given-name"
          textContentType="givenName"
          accessibilityLabel="What should we call you?"
        />

        <Pressable
          style={[styles.btn, styles.apple, disabled && styles.disabled]}
          onPress={() => run('apple')}
          disabled={disabled}
          accessibilityRole="button"
        >
          {busy === 'apple' ? <ActivityIndicator color={colors.onPrimary} /> : (
            <Text style={[styles.btnText, { color: colors.onPrimary }]}>{''}  Continue with Apple</Text>
          )}
        </Pressable>
        <Pressable
          style={[styles.btn, styles.outline, disabled && styles.disabled]}
          onPress={() => run('google')}
          disabled={disabled}
          accessibilityRole="button"
        >
          {busy === 'google' ? <ActivityIndicator color={colors.text} /> : (
            <Text style={styles.btnText}>Continue with Google</Text>
          )}
        </Pressable>
        <Pressable
          style={[styles.btn, styles.outline, disabled && styles.disabled]}
          onPress={() => router.push({ pathname: '/email', params: { name } })}
          disabled={disabled}
          accessibilityRole="button"
        >
          <Text style={styles.btnText}>Continue with email</Text>
        </Pressable>

        <Pressable
          style={styles.checkRow}
          onPress={() => setAdult((v) => !v)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: adult }}
        >
          <View style={[styles.box, adult && styles.boxOn]}>{adult && <Text style={styles.tick}>✓</Text>}</View>
          <Text style={styles.checkLabel}>I am 18 or older</Text>
        </Pressable>

        <Text style={styles.footer}>
          By continuing you agree to the Terms and Privacy Policy. You can export or delete your data any time.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.md },
  step: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.textSecondary, marginBottom: spacing.xl },
  title: { fontFamily: fonts.serif, fontSize: 34, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colors.textSecondary, marginBottom: spacing.sm },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.text },
  input: {
    minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg,
    backgroundColor: colors.card, paddingHorizontal: spacing.lg, fontFamily: fonts.body, fontSize: 17, color: colors.text,
  },
  btn: { minHeight: Math.max(minTapTarget, 52), borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  apple: { backgroundColor: colors.appleButton },
  outline: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  disabled: { opacity: 0.5 },
  btnText: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.text },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTapTarget },
  box: { width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.primary },
  tick: { color: colors.onPrimary, fontSize: 16, fontFamily: fonts.bodySemiBold },
  checkLabel: { fontFamily: fonts.body, fontSize: 16, color: colors.text },
  footer: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xxl },
});
