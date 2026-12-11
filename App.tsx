import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  DarkTheme,
  InitialState,
  NavigationContainer,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import notifee, { EventType } from '@notifee/react-native';

import { COLORS } from './src/theme/colors';
import { initDatabase } from './src/db/database';
import { getActiveLiveSession } from './src/db/repositories';
import {
  ensureNotificationSetup,
  handleNotifeeAction,
} from './src/utils/notifications';
import { MainTabParamList, RootStackParamList } from './src/navigation/types';
import { WorkoutsScreen } from './src/screens/WorkoutsScreen';
import { ExercisesScreen } from './src/screens/ExercisesScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { StatsScreen } from './src/screens/StatsScreen';
import { TemplateEditorScreen } from './src/screens/TemplateEditorScreen';
import { ActiveWorkoutScreen } from './src/screens/ActiveWorkoutScreen';
import { SessionDetailScreen } from './src/screens/SessionDetailScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

const AppTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: COLORS.primary,
    background: COLORS.bg,
    card: COLORS.card,
    text: COLORS.text,
    border: COLORS.border,
    notification: COLORS.primary,
  },
};

function MainTabs() {
  return (
    <SafeAreaView style={styles.tabSafeArea} edges={['top']}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarStyle: {
            backgroundColor: COLORS.card,
            borderTopColor: COLORS.border,
            height: 62,
            paddingBottom: 8,
            paddingTop: 6,
          },
          tabBarActiveTintColor: COLORS.primary,
          tabBarInactiveTintColor: COLORS.textMuted,
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '700',
          },
          tabBarIcon: ({ color, size }) => {
            let iconName: keyof typeof Ionicons.glyphMap = 'barbell-outline';
            if (route.name === 'WorkoutsTab') iconName = 'barbell-outline';
            else if (route.name === 'ExercisesTab') iconName = 'list-outline';
            else if (route.name === 'HistoryTab') iconName = 'calendar-outline';
            else if (route.name === 'StatsTab') iconName = 'stats-chart-outline';
            return <Ionicons name={iconName} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen
          name="WorkoutsTab"
          component={WorkoutsScreen}
          options={{ title: 'Workouts' }}
        />
        <Tab.Screen
          name="ExercisesTab"
          component={ExercisesScreen}
          options={{ title: 'Exercises' }}
        />
        <Tab.Screen
          name="HistoryTab"
          component={HistoryScreen}
          options={{ title: 'History' }}
        />
        <Tab.Screen
          name="StatsTab"
          component={StatsScreen}
          options={{ title: 'Stats' }}
        />
      </Tab.Navigator>
    </SafeAreaView>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [initialNavState, setInitialNavState] = useState<InitialState | undefined>(
    undefined
  );

  useEffect(() => {
    initDatabase();
    void ensureNotificationSetup();

    const activeLive = getActiveLiveSession();
    if (activeLive) {
      setInitialNavState({
        index: 1,
        routes: [
          { name: 'MainTabs' },
          {
            name: 'ActiveWorkout',
            params: { sessionId: activeLive.id },
          },
        ],
      });
    }
    setReady(true);

    const unsubscribe = notifee.onForegroundEvent(async ({ type, detail }) => {
      if (type === EventType.ACTION_PRESS) {
        await handleNotifeeAction(detail.pressAction?.id);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  if (!ready) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor={COLORS.bg} />
      <NavigationContainer theme={AppTheme} initialState={initialNavState}>
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: COLORS.card },
            headerTintColor: COLORS.text,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: COLORS.bg },
          }}
        >
          <Stack.Screen
            name="MainTabs"
            component={MainTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="TemplateEditor"
            component={TemplateEditorScreen}
            options={{ title: 'Workout Template' }}
          />
          <Stack.Screen
            name="ActiveWorkout"
            component={ActiveWorkoutScreen}
            options={{ title: 'Workout' }}
          />
          <Stack.Screen
            name="SessionDetail"
            component={SessionDetailScreen}
            options={{ title: 'Session Details' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabSafeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
});
