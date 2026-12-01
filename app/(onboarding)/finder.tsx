import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, ChoiceCard, ErrorView, InfoBox, LoadingView, ProgressBar, Screen, StepHeader, t } from '@/components';
import type { FunctionCode } from '@/engine';
import { useAsync } from '@/lib/useAsync';
import { loadItems } from '@/onboarding/items';
import { readLocal, writeLocal, type LocalItem } from '@/onboarding/store';
import { spacing } from '@/theme';

// docs/mockups/Not sure of my type.png
export default function Finder() {
  const saved = readLocal()?.finder;
  const q = useAsync(async () => saved?.items?.length ? saved.items : await loadItems('finder'), []);
  const [index, setIndex] = useState(saved?.index ?? 0);
  const [picks, setPicks] = useState<Record<string, FunctionCode>>(saved?.picks ?? {});

  const items: LocalItem[] = q.data ?? [];
  useEffect(() => {
    if (items.length) writeLocal((cur) => ({ ...cur, finder: { items, picks, index } }));
  }, [items, picks, index]);

  if (q.loading) return <LoadingView />;
  if (q.error) return <ErrorView error={q.error} onRetry={q.reload} />;
  if (items.length === 0) return <ErrorView error={new Error('No questions')} onRetry={q.reload} />;

  const item = items[Math.min(index, items.length - 1)]!;
  const chosen = picks[item.id];
  const back = () => (index === 0 ? router.back() : setIndex(index - 1));
  const next = () => (index + 1 < items.length ? setIndex(index + 1) : router.push('/finder-result'));

  return (
    <Screen
      footer={
        <>
          <InfoBox>
            <Text style={t.secondary}>
              This gives a best-guess type, not a verdict. If your results later point elsewhere, we will suggest a switch.
            </Text>
          </InfoBox>
          <Button label="Next" disabled={!chosen} onPress={next} />
        </>
      }
    >
      <StepHeader label={`Find your type · ${index + 1} of ${items.length}`} onBack={back} centered />
      <ProgressBar value={(index + 1) / items.length} />
      <Text style={[t.title, styles.title]} accessibilityRole="header">{item.stem}</Text>
      <Text style={t.lead}>Go with your first instinct. Neither is better.</Text>
      <View style={styles.options} accessibilityRole="radiogroup">
        {item.options.map((o, i) => (
          <ChoiceCard
            key={i}
            letter={String.fromCharCode(65 + i)}
            label={o.label}
            selected={chosen === o.function}
            onPress={() => setPicks((p) => ({ ...p, [item.id]: o.function! }))}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.md },
  options: { gap: spacing.lg, marginTop: spacing.xs },
});
