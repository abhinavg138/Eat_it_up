/* ================================================================
   ui.js — HUD updates, leaderboard, and center alerts.
   Depends on: utils.js (getOrdinal), quests.js (updateQuest),
               game globals (holes, matchSettings, playerKills).
   ================================================================ */

'use strict';

// Cached DOM references — populated once by cacheUIElements()
const UI = {
    menuScreen:       null,
    hud:              null,
    gameOverScreen:   null,
    pauseScreen:      null,
    timerText:        null,
    scoreText:        null,
    massText:         null,
    leaderboardList:  null,
    modeStatusText:   null,
    comboMeter:       null,
    buffContainer:    null,
    centerAlert:      null,
    centerAlertTitle: null,
    centerAlertSub:   null,
    lbCurrentRank:    null,
    killCountText:    null,
    loadingScreen:    null,
    killCounter:      null,
};

function cacheUIElements() {
    UI.menuScreen       = document.getElementById('menuScreen');
    UI.hud              = document.getElementById('hud');
    UI.gameOverScreen   = document.getElementById('gameOverScreen');
    UI.pauseScreen      = document.getElementById('pauseScreen');
    UI.timerText        = document.getElementById('timerText');
    UI.scoreText        = document.getElementById('scoreText');
    UI.massText         = document.getElementById('massText');
    UI.leaderboardList  = document.getElementById('leaderboardList');
    UI.modeStatusText   = document.getElementById('modeStatusText');
    UI.comboMeter       = document.getElementById('comboMeter');
    UI.buffContainer    = document.getElementById('buffContainer');
    UI.centerAlert      = document.getElementById('centerAlert');
    UI.centerAlertTitle = document.getElementById('centerAlertTitle');
    UI.centerAlertSub   = document.getElementById('centerAlertSub');
    UI.lbCurrentRank    = document.getElementById('lbCurrentRank');
    UI.killCountText    = document.getElementById('killCountText');
    UI.loadingScreen    = document.getElementById('loadingScreen');
    UI.killCounter      = document.getElementById('killCounter');
}

function renderProgression() {
    const level = document.getElementById('menuLevelText');
    const fill = document.getElementById('menuXpFill');
    const text = document.getElementById('menuXpText');
    if (!level || !fill || !text) return;
    const needed = xpForLevel(progression.level);
    level.textContent = `LV. ${progression.level}`;
    fill.style.width = `${Math.min(100, progression.xp / needed * 100)}%`;
    text.textContent = `${progression.xp} / ${needed} XP`;
}

// Snapshot of the last leaderboard render — avoid DOM writes when unchanged
let _lastScoreSnapshot = '';
let _alertTimeout      = null;

function updateHUD() {
    const player = holes.find(h => h.isPlayer);
    if (!player || !player.alive) return;

    UI.scoreText.innerText = player.score;
    UI.massText.innerText  = Math.floor(player.area);

    // Combo meter
    if (player.comboMultiplier > 1.0) {
        UI.comboMeter.textContent  = `COMBO x${player.comboMultiplier.toFixed(1)}`;
        UI.comboMeter.style.opacity = '1';
    } else {
        UI.comboMeter.style.opacity = '0';
    }

    // Buff indicators
    let buffsHTML = '';
    if (player.buffs.frenzy > 0) buffsHTML += '<span class="buff-tag buff-tag--frenzy">FRENZY</span>';
    UI.buffContainer.innerHTML = buffsHTML;

    // Leaderboard — rebuild only when score order changes
    const sorted   = [...holes].sort((a, b) => b.score - a.score);
    const snapshot = sorted.map(h => `${h.id}:${h.score}:${h.alive}`).join('|');
    const pIdx     = sorted.findIndex(h => h.isPlayer);

    UI.lbCurrentRank.innerText = player.alive ? `You: ${getOrdinal(pIdx + 1)}` : 'Eliminated';

    if (snapshot !== _lastScoreSnapshot) {
        _lastScoreSnapshot = snapshot;

        // FIX: Original code used innerHTML += inside a loop, causing O(n²)
        // DOM reparsing. Fix: build string array, set innerHTML once.
        const parts = [];
        sorted.forEach((h, i) => {
            if (!h.alive && matchSettings.mode === 'br') return;
            const me = h.isPlayer;
            parts.push(
                `<div class="lb-row${me ? ' lb-row--me' : ''}">` +
                `<div class="lb-left"><span class="lb-rank">${i + 1}.</span>` +
                `<span class="lb-name${me ? ' lb-name--me' : ''}">${me ? 'YOU' : 'Bot ' + h.id}</span></div>` +
                `<span class="lb-score${me ? ' lb-score--me' : ''}">${h.score}</span>` +
                `</div>`
            );
        });
        UI.leaderboardList.innerHTML = parts.join('');
    }
}

function spawnAlert(title, sub) {
    UI.centerAlertTitle.innerText = title;
    UI.centerAlertSub.innerText   = sub;
    UI.centerAlert.style.opacity  = '1';
    if (_alertTimeout) clearTimeout(_alertTimeout);
    _alertTimeout = setTimeout(() => { UI.centerAlert.style.opacity = '0'; }, 2000);
}
