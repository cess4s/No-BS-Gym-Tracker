import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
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
import { formatTurkishDate, getTodayISO, shiftDateISO } from '../utils/date';
import { formatVolume } from '../utils/stats';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const HistoryScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const [sessions, setSessions] = useState<WorkoutSessionSummary[]>([]);
  const [dateModalOpen, setDateModalOpen] = useState(false);

  const loadData = useCallback(() => {
    setSessions(getAllSessions());
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleDelete = (item: WorkoutSessionSummary) => {
    Alert.alert(
      'Kaydı Sil',
      `"${item.name}" (${item.date}) kaydını silmek istiyor musun?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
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
        <View>
          <Text style={styles.title}>Geçmiş</Text>
          <Text style={styles.subtitle}>{sessions.length} antrenman kaydı</Text>
        </View>
        <TouchableOpacity
          style={styles.addPastBtn}
          onPress={() => setDateModalOpen(true)}
        >
          <Ionicons name="calendar-outline" size={16} color="#FFFFFF" />
          <Text style={styles.addPastText}>Geçmiş Ekle</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={sessions}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Ionicons name="time-outline" size={40} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>Henüz antrenman geçmişin yok</Text>
            <Text style={styles.emptyDesc}>
              Antrenman sekmesinden bir workout başlat veya sağ üstten geçmiş tarih için kayıt ekle.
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
                <Text style={styles.dateText}>{formatTurkishDate(item.date)}</Text>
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
                <Text style={styles.statLabel}>Egzersiz</Text>
              </View>
              <View style={styles.statChip}>
                <Text style={styles.statValue}>
                  {item.completed_sets}/{item.total_sets}
                </Text>
                <Text style={styles.statLabel}>Tamamlanan Set</Text>
              </View>
              <View style={styles.statChip}>
                <Text style={styles.statValue}>
                  {formatVolume(item.total_volume)}
                </Text>
                <Text style={styles.statLabel}>Toplam Hacim</Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />

      <DatePickerModal
        visible={dateModalOpen}
        initialDate={shiftDateISO(getTodayISO(), -1)}
        title="Geçmiş Tarih Seç"
        onSelect={(dateISO) => {
          const id = startEmptySession('Antrenman', dateISO, false);
          navigation.navigate('ActiveWorkout', { sessionId: id });
        }}
        onClose={() => setDateModalOpen(false)}
      />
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
    marginTop: 12,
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
});
