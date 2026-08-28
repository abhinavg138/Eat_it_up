/* Persistent progression and career statistics. Cosmetic rewards are visual-only. */
'use strict';

const PROGRESSION_KEY = 'eatitup_progression_v1';
const CAREER_KEY = 'eatitup_career_v1';
const DEFAULT_PROGRESSION = { xp: 0, level: 1, unlockedBadges: ['Rookie'], equippedBadge: 'Rookie' };
const DEFAULT_CAREER = {
    matches: 0, wins: 0, bestScore: 0, largestMass: 0, objectsEaten: 0,
    carsEaten: 0, buildingsEaten: 0, botsEliminated: 0, bestCombo: 1,
    longestMatch: 0, biomes: {}
};

function safeJsonParse(key, fallback) {
    try {
        const item = localStorage.getItem(key);
        return item ? JSON.parse(item) : fallback;
    } catch (e) {
        return fallback;
    }
}

let progression = { ...DEFAULT_PROGRESSION, ...safeJsonParse(PROGRESSION_KEY, {}) };
let career = { ...DEFAULT_CAREER, ...safeJsonParse(CAREER_KEY, {}) };

function xpForLevel(level) { return 100 + (level - 1) * 40; }
function saveProgression() { localStorage.setItem(PROGRESSION_KEY, JSON.stringify(progression)); }
function saveCareer() { localStorage.setItem(CAREER_KEY, JSON.stringify(career)); }

function grantXP(amount, source = 'MATCH') {
    if (!amount) return;
    progression.xp += Math.max(0, Math.floor(amount));
    let leveledUp = false;
    while (progression.xp >= xpForLevel(progression.level)) {
        progression.xp -= xpForLevel(progression.level);
        progression.level++;
        leveledUp = true;
        // Simple, cosmetic-only milestone badges.
        if (progression.level === 3) progression.unlockedBadges.push('City Eater');
        if (progression.level === 5) progression.unlockedBadges.push('Combo Star');
    }
    saveProgression();
    if (typeof renderProgression === 'function') renderProgression();
    if (leveledUp && typeof spawnAlert === 'function') spawnAlert(`LEVEL ${progression.level}!`, 'New cosmetic badge unlocked');
}

function recordMatchResult(result) {
    career.matches++;
    if (result.rank === 1) career.wins++;
    career.bestScore = Math.max(career.bestScore, result.score);
    career.largestMass = Math.max(career.largestMass, result.mass);
    career.objectsEaten += result.objects;
    career.carsEaten += result.cars;
    career.buildingsEaten += result.buildings;
    career.botsEliminated += result.kills;
    career.bestCombo = Math.max(career.bestCombo, result.bestCombo);
    career.longestMatch = Math.max(career.longestMatch, result.duration);
    career.biomes[result.biome] = (career.biomes[result.biome] || 0) + 1;
    saveCareer();
}

function favoriteBiome() {
    const entries = Object.entries(career.biomes);
    return entries.length ? entries.sort((a, b) => b[1] - a[1])[0][0] : '—';
}
