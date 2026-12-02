import { supabase } from '@/db/client';
import type { PersonalityType } from '@/engine';
import { cachedConfig } from '@/lib/config';
import { syncDailyReminders } from '@/notifications';

async function uid() {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Not signed in');
  return id;
}

export type SettingsData = {
  uid: string;
  name: string;
  type: PersonalityType | null;
  reminderTime: string; // HH:MM:SS
  remindersEnabled: boolean;
  followupEnabled: boolean;
  aiConsent: boolean | null;
};

export async function loadSettings(): Promise<SettingsData> {
  const u = await uid();
  const { data, error } = await supabase
    .from('users').select('name, type, reminder_time, reminders_enabled, followup_enabled, ai_consent').eq('id', u).single();
  if (error) throw error;
  return {
    uid: u, name: data.name ?? '', type: data.type as PersonalityType | null, reminderTime: data.reminder_time,
    remindersEnabled: data.reminders_enabled, followupEnabled: data.followup_enabled, aiConsent: data.ai_consent,
  };
}

async function update(patch: Record<string, unknown>) {
  const { error } = await supabase.from('users').update(patch as never).eq('id', await uid());
  if (error) throw error;
}

export const setName = (name: string) => update({ name: name.trim() });
export const setFollowup = (on: boolean) => update({ followup_enabled: on });

/** A time (HH:MM) turns the daily reminder on at that time; null turns it off. */
export async function setReminder(time: string | null) {
  await update(time ? { reminder_time: time, reminders_enabled: true } : { reminders_enabled: false });
  await syncDailyReminders(cachedConfig());
}

/** Settings > Your type: the change-type Edge Function recomputes focus and marks the wheel history. */
export async function changeType(type: PersonalityType) {
  const { error } = await supabase.functions.invoke('change-type', { body: { type } });
  if (error) throw error;
}

export type Invite = { id: string; invitee_name: string | null; relationship: string | null; expires_at: string; active: boolean };

/** Invites that have not expired yet (turned-off ones stay listed as "Turned off" until they expire). */
export async function loadInvites(): Promise<Invite[]> {
  const { data, error } = await supabase
    .from('peer_invites').select('id, invitee_name, relationship, expires_at, active')
    .eq('user_id', await uid()).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false });
  if (error) throw error;
  return data as Invite[];
}

export async function turnOffInvite(id: string) {
  const { error } = await supabase.from('peer_invites').update({ active: false }).eq('id', id);
  if (error) throw error;
}
