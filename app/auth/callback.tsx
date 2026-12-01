import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { completeMagicLink } from '@/auth';
import { afterSignIn } from '@/onboarding/flow';
import { colors, fonts } from '@/theme';

// Target of the magic link: integratedself://auth/callback?code=...
export default function AuthCallback() {
  const params = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const [error, setError] = useState<string | null>(params.error_description ?? null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current || !params.code) return;
    ran.current = true;
    completeMagicLink(params.code)
      .then(() => afterSignIn())
      .then((route) => router.replace(route))
      .catch((e: Error) => setError(e.message));
  }, [params.code]);

  return (
    <View style={styles.wrap}>
      {error ? <Text style={styles.err}>{error}</Text> : <ActivityIndicator color={colors.primary} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, padding: 24 },
  err: { fontFamily: fonts.body, fontSize: 16, color: colors.text, textAlign: 'center' },
});
