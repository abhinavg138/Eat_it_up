/* ================================================================
   config.js — Game constants, palettes, quest definitions,
               and per-device performance tier.
   Loads first; has no dependencies on other game files.
   ================================================================ */

'use strict';

// --- WORLD DIMENSIONS ---
const MAP_SIZE     = 3500;
const CHUNK_SIZE   = 150;
const INITIAL_RADIUS = 20;
const BOT_COUNT    = 9;   // preserved — user requirement
// Touch is direction-only. A modest mobile-only boost keeps joystick travel
// responsive without changing bot movement or any other game balance.
const MOBILE_MOVE_MULTIPLIER = 1.25;
// Keeps a large hole responsive on screen as the camera pulls out.
const MAX_ZOOM_SPEED_COMPENSATION = 2.5;

// --- PERFORMANCE TIER DETECTION ---
// Drives particle caps and shadow quality.
// HIGH   = desktop / powerful device (full effects)
// MEDIUM = mid-range Android (reduced shadows)
// LOW    = weak phone (minimal effects)
let PERF_TIER = 'HIGH';

(function detectPerfTier() {
    const ua       = navigator.userAgent;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(ua);
    if (!isMobile) { PERF_TIER = 'HIGH'; return; }

    const cores = navigator.hardwareConcurrency || 2;
    const mem   = navigator.deviceMemory || 2; // GB; may be undefined on some browsers

    if (cores >= 6 || mem >= 6) {
        PERF_TIER = 'MEDIUM'; // Even "HIGH" mobile gets MEDIUM — conservative for battery
    } else if (cores >= 4) {
        PERF_TIER = 'MEDIUM';
    } else {
        PERF_TIER = 'LOW';
    }
})();

// Per-tier render settings.
// Particle/text caps prevent unbounded accumulation and GC spikes.
const TIER_SETTINGS = {
    HIGH:   { maxParticles: 300, maxFloatTexts: 50,  shadows: true  },
    MEDIUM: { maxParticles: 150, maxFloatTexts: 30,  shadows: false },
    LOW:    { maxParticles:  80, maxFloatTexts: 15,  shadows: false },
};

// --- BIOME PALETTES ---
const PALETTES = {
    city:     { bg: '#d1d5db', road: '#4b5563', roadLine: '#9ca3af', hydrant: '#dc2626',
                house: ['#fca5a5','#93c5fd','#86efac','#fde047'],
                skyscraper: ['#64748b','#475569','#334155'] },
    park:     { bg: '#86efac', road: '#d2b48c', roadLine: '#a0522d', hydrant: '#a8a29e',
                house: ['#166534','#15803d','#14532d','#22c55e'],
                skyscraper: ['#451a03','#78350f','#92400e'] },
    scifi:    { bg: '#0f172a', road: '#1e293b', roadLine: '#38bdf8', hydrant: '#0ea5e9',
                house: ['#cbd5e1','#94a3b8','#64748b','#e0f2fe'],
                skyscraper: ['#334155','#475569','#0f172a'] },
    medieval: { bg: '#4d7c0f', road: '#78350f', roadLine: 'transparent', hydrant: '#8b5cf6',
                house: ['#a8a29e','#d6d3d1','#78716c','#f5f5f4'],
                skyscraper: ['#44403c','#57534e','#292524'] },
};

const BOT_RIMS = [
    '#ef4444','#3b82f6','#10b981','#f59e0b',
    '#ec4899','#06b6d4','#f97316','#8b5cf6','#14b8a6',
];

// --- QUEST DEFINITIONS ---
const DEFAULT_QUESTS = [
    { id: 'eatCars',   title: 'Traffic Menace', desc: 'Eat 50 Cars/Entities',         target: 50, reward: 150, xp: 50 },
    { id: 'comboKing', title: 'Combo King',     desc: 'Reach a 3.0x Combo',           target: 3,  reward: 200, xp: 60 },
    { id: 'playBR',    title: 'Survivor',       desc: 'Play 3 Battle Royale matches', target: 3,  reward: 250, xp: 75 },
    { id: 'eatTrain',  title: 'Unstoppable',    desc: 'Devour the Dynamic Train',     target: 1,  reward: 500, xp: 120 },
];
