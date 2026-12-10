import React, { useCallback, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RIR_MAP } from '../theme/colors';
import { SessionDetail } from '../types/models';
import { deleteSession, getSessionDetail } from '../db/repositories';
import { RootStackParamList } from '../navigation/types';
import { formatTurkishDate } from '../utils/date';
import { formatVolume, formatWeight } from '../utils/stats';

type RouteProps = RouteProp<RootStackParamList, 'SessionDetail'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const SessionDetailScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteProps>();
  const { sessionId } = route.params;

  const [detail, setDetail] = useState<SessionDetail | null>(null);

  const loadData = useCallback(() => {
    setDetail(getSessionDetail(sessionId));
  }, [sessionId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleDelete = () => {
    Alert.alert(
      'Antrenmanı Sil',
      'Bu antrenman kaydını silmek istediğine emin misin?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => {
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
        <Text style={styles.emptyText}>Antrenman kaydı bulunamadı.</Text>
      </View>
    );
  }

  let totalVolume = 0;
  let completedSets = 0;
  for (const ex of detail.exercises) {
    for (const s of ex.sets) {
      if (s.is_completed === 1) {
        completedSets += 1;
        if (s.weight && s.reps) {
          totalVolume += s.weight * s.reps;
        }
      }
    }
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.summaryCard}>
          <Text style={styles.dateText}>
            {formatTurkishDate(detail.session.date)}
          </Text>
          <Text style={styles.sessionTitle}>{detail.session.name}</Text>

          <View style={styles.kpiRow}>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiVal}>{detail.exercises.length}</Text>
              <Text style={styles.kpiLbl}>Egzersiz</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiVal}>{completedSets}</Text>
              <Text style={styles.kpiLbl}>Tamamlanan Set</Text>
            </View>
            <View style={styles.kpiBox}>
              <Text style={styles.kpiVal}>{formatVolume(totalVolume)}</Text>
              <Text style={styles.kpiLbl}>Hacim</Text>
            </View>
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.editBtn}
              onPress={() =>
                navigation.navigate('ActiveWorkout', { sessionId })
              }
            >
              <Ionicons name="create-outline" size={16} color="#FFFFFF" />
              <Text style={styles.editBtnText}>Düzenle</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
              <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
              <Text style={styles.deleteBtnText}>Sil</Text>
            </TouchableOpacity>
          </View>
        </View>

        {detail.exercises.map((ex, idx) => (
          <View key={ex.id} style={styles.exCard}>
            <View style={styles.exHeader}>
              <Text style={styles.exOrder}>#{idx + 1}</Text>
              <View>
                <Text style={styles.exName}>{ex.exercise_name}</Text>
                <Text style={styles.exMuscle}>{ex.muscle_group}</Text>
              </View>
            </View>

            <View style={styles.setsWrap}>
              {ex.sets.map((s) => {
                const rir = s.rir_level ? RIR_MAP[s.rir_level] : null;
                return (
                  <View key={s.id} style={styles.setRow}>
                    <Text style={styles.setNum}>Set {s.set_number}</Text>
                    <Text style={styles.setData}>
                      {s.weight !== null ? `${formatWeight(s.weight)} kg` : '-'} ×{' '}
                      {s.reps !== null ? `${s.reps} tekrar` : '-'}
                    </Text>

                    {rir ? (
                      <View
                        style={[
                          styles.rirBadge,
                          { backgroundColor: rir.bg, borderColor: rir.color },
                        ]}
                      >
                        <Text style={[styles.rirText, { color: rir.color }]}>
                          {rir.shortLabel} ({rir.rirRange})
                        </Text>
                      </View>
                    ) : null}

                    <Ionicons
                      name={
                        s.is_completed === 1
                          ? 'checkmark-circle'
                          : 'ellipse-outline'
                      }
                      size={18}
                      color={
                        s.is_completed === 1 ? COLORS.success : COLORS.textMuted
                      }
                    />
                  </View>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  emptyText: {
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 40,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  summaryCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  dateText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  sessionTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  kpiBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 10,
  },
  kpiVal: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
  },
  kpiLbl: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 11,
    borderRadius: 10,
  },
  editBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.dangerSoft,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
  },
  deleteBtnText: {
    color: COLORS.danger,
    fontWeight: '700',
    fontSize: 14,
  },
  exCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  exHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  exOrder: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '800',
  },
  exName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  exMuscle: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  setsWrap: {
    gap: 8,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 8,
  },
  setNum: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    width: 42,
  },
  setData: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  rirBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  rirText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
