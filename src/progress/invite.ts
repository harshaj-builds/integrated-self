import { supabase } from '@/db/client';
import type { EngineConfig, FunctionCode } from '@/engine';

export type Relationship = 'coworker' | 'friend' | 'partner' | 'family';

/** Creates an invite about the current focus function and returns its link (token after #). */
export async function createInvite(uid: string, inviteeName: string, relationship: Relationship, fn: FunctionCode | null, cfg: EngineConfig) {
  const { data, error } = await supabase
    .from('peer_invites')
    .insert({ user_id: uid, invitee_name: inviteeName.trim(), relationship, function: fn })
    .select('token')
    .single();
  if (error) throw error;
  return `${cfg.inviteLinkBase}${data.token}`;
}

/** docs/spec.md "Outside view copy": share text. */
export const shareText = (cfg: EngineConfig, link: string) =>
  `Could you answer ${cfg.peerItemsPerInvite} quick questions about me? It takes about ${Math.round((cfg.peerItemsPerInvite * cfg.peerSecondsPerQuestion) / 60)} minutes. ${link}`;
