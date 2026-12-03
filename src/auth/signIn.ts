import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import { supabase } from '@/db/client';
import { clearLocal } from '@/onboarding/store';
import { ensureUserRow } from './profile';
import { isReviewEmail } from './review';

/** Deep link the magic link returns to. Add this exact URL in Supabase redirect URLs. */
export const AUTH_CALLBACK_URL = Linking.createURL('auth/callback', { scheme: 'integratedself' });

export class SignInCancelled extends Error {}

// ---- Apple ---------------------------------------------------------------

export async function signInWithApple(typedName?: string): Promise<void> {
  const rawNonce = Crypto.randomUUID() + Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);

  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') throw new SignInCancelled();
    throw e;
  }
  if (!credential.identityToken) throw new Error('Apple did not return an identity token');

  const { error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
    nonce: rawNonce,
  });
  if (error) throw error;

  // Apple sends the name only on the very first authorization. Save it now.
  const appleName = [credential.fullName?.givenName, credential.fullName?.familyName]
    .filter(Boolean)
    .join(' ')
    .trim();
  if (appleName) {
    await supabase.auth.updateUser({
      data: {
        full_name: appleName,
        given_name: credential.fullName?.givenName ?? null,
        family_name: credential.fullName?.familyName ?? null,
      },
    });
  }
  await ensureUserRow(typedName?.trim() || appleName || null);

  // Store Apple's refresh token server-side so delete-account can revoke it.
  if (credential.authorizationCode) {
    const { error: fnErr } = await supabase.functions.invoke('apple-exchange', {
      body: { code: credential.authorizationCode },
    });
    if (fnErr) console.warn('apple-exchange failed', fnErr.message);
  }
}

// ---- Google --------------------------------------------------------------

let googleConfigured = false;
function configureGoogle() {
  if (googleConfigured) return;
  GoogleSignin.configure({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  });
  googleConfigured = true;
}

export async function signInWithGoogle(typedName?: string): Promise<void> {
  configureGoogle();
  await GoogleSignin.hasPlayServices();
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res)) throw new SignInCancelled();
  const idToken = res.data.idToken;
  if (!idToken) throw new Error('Google did not return an ID token');

  const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken });
  if (error) throw error;
  await ensureUserRow(typedName?.trim() || res.data.user.name || null);
}

// ---- Email magic link ----------------------------------------------------

export async function sendMagicLink(email: string, typedName?: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      emailRedirectTo: AUTH_CALLBACK_URL,
      shouldCreateUser: true,
      data: typedName?.trim() ? { full_name: typedName.trim() } : undefined,
    },
  });
  if (error) throw error;
}

// ---- App Review demo accounts ------------------------------------------------

/** Password sign-in, for the demo accounts only. Every other email uses the magic link. */
export async function signInWithReviewPassword(email: string, password: string): Promise<void> {
  if (!isReviewEmail(email)) throw new Error('Password sign-in is only for the review accounts.');
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw error;
}

/** Called by app/auth/callback.tsx with the ?code= from the magic link. */
export async function completeMagicLink(code: string): Promise<void> {
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw error;
  await ensureUserRow(null);
}

/** Signs out and clears all local onboarding data (docs/spec.md). */
export async function signOut(): Promise<void> {
  clearLocal();
  // Send anything still queued (tries, resets) before clearing the phone.
  await import('@/lib/queue').then(async (q) => { await q.flush().catch(() => {}); q.clearQueue(); }).catch(() => {});
  await import('@/notifications').then((n) => n.cancelAll()).catch(() => {});
  await supabase.auth.signOut();
}
