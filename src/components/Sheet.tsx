import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '@/theme';
import { t } from './typography';

/** Bottom sheet with a title (same look as the Reflect consent sheet). */
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.scrim} onPress={onClose} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        <SafeAreaView edges={['bottom']} style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.handle} />
          <Text style={t.heading} accessibilityRole="header">{title}</Text>
          {children}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrim: { flex: 1, backgroundColor: 'rgba(31, 26, 61, 0.4)' },
  sheet: {
    backgroundColor: colors.background, borderTopLeftRadius: radius.lg + 4, borderTopRightRadius: radius.lg + 4,
    paddingHorizontal: spacing.xl - 4, paddingTop: spacing.md, paddingBottom: spacing.md, gap: spacing.md,
  },
  handle: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: colors.track, marginBottom: spacing.sm },
});
