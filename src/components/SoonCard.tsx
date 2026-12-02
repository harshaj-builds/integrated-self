import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing, type } from '@/theme';
import { t } from './typography';

/** Dashed "Your progress shows up after week one" card (Today on Day 1, and Progress before any card qualifies). */
export function SoonCard() {
  return (
    <View style={styles.card} accessible>
      <Text style={styles.title}>Your progress shows up after week one</Text>
      <Text style={t.secondary}>Log a few tries and do your first check-in. Your wheel and Progress fill in from there.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, borderRadius: radius.lg + 4, padding: spacing.lg + 2, gap: spacing.xs },
  title: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge + 1, color: colors.text },
});
