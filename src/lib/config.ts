import Storage from 'expo-sqlite/kv-store';
import { FALLBACK_CONFIG, loadConfig, parseConfig, type EngineConfig } from '@/engine';
import { supabase } from '@/db/client';

const KEY = 'engine-config';

/** Last config fetched from the server, or the fallback when there is none. */
export function cachedConfig(): EngineConfig {
  try {
    const raw = Storage.getItemSync(KEY);
    return raw ? parseConfig(JSON.parse(raw)) : FALLBACK_CONFIG;
  } catch {
    return FALLBACK_CONFIG;
  }
}

/** Fetches config from the server (signed in only) and caches it. */
export async function refreshConfig(): Promise<EngineConfig> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return cachedConfig();
  // The typed client satisfies the engine's minimal ConfigSource shape.
  const cfg = await loadConfig(supabase as never, cachedConfig());
  try {
    Storage.setItemSync(KEY, JSON.stringify(cfg));
  } catch {
    /* cache is best effort */
  }
  return cfg;
}
