import { supabase } from '@/db/client';
import type { LocalItem } from './store';

/**
 * Loads all active questions of one kind. Before sign-in this is read-only and
 * unfiltered by type, so the request says nothing about the person.
 */
export async function loadItems(kind: 'finder' | 'baseline'): Promise<LocalItem[]> {
  // Baseline questions are test items flagged baseline_eligible (docs/spec.md "Baseline").
  let q = supabase.from('items').select('id, function, stem, options, created_at').eq('active', true);
  q = kind === 'baseline' ? q.eq('kind', 'test').eq('baseline_eligible', true) : q.eq('kind', kind);
  const { data, error } = await q.order('created_at');
  if (error) throw error;
  return (data ?? []).map(({ created_at: _c, ...i }) => i as unknown as LocalItem);
}
