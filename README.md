# Eat It Up 🕳️

A fast-paced, arcade-style mobile black hole game built for Android using an offline-first **Android WebView + HTML5 Canvas** architecture. Steer your hole, swallow everything in sight, grow larger, outwit AI bots, complete daily quests, and climb to the top of the leaderboard!

---

## 📸 Screenshots

> *Gameplay screenshots have not been added to the repository yet. To inspect the game locally, build and launch the debug APK on an Android device or emulator using the instructions below.*

---

## ✨ Features

- **🎮 3 Game Modes:**
  - **Classic:** 60-second timed race for maximum score and size.
  - **Extended:** 120-second extended city devourer session.
  - **Battle Royale:** Shrinking ring hazard, elimination combat, and last-hole-standing victory.
- **🌍 4 Unique Biomes:**
  - **City:** Asphalt grid, streetlights, fire hydrants, multi-story buildings, and skyscrapers.
  - **Park:** Lush green zones, stone pathways, and tree-lined groves.
  - **Sci-Fi:** Futuristic neon roadways, energy nodes, and cyber towers.
  - **Medieval:** Cobblestone paths, fortress turrets, and timber houses.
- **🎨 6 Distinct Hole Skins:**
  - Classic, Fire, Galaxy, Animated Rainbow, Monster (rotating teeth), and Donut with sprinkles.
- **⚡ Dynamic World Events:**
  - **Dynamic Train:** High-speed obstacle that damages smaller holes but yields massive points to giant holes.
  - **Supply Airdrops:** Drops high-value powerups across the map.
  - **Powerups:** Speed Frenzy and Mass Bump.
  - **Hazards:** Explosive barrels that stun and strip mass.
- **📜 Quests & Progression:**
  - Daily rotating quests (Traffic Menace, Combo King, Survivor, Unstoppable).
  - XP leveling system and career statistics tracking (all stored locally).
- **🕹️ Fluid Touch Controls:**
  - Dynamic floating virtual joystick that adapts to your thumb anywhere on the screen.
  - Camera zoom compensation ensuring comfortable thumb movement as your hole grows into a giant.
- **🔊 Procedural Synthesizer Audio:**
  - Web Audio API real-time sound effects and biome-themed chiptune background music (no external audio files needed).
- **🔒 Privacy & Offline Guarantee:**
  - **100% Offline:** All game HTML, CSS, JavaScript, and assets are packaged locally inside the APK (`file:///android_asset/`).
  - **Zero Permissions:** No `INTERNET` permission, zero ads, zero trackers, zero analytics, and zero external CDN calls.

---

## 🛠️ Tech Stack & Architecture

- **Native Wrapper:** Android `ComponentActivity` + Android `WebView` (`MainActivity.kt`)
- **Frontend Core:** Vanilla HTML5 Canvas 2D + Vanilla JavaScript (ES6+) + CSS3 (`app/src/main/assets/`)
- **Rendering & Performance Protections:**
  - Device Pixel Ratio capped at 2.0x for optimal GPU fill-rate and battery life.
  - Viewport-culled static map and road drawing.
  - 2D Spatial Hashing for both static structures and dynamic moving entities.
  - Memory-efficient Object Pooling for particles and floating score indicators.
  - Web Audio `setTimeout` look-ahead scheduler avoiding duplicate rendering frame locks.

---

## 📋 System Requirements

### For Android Users (Playing)
- **OS Version:** Android 12.0+ (API Level 31+)
- **Architecture:** `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`

### For Developers (Building)
- **JDK:** Java 17 (or Java 21)
- **Android SDK:** Compile SDK 36, Min SDK 31
- **Gradle:** 9.4.1+ (included via Gradle Wrapper)
- **Android Gradle Plugin (AGP):** 9.2.0

---

## 🚀 Building & Verifying the Project

### Option A: Building with Android Studio

1. Open **Android Studio** (Ladybug / Meerkat / newer).
2. Select **File → Open...** and choose the repository root folder (`Eat_it_up`).
3. Allow Gradle to sync dependencies.
4. Select your target device or emulator in the toolbar.
5. Click **Run ▶** (or press `Shift + F10`) to build and launch the debug app.

