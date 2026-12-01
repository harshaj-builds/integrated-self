import { Stack } from 'expo-router';

// Wheel tab stack: the wheel and its pushed function details keep the tab bar.
export default function WheelStack() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
