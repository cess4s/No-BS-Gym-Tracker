# Agent Instructions — No BS GymTracker

Follow these rules in all future sessions on this repository.

---

## 1. Language & Communication Rules
- **User Chat:** Always respond to the user in **Turkish** (concise, direct, accurate).
- **Codebase, UI, Docs & Git:** All app UI strings, date/time formatting, error messages, comments, sample data (`ppl-upper-program.json`), documentation (`README.md`, `ARCHITECTURE.md`), and commit messages must be in **English**.
- **Read-Only Requests:** If the user asks to discuss or analyze something without writing code ("şimdilik yazma / tartışalım"), do **not** edit any files.

---

## 2. Local Environment & Toolchain Constraints
- **OS & Shell (Windows & Linux):** Detect the active session OS/shell before running commands:
  - On **Windows (`PowerShell 5.1`)**: Do not use bash syntax (`&&`, `||`, `rm -rf`, `grep`, `head`); use `;`, `$LASTEXITCODE`, and PowerShell cmdlets (`Remove-Item`, `Select-String`, `Get-ChildItem`).
  - On **Linux (`bash`/`zsh`)**: Standard POSIX commands and chaining work normally.
- **Node.js Compatibility (Windows `v18.12.1` + Linux):**
  - Metro 0.81+ (bundled with Expo SDK 52) calls `os.availableParallelism()` (added in Node 18.14). **Keep** the `os.availableParallelism` polyfill at the top of `metro.config.js` so `npx expo export` and `npx expo start` work on older Node 18 machines (it is a harmless no-op on newer Node versions on Linux/CI).
  - Do not upgrade to Expo SDK 53+ without checking the user's Windows Node version compatibility first (Expo SDK 53+ drops Node 18).
- **Cloud APK Releases & Tooling:**
  - Do not assume Android Studio, `adb`, `gradle`, or `gh` CLI are available locally unless verified in the current environment.
  - GitHub authentication is configured via **SSH** (`git@github.com:cess4s/No-BS-Gym-Tracker.git`).
  - Release APKs are built in the cloud via `.github/workflows/release-apk.yml` (**only** pushing a `v*` tag triggers the APK build; normal commits to `main` do not trigger it).
- **Expo SDK 52 Version Pinning:**
  - Any Expo native package added or updated **must** match the exact version range in `node_modules/expo/bundledNativeModules.json` (for example, keep `"@expo/vector-icons": "~14.0.4"` and `"expo-font": "~13.0.4"` pinned—an unpinned `^14.0.4` previously pulled `expo-font@58.x` and broke Gradle on EAS/CI).

---

## 3. Data Safety, Migrations & App Updates
- **Preserve Existing User Data:**
  - Never perform destructive SQLite schema resets (`DROP TABLE`) on startup.
  - Add new columns via `PRAGMA table_info(...)` checks + `ALTER TABLE ... ADD COLUMN` in `src/db/database.ts`.
- **Backup Compatibility (`src/db/backup.ts`):**
  - Older JSON backups (`schemaVersion: 1`) may omit newer optional fields (`default_rest_seconds`, `target_reps_min`, `target_reps_max`) or contain legacy Turkish `muscle_group` names. Always default missing fields safely and pass `muscle_group` through `normalizeMuscleGroup()`.
- **Android In-Place Update Compatibility (`app.json`):**
  - **Never** change `android.package` (`com.gymtracker.app`).
  - For every new release, increment both `expo.version` (semver matching the git tag, e.g. `1.4.0`) and `expo.android.versionCode` (integer, currently `4`).

---

## 4. Android Notification & Notifee Rules
- **Do not** re-introduce `expo-notifications`; notifications are handled by `@notifee/react-native` (`^9.1.8`) + `expo-build-properties` (`extraMavenRepos`).
- **Channel Immutability:** Android caches a notification channel's `importance`, `sound`, and `visibility` permanently once created. If you ever change those properties, **create a new channel ID** and delete the old channel ID in `ensureNotificationSetup()` (`src/utils/notifications.ts`).
- **Lock-Screen Visibility:** Keep the live countdown channel at `AndroidImportance.DEFAULT` (with `vibration: false` and no `sound`) + `AndroidVisibility.PUBLIC` so Android does not hide it on the lock screen.
- **Exact Alarms & Background Actions:**
  - Keep `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, and `VIBRATE` in `app.json`.
  - Keep `notifee.onBackgroundEvent(...)` registered at top-level in `index.ts` (outside React components) and calling `initDatabase()` before touching SQLite.

---

## 5. UI & Domain Conventions
- **Dark Theme Tokens:** Always use `COLORS` and `RIR_OPTIONS`/`RIR_MAP` from `src/theme/colors.ts` instead of hardcoding colors or RIR labels.
- **Header Overflow Prevention:** On any screen header row with a title + right action button, apply `flex: 1, flexShrink: 1` to the left text wrapper and `flexShrink: 0` to the button so buttons never clip off-screen.
- **Dumbbell & Progression Conventions (`src/utils/progression.ts`):**
  - Dumbbell exercises are logged as **single-hand weight** and increments scale by weight band without assuming specific gym dumbbell/plate steps.
  - Progression suggestions must remain **opt-in** (one-tap `Apply` banner, never silently overwriting user-entered weights).
- **Pure-RN Components:** Prefer pure React Native + `react-native-svg` components (like `DatePickerModal.tsx`, `LineChart.tsx`) over heavy native UI libraries to avoid prebuild/Gradle friction.

---

## 6. Privacy, Git & Verification Checklist
- **Never Commit Personal Backups:** `temp/` (e.g. `temp/gymtracker-backup-*.json`) contains the user's personal workout backups and is gitignored. Always verify `git status --short` does **not** include `temp/` before committing or pushing.
- **Clean Temporary Build Folders:** `dist/`, `android/`, and `ios/` are gitignored. If you run `npx expo export` or `npx expo prebuild` locally for verification, remove `dist/` and `android/` afterward.
- **Pre-Release Verification (Required before pushing a release tag):**
  1. `npm run typecheck` (`tsc --noEmit`) → must pass with 0 errors.
  2. `npx expo export --platform android` → must bundle cleanly with 0 errors.
  3. If `app.json` plugins/permissions or native dependencies changed, also run `npx expo prebuild --platform android --clean --no-install` and inspect `android/app/src/main/AndroidManifest.xml` / `android/build.gradle` (and delete `android/` afterward).
  4. Commit on `main`, `git push origin main`, then `git tag vX.Y.Z` and `git push origin vX.Y.Z`.
