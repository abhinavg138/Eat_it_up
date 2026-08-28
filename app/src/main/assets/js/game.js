/* ================================================================
   game.js — Core game state, canvas, game loop, and lifecycle.
   Loads second-to-last (before main.js).
   Defines the globals that all other modules reference at runtime.
   ================================================================ */

'use strict';

// ---- CANVAS SETUP -----------------------------------------------
const canvas = document.getElementById('gameCanvas');
const ctx    = canvas.getContext('2d', { alpha: false });

// ---- DISPLAY STATE ----------------------------------------------
let dpr      = 1;
let logicalW = 0;
let logicalH = 0;

// Deduplicate resize events from both window.resize and visualViewport.resize.
let _resizeW = 0, _resizeH = 0;

/**
 * Fit the canvas to the window, applying devicePixelRatio (capped at 2)
 * so the game is sharp on high-DPI Android screens.
 *
 * FIX (DPR): Original used canvas.width = window.innerWidth directly.
 * On a 3× DPI phone this renders 1/3 the pixels the screen can show,
 * making everything blurry. We cap at 2× (not 3×) to balance
 * quality vs. GPU fill-rate cost.
 *
 * FIX (deduplicate): window 'resize' and visualViewport 'resize' both
 * fire on the same event in some Android WebView versions, causing a
 * double-resize. Guard with a size comparison.
 */
function resizeCanvas() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w === _resizeW && h === _resizeH) return;
    _resizeW = w; _resizeH = h;

    dpr      = Math.min(window.devicePixelRatio || 1, 2); // cap at 2×
    logicalW = w;
    logicalH = h;
    canvas.width         = Math.floor(logicalW * dpr);
    canvas.height        = Math.floor(logicalH * dpr);
    canvas.style.width   = logicalW + 'px';
    canvas.style.height  = logicalH + 'px';
}

// ---- GAME STATE -------------------------------------------------
let gameActive  = false;
let isPaused    = false;
let gameTime    = 0;
let matchElapsed = 0;
let lastTime    = 0;
let animationId = null;

let cameraX = MAP_SIZE / 2;
let cameraY = MAP_SIZE / 2;
let zoom    = 1;

let holes          = [];
let movingEntities = [];
let powerups       = [];
let particles      = [];
let floatingTexts  = [];

/**
 * Dynamic spatial hash for moving entities.
 * Rebuilt each physics frame after positions update.
 * Allows O(nearby) collision detection instead of O(N=300) flat scan.
 */
let movingSpatialHash = {};

let dynamicTrain = null;
let airdrops     = [];
let playerKills  = 0;

let matchSettings = {
    mode:     'classic',
    biome:    'city',
    brRadius: MAP_SIZE,
};

// Persist across matches
let totalCoins = parseInt(localStorage.getItem('holeio_coins') || '0', 10);
if (isNaN(totalCoins) || totalCoins < 0) totalCoins = 0;
let equippedSkin = 'classic';

// ---- MOVING ENTITY SPATIAL HASH ---------------------------------
function rebuildMovingSpatialHash() {
    movingSpatialHash = {};
    for (const e of movingEntities) {
        if (!e.active) continue;
        const key = Math.floor(e.x / CHUNK_SIZE) + ',' + Math.floor(e.y / CHUNK_SIZE);
        if (!movingSpatialHash[key]) movingSpatialHash[key] = [];
        movingSpatialHash[key].push(e);
    }
}

