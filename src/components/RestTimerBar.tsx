import React, { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { formatRestTime } from '../utils/date';
import { getRestTimerState } from '../db/repositories';
import { ActiveRestTimerState } from '../types/models';
import {
  adjustActiveRestTimer,
  clearOngoingRestNotificationOnly,
  resetActiveRestTimer,
  stopRestTimer,
  subscribeRestTimer,
} from '../utils/notifications';

export const RestTimerBar: React.FC = () => {
  const [timerState, setTimerState] = useState<ActiveRestTimerState | null>(() =>
    getRestTimerState()
  );
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [finished, setFinished] = useState(false);
  const finishedTriggeredRef = useRef(false);

  const syncFromStorage = () => {
    const stored = getRestTimerState();
    setTimerState(stored);
    if (!stored) {
      setRemainingSec(0);
      setFinished(false);
      finishedTriggeredRef.current = false;
    } else if (stored.endTimeMs > Date.now()) {
      setFinished(false);
      finishedTriggeredRef.current = false;
    }
  };

  useEffect(() => {
    syncFromStorage();
    const unsub = subscribeRestTimer((nextState) => {
      setTimerState(nextState);
      if (!nextState) {
        setRemainingSec(0);
        setFinished(false);
        finishedTriggeredRef.current = false;
      } else {
        finishedTriggeredRef.current = false;
        setFinished(false);
      }
    });

    const appSub = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        syncFromStorage();
      }
    });

    return () => {
      unsub();
      appSub.remove();
    };
  }, []);

  useEffect(() => {
    if (!timerState) return;

    const tick = () => {
      const diffSec = Math.ceil((timerState.endTimeMs - Date.now()) / 1000);
      if (diffSec <= 0) {
        setRemainingSec(0);
        setFinished(true);
        if (!finishedTriggeredRef.current) {
          finishedTriggeredRef.current = true;
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          void clearOngoingRestNotificationOnly();
        }
      } else {
        setFinished(false);
        setRemainingSec(diffSec);
      }
    };

    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [timerState]);

  if (!timerState) return null;

  const progress =
    timerState.totalDurationSec > 0
      ? Math.min(1, Math.max(0, remainingSec / timerState.totalDurationSec))
      : 0;

  return (
    <View style={[styles.container, finished && styles.containerFinished]}>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${progress * 100}%`,
              backgroundColor: finished ? COLORS.success : COLORS.primary,
            },
          ]}
        />
      </View>

      <View style={styles.row}>
        <View style={styles.timeBlock}>
          <Ionicons
            name={finished ? 'checkmark-circle' : 'timer-outline'}
            size={20}
            color={finished ? COLORS.success : COLORS.primary}
          />
          <View style={styles.labelWrap}>
            <Text style={styles.label} numberOfLines={1}>
              {finished
                ? 'Rest Complete!'
                : timerState.exerciseName
                  ? `Rest • ${timerState.exerciseName}`
                  : 'Rest Timer'}
            </Text>
            <Text style={[styles.timeText, finished && styles.timeFinished]}>
              {formatRestTime(remainingSec)}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.adjustBtn}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              void adjustActiveRestTimer(-30);
            }}
            activeOpacity={0.75}
          >
            <Text style={styles.adjustText}>-30s</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.adjustBtn, styles.addBtn]}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              void adjustActiveRestTimer(30);
            }}
            activeOpacity={0.75}
          >
            <Text style={[styles.adjustText, styles.addText]}>+30s</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.adjustBtn}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              void resetActiveRestTimer();
            }}
            activeOpacity={0.75}
          >
            <Text style={styles.adjustText}>
              {formatRestTime(timerState.defaultSeconds || 120)}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.skipBtn}
            onPress={() => {
              void stopRestTimer();
            }}
            activeOpacity={0.75}
          >
            <Ionicons name="close" size={18} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
  },
  containerFinished: {
    borderTopColor: COLORS.success,
    backgroundColor: '#102119',
  },
  progressTrack: {
    height: 3,
    backgroundColor: COLORS.surface,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  timeBlock: {
    flex: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  labelWrap: {
    flex: 1,
    flexShrink: 1,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  timeText: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  timeFinished: {
    color: COLORS.success,
  },
  actions: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  adjustBtn: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addBtn: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  adjustText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  addText: {
    color: COLORS.primary,
  },
  skipBtn: {
    backgroundColor: COLORS.surface,
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
});
