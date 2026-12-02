import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Card, ChevronLeft, Chip, ErrorView, LoadingView, Screen, ShareIcon, t } from '@/components';
import { useAsync } from '@/lib/useAsync';
import { createInvite, shareText, type Relationship } from '@/progress/invite';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';
import { loadWeek } from '@/week/data';
import { track } from '@/telemetry/analytics';

const RELATIONSHIPS: { key: Relationship; label: string }[] = [
  { key: 'coworker', label: 'Coworker' },
  { key: 'friend', label: 'Friend' },
  { key: 'partner', label: 'Partner' },
  { key: 'family', label: 'Family' },
];

// docs/mockups/Invite someone.png
export default function Invite() {
  const q = useAsync(loadWeek, []);
  const [name, setName] = useState('');
  const [rel, setRel] = useState<Relationship | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // One invite per name and relationship on this screen, so sharing again reuses the link.
  const [made, setMade] = useState<{ key: string; link: string } | null>(null);

  if (q.loading) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  if (error) return <ErrorView error={error} onRetry={() => setError(null)} />;
  const d = q.data;
  const cfg = d.cfg;
  const minutes = Math.round((cfg.peerItemsPerInvite * cfg.peerSecondsPerQuestion) / 60);
  const ready = name.trim().length > 0 && rel !== null;

  async function share() {
    setBusy(true);
    try {
      const key = `${name.trim()}|${rel}`;
      const link = made?.key === key ? made.link : await createInvite(d.uid, name, rel!, d.focus?.function ?? null, cfg);
      setMade({ key, link });
      const res = await Share.share({ message: shareText(cfg, link) });
      if (res.action === Share.sharedAction) track('invite_shared', {});
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      footer={
        <>
          <Button label="Share invite link" icon={<ShareIcon />} disabled={!ready} loading={busy} onPress={share} />
          <Text style={[t.caption, t.center]}>The link expires in 14 days. You can turn it off any time.</Text>
        </>
      }
    >
      <Pressable onPress={() => router.back()} hitSlop={8} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
        <ChevronLeft />
      </Pressable>
      <Text style={t.display} accessibilityRole="header">Get an outside view</Text>
      <Text style={t.lead}>Someone who sees you often can spot changes you miss.</Text>

      <Text style={[t.bodyStrong, styles.label]} nativeID="first-name">Their first name</Text>
      <TextInput
        value={name} onChangeText={setName} maxLength={40} autoCapitalize="words" autoCorrect={false} textContentType="givenName"
        style={styles.input} accessibilityLabel="Their first name" accessibilityLabelledBy="first-name"
      />
      <Text style={[t.bodyStrong, styles.label]}>How do they know you?</Text>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {RELATIONSHIPS.map((r) => (
          <Chip key={r.key} label={r.label} selected={rel === r.key} onPress={() => setRel(r.key)} style={styles.chip} />
        ))}
      </View>

      <Card style={styles.card}>
        <Text style={t.bodyStrong}>What they see</Text>
        <Bullet text={`${cfg.peerItemsPerInvite} questions about things they have observed, about ${minutes} minutes`} />
        <Bullet text="A web page; no app or account needed" />
        <Bullet text="Never your wheel, notes or reflections" />
        <Text style={[t.bodyStrong, styles.seeYou]}>What you see</Text>
        <Bullet text={`Answers combined once ${cfg.outsideViewMinPeople} people respond, so no single answer stands out`} />
      </Card>
    </Screen>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View style={styles.bullet}>
      <Text style={t.body} accessibilityElementsHidden importantForAccessibility="no">·</Text>
      <Text style={[t.body, styles.bulletText]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { width: minTapTarget, height: minTapTarget, justifyContent: 'center', marginLeft: -spacing.sm },
  label: { marginTop: spacing.xs },
  input: {
    minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.card,
    paddingHorizontal: spacing.lg, fontFamily: fonts.bodyMedium, fontSize: type.bodyLarge, color: colors.text,
  },
  chips: { flexDirection: 'row', gap: spacing.sm },
  chip: { flexGrow: 1, flexShrink: 1, paddingHorizontal: spacing.sm },
  card: { gap: spacing.sm, marginTop: spacing.xs },
  seeYou: { marginTop: spacing.sm },
  bullet: { flexDirection: 'row', gap: spacing.md, paddingLeft: spacing.xs },
  bulletText: { flex: 1 },
});
