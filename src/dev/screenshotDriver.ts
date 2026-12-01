// Screenshot builds only (EXPO_PUBLIC_SCREENSHOT_DRIVER=1, never set for EAS builds).
// Polls a local helper server for the next fixture so a headless simulator can be
// driven without opening links (which iOS confirms with a prompt).
import { router } from 'expo-router';

export const SCREENSHOT_DRIVER = process.env.EXPO_PUBLIC_SCREENSHOT_DRIVER === '1';

export function startScreenshotDriver(): () => void {
  if (!SCREENSHOT_DRIVER) return () => {};
  let last = '';
  const id = setInterval(async () => {
    try {
      const res = await fetch('http://localhost:8765/next');
      const next = (await res.text()).trim();
      if (next && next !== last) {
        last = next;
        router.replace(next as never);
      }
    } catch {
      /* helper not running */
    }
  }, 1000);
  return () => clearInterval(id);
}
