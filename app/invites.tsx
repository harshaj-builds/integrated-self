import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { BackLink, Button, ErrorView, LoadingView, Screen, t } from '@/components';
import { useAsync } from '@/lib/useAsync';
import { loadInvites, turnOffInvite, type Invite } from '@/settings/data';
import { colors, fonts, radius, spacing, type } from '@/theme';

const REL: Record<string, string> = { coworker: 'Coworker', friend: 'Friend', partner: 'Partner', family: 'Family' };
const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// docs/spec.md "Outside view copy: Outside view invites".
export default function Invites() {
  const q = useAsync(loadInvites, []);
  const [busy, setBusy] = useState<string | null>(null);

  if (q.loading && !q.data) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;

  async function off(i: Invite) {
    setBusy(i.id);
    try {
      await turnOffInvite(i.id);
      q.reload();
    } catch (e) {
      Alert.alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen>
      <BackLink label="Privacy and data" />
      <Text style={[t.display, styles.title]} accessibilityRole="header">Outside view invites</Text>
      {q.data.length === 0 ? (
        <Text style={t.lead}>No active invites.</Text>
      ) : (
        <View style={styles.list}>
          {q.data.map((i, n) => {
            const line = `${i.invitee_name ?? ''} · ${REL[i.relationship ?? ''] ?? ''} · expires ${day(i.expires_at)}`;
            return (
              <View key={i.id} style={[styles.row, n > 0 && styles.divider]}>
                <Text style={styles.text}>{line}</Text>
                {i.active ? (
                  <Button label="Turn off" variant="secondary" style={styles.btn} loading={busy === i.id} onPress={() => off(i)} accessibilityLabel={`Turn off ${line}`} />
                ) : (
                  <Text style={t.secondary}>Turned off</Text>
                )}
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { marginBottom: spacing.xs },
  list: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 64 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  text: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: type.body, color: colors.text },
  btn: { width: 'auto', paddingHorizontal: spacing.lg, minHeight: 44 },
});
