# No BS GymTracker

An offline-first, dark-mode Android workout tracker built with React Native, Expo, and SQLite. Zero accounts, zero ads, zero clutter.

## Features
- **Exercise Library & Per-Exercise Rest:** Filter by muscle group, set a custom default rest timer per exercise, and search/create/edit/delete exercises.
- **Ordered Workout Templates:** Build custom routines in your exact exercise order with configurable default sets (defaults to **3 sets**).
- **Live or Past-Date Logging:** Start a live session for today or pick any past date from the calendar. Unfinished live sessions auto-resume when reopening the app.
- **Smart Set Entry & 4-Level RIR:** Entering weight/reps automatically pre-fills subsequent sets (tap to clear & overwrite in one tap) alongside `Easy` (`4+ RIR`), `Medium` (`2-3 RIR`), `Hard` (`1 RIR`), and `Failure` (`0 RIR`).
- **Double Progression + RIR Suggestions:** Shows one-tap weight/rep targets based on your previous sets, target rep range, and RIR (full trigger, peak-set trigger, or consolidation).
- **Notification Shade Rest Timer:** Checking off a set starts your exercise rest countdown both in-app and in the Android notification shade with live **-30s / +30s / Skip** buttons and exact-alarm completion alerts.
- **Interactive History Calendar:** Monthly calendar highlighting workout days—tap any highlighted day to jump straight to that session.
- **Workout-Filtered Analytics:** Filter stats by a specific workout template (or browse all exercises) to view Max Weight, Estimated 1RM (Epley), Volume charts, PRs, and RIR distribution.
- **JSON Backup (Import / Export):** Export your entire SQLite database to a single JSON file or import a ready-made program like [`ppl-upper-program.json`](./ppl-upper-program.json) from the **Stats** tab.

---

## Download APK (GitHub Releases)

1. Go to the [**Releases**](https://github.com/cess4s/No-BS-Gym-Tracker/releases) page.
2. Download the `.apk` file attached to the latest release onto your Android phone and install it.

---

## Local Development

```bash
npm install
npm run typecheck
npx expo start
```

## Building a Release APK

### Option 1: Automated via GitHub Actions (Recommended)
Push a version tag (for example `v1.0.1`), and `.github/workflows/release-apk.yml` will build a release `.apk` on Ubuntu and attach it to a new GitHub Release automatically:

```bash
git tag v1.0.1
git push origin v1.0.1
```

### Option 2: Cloud Build via Expo EAS
```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```
