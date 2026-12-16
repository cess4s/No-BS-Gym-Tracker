# Architecture — No BS GymTracker

Offline-first, dark-mode Android workout tracker inspired by GymLog. Built with React Native, Expo SDK 52, TypeScript, local SQLite (`expo-sqlite`), and Notifee (`@notifee/react-native`). No accounts, no backend, no ads.

- **Current App Version:** `1.3.0` (`android.versionCode: 4`, package: `com.gymtracker.app`)
- **Repository:** `https://github.com/cess4s/No-BS-Gym-Tracker`

---

## 1. Tech Stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Runtime / Framework | React Native `0.76.9` + Expo SDK 52 (`expo@~52.0.49`) | Requires `expo-build-properties@~0.13.3` for Notifee's local Maven repo |
| Language | TypeScript (`~5.3.3`, `strict: true`) | Checked via `npm run typecheck` (`tsc --noEmit`) |
| Navigation | `@react-navigation/native` v7 + Bottom Tabs + Native Stack | 4 primary tabs + 3 stack screens |
| Local Database | `expo-sqlite` (`~15.1.4`, synchronous API `openDatabaseSync`) | Single local file `gymtracker.db` |
| Notifications & Alarms | `@notifee/react-native` (`^9.1.8`) | Android lock-screen countdown chronometer, `-30s`/`+30s`/`Skip` actions, exact alarms |
| Charts | `react-native-svg` (`15.8.0`) | Custom lightweight responsive SVG area/line chart |
| Backup I/O | `expo-file-system`, `expo-sharing`, `expo-document-picker` | Versioned JSON export & atomic transaction import |
| Feedback & Icons | `expo-haptics`, `@expo/vector-icons` (`~14.0.4`, `Ionicons`) | Bundled vector icon fonts |

---

## 2. Directory Structure

```text
gymTracker/
├── .github/workflows/
│   └── release-apk.yml          # Tag-triggered (v*) Ubuntu Gradle build -> GitHub Releases APK
├── assets/                      # icon.png, adaptive-icon.png, splash-icon.png
├── src/
│   ├── components/
│   │   ├── DatePickerModal.tsx      # Pure-RN dark monthly calendar modal for past/today dates
│   │   ├── LineChart.tsx            # SVG line/area chart (Max Weight, Est. 1RM, Volume)
│   │   ├── RestDurationPicker.tsx   # Reusable ±15s + preset (1:00–4:00) rest duration selector
│   │   ├── RestTimerBar.tsx         # Live in-app countdown bar synced to SQLite + Notifee
│   │   └── RirSelector.tsx          # 4-level RIR pill & modal (Easy/Medium/Hard/Failure)
│   ├── db/
│   │   ├── backup.ts                # JSON backup export/import + schema validation + legacy normalization
│   │   ├── database.ts              # Singleton SQLite connection, DDL, non-destructive migrations, seed
│   │   └── repositories.ts          # CRUD for exercises, templates, sessions, sets, stats, app_state
│   ├── navigation/
│   │   └── types.ts                 # MainTabParamList and RootStackParamList TypeScript types
│   ├── screens/
│   │   ├── ActiveWorkoutScreen.tsx  # Live & past-date set logger, auto-fill, progression suggestions
│   │   ├── ExercisesScreen.tsx      # Searchable/filterable exercise library + create/edit modal
│   │   ├── HistoryScreen.tsx        # Monthly workout calendar + chronological session list
│   │   ├── SessionDetailScreen.tsx  # Read-only session breakdown with Edit / Delete actions
│   │   ├── StatsScreen.tsx          # KPIs, workout-filtered exercise analytics, JSON backup UI
│   │   ├── TemplateEditorScreen.tsx # Ordered workout builder with per-exercise default sets
│   │   └── WorkoutsScreen.tsx       # Template list, live/past launch, active live resume banner
│   ├── theme/
│   │   └── colors.ts                # Dark palette, RIR_OPTIONS/RIR_MAP, MUSCLE_GROUPS, legacy map
│   ├── types/
│   │   └── models.ts                # Core interfaces (Exercise, WorkoutSession, ProgressionSuggestion, etc.)
│   └── utils/
│       ├── date.ts                  # YYYY-MM-DD local date helpers, formatting, rest/elapsed clock
│       ├── notifications.ts         # Notifee channels, countdown notification, exact alarms, actions
│       ├── progression.ts           # Double Progression + RIR increment & recommendation engine
│       └── stats.ts                 # Epley 1RM, volume, weight/target-rep formatting helpers
├── App.tsx                      # Root provider, DB init, live-session auto-resume, navigators
├── index.ts                     # Registers Notifee background event handler + root component
├── app.json                     # Expo config, permissions, version/versionCode, expo-build-properties
├── eas.json                     # Optional EAS Build APK profiles (preview, production)
├── metro.config.js              # Polyfills os.availableParallelism for local Node 18.12.1
├── ppl-upper-program.json       # Shareable example 4-day Push/Pull/Legs/Upper backup template
└── tsconfig.json / babel.config.js / package.json
```

