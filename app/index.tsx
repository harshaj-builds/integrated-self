import { Redirect } from 'expo-router';

// TODO: route to (onboarding) until the user has a type and baseline.
export default function Index() {
  return <Redirect href="/today" />;
}
