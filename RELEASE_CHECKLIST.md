# Eat It Up — Release Checklist & Runbook 📋

This runbook guides maintainers through releasing a new public version of **Eat It Up** on GitHub.

---

## 1. Pre-Release Quality Verification

Before cutting a release, verify the following checks:

- [ ] **Asset Integrity:** Verify `index.html` loads all scripts from `js/` with zero missing file errors.
- [ ] **Zero Network Calls:** Confirm no external CDN links or internet permissions are active.
- [ ] **Orientation & Layout:** Confirm the application is locked to portrait and renders edge-to-edge without overflowing system bars.
- [ ] **Audio Subsystem:** Test sound effects (eat, powerup, hazard, click, train, game over) and biome-specific background music toggle.
- [ ] **Lifecycle Handling:** Test backgrounding the app (Home button / App switch) during a match:
  - Game automatically pauses.
  - Joystick releases/clears direction.
  - Resuming continues seamlessly without physics delta-time jumps.
- [ ] **Game Modes:** Verify classic (60s), extended (120s), and Battle Royale (shrinking ring & player elimination) end cleanly.
- [ ] **Persistence:** Verify coins, XP levels, daily quests, and career statistics persist across match restarts.

---

## 2. Version Bump

1. Open `app/build.gradle.kts`:
   - Increment `versionCode` (integer, e.g. `1` → `2`).
   - Update `versionName` (semantic version, e.g. `"1.0.0"` → `"1.0.1"` or `"1.1.0"`).
2. Update `CHANGELOG.md` with release notes under the new version header.
3. Verify the build compiles cleanly:
   ```bash
   ./gradlew assembleDebug
   ```

---

## 3. Generate Signed Release Artifacts

### Option A: Building Signed APK via Environment Variables
```bash
export RELEASE_KEYSTORE_PATH="/path/to/release.keystore"
export RELEASE_KEYSTORE_PASSWORD="<store_password>"
export RELEASE_KEY_ALIAS="<key_alias>"
export RELEASE_KEY_PASSWORD="<key_password>"

./gradlew assembleRelease
```
Output location:
`app/build/outputs/apk/release/app-release.apk`

### Option B: Building Android App Bundle (AAB for Google Play if desired)
```bash
./gradlew bundleRelease
```
Output location:
`app/build/outputs/bundle/release/app-release.aab`

---

## 4. Physical Device Sanity Test

Install the signed release APK directly onto a physical Android test device:
```bash
adb install -r app/build/outputs/apk/release/app-release.apk
```
- [ ] App launches with loading screen transition.
- [ ] Frame rate is smooth (60 FPS on supported hardware).
- [ ] Virtual joystick responds accurately across touch drag.
- [ ] Pausing via hardware back gesture works cleanly.
- [ ] Match end screen displays accurate stats and rewards.

---

## 5. Git Tag & GitHub Release Publication

1. **Commit and Tag:**
   ```bash
   git add .
   git commit -m "chore: release v1.0.0"
   git tag -a v1.0.0 -m "Release v1.0.0"
   git push origin main --tags
   ```

2. **Create GitHub Release:**
   - Go to the repository on GitHub → **Releases** → **Draft a new release**.
   - Select tag: `v1.0.0`.
   - Title: `Eat It Up v1.0.0 — Public Release`.
   - Description: Copy summary notes from `CHANGELOG.md`.
   - Attach binary asset: Drag and drop `app-release.apk` (or `app-debug.apk`).
   - Click **Publish release**.
