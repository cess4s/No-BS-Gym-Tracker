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
import { TemplateWithExercises } from '../types/models';
import {
  deleteTemplate,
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
  const [dateModalTemplateId, setDateModalTemplateId] = useState<number | null>(null);
  const [dateModalVisible, setDateModalVisible] = useState(false);

  const loadTemplates = useCallback(() => {
    setTemplates(getAllTemplatesWithExercises());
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
      const sessionId = startEmptySession('Serbest Antrenman', dateISO, false);
      navigation.navigate('ActiveWorkout', { sessionId });
    }
  };

  const handleStartEmptyLive = () => {
    const sessionId = startEmptySession('Serbest Antrenman', getTodayISO(), true);
    navigation.navigate('ActiveWorkout', { sessionId });
  };

  const handleDeleteTemplate = (tpl: TemplateWithExercises) => {
    Alert.alert(
      'Workout Sil',
      `"${tpl.name}" şablonunu silmek istiyor musun? (Geçmiş antrenman kayıtların silinmez.)`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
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
              <View>
                <Text style={styles.screenTitle}>Antrenmanlar</Text>
                <Text style={styles.screenSubtitle}>
                  Şablon seç, canlı başlat veya eski tarihe kaydet
                </Text>
              </View>
              <TouchableOpacity
                style={styles.newBtn}
                onPress={() => navigation.navigate('TemplateEditor')}
                activeOpacity={0.8}
              >
                <Ionicons name="add" size={18} color="#FFFFFF" />
                <Text style={styles.newBtnText}>Yeni Workout</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.quickActionsRow}>
              <TouchableOpacity
                style={styles.quickBtn}
                onPress={handleStartEmptyLive}
                activeOpacity={0.8}
              >
                <Ionicons name="flash-outline" size={16} color={COLORS.primary} />
                <Text style={styles.quickBtnText}>Boş Canlı Antrenman</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickBtn}
                onPress={() => handleOpenPastDatePicker(null)}
                activeOpacity={0.8}
              >
                <Ionicons name="calendar-outline" size={16} color={COLORS.textSecondary} />
                <Text style={styles.quickBtnSecondary}>Boş Geçmiş Kayıt</Text>
              </TouchableOpacity>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Ionicons name="barbell-outline" size={40} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>Henüz workout şablonun yok</Text>
            <Text style={styles.emptyDesc}>
              Sağ üstteki "+ Yeni Workout" butonundan egzersizlerini sıralayıp şablon oluşturabilirsin.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleWrap}>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={styles.cardMeta}>
                  {item.exercises.length} egzersiz •{' '}
                  {item.exercises.reduce((sum, e) => sum + e.default_sets, 0)} set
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
                    <Text style={styles.previewSets}>{ex.default_sets} set</Text>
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
                <Text style={styles.startLiveText}>Canlı Başlat</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.pastDateBtn}
                onPress={() => handleOpenPastDatePicker(item.id)}
                activeOpacity={0.85}
              >
                <Ionicons name="calendar-outline" size={16} color={COLORS.text} />
                <Text style={styles.pastDateText}>Geçmiş Tarih</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />

      <DatePickerModal
        visible={dateModalVisible}
        initialDate={shiftDateISO(getTodayISO(), -1)}
        title="Hangi Tarih İçin Antrenman Gireceksin?"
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
    flex: 1.3,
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
