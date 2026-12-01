import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing, type } from '@/theme';
import { Button } from './Button';
import { OfflineIcon, RetryIcon } from './icons';

/** Full-screen loading state. */
export function LoadingView({ label = 'Loading' }: { label?: string }) {
  return (
    <View style={styles.center} accessible accessibilityLabel={label} accessibilityRole="progressbar">
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

const isOffline = (e: unknown) => /network|fetch|offline|timed out/i.test(String((e as Error)?.message ?? e));

/**
 * Load failure. Pattern and copy from docs/mockups/Error state.png: offline banner
 * when the network is the cause, retry mark, "Try again".
 */
export function ErrorView({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <View style={styles.errorWrap}>
      {isOffline(error) ? <OfflineBanner /> : null}
      <View style={styles.center}>
        <View style={styles.retryMark} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <RetryIcon />
        </View>
      </View>
      <Button label="Try again" onPress={onRetry} />
    </View>
  );
}

export function OfflineBanner() {
  return (
    <View style={styles.banner} accessibilityRole="alert">
      <OfflineIcon />
      <Text style={styles.bannerText}>You are offline. Tries and check-ins you log still save on this phone and sync later.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  errorWrap: { flex: 1, padding: spacing.xl - 4, gap: spacing.lg },
  retryMark: { width: 56 * 2, height: 56 * 2, borderRadius: 56, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  banner: {
    flexDirection: 'row', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg,
    backgroundColor: colors.warningFill, borderWidth: 1, borderColor: colors.warningBorder,
  },
  bannerText: { flex: 1, fontFamily: fonts.body, fontSize: type.body, lineHeight: 22, color: colors.warningText },
});
