import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { SCREENSHOT_DRIVER } from '@/dev/screenshotDriver';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Button, ErrorView, FunctionBadge, LoadingView, ModalHeader, Screen, t } from '@/components';
import { breathAt, breathStepSeconds } from '@/engine';
import { enqueue } from '@/lib/queue';
import { useAsync } from '@/lib/useAsync';
import { scheduleResetFollowup } from '@/notifications';
import { newKey } from '@/onboarding/store';
import { colors, fonts, minTapTarget, radius, spacing, type } from '@/theme';
import { loadReset, type ResetData } from '@/week/reset';
import { track } from '@/telemetry/analytics';

// docs/mockups/Reset 1 · Pause.png .. Reset 4 · Check.png, docs/spec.md "Stress reset".
const DISCLAIMER = 'This reset is for everyday stress. If you are struggling, reach out to a professional or someone you trust.';
const CAUGHT = [
  { key: 'early', label: 'Early, before it built up' },
  { key: 'partway', label: 'Partway through' },
  { key: 'after', label: 'After it boiled over' },
] as const;
type Caught = (typeof CAUGHT)[number]['key'];

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;

/** Seconds since `start`, ticking every 250 ms. */
function useElapsed(start: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [start]);
  return Math.max(0, (now - start) / 1000);
}

