import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ErrorView, FunctionBadge, LoadingView, Screen, t } from '@/components';
import { FUNCTION_NAMES, mainFour, outsideFour, positionOf, ROLES, type FunctionCode, type Stage } from '@/engine';
import { useAsync } from '@/lib/useAsync';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';
import { loadWheel, type WheelData } from '@/wheel/data';
import { stageLabel } from '@/wheel/copy';

// docs/mockups/All eight functions.png ("What each role means").
export default function AllEight() {
  const q = useAsync(loadWheel, []);
  if (q.loading && !q.data) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const d = q.data;
  return (
    <Screen>
      <Pressable onPress={() => router.back()} style={styles.back} accessibilityRole="button" accessibilityLabel="Back" hitSlop={8}>
        <ChevronLeft />
      </Pressable>
      <Text style={t.display} accessibilityRole="header">All eight functions</Text>
      <Text style={t.lead}>Everyone has all eight. Your type sets the order you reach for them. Integration means being able to use each one on purpose.</Text>
      <Text style={t.section} accessibilityRole="header">Your main four</Text>
      {mainFour(d.type).map((fn) => <Row key={fn} d={d} fn={fn} />)}
      <Text style={t.section} accessibilityRole="header">Outside your main four</Text>
      {outsideFour(d.type).map((fn) => <Row key={fn} d={d} fn={fn} />)}
    </Screen>
  );
}

function Row({ d, fn }: { d: WheelData; fn: FunctionCode }) {
  const pos = positionOf(d.type, fn);
  const s = d.states[fn];
  const stage = stageLabel(s.measured, s.stage as Stage | null, 'Not measured');
  const summary = d.roleContent[fn]?.summary;
  return (
    <View style={styles.card} accessible accessibilityLabel={`${FUNCTION_NAMES[fn]}. ${pos}, ${ROLES[pos].name}. ${stage}. ${summary ?? ''}`}>
      <FunctionBadge code={fn} shape="circle" size={40} />
      <View style={styles.flex}>
        <View style={styles.top}>
          <Text style={styles.name}>{FUNCTION_NAMES[fn]}</Text>
          <Text style={styles.stage}>{stage}</Text>
        </View>
        <Text style={styles.role}>{`${pos} · ${ROLES[pos].name}`}</Text>
        {summary ? <Text style={styles.summary}>{summary}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { minHeight: minTapTarget, minWidth: minTapTarget, justifyContent: 'center', alignSelf: 'flex-start', marginTop: spacing.sm },
  card: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg, backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border },
  flex: { flex: 1, gap: 2 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.sm },
  name: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge + 2, color: colors.text },
  stage: { fontFamily: fonts.bodySemiBold, fontSize: type.small, color: colors.text },
  role: { fontFamily: fonts.bodySemiBold, fontSize: type.small, color: colors.primary },
  summary: { fontFamily: fonts.body, fontSize: type.body, lineHeight: 22, color: colors.textSecondary, marginTop: 4 },
});
