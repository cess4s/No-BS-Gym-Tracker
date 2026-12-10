import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, RIR_MAP, RIR_OPTIONS } from '../theme/colors';
import { RirLevel } from '../types/models';

interface RirSelectorProps {
  value: RirLevel | null;
  onChange: (value: RirLevel | null) => void;
}

export const RirSelector: React.FC<RirSelectorProps> = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const selected = value ? RIR_MAP[value] : null;

  return (
    <>
      <TouchableOpacity
        style={[
          styles.pill,
          selected
            ? { backgroundColor: selected.bg, borderColor: selected.color }
            : styles.pillEmpty,
        ]}
        onPress={() => setOpen(true)}
        activeOpacity={0.75}
      >
        <Text
          style={[
            styles.pillText,
            { color: selected ? selected.color : COLORS.textMuted },
          ]}
          numberOfLines={1}
        >
          {selected ? selected.shortLabel : 'RIR'}
        </Text>
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.sheetTitle}>Select Effort / RIR</Text>
            <Text style={styles.sheetSubtitle}>
              How many more reps could you have done at the end of the set?
            </Text>

            <View style={styles.optionsList}>
              {RIR_OPTIONS.map((opt) => {
                const active = value === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      styles.optionCard,
                      {
                        borderColor: active ? opt.color : COLORS.border,
                        backgroundColor: active ? opt.bg : COLORS.surface,
                      },
                    ]}
                    onPress={() => {
                      onChange(opt.key);
                      setOpen(false);
                    }}
                    activeOpacity={0.8}
                  >
                    <View style={styles.optionLeft}>
                      <View
                        style={[styles.dot, { backgroundColor: opt.color }]}
                      />
                      <View>
                        <Text style={styles.optionLabel}>{opt.label}</Text>
                        <Text style={styles.optionDesc}>{opt.description}</Text>
                      </View>
                    </View>
                    <View
                      style={[
                        styles.rangeBadge,
                        { backgroundColor: opt.bg, borderColor: opt.color },
                      ]}
                    >
                      <Text style={[styles.rangeText, { color: opt.color }]}>
                        {opt.rirRange}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.footerRow}>
              {value && (
                <TouchableOpacity
                  style={styles.clearBtn}
                  onPress={() => {
                    onChange(null);
                    setOpen(false);
                  }}
                >
                  <Text style={styles.clearText}>Clear</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setOpen(false)}
              >
                <Text style={styles.closeText}>Close</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  pill: {
    minWidth: 62,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  pillEmpty: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'center',
    padding: 20,
  },
  sheet: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
  },
  sheetTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
  },
  sheetSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  optionsList: {
    gap: 10,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  optionLabel: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  optionDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  rangeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    marginLeft: 8,
  },
  rangeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  clearBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.dangerSoft,
  },
  clearText: {
    color: COLORS.danger,
    fontWeight: '700',
    fontSize: 13,
  },
  closeBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
  },
  closeText: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 13,
  },
});
