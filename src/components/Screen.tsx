import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '@/theme';

type Props = {
  children: React.ReactNode;
  /** Pinned to the bottom, above the home indicator. */
  footer?: React.ReactNode;
  contentStyle?: ViewStyle;
  /** Tab roots: the tab bar handles the bottom inset. */
  edges?: ('top' | 'bottom')[];
};

/** Safe-area screen with scrolling content and an optional pinned footer. */
export function Screen({ children, footer, contentStyle, edges = ['top', 'bottom'] }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      <ScrollView contentContainerStyle={[styles.content, contentStyle]} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: spacing.xl - 4, paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md },
  footer: { paddingHorizontal: spacing.xl - 4, paddingTop: spacing.sm, paddingBottom: spacing.sm, gap: spacing.sm },
});
