import { Redirect } from 'expo-router';
import { useAuth } from '@/auth';

// Signed out: go to the account step (earlier onboarding steps are not built yet).
export default function Index() {
  const { session, loading } = useAuth();
  if (loading) return null;
  return <Redirect href={session ? '/today' : '/save-progress'} />;
}