export default function Reset() {
  const q = useAsync(loadReset, []);
  const startedAt = useRef(new Date()).current;
  // Dev and screenshot builds only: open at a given step.
  const params = useLocalSearchParams<{ step?: string }>();
  const devStep = (__DEV__ || SCREENSHOT_DRIVER) && params.step ? Math.min(4, Math.max(1, Number(params.step))) : 1;
  const [step, setStep] = useState(devStep);
  const [completed, setCompleted] = useState(0);
  const [caught, setCaught] = useState<Caught | null>(null);
  const [askLater, setAskLater] = useState(true);
  const [stepStart, setStepStart] = useState(Date.now());
  const saved = useRef(false);

  if (q.loading) return <LoadingView />;
  if (q.error || !q.data) return <ErrorView error={q.error} onRetry={q.reload} />;
  const d = q.data;

  async function save(steps: number, withCaught: Caught | null, followup: boolean) {
    if (saved.current || steps === 0) return;
    saved.current = true;
    const id = Crypto.randomUUID();
    await enqueue('resets', {
      id, user_id: d.uid, started_at: startedAt.toISOString(), completed_steps: steps, caught: withCaught, idempotency_key: newKey(),
    });
    if (followup) await scheduleResetFollowup(id, startedAt, d.cfg).catch(() => false);
  }

  const advance = (counted: boolean) => {
    if (counted) setCompleted((c) => c + 1);
    setStep((s) => s + 1);
    setStepStart(Date.now());
  };
  const close = async () => {
    await save(completed, null, false);
    router.back();
  };
  const done = async () => {
    await save(completed + 1, caught, d.followupEnabled && askLater);
    track('reset_completed', { caught: caught ?? 'none' });
    router.back();
  };

  return (
    <Screen
      footer={
        <>
          {step < 4 ? <Text style={[t.caption, t.center]}>{DISCLAIMER}</Text> : null}
          {step < 4 ? (
            <>
              <Button label="Next" onPress={() => advance(true)} />
              <Button label="Skip step" variant="link" onPress={() => advance(false)} />
            </>
          ) : (
            <Button label="Done" onPress={done} />
          )}
        </>
      }
    >
      <ModalHeader onClose={close}>
        <View style={styles.dashes} accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${step} of 4`}>
          {[1, 2, 3, 4].map((i) => <View key={i} style={[styles.dash, { backgroundColor: i <= step ? colors.primary : colors.track }]} />)}
        </View>
      </ModalHeader>
      {step === 1 ? <Pause d={d} start={stepStart} /> : null}
      {step === 2 ? <Ground d={d} start={stepStart} /> : null}
      {step === 3 ? <Shift d={d} /> : null}
      {step === 4 ? (
        <Check d={d} caught={caught} setCaught={setCaught} askLater={askLater} setAskLater={setAskLater} />
      ) : null}
    </Screen>
  );
}

function Tagline({ text }: { text: string | null }) {
  return text ? <View style={styles.tagline}><Text style={styles.taglineText}>{text}</Text></View> : null;
}

function StepTitle({ n, name, title, line }: { n: number; name: string; title: string; line?: string }) {
  return (
    <View style={styles.titleBlock}>
      <Text style={[t.secondary, t.center]}>{`Step ${n} of 4 · ${name}`}</Text>
      <Text style={[t.title, t.center]} accessibilityRole="header">{title}</Text>
      {line ? <Text style={[t.lead, t.center]}>{line}</Text> : null}
    </View>
  );
}

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

function Pause({ d, start }: { d: ResetData; start: number }) {
  const b = breathAt(useElapsed(start), d.cfg);
  const reduce = useReduceMotion();
  const scale = useRef(new Animated.Value(0.8)).current;
  useEffect(() => {
    if (reduce || b.done) return;
    Animated.timing(scale, {
      toValue: b.phase === 'in' ? 1 : 0.8,
      duration: (b.phase === 'in' ? d.cfg.resetBreathInSeconds : d.cfg.resetBreathOutSeconds) * 1000,
      useNativeDriver: true,
    }).start();
  }, [b.phase, b.round, reduce, b.done]);
  const label = b.done ? 'Done' : `${b.phase === 'in' ? 'In' : 'Out'} · ${b.count}`;
  const total = breathStepSeconds(d.cfg);
  return (
    <>
      <Tagline text={d.tagline} />
      <StepTitle n={1} name="Pause" title="Breathe out longer than you breathe in."
        line={`In for ${d.cfg.resetBreathInSeconds}, out for ${d.cfg.resetBreathOutSeconds}. Three rounds. Let your shoulders drop on each out-breath.`} />
      <View style={styles.breath} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.outer}>
          <Animated.View style={[styles.middle, { transform: [{ scale }] }]} />
          <View style={styles.inner}><Text style={styles.innerText}>{label}</Text></View>
        </View>
      </View>
      <Text style={[styles.status, t.center]} accessibilityLiveRegion="polite">
        {b.done ? `${mmss(0)} left in this step` : `Round ${b.round} of ${d.cfg.resetBreathRounds} · ${mmss(Math.min(total, b.stepSecondsLeft))} left in this step`}
      </Text>
    </>
  );
}

function Ground({ d, start }: { d: ResetData; start: number }) {
  const left = Math.max(0, Math.ceil(d.cfg.resetGroundSeconds - useElapsed(start)));
  const r = 54;
  const c = 2 * Math.PI * r;
  return (
    <>
      <Tagline text={d.tagline} />
      <StepTitle n={2} name="Ground" title="Name three things you can see." line="Then two you can hear, and one you can feel. Go slowly." />
      <View style={styles.breath} accessible accessibilityLabel={`${left} seconds left`}>
        <Svg width={130} height={130} viewBox="0 0 130 130">
          <Circle cx={65} cy={65} r={r} stroke={colors.track} strokeWidth={8} fill="none" />
          <Circle
            cx={65} cy={65} r={r} stroke={colors.primary} strokeWidth={8} fill="none" strokeLinecap="round"
            strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - left / d.cfg.resetGroundSeconds)} transform="rotate(-90 65 65)"
          />
        </Svg>
        <Text style={styles.timer}>{mmss(left)}</Text>
      </View>
    </>
  );
}

function Shift({ d }: { d: ResetData }) {
  const [text, setText] = useState('');
  return (
    <>
      <StepTitle n={3} name="Shift" title="Is your growth edge talking?" />
      {d.strain ? (
        <View style={styles.card}>
          <FunctionBadge code={d.edge} shape="circle" size={40} />
          <Text style={[t.bodyLarge, styles.flex]}>{d.strain}</Text>
        </View>
      ) : null}
      <Text style={t.bodyStrong} nativeID="controlLabel">Name one thing you can control in the next hour.</Text>
      {/* Never stored (docs/spec.md "Stress reset"). */}
      <TextInput
        value={text} onChangeText={setText} placeholder="For example: reply to one message" placeholderTextColor={colors.textSecondary}
        style={styles.input} accessibilityLabel="Name one thing you can control in the next hour." accessibilityLabelledBy="controlLabel"
      />
      <Text style={t.caption}>Optional, and only saved if you choose to.</Text>
    </>
  );
}

function Check(p: { d: ResetData; caught: Caught | null; setCaught: (c: Caught) => void; askLater: boolean; setAskLater: (v: boolean) => void }) {
  return (
    <>
      <StepTitle n={4} name="Check" title="How early did you catch it?" line="Catching stress sooner is a skill. This is how we track it." />
      <View style={styles.options} accessibilityRole="radiogroup">
        {CAUGHT.map((o) => {
          const on = p.caught === o.key;
          return (
            <Pressable
              key={o.key} onPress={() => p.setCaught(o.key)} style={[styles.option, on && styles.optionOn]}
              accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={o.label}
            >
              <View style={[styles.ring, on && styles.ringOn]}>{on ? <View style={styles.dot} /> : null}</View>
              <Text style={styles.optionText}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {p.d.followupEnabled ? (
        <View style={styles.toggle}>
          <View style={styles.flex}>
            <Text style={styles.toggleTitle}>Ask me in an hour</Text>
            <Text style={t.secondary}>One question: did the reset help?</Text>
          </View>
          <Switch
            value={p.askLater} onValueChange={p.setAskLater} trackColor={{ true: colors.primary, false: colors.track }}
            accessibilityLabel="Ask me in an hour"
          />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  dashes: { flexDirection: 'row', gap: 4 },
  dash: { width: 28, height: 4, borderRadius: radius.pill },
  tagline: { alignSelf: 'center', backgroundColor: colors.tint, borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  taglineText: { fontFamily: fonts.bodySemiBold, fontSize: type.small, color: colors.primary, textAlign: 'center' },
  titleBlock: { gap: spacing.sm, marginTop: spacing.sm },
  breath: { alignItems: 'center', justifyContent: 'center', marginVertical: spacing.lg },
  outer: { width: 142, height: 142, borderRadius: 71, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  middle: { position: 'absolute', width: 102, height: 102, borderRadius: 51, backgroundColor: colors.illustrationFill },
  inner: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  innerText: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.onPrimary },
  status: { fontFamily: fonts.bodyMedium, fontSize: type.body, color: colors.text },
  timer: { position: 'absolute', fontFamily: fonts.bodySemiBold, fontSize: 40, color: colors.text },
  card: { flexDirection: 'row', gap: spacing.lg, padding: spacing.lg + 2, backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border },
  flex: { flex: 1 },
  input: {
    minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.card,
    paddingHorizontal: spacing.lg, fontFamily: fonts.body, fontSize: type.bodyLarge, color: colors.text,
  },
  options: { gap: spacing.md },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: 52, paddingHorizontal: spacing.lg, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  optionOn: { borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.selectedFill, paddingHorizontal: spacing.lg - 1 },
  ring: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.control, alignItems: 'center', justifyContent: 'center' },
  ringOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.onPrimary },
  optionText: { fontFamily: fonts.bodyMedium, fontSize: type.bodyLarge, color: colors.text },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, minHeight: minTapTarget, backgroundColor: colors.card, borderRadius: radius.lg + 4, borderWidth: 1, borderColor: colors.border },
  toggleTitle: { fontFamily: fonts.bodySemiBold, fontSize: type.bodyLarge, color: colors.text },
});
