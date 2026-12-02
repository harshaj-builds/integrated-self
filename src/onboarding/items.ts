import { supabase } from '@/db/client';
import { readLocal, writeLocal, type LocalItem, type LocalOnboarding } from './store';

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

/**
 * Drops saved onboarding progress whose questions are no longer active (for example after a
 * content import replaced the question bank), so the person restarts that step with the
 * current questions instead of seeing retired ones or failing to upload answers to them.
 * Offline or on any error, nothing is dropped.
 */
export async function dropRetiredQuestions(): Promise<void> {
  const local = readLocal();
  const parts = (['baseline', 'finder'] as const).filter((k) => local?.[k]?.items.length);
  for (const kind of parts) {
    let current: LocalItem[];
    try {
      current = await loadItems(kind);
    } catch {
      return;
    }
    const ids = new Set(current.map((i) => i.id));
    if (local![kind]!.items.every((i) => ids.has(i.id))) continue;
    writeLocal(({ [kind]: _retired, ...rest }) => rest as LocalOnboarding);
  }
}
