import { useEffect, useState } from 'react';
import { NativeModules, TurboModuleRegistry } from 'react-native';
import type { NetInfoState } from '@react-native-community/netinfo';

// A development client built before netinfo was added has no RNCNetInfo native module, and
// importing the library then throws at load time. Load it only when the module is present;
// otherwise treat the phone as online (reads and syncs still fail safely and retry later).
type NetInfoModule = typeof import('@react-native-community/netinfo').default;
let netInfo: NetInfoModule | null | undefined;
function getNetInfo(): NetInfoModule | null {
  if (netInfo !== undefined) return netInfo;
  const hasNative = !!NativeModules.RNCNetInfo || !!TurboModuleRegistry.get?.('RNCNetInfo');
  netInfo = hasNative ? (require('@react-native-community/netinfo') as typeof import('@react-native-community/netinfo')).default : null;
  return netInfo;
}

const isOnline = (s: NetInfoState) => !(s.isConnected === false || s.isInternetReachable === false);

/** False only when the phone knows it has no connection (unknown counts as online). */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const ni = getNetInfo();
    if (!ni) return;
    ni.fetch().then((s) => setOnline(isOnline(s))).catch(() => {});
    return ni.addEventListener((s) => setOnline(isOnline(s)));
  }, []);
  return online;
}

/** Calls fn each time the phone comes back online. Returns the unsubscribe function. */
export function onReconnect(fn: () => void): () => void {
  const ni = getNetInfo();
  if (!ni) return () => {};
  let was = true;
  return ni.addEventListener((s) => {
    const now = isOnline(s);
    if (now && !was) fn();
    was = now;
  });
}
