# No BS GymTracker

An offline-first, dark-mode Android workout tracker built with React Native, Expo, and SQLite. Zero accounts, zero ads, zero clutter.

## Features
- **Exercise Library:** Filter by muscle group, search, create, edit, and delete exercises.
- **Ordered Workout Templates:** Build custom routines in your exact exercise order with configurable default sets (defaults to **3 sets**).
- **Live or Past-Date Logging:** Start a live session for today or pick any past date from the calendar.
- **Per-Set Weight, Reps & 4-Level RIR:**
  - `Easy` (`4+ RIR`)
  - `Medium` (`2-3 RIR`)
  - `Hard` (`1 RIR`)
  - `Failure` (`0 RIR`)
- **Rest Timer (Live Mode):** Automatically starts a **2:00** countdown when you check off a set, with **+30s / -30s / 2:00 / Skip** controls and local notification/haptics.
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
