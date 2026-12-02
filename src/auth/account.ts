import { supabase } from '@/db/client';
import { clearQueue } from '@/lib/queue';
import { cancelAll } from '@/notifications';
import { clearLocal } from '@/onboarding/store';

/** Asks the server for a JSON export. Returns a download link valid for 24 hours. */
export async function exportMyData(): Promise<{ url: string; expires_at: string }> {
  const { data, error } = await supabase.functions.invoke<{ url: string; expires_at: string }>('export-data', {
    method: 'POST',
  });
  if (error || !data?.url) throw error ?? new Error('Export failed');
  return data;
}

/** Revokes Apple token, deletes every row and the auth user, then clears the local session. */
export async function deleteMyAccount(): Promise<void> {
  const { error } = await supabase.functions.invoke('delete-account', { body: { confirm: 'DELETE' } });
  if (error) throw error;
  clearLocal();
  clearQueue(); // nothing queued (tries, pending moments) is ever sent for a deleted account
  await cancelAll();
  await supabase.auth.signOut({ scope: 'local' });
}
