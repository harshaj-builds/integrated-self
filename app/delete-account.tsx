import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { deleteMyAccount, exportMyData } from '@/auth';
import { colors, fonts, minTapTarget, radius, spacing } from '@/theme';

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
      router.replace('/save-progress');
    } catch (e) {
      Alert.alert((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} style={styles.back} accessibilityRole="button">
          <Text style={styles.backText}>‹  Back</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">Delete your account?</Text>
        <Text style={styles.body}>This cannot be undone. Everything is removed from our servers within 30 days.</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>This deletes</Text>
          {DELETES.map((d) => (
            <Text key={d} style={styles.item}>·  {d}</Text>
          ))}
        </View>

        <Pressable style={[styles.btn, styles.outline]} onPress={onExport} disabled={busy !== null} accessibilityRole="button">
          {busy === 'export' ? <ActivityIndicator color={colors.text} /> : <Text style={styles.outlineText}>Export my data first</Text>}
        </Pressable>

        <Text style={styles.label}>Type DELETE to confirm</Text>
        <TextInput
          value={typed}
          onChangeText={setTyped}
          placeholder="DELETE"
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="characters"
          autoCorrect={false}
          style={styles.input}
          accessibilityLabel="Type DELETE to confirm"
        />

        <View style={{ height: spacing.xxl }} />
        <Pressable
          style={[styles.btn, styles.danger, (!confirmed || busy !== null) && styles.disabled]}
          onPress={onDelete}
          disabled={!confirmed || busy !== null}
          accessibilityRole="button"
          accessibilityState={{ disabled: !confirmed }}
        >
          {busy === 'delete' ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={styles.dangerText}>Delete account</Text>}
        </Pressable>
        <Pressable style={styles.keep} onPress={() => router.back()} accessibilityRole="button">
          <Text style={styles.keepText}>Keep my account</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.md },
  back: { minHeight: minTapTarget, justifyContent: 'center', alignSelf: 'flex-start' },
  backText: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.primary },
  title: { fontFamily: fonts.serif, fontSize: 32, color: colors.text, marginTop: spacing.md },
  body: { fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colors.textSecondary },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  cardTitle: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.text },
  item: { fontFamily: fonts.body, fontSize: 16, color: colors.text },
  btn: { minHeight: 52, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  outline: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  outlineText: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.text },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.text, marginTop: spacing.sm },
  input: {
    minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg,
    backgroundColor: colors.card, paddingHorizontal: spacing.lg, fontFamily: fonts.body, fontSize: 17, color: colors.text,
  },
  danger: { backgroundColor: colors.danger },
  dangerText: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.onPrimary },
  disabled: { opacity: 0.5 },
  keep: { minHeight: minTapTarget, alignItems: 'center', justifyContent: 'center' },
  keepText: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.primary },
});
