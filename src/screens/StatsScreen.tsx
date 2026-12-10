import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { RouteProp, useFocusEffect, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RIR_OPTIONS } from '../theme/colors';
import {
  Exercise,
  ExerciseStatsSummary,
  OverallStats,
  TemplateWithExercises,
} from '../types/models';
import {
  getAllExercises,
  getAllTemplatesWithExercises,
  getExerciseStats,
  getOverallStats,
} from '../db/repositories';
import {
  exportBackupToJson,
  pickAndImportBackupFromJson,
} from '../db/backup';
import { LineChart } from '../components/LineChart';
import { formatShortDate } from '../utils/date';
import { formatVolume, formatWeight } from '../utils/stats';
import { MainTabParamList } from '../navigation/types';

type StatsRouteProp = RouteProp<MainTabParamList, 'StatsTab'>;
type MetricType = 'maxWeight' | 'estimated1RM' | 'totalVolume';

export const StatsScreen: React.FC = () => {
  const route = useRoute<StatsRouteProp>();
  const [overall, setOverall] = useState<OverallStats>({
    totalWorkouts: 0,
    workoutsLast7Days: 0,
    totalCompletedSets: 0,
    totalVolume: 0,
  });
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [templates, setTemplates] = useState<TemplateWithExercises[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | 'all'>(
    'all'
  );
  const [selectedExId, setSelectedExId] = useState<number | null>(null);
  const [stats, setStats] = useState<ExerciseStatsSummary | null>(null);
  const [metric, setMetric] = useState<MetricType>('maxWeight');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [busyBackup, setBusyBackup] = useState(false);

  const visibleExercises = useMemo(() => {
    if (selectedTemplateId === 'all') {
      return exercises;
    }
    const tpl = templates.find((t) => t.id === selectedTemplateId);
    if (!tpl) return exercises;

    const byId = new Map(exercises.map((e) => [e.id, e]));
    const seen = new Set<number>();
    const ordered: Exercise[] = [];
    for (const te of tpl.exercises) {
      if (seen.has(te.exercise_id)) continue;
      const found = byId.get(te.exercise_id);
      if (found) {
        seen.add(te.exercise_id);
        ordered.push(found);
      }
    }
    return ordered;
  }, [exercises, templates, selectedTemplateId]);

  const loadAll = useCallback(() => {
    setOverall(getOverallStats());
    const list = getAllExercises();
    const tplList = getAllTemplatesWithExercises();
    setExercises(list);
    setTemplates(tplList);

    const activeTplValid =
      selectedTemplateId === 'all' ||
      tplList.some((t) => t.id === selectedTemplateId);
    const effectiveTplId = activeTplValid ? selectedTemplateId : 'all';
    if (!activeTplValid) {
      setSelectedTemplateId('all');
    }

    let pool = list;
    if (effectiveTplId !== 'all') {
      const tpl = tplList.find((t) => t.id === effectiveTplId);
      if (tpl) {
        const byId = new Map(list.map((e) => [e.id, e]));
        const seen = new Set<number>();
        pool = [];
        for (const te of tpl.exercises) {
          if (seen.has(te.exercise_id)) continue;
          const found = byId.get(te.exercise_id);
          if (found) {
            seen.add(te.exercise_id);
            pool.push(found);
          }
        }
      }
    }

    const paramId = route.params?.selectedExerciseId;
    if (paramId && list.some((e) => e.id === paramId)) {
      if (!pool.some((e) => e.id === paramId)) {
        setSelectedTemplateId('all');
      }
      setSelectedExId(paramId);
      setStats(getExerciseStats(paramId));
      return;
    }

    const targetId =
      selectedExId && pool.some((e) => e.id === selectedExId)
        ? selectedExId
        : pool[0]?.id ?? list[0]?.id ?? null;

    setSelectedExId(targetId);
    setStats(targetId ? getExerciseStats(targetId) : null);
  }, [route.params?.selectedExerciseId, selectedExId, selectedTemplateId]);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  useEffect(() => {
    const paramId = route.params?.selectedExerciseId;
    if (paramId) {
      if (!visibleExercises.some((e) => e.id === paramId)) {
        setSelectedTemplateId('all');
      }
      setSelectedExId(paramId);
      setStats(getExerciseStats(paramId));
    }
  }, [route.params?.selectedExerciseId]);

  const handleSelectWorkoutFilter = (tplId: number | 'all') => {
    setSelectedTemplateId(tplId);
    if (tplId === 'all') {
      if (!selectedExId && exercises[0]) {
        setSelectedExId(exercises[0].id);
        setStats(getExerciseStats(exercises[0].id));
      }
      return;
    }

    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl) return;
    const tplExerciseIds = tpl.exercises.map((te) => te.exercise_id);
    if (selectedExId && tplExerciseIds.includes(selectedExId)) {
      return;
    }
    const firstValidId = tplExerciseIds.find((id) =>
      exercises.some((e) => e.id === id)
    );
    if (firstValidId !== undefined) {
      setSelectedExId(firstValidId);
      setStats(getExerciseStats(firstValidId));
    } else {
      setSelectedExId(null);
      setStats(null);
    }
  };

  const handleSelectExercise = (id: number) => {
    setSelectedExId(id);
    setStats(getExerciseStats(id));
    setPickerOpen(false);
    setPickerSearch('');
  };

  const handleExport = async () => {
    try {
      setBusyBackup(true);
      const res = await exportBackupToJson();
      Alert.alert(
        'Backup Ready',
        `Exported ${res.counts.exercises} exercises, ${res.counts.templates} templates, ${res.counts.sessions} workouts, and ${res.counts.sets} sets.`
      );
    } catch (err) {
      Alert.alert(
        'Export Error',
        err instanceof Error ? err.message : 'An unknown error occurred.'
      );
    } finally {
      setBusyBackup(false);
    }
  };

  const handleImport = () => {
    Alert.alert(
      'Restore from Backup',
      'The selected JSON backup will replace all your current data. Do you want to continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Choose File & Restore',
          style: 'destructive',
          onPress: async () => {
            try {
              setBusyBackup(true);
              const res = await pickAndImportBackupFromJson();
              if (!res.cancelled && res.counts) {
                loadAll();
                Alert.alert(
                  'Restore Complete',
                  `Loaded ${res.counts.exercises} exercises, ${res.counts.templates} templates, and ${res.counts.sessions} workouts.`
                );
              }
            } catch (err) {
              Alert.alert(
                'Import Error',
                err instanceof Error
                  ? err.message
                  : 'Could not read backup file.'
              );
            } finally {
              setBusyBackup(false);
            }
          },
        },
      ]
    );
  };

  const filteredModalExercises = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return visibleExercises;
    return visibleExercises.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.muscle_group.toLowerCase().includes(q)
    );
  }, [visibleExercises, pickerSearch]);

  const chartData =
    stats?.points.map((p) => ({
      label: formatShortDate(p.date),
      value:
        metric === 'maxWeight'
          ? p.maxWeight
          : metric === 'estimated1RM'
            ? p.estimated1RM
            : Math.round(p.totalVolume),
    })) ?? [];

  const totalRirCount = stats
    ? Object.values(stats.rirDistribution).reduce((a, b) => a + b, 0)
    : 0;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.screenTitle}>Stats & Backup</Text>

        {/* Overall KPI grid */}
        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{overall.totalWorkouts}</Text>
            <Text style={styles.kpiLbl}>Total Workouts</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{overall.workoutsLast7Days}</Text>
            <Text style={styles.kpiLbl}>Last 7 Days</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{overall.totalCompletedSets}</Text>
            <Text style={styles.kpiLbl}>Completed Sets</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{formatVolume(overall.totalVolume)}</Text>
            <Text style={styles.kpiLbl}>Total Volume</Text>
          </View>
        </View>

        {/* Exercise Analytics Card */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Exercise Analytics</Text>

          {templates.length > 0 && (
            <View style={styles.filterGroup}>
              <Text style={styles.filterLabel}>Filter by Workout</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    selectedTemplateId === 'all' && styles.filterChipActive,
                  ]}
                  onPress={() => handleSelectWorkoutFilter('all')}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      selectedTemplateId === 'all' && styles.filterChipTextActive,
                    ]}
                  >
                    All Exercises
                  </Text>
                </TouchableOpacity>

                {templates.map((tpl) => {
                  const active = selectedTemplateId === tpl.id;
                  return (
                    <TouchableOpacity
                      key={tpl.id}
                      style={[
                        styles.filterChip,
                        active && styles.filterChipActive,
                      ]}
                      onPress={() => handleSelectWorkoutFilter(tpl.id)}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          active && styles.filterChipTextActive,
                        ]}
                      >
                        {tpl.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {selectedTemplateId !== 'all' && visibleExercises.length > 0 && (
            <View style={styles.filterGroup}>
              <Text style={styles.filterLabel}>Workout Exercises</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {visibleExercises.map((ex) => {
                  const active = selectedExId === ex.id;
                  return (
                    <TouchableOpacity
                      key={ex.id}
                      style={[
                        styles.exQuickChip,
                        active && styles.exQuickChipActive,
                      ]}
                      onPress={() => handleSelectExercise(ex.id)}
                    >
                      <Text
                        style={[
                          styles.exQuickChipText,
                          active && styles.exQuickChipTextActive,
                        ]}
                      >
                        {ex.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          <TouchableOpacity
            style={styles.selectorBtn}
            onPress={() => setPickerOpen(true)}
          >
            <View style={styles.selectorInfo}>
              <Text style={styles.selectorName} numberOfLines={1}>
                {stats?.exercise.name ?? 'Select an exercise'}
              </Text>
              {stats ? (
                <Text style={styles.selectorMuscle}>
                  {stats.exercise.muscle_group}
                </Text>
              ) : null}
            </View>
            <Ionicons name="chevron-down" size={20} color={COLORS.primary} />
          </TouchableOpacity>

          {stats && (
            <>
              <View style={styles.prRow}>
                <View style={styles.prBox}>
                  <Text style={styles.prVal}>
                    {formatWeight(stats.prWeight)} kg
                  </Text>
                  <Text style={styles.prLbl}>Max Weight</Text>
                </View>
                <View style={styles.prBox}>
                  <Text style={styles.prVal}>
                    {formatWeight(stats.best1RM)} kg
                  </Text>
                  <Text style={styles.prLbl}>Est. 1RM</Text>
                </View>
                <View style={styles.prBox}>
                  <Text style={styles.prVal}>
                    {formatVolume(stats.bestSessionVolume)}
                  </Text>
                  <Text style={styles.prLbl}>Best Volume</Text>
                </View>
              </View>

              <View style={styles.metricTabs}>
                {(
                  [
                    { key: 'maxWeight', label: 'Max Weight' },
                    { key: 'estimated1RM', label: 'Est. 1RM' },
                    { key: 'totalVolume', label: 'Volume' },
                  ] as const
                ).map((t) => {
                  const active = metric === t.key;
                  return (
                    <TouchableOpacity
                      key={t.key}
                      style={[
                        styles.metricTab,
                        active && styles.metricTabActive,
                      ]}
                      onPress={() => setMetric(t.key)}
                    >
                      <Text
                        style={[
                          styles.metricTabText,
                          active && styles.metricTabTextActive,
                        ]}
                      >
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <LineChart data={chartData} unit="kg" />

              {/* RIR Distribution */}
              <View style={styles.rirSection}>
                <Text style={styles.rirTitle}>
                  RIR Distribution ({totalRirCount}{' '}
                  {totalRirCount === 1 ? 'set' : 'sets'})
                </Text>
                <View style={styles.rirGrid}>
                  {RIR_OPTIONS.map((opt) => {
                    const count = stats.rirDistribution[opt.key];
                    const pct =
                      totalRirCount > 0
                        ? Math.round((count / totalRirCount) * 100)
                        : 0;
                    return (
                      <View
                        key={opt.key}
                        style={[
                          styles.rirCard,
                          { borderColor: opt.color, backgroundColor: opt.bg },
                        ]}
                      >
                        <Text style={[styles.rirCount, { color: opt.color }]}>
                          {count}
                        </Text>
                        <Text style={styles.rirName}>{opt.label}</Text>
                        <Text style={styles.rirPct}>{pct}%</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </>
          )}
        </View>

        {/* Backup Import / Export Card */}
        <View style={styles.sectionCard}>
          <View style={styles.backupHeader}>
            <Ionicons name="cloud-download-outline" size={20} color={COLORS.primary} />
            <Text style={styles.sectionTitle}>Backup (JSON Import / Export)</Text>
          </View>
          <Text style={styles.backupDesc}>
            Export all your exercises, workout templates, and training history into a single JSON file or restore on another device.
          </Text>

          <View style={styles.backupActions}>
            <TouchableOpacity
              style={[styles.exportBtn, busyBackup && styles.disabled]}
              disabled={busyBackup}
              onPress={handleExport}
            >
              <Ionicons name="share-outline" size={17} color="#FFFFFF" />
              <Text style={styles.exportText}>Export (JSON)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.importBtn, busyBackup && styles.disabled]}
              disabled={busyBackup}
              onPress={handleImport}
            >
              <Ionicons name="folder-open-outline" size={17} color={COLORS.text} />
              <Text style={styles.importText}>Import</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setPickerOpen(false);
          setPickerSearch('');
        }}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => {
            setPickerOpen(false);
            setPickerSearch('');
          }}
        >
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <Text style={styles.modalTitle}>Select Exercise</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Search exercise or muscle group..."
              placeholderTextColor={COLORS.textMuted}
              value={pickerSearch}
              onChangeText={setPickerSearch}
            />
            <FlatList
              data={filteredModalExercises}
              keyExtractor={(item) => String(item.id)}
              style={{ maxHeight: 380 }}
              ListEmptyComponent={
                <Text style={styles.emptySearchText}>
                  No matching exercises found.
                </Text>
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.pickerRow}
                  onPress={() => handleSelectExercise(item.id)}
                >
                  <View>
                    <Text style={styles.pickerName}>{item.name}</Text>
                    <Text style={styles.pickerMuscle}>{item.muscle_group}</Text>
                  </View>
                  {item.id === selectedExId && (
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color={COLORS.primary}
                    />
                  )}
                </TouchableOpacity>
              )}
            />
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
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  screenTitle: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '800',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.4%',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
  },
  kpiVal: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  kpiLbl: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 12,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  filterGroup: {
    gap: 6,
  },
  filterLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chipRow: {
    gap: 8,
  },
  filterChip: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  filterChipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  exQuickChip: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  exQuickChipActive: {
    backgroundColor: COLORS.successSoft,
    borderColor: COLORS.success,
  },
  exQuickChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  exQuickChipTextActive: {
    color: COLORS.success,
    fontWeight: '700',
  },
  selectorBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
  },
  selectorInfo: {
    flex: 1,
    marginRight: 8,
  },
  selectorName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  selectorMuscle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  prRow: {
    flexDirection: 'row',
    gap: 8,
  },
  prBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 10,
  },
  prVal: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '800',
  },
  prLbl: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  metricTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 4,
    gap: 4,
  },
  metricTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  metricTabActive: {
    backgroundColor: COLORS.primary,
  },
  metricTabText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  metricTabTextActive: {
    color: '#FFFFFF',
  },
  rirSection: {
    gap: 8,
    marginTop: 4,
  },
  rirTitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  rirGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  rirCard: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  rirCount: {
    fontSize: 16,
    fontWeight: '800',
  },
  rirName: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  rirPct: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 1,
  },
  backupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backupDesc: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  backupActions: {
    flexDirection: 'row',
    gap: 10,
  },
  exportBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 10,
  },
  exportText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  importBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 12,
    borderRadius: 10,
  },
  importText: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 13,
  },
  disabled: {
    opacity: 0.6,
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
  emptySearchText: {
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 13,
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
