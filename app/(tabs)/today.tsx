import { Link } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { PlaceholderScreen } from '@/components';
import { colors, fonts, minTapTarget } from '@/theme';

// Build from docs/mockups/Today.png. The Settings link is temporary, for reaching account screens.
export default function Today() {
  return (
    <PlaceholderScreen title="Today">
      <Link href="/settings" asChild>
        <Pressable style={{ minHeight: minTapTarget, justifyContent: 'center' }} accessibilityRole="button">
          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.primary }}>Settings</Text>
        </Pressable>
      </Link>
    </PlaceholderScreen>
  );
}
