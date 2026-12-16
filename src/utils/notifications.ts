import { Platform } from 'react-native';
import notifee, {
  AlarmType,
  AndroidCategory,
  AndroidImportance,
  AndroidVisibility,
  TimestampTrigger,
  TriggerType,
} from '@notifee/react-native';
import {
  clearRestTimerState,
  getRestTimerState,
  saveRestTimerState,
} from '../db/repositories';
import { ActiveRestTimerState } from '../types/models';

const ONGOING_CHANNEL_ID = 'rest-timer-live-v2';
const LEGACY_ONGOING_CHANNEL_ID = 'rest-timer-ongoing';
const DONE_CHANNEL_ID = 'rest-timer-done';
const ONGOING_NOTIF_ID = 'rest-timer-ongoing';
const DONE_NOTIF_ID = 'rest-timer-done';

export const ACTION_MINUS_30 = 'rest_minus_30';
export const ACTION_PLUS_30 = 'rest_plus_30';
export const ACTION_SKIP = 'rest_skip';

type TimerListener = (state: ActiveRestTimerState | null) => void;
const listeners = new Set<TimerListener>();

export function subscribeRestTimer(listener: TimerListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emitTimerState(state: ActiveRestTimerState | null): void {
  for (const listener of listeners) {
    listener(state);
  }
}

let setupDone = false;

export async function ensureNotificationSetup(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await notifee.requestPermission();
      if (!setupDone) {
        await notifee.deleteChannel(LEGACY_ONGOING_CHANNEL_ID).catch(() => {});
        await notifee.createChannel({
          id: ONGOING_CHANNEL_ID,
          name: 'Rest Timer (Live)',
          importance: AndroidImportance.DEFAULT,
          vibration: false,
          visibility: AndroidVisibility.PUBLIC,
        });
        await notifee.createChannel({
          id: DONE_CHANNEL_ID,
          name: 'Rest Timer Complete',
          importance: AndroidImportance.HIGH,
          sound: 'default',
          vibration: true,
          vibrationPattern: [300, 500, 300, 500],
          visibility: AndroidVisibility.PUBLIC,
        });
        setupDone = true;
      }
    }
    return true;
  } catch {
    return false;
  }
}

async function renderNotificationsForState(
  state: ActiveRestTimerState
): Promise<void> {
  if (Platform.OS !== 'android') return;

  const remainingMs = state.endTimeMs - Date.now();
  if (remainingMs <= 500) return;

  await ensureNotificationSetup();

  const label = state.exerciseName
    ? `Resting • ${state.exerciseName}`
    : 'Rest Timer';

  // Live countdown in Android notification shade with -30s / +30s / Skip buttons
  await notifee.displayNotification({
    id: ONGOING_NOTIF_ID,
    title: label,
    body: 'Time until next set',
    android: {
      channelId: ONGOING_CHANNEL_ID,
      smallIcon: 'ic_launcher',
      importance: AndroidImportance.DEFAULT,
      visibility: AndroidVisibility.PUBLIC,
      category: AndroidCategory.PROGRESS,
      ongoing: true,
      onlyAlertOnce: true,
      autoCancel: false,
      showChronometer: true,
      chronometerDirection: 'down',
      timestamp: state.endTimeMs,
      timeoutAfter: remainingMs,
      pressAction: {
        id: 'default',
      },
      actions: [
        {
          title: '-30s',
          pressAction: { id: ACTION_MINUS_30 },
        },
        {
          title: '+30s',
          pressAction: { id: ACTION_PLUS_30 },
        },
        {
          title: 'Skip',
          pressAction: { id: ACTION_SKIP },
        },
      ],
    },
  });

  // Exact trigger notification when rest timer hits 0
  const trigger: TimestampTrigger = {
    type: TriggerType.TIMESTAMP,
    timestamp: state.endTimeMs,
    alarmManager: {
      type: AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE,
    },
  };

  const doneNotification = {
    id: DONE_NOTIF_ID,
    title: 'Rest Complete!',
    body: state.exerciseName
      ? `Next set: ${state.exerciseName}`
      : 'Time for your next set.',
    android: {
      channelId: DONE_CHANNEL_ID,
      smallIcon: 'ic_launcher',
      importance: AndroidImportance.HIGH,
      visibility: AndroidVisibility.PUBLIC,
      category: AndroidCategory.ALARM,
      sound: 'default',
      vibrationPattern: [300, 500, 300, 500],
      pressAction: { id: 'default' },
    },
  };

  try {
    await notifee.createTriggerNotification(doneNotification, trigger);
  } catch {
    // Fallback if a specific device restricts exact alarms
    await notifee.createTriggerNotification(doneNotification, {
      type: TriggerType.TIMESTAMP,
      timestamp: state.endTimeMs,
      alarmManager: {
        type: AlarmType.SET_AND_ALLOW_WHILE_IDLE,
      },
    });
  }
}

