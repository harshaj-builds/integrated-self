import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, FunctionBadge, Screen, StepHeader, t } from '@/components';
import { finderResult, FUNCTION_NAMES, mainFour, type PersonalityType } from '@/engine';
import { cachedConfig } from '@/lib/config';
import { readLocal, writeLocal } from '@/onboarding/store';
import { colors, fonts, radius, spacing, type } from '@/theme';
import { track } from '@/telemetry/analytics';

// No mockup. Built from docs/spec.md "Type finder" with the copy given there.
function TypeCard({ ty, selected, onPress }: { ty: PersonalityType; selected: boolean; onPress: () => void }) {
  const four = mainFour(ty);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${ty.split('').join(' ')}. ${four.map((f) => FUNCTION_NAMES[f]).join(', ')}`}
      style={[styles.card, selected && styles.cardOn]}
    >
      <Text style={styles.type}>{ty}</Text>
      <View style={styles.row}>
        {four.map((f) => <FunctionBadge key={f} code={f} shape="circle" size={32} />)}
        <Text style={[t.secondary, styles.line]}>{four.map((f) => FUNCTION_NAMES[f]).join(' · ')}</Text>
      </View>
    </Pressable>
  );
}

export default function FinderResult() {
  const picks = Object.values(readLocal()?.finder?.picks ?? {});
  const result = useMemo(() => finderResult(picks, cachedConfig()), [picks.join()]);
  const [chosen, setChosen] = useState<PersonalityType | null>(result.kind === 'clear' ? result.winner.type : null);
  const [showMore, setShowMore] = useState(false);

  const shown: PersonalityType[] =
    result.kind === 'close' ? result.options.map((o) => o.type) : [result.winner.type];
  const more = result.ranked.filter((r) => !shown.includes(r.type)).slice(0, 3).map((r) => r.type);

  function onContinue() {
    if (!chosen) return;
    writeLocal((cur) => ({
      ...cur,
      type: chosen,
      typeSource: 'finder',
      baseline: cur.type === chosen ? cur.baseline : undefined,
    }));
    track('onboarding_step_completed', { step: 'finder' });
    router.push('/baseline');
  }

  return (
    <Screen
      footer={
        <>
          <Text style={[t.caption, t.center]}>This is a best guess. You can change it any time in Settings.</Text>
          <Button label="Continue" disabled={!chosen} onPress={onContinue} />
        </>
      }
    >
      <StepHeader label="Find your type" onBack={() => router.back()} centered />
      <View style={styles.list} accessibilityRole="radiogroup">
        {shown.map((ty) => <TypeCard key={ty} ty={ty} selected={chosen === ty} onPress={() => setChosen(ty)} />)}
      </View>
      {result.kind === 'clear' && !showMore ? (
        <Button label="Not quite right? See other close matches" variant="link" onPress={() => setShowMore(true)} />
      ) : null}
      {showMore ? (
        <View style={styles.list}>
          {more.map((ty) => <TypeCard key={ty} ty={ty} selected={chosen === ty} onPress={() => setChosen(ty)} />)}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md, marginTop: spacing.md },
  card: { padding: spacing.lg, gap: spacing.sm, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  cardOn: { borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.selectedFill, padding: spacing.lg - 1 },
  type: { fontFamily: fonts.serifRegular, fontSize: type.title, color: colors.text },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  line: { flexBasis: '100%', marginTop: spacing.xs },
});
