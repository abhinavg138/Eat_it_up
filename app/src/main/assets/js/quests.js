/* ================================================================
   quests.js — Quest state, persistence, progress, and rendering.
   Depends on: config.js (DEFAULT_QUESTS), audio.js (playSound),
               game globals (totalCoins).
   Runs at script evaluation time for localStorage init
   (safe because config.js loads first).
   ================================================================ */

'use strict';

function safeParseQuests() {
    try {
        const item = localStorage.getItem('holeio_quests');
        return item ? JSON.parse(item) : {};
    } catch (e) {
        return {};
    }
}

const questDay = new Date().toDateString();
let questsData = safeParseQuests();
if (localStorage.getItem('holeio_quest_day') !== questDay) {
    questsData = {};
    try { localStorage.setItem('holeio_quest_day', questDay); } catch (e) {}
}
DEFAULT_QUESTS.forEach(q => {
    if (!questsData[q.id]) questsData[q.id] = { progress: 0, claimed: false };
});

function saveQuests() {
    localStorage.setItem('holeio_quests', JSON.stringify(questsData));
    renderQuests();
}

/**
 * Advance a quest by `amount`.
 * @param {string}  id
 * @param {number}  amount
 * @param {boolean} isMax — if true, use Math.max instead of += (for combo quest)
 */
function updateQuest(id, amount, isMax = false) {
    if (questsData[id].claimed) return;
    const def = DEFAULT_QUESTS.find(q => q.id === id);
    const wasComplete = questsData[id].progress >= def.target;
    if (isMax) questsData[id].progress = Math.max(questsData[id].progress, amount);
    else        questsData[id].progress = Math.min(questsData[id].progress + amount, def.target);
    saveQuests();
    if (!wasComplete && questsData[id].progress >= def.target && typeof spawnAlert === 'function') {
        spawnAlert('QUEST COMPLETE!', `${def.title} — claim your reward`);
    }
}

/** Called from HTML button onclick="claimQuest('id')" */
window.claimQuest = function (id) {
    playSound('click');
    if (questsData[id].claimed) return;
    const def = DEFAULT_QUESTS.find(q => q.id === id);
    if (questsData[id].progress >= def.target) {
        questsData[id].claimed = true;
        totalCoins += def.reward;
        localStorage.setItem('holeio_coins', totalCoins.toString());
        document.getElementById('menuCoinsText').innerText = totalCoins;
        playSound('powerup');
        grantXP(def.xp || 0, 'QUEST');
        saveQuests();
    }
};

/**
 * Rebuild the quest list DOM in one pass.
 * FIX: Original version appended innerHTML += inside a loop,
 * causing one full DOM reparse per quest item. Fix: build all HTML
 * as a string array and set innerHTML once.
 */
function renderQuests() {
    const list = document.getElementById('questsList');
    if (!list) return;

    const parts = DEFAULT_QUESTS.map(q => {
        const data  = questsData[q.id];
        const done  = data.progress >= q.target;
        const pct   = Math.min(100, (data.progress / q.target) * 100).toFixed(1);

        let action;
        if (data.claimed) {
            action = `<button disabled class="quest-btn quest-btn--claimed">Claimed</button>`;
        } else if (done) {
            action = `<button onclick="claimQuest('${q.id}')" class="quest-btn quest-btn--claim">Claim</button>`;
        } else {
            action = `<span class="quest-progress-label">${Math.floor(data.progress)}/${q.target}</span>`;
        }

        return `
        <div class="quest-item">
            <div class="quest-header">
                <span class="quest-title">${q.title}</span>
                <div class="quest-reward">
                    <svg class="quest-coin-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="12" cy="12" r="10" fill="#eab308"/><text x="12" y="16" font-size="10" text-anchor="middle" fill="#000" font-weight="bold">$</text>
                    </svg>
                    <span>${q.reward} coins · ${q.xp || 0} XP</span>
                </div>
            </div>
            <span class="quest-desc">${q.desc}</span>
            <div class="quest-footer">
                <div class="quest-bar"><div class="quest-bar-fill" style="width:${pct}%"></div></div>
                ${action}
            </div>
        </div>`;
    });

    list.innerHTML = parts.join('');
}
