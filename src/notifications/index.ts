import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { addDays, localDateOf, truncateAtWord, type EngineConfig } from '@/engine';
import { supabase } from '@/db/client';

// docs/spec.md "Notification copy".
const DAILY = 'daily-reminder';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Tapping a notification opens the screen in its data.url. */
export function listenForTaps() {
  const sub = Notifications.addNotificationResponseReceivedListener((res) => {
    const url = res.notification.request.content.data?.url;
    if (typeof url === 'string') router.push(url as never);
  });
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
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  const uid = auth.user.id;
  const [{ data: user }, { data: assignment }] = await Promise.all([
    supabase.from('users').select('reminder_time, timezone').eq('id', uid).single(),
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
  if (!user || !assignment || !text) return;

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
    await Notifications.scheduleNotificationAsync({
      content: { title: "Today's experiment", body, data: { kind: DAILY, url: '/today' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
    });
  }
}

export async function cancelAll() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
