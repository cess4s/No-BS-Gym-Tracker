import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import { WorkoutSessionSummary } from '../types/models';
import {
  deleteSession,
  getAllSessions,
  startEmptySession,
} from '../db/repositories';
import { RootStackParamList } from '../navigation/types';
import { DatePickerModal } from '../components/DatePickerModal';
import {
  formatDisplayDate,
  getMonthYearLabel,
  getTodayISO,
  shiftDateISO,
  toISODate,
} from '../utils/date';
import { formatVolume } from '../utils/stats';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

const WEEK_DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export const HistoryScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const [sessions, setSessions] = useState<WorkoutSessionSummary[]>([]);
  const [dateModalOpen, setDateModalOpen] = useState(false);

  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [dayPickerSessions, setDayPickerSessions] = useState<{
    dateISO: string;
    items: WorkoutSessionSummary[];
  } | null>(null);

  const todayISO = getTodayISO();

  const loadData = useCallback(() => {
    setSessions(getAllSessions());
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, WorkoutSessionSummary[]>();
    for (const s of sessions) {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    }
    return map;
  }, [sessions]);

  const changeMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setViewMonth(m);
    setViewYear(y);
  };

  const jumpToCurrentMonth = () => {
    const d = new Date();
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const isViewingCurrentMonth =
    viewYear === now.getFullYear() && viewMonth === now.getMonth();

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toISODate(new Date(viewYear, viewMonth, d));
      cells.push({ day: d, iso });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null, iso: null });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthWorkoutCount = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    return sessions.filter((s) => s.date.startsWith(prefix)).length;
  }, [sessions, viewYear, viewMonth]);

  const handleDayPress = (iso: string, daySessions: WorkoutSessionSummary[]) => {
    if (daySessions.length === 1) {
      navigation.navigate('SessionDetail', { sessionId: daySessions[0].id });
    } else if (daySessions.length > 1) {
      setDayPickerSessions({ dateISO: iso, items: daySessions });
    }
  };

  const handleDelete = (item: WorkoutSessionSummary) => {
    Alert.alert(
      'Delete Log',
      `Delete "${item.name}" (${item.date})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteSession(item.id);
            loadData();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>History</Text>
          <Text style={styles.subtitle}>{sessions.length} workout logs</Text>
        </View>
        <TouchableOpacity
          style={styles.addPastBtn}
          onPress={() => setDateModalOpen(true)}
        >
          <Ionicons name="calendar-outline" size={16} color="#FFFFFF" />
          <Text style={styles.addPastText}>Log Past</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={sessions}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.calendarCard}>
            <View style={styles.calHeader}>
              <TouchableOpacity
                style={styles.calNavBtn}
                onPress={() => changeMonth(-1)}
              >
                <Ionicons name="chevron-back" size={18} color={COLORS.text} />
              </TouchableOpacity>

              <View style={styles.calTitleGroup}>
                <Text style={styles.calMonthTitle}>
                  {getMonthYearLabel(viewYear, viewMonth)}
                </Text>
                <Text style={styles.calMonthCount}>
                  {monthWorkoutCount}{' '}
                  {monthWorkoutCount === 1 ? 'workout' : 'workouts'} this month
                </Text>
              </View>

              <View style={styles.calRightNav}>
                {!isViewingCurrentMonth && (
                  <TouchableOpacity
                    style={styles.todayChip}
                    onPress={jumpToCurrentMonth}
                  >
                    <Text style={styles.todayChipText}>Today</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.calNavBtn}
                  onPress={() => changeMonth(1)}
                >
                  <Ionicons name="chevron-forward" size={18} color={COLORS.text} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.weekRow}>
              {WEEK_DAYS.map((wd) => (
                <Text key={wd} style={styles.weekDayText}>
                  {wd}
                </Text>
              ))}
            </View>

            <View style={styles.calGrid}>
              {calendarCells.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return <View key={`empty-${idx}`} style={styles.dayCellWrap} />;
                }
                const daySessions = sessionsByDate.get(cell.iso) ?? [];
                const hasWorkout = daySessions.length > 0;
                const isToday = cell.iso === todayISO;

                return (
                  <View key={cell.iso} style={styles.dayCellWrap}>
                    <TouchableOpacity
                      style={[
                        styles.dayCell,
                        hasWorkout && styles.dayCellWorkout,
                        !hasWorkout && isToday && styles.dayCellToday,
                      ]}
                      disabled={!hasWorkout}
                      onPress={() => handleDayPress(cell.iso!, daySessions)}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          hasWorkout && styles.dayTextWorkout,
                          !hasWorkout && isToday && styles.dayTextToday,
                        ]}
                      >
                        {cell.day}
                      </Text>

                      {hasWorkout && (
                        <View style={styles.dotRow}>
                          <View style={styles.workoutDot} />
                          {daySessions.length > 1 && (
                            <Text style={styles.multiCount}>
                              {daySessions.length}
                            </Text>
                          )}
                        </View>
                      )}
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>

            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={styles.legendSwatchWorkout} />
                <Text style={styles.legendText}>
                  Workout logged (tap to open)
                </Text>
              </View>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Ionicons name="time-outline" size={40} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>No workout history yet</Text>
            <Text style={styles.emptyDesc}>
              Start a workout from the Workouts tab or tap "Log Past" above.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() =>
              navigation.navigate('SessionDetail', { sessionId: item.id })
            }
            activeOpacity={0.8}
          >
            <View style={styles.cardTop}>
              <View style={styles.cardTitleWrap}>
                <Text style={styles.dateText}>
                  {formatDisplayDate(item.date)}
                </Text>
                <Text style={styles.nameText}>{item.name}</Text>
              </View>
              <TouchableOpacity
                style={styles.delBtn}
                onPress={() => handleDelete(item)}
              >
                <Ionicons name="trash-outline" size={17} color={COLORS.danger} />
              </TouchableOpacity>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statChip}>
                <Text style={styles.statValue}>{item.exercise_count}</Text>
                <Text style={styles.statLabel}>Exercises</Text>
              </View>
              <View style={styles.statChip}>
                <Text style={styles.statValue}>
                  {item.completed_sets}/{item.total_sets}
                </Text>
                <Text style={styles.statLabel}>Completed Sets</Text>
              </View>
              <View style={styles.statChip}>
                <Text style={styles.statValue}>
                  {formatVolume(item.total_volume)}
                </Text>
                <Text style={styles.statLabel}>Total Volume</Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />

      <DatePickerModal
        visible={dateModalOpen}
        initialDate={shiftDateISO(getTodayISO(), -1)}
        title="Select Past Date"
        onSelect={(dateISO) => {
          const id = startEmptySession('Workout', dateISO, false);
          navigation.navigate('ActiveWorkout', { sessionId: id });
        }}
        onClose={() => setDateModalOpen(false)}
      />

      <Modal
        visible={dayPickerSessions !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDayPickerSessions(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setDayPickerSessions(null)}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>
              {dayPickerSessions
                ? formatDisplayDate(dayPickerSessions.dateISO)
                : ''}
            </Text>
            <Text style={styles.modalSubtitle}>
              Select a workout session to view:
            </Text>

            <View style={styles.modalList}>
              {dayPickerSessions?.items.map((sess) => (
                <TouchableOpacity
                  key={sess.id}
                  style={styles.modalSessionRow}
                  onPress={() => {
                    setDayPickerSessions(null);
                    navigation.navigate('SessionDetail', {
                      sessionId: sess.id,
                    });
                  }}
                >
                  <View style={styles.modalSessionInfo}>
                    <Text style={styles.modalSessionName}>{sess.name}</Text>
                    <Text style={styles.modalSessionMeta}>
                      {sess.exercise_count} exercises • {sess.completed_sets}/
                      {sess.total_sets} sets • {formatVolume(sess.total_volume)}
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={COLORS.primary}
                  />
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setDayPickerSessions(null)}
            >
              <Text style={styles.modalCloseText}>Close</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 12,
  },
  titleWrap: {
    flex: 1,
    flexShrink: 1,
  },
  title: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  addPastBtn: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addPastText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 12,
  },
  calendarCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
    marginBottom: 4,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  calNavBtn: {
    backgroundColor: COLORS.surface,
    padding: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  calTitleGroup: {
    flex: 1,
    alignItems: 'center',
  },
  calMonthTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  calMonthCount: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 1,
  },
  calRightNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  todayChip: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  todayChipText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  weekRow: {
    flexDirection: 'row',
    marginTop: 2,
  },
  weekDayText: {
    flex: 1,
    textAlign: 'center',
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellWrap: {
    width: '14.285%',
    padding: 2,
  },
  dayCell: {
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  dayCellWorkout: {
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.success,
  },
  dayCellToday: {
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  dayText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  dayTextWorkout: {
    color: COLORS.text,
    fontWeight: '800',
  },
  dayTextToday: {
    color: COLORS.primary,
    fontWeight: '800',
  },
  dotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 1,
  },
  workoutDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.success,
  },
  multiCount: {
    color: COLORS.success,
    fontSize: 9,
    fontWeight: '800',
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendSwatchWorkout: {
    width: 10,
    height: 10,
    borderRadius: 3,
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.success,
  },
  legendText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 12,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardTitleWrap: {
    flex: 1,
  },
  dateText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  nameText: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '700',
    marginTop: 2,
  },
  delBtn: {
    backgroundColor: COLORS.surface,
    padding: 7,
    borderRadius: 8,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statChip: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  statValue: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  statLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 28,
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  emptyDesc: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 10,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  modalList: {
    gap: 8,
    marginTop: 4,
  },
  modalSessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
  },
  modalSessionInfo: {
    flex: 1,
    marginRight: 8,
  },
  modalSessionName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  modalSessionMeta: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  modalCloseBtn: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    marginTop: 4,
  },
  modalCloseText: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 13,
  },
});
