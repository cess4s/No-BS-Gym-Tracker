import React, { useCallback, useEffect, useState } from 'react';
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
import { Exercise, RirLevel, SessionDetail, WorkoutSet } from '../types/models';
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
  updateSessionMeta,
  updateSet,
} from '../db/repositories';
import { RootStackParamList } from '../navigation/types';
import { RirSelector } from '../components/RirSelector';
import { RestTimerBar } from '../components/RestTimerBar';
import { DatePickerModal } from '../components/DatePickerModal';
import { formatElapsedTime, formatTurkishDate } from '../utils/date';
import { formatWeight } from '../utils/stats';

type RouteProps = RouteProp<RootStackParamList, 'ActiveWorkout'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

interface SetRowProps {
  set: WorkoutSet;
  prevHintText: string;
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

  useEffect(() => {
    setWeightStr(
      set.weight !== null && set.weight !== undefined ? String(set.weight) : ''
    );
    setRepsStr(set.reps !== null && set.reps !== undefined ? String(set.reps) : '');
  }, [set.id, set.weight, set.reps]);

  const parseNum = (txt: string): number | null => {
    const normalized = txt.replace(',', '.').trim();
    if (!normalized) return null;
    const val = Number(normalized);
    return Number.isFinite(val) && val >= 0 ? val : null;
  };

  const handleWeightChange = (txt: string) => {
    setWeightStr(txt);
    onUpdate(set.id, { weight: parseNum(txt) });
  };

  const handleRepsChange = (txt: string) => {
    setRepsStr(txt);
    const parsed = parseNum(txt);
    onUpdate(set.id, { reps: parsed !== null ? Math.round(parsed) : null });
  };

  const toggleCompleted = () => {
    const next = set.is_completed === 1 ? 0 : 1;
    onUpdate(
      set.id,
      {
        weight: parseNum(weightStr),
        reps:
          parseNum(repsStr) !== null ? Math.round(parseNum(repsStr)!) : null,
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
        style={[styles.numInput, completed && styles.numInputCompleted]}
        value={weightStr}
        onChangeText={handleWeightChange}
        keyboardType="decimal-pad"
        placeholder={prevHintText || 'kg'}
        placeholderTextColor={COLORS.textMuted}
        selectTextOnFocus
      />

      <TextInput
        style={[styles.numInput, completed && styles.numInputCompleted]}
        value={repsStr}
        onChangeText={handleRepsChange}
        keyboardType="number-pad"
        placeholder="tekrar"
        placeholderTextColor={COLORS.textMuted}
        selectTextOnFocus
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
  const [restTriggerId, setRestTriggerId] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [addExModalOpen, setAddExModalOpen] = useState(false);
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [exSearch, setExSearch] = useState('');

  const loadDetail = useCallback(() => {
    const data = getSessionDetail(sessionId);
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
          <Text style={styles.headerSaveText}>Bitir</Text>
        </TouchableOpacity>
      ),
    });
  });

