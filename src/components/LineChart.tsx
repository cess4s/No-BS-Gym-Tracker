import React, { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import { COLORS } from '../theme/colors';

export interface ChartPoint {
  label: string;
  value: number;
}

interface LineChartProps {
  data: ChartPoint[];
  unit?: string;
  height?: number;
  color?: string;
}

export const LineChart: React.FC<LineChartProps> = ({
  data,
  unit = 'kg',
  height = 190,
  color = COLORS.primary,
}) => {
  const [width, setWidth] = useState(300);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) setWidth(w);
  };

  if (data.length === 0) {
    return (
      <View style={[styles.emptyBox, { height }]}>
        <Text style={styles.emptyText}>Henüz grafik verisi yok.</Text>
      </View>
    );
  }

  if (data.length === 1) {
    return (
      <View style={[styles.emptyBox, { height }]}>
        <Text style={styles.singleValue}>
          {data[0].value} {unit}
        </Text>
        <Text style={styles.emptyText}>
          {data[0].label} • Trend çizgisi için en az 2 antrenman kaydı gerekir.
        </Text>
      </View>
    );
  }

  const padLeft = 44;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 26;
  const plotW = Math.max(60, width - padLeft - padRight);
  const plotH = Math.max(60, height - padTop - padBottom);

  const values = data.map((d) => d.value);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const range = rawMax - rawMin;
  const minVal = range === 0 ? Math.max(0, rawMin - 5) : Math.max(0, rawMin - range * 0.12);
  const maxVal = range === 0 ? rawMax + 5 : rawMax + range * 0.12;
  const span = Math.max(1, maxVal - minVal);

  const coords = data.map((pt, idx) => {
    const x = padLeft + (idx / (data.length - 1)) * plotW;
    const y = padTop + (1 - (pt.value - minVal) / span) * plotH;
    return { x, y, ...pt };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
    padTop + plotH
  ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const midVal = (minVal + maxVal) / 2;

  return (
    <View onLayout={onLayout} style={styles.container}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity="0.32" />
            <Stop offset="1" stopColor={color} stopOpacity="0.0" />
          </LinearGradient>
        </Defs>

        {[0, 0.5, 1].map((t) => {
          const y = padTop + t * plotH;
          return (
            <Line
              key={t}
              x1={padLeft}
              y1={y}
              x2={padLeft + plotW}
              y2={y}
              stroke={COLORS.border}
              strokeDasharray="4,4"
              strokeWidth={1}
            />
          );
        })}

        <Path d={areaPath} fill="url(#chartGrad)" />
        <Path d={linePath} fill="none" stroke={color} strokeWidth={2.5} />

        {coords.map((c, i) => (
          <Circle
            key={`${c.label}-${i}`}
            cx={c.x}
            cy={c.y}
            r={4}
            fill={COLORS.card}
            stroke={color}
            strokeWidth={2.5}
          />
        ))}
      </Svg>

      <View style={[styles.yLabels, { height: plotH, top: padTop }]}>
        <Text style={styles.axisText}>{Math.round(maxVal)}</Text>
        <Text style={styles.axisText}>{Math.round(midVal)}</Text>
        <Text style={styles.axisText}>{Math.round(minVal)}</Text>
      </View>

      <View style={[styles.xLabels, { paddingLeft: padLeft, paddingRight: padRight }]}>
        <Text style={styles.axisText}>{data[0].label}</Text>
        {data.length > 2 && (
          <Text style={styles.axisText}>
            {data[Math.floor(data.length / 2)].label}
          </Text>
        )}
        <Text style={styles.axisText}>{data[data.length - 1].label}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    width: '100%',
  },
  yLabels: {
    position: 'absolute',
    left: 0,
    width: 38,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  xLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -18,
  },
  axisText: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  emptyBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  singleValue: {
    color: COLORS.primary,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
});
