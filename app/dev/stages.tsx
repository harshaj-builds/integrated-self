// DEV ONLY: development builds (__DEV__). Preview and App Store builds redirect away at once.
// Replays readings through src/engine's stage rule and lists every step and why (src/dev/stageReplay.ts).
// Opened from Settings (development builds) or integratedself://dev/stages.
//
// Sources:
//  - "Mine": the signed-in account's readings and function_state (RLS allows only your own).
//  - "Paste": a JSON array of readings rows ({function, source, score, created_at}), for a beta
//    tester's data, e.g. from the Supabase SQL editor:
//      select function, source, score, created_at from readings where user_id = '<id>' order by created_at;
//    or the "readings" array of a data export. Dates use the time zone below.
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { BackLink, Button, Screen, t } from '@/components';
import { supabase } from '@/db/client';
import { STAGE_NAMES, type FunctionCode, type Stage } from '@/engine';
import { refreshConfig } from '@/lib/config';
import { explainReplay, toReadings, type FunctionReplay, type ReadingRow } from '@/dev/stageReplay';
import { colors, fonts, radius, spacing, type } from '@/theme';

export default function StageReplay() {
  if (!__DEV__) return <Redirect href="/" />;
  return <StageReplayDev />;
}

function StageReplayDev() {
  const [tz, setTz] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [pasted, setPasted] = useState('');
  const [result, setResult] = useState<FunctionReplay[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(source: 'mine' | 'paste') {
    setBusy(true);
    setError(null);
    try {
      const cfg = await refreshConfig();
      let rows: ReadingRow[];
      let zone = tz;
      const stored: Partial<Record<FunctionCode, Stage | null>> = {};
      if (source === 'mine') {
        const { data: s } = await supabase.auth.getSession();
        const uid = s.session?.user.id;
        if (!uid) throw new Error('Not signed in.');
        const [u, r, fs] = await Promise.all([
          supabase.from('users').select('timezone').eq('id', uid).single(),
          supabase.from('readings').select('function, source, score, created_at').eq('user_id', uid).order('created_at'),
          supabase.from('function_state').select('function, stage').eq('user_id', uid),
        ]);
        for (const x of [u, r, fs]) if (x.error) throw x.error;
        zone = u.data?.timezone || 'UTC';
        setTz(zone);
        rows = (r.data ?? []) as ReadingRow[];
        for (const f of fs.data ?? []) stored[f.function as FunctionCode] = (f.stage as Stage | null) ?? null;
      } else {
        const parsed: unknown = JSON.parse(pasted);
        const arr = Array.isArray(parsed) ? parsed : (parsed as { readings?: unknown }).readings;
        if (!Array.isArray(arr)) throw new Error('Expected a JSON array of readings, or an object with a "readings" array.');
        rows = arr as ReadingRow[];
      }
      setResult(explainReplay(toReadings(rows, zone), cfg, stored));
    } catch (e) {
      setResult(null);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <BackLink label="Settings" />
      <Text style={t.display} accessibilityRole="header">Stage replay (dev)</Text>
      <Text style={t.body}>Time zone for pasted readings</Text>
      <TextInput value={tz} onChangeText={setTz} autoCapitalize="none" autoCorrect={false} style={styles.input} accessibilityLabel="Time zone" />
      <Button label="Replay my readings" loading={busy} onPress={() => run('mine')} />
      <TextInput
        value={pasted} onChangeText={setPasted} multiline autoCapitalize="none" autoCorrect={false}
        placeholder='[{"function":"Fe","source":"test","score":1.5,"created_at":"2026-11-01T10:00:00Z"}]'
        placeholderTextColor={colors.textSecondary} style={[styles.input, styles.paste]} accessibilityLabel="Pasted readings JSON"
      />
      <Button label="Replay pasted readings" variant="secondary" disabled={busy || !pasted.trim()} onPress={() => run('paste')} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {result?.length === 0 ? <Text style={t.body}>No readings.</Text> : null}
      {result?.map((f) => {
        const final = f.final.stage;
        const mismatch = f.stored !== undefined && f.stored !== final;
        const moves = f.steps.filter((s) => s.event.kind === 'moved').length;
        return (
          <View key={f.function} style={styles.card}>
            <Text style={styles.head}>
              {f.function}: {final ? STAGE_NAMES[final] : 'not measured'}
              {f.final.pendingStage ? `, pending ${STAGE_NAMES[f.final.pendingStage]} since ${f.final.pendingDate}` : ''}
              {` (${f.steps.length} readings, ${moves} stage change${moves === 1 ? '' : 's'})`}
            </Text>
            {f.stored !== undefined ? (
              <Text style={mismatch ? styles.error : styles.small}>
                Database stage: {f.stored ? STAGE_NAMES[f.stored] : 'none'}{mismatch ? ' (DIFFERS from replay)' : ' (matches)'}
              </Text>
            ) : null}
            {f.steps.map((s, i) => (
              <View key={i} style={[styles.step, s.event.kind === 'moved' && styles.moved]}>
                <Text style={styles.small}>{s.date} · {s.source} · S {s.score.toFixed(2)} · band {STAGE_NAMES[s.raw]} · {s.event.kind}</Text>
                <Text style={styles.why}>{s.why}</Text>
              </View>
            ))}
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.card,
    paddingHorizontal: spacing.md, fontFamily: fonts.body, fontSize: type.body, color: colors.text,
  },
  paste: { minHeight: 120, paddingTop: spacing.md, textAlignVertical: 'top' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.sm },
  head: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.text },
  step: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm, gap: 2 },
  moved: { backgroundColor: colors.tint },
  small: { fontFamily: fonts.bodyMedium, fontSize: type.small, color: colors.textSecondary },
  why: { fontFamily: fonts.body, fontSize: type.body, color: colors.text },
  error: { fontFamily: fonts.bodyMedium, fontSize: type.body, color: colors.danger },
});
