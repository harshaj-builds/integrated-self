import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import Storage from 'expo-sqlite/kv-store';
import { addDays, canAddNotification, localDateOf, truncateAtWord, type EngineConfig } from '@/engine';
import { supabase } from '@/db/client';

// docs/spec.md "Notification copy".
const DAILY = 'daily-reminder';
const FOLLOWUP = 'reset-followup';

// Per-day log of what we have set, for the 2-a-day cap: { 'YYYY-MM-DD': ['daily', 'followup:<id>'] }.
const LOG = 'notification-log';
const deviceDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function readLog(): Record<string, string[]> {
  try {
    return JSON.parse(Storage.getItemSync(LOG) ?? '{}');
  } catch {
    return {};
  }
}
function writeLog(log: Record<string, string[]>) {
  const keep = deviceDate(new Date(Date.now() - 2 * 86400000));
  Storage.setItemSync(LOG, JSON.stringify(Object.fromEntries(Object.entries(log).filter(([d]) => d >= keep))));
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Tapping a notification opens the screen in its data.url. */
export function listenForTaps() {
  const open = (res: Notifications.NotificationResponse | null) => {
    const url = res?.notification.request.content.data?.url;
    if (typeof url === 'string') setTimeout(() => router.push(url as never), 0);
  };
  // A tap that launched the app from closed.
  Notifications.getLastNotificationResponseAsync().then((res) => {
    if (res) {
      open(res);
      Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
    }
  });
  const sub = Notifications.addNotificationResponseReceivedListener(open);
  return () => sub.remove();
}

export async function requestPermission(): Promise<boolean> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

/**
 * Schedules "Today's experiment" for each remaining day of the active experiment's week.
 * No active experiment: nothing is scheduled. Re-run on app open and after changes.
 */
export async function syncDailyReminders(cfg: EngineConfig) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled.filter((n) => n.content.data?.kind === DAILY).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  // Daily reminders still to come are re-planned below; ones already shown stay in the log.
  const log = readLog();
  for (const n of scheduled.filter((x) => x.content.data?.kind === DAILY)) {
    const d = n.content.data?.date;
    if (typeof d === 'string') log[d] = (log[d] ?? []).filter((k) => k !== 'daily');
  }
  writeLog(log);
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  const uid = auth.user.id;
  const [{ data: user }, { data: assignment }] = await Promise.all([
    supabase.from('users').select('reminder_time, timezone, reminders_enabled').eq('id', uid).single(),
    supabase
      .from('assignments')
      .select('start_date, length_days, experiments(text)')
      .eq('user_id', uid)
      .eq('status', 'active')
      .order('start_date', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const text = (assignment?.experiments as { text: string } | null)?.text;
  if (!user || !user.reminders_enabled || !assignment || !text) return;

  const [hh, mm] = user.reminder_time.split(':').map(Number);
  const tz = user.timezone || 'UTC';
  const today = localDateOf(new Date(), tz);
  const lastDay = addDays(assignment.start_date, assignment.length_days - 1);
  const body = truncateAtWord(text, cfg.reminderBodyMaxChars);
  const now = Date.now();

  for (let d = today; d <= lastDay; d = addDays(d, 1)) {
    const [y, m, day] = d.split('-').map(Number);
    const when = new Date(y!, m! - 1, day!, hh!, mm!); // device-local wall time
    if (when.getTime() <= now) continue;
    const date = deviceDate(when);
    await Notifications.scheduleNotificationAsync({
      content: { title: "Today's experiment", body, data: { kind: DAILY, url: '/today', date } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
    });
    const l = readLog();
    l[date] = [...new Set([...(l[date] ?? []), 'daily'])];
    // The daily reminder wins: drop the latest follow-up if the day is now over the cap.
    while (l[date]!.length > cfg.maxNotificationsPerDay) {
      const keys: string[] = l[date]!;
      const drop: string | undefined = [...keys].reverse().find((k) => k.startsWith('followup:'));
      if (!drop) break;
      const target = (await Notifications.getAllScheduledNotificationsAsync()).find(
        (n) => n.content.data?.kind === FOLLOWUP && n.content.data?.url === `/reset-followup?id=${drop.slice(9)}`,
      );
      if (target) await Notifications.cancelScheduledNotificationAsync(target.identifier);
      l[date] = keys.filter((k) => k !== drop);
    }
    writeLog(l);
  }
}

/**
 * "Quick check" one hour after a reset (docs/spec.md "Notification copy", "Stress reset").
 * Skipped when permission is off or that day already has the maximum number set.
 * Returns whether it was scheduled.
 */
export async function scheduleResetFollowup(resetId: string, startedAt: Date, cfg: EngineConfig): Promise<boolean> {
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return false;
  const when = new Date(startedAt.getTime() + cfg.resetFollowupMinutes * 60000);
  const date = deviceDate(when);
  const log = readLog();
  if (!canAddNotification((log[date] ?? []).length, cfg)) return false;
  const time = startedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Quick check', body: `Did your ${time} reset help?`, data: { kind: FOLLOWUP, url: `/reset-followup?id=${resetId}`, date } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
  });
  log[date] = [...(log[date] ?? []), `followup:${resetId}`];
  writeLog(log);
  return true;
}

export async function cancelAll() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
