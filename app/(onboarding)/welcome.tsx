import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Lotus, Screen, StarMark, t } from '@/components';
import { spacing } from '@/theme';
import { track } from '@/telemetry/analytics';

// docs/mockups/Welcome.png
export default function Welcome() {
  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <>
          <Button label="Get started" onPress={() => { track('onboarding_step_completed', { step: 'welcome' }); router.push('/type-picker'); }} />
          <Button label="I already have an account" variant="link" onPress={() => router.push('/sign-in')} />
          <Text style={[t.caption, t.center]}>A lens for self-reflection, not a diagnosis.</Text>
        </>
      }
    >
      <View style={styles.top} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <StarMark size={60} />
      </View>
      <Text style={[t.display, t.center, styles.name]} accessibilityRole="header">
        Integrated Self
      </Text>
      <Text style={[t.lead, t.center]}>Understand. Develop. Integrate.</Text>
      <View style={styles.art} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Lotus width={196} />
      </View>
      <Text style={[t.bodyLarge, t.center, styles.pitch]}>
        Small experiments in real life, guided by the eight cognitive functions.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'center', paddingHorizontal: spacing.xxl },
  top: { alignItems: 'center', marginBottom: spacing.xl },
  name: { fontSize: 40, lineHeight: 46 },
  art: { alignItems: 'center', marginVertical: spacing.xxl + spacing.md },
  pitch: { paddingHorizontal: spacing.lg },
});
