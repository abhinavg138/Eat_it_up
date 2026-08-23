/* ================================================================
   utils.js — Math helpers and general utilities.
   No dependencies on other game files.
   ================================================================ */

'use strict';

const randomRange = (min, max) => Math.random() * (max - min) + min;
const randomInt   = (min, max) => Math.floor(randomRange(min, max));
const distSq      = (x1, y1, x2, y2) => (x2 - x1) ** 2 + (y2 - y1) ** 2;

/**
 * Clamp delta-time to prevent simulation explosion after Android app-switch,
 * tab visibility change, or any pause longer than ~100ms.
 *
 * FIX: The original game loop had no dt clamping. After the app was
 * backgrounded (e.g., receiving a notification), the first resumed frame
 * would have dt = seconds, causing the entire simulation to teleport forward.
 */
function clampDt(dt) {
    return Math.min(Math.max(dt, 0), 100); // max 100ms (min 10 FPS effective)
}

/**
 * Returns an ordinal-suffix string for a rank number.
 * Examples: 1 → "1st", 2 → "2nd", 3 → "3rd", 4 → "4th"
 *
 * CRASH FIX: This function was called in updateHUD() but was never defined
 * anywhere in the original codebase, causing a ReferenceError thrown on
 * every HUD update (~6×/sec during gameplay), silently breaking the HUD.
 */
function getOrdinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
