// Shared helper for dev scripts: service-role client from supabase/.env.local. Never prints keys.
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

export function loadEnv(path) {
  const out = {};
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
  return out;
}

export function adminClient() {
  const url = loadEnv('.env').EXPO_PUBLIC_SUPABASE_URL;
  const key = loadEnv('supabase/.env.local').SUPABASE_SECRET_KEY;
  return { url, admin: createClient(url, key, { auth: { persistSession: false } }) };
}

export function requireConfirm(script) {
  if (!process.argv.includes('--confirm-sample')) {
    console.error(`Refusing to run: this project is the only Supabase project (no separate dev database).`);
    console.error(`Re-run with --confirm-sample to ${script}.`);
    process.exit(1);
  }
}
