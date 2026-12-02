import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';
import { colors } from '@/theme';

type P = { size?: number; color?: string };

export const ChevronLeft = ({ size = 24, color = colors.text }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Polyline points="15 5 8 12 15 19" />
  </Svg>
);

export const ChevronRight = ({ size = 20, color = colors.textSecondary }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Polyline points="9 5 16 12 9 19" />
  </Svg>
);

/** Welcome mark: four-point star in a ring. */
export const StarMark = ({ size = 64, color = colors.primary }: P) => (
  <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <Circle cx={32} cy={32} r={29} stroke={color} strokeWidth={3} />
    <Path d="M32 12 L36 28 L52 32 L36 36 L32 52 L28 36 L12 32 L28 28 Z" fill={color} />
  </Svg>
);

/** Welcome illustration: lotus with a base line. */
export const Lotus = ({ width = 200 }: { width?: number }) => (
  <Svg width={width} height={width * 0.62} viewBox="0 0 200 124" fill="none">
    <Path d="M100 98 C70 100 30 98 2 86 C35 80 75 84 100 98 Z" fill={colors.selectedFill} stroke={colors.illustrationStroke} strokeWidth={1.5} />
    <Path d="M100 98 C130 100 170 98 198 86 C165 80 125 84 100 98 Z" fill={colors.selectedFill} stroke={colors.illustrationStroke} strokeWidth={1.5} />
    <Path d="M100 98 C78 84 54 64 42 40 C70 46 92 66 100 98 Z" fill={colors.illustrationFill} stroke={colors.illustrationStroke} strokeWidth={1.5} />
    <Path d="M100 98 C122 84 146 64 158 40 C130 46 108 66 100 98 Z" fill={colors.illustrationFill} stroke={colors.illustrationStroke} strokeWidth={1.5} />
    <Path d="M100 98 C86 72 86 30 100 2 C114 30 114 72 100 98 Z" fill={colors.illustrationFillStrong} stroke={colors.illustrationStroke} strokeWidth={1.5} />
    <Rect x={48} y={114} width={104} height={3} rx={1.5} fill={colors.illustrationFillStrong} />
  </Svg>
);

export const AppleLogo = ({ size = 20, color = colors.onPrimary }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <Path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.9-1.1-2.9-4.2zM13.9 5.2c.7-.9 1.2-2.1 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.1.1 2.3-.6 3-1.5z" />
  </Svg>
);

/** Google mark as drawn in the mockup: a single-colour outline G. */
export const GoogleMark = ({ size = 22, color = colors.text }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
    <Path d="M20 12a8 8 0 1 1-1.07-4" />
    <Path d="M12 12h8" />
  </Svg>
);

export const MailIcon = ({ size = 22, color = colors.text }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round">
    <Rect x={3} y={5} width={18} height={14} rx={2} />
    <Polyline points="3 7 12 13 21 7" />
  </Svg>
);

export const RetryIcon = ({ size = 32, color = colors.primary }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M20 12a8 8 0 1 1-2.3-5.6" />
    <Polyline points="20 4 20 9 15 9" />
  </Svg>
);

export const OfflineIcon = ({ size = 24, color = colors.warningText }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
    <Path d="M2 8.5a15 15 0 0 1 20 0M5 12a10 10 0 0 1 14 0M8.5 15.5a5 5 0 0 1 7 0" />
    <Path d="M3 3l18 18" />
  </Svg>
);

export const Check = ({ size = 18, color = colors.onPrimary }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
    <Polyline points="5 12.5 10 17 19 7" />
  </Svg>
);

export const CloseIcon = ({ size = 24, color = colors.text }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round">
    <Path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);

export const PlusIcon = ({ size = 20, color = colors.primary }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round">
    <Path d="M12 5v14M5 12h14" />
  </Svg>
);

/** Today "Your path" row. */
export const PathIcon = ({ size = 22, color = colors.primary }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M4 18l5-6 4 3 7-8" />
    <Circle cx={4} cy={18} r={1.6} fill={color} />
    <Circle cx={20} cy={7} r={1.6} fill={color} />
  </Svg>
);

/** Today "Weekly check-in" row. */
export const CheckIcon = ({ size = 20, color = colors.primary }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <Polyline points="5 12.5 10 17 19 7" />
  </Svg>
);

/** Today "Feeling stressed?" row. */
export const PulseIcon = ({ size = 22, color = colors.danger }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Polyline points="3 12 8 12 10 7 14 17 16 12 21 12" />
  </Svg>
);

/** Practice tab locked rows. */
export const LockIcon = ({ size = 20, color = colors.textSecondary }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Rect x={5} y={11} width={14} height={10} rx={2} />
    <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Svg>
);

/** "Watch for" rows. */
export const WarningIcon = ({ size = 22, color = colors.caution }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M12 3 2 20h20L12 3z" />
    <Path d="M12 10v4.5" />
    <Circle cx={12} cy={17.3} r={0.6} fill={color} />
  </Svg>
);

/** "Healthy expression" rows. */
export const CheckCircleIcon = ({ size = 22, color = colors.primary }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <Circle cx={12} cy={12} r={9.5} />
    <Polyline points="8 12.3 11 15 16 9.5" />
  </Svg>
);

/** Not measured: open dashed circle. */
export const DashedCircle = ({ size = 22, color = colors.control }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={10} stroke={color} strokeWidth={1.8} strokeDasharray="3 3" />
  </Svg>
);

/** Progress source line marker (docs/mockups/Progress.png). */
export const InfoIcon = ({ size = 14, color = colors.textSecondary }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
    <Circle cx={12} cy={12} r={9.5} />
    <Line x1={12} y1={11} x2={12} y2={16.5} />
    <Circle cx={12} cy={7.6} r={0.6} fill={color} />
  </Svg>
);

/** "Share invite link" (docs/mockups/Invite someone.png). */
export const ShareIcon = ({ size = 22, color = colors.onPrimary }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Polyline points="8 7 12 3 16 7" />
    <Line x1={12} y1={3} x2={12} y2={15} />
    <Path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" />
  </Svg>
);

/** Weekly check-in, not open yet (docs/mockups/Empty state · Day 1.png). */
export const CalendarIcon = ({ size = 22, color = colors.textSecondary }: P) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <Rect x={4} y={5} width={16} height={15} rx={2} />
    <Line x1={4} y1={10} x2={20} y2={10} />
    <Line x1={9} y1={3} x2={9} y2={7} />
    <Line x1={15} y1={3} x2={15} y2={7} />
  </Svg>
);
