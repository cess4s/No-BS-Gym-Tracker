import React, { useEffect, useState } from 'react';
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
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, MUSCLE_GROUPS } from '../theme/colors';
import { Exercise } from '../types/models';
import {
  createExercise,
  getAllExercises,
  getTemplateById,
  saveTemplate,
} from '../db/repositories';
import { RootStackParamList } from '../navigation/types';
import { RestDurationPicker } from '../components/RestDurationPicker';

type RouteProps = RouteProp<RootStackParamList, 'TemplateEditor'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

interface DraftItem {
  key: string;
  exercise_id: number;
  exercise_name: string;
  muscle_group: string;
  default_sets: number;
}

export const TemplateEditorScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteProps>();
  const templateId = route.params?.templateId;

  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [search, setSearch] = useState('');

  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickMuscle, setQuickMuscle] = useState<string>(MUSCLE_GROUPS[0]);
  const [quickRestSec, setQuickRestSec] = useState<number>(120);
  const [quickMinReps, setQuickMinReps] = useState('');
  const [quickMaxReps, setQuickMaxReps] = useState('');

  useEffect(() => {
    setAllExercises(getAllExercises());
    if (templateId) {
      const tpl = getTemplateById(templateId);
      if (tpl) {
        setName(tpl.name);
        setNotes(tpl.notes ?? '');
        setItems(
          tpl.exercises.map((te, idx) => ({
            key: `${te.exercise_id}-${idx}-${Date.now()}`,
            exercise_id: te.exercise_id,
            exercise_name: te.exercise_name ?? 'Exercise',
            muscle_group: te.muscle_group ?? 'Other',
            default_sets: te.default_sets || 3,
          }))
        );
      }
    }
  }, [templateId]);

  useEffect(() => {
    navigation.setOptions({
      title: templateId ? 'Edit Workout' : 'New Workout',
    });
  }, [navigation, templateId]);

  const moveItem = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setItems(next);
  };

  const changeDefaultSets = (index: number, delta: number) => {
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? { ...item, default_sets: Math.max(1, Math.min(20, item.default_sets + delta)) }
          : item
      )
    );
  };

  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const addExercise = (ex: Exercise) => {
    setItems((prev) => [
      ...prev,
      {
        key: `${ex.id}-${Date.now()}-${Math.random()}`,
        exercise_id: ex.id,
        exercise_name: ex.name,
        muscle_group: ex.muscle_group,
        default_sets: 3,
      },
    ]);
    setPickerOpen(false);
    setSearch('');
  };

  const handleQuickCreateExercise = () => {
    if (!quickName.trim()) {
      Alert.alert('Missing Info', 'Please enter an exercise name.');
      return;
    }
    const minNum = parseInt(quickMinReps.trim(), 10);
    const maxNum = parseInt(quickMaxReps.trim(), 10);
    const cleanMin = Number.isFinite(minNum) && minNum > 0 ? minNum : null;
    const cleanMax = Number.isFinite(maxNum) && maxNum > 0 ? maxNum : null;

    const newId = createExercise(
      quickName.trim(),
      quickMuscle,
      null,
      quickRestSec,
      cleanMin,
      cleanMax
    );
    const updated = getAllExercises();
    setAllExercises(updated);
    const created = updated.find((e) => e.id === newId);
    if (created) {
      addExercise(created);
    }
    setQuickName('');
    setQuickRestSec(120);
    setQuickMinReps('');
    setQuickMaxReps('');
    setQuickCreateOpen(false);
  };

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert('Missing Info', 'Please enter a workout name.');
      return;
    }
    if (items.length === 0) {
      Alert.alert('No Exercises', 'Add at least 1 exercise.');
      return;
    }

    saveTemplate({
      id: templateId,
      name: name.trim(),
      notes: notes.trim() || null,
      items: items.map((item) => ({
        exercise_id: item.exercise_id,
        default_sets: item.default_sets,
      })),
    });
    navigation.goBack();
  };

  const filteredExercises = allExercises.filter(
    (ex) =>
      ex.name.toLowerCase().includes(search.toLowerCase()) ||
      ex.muscle_group.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.label}>Workout Name</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Push Day, Upper Body A..."
          placeholderTextColor={COLORS.textMuted}
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>Notes (Optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Heavy pressing day"
          placeholderTextColor={COLORS.textMuted}
          value={notes}
          onChangeText={setNotes}
        />

        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleWrap}>
            <Text style={styles.sectionTitle}>Exercise Order</Text>
            <Text style={styles.sectionHint}>
              Workouts open in this exact order with your default set count.
            </Text>
          </View>
          <TouchableOpacity
            style={styles.addExBtn}
            onPress={() => {
              setAllExercises(getAllExercises());
              setPickerOpen(true);
            }}
          >
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text style={styles.addExText}>Add</Text>
          </TouchableOpacity>
        </View>

        {items.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              No exercises added yet. Tap "+ Add" above to pick exercises.
            </Text>
          </View>
        ) : (
          <View style={styles.itemsList}>
            {items.map((item, idx) => (
              <View key={item.key} style={styles.itemCard}>
                <View style={styles.orderBadge}>
                  <Text style={styles.orderBadgeText}>{idx + 1}</Text>
                </View>

                <View style={styles.itemInfo}>
                  <Text style={styles.itemName}>{item.exercise_name}</Text>
                  <Text style={styles.itemMuscle}>{item.muscle_group}</Text>
                </View>

                <View style={styles.stepper}>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => changeDefaultSets(idx, -1)}
                  >
                    <Ionicons name="remove" size={14} color={COLORS.text} />
                  </TouchableOpacity>
                  <Text style={styles.stepValue}>{item.default_sets} sets</Text>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => changeDefaultSets(idx, 1)}
                  >
                    <Ionicons name="add" size={14} color={COLORS.text} />
                  </TouchableOpacity>
                </View>

                <View style={styles.moveBtns}>
                  <TouchableOpacity
                    style={[styles.moveBtn, idx === 0 && styles.moveBtnDisabled]}
                    disabled={idx === 0}
                    onPress={() => moveItem(idx, 'up')}
                  >
                    <Ionicons name="chevron-up" size={16} color={COLORS.text} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.moveBtn,
                      idx === items.length - 1 && styles.moveBtnDisabled,
                    ]}
                    disabled={idx === items.length - 1}
                    onPress={() => moveItem(idx, 'down')}
                  >
                    <Ionicons name="chevron-down" size={16} color={COLORS.text} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => removeItem(idx)}
                >
                  <Ionicons name="close" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} activeOpacity={0.85}>
          <Ionicons name="checkmark" size={20} color="#FFFFFF" />
          <Text style={styles.saveBtnText}>Save Workout Template</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={pickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setPickerOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Exercise</Text>
              <TouchableOpacity
                style={styles.quickNewToggle}
                onPress={() => setQuickCreateOpen((v) => !v)}
              >
                <Ionicons
                  name={quickCreateOpen ? 'list' : 'add-circle-outline'}
                  size={16}
                  color={COLORS.primary}
                />
                <Text style={styles.quickNewToggleText}>
                  {quickCreateOpen ? 'Back to List' : 'Create New'}
                </Text>
              </TouchableOpacity>
            </View>

            {quickCreateOpen ? (
              <View style={styles.quickCreateBox}>
                <Text style={styles.label}>Exercise Name</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Cable Fly"
                  placeholderTextColor={COLORS.textMuted}
                  value={quickName}
                  onChangeText={setQuickName}
                />
                <Text style={styles.label}>Muscle Group</Text>
                <View style={styles.chipsWrap}>
                  {MUSCLE_GROUPS.map((mg) => (
                    <TouchableOpacity
                      key={mg}
                      style={[
                        styles.chip,
                        quickMuscle === mg && styles.chipActive,
                      ]}
                      onPress={() => setQuickMuscle(mg)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          quickMuscle === mg && styles.chipTextActive,
                        ]}
                      >
                        {mg}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.label}>Target Reps (Optional)</Text>
                <View style={styles.targetRow}>
                  <TextInput
                    style={[styles.input, styles.targetInput]}
                    placeholder="Min (e.g. 8)"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="number-pad"
                    value={quickMinReps}
                    onChangeText={setQuickMinReps}
                  />
                  <Text style={styles.targetDash}>—</Text>
                  <TextInput
                    style={[styles.input, styles.targetInput]}
                    placeholder="Max (e.g. 10)"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="number-pad"
                    value={quickMaxReps}
                    onChangeText={setQuickMaxReps}
                  />
                </View>
                <Text style={styles.label}>Default Rest Time</Text>
                <RestDurationPicker
                  seconds={quickRestSec}
                  onChange={setQuickRestSec}
                />
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleQuickCreateExercise}
                >
                  <Text style={styles.saveBtnText}>Create & Add</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search exercise or muscle group..."
                  placeholderTextColor={COLORS.textMuted}
                  value={search}
                  onChangeText={setSearch}
                />
                <FlatList
                  data={filteredExercises}
                  keyExtractor={(item) => String(item.id)}
                  style={styles.pickerList}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={styles.pickerRow}
                      onPress={() => addExercise(item)}
                    >
                      <View>
                        <Text style={styles.pickerName}>{item.name}</Text>
                        <Text style={styles.pickerMuscle}>{item.muscle_group}</Text>
                      </View>
                      <Ionicons name="add-circle" size={22} color={COLORS.primary} />
                    </TouchableOpacity>
                  )}
                />
              </>
            )}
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
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: COLORS.text,
    fontSize: 15,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 22,
    marginBottom: 12,
    gap: 12,
  },
  sectionTitleWrap: {
    flex: 1,
    flexShrink: 1,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '700',
  },
  sectionHint: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  addExBtn: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addExText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  emptyBox: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 22,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
  itemsList: {
    gap: 10,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  orderBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderBadgeText: {
    color: COLORS.primary,
    fontWeight: '800',
    fontSize: 12,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
  },
  itemMuscle: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 4,
    gap: 6,
  },
  stepBtn: {
    padding: 4,
  },
  stepValue: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
    minWidth: 38,
    textAlign: 'center',
  },
  moveBtns: {
    flexDirection: 'column',
    gap: 2,
  },
  moveBtn: {
    backgroundColor: COLORS.surface,
    padding: 3,
    borderRadius: 6,
  },
  moveBtnDisabled: {
    opacity: 0.3,
  },
  deleteBtn: {
    padding: 4,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.bg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    padding: 14,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    borderRadius: 12,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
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
    maxHeight: '82%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
  },
  quickNewToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  quickNewToggleText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '700',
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
  pickerList: {
    maxHeight: 400,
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
  quickCreateBox: {
    gap: 8,
    paddingBottom: 16,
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
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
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
});
