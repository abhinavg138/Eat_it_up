# Changelog 📜

All notable changes to the **Eat It Up** Android project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0] - 2026-08-29

### Added
- **Game Modes:** Classic (60s), Extended (120s), and Battle Royale (shrinking ring & elimination) game modes.
- **Biomes:** 4 diverse map themes (City, Park, Sci-Fi, Medieval) with custom color palettes and architectural structures.
- **Skins:** 6 visual skins (Classic, Fire, Galaxy, Rainbow, Monster with rotating teeth, and Donut with sprinkles).
- **Dynamic Events:** Real-time Dynamic Train obstacle, Airdrop crates, powerup spawns (Speed Frenzy, Mass Bump), and explosive hazard barrels.
- **Progression & Quests:** Daily quest system with coin & XP rewards, leveling progression with unlockable badges, and comprehensive career stats tracking.
- **Synthesized Audio:** Built-in Web Audio API sound effects and procedural background music for all 4 biomes (100% offline).
- **Mobile Touch Controls:** Dynamic floating virtual joystick with thumb tracking, camera zoom speed compensation, and graceful touch release handling.
- **Android Integration:**
  - Locked vertical portrait orientation.
  - Immersive edge-to-edge rendering with transient system bar auto-hiding.
  - Automatic game pausing and joystick state resetting on Android activity backgrounding (`onPause`/`onResume`).
  - Android Logcat console bridge for JavaScript debugging (`WebChromeClient`).
  - Hardware back gesture mapped to pause/resume toggle.
- **CI/CD & Release Infrastructure:**
  - GitHub Actions workflow (`.github/workflows/build.yml`) for automated debug APK compilation with Java 17 and artifact publishing.
  - Optional release signing configuration supporting environment variable keystore injections.
  - Zero-permission Android manifest for privacy and security.
  - Comprehensive `.gitignore` protecting build outputs, local SDK paths, and keystore secrets.
  - Detailed `README.md` and `RELEASE_CHECKLIST.md` release runbook.

### Performance & Optimizations
- **Capped DPR:** Device Pixel Ratio clamped to 2.0x to optimize GPU fill-rate on high-density mobile screens.
- **Viewport Culling:** Background fills, road lines, static props, moving entities, particles, and powerups culled outside the visible viewport rectangle.
- **2D Spatial Hashing:** Chunk-based spatial partitioning for static structures and real-time rebuilt spatial hash for dynamic entities.
- **Object Pooling:** Low-garbage recycling for particles and floating score indicators.
- **Web Audio Scheduler:** Replaced frame-locked rAF audio scheduling with 20Hz `setTimeout` look-ahead scheduler.
- **Delta-Time Clamping:** Simulation dt clamped to 100ms max to prevent physics teleportation after backgrounding or app switching.
