import { Link, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { exportMyData, signOut } from '@/auth';
import { PlaceholderScreen } from '@/components';
import { colors, fonts, minTapTarget, radius, spacing } from '@/theme';

// Partial build of docs/mockups/Settings.png: only the account rows needed for Step 2.
export default function Settings() {
  async function onExport() {
    try {
      const { url } = await exportMyData();
      await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      Alert.alert((e as Error).message);
    }
  }

  return (
    <PlaceholderScreen title="Settings">
      <View style={styles.card}>
        <Pressable style={styles.row} onPress={onExport} accessibilityRole="button">
          <Text style={styles.rowText}>Export my data</Text>
          <Text style={styles.chev}>›</Text>
        </Pressable>
      </View>
      <Pressable
        style={styles.logout}
        onPress={async () => {
          await signOut();
          router.dismissAll();
          router.replace('/save-progress');
        }}
        accessibilityRole="button"
      >
        <Text style={styles.logoutText}>Log out</Text>
      </Pressable>
      <Link href="/delete-account" asChild>
        <Pressable style={styles.delete} accessibilityRole="button">
          <Text style={styles.deleteText}>Delete account</Text>
        </Pressable>
      </Link>
    </PlaceholderScreen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg },
  row: { minHeight: 56, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowText: { fontFamily: fonts.body, fontSize: 17, color: colors.text },
  chev: { fontSize: 22, color: colors.textSecondary },
  logout: {
    minHeight: 52, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xxl,
  },
  logoutText: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.text },
  delete: { minHeight: minTapTarget, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.danger },
});
