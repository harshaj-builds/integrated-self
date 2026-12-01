import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check, Screen, StepHeader, t } from '@/components';
import { readLocal, writeLocal } from '@/onboarding/store';
import { SignInButtons, TermsLine } from '@/onboarding/SignInButtons';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';

// docs/mockups/Save your progress.png
export default function SaveProgress() {
  const [name, setName] = useState(() => readLocal()?.name ?? '');
  const [adult, setAdult] = useState(false);

  return (
    <Screen footer={<TermsLine />}>
      <StepHeader label="Step 3 of 4 · Save your progress" step={3} onBack={router.canGoBack() ? () => router.back() : undefined} />
      <Text style={[t.title, styles.title]} accessibilityRole="header">Keep your wheel safe</Text>
      <Text style={t.lead}>An account saves your progress and moves it to a new phone.</Text>

      <Text style={[t.label, styles.label]} nativeID="nameLabel">What should we call you?</Text>
      <TextInput
        value={name}
        onChangeText={(v) => {
          setName(v);
          writeLocal((cur) => ({ ...cur, name: v }));
        }}
        style={styles.input}
        autoComplete="given-name"
        textContentType="givenName"
        accessibilityLabel="What should we call you?"
        accessibilityLabelledBy="nameLabel"
        returnKeyType="done"
      />

      <SignInButtons name={name} disabled={!adult} />

      <Pressable
        style={styles.checkRow}
        onPress={() => setAdult((v) => !v)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: adult }}
        accessibilityLabel="I am 18 or older"
      >
        <View style={[styles.box, adult && styles.boxOn]}>{adult ? <Check size={18} /> : null}</View>
        <Text style={t.bodyLarge}>I am 18 or older</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.lg },
  label: { marginTop: spacing.sm },
  input: {
    minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.card,
    paddingHorizontal: spacing.lg, fontFamily: fonts.body, fontSize: type.bodyLarge, color: colors.text, marginBottom: spacing.sm,
  },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTapTarget },
  box: { width: 24, height: 24, borderRadius: 5, borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.primary },
});
