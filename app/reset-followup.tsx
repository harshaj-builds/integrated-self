import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, InfoBox, ModalHeader, Screen, t } from '@/components';
import { supabase } from '@/db/client';
import { flush } from '@/lib/queue';
import { colors, fonts, radius, spacing, type } from '@/theme';
import { track } from '@/telemetry/analytics';

const ANSWERS = [
  { key: 'yes', label: 'Yes' },
  { key: 'little', label: 'A little' },
  { key: 'no', label: 'Not really' },
] as const;
type Answer = (typeof ANSWERS)[number]['key'];

// docs/mockups/Reset 1-hour follow-up.png. The notification itself is not drawn (docs/spec.md "Stress reset").
export default function ResetFollowup() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!answer || !id) return;
    setBusy(true);
    try {
      await flush(); // the reset itself may still be waiting to sync
      const { error } = await supabase.from('resets').update({ followup: answer }).eq('id', id).is('followup', null);
      if (error) throw error;
      track('reset_followup_answered', { answer });
      router.back();
    } catch (e) {
      Alert.alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      footer={
        <>
          <Button label="Save" disabled={!answer || !id} loading={busy} onPress={save} />
          <Button label="Skip" variant="link" disabled={busy} onPress={() => router.back()} />
        </>
      }
    >
      <ModalHeader />
      <Text style={[t.title, styles.title]} accessibilityRole="header">An hour later, did the reset help?</Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {ANSWERS.map((a) => {
          const on = answer === a.key;
          return (
            <Pressable
              key={a.key} onPress={() => setAnswer(a.key)} style={[styles.box, on && styles.boxOn]}
              accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={a.label}
            >
              <Text style={styles.label}>{a.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <InfoBox>
        <Text style={t.note}>
          This answer is where the "resets that helped" number on Progress comes from. Skipping is fine; it just will not count.
        </Text>
      </InfoBox>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.md },
  box: {
    flex: 1, minHeight: 96, alignItems: 'center', justifyContent: 'center', padding: spacing.sm,
    backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border,
  },
  boxOn: { borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.selectedFill },
  label: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, color: colors.text, textAlign: 'center' },
});
