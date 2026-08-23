/* ================================================================
   audio.js — Web Audio API synthesizer and background music.
   Depends on: config.js (PERF_TIER), game globals (gameActive,
               isPaused, matchSettings) — used inside function bodies
               only, so load-order is not an issue.
   ================================================================ */

'use strict';

let audioCtx      = null;
let soundsEnabled = true;
let musicEnabled  = true;
let bgmStep       = 0;
let nextNoteTime  = 0;

/**
 * BGM scheduler handle.
 * FIX: Original code used requestAnimationFrame for BGM scheduling,
 * creating a second rAF loop that ran alongside the game loop. This was
 * never cancelled on restart, causing duplicate loops to accumulate.
 * Fix: Use setTimeout (~50ms interval), which is the correct Web Audio
 * API look-ahead pattern. Audio scheduling only needs ~20Hz updates.
 */
let bgmTimer = null;

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

function toggleMusic() {
    initAudio();
    musicEnabled = !musicEnabled;
    document.getElementById('musicOnIcon').classList.toggle('hidden', !musicEnabled);
    document.getElementById('musicOffIcon').classList.toggle('hidden',  musicEnabled);
    if (musicEnabled && gameActive && !isPaused) {
        nextNoteTime = audioCtx.currentTime + 0.1;
        scheduleBGM();
    } else {
        stopBGM();
    }
}

function toggleSfx() {
    initAudio();
    soundsEnabled = !soundsEnabled;
    document.getElementById('sfxOnIcon').classList.toggle('hidden', !soundsEnabled);
    document.getElementById('sfxOffIcon').classList.toggle('hidden',  soundsEnabled);
    playSound('click');
}

function scheduleBGM() {
    if (!musicEnabled || !gameActive || isPaused || !audioCtx) return;

    while (nextNoteTime < audioCtx.currentTime + 0.1) {
        const osc  = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = matchSettings.biome === 'scifi' ? 'square' : 'sawtooth';

        let freqs;
        if      (matchSettings.biome === 'scifi')    freqs = [55.00, 55.00, 65.41, 49.00];
        else if (matchSettings.biome === 'park')     freqs = [73.42, 73.42, 82.41, 98.00];
        else if (matchSettings.biome === 'medieval') freqs = [65.41, 65.41, 58.27, 55.00];
        else                                          freqs = [65.41, 65.41, 77.78, 58.27];

        osc.frequency.value = freqs[Math.floor(bgmStep / 2) % 4];
        if (bgmStep % 2 === 1 && Math.random() > 0.3) osc.frequency.value *= 2;

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        gain.gain.setValueAtTime(0.04, nextNoteTime);
        gain.gain.exponentialRampToValueAtTime(0.001, nextNoteTime + 0.2);
        osc.start(nextNoteTime);
        osc.stop(nextNoteTime + 0.2);

        bgmStep++;
        nextNoteTime += 0.25;
    }

    bgmTimer = setTimeout(scheduleBGM, 50); // 20Hz scheduling — sufficient for audio look-ahead
}

/** Cancel the BGM scheduler safely. */
function stopBGM() {
    if (bgmTimer !== null) {
        clearTimeout(bgmTimer);
        bgmTimer = null;
    }
}

function playSound(type, size = 1) {
    if (!audioCtx || !soundsEnabled) return;
    const now      = audioCtx.currentTime;
    const osc      = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    switch (type) {
        case 'eat':
            osc.type = 'sine';
            const freq = Math.max(100, 600 - size * 5);
            osc.frequency.setValueAtTime(freq, now);
            osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + 0.1);
            gainNode.gain.setValueAtTime(0.1, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
            osc.start(now); osc.stop(now + 0.1);
            break;
        case 'powerup':
            osc.type = 'square';
            osc.frequency.setValueAtTime(400, now);
            osc.frequency.setValueAtTime(600, now + 0.1);
            osc.frequency.setValueAtTime(800, now + 0.2);
            gainNode.gain.setValueAtTime(0.1, now);
            gainNode.gain.linearRampToValueAtTime(0, now + 0.3);
            osc.start(now); osc.stop(now + 0.3);
            break;
        case 'hazard':
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.exponentialRampToValueAtTime(50, now + 0.3);
            gainNode.gain.setValueAtTime(0.2, now);
            gainNode.gain.linearRampToValueAtTime(0, now + 0.3);
            osc.start(now); osc.stop(now + 0.3);
            break;
        case 'click':
            osc.type = 'sine';
            osc.frequency.setValueAtTime(800, now);
            osc.frequency.exponentialRampToValueAtTime(1200, now + 0.05);
            gainNode.gain.setValueAtTime(0.1, now);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
            osc.start(now); osc.stop(now + 0.05);
            break;
        case 'train':
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(120, now);
            osc.frequency.setValueAtTime(110, now + 0.8);
            gainNode.gain.setValueAtTime(0.2, now);
            gainNode.gain.linearRampToValueAtTime(0, now + 1.5);
            osc.start(now); osc.stop(now + 1.5);
            break;
        case 'gameover':
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.exponentialRampToValueAtTime(50, now + 1);
            gainNode.gain.setValueAtTime(0.3, now);
            gainNode.gain.linearRampToValueAtTime(0, now + 1);
            osc.start(now); osc.stop(now + 1);
            break;
    }
}
