// Crash reports carry only what is needed to fix a crash (docs/spec.md "Privacy: crash reports and
// usage data"). Pure, so it is unit tested without the Sentry SDK.

/** The parts of a Sentry event this file reads or changes. */
export type ScrubbableEvent = {
  message?: string | { message?: string; formatted?: string; params?: unknown[] };
  logentry?: { message?: string; formatted?: string; params?: unknown[] };
  exception?: { values?: { type?: string; value?: string; stacktrace?: unknown; mechanism?: unknown }[] };
  breadcrumbs?: unknown;
  extra?: unknown;
  request?: unknown;
  server_name?: string;
  user?: { id?: string | number; [k: string]: unknown } | null;
  contexts?: Record<string, Record<string, unknown> | undefined>;
  tags?: Record<string, unknown>;
  [k: string]: unknown;
};

/** Contexts kept on a report: the device model, OS, app version and runtime. Anything else is dropped. */
const KEEP_CONTEXTS = ['os', 'device', 'app', 'runtime', 'react_native_context'];
/** Fields dropped from the kept contexts because they can identify a person or their phone. */
const DROP_CONTEXT_FIELDS: Record<string, string[]> = {
  device: ['name', 'device_name', 'device_unique_identifier', 'id'],
  app: ['device_app_hash', 'app_name'],
};

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// Postgres errors can echo the row that failed, including any text in it.
const FAILING_ROW = /(Failing row contains )\(.*\)/gs;
const KEY_VALUE = /(Key )\(.*?\)=\(.*?\)/gs;
// Quoted text long enough to be something a person wrote (a moment, a note, a name with surname).
const QUOTED = /(["'“‘])[^"'“”‘’]{25,}(["'”’])/g;

/** Removes text a person wrote, names and emails from an error message. */
export function scrubText(s: string): string {
  return s
    .replace(FAILING_ROW, '$1[removed]')
    .replace(KEY_VALUE, '$1[removed]')
    .replace(EMAIL, '[email]')
    .replace(QUOTED, '$1[text]$2');
}

/**
 * Returns the event with only what a crash report needs: no breadcrumbs, extra data, request
 * data or custom tags, the user as the internal id only, and messages scrubbed.
 */
export function scrubEvent<E extends object>(event: E): E {
  const out = { ...event } as unknown as ScrubbableEvent;
  delete out.breadcrumbs;
  delete out.extra;
  delete out.request;
  delete out.server_name;
  delete out.tags;

  const id = out.user?.id;
  out.user = id !== undefined && id !== null && id !== '' ? { id: String(id) } : null;
  if (!out.user) delete out.user;

  if (out.contexts) {
    const kept: Record<string, Record<string, unknown>> = {};
    for (const k of KEEP_CONTEXTS) {
      const c = out.contexts[k];
      if (!c) continue;
      const copy = { ...c };
      for (const f of DROP_CONTEXT_FIELDS[k] ?? []) delete copy[f];
      kept[k] = copy;
    }
    out.contexts = kept;
  }

  if (typeof out.message === 'string') out.message = scrubText(out.message);
  else if (out.message) out.message = { message: out.message.message && scrubText(out.message.message), formatted: out.message.formatted && scrubText(out.message.formatted) };
  if (out.logentry) out.logentry = { message: out.logentry.message && scrubText(out.logentry.message), formatted: out.logentry.formatted && scrubText(out.logentry.formatted) };
  if (out.exception?.values) {
    out.exception = { ...out.exception, values: out.exception.values.map((v) => ({ ...v, value: v.value && scrubText(v.value) })) };
  }
  return out as unknown as E;
}
