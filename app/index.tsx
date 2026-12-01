import { Redirect, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ErrorView, LoadingView } from '@/components';
import { useAuth } from '@/auth';
import { supabase } from '@/db/client';
import { cachedConfig } from '@/lib/config';
import { afterSignIn, resumeRouteSignedOut } from '@/onboarding/flow';
import { purgeExpired } from '@/onboarding/store';

/** Decides where the app opens: Today, or onboarding where it stopped. */
export default function Index() {
  const { session, loading } = useAuth();
  const [route, setRoute] = useState<Href | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (loading) return;
    setError(null);
    if (!session) {
      purgeExpired(cachedConfig().localOnboardingRetentionDays);
      setRoute(resumeRouteSignedOut());
      return;
    }
    (async () => {
      const { data, error: e } = await supabase.from('users').select('onboarding_completed_at').eq('id', session.user.id).maybeSingle();
      if (e) throw e;
      setRoute(data?.onboarding_completed_at ? '/today' : await afterSignIn());
    })().catch(setError);
  }, [loading, session?.user.id, nonce]);

  if (error) return <ErrorView error={error} onRetry={() => setNonce((n) => n + 1)} />;
  if (!route) return <LoadingView />;
  return <Redirect href={route} />;
}
