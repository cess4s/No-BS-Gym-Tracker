import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import {
  Exercise,
  ProgressionAction,
  ProgressionSuggestion,
  RirLevel,
  SessionDetail,
  SessionExerciseDetail,
  WorkoutSet,
} from '../types/models';
import {
  addExerciseToSession,
  addSetToSessionExercise,
  deleteSession,
  deleteSet,
  finishSession,
  getAllExercises,
  getSessionDetail,
  moveSessionExercise,
  removeExerciseFromSession,
  updateExerciseRestSeconds,
  updateSessionMeta,
  updateSet,
} from '../db/repositories';
import { RootStackParamList } from '../navigation/types';
import { RirSelector } from '../components/RirSelector';
import { RestTimerBar } from '../components/RestTimerBar';
import { RestDurationPicker } from '../components/RestDurationPicker';
import { DatePickerModal } from '../components/DatePickerModal';
import {
  formatDisplayDate,
  formatElapsedTime,
  formatRestTime,
} from '../utils/date';
import {
  formatTargetReps,
  formatWeight,
  getTargetHighReps,
} from '../utils/stats';
import { calculateProgressionSuggestion } from '../utils/progression';
import { startRestTimer, stopRestTimer } from '../utils/notifications';

const SUGGESTION_STYLE_MAP: Record<
  ProgressionAction,
  {
    color: string;
    bg: string;
    icon: keyof typeof Ionicons.glyphMap;
  }
> = {
  increase_weight: {
    color: COLORS.success,
    bg: COLORS.successSoft,
    icon: 'trending-up',
  },
  increase_reps: {
    color: COLORS.primary,
    bg: COLORS.primarySoft,
    icon: 'arrow-up-circle-outline',
  },
  consolidate: {
    color: COLORS.warning,
    bg: COLORS.warningSoft,
    icon: 'shield-checkmark-outline',
  },
};

type RouteProps = RouteProp<RootStackParamList, 'ActiveWorkout'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

interface SetRowProps {
  set: WorkoutSet;
  prevHintText: string;
  prevRepsHintText: string;
  isWeightAutoFilled: boolean;
  isRepsAutoFilled: boolean;
  onFieldChange: (
    setId: number,
    field: 'weight' | 'reps',
    value: number | null
  ) => void;
  onUpdate: (
    setId: number,
    fields: {
      weight?: number | null;
      reps?: number | null;
      rir_level?: RirLevel | null;
      is_completed?: number;
    },
    justCompleted?: boolean
  ) => void;
  onDelete: (setId: number) => void;
  canDelete: boolean;
}

