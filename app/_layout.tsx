import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { SourceSerif4_400Regular, SourceSerif4_600SemiBold } from '@expo-google-fonts/source-serif-4';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { AuthProvider } from '@/auth';
import { supabase } from '@/db/client';
import { refreshConfig } from '@/lib/config';
import { flush } from '@/lib/queue';
import { listenForTaps, syncDailyReminders } from '@/notifications';
import { startScreenshotDriver } from '@/dev/screenshotDriver';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();

const modal = { presentation: 'modal' as const };

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    SourceSerif4_400Regular,
    SourceSerif4_600SemiBold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  // Notification taps open their screen; config and reminders refresh on sign-in and on open.
  useEffect(() => {
    const stopTaps = listenForTaps();
    const stopDriver = startScreenshotDriver();
    const refresh = () => {
      flush().catch(() => {});
      return refreshConfig()
        .then((cfg) => syncDailyReminders(cfg))
        .catch(() => {});
    };
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') refresh();
    });
    const app = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      stopTaps();
      stopDriver();
      data.subscription.unsubscribe();
      app.remove();
    };
  }, []);

  if (!loaded && !error) return null;

  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="experiment" options={modal} />
        <Stack.Screen name="log-try" options={modal} />
        <Stack.Screen name="library" options={modal} />
        <Stack.Screen name="week-summary" options={modal} />
        <Stack.Screen name="reset-followup" options={modal} />
        <Stack.Screen name="path" />
        <Stack.Screen name="all-eight" />
        <Stack.Screen name="moment" />
        <Stack.Screen name="invite" />
        <Stack.Screen name="reset" options={modal} />
        <Stack.Screen name="check-in" options={modal} />
        <Stack.Screen name="test" options={modal} />
        <Stack.Screen name="test-result" options={modal} />
        <Stack.Screen name="settings" options={modal} />
        <Stack.Screen name="delete-account" options={modal} />
        <Stack.Screen name="auth/callback" />
      </Stack>
    </AuthProvider>
  );
}
