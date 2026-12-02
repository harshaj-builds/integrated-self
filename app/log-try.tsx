import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, ErrorView, LoadingView, ModalHeader, PlusIcon, Screen, t } from '@/components';
import { countedTries } from '@/engine';
import { enqueue } from '@/lib/queue';
import { useAsync } from '@/lib/useAsync';
import { newKey } from '@/onboarding/store';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';
import { FEELS } from '@/week/copy';
import { track } from '@/telemetry/analytics';
import { loadWeek } from '@/week/data';

type Feel = (typeof FEELS)[number]['key'];

// docs/mockups/Log a try.png
export default function LogTry() {
  const q = useAsync(loadWeek, []);
  const [feel, setFeel] = useState<Feel | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  if (q.loading) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const d = q.data;
  const cur = d.current;
  if (!cur || cur.status !== 'active') return <ErrorView error={new Error('No experiment this week')} onRetry={q.reload} />;
  const n = countedTries(d.tries, d.cfg).counted.length + 1;
  const tried = cur.experiment.short_text ?? cur.experiment.text;

  // Saved on the phone first (offline-safe), then synced. Skip logs the try with no feel.
  async function save(withFeel: boolean) {
    setBusy(true);
    try {
      await enqueue('tries', {
        user_id: d.uid, assignment_id: cur!.id, local_date: d.today, created_at: new Date().toISOString(),
        feel: withFeel ? feel : null, note: withFeel && note.trim() ? note.trim() : null, idempotency_key: newKey(),
      });
      track('try_logged', { feel: withFeel && feel ? feel : 'skipped' });
      router.back();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      footer={
        <>
          <Text style={[t.caption, t.center]}>Every try counts toward your week, even the awkward ones.</Text>
          <Button label="Done" disabled={!feel} loading={busy} onPress={() => save(true)} />
          <Button label="Skip" variant="link" disabled={busy} onPress={() => save(false)} />
        </>
      }
    >
      <ModalHeader title={`Try ${n} this week`} />
      <Text style={[t.title, styles.title]} accessibilityRole="header">How did it feel?</Text>
      <Text style={t.lead}>{`You tried: ${tried.replace(/\.$/, '')}.`}</Text>

      <View style={styles.list} accessibilityRole="radiogroup">
        {FEELS.map((f) => {
          const on = feel === f.key;
          return (
            <Pressable
              key={f.key} onPress={() => setFeel(f.key)} style={[styles.card, on && styles.cardOn]}
              accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${f.label}. ${f.line}`}
            >
              <Text style={styles.label}>{f.label}</Text>
              <Text style={t.secondary}>{f.line}</Text>
            </Pressable>
          );
        })}
      </View>

      {noteOpen ? (
        <TextInput
          value={note} onChangeText={setNote} multiline autoFocus style={styles.note}
          accessibilityLabel="Add a note"
        />
      ) : (
        <Pressable onPress={() => setNoteOpen(true)} style={styles.addNote} accessibilityRole="button" accessibilityLabel="Add a note">
          <PlusIcon />
          <Text style={styles.addNoteText}>Add a note</Text>
        </Pressable>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: spacing.md },
  list: { gap: spacing.md, marginTop: spacing.sm },
  card: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, padding: spacing.lg + 2, gap: spacing.xs },
  cardOn: { borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.selectedFill, padding: spacing.lg + 1 },
  label: { fontFamily: fonts.bodySemiBold, fontSize: type.heading - 2, color: colors.text },
  addNote: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: minTapTarget, alignSelf: 'flex-start' },
  addNoteText: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, color: colors.primary },
  note: {
    minHeight: 88, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.card,
    padding: spacing.lg, fontFamily: fonts.body, fontSize: type.bodyLarge, color: colors.text, textAlignVertical: 'top',
  },
});
