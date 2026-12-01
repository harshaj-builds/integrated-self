import { View } from 'react-native';
import Svg, { Circle, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { addDays, chartBands, daysBetween, STAGE_NAMES, type LocalDate, type Stage } from '@/engine';
import { colors, fonts, functionColors, type FunctionCode } from '@/theme';
import { shortDate } from './copy';

type Props = {
  fn: FunctionCode;
  stage: Stage;
  start: LocalDate;
  today: LocalDate;
  days: { date: LocalDate; score: number }[];
  markers: { date: LocalDate; score: number }[];
  width: number;
};

// docs/mockups/Fe · Progress.png: three stage bands, score line, test diamonds, today's dot.
const H = 240;
const LEFT = 92;
const TOP = 8;
const PLOT_H = 180;

export function ScoreChart({ fn, stage, start, today, days, markers, width }: Props) {
  const bands = chartBands(stage);
  const lo = bands[0] - 1; // score at the bottom of the lowest band
  const hi = bands[2]; // top of the highest band
  const plotW = width - LEFT - 4;
  const span = Math.max(1, daysBetween(start, today));
  const x = (d: LocalDate) => LEFT + (daysBetween(start, d) / span) * plotW;
  const y = (s: number) => TOP + PLOT_H - ((Math.min(hi, Math.max(lo, s)) - lo) / (hi - lo)) * PLOT_H;
  const bandH = PLOT_H / 3;
  const ticks = [0, 14, 28, 42].map((n) => addDays(start, n)).filter((d) => d <= today);
  const last = days[days.length - 1];
  // Draw straight segments between the days S changed (the mockup's sloped line), plus today.
  const line = days.filter((p, i) => i === 0 || i === days.length - 1 || p.score !== days[i - 1]!.score);
  const marker = functionColors[fn].fg;

  return (
    <View accessible={false}>
      <Svg width={width} height={H}>
        {bands.map((b, i) => (
          <Rect key={b} x={LEFT} y={TOP + (2 - i) * bandH} width={plotW} height={bandH} fill={b === stage ? colors.tint : colors.mutedFill} />
        ))}
        {bands.map((b, i) => (
          <SvgText key={`l${b}`} x={LEFT - 10} y={TOP + (2 - i) * bandH + bandH / 2 + 5} textAnchor="end" fontFamily={fonts.body} fontSize={14} fill={colors.textSecondary}>
            {STAGE_NAMES[b]}
          </SvgText>
        ))}
        {line.length > 1 ? (
          <Polyline points={line.map((p) => `${x(p.date)},${y(p.score)}`).join(' ')} fill="none" stroke={colors.primary} strokeWidth={2.5} strokeLinejoin="round" />
        ) : null}
        {markers.map((m) => {
          const cx = x(m.date);
          const cy = y(m.score);
          return <Polygon key={m.date} points={`${cx},${cy - 7} ${cx + 7},${cy} ${cx},${cy + 7} ${cx - 7},${cy}`} fill={marker} stroke={colors.card} strokeWidth={1.5} />;
        })}
        {last ? <Circle cx={x(last.date)} cy={y(last.score)} r={6} fill={colors.primary} /> : null}
        {ticks.map((d) => (
          <SvgText key={d} x={x(d)} y={TOP + PLOT_H + 26} textAnchor="middle" fontFamily={fonts.body} fontSize={14} fill={colors.textSecondary}>
            {shortDate(d)}
          </SvgText>
        ))}
      </Svg>
    </View>
  );
}
