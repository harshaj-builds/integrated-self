import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory device storage and a fake items table.
const kv = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (k: string) => kv.get(k) ?? null,
    setItemSync: (k: string, v: string) => void kv.set(k, v),
    removeItemSync: (k: string) => void kv.delete(k),
  },
}));
vi.mock('expo-crypto', () => ({ randomUUID: () => 'uuid' }));
const server = { ids: { baseline: [] as string[], finder: [] as string[] }, fail: false };
vi.mock('@/db/client', () => {
  const query = (kind: 'baseline' | 'finder') => {
    const q: Record<string, unknown> = {};
    q.eq = (col: string, v: unknown) => (col === 'kind' && v === 'finder' ? query('finder') : q);
    q.order = async () =>
      server.fail ? { data: null, error: new Error('offline') } : { data: server.ids[kind].map((id) => ({ id, function: 'Ti', stem: id, options: [] })), error: null };
    return q;
  };
  return { supabase: { from: () => ({ select: () => query('baseline') }) } };
});

const { dropRetiredQuestions } = await import('../items');
const { readLocal, writeLocal } = await import('../store');

const item = (id: string) => ({ id, function: 'Ti' as const, stem: `[Sample] ${id}`, options: [] });
function saveLocal(baselineIds: string[], finderIds: string[]) {
  writeLocal(() => ({
    v: 1, createdAt: new Date().toISOString(), type: 'INTP', typeSource: 'finder',
    baseline: { sessionId: 's', items: baselineIds.map(item), answers: {}, index: 3, completedAt: 'x' },
    finder: { items: finderIds.map(item), picks: {}, index: 2 },
  }));
}

describe('dropRetiredQuestions', () => {
  beforeEach(() => {
    kv.clear();
    server.fail = false;
  });

  it('drops saved baseline and finder progress whose questions were retired, keeping the type', async () => {
    server.ids = { baseline: ['new1', 'new2'], finder: ['f-new'] };
    saveLocal(['old1', 'old2'], ['f-old']);
    await dropRetiredQuestions();
    const local = readLocal()!;
    expect(local.baseline).toBeUndefined();
    expect(local.finder).toBeUndefined();
    expect(local.type).toBe('INTP');
  });

  it('keeps progress whose questions are all still active', async () => {
    server.ids = { baseline: ['a', 'b', 'c'], finder: ['f1', 'f2'] };
    saveLocal(['a', 'b'], ['f1']);
    await dropRetiredQuestions();
    expect(readLocal()!.baseline?.index).toBe(3);
    expect(readLocal()!.finder?.index).toBe(2);
  });

  it('drops only the part that is stale', async () => {
    server.ids = { baseline: ['a', 'b'], finder: ['f-new'] };
    saveLocal(['a', 'b'], ['f-old']);
    await dropRetiredQuestions();
    expect(readLocal()!.baseline).toBeDefined();
    expect(readLocal()!.finder).toBeUndefined();
  });

  it('keeps everything when the questions cannot be loaded (offline)', async () => {
    server.fail = true;
    saveLocal(['old'], ['f-old']);
    await dropRetiredQuestions();
    expect(readLocal()!.baseline).toBeDefined();
    expect(readLocal()!.finder).toBeDefined();
  });
});