// ---- GENERATE MAP -----------------------------------------------
function generateMap() {
    movingEntities = [];
    powerups       = [];
    particles      = [];
    floatingTexts  = [];

    generateMapStatics(); // world.js — builds staticProps + spatialHash

    const BLOCK = 300;

    // 300 moving entities: cars + pedestrians — count preserved per requirement
    for (let i = 0; i < 300; i++) {
        let cx, cy, vx, vy, angle;
        const isCar = Math.random() > 0.3;
        if (Math.random() > 0.5) {
            cy    = Math.floor(randomRange(0, MAP_SIZE / BLOCK)) * BLOCK;
            cx    = randomRange(0, MAP_SIZE);
            vx    = Math.random() > 0.5 ? (isCar ? 120 : 40) : (isCar ? -120 : -40);
            vy    = 0;
            cy   += vx > 0 ? (isCar ? 25 : 40) : (isCar ? -25 : -40);
            angle = vx > 0 ? 0 : Math.PI;
        } else {
            cx    = Math.floor(randomRange(0, MAP_SIZE / BLOCK)) * BLOCK;
            cy    = randomRange(0, MAP_SIZE);
            vx    = 0;
            vy    = Math.random() > 0.5 ? (isCar ? 120 : 40) : (isCar ? -120 : -40);
            cx   += vy > 0 ? (isCar ? -25 : -40) : (isCar ? 25 : 40);
            angle = vy > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        const e = new Prop(cx, cy, isCar ? 'car' : 'ped', isCar ? 24 : 8, isCar ? '#ef4444' : '#fca5a5');
        e.vx = vx; e.vy = vy; e.angle = angle;
        movingEntities.push(e);
    }

    // 30 powerups
    for (let i = 0; i < 30; i++) {
        powerups.push(new Powerup(
            randomRange(200, MAP_SIZE - 200),
            randomRange(200, MAP_SIZE - 200),
            Math.random() > 0.5 ? 'magnet' : 'frenzy'
        ));
    }
}

// ---- ENTITY UPDATE (physics) ------------------------------------
function updateEntitiesAndParticles(dt) {
    const sdt = dt / 1000;

    // Move entities, ped flee logic
    for (const e of movingEntities) {
        if (!e.active) continue;
        if (e.type === 'ped') {
            for (const h of holes) {
                if (!h.alive) continue;
                if (distSq(e.x, e.y, h.x, h.y) < (h.radius + 150) ** 2) {
                    e.vx += (e.x - h.x) * 0.1;
                    e.vy += (e.y - h.y) * 0.1;
                    const spd = Math.sqrt(e.vx * e.vx + e.vy * e.vy);
                    if (spd > 100) { e.vx = (e.vx / spd) * 100; e.vy = (e.vy / spd) * 100; }
                }
            }
        }
        e.x += e.vx * sdt;
        e.y += e.vy * sdt;
        // World-wrap so entities loop around indefinitely
        if (e.x < -50)           e.x = MAP_SIZE + 50;
        if (e.x > MAP_SIZE + 50) e.x = -50;
        if (e.y < -50)           e.y = MAP_SIZE + 50;
        if (e.y > MAP_SIZE + 50) e.y = -50;
    }

    rebuildMovingSpatialHash();

    // Particle + floating text pool updates
    for (const p of particles)      if (p._alive) p.update(sdt);
    for (const t of floatingTexts)  if (t._alive) t.update(sdt);
    recycleDeadObjects(); // entities.js — returns dead instances to pool
}

// ---- MAIN GAME LOOP ---------------------------------------------
function gameLoop(timestamp) {
    if (!gameActive) return;

    // FIX (dt clamp): Clamp to 100ms max.
    // After Android background/resume, lastTime can be thousands of ms behind,
    // which without clamping teleports all physics by seconds in one frame.
    const rawDt = lastTime > 0 ? timestamp - lastTime : 16;
    lastTime    = timestamp;
    const dt    = clampDt(rawDt);

    animationId = requestAnimationFrame(gameLoop);

    if (isPaused) return; // keep loop alive but skip simulation + render
    matchElapsed += dt / 1000;

    // --- Mode timer / win condition ---
    if (matchSettings.mode !== 'br') {
        gameTime -= dt / 1000;
        const secs = Math.ceil(gameTime);
        if (secs <= 0) { UI.timerText.innerText = '0:00'; endGame(); return; }
        const m = Math.floor(secs / 60), s = secs % 60;
        UI.timerText.innerText = `${m}:${s.toString().padStart(2, '0')}`;
        if (secs <= 10) UI.timerText.classList.add('timer--warning');
        else            UI.timerText.classList.remove('timer--warning');
    } else {
        matchSettings.brRadius -= (dt / 1000) * 15;
        const alive = holes.filter(h => h.alive).length;
        UI.modeStatusText.innerText = `Players Left: ${alive}`;
        const playerAlive = holes.find(h => h.isPlayer)?.alive ?? false;
        if (!playerAlive || alive <= 1) { endGame(); return; }
    }

    // --- Random events ---
    if (Math.random() < 0.001 && !dynamicTrain.active) dynamicTrain.spawn();
    if (Math.random() < 0.0005 && airdrops.length === 0) {
        const a = new Airdrop(); a.spawn(); airdrops.push(a);
    }

    // --- Simulation ---
    dynamicTrain.update(dt);
    for (let i = airdrops.length - 1; i >= 0; i--) {
        airdrops[i].update(dt);
        if (!airdrops[i].active) airdrops.splice(i, 1);
    }
    updateEntitiesAndParticles(dt);
    for (const h of holes) h.update(dt);

    // HUD — throttled to ~10% of frames (reduces DOM writes)
    if (Math.random() < 0.1) updateHUD();

    // --- Camera smoothing ---
    const player = holes.find(h => h.isPlayer);
    if (player && player.alive) {
        cameraX += (player.x - cameraX) * 0.1;
        cameraY += (player.y - cameraY) * 0.1;
        const targetZoom = Math.max(0.3, Math.min(1.0, 35 / player.radius));
        zoom += (targetZoom - zoom) * 0.05;
    }

    // --- Render ---
    renderFrame(timestamp);
}

// ---- START GAME -------------------------------------------------
function startGame() {
    initAudio();
    playSound('click');

    UI.menuScreen.classList.add('hidden');
    UI.gameOverScreen.classList.add('hidden');
    UI.loadingScreen.classList.remove('hidden');

    setTimeout(() => {
        matchSettings.mode     = document.getElementById('modeSelect').value;
        matchSettings.biome    = document.getElementById('biomeSelect').value;
        matchSettings.brRadius = MAP_SIZE * 0.8;

        if (matchSettings.mode === 'br') updateQuest('playBR', 1);

        generateMap();
        dynamicTrain = new DynamicTrain();
        airdrops     = [];
        playerKills  = 0;
        matchElapsed = 0;
        _lastScoreSnapshot = '';  // force full leaderboard rebuild (ui.js global)
        UI.killCountText.innerText = '0';

        holes = [];
        holes.push(new Hole('Player', true, MAP_SIZE / 2, MAP_SIZE / 2, '#a855f7', equippedSkin));
        const allSkins = ['classic','fire','galaxy','rainbow','monster','donut'];
        for (let i = 0; i < BOT_COUNT; i++) {
            holes.push(new Hole(
                i + 1, false,
                randomRange(100, MAP_SIZE - 100),
                randomRange(100, MAP_SIZE - 100),
                BOT_RIMS[i],
                allSkins[randomInt(0, allSkins.length)]
            ));
        }

        gameTime = matchSettings.mode === 'extended' ? 120 : matchSettings.mode === 'classic' ? 60 : 0;

        if (matchSettings.mode === 'br') {
            UI.timerText.classList.add('hidden');
            UI.modeStatusText.classList.remove('hidden');
            UI.killCounter.classList.remove('hidden');
            spawnAlert('BATTLE ROYALE', 'Last Hole Standing');
        } else {
            UI.timerText.classList.remove('hidden');
            UI.timerText.classList.remove('timer--warning');
            UI.modeStatusText.classList.add('hidden');
            UI.killCounter.classList.add('hidden');
        }

        gameActive = false;
        isPaused   = false;

        // FIX: Cancel any running BGM loop and any running rAF loop
        // before starting new ones. Without this, restarting the game
        // would stack duplicate scheduler calls.
        stopBGM();
        if (animationId !== null) {
            cancelAnimationFrame(animationId);
            animationId = null;
        }

        // FIX: Set lastTime to current performance.now() so the FIRST
        // frame's dt is ~16ms not thousands of ms.
        lastTime    = performance.now();
        bgmStep     = 0;
        cameraX     = MAP_SIZE / 2;
        cameraY     = MAP_SIZE / 2;
        zoom        = 1;

        if (musicEnabled && audioCtx) {
            nextNoteTime = audioCtx.currentTime + 0.1;
            scheduleBGM();
        }

        runCountdown();
    }, 250);
}

function runCountdown() {
    const title = document.querySelector('.loading-title');
    const steps = ['3', '2', '1', 'GO!'];
    let index = 0;
    UI.loadingScreen.classList.remove('hidden');
    const tick = () => {
        title.textContent = steps[index];
        if (index++ < steps.length - 1) {
            setTimeout(tick, 550);
            return;
        }
        setTimeout(() => {
            title.textContent = 'Generating World';
            UI.loadingScreen.classList.add('hidden');
            UI.hud.classList.remove('hidden');
            gameActive = true;
            lastTime = performance.now();
            animationId = requestAnimationFrame(gameLoop);
        }, 350);
    };
    tick();
}

// ---- END GAME ---------------------------------------------------
function endGame() {
    gameActive = false;
    stopBGM();
    if (animationId !== null) { cancelAnimationFrame(animationId); animationId = null; }
    playSound('gameover');
    UI.hud.classList.add('hidden');
    UI.gameOverScreen.classList.remove('hidden');

    const player = holes.find(h => h.isPlayer);
    const activeRanked = [...holes].filter(h => h.alive).sort((a, b) => b.score - a.score);
    const rank = matchSettings.mode === 'br' && !player.alive
        ? activeRanked.length + 1
        : activeRanked.findIndex(h => h.isPlayer) + 1;

    const titleEl = document.getElementById('endGameTitle');
    if (!player.alive && matchSettings.mode === 'br') {
        titleEl.innerText  = 'ELIMINATED';
        titleEl.className  = 'end-title end-title--eliminated';
    } else {
        titleEl.innerText  = 'MATCH OVER';
        titleEl.className  = 'end-title end-title--over';
    }

    document.getElementById('finalRankText').innerText  = `You placed #${rank}`;
    document.getElementById('finalScoreText').innerText = player.score.toLocaleString();
    document.getElementById('finalMassText').innerText = Math.floor(player.area).toLocaleString();
    document.getElementById('finalEatenText').innerText = player.objectsEaten;
    document.getElementById('finalCarsText').innerText = player.carsEaten;
    document.getElementById('finalBuildingsText').innerText = player.buildingsEaten;
    document.getElementById('finalKillsText').innerText = player.botsEliminated;
    document.getElementById('finalComboText').innerText = `x${player.bestCombo.toFixed(1)}`;
    const duration = Math.floor(matchElapsed);
    document.getElementById('finalDurationText').innerText = `${Math.floor(duration / 60)}:${(duration % 60).toString().padStart(2, '0')}`;

    let earned = Math.floor(player.score / 50);
    if (rank === 1) earned += 50;
    totalCoins += earned;
    localStorage.setItem('holeio_coins', totalCoins.toString());
    document.getElementById('earnedCoinsText').innerText = `+${earned}`;
    const xpEarned = Math.floor(25 + player.score / 80 + (rank === 1 ? 40 : 0));
    document.getElementById('earnedXpText').innerText = `+${xpEarned} XP`;
    grantXP(xpEarned, 'MATCH');
    recordMatchResult({ rank, score: player.score, mass: Math.floor(player.area), objects: player.objectsEaten,
        cars: player.carsEaten, buildings: player.buildingsEaten, kills: player.botsEliminated,
        bestCombo: player.bestCombo, duration, biome: matchSettings.biome });
    document.getElementById('menuCoinsText').innerText   = totalCoins;
}

// ---- PAUSE ------------------------------------------------------
function togglePause() {
    if (!gameActive) return;
    playSound('click');
    isPaused = !isPaused;

    if (isPaused) {
        UI.pauseScreen.classList.remove('hidden');
        resetJoystick();
        stopBGM();
    } else {
        UI.pauseScreen.classList.add('hidden');
        // FIX: Reset lastTime so the first resumed frame has a normal dt,
        // not the full pause duration.
        lastTime = performance.now();
        if (musicEnabled && audioCtx) {
            nextNoteTime = audioCtx.currentTime + 0.1;
            scheduleBGM();
        }
    }
}

// ---- QUIT TO MENU -----------------------------------------------
function quitToMenu() {
    playSound('click');
    stopBGM();
    gameActive = false;
    isPaused   = false;
    if (animationId !== null) { cancelAnimationFrame(animationId); animationId = null; }
    UI.pauseScreen.classList.add('hidden');
    UI.hud.classList.add('hidden');
    UI.gameOverScreen.classList.add('hidden');
    UI.menuScreen.classList.remove('hidden');
    resetJoystick();
}