---

## 3. Navigation & App Lifecycle

Defined in `App.tsx` and `src/navigation/types.ts`:

- **`RootStackParamList` (Native Stack):**
  - `MainTabs` (header hidden, wrapped in `SafeAreaView` `edges={['top']}`):
    - `WorkoutsTab` → `WorkoutsScreen`
    - `ExercisesTab` → `ExercisesScreen`
    - `HistoryTab` → `HistoryScreen`
    - `StatsTab` → `StatsScreen` (accepts optional `{ selectedExerciseId?: number }`)
  - `TemplateEditor` (`{ templateId?: number }`) → `TemplateEditorScreen`
  - `ActiveWorkout` (`{ sessionId: number }`) → `ActiveWorkoutScreen`
  - `SessionDetail` (`{ sessionId: number }`) → `SessionDetailScreen`

- **Startup & Auto-Resume:**
  1. `App.tsx` runs `initDatabase()` and `ensureNotificationSetup()` on mount.
  2. `getActiveLiveSession()` checks `workout_sessions WHERE is_live = 1 AND finished_at IS NULL ORDER BY id DESC LIMIT 1`.
  3. If an unfinished live workout exists, `NavigationContainer` receives `initialState` pointing to `MainTabs` → `ActiveWorkout`, so reopening the app after Android background-kills the process drops the user directly back into their live session.
  4. `WorkoutsScreen` also displays an **"ACTIVE LIVE WORKOUT — Resume"** banner whenever `getActiveLiveSession()` is non-null.

---

## 4. Database Schema & Backup (`src/db/`)

`src/db/database.ts` opens `gymtracker.db` synchronously with `PRAGMA foreign_keys = ON`.

### Tables
1. **`exercises`**: `id`, `name`, `muscle_group`, `notes`, `default_rest_seconds` (default `120`), `target_reps_min`, `target_reps_max`, `created_at`.
2. **`workout_templates`**: `id`, `name`, `notes`, `created_at`.
3. **`template_exercises`**: `id`, `template_id` (FK CASCADE), `exercise_id` (FK CASCADE), `order_index`, `default_sets` (default `3`).
4. **`workout_sessions`**: `id`, `template_id` (FK SET NULL), `name`, `date` (`YYYY-MM-DD`), `started_at`, `finished_at`, `is_live` (`1` live / `0` past or finished), `notes`.
5. **`session_exercises`**: `id`, `session_id` (FK CASCADE), `exercise_id` (FK CASCADE), `order_index`.
6. **`workout_sets`**: `id`, `session_exercise_id` (FK CASCADE), `set_number`, `weight`, `reps`, `rir_level` (`'easy' | 'medium' | 'hard' | 'failure' | null`), `is_completed` (`0 | 1`).
7. **`app_state`**: `key` (PK), `value` (JSON string — currently persists `active_rest_timer`).

### Migrations & Seeding
- `initDatabase()` inspects `PRAGMA table_info(exercises)` and non-destructively runs `ALTER TABLE` if `default_rest_seconds`, `target_reps_min`, or `target_reps_max` are absent on older installs.
- Legacy Turkish muscle group labels (`Göğüs`, `Sırt`, `Bacak`, `Omuz`, `Karın`, `Diğer`) are normalized to English (`Chest`, `Back`, `Legs`, `Shoulders`, `Core`, `Other`) both in `initDatabase()` and in `backup.ts` (`normalizeMuscleGroup`).
- Starter exercises (10) and `"Example: Push Day"` template are seeded **only** when both `exercises` and `workout_sessions` have 0 rows.

### JSON Backup (`src/db/backup.ts`)
- `exportBackupToJson()` exports all 6 training tables (`schemaVersion: 1`, `app: 'GymTracker'`) to cache and opens the native share sheet.
- `pickAndImportBackupFromJson()` validates the JSON schema and restores all 6 tables atomically inside `db.withTransactionSync(...)`, preserving original IDs and defaulting missing `default_rest_seconds` / `target_reps_*` fields cleanly.

---

## 5. Core Subsystems

### A. Active Workout Logging & Smart Auto-Fill (`src/screens/ActiveWorkoutScreen.tsx`)
- Preserves exact template `order_index` (and supports in-session ↑/↓ reordering, adding/removing exercises, and adding/removing sets).
- **4-Level RIR (`src/components/RirSelector.tsx`):**
  - `easy` (`Easy`, `4+ RIR`, `#22C55E`)
  - `medium` (`Medium`, `2-3 RIR`, `#F59E0B`)
  - `hard` (`Hard`, `1 RIR`, `#F97316`)
  - `failure` (`Failure`, `0 RIR`, `#EF4444`)