---

### Option B: Building via Command Line (Gradle Wrapper)

#### 1. Configure Java Environment
Make sure `JAVA_HOME` points to your JDK 17 (or Android Studio JBR):

**Windows (PowerShell):**
```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
```

**Linux / macOS (Bash):**
```bash
export JAVA_HOME="/path/to/jdk-17"
```

#### 2. Build Debug APK (For Testing)
```bash
# Windows
.\gradlew.bat assembleDebug

# Linux / macOS
chmod +x gradlew
./gradlew assembleDebug
```
The compiled debug APK will be generated at:
```
app/build/outputs/apk/debug/app-debug.apk
```

#### 3. Build Unsigned Release APK
```bash
# Windows
.\gradlew.bat assembleRelease

# Linux / macOS
./gradlew assembleRelease
```
The unsigned release APK will be generated at:
```
app/build/outputs/apk/release/app-release-unsigned.apk
```

#### 4. Optional Local JavaScript Syntax Check (Node.js)
```powershell
# PowerShell
Get-ChildItem "app/src/main/assets/js/*.js" | ForEach-Object { node -c $_.FullName }
```
```bash
# Bash
for f in app/src/main/assets/js/*.js; do node -c "$f"; done
```

---

## 🔑 Generating a Signed Release APK / AAB

To create a release-signed APK suitable for public distribution:

### 1. Create a Keystore (One-Time Setup)
Run `keytool` from your JDK installation:

```bash
keytool -genkey -v -keystore release.keystore -alias eatitup-key -keyalg RSA -keysize 2048 -validity 10000
```
*(Keep your keystore file and passwords safe. Never commit `.keystore` or `.jks` files to Git!)*

### 2. Configure Signing Environment Variables
Export the following environment variables before building:

**Windows (PowerShell):**
```powershell
$env:RELEASE_KEYSTORE_PATH = "C:\path\to\release.keystore"
$env:RELEASE_KEYSTORE_PASSWORD = "YourKeystorePassword"
$env:RELEASE_KEY_ALIAS = "eatitup-key"
$env:RELEASE_KEY_PASSWORD = "YourKeyPassword"
```

**Linux / macOS (Bash):**
```bash
export RELEASE_KEYSTORE_PATH="/path/to/release.keystore"
export RELEASE_KEYSTORE_PASSWORD="YourKeystorePassword"
export RELEASE_KEY_ALIAS="eatitup-key"
export RELEASE_KEY_PASSWORD="YourKeyPassword"
```

### 3. Build Signed Release APK
```bash
# Windows
.\gradlew.bat assembleRelease

# Linux / macOS
./gradlew assembleRelease
```
When signing variables are present, Gradle will automatically produce a signed release APK ready for distribution at:
```
app/build/outputs/apk/release/app-release.apk
```

---

## 📦 Release & CI Build Status

- **GitHub Releases:** No prebuilt `.apk` or `.aab` release has been published in **Releases** yet.
- **GitHub Actions CI (`.github/workflows/build.yml`):** Automatically validates the Gradle Wrapper and compiles `app-debug.apk` on pushes to `main` (artifacts are retained by GitHub Actions for 14 days).
- **Installing on Device:** Build `app-debug.apk` locally with `./gradlew assembleDebug` (or download a recent CI run artifact if within the 14-day retention window) and install via `adb install app/build/outputs/apk/debug/app-debug.apk` or device file transfer.

---

## ⚠️ Known Limitations

- **Single-Player Only:** AI bots are simulated locally; there is no online multiplayer networking.
- **Portrait Orientation:** The game layout and HUD are intentionally locked to vertical portrait orientation for one-handed mobile play.
- **Local Storage:** Career statistics and quest progress are stored in device-local storage and will reset if app data is cleared.
- **No Prebuilt Release Binary Yet:** No tagged GitHub Release APK/AAB is currently attached to the repository.

---

## 📄 License

This project is open source and licensed under the [MIT License](LICENSE).
