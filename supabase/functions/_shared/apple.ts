import { importPKCS8, SignJWT } from 'npm:jose@5';

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing secret ${name}`);
  return v;
}

/** Client secret JWT for Apple's token and revoke endpoints (ES256, 5 minutes). */
async function clientSecret(): Promise<string> {
  const pem = env('APPLE_PRIVATE_KEY').replace(/\\n/g, '\n');
  const key = await importPKCS8(pem, 'ES256');
  return await new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: env('APPLE_KEY_ID') })
    .setIssuer(env('APPLE_TEAM_ID'))
    .setSubject(env('APPLE_CLIENT_ID'))
    .setAudience('https://appleid.apple.com')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(key);
}

/** Swaps a one-time authorization code for a long-lived refresh token. */
export async function exchangeCode(code: string): Promise<string> {
  const res = await fetch('https://appleid.apple.com/auth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env('APPLE_CLIENT_ID'),
      client_secret: await clientSecret(),
      code,
      grant_type: 'authorization_code',
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || typeof body.refresh_token !== 'string') {
    throw new Error(`Apple token exchange failed (${res.status}): ${body.error ?? 'unknown'}`);
  }
  return body.refresh_token;
}

/** Revokes a refresh token. Apple returns 200 even for already-revoked tokens. */
export async function revokeToken(refreshToken: string): Promise<void> {
  const res = await fetch('https://appleid.apple.com/auth/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env('APPLE_CLIENT_ID'),
      client_secret: await clientSecret(),
      token: refreshToken,
      token_type_hint: 'refresh_token',
    }),
  });
  if (!res.ok) throw new Error(`Apple revoke failed (${res.status})`);
}
