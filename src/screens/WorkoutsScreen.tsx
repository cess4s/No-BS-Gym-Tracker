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
import { TemplateWithExercises, WorkoutSession } from '../types/models';
import {
  deleteTemplate,
  getActiveLiveSession,
  getAllTemplatesWithExercises,
  startEmptySession,
  startSessionFromTemplate,
} from '../db/repositories';
import { RootStackParamList } from '../navigation/types';
import { DatePickerModal } from '../components/DatePickerModal';
import { getTodayISO, shiftDateISO } from '../utils/date';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const WorkoutsScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const [templates, setTemplates] = useState<TemplateWithExercises[]>([]);
  const [activeLive, setActiveLive] = useState<WorkoutSession | null>(null);
  const [dateModalTemplateId, setDateModalTemplateId] = useState<number | null>(null);
  const [dateModalVisible, setDateModalVisible] = useState(false);

  const loadTemplates = useCallback(() => {
    setTemplates(getAllTemplatesWithExercises());
    setActiveLive(getActiveLiveSession());
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTemplates();
    }, [loadTemplates])
  );

  const handleStartLive = (templateId: number) => {
    const sessionId = startSessionFromTemplate(templateId, getTodayISO(), true);
    navigation.navigate('ActiveWorkout', { sessionId });
  };

  const handleOpenPastDatePicker = (templateId: number | null) => {
    setDateModalTemplateId(templateId);
    setDateModalVisible(true);
  };

  const handleSelectDate = (dateISO: string) => {
    if (dateModalTemplateId !== null) {
      const sessionId = startSessionFromTemplate(dateModalTemplateId, dateISO, false);
      navigation.navigate('ActiveWorkout', { sessionId });
    } else {
      const sessionId = startEmptySession('Free Workout', dateISO, false);
      navigation.navigate('ActiveWorkout', { sessionId });
    }
  };

  const handleStartEmptyLive = () => {
    const sessionId = startEmptySession('Free Workout', getTodayISO(), true);
    navigation.navigate('ActiveWorkout', { sessionId });
  };

  const handleDeleteTemplate = (tpl: TemplateWithExercises) => {
    Alert.alert(
      'Delete Workout',
      `Delete "${tpl.name}" template? (Your past workout logs will not be deleted.)`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteTemplate(tpl.id);
            loadTemplates();
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={templates}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={styles.topRow}>
              <View style={styles.titleWrap}>
                <Text style={styles.screenTitle}>Workouts</Text>
                <Text style={styles.screenSubtitle}>
                  Pick a template, start live, or log a past date
                </Text>
              </View>
              <TouchableOpacity
                style={styles.newBtn}
                onPress={() => navigation.navigate('TemplateEditor')}
                activeOpacity={0.8}
              >
                <Ionicons name="add" size={18} color="#FFFFFF" />
                <Text style={styles.newBtnText}>New Workout</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.quickActionsRow}>
              <TouchableOpacity
                style={styles.quickBtn}
                onPress={handleStartEmptyLive}
                activeOpacity={0.8}
              >
                <Ionicons name="flash-outline" size={16} color={COLORS.primary} />
                <Text style={styles.quickBtnText}>Empty Live</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickBtn}
                onPress={() => handleOpenPastDatePicker(null)}
                activeOpacity={0.8}
              >
                <Ionicons name="calendar-outline" size={16} color={COLORS.textSecondary} />
                <Text style={styles.quickBtnSecondary}>Empty Past Log</Text>
              </TouchableOpacity>
            </View>

            {activeLive && (
              <TouchableOpacity
                style={styles.resumeBanner}
                onPress={() =>
                  navigation.navigate('ActiveWorkout', { sessionId: activeLive.id })
                }
                activeOpacity={0.85}
              >
                <View style={styles.resumeLeft}>
                  <View style={styles.liveDot} />
                  <View style={styles.resumeInfo}>
                    <Text style={styles.resumeLabel}>ACTIVE LIVE WORKOUT</Text>
                    <Text style={styles.resumeName} numberOfLines={1}>
                      {activeLive.name}
                    </Text>
                  </View>
                </View>
                <View style={styles.resumeBtn}>
                  <Text style={styles.resumeBtnText}>Resume</Text>
                  <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                </View>
              </TouchableOpacity>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Ionicons name="barbell-outline" size={40} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>No workout templates yet</Text>
            <Text style={styles.emptyDesc}>
              Tap "+ New Workout" in the top right to build an ordered workout template.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleWrap}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={styles.cardMeta}>
                  {item.exercises.length} exercises •{' '}
                  {item.exercises.reduce((sum, e) => sum + e.default_sets, 0)} sets
                </Text>
              </View>

              <View style={styles.iconActions}>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() =>
                    navigation.navigate('TemplateEditor', { templateId: item.id })
                  }
                >
                  <Ionicons name="create-outline" size={18} color={COLORS.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.iconBtn}
                  onPress={() => handleDeleteTemplate(item)}
                >
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            </View>

            {item.exercises.length > 0 && (
              <View style={styles.exercisePreviewList}>
                {item.exercises.map((ex, idx) => (
                  <View key={ex.id} style={styles.previewRow}>
                    <Text style={styles.previewIndex}>{idx + 1}.</Text>
                    <Text style={styles.previewName} numberOfLines={1}>
                      {ex.exercise_name}
                    </Text>
                    <Text style={styles.previewSets}>{ex.default_sets} sets</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.cardActions}>
              <TouchableOpacity
                style={styles.startLiveBtn}
                onPress={() => handleStartLive(item.id)}
                activeOpacity={0.85}
              >
                <Ionicons name="play" size={16} color="#FFFFFF" />
                <Text style={styles.startLiveText}>Start Live</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.pastDateBtn}
                onPress={() => handleOpenPastDatePicker(item.id)}
                activeOpacity={0.85}
              >
                <Ionicons name="calendar-outline" size={16} color={COLORS.text} />
                <Text style={styles.pastDateText}>Log Past Date</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />

      <DatePickerModal
        visible={dateModalVisible}
        initialDate={shiftDateISO(getTodayISO(), -1)}
        title="Which Date Do You Want to Log?"
        onSelect={handleSelectDate}
        onClose={() => setDateModalVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 14,
  },
  headerBlock: {
    gap: 12,
    marginBottom: 4,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  titleWrap: {
    flex: 1,
    flexShrink: 1,
  },
  screenTitle: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '800',
  },
  screenSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  newBtn: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  newBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    borderRadius: 10,
  },
  quickBtnText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  quickBtnSecondary: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  resumeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.success,
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  resumeLeft: {
    flex: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.success,
  },
  resumeInfo: {
    flex: 1,
  },
  resumeLabel: {
    color: COLORS.success,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  resumeName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 1,
  },
  resumeBtn: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.success,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  resumeBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardTitleWrap: {
    flex: 1,
    marginRight: 8,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
  },
  cardMeta: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  iconActions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    backgroundColor: COLORS.surface,
    padding: 7,
    borderRadius: 8,
  },
  exercisePreviewList: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  previewIndex: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
    width: 18,
  },
  previewName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  previewSets: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 10,
  },
  startLiveBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 11,
    borderRadius: 10,
  },
  startLiveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  pastDateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 11,
    borderRadius: 10,
  },
  pastDateText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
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
