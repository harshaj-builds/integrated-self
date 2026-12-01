// DEV ONLY (inert in release builds unless EXPO_PUBLIC_SCREENSHOT_DRIVER=1): puts the app into the state a mockup shows,
// so simulator screenshots can be compared side by side. Not linked from any screen.
// Usage: integratedself://dev/fixture?name=<fixture>
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { LoadingView } from '@/components';
import { supabase } from '@/db/client';
import type { FunctionCode } from '@/engine';
import { loadItems } from '@/onboarding/items';
import { clearLocal, newKey, writeLocal } from '@/onboarding/store';
import { SCREENSHOT_DRIVER } from '@/dev/screenshotDriver';

// Answers that reproduce docs/mockups/Starting wheel reveal.png (INTP).
const REVEAL: Partial<Record<FunctionCode, number>> = { Ti: 3.5, Ne: 2.5, Si: 1.5, Fe: 1.5 };
const MOCKUP_BASELINE_STEM = 'When an explanation does not add up, when do you usually notice?';

async function setup(name: string, email?: string, password?: string, to?: string): Promise<Href> {
  await supabase.auth.signOut({ scope: 'local' });
  clearLocal();
  if (name === 'welcome') return '/welcome';
  if (name === 'type-picker') return '/type-picker';
  if (name === 'sign-in') return '/sign-in';

  if (name === 'finder' || name === 'finder-result') {
    const items = await loadItems('finder');
    const picks: Record<string, FunctionCode> = {};
    // Mockup question ("hard problem", Ti vs Fe) shown as 3 of 16 with nothing picked yet.
    const mockIdx = items.findIndex((i) => i.stem.startsWith('When you work through a hard problem'));
    const ordered = [...items];
    if (mockIdx >= 0) ordered.splice(2, 0, ordered.splice(mockIdx, 1)[0]!);
    if (name === 'finder-result') for (const i of ordered) picks[i.id] = i.options.find((o) => o.function === 'Ti' || o.function === 'Ne')?.function ?? i.options[0]!.function!;
    writeLocal((c) => ({ ...c, finder: { items: ordered, picks, index: name === 'finder' ? 2 : ordered.length - 1 } }));
    return name === 'finder' ? '/finder' : '/finder-result';
  }

  const all = await loadItems('baseline');
  const four: FunctionCode[] = ['Ti', 'Ne', 'Si', 'Fe'];
  const chosen = four.flatMap((f) => all.filter((i) => i.function === f).slice(0, 3));
  const mock = chosen.findIndex((i) => i.stem === MOCKUP_BASELINE_STEM);
  if (mock >= 0) chosen.splice(3, 0, chosen.splice(mock, 1)[0]!);
  const at = new Date().toISOString();
  const answers: Record<string, { value: number; key: string; at: string }> = {};
  const done = name !== 'baseline';
  for (const [i, item] of chosen.entries()) {
    if (done || i < 3) answers[item.id] = { value: REVEAL[item.function]!, key: newKey(), at };
  }
  if (!done) answers[chosen[3]!.id] = { value: 3.5, key: newKey(), at }; // "While it is happening"
  writeLocal((c) => ({
    ...c, type: 'INTP', typeSource: 'picked', name: name === 'save-progress' ? 'Harsha' : undefined,
    baseline: { sessionId: newKey(), items: chosen, answers, index: done ? 11 : 3, completedAt: done ? at : undefined },
  }));
  if (name === 'baseline') return '/baseline';
  if (name === 'wheel-reveal') return '/wheel-reveal';
  if (name === 'save-progress') return '/save-progress';

  // Signed-in screens: the caller prepares the account's data, then we sign in and open `to`.
  if (name === 'signed-in' && email && password && to) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    clearLocal();
    return to as Href;
  }

  if (name === 'reminders' && email && password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    clearLocal();
    return '/reminders';
  }
  return '/welcome';
}

export default function Fixture() {
  const { name = 'welcome', email, password, to: dest } = useLocalSearchParams<{ name?: string; email?: string; password?: string; to?: string }>();
  const [to, setTo] = useState<Href | null>(null);
  useEffect(() => {
    if (!__DEV__ && !SCREENSHOT_DRIVER) return setTo('/');
    setup(name, email, password, dest).then(setTo, (e) => {
      console.warn('fixture failed', e);
      setTo('/');
    });
  }, [name, email, password, dest]);
  return to ? <Redirect href={to} /> : <LoadingView />;
}
