import { NavigatorScreenParams } from '@react-navigation/native';

export type MainTabParamList = {
  WorkoutsTab: undefined;
  ExercisesTab: undefined;
  HistoryTab: undefined;
  StatsTab: { selectedExerciseId?: number } | undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  TemplateEditor: { templateId?: number } | undefined;
  ActiveWorkout: { sessionId: number };
  SessionDetail: { sessionId: number };
};
