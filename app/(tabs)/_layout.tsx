import { Tabs } from 'expo-router/js-tabs';
import { TabBar } from '@/components';

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="today" />
      <Tabs.Screen name="wheel" />
      <Tabs.Screen name="reflect" />
      <Tabs.Screen name="progress" />
    </Tabs>
  );
}
