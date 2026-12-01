import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { ErrorView, FunctionBadge, LoadingView, Screen, Segmented, StageBar, t, Wheel } from '@/components';
import { addDays, compareOutline, FUNCTION_NAMES, headline, mainFour, outsideFour, ROLES, positionOf, type FunctionCode, type Stage } from '@/engine';
import { useAsync } from '@/lib/useAsync';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';
import { loadWheel, type WheelData } from '@/wheel/data';
import { headlineSub, stageLabel } from '@/wheel/copy';

// docs/mockups/Wheel.png, docs/spec.md "Wheel display".
export default function WheelScreen() {
  const q = useAsync(loadWheel, []);
  useFocusEffect(useCallback(() => q.reload(), [q.reload]));
  const [mode, setMode] = useState<'now' | 'compare'>('now');

  if (q.loading && !q.data) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  return <Body d={q.data} mode={mode} setMode={setMode} />;
}

function Body({ d, mode, setMode }: { d: WheelData; mode: 'now' | 'compare'; setMode: (m: 'now' | 'compare') => void }) {
  const focus = d.focus?.function ?? null;
  const h = useMemo(() => headline(d.readings, d.states, d.today, d.cfg), [d]);
  const compare = useMemo(() => (mode === 'compare' ? compareOutline(d.readings, d.today, d.cfg) : undefined), [d, mode]);
  const since = addDays(d.today, -d.cfg.wheelCompareDays);

  return (
    <Screen edges={['top']}>
      <View style={styles.header}>
        <Text style={t.display} accessibilityRole="header">Your wheel</Text>
        <View style={styles.typeChip}><Text style={styles.typeText}>{d.type}</Text></View>
      </View>
      <Segmented
        label="Wheel view" value={mode} onChange={setMode}
        options={[{ key: 'now', label: 'Now' }, { key: 'compare', label: 'Now vs. a month ago' }]}
      />
      <Wheel states={d.states} focus={focus} cfg={d.cfg} compare={compare} type={d.type} size={320} />
      <View style={styles.headline}>
        <Text style={[t.heading, t.center, styles.headlineText]} accessibilityRole="header">{h.text}</Text>
        <Text style={[t.secondary, t.center]}>{headlineSub(h, since)}</Text>
      </View>
      <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.legendItem}><View style={styles.nowLine} /><Text style={t.secondary}>Now</Text></View>
        {mode === 'compare' ? (
          <View style={styles.legendItem}>
            <Svg width={20} height={4}><Line x1={0} y1={2} x2={20} y2={2} stroke={colors.control} strokeWidth={2} strokeDasharray="4 3" /></Svg>
            <Text style={t.secondary}>A month ago</Text>
          </View>
        ) : null}
        <View style={styles.legendItem}>
          <Svg width={14} height={14}><Circle cx={7} cy={7} r={5.5} fill="none" stroke={colors.control} strokeWidth={1.5} strokeDasharray="2.5 2.5" /></Svg>
          <Text style={t.secondary}>Not measured yet</Text>
        </View>
      </View>

      <Text style={t.section} accessibilityRole="header">Your main four</Text>
      <Group d={d} fns={mainFour(d.type)} />
      <Text style={t.section} accessibilityRole="header">Outside your main four</Text>
      <Group d={d} fns={outsideFour(d.type)} />

      <View style={styles.links}>
        <LinkButton label="What each role means" onPress={() => router.push('/all-eight')} />
        <LinkButton label="Your path" onPress={() => router.push('/path')} />
      </View>
    </Screen>
  );
}

function Group({ d, fns }: { d: WheelData; fns: FunctionCode[] }) {
  return (
    <View style={styles.group}>
      {fns.map((fn, i) => {
        const s = d.states[fn];
        const role = ROLES[positionOf(d.type, fn)].name;
        const stage = stageLabel(s.measured, s.stage as Stage | null, 'Not measured yet');
        return (
          <Pressable
            key={fn} onPress={() => router.push(`/wheel/${fn}`)}
            style={({ pressed }) => [styles.row, i > 0 && styles.rowBorder, pressed && { opacity: 0.8 }]}
            accessibilityRole="button" accessibilityLabel={`${FUNCTION_NAMES[fn]}, ${role}. ${stage}`}
          >
            <FunctionBadge code={fn} shape="circle" size={40} />
            <View style={styles.flex}>
              <Text style={styles.name}>{FUNCTION_NAMES[fn]}</Text>
              <Text style={styles.role}>{role}</Text>
            </View>
            <View style={styles.right}>
              <Text style={styles.stage}>{stage}</Text>
              <StageBar stage={s.measured ? (s.stage as Stage | null) : null} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function LinkButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.link, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityLabel={label}>
      <Text style={styles.linkText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md },
  typeChip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: spacing.lg, minHeight: 36, justifyContent: 'center' },
  typeText: { fontFamily: fonts.bodySemiBold, fontSize: type.small, color: colors.text },
  headline: { gap: spacing.xs },
  headlineText: { fontSize: type.heading + 4 },
  legend: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: spacing.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  nowLine: { width: 20, height: 2.5, borderRadius: 2, backgroundColor: colors.primary },
  group: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: minTapTarget + 20 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  flex: { flex: 1 },
  name: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge + 1, color: colors.text },
  role: { fontFamily: fonts.body, fontSize: type.small, color: colors.textSecondary },
  right: { alignItems: 'flex-end', gap: 6 },
  stage: { fontFamily: fonts.bodyMedium, fontSize: type.small, color: colors.text },
  links: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  link: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: spacing.sm },
  linkText: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.text, textAlign: 'center' },
});