export async function startRestTimer(
  seconds: number,
  exerciseName: string | null = null
): Promise<ActiveRestTimerState> {
  const safeSec = Math.max(5, Math.round(seconds || 120));
  const state: ActiveRestTimerState = {
    endTimeMs: Date.now() + safeSec * 1000,
    totalDurationSec: safeSec,
    exerciseName,
    defaultSeconds: safeSec,
  };
  saveRestTimerState(state);
  emitTimerState(state);

  try {
    await notifee.cancelNotification(DONE_NOTIF_ID);
    await renderNotificationsForState(state);
  } catch {
    // Ignore notification errors in non-Android / unsupported environments
  }

  return state;
}

export async function adjustActiveRestTimer(
  deltaSec: number
): Promise<ActiveRestTimerState | null> {
  const current = getRestTimerState();
  if (!current) return null;

  const now = Date.now();
  const baseEnd = Math.max(now, current.endTimeMs);
  const nextEndMs = baseEnd + deltaSec * 1000;
  const nextRemainingSec = Math.ceil((nextEndMs - now) / 1000);

  // If subtracting 30s drops remaining time to <= 1s, finish/clear timer immediately
  if (deltaSec < 0 && nextRemainingSec <= 1) {
    await stopRestTimer();
    return null;
  }

  const clampedEndMs = Math.max(now + 2000, nextEndMs);
  const clampedRemaining = Math.ceil((clampedEndMs - now) / 1000);

  const updated: ActiveRestTimerState = {
    ...current,
    endTimeMs: clampedEndMs,
    totalDurationSec: Math.max(
      current.totalDurationSec + deltaSec,
      clampedRemaining
    ),
  };

  saveRestTimerState(updated);
  emitTimerState(updated);

  try {
    await notifee.cancelNotification(DONE_NOTIF_ID);
    await renderNotificationsForState(updated);
  } catch {
    // ignore
  }

  return updated;
}

export async function resetActiveRestTimer(): Promise<ActiveRestTimerState | null> {
  const current = getRestTimerState();
  if (!current) return null;
  return startRestTimer(current.defaultSeconds || 120, current.exerciseName);
}

export async function stopRestTimer(): Promise<void> {
  clearRestTimerState();
  emitTimerState(null);
  try {
    await notifee.cancelNotification(ONGOING_NOTIF_ID);
    await notifee.cancelNotification(DONE_NOTIF_ID);
  } catch {
    // ignore
  }
}

export async function clearOngoingRestNotificationOnly(): Promise<void> {
  try {
    await notifee.cancelNotification(ONGOING_NOTIF_ID);
  } catch {
    // ignore
  }
}

export async function handleNotifeeAction(
  actionId: string | undefined
): Promise<void> {
  if (!actionId) return;
  if (actionId === ACTION_MINUS_30) {
    await adjustActiveRestTimer(-30);
  } else if (actionId === ACTION_PLUS_30) {
    await adjustActiveRestTimer(30);
  } else if (actionId === ACTION_SKIP) {
    await stopRestTimer();
  }
}
