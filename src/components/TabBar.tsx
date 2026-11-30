import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Polyline } from 'react-native-svg';
import { colors, fonts, minTapTarget } from '@/theme';

// Labels and icons from docs/mockups/Tab bar component.png.
const tabs: Record<string, { label: string; Icon: (p: { color: string }) => React.JSX.Element }> = {
  today: {
    label: 'Today',
    Icon: ({ color }) => (
      <Svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={12} cy={12} r={10} />
        <Polyline points="8 12.5 11 15 16 9.5" />
      </Svg>
    ),
  },
  wheel: {
    label: 'Wheel',
    Icon: ({ color }) => (
      <Svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
        <Circle cx={12} cy={12} r={10} />
        <Circle cx={12} cy={12} r={4.5} />
      </Svg>
    ),
  },
  reflect: {
    label: 'Reflect',
    Icon: ({ color }) => (
      <Svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round">
        <Path d="M4 4h16v12H9l-5 4V4z" />
      </Svg>
    ),
  },
  progress: {
    label: 'Progress',
    Icon: ({ color }) => (
      <Svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Polyline points="3 17 9 11 13 15 21 7" />
        <Polyline points="15 7 21 7 21 13" />
      </Svg>
    ),
  },
};

// Placeholder. Match docs/mockups before polishing.
export function TabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
      {state.routes.map((route, index) => {
        const tab = tabs[route.name];
        if (!tab) return null;
        const focused = state.index === index;
        const color = focused ? colors.primary : colors.textSecondary;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.label}
            style={styles.item}
            onPress={() => {
              if (!focused) navigateToTab(route.key);
            }}
          >
            <tab.Icon color={color} />
            <Text style={[styles.label, { color }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  item: { flex: 1, minHeight: minTapTarget + 16, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, gap: 4 },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
});
