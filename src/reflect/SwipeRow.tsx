import { useRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, type } from '@/theme';

const ACTION = 88;

/** Row that reveals a Delete action when swiped left. VoiceOver gets the same action. */
export function SwipeRow({ children, onDelete, label }: { children: React.ReactNode; onDelete: () => void; label: string }) {
  const x = useRef(new Animated.Value(0)).current;
  const open = useRef(false);
  const settle = (to: number) => {
    open.current = to !== 0;
    Animated.spring(x, { toValue: to, useNativeDriver: true, bounciness: 0 }).start();
  };
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove: (_, g) => x.setValue(Math.min(0, Math.max(-ACTION * 1.2, (open.current ? -ACTION : 0) + g.dx))),
      onPanResponderRelease: (_, g) => settle((open.current ? -ACTION : 0) + g.dx < -ACTION / 2 ? -ACTION : 0),
      onPanResponderTerminate: () => settle(open.current ? -ACTION : 0),
    }),
  ).current;

  return (
    <View
      style={styles.wrap}
      accessible={false}
      accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && onDelete()}
    >
      <Pressable style={styles.action} onPress={() => { settle(0); onDelete(); }} accessibilityRole="button" accessibilityLabel={`Delete ${label}`}>
        <Text style={styles.actionText}>Delete</Text>
      </Pressable>
      <Animated.View style={[styles.front, { transform: [{ translateX: x }] }]} {...pan.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', backgroundColor: colors.danger },
  action: { position: 'absolute', right: 0, top: 0, bottom: 0, width: ACTION, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.onPrimary },
  front: { backgroundColor: colors.card },
});
