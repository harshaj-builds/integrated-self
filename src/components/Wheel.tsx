import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { AXIS_ORDER, buildWheel, FUNCTION_NAMES, ringRadii, STAGE_NAMES, stackOrder, type EngineConfig, type FunctionCode, type PersonalityType, type Snapshots, type Stage } from '@/engine';
import { colors, fonts, functionColors } from '@/theme';

type Props = {
  states: Snapshots;
  focus: FunctionCode | null;
  cfg: EngineConfig;
  /** Optional dashed comparison outline (Compare toggle). */
  compare?: { x: number; y: number }[];
  size?: number;
  /** For the VoiceOver sentence (stack order). */
  type?: PersonalityType | null;
};

const HALF = 170; // the spec's 340-unit drawing
const LABEL_R = 152;

/**
 * Sentence VoiceOver reads for the wheel, in stack order (docs/spec.md "Wheel and function
 * detail: copy rules"): "Your wheel. Analysis, Comfortable. ... Focus: Connection."
 */
export function wheelSentence(states: Snapshots, type: PersonalityType | null = null, focus: FunctionCode | null = null): string {
  const order = type ? stackOrder(type) : AXIS_ORDER;
  const parts = order.map((fn) => {
    const s = states[fn];
    return `${FUNCTION_NAMES[fn]}, ${s.measured && s.stage ? STAGE_NAMES[s.stage as Stage] : 'not measured yet'}.`;
  });
  return `Your wheel. ${parts.join(' ')}${focus ? ` Focus: ${FUNCTION_NAMES[focus]}.` : ''}`;
}

/** The wheel, drawn from src/engine/wheel.ts output. */
export function Wheel({ states, focus, cfg, compare, size = 300, type = null }: Props) {
  const w = useMemo(() => buildWheel(states, focus, cfg), [states, focus, cfg]);
  const rings = ringRadii(cfg);
  const outer = rings[rings.length - 1]!;
  const outline = w.outline.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={wheelSentence(states, type, focus)} style={{ alignItems: 'center' }}>
      <Svg width={size} height={size} viewBox={`${-HALF} ${-HALF} ${HALF * 2} ${HALF * 2}`}>
        {rings.map((r) => (
          <Circle key={r} r={r} fill="none" stroke={colors.border} strokeWidth={1} />
        ))}
        {AXIS_ORDER.map((fn, i) => {
          const a = (i * Math.PI) / 4;
          return <Line key={fn} x1={0} y1={0} x2={outer * Math.sin(a)} y2={-outer * Math.cos(a)} stroke={colors.border} strokeWidth={1} />;
        })}
        {compare && compare.length > 1 ? (
          <Polygon points={compare.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={colors.control} strokeWidth={1.5} strokeDasharray="4 4" />
        ) : null}
        {w.outline.length > 1 ? (
          <Polygon points={outline} fill={colors.primary} fillOpacity={0.15} stroke={colors.primary} strokeWidth={2} strokeLinejoin="round" />
        ) : null}
        {w.points.map((p) =>
          p.measured ? (
            <Circle key={p.function} cx={p.x} cy={p.y} r={7.5} fill={functionColors[p.function].fg} stroke={colors.card} strokeWidth={2} />
          ) : (
            <Circle key={p.function} cx={p.x} cy={p.y} r={6} fill={colors.background} stroke={colors.control} strokeWidth={1.5} strokeDasharray="2.5 2.5" />
          ),
        )}
        {w.points.filter((p) => p.focus).map((p) => (
          <Circle key={`f-${p.function}`} cx={p.x} cy={p.y} r={13} fill="none" stroke={colors.primary} strokeWidth={2} />
        ))}
        {AXIS_ORDER.map((fn, i) => {
          const a = (i * Math.PI) / 4;
          return (
            <SvgText
              key={`l-${fn}`}
              x={LABEL_R * Math.sin(a)}
              y={-LABEL_R * Math.cos(a) + 5}
              textAnchor="middle"
              fontFamily={fonts.bodySemiBold}
              fontSize={14}
              fill={states[fn].measured ? colors.text : colors.textSecondary}
            >
              {fn}
            </SvgText>
          );
        })}
      </Svg>
    </View>
  );
}
