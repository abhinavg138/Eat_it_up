/* ================================================================
   main.js — Entry point. Wires all DOM events and initialises state.
   Loads last (after all other scripts). Runs at eval time because all
   scripts are placed at the end of <body>, so DOM is ready.
   ================================================================ */

'use strict';

// ---- One-time initialisation (runs when script is parsed) --------

cacheUIElements();                        // ui.js — populate UI object

document.getElementById('menuCoinsText').innerText = totalCoins;

resizeCanvas();                           // game.js
window.addEventListener('resize', resizeCanvas);
if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', resizeCanvas);
}

initTouchControls();                      // input.js
renderQuests();                           // quests.js
renderProgression();                      // progression.js

// ---- SKIN SELECTOR ---------------------------------------------
document.querySelectorAll('.skin-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        playSound('click');
        document.querySelectorAll('.skin-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        equippedSkin = btn.dataset.skin;
    });
});

// ---- LEADERBOARD TOGGLE ----------------------------------------
let _lbOpen = false;
document.getElementById('leaderboardToggle').addEventListener('click', () => {
    _lbOpen = !_lbOpen;
    UI.leaderboardList.classList.toggle('hidden', !_lbOpen);
    document.getElementById('lbArrow').style.transform = _lbOpen ? 'rotate(180deg)' : 'rotate(0deg)';
});

// ---- BUTTON BINDINGS -------------------------------------------
document.getElementById('toggleMusicBtn').addEventListener('click',  toggleMusic);
document.getElementById('toggleSfxBtn').addEventListener(  'click',  toggleSfx);
document.getElementById('startBtn').addEventListener(       'click',  startGame);
document.getElementById('restartBtn').addEventListener(     'click',  startGame);
document.getElementById('gameOverMenuBtn').addEventListener('click',  quitToMenu);
document.getElementById('resumeBtn').addEventListener(      'click',  togglePause);
document.getElementById('quitBtn').addEventListener(        'click',  quitToMenu);
document.getElementById('pauseGameBtn').addEventListener(   'click',  togglePause);

// A WebView can be backgrounded without delivering a touchend. Clear direction
// immediately and pause so resuming cannot move the player unexpectedly.
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        resetJoystick();
        if (gameActive && !isPaused) togglePause();
    }
});
