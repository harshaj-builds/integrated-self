import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { BackLink, Screen, t } from '@/components';
import { colors, fonts, radius, spacing, type } from '@/theme';

const STAGES: [string, string][] = [
  ['Unaware', 'You rarely notice it'],
  ['Noticing', 'You catch it afterward'],
  ['Practicing', 'You catch it in the moment, sometimes'],
  ['Comfortable', 'You use it on purpose'],
  ['Integrated', 'You reach for it without effort'],
];

// docs/mockups/How this works.png. Every claim matches docs/spec.md (two agreeing readings, 14 days on a focus).
export default function HowThisWorks() {
  return (
    <Screen>
      <BackLink label="Settings" />
      <Text style={[t.display, styles.title]} accessibilityRole="header">How this works</Text>

      <Section title="The eight functions">
        <Text style={t.body}>
          Everyone uses all eight. Your type sets the order: a main four you lean on, and four outside them.{' '}
          <Text style={styles.link} accessibilityRole="link" onPress={() => router.push('/all-eight')}>See all eight</Text>
        </Text>
      </Section>

      <Section title="The five stages">
        {STAGES.map(([stage, line]) => (
          <View key={stage} style={styles.stageRow} accessible accessibilityLabel={`${stage}: ${line}`}>
            <Text style={styles.stage}>{stage}</Text>
            <Text style={[t.body, styles.flex]}>{line}</Text>
          </View>
        ))}
      </Section>

      <Section title="How your wheel moves">
        <Text style={t.body}>
          <Text style={styles.b}>Tests</Text> set each function's score. <Text style={styles.b}>Weekly check-ins</Text> add small nudges up.{' '}
          <Text style={styles.b}>Tries</Text> and <Text style={styles.b}>AI reads</Text> never change your score. A stage only changes when two readings in a row agree.
        </Text>
      </Section>

      <Section title="How your focus is picked">
        <Text style={t.body}>
          The lowest function in your current phase: first your main four, until all are at Practicing, then the four outside them. Focus changes at most every two weeks.
        </Text>
      </Section>

      <Section title="What this is not">
        <Text style={t.body}>
          Not a diagnosis, therapy or a clinical measure. Cognitive functions are a lens for reflection. If you are struggling, talk with a professional or someone you trust.
        </Text>
      </Section>

      <Text style={[t.caption, styles.legal]}>
        Integrated Self is independent and is not affiliated with or endorsed by The Myers-Briggs Company or the Myers & Briggs Foundation.
      </Text>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={t.heading} accessibilityRole="header">{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: spacing.xs },
  card: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, padding: spacing.lg + 2, gap: spacing.sm },
  link: { fontFamily: fonts.bodySemiBold, color: colors.primary },
  b: { fontFamily: fonts.bodySemiBold, color: colors.text },
  stageRow: { flexDirection: 'row', gap: spacing.md, paddingVertical: 2 },
  stage: { width: 112, fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.text },
  flex: { flex: 1 },
  legal: { marginTop: spacing.xl },
});
