import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Screen, StepHeader, t } from '@/components';
import { SignInButtons, TermsLine } from '@/onboarding/SignInButtons';
import { spacing } from '@/theme';

// "Save your progress" layout with the sign-in copy you specified. No step line, name or 18+.
export default function SignIn() {
  return (
    <Screen footer={<TermsLine />}>
      <StepHeader label="" onBack={() => router.back()} />
      <Text style={[t.title, styles.title]} accessibilityRole="header">Welcome back</Text>
      <Text style={t.lead}>Sign in to pick up where you left off.</Text>
      <View style={styles.buttons}>
        <SignInButtons />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.lg },
  buttons: { marginTop: spacing.lg },
});
