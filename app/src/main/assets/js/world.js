/* ================================================================
   world.js — Map generation (static props) and background rendering.
   Depends on: config.js, utils.js, entities.js (Prop class).
   ================================================================ */

'use strict';

/** Spatial hash: maps chunk keys → arrays of static Prop objects. */
let spatialHash = {};

/** All static props (buildings, hydrants, barrels). */
let staticProps = [];

function addStaticProp(prop) {
    staticProps.push(prop);
    const cx  = Math.floor(prop.x / CHUNK_SIZE);
    const cy  = Math.floor(prop.y / CHUNK_SIZE);
    const key = cx + ',' + cy;
    if (!spatialHash[key]) spatialHash[key] = [];
    spatialHash[key].push(prop);
}

/**
 * Generate all static map props for the current biome.
 * Called once per match start — not every frame.
 */
function generateMapStatics() {
    staticProps = [];
    spatialHash = {};

    const BLOCK = 300;
    const ROAD  = 100;
    const pal   = PALETTES[matchSettings.biome];

    for (let bx = 0; bx < MAP_SIZE; bx += BLOCK) {
        for (let by = 0; by < MAP_SIZE; by += BLOCK) {
            // Buildings
            const numBuildings = randomInt(5, 12);
            for (let i = 0; i < numBuildings; i++) {
                const px    = bx + ROAD / 2 + randomRange(15, BLOCK - ROAD - 30);
                const py    = by + ROAD / 2 + randomRange(15, BLOCK - ROAD - 30);
                const type  = Math.random() > 0.3 ? 'house' : 'skyscraper';
                const size  = type === 'house' ? randomRange(30, 50) : randomRange(70, 120);
                const color = type === 'house'
                    ? pal.house[randomInt(0, pal.house.length)]
                    : pal.skyscraper[randomInt(0, pal.skyscraper.length)];
                addStaticProp(new Prop(px, py, type, size, color));
            }

            // Barrel (hazard)
            if (Math.random() > 0.6) {
                addStaticProp(new Prop(bx + BLOCK / 2, by + BLOCK / 2, 'barrel', 18, '#dc2626'));
            }

            // Hydrants along road edges
            const numProps = randomInt(3, 7);
            for (let h = 0; h < numProps; h++) {
                if (Math.random() > 0.5) {
                    let hx = bx + randomRange(0, BLOCK);
                    let hy = by + ROAD / 2 * (Math.random() > 0.5 ? 1 : -1);
                    hy += hy > by ? 10 : -10;
                    addStaticProp(new Prop(hx, hy, 'hydrant', 6, pal.hydrant));
                } else {
                    let hx = bx + ROAD / 2 * (Math.random() > 0.5 ? 1 : -1);
                    hx += hx > bx ? 10 : -10;
                    let hy = by + randomRange(0, BLOCK);
                    addStaticProp(new Prop(hx, hy, 'hydrant', 6, pal.hydrant));
                }
            }
        }
    }
}

/**
 * Render only the VISIBLE portion of the map background.
 *
 * FIX: Original renderMap() filled the entire 3500×3500 world every frame:
 *   ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE)  ← 12.25 M pixels² fill every tick
 *   + all road lines from 0 to MAP_SIZE      ← even lines off-screen
 *
 * Fix: Clip fills and road generation to the visible logical rectangle
 * [left, right] × [top, bottom]. Roads outside the viewport are skipped
 * entirely. This is the biggest single rendering win.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cameraX  — world-space camera centre X
 * @param {number} cameraY  — world-space camera centre Y
 * @param {number} halfW    — half the visible world-space width  (logicalW / 2 / zoom)
 * @param {number} halfH    — half the visible world-space height (logicalH / 2 / zoom)
 */
function renderMap(ctx, cameraX, cameraY, halfW, halfH) {
    const pal   = PALETTES[matchSettings.biome];
    const BLOCK = 300;
    const ROAD  = 100;

    // Visible world-space rectangle with a small overdraw margin
    const left   = cameraX - halfW - BLOCK;
    const right  = cameraX + halfW + BLOCK;
    const top    = cameraY - halfH - BLOCK;
    const bottom = cameraY + halfH + BLOCK;

    // Background fill — only the visible rectangle, not the whole 3500x3500 world
    ctx.fillStyle = pal.bg;
    ctx.fillRect(left, top, right - left, bottom - top);

    // Road columns (vertical) — only those intersecting [left, right]
    ctx.fillStyle = pal.road;
    ctx.beginPath();
    const firstCol = Math.floor(left / BLOCK) * BLOCK;
    for (let x = firstCol; x <= right; x += BLOCK) {
        ctx.rect(x - ROAD / 2, top, ROAD, bottom - top);
    }
    // Road rows (horizontal) — only those intersecting [top, bottom]
    const firstRow = Math.floor(top / BLOCK) * BLOCK;
    for (let y = firstRow; y <= bottom; y += BLOCK) {
        ctx.rect(left, y - ROAD / 2, right - left, ROAD);
    }
    ctx.fill();

    // Road shoulders and lane-edge highlights add depth while using the
    // same viewport-limited loops as the base road pass.
    if (matchSettings.biome === 'city') {
        ctx.strokeStyle = 'rgba(15,23,42,0.42)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let x = firstCol; x <= right; x += BLOCK) {
            ctx.moveTo(x - ROAD / 2, top); ctx.lineTo(x - ROAD / 2, bottom);
            ctx.moveTo(x + ROAD / 2, top); ctx.lineTo(x + ROAD / 2, bottom);
        }
        for (let y = firstRow; y <= bottom; y += BLOCK) {
            ctx.moveTo(left, y - ROAD / 2); ctx.lineTo(right, y - ROAD / 2);
            ctx.moveTo(left, y + ROAD / 2); ctx.lineTo(right, y + ROAD / 2);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = firstCol; x <= right; x += BLOCK) {
            ctx.moveTo(x - ROAD / 2 + 7, top); ctx.lineTo(x - ROAD / 2 + 7, bottom);
        }
        for (let y = firstRow; y <= bottom; y += BLOCK) {
            ctx.moveTo(left, y - ROAD / 2 + 7); ctx.lineTo(right, y - ROAD / 2 + 7);
        }
        ctx.stroke();
    }

    // Dashed centre lines
    if (pal.roadLine !== 'transparent') {
        ctx.strokeStyle = pal.roadLine;
        ctx.lineWidth   = 4;
        ctx.setLineDash([20, 20]);
        ctx.beginPath();
        for (let x = firstCol; x <= right; x += BLOCK) {
            ctx.moveTo(x, top); ctx.lineTo(x, bottom);
        }
        for (let y = firstRow; y <= bottom; y += BLOCK) {
            ctx.moveTo(left, y); ctx.lineTo(right, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
    }

    // Battle Royale danger zone overlay
    if (matchSettings.mode === 'br') {
        ctx.fillStyle = 'rgba(239,68,68,0.15)';
        ctx.beginPath();
        ctx.rect(left, top, right - left, bottom - top);
        ctx.arc(MAP_SIZE / 2, MAP_SIZE / 2, matchSettings.brRadius, 0, Math.PI * 2, true);
        ctx.fill();
        ctx.strokeStyle = 'red'; ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(MAP_SIZE / 2, MAP_SIZE / 2, matchSettings.brRadius, 0, Math.PI * 2);
        ctx.stroke();
    }
}
