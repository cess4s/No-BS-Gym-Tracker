import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
} from '../types/models';
import {
  getAllExercises,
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
  const [selectedExId, setSelectedExId] = useState<number | null>(null);
  const [stats, setStats] = useState<ExerciseStatsSummary | null>(null);
  const [metric, setMetric] = useState<MetricType>('maxWeight');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busyBackup, setBusyBackup] = useState(false);

  const loadAll = useCallback(() => {
    setOverall(getOverallStats());
    const list = getAllExercises();
    setExercises(list);

    const paramId = route.params?.selectedExerciseId;
    const targetId =
      paramId && list.some((e) => e.id === paramId)
        ? paramId
        : selectedExId && list.some((e) => e.id === selectedExId)
          ? selectedExId
          : list[0]?.id ?? null;

    setSelectedExId(targetId);
    setStats(targetId ? getExerciseStats(targetId) : null);
  }, [route.params?.selectedExerciseId, selectedExId]);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  useEffect(() => {
    if (route.params?.selectedExerciseId) {
      setSelectedExId(route.params.selectedExerciseId);
      setStats(getExerciseStats(route.params.selectedExerciseId));
    }
  }, [route.params?.selectedExerciseId]);

  const handleSelectExercise = (id: number) => {
    setSelectedExId(id);
    setStats(getExerciseStats(id));
    setPickerOpen(false);
  };

  const handleExport = async () => {
    try {
      setBusyBackup(true);
      const res = await exportBackupToJson();
      Alert.alert(
        'Yedek Hazır',
        `${res.counts.exercises} egzersiz, ${res.counts.templates} workout şablonu, ${res.counts.sessions} antrenman ve ${res.counts.sets} set dışa aktarıldı.`
      );
    } catch (err) {
      Alert.alert(
        'Dışa Aktarma Hatası',
        err instanceof Error ? err.message : 'Bilinmeyen bir hata oluştu.'
      );
    } finally {
      setBusyBackup(false);
    }
  };

  const handleImport = () => {
    Alert.alert(
      'Yedekten Geri Yükle',
      'Seçeceğin JSON yedeği mevcut tüm verilerinin yerine yazılacak. Devam etmek istiyor musun?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Dosya Seç ve Yükle',
          style: 'destructive',
          onPress: async () => {
            try {
              setBusyBackup(true);
              const res = await pickAndImportBackupFromJson();
              if (!res.cancelled && res.counts) {
                loadAll();
                Alert.alert(
                  'Geri Yükleme Başarılı',
                  `${res.counts.exercises} egzersiz, ${res.counts.templates} şablon, ${res.counts.sessions} antrenman yüklendi.`
                );
              }
            } catch (err) {
              Alert.alert(
                'İçe Aktarma Hatası',
                err instanceof Error
                  ? err.message
                  : 'Yedek dosyası okunamadı.'
              );
            } finally {
              setBusyBackup(false);
            }
          },
        },
      ]
    );
  };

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
        <Text style={styles.screenTitle}>İstatistikler & Yedek</Text>

        {/* Overall KPI grid */}
        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{overall.totalWorkouts}</Text>
            <Text style={styles.kpiLbl}>Toplam Antrenman</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{overall.workoutsLast7Days}</Text>
            <Text style={styles.kpiLbl}>Son 7 Gün</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{overall.totalCompletedSets}</Text>
            <Text style={styles.kpiLbl}>Tamamlanan Set</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{formatVolume(overall.totalVolume)}</Text>
            <Text style={styles.kpiLbl}>Toplam Hacim</Text>
          </View>
        </View>

        {/* Exercise Selector */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Egzersiz Analizi</Text>
          <TouchableOpacity
            style={styles.selectorBtn}
            onPress={() => setPickerOpen(true)}
          >
            <View>
              <Text style={styles.selectorName}>
                {stats?.exercise.name ?? 'Egzersiz seç'}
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
                  <Text style={styles.prLbl}>En Yüksek Ağırlık</Text>
                </View>
                <View style={styles.prBox}>
                  <Text style={styles.prVal}>
                    {formatWeight(stats.best1RM)} kg
                  </Text>
                  <Text style={styles.prLbl}>Tahmini 1RM</Text>
                </View>
                <View style={styles.prBox}>
                  <Text style={styles.prVal}>
                    {formatVolume(stats.bestSessionVolume)}
                  </Text>
                  <Text style={styles.prLbl}>En İyi Hacim</Text>
                </View>
              </View>

              <View style={styles.metricTabs}>
                {(
                  [
                    { key: 'maxWeight', label: 'Maks Ağırlık' },
                    { key: 'estimated1RM', label: 'Tahmini 1RM' },
                    { key: 'totalVolume', label: 'Hacim' },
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
                  RIR Dağılımı ({totalRirCount} set)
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
                        <Text style={styles.rirPct}>%{pct}</Text>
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
            <Text style={styles.sectionTitle}>Yedekleme (JSON İçe / Dışa Aktar)</Text>
          </View>
          <Text style={styles.backupDesc}>
            Tüm egzersizlerini, workout şablonlarını ve antrenman geçmişini tek bir JSON dosyası olarak dışa aktarabilir veya başka bir telefondan geri yükleyebilirsin.
          </Text>

          <View style={styles.backupActions}>
            <TouchableOpacity
              style={[styles.exportBtn, busyBackup && styles.disabled]}
              disabled={busyBackup}
              onPress={handleExport}
            >
              <Ionicons name="share-outline" size={17} color="#FFFFFF" />
              <Text style={styles.exportText}>Dışa Aktar (JSON)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.importBtn, busyBackup && styles.disabled]}
              disabled={busyBackup}
              onPress={handleImport}
            >
              <Ionicons name="folder-open-outline" size={17} color={COLORS.text} />
              <Text style={styles.importText}>İçe Aktar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setPickerOpen(false)}
        >
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <Text style={styles.modalTitle}>Egzersiz Seç</Text>
            <FlatList
              data={exercises}
              keyExtractor={(item) => String(item.id)}
              style={{ maxHeight: 420 }}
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