- **High Target-Rep Prefill & Cascading Auto-Fill:**
  - When a session starts or an exercise is added, initial sets prefill `reps` with `getTargetHighReps(target_reps_min, target_reps_max)`.
  - Entering `weight` or `reps` in any set cascades that value down to subsequent uncompleted sets whose field is empty or still marked auto-filled (`autoFilledKeysRef`).
  - Focusing an auto-filled `TextInput` clears its text and shows the previous value as a placeholder for 1-tap overwrite; blurring without typing restores the saved value.

### B. Double Progression + RIR Suggestion Engine (`src/utils/progression.ts`)
- Uses completed working sets from the most recent prior session (`getLastSetsForExercise` excluding warmup sets `< 65%` of top working weight).
- Assumes **single-hand weight** for dumbbells and scales increments to load (`getWeightIncrement`):
  - `< 5 kg`: `+0.5 kg` (easy `+1 kg`)
  - `5–14.5 kg`: `+1 kg` (easy `+2 kg`)
  - `15–24.5 kg`: `+2 kg` (easy `+3 kg`)
  - `25–119.5 kg`: `+2.5 kg` (easy `+5 kg`)
  - `>= 120 kg`: `+5 kg` (easy `+7.5 kg`)
- **Rules (when `target_reps_min` / `target_reps_max` are set):**
  1. All sets `easy` & `>= min` → `increase_weight` (`+easyInc`, reset to `min`).
  2. **Full Trigger:** All sets `>= max` & last set not `failure` → `increase_weight` (`+normalInc`, reset to `min`).
  3. All sets `>= max` & last set `failure` → `consolidate` (hold weight, repeat `max`).
  4. **Peak Set / AMRAP Trigger:** `>= 1` set reached `max`, no set `< min`, and not all `failure` → `increase_weight` (`+normalInc`, reset to `min`).
  5. **Consolidation Rule:** Any working set `< min` → `consolidate` (hold weight, target `min+`).
  6. **In-Range Build:** All sets in `[min, max)` → `increase_reps` (`bestReps + 1`, capped at `max`) or `consolidate` if all `failure`.
- Rendered in `ActiveWorkoutScreen` as a color-coded **`Suggested: ... | Apply`** banner; tapping applies `weight` & `reps` to all uncompleted sets as auto-filled fields.

### C. Rest Timer & Lock-Screen Notifications (`src/utils/notifications.ts`, `src/components/RestTimerBar.tsx`, `index.ts`)
- Checking off (`✓`) a set in `is_live` mode starts the exercise's `default_rest_seconds` (default `120s`).
- Timer state (`endTimeMs`, `totalDurationSec`, `exerciseName`, `defaultSeconds`) is stored in SQLite `app_state` so background kills and lock-screen actions stay synchronized.
- **Two Android channels:**
  - `rest-timer-live-v2`: `AndroidImportance.DEFAULT`, `vibration: false`, no sound, `AndroidVisibility.PUBLIC`, `AndroidCategory.PROGRESS`, `showChronometer: true`, `chronometerDirection: 'down'`, `onlyAlertOnce: true`, plus `-30s`, `+30s`, and `Skip` action buttons.
  - `rest-timer-done`: `AndroidImportance.HIGH`, `sound: 'default'`, vibration pattern, `AndroidVisibility.PUBLIC`, `AndroidCategory.ALARM`, scheduled via `TriggerType.TIMESTAMP` with `AlarmType.SET_EXACT_AND_ALLOW_WHILE_IDLE` (with `SET_AND_ALLOW_WHILE_IDLE` fallback).
- Action presses from the notification shade are handled in both background (`notifee.onBackgroundEvent` in `index.ts`) and foreground (`notifee.onForegroundEvent` in `App.tsx`).

### D. History Calendar & Workout-Filtered Stats
- **`HistoryScreen.tsx`:** Monthly calendar mapping sessions by `YYYY-MM-DD`; days with logged workouts are highlighted in green and navigate directly to `SessionDetail` (or open a session picker modal if multiple sessions share the same date).
- **`StatsScreen.tsx`:** Overall KPIs, horizontal **Filter by Workout** template bar (with quick-select exercise chips for the chosen workout + searchable `"All Exercises"` picker), PR/1RM/Volume cards, toggleable SVG `LineChart`, 4-level RIR distribution, and JSON Import/Export controls.

---

## 6. Theme & Release Pipeline

- **Theme (`src/theme/colors.ts`):** Dark background `#0B0F17`, cards `#141B29`, surfaces `#1D273B`, borders `#26324A`, primary `#3B82F6`, success `#22C55E`, warning `#F59E0B`, danger `#EF4444`.
- **Automated APK Releases (`.github/workflows/release-apk.yml`):**
  - Triggered on `push` tags matching `v*` (or `workflow_dispatch`).
  - Runs on `ubuntu-latest` with Node 20 and Java 17 (`temurin`).
  - Executes `npm ci` → `npm run typecheck` → `npx expo prebuild --platform android --clean --no-install` → `./gradlew assembleRelease --no-daemon` → renames APK to `No-BS-Gym-Tracker-${VERSION}.apk` → attaches it to the GitHub Release via `softprops/action-gh-release@v2`.
