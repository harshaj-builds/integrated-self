import NetInfo, { useNetInfo } from '@react-native-community/netinfo';

/** False only when the phone knows it has no connection (unknown counts as online). */
export function useOnline(): boolean {
  const n = useNetInfo();
  return !(n.isConnected === false || n.isInternetReachable === false);
}

/** Calls fn each time the phone comes back online. Returns the unsubscribe function. */
export function onReconnect(fn: () => void) {
  let was = true;
  return NetInfo.addEventListener((s) => {
    const now = !(s.isConnected === false || s.isInternetReachable === false);
    if (now && !was) fn();
    was = now;
  });
}
