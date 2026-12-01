import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { InfoBox, PlaceholderScreen, t } from '@/components';
import { takeWelcomeBack } from '@/onboarding/store';
import { colors, fonts, minTapTarget } from '@/theme';

// Group 2 builds this from docs/mockups/Today.png. The Settings link is temporary.
export default function Today() {
  const [welcomeBack] = useState(takeWelcomeBack);
  return (
    <PlaceholderScreen title="Today">
      {welcomeBack ? (
        <InfoBox accessibilityRole="alert">
          <Text style={t.body}>Welcome back. We kept your existing wheel.</Text>
        </InfoBox>
      ) : null}
      <Link href="/settings" asChild>
        <Pressable style={{ minHeight: minTapTarget, justifyContent: 'center' }} accessibilityRole="button">
          <Text style={{ fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.primary }}>Settings</Text>
        </Pressable>
      </Link>
    </PlaceholderScreen>
  );
}
