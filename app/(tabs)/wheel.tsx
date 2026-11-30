import { View } from 'react-native';
import { Card, FunctionBadge, PlaceholderScreen, StageBar } from '@/components';
import { functionCodes, functionColors } from '@/theme';

// Build from docs/mockups/Wheel.png. Component preview below is scaffold only.
export default function Wheel() {
  return (
    <PlaceholderScreen title="Wheel">
      {functionCodes.map((code, i) => (
        <Card key={code} style={{ gap: 8 }}>
          <View>
            <FunctionBadge code={code} />
          </View>
          <StageBar stage={((i % 5) + 1) as 1 | 2 | 3 | 4 | 5} color={functionColors[code].fg} />
        </Card>
      ))}
    </PlaceholderScreen>
  );
}
