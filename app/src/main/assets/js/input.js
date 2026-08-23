/* ================================================================
   input.js — Dynamic joystick (touch + mouse) and keyboard input.
   Depends on: game globals (gameActive, isPaused, jx, jy,
               resetJoystick, togglePause) — all used inside
               event callbacks (no load-order issue).
   ================================================================ */

'use strict';

let jx = 0;   // Normalized joystick X  (-1 to 1)
let jy = 0;   // Normalized joystick Y  (-1 to 1)

/** Called by game.js on pause/resume/quit/restart to clear joystick state. */
let resetJoystick = () => {};

function initTouchControls() {
    const joystickBase = document.getElementById('dynamicJoystick');
    const joystickKnob = document.getElementById('dynamicKnob');
    const gameCanvas   = document.getElementById('gameCanvas');

    let isDragging = false;
    let startX = 0, startY = 0;
    const MAX_RADIUS = 64;

    function handleStart(clientX, clientY) {
        if (!gameActive || isPaused) return;
        isDragging = true;
        startX = clientX;
        startY = clientY;
        joystickBase.style.left = `${startX}px`;
        joystickBase.style.top  = `${startY}px`;
        joystickBase.classList.remove('hidden');
        joystickKnob.style.transform = 'translate(0px, 0px)';
        jx = 0; jy = 0;
    }

    function handleMove(clientX, clientY) {
        if (!isDragging) return;
        let dx   = clientX - startX;
        let dy   = clientY - startY;
        const d  = Math.sqrt(dx * dx + dy * dy);
        if (d > MAX_RADIUS) { dx = (dx / d) * MAX_RADIUS; dy = (dy / d) * MAX_RADIUS; }
        joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        jx = dx / MAX_RADIUS;
        jy = dy / MAX_RADIUS;
    }

    resetJoystick = () => {
        isDragging = false;
        jx = 0; jy = 0;
        joystickBase.classList.add('hidden');
    };

    // Touch events (passive:false so we can call preventDefault to block scroll)
    gameCanvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        handleStart(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }, { passive: false });

    window.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        e.preventDefault();
        handleMove(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }, { passive: false });

    window.addEventListener('touchend',    () => { if (isDragging) resetJoystick(); });
    window.addEventListener('touchcancel', () => { if (isDragging) resetJoystick(); });

    // Mouse fallback (desktop testing)
    gameCanvas.addEventListener('mousedown', (e) => { e.preventDefault(); handleStart(e.clientX, e.clientY); });
    window.addEventListener('mousemove',   (e) => { if (isDragging) handleMove(e.clientX, e.clientY); });
    window.addEventListener('mouseup',     ()  => { if (isDragging) resetJoystick(); });
}

// Keyboard: Escape → pause
window.addEventListener('keydown', (e) => {
    if (!gameActive) return;
    if (e.key === 'Escape') togglePause();
});
