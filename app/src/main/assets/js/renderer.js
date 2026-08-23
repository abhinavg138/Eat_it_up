/* ================================================================
   renderer.js — Full render pipeline with viewport culling and
                 optional ?debug=1 performance overlay.
   Depends on: all game globals (canvas, ctx, dpr, logicalW/H, zoom,
               cameraX/Y, holes, staticProps, spatialHash,
               movingEntities, powerups, particles, floatingTexts,
               dynamicTrain, airdrops, PERF_TIER, lastTime, bgmTimer).
   ================================================================ */

'use strict';

/* ---- Debug overlay ------------------------------------------- */
const _debug = {
    enabled:     new URLSearchParams(window.location.search).get('debug') === '1',
    fps:         0,
    fpsHistory:  [],
    lastFpsTs:   0,
};

/**
 * Single full render pass.
 * Static prop rendering uses spatial-hash viewport query (no Set needed —
 * props already live in one canonical chunk; multi-chunk overlap only occurs
 * for very large props and is negligible).
 * Moving entity and particle rendering is viewport-culled.
 *
 * @param {DOMHighResTimeStamp} timestamp — from requestAnimationFrame callback
 */
function renderFrame(timestamp) {
    // Black clear for the whole physical canvas
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // --- World-space transform ---
    ctx.save();
    ctx.scale(dpr, dpr);                                // DPR: physical → logical pixels
    ctx.translate(logicalW / 2, logicalH / 2);          // logical centre
    ctx.scale(zoom, zoom);
    ctx.translate(-cameraX, -cameraY);

    // Visible world-space half-extents
    const halfW = (logicalW / 2) / zoom;
    const halfH = (logicalH / 2) / zoom;

    // Culling rectangle (with small margin for edge objects)
    const vLeft   = cameraX - halfW - 150;
    const vRight  = cameraX + halfW + 150;
    const vTop    = cameraY - halfH - 150;
    const vBottom = cameraY + halfH + 150;

    // --- Background / roads (viewport-culled fill) ---
    renderMap(ctx, cameraX, cameraY, halfW, halfH);

    // --- Static props (spatial-hash viewport query) ---
    {
        const cxMin = Math.floor((vLeft)   / CHUNK_SIZE);
        const cxMax = Math.floor((vRight)  / CHUNK_SIZE);
        const cyMin = Math.floor((vTop)    / CHUNK_SIZE);
        const cyMax = Math.floor((vBottom) / CHUNK_SIZE);

        for (let cx = cxMin; cx <= cxMax; cx++) {
            for (let cy = cyMin; cy <= cyMax; cy++) {
                const chunk = spatialHash[cx + ',' + cy];
                if (!chunk) continue;
                for (const prop of chunk) {
                    if (prop.active) prop.render(ctx);
                }
            }
        }
    }

    // --- Powerups (viewport-culled) ---
    for (const p of powerups) {
        if (p.active && p.x > vLeft && p.x < vRight && p.y > vTop && p.y < vBottom) {
            p.render(ctx, timestamp);
        }
    }

    // --- Dynamic train and airdrops ---
    dynamicTrain.render(ctx);
    for (const a of airdrops) a.render(ctx);

    // --- Moving entities (viewport-culled) ---
    // FIX: Original code drew all 300 entities every frame even when most
    // were off-screen. With zoom ~0.5 on a 1080p screen, the viewport shows
    // only ~30-40% of the world — so half the draws were wasted.
    for (const e of movingEntities) {
        if (e.active && e.x > vLeft && e.x < vRight && e.y > vTop && e.y < vBottom) {
            e.render(ctx);
        }
    }

    // --- Bots then player (player always on top) ---
    for (const h of holes) { if (!h.isPlayer && h.alive) h.render(ctx); }
    const player = holes.find(h => h.isPlayer);
    if (player && player.alive) player.render(ctx);

    // --- Particles (viewport-culled) ---
    for (const p of particles) {
        if (p._alive && p.x > vLeft && p.x < vRight && p.y > vTop && p.y < vBottom) {
            p.render(ctx);
        }
    }

    // --- Floating texts ---
    ctx.textAlign = 'left';
    for (const t of floatingTexts) {
        if (t._alive && t.x > vLeft && t.x < vRight && t.y > vTop && t.y < vBottom) {
            t.render(ctx);
        }
    }

    ctx.restore();

    // --- Debug overlay (screen-space; not affected by world transform) ---
    if (_debug.enabled) _renderDebugOverlay(timestamp);
}

function _renderDebugOverlay(timestamp) {
    // Update FPS estimate every 500ms
    if (timestamp - _debug.lastFpsTs >= 500) {
        _debug.lastFpsTs = timestamp;
        if (_debug.fpsHistory.length > 0) {
            _debug.fps = Math.round(
                _debug.fpsHistory.reduce((a, b) => a + b, 0) / _debug.fpsHistory.length
            );
        }
        _debug.fpsHistory = [];
    }
    if (lastTime > 0) {
        _debug.fpsHistory.push(1000 / Math.max(1, timestamp - lastTime));
        if (_debug.fpsHistory.length > 60) _debug.fpsHistory.shift();
    }

    const activeMoving = movingEntities.filter(e => e.active).length;
    const aliveHoles   = holes.filter(h => h.alive).length;
    const lines = [
        `FPS: ${_debug.fps}  |  Tier: ${PERF_TIER}`,
        `Particles: ${particles.length} / ${TIER_SETTINGS[PERF_TIER].maxParticles}`,
        `FloatTexts: ${floatingTexts.length} / ${TIER_SETTINGS[PERF_TIER].maxFloatTexts}`,
        `StaticProps: ${staticProps.length}`,
        `MovingEnt: ${activeMoving} / 300`,
        `Holes alive: ${aliveHoles} / ${holes.length}`,
        `Zoom: ${zoom.toFixed(3)}  |  DPR: ${dpr}`,
        `Canvas: ${canvas.width} × ${canvas.height} px`,
        `BGM: ${bgmTimer !== null ? 'running (setTimeout)' : 'stopped'}`,
        `Biome: ${matchSettings.biome}  |  Mode: ${matchSettings.mode}`,
    ];

    const lineH = 17;
    const padX  = 10, padY = 10;
    const boxW  = 260;
    const boxH  = lines.length * lineH + padY * 2;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(4, 4, boxW, boxH);

    ctx.fillStyle    = '#00ff88';
    ctx.font         = 'bold 12px monospace';
    ctx.textAlign    = 'left';
    ctx.textBaseline = 'top';
    lines.forEach((line, i) => {
        ctx.fillText(line, padX, padY + i * lineH);
    });
    ctx.restore();
}
