import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { formatRestTime } from '../utils/date';
import {
  cancelScheduledNotification,
  scheduleRestDoneNotification,
} from '../utils/notifications';

interface RestTimerBarProps {
  /** Timestamp (ms) when the rest timer started/reset; null hides the bar */
  triggerId: number | null;
  defaultSeconds?: number;
  onDismiss: () => void;
}

export const RestTimerBar: React.FC<RestTimerBarProps> = ({
  triggerId,
  defaultSeconds = 120,
  onDismiss,
}) => {
  const [endTimeMs, setEndTimeMs] = useState<number | null>(null);
  const [totalDurationSec, setTotalDurationSec] = useState<number>(defaultSeconds);
  const [remainingSec, setRemainingSec] = useState<number>(defaultSeconds);
  const [finished, setFinished] = useState(false);
  const notifIdRef = useRef<string | null>(null);
  const finishedTriggeredRef = useRef(false);

  const rescheduleNotif = async (seconds: number) => {
    await cancelScheduledNotification(notifIdRef.current);
    notifIdRef.current = await scheduleRestDoneNotification(seconds);
  };

  useEffect(() => {
    if (!triggerId) {
      setEndTimeMs(null);
      setFinished(false);
      void cancelScheduledNotification(notifIdRef.current);
      notifIdRef.current = null;
      return;
    }

    const now = Date.now();
    finishedTriggeredRef.current = false;
    setFinished(false);
    setTotalDurationSec(defaultSeconds);
    setRemainingSec(defaultSeconds);
    setEndTimeMs(now + defaultSeconds * 1000);
    void rescheduleNotif(defaultSeconds);

    return () => {
      void cancelScheduledNotification(notifIdRef.current);
    };
  }, [triggerId, defaultSeconds]);

  useEffect(() => {
    if (!endTimeMs) return;

    const tick = () => {
      const diffSec = Math.ceil((endTimeMs - Date.now()) / 1000);
      if (diffSec <= 0) {
        setRemainingSec(0);
        setFinished(true);
        if (!finishedTriggeredRef.current) {
          finishedTriggeredRef.current = true;
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      } else {
        setRemainingSec(diffSec);
      }
    };

    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [endTimeMs]);

  if (!triggerId || !endTimeMs) return null;

  const adjustTime = (deltaSec: number) => {
    const now = Date.now();
    const baseEnd = Math.max(now, endTimeMs);
    const nextEnd = Math.max(now + 1000, baseEnd + deltaSec * 1000);
    const nextRemaining = Math.ceil((nextEnd - now) / 1000);
    finishedTriggeredRef.current = false;
    setFinished(false);
    setEndTimeMs(nextEnd);
    setTotalDurationSec((prev) => Math.max(prev + deltaSec, nextRemaining));
    setRemainingSec(nextRemaining);
    void rescheduleNotif(nextRemaining);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const resetToDefault = () => {
    const now = Date.now();
    finishedTriggeredRef.current = false;
    setFinished(false);
    setTotalDurationSec(defaultSeconds);
    setEndTimeMs(now + defaultSeconds * 1000);
    setRemainingSec(defaultSeconds);
    void rescheduleNotif(defaultSeconds);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleDismiss = () => {
    void cancelScheduledNotification(notifIdRef.current);
    notifIdRef.current = null;
    onDismiss();
  };

  const progress =
    totalDurationSec > 0 ? Math.min(1, Math.max(0, remainingSec / totalDurationSec)) : 0;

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
          <View>
            <Text style={styles.label}>
              {finished ? 'Dinlenme Tamamlandı!' : 'Dinlenme Süresi'}
            </Text>
            <Text style={[styles.timeText, finished && styles.timeFinished]}>
              {formatRestTime(remainingSec)}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.adjustBtn}
            onPress={() => adjustTime(-30)}
            activeOpacity={0.75}
          >
            <Text style={styles.adjustText}>-30sn</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.adjustBtn, styles.addBtn]}
            onPress={() => adjustTime(30)}
            activeOpacity={0.75}
          >
            <Text style={[styles.adjustText, styles.addText]}>+30sn</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.adjustBtn}
            onPress={resetToDefault}
            activeOpacity={0.75}
          >
            <Text style={styles.adjustText}>2:00</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.skipBtn}
            onPress={handleDismiss}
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
