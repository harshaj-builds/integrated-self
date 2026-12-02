import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, ErrorView, FunctionBadge, InfoBox, LoadingView, OfflineBanner, t } from '@/components';
import { localDateOf } from '@/engine';
import { useOnline } from '@/lib/online';
import { useAsync } from '@/lib/useAsync';
import { ConsentSheet } from '@/reflect/ConsentSheet';
import {
  byStrength, deleteMoment, draftMoment, LIMIT_LINE, loadMoments, requestRead, saveMoment, savePending, setConsent, setDraft,
  type Moment, type MomentKind,
} from '@/reflect/data';
import { SwipeRow } from '@/reflect/SwipeRow';
import { colors, fonts, radius, spacing, type } from '@/theme';
import { shortDate } from '@/wheel/copy';

const KINDS: { kind: MomentKind; label: string }[] = [
  { kind: 'decision', label: 'Decision' },
  { kind: 'conversation', label: 'Conversation' },
  { kind: 'surprise', label: 'Surprise' },
];
const PRIVACY_URL = 'https://integratedself.app/privacy.html';
const MAX_CHARS = 1000;

// docs/mockups/Reflect.png
export default function Reflect() {
  const q = useAsync(loadMoments, []);
  const online = useOnline();
  useFocusEffect(useCallback(() => q.reload(), [q.reload]));
  const [text, setText] = useState('');
  const [kind, setKind] = useState<MomentKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  if (q.loading && !q.data) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const { moments, consent } = q.data;
  const ready = text.trim().length > 0 && kind !== null;

  const reset = () => {
    setText('');
    setKind(null);
  };

  async function saveWithout(status: 'declined' | 'limit' | 'safety') {
    const m = draftMoment(text, kind!, { status });
    const id = await saveMoment(m);
    reset();
    q.reload();
    return { ...m, id };
  }

  async function run(allowed: boolean | null) {
    setNotice(null);
    setError(null);
    if (allowed === null) return setAsking(true); // first time: ask before anything is sent
    setBusy(true);
    try {
      if (!allowed) {
        await saveWithout('declined');
        return;
      }
      const r = await requestRead(text, kind!);
      if (r.status === 'no_consent') return setAsking(true);
      if (r.status === 'limit') {
        await saveWithout('limit');
        setNotice(LIMIT_LINE);
        return;
      }
      if (r.status === 'safety') {
        const saved = await saveWithout('safety');
        setDraft(saved);
        router.push({ pathname: '/moment', params: { id: saved.id } });
        return;
      }
      setDraft(draftMoment(text, kind!, r));
      reset();
      router.push('/moment');
    } catch {
      // Offline or the read failed: the moment is kept as pending and its read is made later.
      try {
        const id = await savePending(text, kind!);
        reset();
        q.reload();
        router.push({ pathname: '/moment', params: { id } });
      } catch (e) {
        setError(e);
      }
    } finally {
      setBusy(false);
    }
  }

  async function answerConsent(allow: boolean) {
    setBusy(true);
    try {
      await setConsent(allow);
    } catch (e) {
      setBusy(false);
      setAsking(false);
      return setError(e);
    }
    setAsking(false);
    setBusy(false);
    q.reload();
    await run(allow);
  }

  function confirmDelete(m: Moment) {
    Alert.alert('Delete this moment?', "This can't be undone.", [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteMoment(m.id!).then(q.reload, setError) },
    ]);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={t.display} accessibilityRole="header">Reflect</Text>
        <Text style={[t.lead, styles.sub]}>Optional. Make sense of a moment whenever you want to.</Text>
        {!online ? <OfflineBanner /> : null}

        <View style={styles.card}>
          <Text style={t.bodyStrong} nativeID="describe">Describe a moment</Text>
          <TextInput
            value={text} onChangeText={setText} multiline maxLength={MAX_CHARS}
            placeholder="A conversation, a decision, a reaction..." placeholderTextColor={colors.textSecondary}
            style={styles.input} accessibilityLabel="Describe a moment" accessibilityLabelledBy="describe"
          />
          <Text style={t.secondary}>What kind of moment?</Text>
          <View style={styles.kinds} accessibilityRole="radiogroup">
            {KINDS.map((k) => (
              <Chip key={k.kind} label={k.label} variant="outline" selected={kind === k.kind} onPress={() => setKind(k.kind)} style={styles.kind} />
            ))}
          </View>
          {notice ? <InfoBox><Text style={t.note}>{notice}</Text></InfoBox> : null}
          <Button
            label={error ? 'Try again' : 'See what was in play'}
            disabled={!ready} loading={busy} onPress={() => run(consent)}
          />
          <Text style={[t.caption, styles.private]}>
            Private to you. The read is made by AI.{' '}
            <Text style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL)}>How we handle it</Text>
          </Text>
        </View>

        {moments.length ? (
          <>
            <Text style={t.section}>Saved moments</Text>
            <View style={styles.list}>
              {moments.map((m, i) => (
                <View key={m.id} style={i > 0 && styles.divider}>
                  <SwipeRow label={m.title} onDelete={() => confirmDelete(m)}>
                    <MomentRow m={m} />
                  </SwipeRow>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
      <ConsentSheet visible={asking} busy={busy} onAllow={() => answerConsent(true)} onNotNow={() => answerConsent(false)} />
    </SafeAreaView>
  );
}

function MomentRow({ m }: { m: Moment }) {
  const fns = m.read ? byStrength(m.read).map((f) => f.code) : [];
  const date = shortDate(localDateOf(m.created_at, Intl.DateTimeFormat().resolvedOptions().timeZone));
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/moment', params: { id: m.id! } })}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
      accessibilityRole="button" accessibilityLabel={`${m.title}, ${date}`} accessibilityHint="Opens what was in play"
    >
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{m.title}</Text>
        <Text style={t.secondary}>{date}</Text>
      </View>
      <View style={styles.badges}>
        {fns.map((f) => <FunctionBadge key={f} code={f} shape="circle" size={28} />)}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.xl - 4, paddingTop: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.md },
  sub: { marginTop: -spacing.xs },
  card: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.md },
  input: {
    minHeight: 80, maxHeight: 200, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.mutedFill,
    paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.md,
    fontFamily: fonts.body, fontSize: type.bodyLarge, color: colors.text, textAlignVertical: 'top',
  },
  kinds: { flexDirection: 'row', gap: spacing.sm },
  kind: { flex: 1 },
  private: { textAlign: 'center' },
  link: { color: colors.primary, textDecorationLine: 'underline', fontFamily: fonts.bodyMedium },
  list: { backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md + 2, minHeight: 64 },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: fonts.serifRegular, fontSize: type.heading - 1, lineHeight: 25, color: colors.text },
  badges: { flexDirection: 'row', gap: spacing.sm },
});
