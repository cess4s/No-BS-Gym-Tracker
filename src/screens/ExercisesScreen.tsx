import React, { useCallback, useState } from 'react';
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
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, MUSCLE_GROUPS } from '../theme/colors';
import { Exercise } from '../types/models';
import {
  createExercise,
  deleteExercise,
  getAllExercises,
  updateExercise,
} from '../db/repositories';
import { MainTabParamList } from '../navigation/types';
import { RestDurationPicker } from '../components/RestDurationPicker';
import { formatRestTime } from '../utils/date';
import { formatTargetReps } from '../utils/stats';

type TabNavProp = BottomTabNavigationProp<MainTabParamList>;

export const ExercisesScreen: React.FC = () => {
  const navigation = useNavigation<TabNavProp>();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [search, setSearch] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<string>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formName, setFormName] = useState('');
  const [formMuscle, setFormMuscle] = useState<string>(MUSCLE_GROUPS[0]);
  const [formNotes, setFormNotes] = useState('');
  const [formRestSec, setFormRestSec] = useState<number>(120);
  const [formMinReps, setFormMinReps] = useState('');
  const [formMaxReps, setFormMaxReps] = useState('');

  const loadData = useCallback(() => {
    setExercises(getAllExercises());
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const openCreate = () => {
    setEditingId(null);
    setFormName('');
    setFormMuscle(MUSCLE_GROUPS[0]);
    setFormNotes('');
    setFormRestSec(120);
    setFormMinReps('');
    setFormMaxReps('');
    setModalOpen(true);
  };

  const openEdit = (ex: Exercise) => {
    setEditingId(ex.id);
    setFormName(ex.name);
    setFormMuscle(ex.muscle_group);
    setFormNotes(ex.notes ?? '');
    setFormRestSec(ex.default_rest_seconds || 120);
    setFormMinReps(ex.target_reps_min ? String(ex.target_reps_min) : '');
    setFormMaxReps(ex.target_reps_max ? String(ex.target_reps_max) : '');
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!formName.trim()) {
      Alert.alert('Missing Info', 'Please enter an exercise name.');
      return;
    }
    const minNum = parseInt(formMinReps.trim(), 10);
    const maxNum = parseInt(formMaxReps.trim(), 10);
    const cleanMin = Number.isFinite(minNum) && minNum > 0 ? minNum : null;
    const cleanMax = Number.isFinite(maxNum) && maxNum > 0 ? maxNum : null;

    if (editingId) {
      updateExercise(
        editingId,
        formName.trim(),
        formMuscle,
        formNotes,
        formRestSec,
        cleanMin,
        cleanMax
      );
    } else {
      createExercise(
        formName.trim(),
        formMuscle,
        formNotes,
        formRestSec,
        cleanMin,
        cleanMax
      );
    }
    setModalOpen(false);
    loadData();
  };

  const handleDelete = (ex: Exercise) => {
    Alert.alert(
      'Delete Exercise',
      `Delete "${ex.name}"? Past set logs for this exercise will also be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteExercise(ex.id);
            loadData();
          },
        },
      ]
    );
  };

  const filtered = exercises.filter((ex) => {
    const matchesSearch = ex.name
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const matchesMuscle =
      selectedMuscle === 'All' || ex.muscle_group === selectedMuscle;
    return matchesSearch && matchesMuscle;
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>Exercises</Text>
          <Text style={styles.subtitle}>{exercises.length} saved movements</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={openCreate}>
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnText}>New Exercise</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterArea}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search exercises..."
          placeholderTextColor={COLORS.textMuted}
          value={search}
          onChangeText={setSearch}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {['All', ...MUSCLE_GROUPS].map((mg) => {
            const active = selectedMuscle === mg;
            return (
              <TouchableOpacity
                key={mg}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setSelectedMuscle(mg)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {mg}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>No matching exercises found.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.rowCard}
            onPress={() =>
              navigation.navigate('StatsTab', { selectedExerciseId: item.id })
            }
            activeOpacity={0.8}
          >
            <View style={styles.rowInfo}>
              <Text style={styles.rowName}>{item.name}</Text>
              <View style={styles.badgeRow}>
                <View style={styles.muscleBadge}>
                  <Text style={styles.muscleBadgeText}>{item.muscle_group}</Text>
                </View>
                <View style={styles.restPill}>
                  <Ionicons name="timer-outline" size={11} color={COLORS.textSecondary} />
                  <Text style={styles.restPillText}>
                    {formatRestTime(item.default_rest_seconds || 120)}
                  </Text>
                </View>
                {formatTargetReps(item.target_reps_min, item.target_reps_max) ? (
                  <View style={styles.targetPill}>
                    <Text style={styles.targetPillText}>
                      {formatTargetReps(item.target_reps_min, item.target_reps_max)}
                    </Text>
                  </View>
                ) : null}
                {item.notes ? (
                  <Text style={styles.notesText} numberOfLines={1}>
                    {item.notes}
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={styles.rowActions}>
              <TouchableOpacity
                style={styles.iconBtn}
                onPress={() => openEdit(item)}
              >
                <Ionicons
                  name="create-outline"
                  size={17}
                  color={COLORS.textSecondary}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.iconBtn}
                onPress={() => handleDelete(item)}
              >
                <Ionicons name="trash-outline" size={17} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        )}
      />

      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setModalOpen(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.modalTitle}>
                {editingId ? 'Edit Exercise' : 'New Exercise'}
              </Text>

              <Text style={styles.label}>Exercise Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Barbell Squat"
                placeholderTextColor={COLORS.textMuted}
                value={formName}
                onChangeText={setFormName}
              />

              <Text style={styles.label}>Muscle Group</Text>
              <View style={styles.chipsWrap}>
                {MUSCLE_GROUPS.map((mg) => {
                  const active = formMuscle === mg;
                  return (
                    <TouchableOpacity
                      key={mg}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setFormMuscle(mg)}
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {mg}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Target Reps (Optional)</Text>
              <View style={styles.targetRow}>
                <TextInput
                  style={[styles.input, styles.targetInput]}
                  placeholder="Min (e.g. 8)"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="number-pad"
                  value={formMinReps}
                  onChangeText={setFormMinReps}
                />
                <Text style={styles.targetDash}>—</Text>
                <TextInput
                  style={[styles.input, styles.targetInput]}
                  placeholder="Max (e.g. 10)"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="number-pad"
                  value={formMaxReps}
                  onChangeText={setFormMaxReps}
                />
              </View>

              <Text style={styles.label}>Default Rest Time</Text>
              <RestDurationPicker
                seconds={formRestSec}
                onChange={setFormRestSec}
              />

              <Text style={styles.label}>Notes (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 30° bench incline"
                placeholderTextColor={COLORS.textMuted}
                value={formNotes}
                onChangeText={setFormNotes}
              />

              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setModalOpen(false)}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                  <Text style={styles.saveText}>Save</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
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
    paddingBottom: 10,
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
  addBtn: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  filterArea: {
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 8,
  },
  searchInput: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 14,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 4,
  },
  filterChip: {
    backgroundColor: COLORS.card,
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
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    gap: 10,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 13,
    gap: 10,
  },
  rowInfo: {
    flex: 1,
    gap: 5,
  },
  rowName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  muscleBadge: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  muscleBadgeText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  restPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  restPillText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  targetPill: {
    backgroundColor: COLORS.successSoft,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  targetPillText: {
    color: COLORS.success,
    fontSize: 11,
    fontWeight: '700',
  },
  notesText: {
    color: COLORS.textMuted,
    fontSize: 12,
    flex: 1,
  },
  rowActions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    backgroundColor: COLORS.surface,
    padding: 7,
    borderRadius: 8,
  },
  emptyBox: {
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    maxHeight: '88%',
  },
  targetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  targetInput: {
    flex: 1,
    textAlign: 'center',
  },
  targetDash: {
    color: COLORS.textMuted,
    fontWeight: '700',
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 14,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  chipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  chipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  chipTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 18,
  },
  cancelBtn: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  cancelText: {
    color: COLORS.textSecondary,
    fontWeight: '700',
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  saveText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
