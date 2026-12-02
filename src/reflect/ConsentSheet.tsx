import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, t } from '@/components';
import { colors, radius, spacing } from '@/theme';

// docs/spec.md "Reflect copy": AI consent, shown the first time someone asks for a read.
export function ConsentSheet({ visible, busy, onAllow, onNotNow }: { visible: boolean; busy: boolean; onAllow: () => void; onNotNow: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onNotNow}>
      <Pressable style={styles.scrim} onPress={onNotNow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
      <SafeAreaView edges={['bottom']} style={styles.sheet} accessibilityViewIsModal>
        <View style={styles.handle} />
        <Text style={t.heading} accessibilityRole="header">Use AI for this read?</Text>
        <Text style={t.body}>
          To write the read, the text of this moment and its kind are sent to Anthropic, our AI provider. Your name, email, wheel and other moments are not sent.
        </Text>
        <View style={styles.buttons}>
          <Button label="Allow AI reads" loading={busy} onPress={onAllow} />
          <Button label="Not now" variant="secondary" disabled={busy} onPress={onNotNow} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(31, 26, 61, 0.4)' },
  sheet: {
    backgroundColor: colors.background, borderTopLeftRadius: radius.lg + 4, borderTopRightRadius: radius.lg + 4,
    paddingHorizontal: spacing.xl - 4, paddingTop: spacing.md, gap: spacing.md,
  },
  handle: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.track, marginBottom: spacing.sm },
  buttons: { gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.md },
});
