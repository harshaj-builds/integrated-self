import { describe, expect, it } from 'vitest';
import { scrubEvent, scrubText } from '../scrub';

const moment = 'A teammate shared a problem and I jumped straight to solutions';

describe('scrubText', () => {
  it('removes the row a Postgres error echoes back', () => {
    const msg = `new row for relation "moments" violates check constraint "x". Failing row contains (1, ${moment}, conversation).`;
    expect(scrubText(msg)).not.toContain('teammate');
    expect(scrubText(msg)).toContain('Failing row contains [removed]');
  });
  it('removes key values from duplicate-key errors', () => {
    expect(scrubText('duplicate key value violates unique constraint. Key (email)=(harsha@example.com) already exists.')).not.toContain('harsha');
  });
  it('removes emails and long quoted text, keeps short technical messages', () => {
    expect(scrubText('No user for harsha@example.com')).toBe('No user for [email]');
    expect(scrubText(`Could not save "${moment}"`)).toBe('Could not save "[text]"');
    expect(scrubText("Cannot read property 'id' of undefined")).toBe("Cannot read property 'id' of undefined");
  });
});

describe('scrubEvent', () => {
  const event = {
    event_id: 'e1',
    message: `Saving ${'"' + moment + '"'} failed`,
    exception: { values: [{ type: 'Error', value: `Failing row contains (${moment})`, stacktrace: { frames: [] } }] },
    breadcrumbs: [{ message: moment }],
    extra: { note: moment },
    request: { url: 'https://x', data: moment },
    server_name: "Harsha's iPhone",
    tags: { name: 'Harsha' },
    user: { id: 'u-123', email: 'harsha@example.com', username: 'Harsha', ip_address: '1.2.3.4' },
    contexts: {
      device: { model: 'iPhone17,1', name: "Harsha's iPhone" },
      os: { name: 'iOS', version: '27.2' },
      app: { app_version: '1.0.0', app_name: 'Integrated Self' },
      state: { form: moment },
    },
  };
  const out = scrubEvent(event) as Record<string, unknown> & typeof event;

  it('keeps only the internal user id', () => {
    expect(out.user).toEqual({ id: 'u-123' });
  });
  it('drops breadcrumbs, extra data, request data, tags and the device name', () => {
    expect(out.breadcrumbs).toBeUndefined();
    expect(out.extra).toBeUndefined();
    expect(out.request).toBeUndefined();
    expect(out.tags).toBeUndefined();
    expect(out.server_name).toBeUndefined();
    expect(out.contexts.device).toEqual({ model: 'iPhone17,1' });
    expect(out.contexts.state).toBeUndefined();
    expect(out.contexts.os).toEqual({ name: 'iOS', version: '27.2' });
  });
  it('leaves no written text anywhere in the event', () => {
    const json = JSON.stringify(out);
    for (const s of ['teammate', 'harsha', 'Harsha', '1.2.3.4']) expect(json).not.toContain(s);
    expect(out.exception.values[0]!.stacktrace).toEqual({ frames: [] });
  });
  it('drops the user when there is no id', () => {
    expect((scrubEvent({ user: { email: 'a@b.co' } }) as { user?: unknown }).user).toBeUndefined();
  });
});