const SetRow: React.FC<SetRowProps> = ({
  set,
  prevHintText,
  prevRepsHintText,
  isWeightAutoFilled,
  isRepsAutoFilled,
  onFieldChange,
  onUpdate,
  onDelete,
  canDelete,
}) => {
  const [weightStr, setWeightStr] = useState(
    set.weight !== null && set.weight !== undefined ? String(set.weight) : ''
  );
  const [repsStr, setRepsStr] = useState(
    set.reps !== null && set.reps !== undefined ? String(set.reps) : ''
  );
  const [weightPlaceholder, setWeightPlaceholder] = useState(prevHintText || 'kg');
  const [repsPlaceholder, setRepsPlaceholder] = useState(
    prevRepsHintText || 'reps'
  );

  const weightFocusedRef = useRef(false);
  const repsFocusedRef = useRef(false);
  const savedWeightBeforeClearRef = useRef<string | null>(null);
  const savedRepsBeforeClearRef = useRef<string | null>(null);

  useEffect(() => {
    if (!weightFocusedRef.current) {
      setWeightStr(
        set.weight !== null && set.weight !== undefined ? String(set.weight) : ''
      );
      setWeightPlaceholder(prevHintText || 'kg');
    }
  }, [set.id, set.weight, prevHintText]);

  useEffect(() => {
    if (!repsFocusedRef.current) {
      setRepsStr(
        set.reps !== null && set.reps !== undefined ? String(set.reps) : ''
      );
      setRepsPlaceholder(prevRepsHintText || 'reps');
    }
  }, [set.id, set.reps, prevRepsHintText]);

  const parseNum = (txt: string): number | null => {
    const normalized = txt.replace(',', '.').trim();
    if (!normalized) return null;
    const val = Number(normalized);
    return Number.isFinite(val) && val >= 0 ? val : null;
  };

  const handleWeightFocus = () => {
    weightFocusedRef.current = true;
    if (isWeightAutoFilled && weightStr.trim() !== '') {
      savedWeightBeforeClearRef.current = weightStr;
      setWeightPlaceholder(weightStr);
      setWeightStr('');
    } else {
      savedWeightBeforeClearRef.current = null;
    }
  };

  const handleWeightBlur = () => {
    weightFocusedRef.current = false;
    if (weightStr.trim() === '' && savedWeightBeforeClearRef.current !== null) {
      setWeightStr(savedWeightBeforeClearRef.current);
      setWeightPlaceholder(prevHintText || 'kg');
    }
    savedWeightBeforeClearRef.current = null;
  };

  const handleWeightChange = (txt: string) => {
    savedWeightBeforeClearRef.current = null;
    setWeightStr(txt);
    onFieldChange(set.id, 'weight', parseNum(txt));
  };

  const handleRepsFocus = () => {
    repsFocusedRef.current = true;
    if (isRepsAutoFilled && repsStr.trim() !== '') {
      savedRepsBeforeClearRef.current = repsStr;
      setRepsPlaceholder(repsStr);
      setRepsStr('');
    } else {
      savedRepsBeforeClearRef.current = null;
    }
  };

  const handleRepsBlur = () => {
    repsFocusedRef.current = false;
    if (repsStr.trim() === '' && savedRepsBeforeClearRef.current !== null) {
      setRepsStr(savedRepsBeforeClearRef.current);
      setRepsPlaceholder(prevRepsHintText || 'reps');
    }
    savedRepsBeforeClearRef.current = null;
  };

  const handleRepsChange = (txt: string) => {
    savedRepsBeforeClearRef.current = null;
    setRepsStr(txt);
    const parsed = parseNum(txt);
    onFieldChange(set.id, 'reps', parsed !== null ? Math.round(parsed) : null);
  };

  const toggleCompleted = () => {
    const next = set.is_completed === 1 ? 0 : 1;
    const finalWeightStr =
      weightStr.trim() !== ''
        ? weightStr
        : next === 1
          ? savedWeightBeforeClearRef.current ?? prevHintText
          : '';
    const finalRepsStr =
      repsStr.trim() !== ''
        ? repsStr
        : next === 1
          ? savedRepsBeforeClearRef.current ?? prevRepsHintText
          : '';

    if (next === 1) {
      if (weightStr.trim() === '' && finalWeightStr !== '') {
        setWeightStr(finalWeightStr);
      }
      if (repsStr.trim() === '' && finalRepsStr !== '') {
        setRepsStr(finalRepsStr);
      }
      savedWeightBeforeClearRef.current = null;
      savedRepsBeforeClearRef.current = null;
    }

    const parsedW = parseNum(finalWeightStr);
    const parsedR = parseNum(finalRepsStr);

    onUpdate(
      set.id,
      {
        weight: parsedW,
        reps: parsedR !== null ? Math.round(parsedR) : null,
        is_completed: next,
      },
      next === 1
    );
  };

  const completed = set.is_completed === 1;

  return (
    <View style={[styles.setRow, completed && styles.setRowCompleted]}>
      <Text style={styles.setNum}>{set.set_number}</Text>

      <TextInput
        style={[
          styles.numInput,
          isWeightAutoFilled && !completed && styles.numInputAutoFilled,
          completed && styles.numInputCompleted,
        ]}
        value={weightStr}
        onFocus={handleWeightFocus}
        onBlur={handleWeightBlur}
        onChangeText={handleWeightChange}
        keyboardType="decimal-pad"
        placeholder={weightPlaceholder}
        placeholderTextColor={COLORS.textMuted}
      />

      <TextInput
        style={[
          styles.numInput,
          isRepsAutoFilled && !completed && styles.numInputAutoFilled,
          completed && styles.numInputCompleted,
        ]}
        value={repsStr}
        onFocus={handleRepsFocus}
        onBlur={handleRepsBlur}
        onChangeText={handleRepsChange}
        keyboardType="number-pad"
        placeholder={repsPlaceholder}
        placeholderTextColor={COLORS.textMuted}
      />

      <RirSelector
        value={set.rir_level}
        onChange={(rir) => onUpdate(set.id, { rir_level: rir })}
      />

      <TouchableOpacity
        style={[styles.checkBtn, completed && styles.checkBtnDone]}
        onPress={toggleCompleted}
        activeOpacity={0.75}
      >
        <Ionicons
          name="checkmark"
          size={18}
          color={completed ? '#FFFFFF' : COLORS.textSecondary}
        />
      </TouchableOpacity>

      {canDelete ? (
        <TouchableOpacity
          style={styles.removeSetBtn}
          onPress={() => onDelete(set.id)}
        >
          <Ionicons name="close" size={14} color={COLORS.textMuted} />
        </TouchableOpacity>
      ) : (
        <View style={styles.removeSetSpacer} />
      )}
    </View>
  );
};

