import Storage from 'expo-sqlite/kv-store';
import { supabase } from '@/db/client';

// docs/spec.md "Edge cases: Offline": tries, no-moment taps, reset answers and check-ins save on
// the phone first and sync with idempotency keys, so replays never duplicate a row. A moment whose
// read could not be made (offline or a server error) is saved the same way, as 'pending'.
// A 'score' job runs score-session for a session once its rows ahead of it have synced.

export type QueueTable = 'tries' | 'no_moment_events' | 'resets' | 'responses' | 'checkins' | 'moments' | 'score';
type Job = { table: QueueTable; row: Record<string, unknown> & { idempotency_key: string } };

const KEY = 'write-queue';
const listeners = new Set<() => void>();

function read(): Job[] {
  try {
    return JSON.parse(Storage.getItemSync(KEY) ?? '[]') as Job[];
  } catch {
    return [];
  }
}
function write(jobs: Job[]) {
  Storage.setItemSync(KEY, JSON.stringify(jobs));
  listeners.forEach((l) => l());
}

/** Rows still waiting to sync, for showing them before the server has them. */
export function pending<T = Record<string, unknown>>(table: QueueTable): T[] {
  return read().filter((j) => j.table === table).map((j) => j.row as T);
}

export function onQueueChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const isNetwork = (e: unknown) => /network|fetch|offline|timed out|failed to fetch/i.test(String((e as Error)?.message ?? e));

let flushing: Promise<void> | null = null;

/** Sends queued rows in order. Stops at the first network failure; drops rows the server rejects. */
export function flush(): Promise<void> {
  flushing ??= (async () => {
    try {
      for (const job of read()) {
        try {
          if (job.table === 'score') {
            const { error } = await supabase.functions.invoke('score-session', { body: { session_id: job.row.session_id, kind: job.row.kind } });
            if (error && /fetch|network|relay/i.test(error.name + error.message)) throw new Error('network: ' + error.message);
            if (error) throw error;
          } else {
            const { error } = await supabase
              .from(job.table)
              .upsert(job.row as never, { onConflict: 'user_id,idempotency_key', ignoreDuplicates: true });
            if (error) throw error;
          }
        } catch (e) {
          if (isNetwork(e)) return;
          console.warn('queue: server rejected a row', job.table, (e as Error).message);
        }
        write(read().filter((j) => j.row.idempotency_key !== job.row.idempotency_key));
      }
    } finally {
      flushing = null;
    }
  })();
  return flushing;
}

/** Saves the row on the phone, then tries to send it. Never throws for network errors. */
export async function enqueue(table: QueueTable, row: Job['row']) {
  await enqueueAll([{ table, row }]);
}

/** Saves several rows in one step (all or none on the phone), then tries to send them in order. */
export async function enqueueAll(jobs: Job[]) {
  write([...read(), ...jobs]);
  await flush();
}

export const clearQueue = () => write([]);

/** Drops queued rows of a table that match (a moment deleted before it synced is never sent). */
export function dropQueued(table: QueueTable, match: (row: Record<string, unknown>) => boolean) {
  write(read().filter((j) => !(j.table === table && match(j.row))));
}

/** How many rows are still waiting to sync. */
export const pendingCount = () => read().length;
