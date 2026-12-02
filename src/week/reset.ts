import { supabase } from '@/db/client';
import { isType, positionOf, stackOf, type FunctionCode, type PersonalityType } from '@/engine';
import { refreshConfig } from '@/lib/config';

export type ResetData = {
  uid: string;
  type: PersonalityType;
  followupEnabled: boolean;
  tagline: string | null;
  strain: string | null;
  /** Step 3 always names the growth edge (position 4). */
  edge: FunctionCode;
  cfg: Awaited<ReturnType<typeof refreshConfig>>;
};

export async function loadReset(): Promise<ResetData> {
  const cfg = await refreshConfig();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Not signed in');
  const { data: user, error } = await supabase.from('users').select('type, followup_enabled').eq('id', auth.user.id).single();
  if (error) throw error;
  if (!isType(user.type)) throw new Error('No type set');
  const edge = stackOf(user.type).find((f) => positionOf(user.type as PersonalityType, f) === 4)!;
  // One row per growth edge, shared by the two types that have it (docs/spec.md "Stress reset").
  const { data: rc, error: rErr } = await supabase.from('reset_content').select('banner, strain').eq('function', edge).maybeSingle();
  if (rErr) throw rErr;
  return {
    uid: auth.user.id, type: user.type, followupEnabled: user.followup_enabled,
    tagline: rc ? `Built for ${user.type}: ${rc.banner}` : null,
    strain: rc ? rc.strain.replaceAll('{type}', user.type) : null,
    edge, cfg,
  };
}