export const ActiveWorkoutScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteProps>();
  const { sessionId } = route.params;

  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [addExModalOpen, setAddExModalOpen] = useState(false);
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [exSearch, setExSearch] = useState('');

  // Quick rest duration editor modal for an exercise inside the workout
  const [restModalEx, setRestModalEx] = useState<{
    exerciseId: number;
    name: string;
    seconds: number;
  } | null>(null);

  // Tracks `${setId}:weight` or `${setId}:reps` that were cascaded or prefilled automatically
  const autoFilledKeysRef = useRef<Set<string>>(new Set());
  const seededTargetSessionRef = useRef<number | null>(null);

  const loadDetail = useCallback(() => {
    const data = getSessionDetail(sessionId);
    if (data && seededTargetSessionRef.current !== data.session.id) {
      seededTargetSessionRef.current = data.session.id;
      for (const ex of data.exercises) {
        const highReps = getTargetHighReps(ex.target_reps_min, ex.target_reps_max);
        if (highReps !== null) {
          for (const s of ex.sets) {
            if (s.is_completed === 0 && s.reps === highReps) {
              autoFilledKeysRef.current.add(`${s.id}:reps`);
            }
          }
        }
      }
    }
    setDetail(data);
  }, [sessionId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const isLive = detail?.session.is_live === 1;

  useEffect(() => {
    if (!isLive || !detail?.session.started_at) return;
    const startMs = new Date(detail.session.started_at).getTime();
    const update = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [isLive, detail?.session.started_at]);

  useEffect(() => {
    if (!detail) return;
    navigation.setOptions({
      title: detail.session.name,
      headerRight: () => (
        <TouchableOpacity
          style={styles.headerSaveBtn}
          onPress={handleFinish}
          activeOpacity={0.8}
        >
          <Text style={styles.headerSaveText}>Finish</Text>
        </TouchableOpacity>
      ),
    });
  });

  const handleSetFieldChange = (
    setId: number,
    field: 'weight' | 'reps',
    value: number | null
  ) => {
    const editedKey = `${setId}:${field}`;
    autoFilledKeysRef.current.delete(editedKey);

    updateSet(setId, { [field]: value });

    if (value !== null && detail) {
      for (const ex of detail.exercises) {
        const idx = ex.sets.findIndex((s) => s.id === setId);
        if (idx === -1) continue;

        for (let j = idx + 1; j < ex.sets.length; j++) {
          const targetSet = ex.sets[j];
          if (targetSet.is_completed === 1) continue;

          const targetKey = `${targetSet.id}:${field}`;
          const currentVal = targetSet[field];
          if (
            currentVal === null ||
            currentVal === undefined ||
            autoFilledKeysRef.current.has(targetKey)
          ) {
            updateSet(targetSet.id, { [field]: value });
            autoFilledKeysRef.current.add(targetKey);
          }
        }
        break;
      }
    }

    loadDetail();
  };

  const handleUpdateSet = (
    setId: number,
    fields: {
      weight?: number | null;
      reps?: number | null;
      rir_level?: RirLevel | null;
      is_completed?: number;
    },
    justCompleted = false,
    exerciseName?: string,
    defaultRestSeconds = 120
  ) => {
    if (fields.is_completed === 1) {
      autoFilledKeysRef.current.delete(`${setId}:weight`);
      autoFilledKeysRef.current.delete(`${setId}:reps`);
    }
    updateSet(setId, fields);

    if (
      justCompleted &&
      fields.weight !== null &&
      fields.weight !== undefined &&
      detail
    ) {
      for (const ex of detail.exercises) {
        const idx = ex.sets.findIndex((s) => s.id === setId);
        if (idx === -1) continue;

        for (let j = idx + 1; j < ex.sets.length; j++) {
          const targetSet = ex.sets[j];
          if (targetSet.is_completed === 1) continue;
          if (targetSet.weight !== null && targetSet.weight !== undefined) continue;

          const targetPrev = ex.previousSets.find(
            (p) => p.set_number === targetSet.set_number
          );
          const hasDistinctPrevWeight =
            targetPrev?.weight !== null &&
            targetPrev?.weight !== undefined &&
            targetPrev.weight !== fields.weight;
          if (hasDistinctPrevWeight) continue;

          updateSet(targetSet.id, { weight: fields.weight });
          autoFilledKeysRef.current.add(`${targetSet.id}:weight`);
        }
        break;
      }
    }

    if (justCompleted) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (isLive) {
        void startRestTimer(defaultRestSeconds, exerciseName ?? null);
      }
    }
    loadDetail();
  };

  const handleAddSet = (sessionExerciseId: number) => {
    const newSetId = addSetToSessionExercise(sessionExerciseId);
    autoFilledKeysRef.current.add(`${newSetId}:weight`);
    autoFilledKeysRef.current.add(`${newSetId}:reps`);
    loadDetail();
  };

  const handleDeleteSet = (
    setId: number,
    setNumber: number,
    exerciseName: string
  ) => {
    Alert.alert(
      'Delete Set',
      `Delete Set ${setNumber} from ${exerciseName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            autoFilledKeysRef.current.delete(`${setId}:weight`);
            autoFilledKeysRef.current.delete(`${setId}:reps`);
            deleteSet(setId);
            loadDetail();
          },
        },
      ]
    );
  };

  const handleAddExercise = (exId: number) => {
    const seId = addExerciseToSession(sessionId, exId, 3);
    const updated = getSessionDetail(sessionId);
    const addedEx = updated?.exercises.find((e) => e.id === seId);
    if (addedEx) {
      const highReps = getTargetHighReps(
        addedEx.target_reps_min,
        addedEx.target_reps_max
      );
      if (highReps !== null) {
        for (const s of addedEx.sets) {
          if (s.is_completed === 0 && s.reps === highReps) {
            autoFilledKeysRef.current.add(`${s.id}:reps`);
          }
        }
      }
    }
    setAddExModalOpen(false);
    setExSearch('');
    setDetail(updated);
  };

  const handleRemoveExercise = (sessionExerciseId: number, exName: string) => {
    Alert.alert(
      'Remove Exercise',
      `Remove "${exName}" from this workout?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            removeExerciseFromSession(sessionExerciseId);
            loadDetail();
          },
        },
      ]
    );
  };

  const handleApplySuggestion = (
    exercise: SessionExerciseDetail,
    suggestion: ProgressionSuggestion
  ) => {
    let appliedAny = false;
    for (const s of exercise.sets) {
      if (s.is_completed === 1) continue;
      updateSet(s.id, {
        weight: suggestion.weight,
        reps: suggestion.reps,
      });
      autoFilledKeysRef.current.add(`${s.id}:weight`);
      autoFilledKeysRef.current.add(`${s.id}:reps`);
      appliedAny = true;
    }
    if (appliedAny) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      loadDetail();
    }
  };

  const handleFinish = () => {
    finishSession(sessionId);
    if (isLive) {
      void stopRestTimer();
    }
    navigation.goBack();
  };

  const handleDiscard = () => {
    Alert.alert(
      'Delete Workout',
      'Delete this workout log completely?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            if (isLive) {
              void stopRestTimer();
            }
            deleteSession(sessionId);
            navigation.goBack();
          },
        },
      ]
    );
  };

  if (!detail) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  const totalSets = detail.exercises.reduce((acc, e) => acc + e.sets.length, 0);
  const completedSets = detail.exercises.reduce(
    (acc, e) => acc + e.sets.filter((s) => s.is_completed === 1).length,
    0
  );

  const filteredExercises = allExercises.filter(
    (e) =>
      e.name.toLowerCase().includes(exSearch.toLowerCase()) ||
      e.muscle_group.toLowerCase().includes(exSearch.toLowerCase())
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.topBanner}>
        <TouchableOpacity
          style={styles.datePill}
          onPress={() => setDateModalOpen(true)}
        >
          <Ionicons name="calendar-outline" size={14} color={COLORS.primary} />
          <Text style={styles.datePillText}>
            {formatDisplayDate(detail.session.date)}
          </Text>
        </TouchableOpacity>

        <View style={styles.metaPills}>
          {isLive ? (
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>
                LIVE • {formatElapsedTime(elapsedSec)}
              </Text>
            </View>
          ) : (
            <View style={styles.pastBadge}>
              <Text style={styles.pastBadgeText}>Date Log</Text>
            </View>
          )}
          <Text style={styles.progressText}>
            {completedSets}/{totalSets} sets
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.sessionNameRow}>
          <TextInput
            style={styles.sessionNameInput}
            value={detail.session.name}
            onChangeText={(txt) => {
              setDetail((prev) =>
                prev ? { ...prev, session: { ...prev.session, name: txt } } : prev
              );
            }}
            onEndEditing={(e) =>
              updateSessionMeta(sessionId, { name: e.nativeEvent.text })
            }
            placeholder="Workout name"
            placeholderTextColor={COLORS.textMuted}
          />
          {isLive && (
            <TouchableOpacity
              style={styles.manualTimerBtn}
              onPress={() => {
                void startRestTimer(120, null);
              }}
            >
              <Ionicons name="timer-outline" size={16} color={COLORS.primary} />
              <Text style={styles.manualTimerText}>2:00</Text>
            </TouchableOpacity>
          )}
        </View>

        {detail.exercises.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              No exercises in this workout yet. Tap below to add exercises.
            </Text>
          </View>
        ) : (
          detail.exercises.map((ex, exIndex) => {
            const restSec = ex.default_rest_seconds || 120;
            const targetLabel = formatTargetReps(
              ex.target_reps_min,
              ex.target_reps_max
            );
            const suggestion = calculateProgressionSuggestion(
              ex.previousSets,
              ex.target_reps_min,
              ex.target_reps_max
            );
            const suggestionMeta = suggestion
              ? SUGGESTION_STYLE_MAP[suggestion.action]
              : null;
            return (
              <View key={ex.id} style={styles.exerciseCard}>
                <View style={styles.exHeader}>
                  <View style={styles.exTitleWrap}>
                    <Text style={styles.exOrder}>#{exIndex + 1}</Text>
                    <View style={styles.exNameBlock}>
                      <Text style={styles.exName}>{ex.exercise_name}</Text>
                      <View style={styles.exSubRow}>
                        <Text style={styles.exMuscle}>{ex.muscle_group}</Text>
                        {targetLabel ? (
                          <View style={styles.targetPill}>
                            <Text style={styles.targetPillText}>
                              Target: {targetLabel}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  </View>

                  <View style={styles.exActions}>
                    <TouchableOpacity
                      style={styles.restBadgeBtn}
                      onPress={() =>
                        setRestModalEx({
                          exerciseId: ex.exercise_id,
                          name: ex.exercise_name,
                          seconds: restSec,
                        })
                      }
                    >
                      <Ionicons
                        name="timer-outline"
                        size={12}
                        color={COLORS.primary}
                      />
                      <Text style={styles.restBadgeText}>
                        {formatRestTime(restSec)}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.exActionBtn,
                        exIndex === 0 && styles.disabledBtn,
                      ]}
                      disabled={exIndex === 0}
                      onPress={() => {
                        moveSessionExercise(sessionId, ex.id, 'up');
                        loadDetail();
                      }}
                    >
                      <Ionicons
                        name="chevron-up"
                        size={15}
                        color={COLORS.textSecondary}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.exActionBtn,
                        exIndex === detail.exercises.length - 1 &&
                          styles.disabledBtn,
                      ]}
                      disabled={exIndex === detail.exercises.length - 1}
                      onPress={() => {
                        moveSessionExercise(sessionId, ex.id, 'down');
                        loadDetail();
                      }}
                    >
                      <Ionicons
                        name="chevron-down"
                        size={15}
                        color={COLORS.textSecondary}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.exActionBtn}
                      onPress={() =>
                        handleRemoveExercise(ex.id, ex.exercise_name)
                      }
                    >
                      <Ionicons
                        name="trash-outline"
                        size={15}
                        color={COLORS.danger}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {ex.previousSets.length > 0 && (
                  <Text style={styles.prevSummary}>
                    Previous:{' '}
                    {ex.previousSets
                      .map(
                        (ps) =>
                          `${ps.weight !== null ? formatWeight(ps.weight) : '-'}kg×${
                            ps.reps ?? '-'
                          }`
                      )
                      .join('  •  ')}
                  </Text>
                )}

                {suggestion && suggestionMeta && (
                  <TouchableOpacity
                    style={[
                      styles.suggestionBanner,
                      {
                        backgroundColor: suggestionMeta.bg,
                        borderColor: suggestionMeta.color,
                      },
                    ]}
                    onPress={() => handleApplySuggestion(ex, suggestion)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={suggestionMeta.icon}
                      size={16}
                      color={suggestionMeta.color}
                    />
                    <View style={styles.suggestionTextWrap}>
                      <Text style={styles.suggestionTitle}>
                        Suggested: {formatWeight(suggestion.weight)} kg ×{' '}
                        {suggestion.reps}
                        {suggestion.deltaWeight > 0
                          ? ` (+${formatWeight(suggestion.deltaWeight)} kg)`
                          : ''}
                      </Text>
                      <Text style={styles.suggestionReason} numberOfLines={1}>
                        {suggestion.reason}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.applyPill,
                        { backgroundColor: suggestionMeta.color },
                      ]}
                    >
                      <Text style={styles.applyPillText}>Apply</Text>
                    </View>
                  </TouchableOpacity>
                )}

                <View style={styles.tableHeader}>
                  <Text style={[styles.colHeader, styles.colSet]}>SET</Text>
                  <Text style={[styles.colHeader, styles.colInput]}>KG</Text>
                  <Text style={[styles.colHeader, styles.colInput]}>REPS</Text>
                  <Text style={[styles.colHeader, styles.colRir]}>RIR</Text>
                  <Text style={[styles.colHeader, styles.colCheck]}>✓</Text>
                  <View style={styles.removeSetSpacer} />
                </View>

                <View style={styles.setsList}>
                  {ex.sets.map((s) => {
                    const prevMatch = ex.previousSets.find(
                      (p) => p.set_number === s.set_number
                    );
                    const prevHint =
                      prevMatch?.weight !== null && prevMatch?.weight !== undefined
                        ? `${formatWeight(prevMatch.weight)}`
                        : '';
                    const prevRepsHint =
                      prevMatch?.reps !== null && prevMatch?.reps !== undefined
                        ? `${prevMatch.reps}`
                        : '';
                    return (
                      <SetRow
                        key={s.id}
                        set={s}
                        prevHintText={prevHint}
                        prevRepsHintText={prevRepsHint}
                        isWeightAutoFilled={autoFilledKeysRef.current.has(
                          `${s.id}:weight`
                        )}
                        isRepsAutoFilled={autoFilledKeysRef.current.has(
                          `${s.id}:reps`
                        )}
                        onFieldChange={handleSetFieldChange}
                        onUpdate={(setId, fields, justCompleted) =>
                          handleUpdateSet(
                            setId,
                            fields,
                            justCompleted,
                            ex.exercise_name,
                            restSec
                          )
                        }
                        onDelete={(setId) =>
                          handleDeleteSet(setId, s.set_number, ex.exercise_name)
                        }
                        canDelete={ex.sets.length > 1}
                      />
                    );
                  })}
                </View>

                <TouchableOpacity
                  style={styles.addSetBtn}
                  onPress={() => handleAddSet(ex.id)}
                  activeOpacity={0.75}
                >
                  <Ionicons name="add" size={16} color={COLORS.primary} />
                  <Text style={styles.addSetText}>Add Set</Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}

        <TouchableOpacity
          style={styles.addExerciseBtn}
          onPress={() => {
            setAllExercises(getAllExercises());
            setAddExModalOpen(true);
          }}
        >
          <Ionicons name="add-circle-outline" size={18} color={COLORS.primary} />
          <Text style={styles.addExerciseText}>Add Exercise to Workout</Text>
        </TouchableOpacity>

        <View style={styles.bottomActions}>
          <TouchableOpacity style={styles.finishBigBtn} onPress={handleFinish}>
            <Ionicons name="checkmark-done" size={18} color="#FFFFFF" />
            <Text style={styles.finishBigText}>Save & Finish Workout</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.discardBtn} onPress={handleDiscard}>
            <Text style={styles.discardText}>Delete Workout</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {isLive && <RestTimerBar />}

      <DatePickerModal
        visible={dateModalOpen}
        initialDate={detail.session.date}
        title="Change Workout Date"
        onSelect={(dateISO) => {
          updateSessionMeta(sessionId, { date: dateISO });
          loadDetail();
        }}
        onClose={() => setDateModalOpen(false)}
      />

      {/* Per-Exercise Rest Duration Modal */}
      <Modal
        visible={restModalEx !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setRestModalEx(null)}
      >
        <Pressable
          style={styles.centerModalBackdrop}
          onPress={() => setRestModalEx(null)}
        >
          <Pressable style={styles.restModalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Default Rest Time</Text>
            <Text style={styles.restModalSub}>{restModalEx?.name}</Text>

            {restModalEx && (
              <RestDurationPicker
                seconds={restModalEx.seconds}
                onChange={(sec) =>
                  setRestModalEx((prev) =>
                    prev ? { ...prev, seconds: sec } : null
                  )
                }
              />
            )}

            <View style={styles.restModalFooter}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setRestModalEx(null)}
              >
                <Text style={styles.cancelModalText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveModalBtn}
                onPress={() => {
                  if (restModalEx) {
                    updateExerciseRestSeconds(
                      restModalEx.exerciseId,
                      restModalEx.seconds
                    );
                    loadDetail();
                  }
                  setRestModalEx(null);
                }}
              >
                <Text style={styles.saveModalText}>Save</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={addExModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAddExModalOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setAddExModalOpen(false)}
        >
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <Text style={styles.modalTitle}>Add Exercise</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Search..."
              placeholderTextColor={COLORS.textMuted}
              value={exSearch}
              onChangeText={setExSearch}
            />
            <FlatList
              data={filteredExercises}
              keyExtractor={(item) => String(item.id)}
              style={{ maxHeight: 380 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.pickerRow}
                  onPress={() => handleAddExercise(item.id)}
                >
                  <View>
                    <Text style={styles.pickerName}>{item.name}</Text>
                    <Text style={styles.pickerMuscle}>{item.muscle_group}</Text>
                  </View>
                  <Ionicons name="add-circle" size={22} color={COLORS.primary} />
                </TouchableOpacity>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  loadingText: {
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 40,
  },
  headerSaveBtn: {
    backgroundColor: COLORS.success,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  headerSaveText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  topBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  datePillText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  metaPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.success,
  },
  liveText: {
    color: COLORS.success,
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  pastBadge: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  pastBadgeText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  progressText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 40,
    gap: 14,
  },
  sessionNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sessionNameInput: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  manualTimerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 10,
  },
  manualTimerText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  emptyBox: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontSize: 13,
  },
  exerciseCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 8,
  },
  exHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  exTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    flexShrink: 1,
  },
  exOrder: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  exNameBlock: {
    flex: 1,
  },
  exName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  exMuscle: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  exSubRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  targetPill: {
    backgroundColor: COLORS.successSoft,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  targetPillText: {
    color: COLORS.success,
    fontSize: 10,
    fontWeight: '800',
  },
  exActions: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  restBadgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 8,
  },
  restBadgeText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  exActionBtn: {
    backgroundColor: COLORS.surface,
    padding: 6,
    borderRadius: 8,
  },
  disabledBtn: {
    opacity: 0.3,
  },
  prevSummary: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  suggestionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  suggestionTextWrap: {
    flex: 1,
    flexShrink: 1,
  },
  suggestionTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
  },
  suggestionReason: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 1,
  },
  applyPill: {
    flexShrink: 0,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  applyPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 2,
    marginTop: 2,
  },
  colHeader: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    textAlign: 'center',
  },
  colSet: {
    width: 24,
  },
  colInput: {
    flex: 1,
  },
  colRir: {
    width: 62,
  },
  colCheck: {
    width: 36,
  },
  setsList: {
    gap: 7,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 3,
    borderRadius: 8,
  },
  setRowCompleted: {
    backgroundColor: 'rgba(34, 197, 94, 0.08)',
  },
  setNum: {
    width: 24,
    textAlign: 'center',
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
  },
  numInput: {
    flex: 1,
    height: 36,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    color: COLORS.text,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
  },
  numInputAutoFilled: {
    color: COLORS.textSecondary,
    borderStyle: 'dashed',
  },
  numInputCompleted: {
    borderColor: 'rgba(34, 197, 94, 0.45)',
    borderStyle: 'solid',
  },
  checkBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnDone: {
    backgroundColor: COLORS.success,
    borderColor: COLORS.success,
  },
  removeSetBtn: {
    width: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeSetSpacer: {
    width: 20,
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    paddingVertical: 8,
    marginTop: 2,
  },
  addSetText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  addExerciseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  addExerciseText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  bottomActions: {
    gap: 10,
    marginTop: 6,
  },
  finishBigBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.success,
    borderRadius: 12,
    paddingVertical: 14,
  },
  finishBigText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  discardBtn: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  discardText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '700',
  },
  centerModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  restModalCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 12,
  },
  restModalSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: -6,
  },
  restModalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  cancelModalBtn: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  cancelModalText: {
    color: COLORS.textSecondary,
    fontWeight: '700',
  },
  saveModalBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  saveModalText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  searchInput: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
    marginTop: 8,
    marginBottom: 10,
  },
  pickerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  pickerName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '600',
  },
  pickerMuscle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
});