  const handleUpdateSet = (
    setId: number,
    fields: {
      weight?: number | null;
      reps?: number | null;
      rir_level?: RirLevel | null;
      is_completed?: number;
    },
    justCompleted = false
  ) => {
    updateSet(setId, fields);
    if (justCompleted) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (isLive) {
        setRestTriggerId(Date.now());
      }
    }
    loadDetail();
  };

  const handleAddSet = (sessionExerciseId: number) => {
    addSetToSessionExercise(sessionExerciseId);
    loadDetail();
  };

  const handleDeleteSet = (setId: number) => {
    deleteSet(setId);
    loadDetail();
  };

  const handleAddExercise = (exId: number) => {
    addExerciseToSession(sessionId, exId, 3);
    setAddExModalOpen(false);
    setExSearch('');
    loadDetail();
  };

  const handleRemoveExercise = (sessionExerciseId: number, exName: string) => {
    Alert.alert(
      'Egzersizi Kaldır',
      `"${exName}" egzersizini bu antrenmandan kaldırmak istiyor musun?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Kaldır',
          style: 'destructive',
          onPress: () => {
            removeExerciseFromSession(sessionExerciseId);
            loadDetail();
          },
        },
      ]
    );
  };

  const handleFinish = () => {
    finishSession(sessionId);
    setRestTriggerId(null);
    navigation.goBack();
  };

  const handleDiscard = () => {
    Alert.alert(
      'Antrenmanı Sil',
      'Bu antrenman kaydını tamamen silmek istiyor musun?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => {
            setRestTriggerId(null);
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
        <Text style={styles.loadingText}>Yükleniyor...</Text>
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
            {formatTurkishDate(detail.session.date)}
          </Text>
        </TouchableOpacity>

        <View style={styles.metaPills}>
          {isLive ? (
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>
                CANLI • {formatElapsedTime(elapsedSec)}
              </Text>
            </View>
          ) : (
            <View style={styles.pastBadge}>
              <Text style={styles.pastBadgeText}>Tarih Girişi</Text>
            </View>
          )}
          <Text style={styles.progressText}>
            {completedSets}/{totalSets} set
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
            placeholder="Antrenman adı"
            placeholderTextColor={COLORS.textMuted}
          />
          {isLive && (
            <TouchableOpacity
              style={styles.manualTimerBtn}
              onPress={() => setRestTriggerId(Date.now())}
            >
              <Ionicons name="timer-outline" size={16} color={COLORS.primary} />
              <Text style={styles.manualTimerText}>2:00</Text>
            </TouchableOpacity>
          )}
        </View>

        {detail.exercises.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              Bu antrenmanda henüz egzersiz yok. Aşağıdan egzersiz ekleyebilirsin.
            </Text>
          </View>
        ) : (
          detail.exercises.map((ex, exIndex) => (
            <View key={ex.id} style={styles.exerciseCard}>
              <View style={styles.exHeader}>
                <View style={styles.exTitleWrap}>
                  <Text style={styles.exOrder}>#{exIndex + 1}</Text>
                  <View style={styles.exNameBlock}>
                    <Text style={styles.exName}>{ex.exercise_name}</Text>
                    <Text style={styles.exMuscle}>{ex.muscle_group}</Text>
                  </View>
                </View>

                <View style={styles.exActions}>
                  <TouchableOpacity
                    style={[styles.exActionBtn, exIndex === 0 && styles.disabledBtn]}
                    disabled={exIndex === 0}
                    onPress={() => {
                      moveSessionExercise(sessionId, ex.id, 'up');
                      loadDetail();
                    }}
                  >
                    <Ionicons name="chevron-up" size={15} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.exActionBtn,
                      exIndex === detail.exercises.length - 1 && styles.disabledBtn,
                    ]}
                    disabled={exIndex === detail.exercises.length - 1}
                    onPress={() => {
                      moveSessionExercise(sessionId, ex.id, 'down');
                      loadDetail();
                    }}
                  >
                    <Ionicons name="chevron-down" size={15} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.exActionBtn}
                    onPress={() => handleRemoveExercise(ex.id, ex.exercise_name)}
                  >
                    <Ionicons name="trash-outline" size={15} color={COLORS.danger} />
                  </TouchableOpacity>
                </View>
              </View>

              {ex.previousSets.length > 0 && (
                <Text style={styles.prevSummary}>
                  Önceki:{' '}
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

              <View style={styles.tableHeader}>
                <Text style={[styles.colHeader, styles.colSet]}>SET</Text>
                <Text style={[styles.colHeader, styles.colInput]}>KG</Text>
                <Text style={[styles.colHeader, styles.colInput]}>TEKRAR</Text>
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
                  return (
                    <SetRow
                      key={s.id}
                      set={s}
                      prevHintText={prevHint}
                      onUpdate={handleUpdateSet}
                      onDelete={handleDeleteSet}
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
                <Text style={styles.addSetText}>Set Ekle</Text>
              </TouchableOpacity>
            </View>
          ))
        )}

        <TouchableOpacity
          style={styles.addExerciseBtn}
          onPress={() => {
            setAllExercises(getAllExercises());
            setAddExModalOpen(true);
          }}
        >
          <Ionicons name="add-circle-outline" size={18} color={COLORS.primary} />
          <Text style={styles.addExerciseText}>Antrenmana Egzersiz Ekle</Text>
        </TouchableOpacity>

        <View style={styles.bottomActions}>
          <TouchableOpacity style={styles.finishBigBtn} onPress={handleFinish}>
            <Ionicons name="checkmark-done" size={18} color="#FFFFFF" />
            <Text style={styles.finishBigText}>Antrenmanı Kaydet ve Bitir</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.discardBtn} onPress={handleDiscard}>
            <Text style={styles.discardText}>Antrenmanı Sil</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {isLive && (
        <RestTimerBar
          triggerId={restTriggerId}
          defaultSeconds={120}
          onDismiss={() => setRestTriggerId(null)}
        />
      )}

      <DatePickerModal
        visible={dateModalOpen}
        initialDate={detail.session.date}
        title="Antrenman Tarihini Değiştir"
        onSelect={(dateISO) => {
          updateSessionMeta(sessionId, { date: dateISO });
          loadDetail();
        }}
        onClose={() => setDateModalOpen(false)}
      />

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
            <Text style={styles.modalTitle}>Egzersiz Ekle</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Ara..."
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
  },
  exTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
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
  exActions: {
    flexDirection: 'row',
    gap: 4,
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
  numInputCompleted: {
    borderColor: 'rgba(34, 197, 94, 0.45)',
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
    marginBottom: 12,
  },
  searchInput: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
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
