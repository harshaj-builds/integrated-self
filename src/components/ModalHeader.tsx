import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, minTapTarget, spacing, type } from '@/theme';
import { ChevronLeft, CloseIcon } from './icons';

type Props = { title?: string; kind?: 'close' | 'back'; onClose?: () => void; right?: React.ReactNode; children?: React.ReactNode };

/** Close (X) or back chevron with an optional centred label, as on the modal mockups. */
export function ModalHeader({ title, kind = 'close', onClose, children }: Props) {
  const close = onClose ?? (() => router.back());
  return (
    <View style={styles.row}>
      <Pressable
        onPress={close} hitSlop={8} style={styles.btn}
        accessibilityRole="button" accessibilityLabel={kind === 'close' ? 'Close' : 'Back'}
      >
        {kind === 'close' ? <CloseIcon /> : <ChevronLeft />}
      </Pressable>
      <View style={styles.center}>
        {title ? <Text style={styles.title} accessibilityRole="header">{title}</Text> : children}
      </View>
      <View style={styles.btn} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: minTapTarget },
  btn: { width: minTapTarget, height: minTapTarget, justifyContent: 'center', marginLeft: -spacing.sm },
  center: { flex: 1, alignItems: 'center' },
  title: { fontFamily: fonts.bodyMedium, fontSize: type.small, color: colors.textSecondary },
});
