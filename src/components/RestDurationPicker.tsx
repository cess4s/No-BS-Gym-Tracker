import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { formatRestTime } from '../utils/date';

const PRESET_SECONDS = [60, 90, 120, 150, 180, 240];

interface RestDurationPickerProps {
  seconds: number;
  onChange: (nextSeconds: number) => void;
}

export const RestDurationPicker: React.FC<RestDurationPickerProps> = ({
  seconds,
  onChange,
}) => {
  const adjust = (delta: number) => {
    const next = Math.max(15, Math.min(600, seconds + delta));
    onChange(next);
  };

  return (
    <View style={styles.container}>
      <View style={styles.stepperRow}>
        <TouchableOpacity
          style={styles.stepBtn}
          onPress={() => adjust(-15)}
          activeOpacity={0.75}
        >
          <Ionicons name="remove" size={16} color={COLORS.text} />
          <Text style={styles.stepBtnText}>15s</Text>
        </TouchableOpacity>

        <View style={styles.valueBox}>
          <Ionicons name="timer-outline" size={16} color={COLORS.primary} />
          <Text style={styles.valueText}>{formatRestTime(seconds)}</Text>
        </View>

        <TouchableOpacity
          style={styles.stepBtn}
          onPress={() => adjust(15)}
          activeOpacity={0.75}
        >
          <Ionicons name="add" size={16} color={COLORS.text} />
          <Text style={styles.stepBtnText}>15s</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.presetsRow}>
        {PRESET_SECONDS.map((sec) => {
          const active = seconds === sec;
          return (
            <TouchableOpacity
              key={sec}
              style={[styles.presetChip, active && styles.presetChipActive]}
              onPress={() => onChange(sec)}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.presetText,
                  active && styles.presetTextActive,
                ]}
              >
                {formatRestTime(sec)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  stepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  stepBtnText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  valueBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 8,
    paddingVertical: 8,
  },
  valueText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  presetChipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  presetText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  presetTextActive: {
    color: COLORS.primary,
  },
});
