import { supabase } from '@/db/client';
import type { LocalItem } from './store';

/**
 * Loads all active questions of one kind. Before sign-in this is read-only and
 * unfiltered by type, so the request says nothing about the person.
 */
export async function loadItems(kind: 'finder' | 'baseline'): Promise<LocalItem[]> {
  const { data, error } = await supabase
    .from('items')
    .select('id, function, stem, options, created_at')
    .eq('kind', kind)
    .eq('active', true)
    .order('created_at');
  if (error) throw error;
  return (data ?? []).map(({ created_at: _c, ...i }) => i as unknown as LocalItem);
}
