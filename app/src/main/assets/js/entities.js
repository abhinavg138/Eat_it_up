/* ================================================================
   entities.js — Game object classes (Particle, FloatingText, Prop,
                 DynamicTrain, Airdrop, Powerup) plus object pooling.
   Depends on: config.js, utils.js (globals), audio.js (playSound),
               ui.js (spawnAlert) — all used inside method bodies.
   ================================================================ */

'use strict';

/* ================================================================
   OBJECT POOLS
   FIX: Original code used `new Particle()` and `new FloatingText()`
   on every eat event, then .splice() to remove dead ones — causing
   O(n) array shifting and frequent GC pressure.
   Fix: Pool reuses instances; splice is replaced by a flag-based
   recycler that runs once per frame.
   ================================================================ */
const _particlePool  = [];
const _floatTextPool = [];

/* ---- PARTICLE ------------------------------------------------- */
class Particle {
    constructor() {
        this.x = 0; this.y = 0;
        this.vx = 0; this.vy = 0;
        this.life = 0; this.decay = 0;
        this.color = '#fff'; this.size = 4;
        this._alive = false;
    }

    init(x, y, color, speedScale) {
        this.x = x; this.y = y;
        this.vx    = randomRange(-50, 50) * speedScale;
        this.vy    = randomRange(-50, 50) * speedScale;
        this.life  = 1;
        this.decay = randomRange(0.02, 0.05);
        this.color = color;
        this.size  = randomRange(3, 8) * speedScale;
        this._alive = true;
        return this;
    }

    update(sdt) {
        this.x    += this.vx * sdt;
        this.y    += this.vy * sdt;
        this.life -= this.decay;
        if (this.life <= 0) this._alive = false;
    }

    render(ctx) {
        ctx.globalAlpha = this.life;
        ctx.fillStyle   = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

/* ---- FLOATING TEXT -------------------------------------------- */
class FloatingText {
    constructor() {
        this.x = 0; this.y = 0; this.vy = -30;
        this.text = ''; this.life = 0;
        this.color = '#fff'; this.scale = 1;
        this._alive = false;
    }

    init(x, y, text, color, scale) {
        this.x = x; this.y = y; this.vy = -30;
        this.text = text; this.life = 1;
        this.color = color; this.scale = scale;
        this._alive = true;
        return this;
    }

    update(sdt) {
        this.y    += this.vy * sdt;
        this.life -= 0.02;
        if (this.life <= 0) this._alive = false;
    }

    render(ctx) {
        ctx.globalAlpha = this.life;
        ctx.fillStyle   = this.color;
        ctx.font        = `bold ${16 * this.scale}px sans-serif`;
        ctx.strokeStyle = 'black'; ctx.lineWidth = 3;
        ctx.strokeText(this.text, this.x, this.y);
        ctx.fillText(this.text, this.x, this.y);
        ctx.globalAlpha = 1;
    }
}

/* ---- Pool spawn helpers --------------------------------------- */
function spawnParticle(x, y, color, speedScale = 1) {
    if (particles.length >= TIER_SETTINGS[PERF_TIER].maxParticles) return;
    const p = _particlePool.pop() || new Particle();
    particles.push(p.init(x, y, color, speedScale));
}

function spawnFloatingText(x, y, text, color, scale = 1) {
    if (floatingTexts.length >= TIER_SETTINGS[PERF_TIER].maxFloatTexts) return;
    const t = _floatTextPool.pop() || new FloatingText();
    floatingTexts.push(t.init(x, y, text, color, scale));
}

/**
 * Return dead particles/texts to their pools.
 * Runs once per frame after all update() calls.
 * Uses reverse-iteration so splice doesn't skip elements.
 */
function recycleDeadObjects() {
    for (let i = particles.length - 1; i >= 0; i--) {
        if (!particles[i]._alive) {
            _particlePool.push(particles.splice(i, 1)[0]);
        }
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        if (!floatingTexts[i]._alive) {
            _floatTextPool.push(floatingTexts.splice(i, 1)[0]);
        }
    }
}

/* ================================================================
   PROP (static buildings/hydrants/barrels + moving cars/peds)
   ================================================================ */
class Prop {
    constructor(x, y, type, size, color) {
        this.x = x; this.y = y;
        this.type = type; this.size = size;
        this.eatRadius = size * 0.7;

        if (type === 'barrel') {
            this.scoreValue = 0;
            this.areaValue  = -200;
        } else {
            this.scoreValue = Math.floor(size * size * 0.1);
            this.areaValue  = Math.PI * (size / 2) * (size / 2);
        }

        this.color  = color;
        this.active = true;
        this.vx = 0; this.vy = 0; this.angle = 0;
    }

    render(ctx) {
        if (!this.active) return;
        const useShadows = TIER_SETTINGS[PERF_TIER].shadows;
        ctx.fillStyle = this.color;

        if (this.type === 'hydrant' || this.type === 'ped') {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
            if (matchSettings.biome === 'scifi' && this.type === 'hydrant') {
                if (useShadows) { ctx.shadowColor = this.color; ctx.shadowBlur = 10; }
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size * 0.5, 0, Math.PI * 2);
                ctx.fillStyle = 'white'; ctx.fill();
                if (useShadows) ctx.shadowBlur = 0;
            }
        } else if (this.type === 'barrel') {
            ctx.fillStyle = '#dc2626';
            ctx.beginPath(); ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'black';
            ctx.beginPath(); ctx.arc(this.x, this.y, this.size * 0.6, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ef4444';
            ctx.font = 'bold 8px sans-serif';
            ctx.fillText('X', this.x - 3, this.y + 3);
        } else if (this.type === 'car') {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate(this.angle);
            if (useShadows) { ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2; }
            if (matchSettings.biome === 'scifi') {
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(-this.size / 2, -this.size / 6, this.size, this.size / 3);
                ctx.fillStyle = '#fff';
                ctx.beginPath(); ctx.arc(-this.size / 2, 0, this.size / 4, 0, Math.PI * 2); ctx.fill();
            } else if (matchSettings.biome === 'medieval') {
                ctx.fillStyle = '#78350f';
                ctx.fillRect(-this.size / 2, -this.size / 3, this.size * 0.7, this.size * 0.6);
                ctx.fillStyle = '#451a03';
                ctx.beginPath(); ctx.arc(this.size * 0.3, 0, this.size / 4, 0, Math.PI * 2); ctx.fill();
            } else {
                ctx.fillRect(-this.size / 2, -this.size / 4, this.size, this.size / 2);
                ctx.fillStyle = '#94a3b8';
                ctx.fillRect(-this.size / 4, -this.size / 4 + 1, this.size / 2, this.size / 2 - 2);
            }
            if (useShadows) { ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }
            ctx.restore();
        } else {
            // Building (house / skyscraper)
            ctx.save();
            if (useShadows) {
                ctx.shadowColor = 'rgba(0,0,0,0.4)';
                ctx.shadowBlur  = this.size * 0.2;
                ctx.shadowOffsetY = this.size * 0.2;
                ctx.shadowOffsetX = this.size * 0.1;
            }
            if (matchSettings.biome === 'park') {
                ctx.beginPath(); ctx.arc(this.x, this.y, this.size / 1.5, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = 'rgba(0,0,0,0.2)';
                ctx.beginPath(); ctx.arc(this.x, this.y, this.size / 2.5, 0, Math.PI * 2); ctx.fill();
            } else if (matchSettings.biome === 'scifi') {
                ctx.beginPath(); ctx.arc(this.x, this.y, this.size / 1.8, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.stroke();
            } else if (matchSettings.biome === 'medieval') {
                ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
                ctx.fillStyle = '#1c1917';
                const tw = this.size * 0.3;
                ctx.fillRect(this.x - this.size / 2 - tw / 2, this.y - this.size / 2 - tw / 2, tw, tw);
                ctx.fillRect(this.x + this.size / 2 - tw / 2, this.y - this.size / 2 - tw / 2, tw, tw);
                ctx.fillRect(this.x - this.size / 2 - tw / 2, this.y + this.size / 2 - tw / 2, tw, tw);
                ctx.fillRect(this.x + this.size / 2 - tw / 2, this.y + this.size / 2 - tw / 2, tw, tw);
            } else {
                // City facades: layered roof, inset face and windows. This is
                // only drawn for viewport-culled props and keeps LOW tier lean.
                const half = this.size / 2;
                ctx.fillRect(this.x - half, this.y - half, this.size, this.size);
                ctx.fillStyle = 'rgba(255,255,255,0.15)';
                ctx.fillRect(this.x - half + 4, this.y - half + 4, this.size - 8, Math.max(4, this.size * 0.1));
                ctx.fillStyle = 'rgba(15,23,42,0.22)';
                ctx.fillRect(this.x - half + 5, this.y - half + this.size * 0.2, this.size - 10, this.size * 0.75);
                if (PERF_TIER !== 'LOW') {
                    const cols = this.type === 'skyscraper' ? 3 : 2;
                    const rows = this.type === 'skyscraper' ? 4 : 2;
                    const gap = this.size / (Math.max(cols, rows) + 2);
                    const win = Math.max(3, gap * 0.48);
                    ctx.fillStyle = this.type === 'skyscraper' ? '#bae6fd' : '#fef3c7';
                    for (let wx = 0; wx < cols; wx++) {
                        for (let wy = 0; wy < rows; wy++) {
                            ctx.globalAlpha = 0.45 + ((wx + wy + Math.floor(this.x)) % 3) * 0.2;
                            ctx.fillRect(this.x - half + gap * (wx + 1.25), this.y - half + gap * (wy + 1.6), win, win);
                        }
                    }
                    ctx.globalAlpha = 1;
                }
            }
            ctx.restore();
        }
    }
}

/* ================================================================
   DYNAMIC TRAIN
   ================================================================ */
class DynamicTrain {
    constructor() {
        this.active = false;
        this.x = 0; this.y = 0;
        this.vx = 0; this.vy = 0;
        this.width = 100; this.length = 800;
        this.angle = 0;
        this.areaValue  = 12000;
        this.scoreValue = 5000;
        this.eatRadius  = 150;
    }

    spawn() {
        this.active = true;
        const horizontal = Math.random() > 0.5;
        const isFwd      = Math.random() > 0.5;
        if (horizontal) {
            this.y     = Math.floor(randomRange(0, MAP_SIZE / 300)) * 300;
            this.x     = isFwd ? -this.length : MAP_SIZE + this.length;
            this.vx    = isFwd ? 600 : -600; this.vy = 0;
            this.angle = 0;
        } else {
            this.x     = Math.floor(randomRange(0, MAP_SIZE / 300)) * 300;
            this.y     = isFwd ? -this.length : MAP_SIZE + this.length;
            this.vx    = 0; this.vy = isFwd ? 600 : -600;
            this.angle = Math.PI / 2;
        }
        spawnAlert('TRAIN EVENT', 'Watch out!');
        playSound('train');
    }

    update(dt) {
        if (!this.active) return;
        const sdt = dt / 1000;
        this.x += this.vx * sdt;
        this.y += this.vy * sdt;
        if (this.x < -this.length * 2 || this.x > MAP_SIZE + this.length * 2 ||
            this.y < -this.length * 2 || this.y > MAP_SIZE + this.length * 2) {
            this.active = false;
        }
    }

    render(ctx) {
        if (!this.active) return;
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.fillStyle = matchSettings.biome === 'scifi'    ? '#0ea5e9' :
                        matchSettings.biome === 'medieval' ? '#78350f' : '#1e293b';
        ctx.shadowColor = 'black'; ctx.shadowBlur = 10;
        if (this.vx < 0 || this.vy < 0) {
            ctx.fillRect(0, -this.width / 2, this.length, this.width);
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(0, -this.width / 2 + 10, 20, this.width - 20);
        } else {
            ctx.fillRect(-this.length, -this.width / 2, this.length, this.width);
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(-20, -this.width / 2 + 10, 20, this.width - 20);
        }
        ctx.restore();
    }
}

/* ================================================================
   AIRDROP
   ================================================================ */
class Airdrop {
    constructor() {
        this.active = false;
        this.x = 0; this.y = 0;
        this.targetX = 0; this.targetY = 0;
        this.progress = 0;
    }

    spawn() {
        this.active   = true;
        this.targetX  = randomRange(500, MAP_SIZE - 500);
        this.targetY  = randomRange(500, MAP_SIZE - 500);
        this.x        = this.targetX - 1000;
        this.y        = this.targetY - 1000;
        this.progress = 0;
        spawnAlert('AIRDROP', 'Mega Powerup Incoming!');
        playSound('powerup');
    }

    update(dt) {
        if (!this.active) return;
        this.progress += dt / 3000;
        this.x = this.targetX - 1000 * (1 - this.progress);
        this.y = this.targetY - 1000 * (1 - this.progress);
        if (this.progress >= 1) {
            this.active = false;
            powerups.push(new Powerup(this.targetX, this.targetY, 'mega'));
            for (let i = 0; i < 20; i++) spawnParticle(this.targetX, this.targetY, '#facc15', 3);
        }
    }

    render(ctx) {
        if (!this.active) return;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath(); ctx.arc(this.x, this.y, 60, 0, Math.PI * 2); ctx.fill();
        ctx.translate(this.targetX, this.targetY);
        const dropY = -1000 * (1 - this.progress);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(-20, dropY - 20, 40, 40);
        ctx.fillStyle = '#ca8a04';
        ctx.fillRect(-20, dropY - 5, 40, 10);
        ctx.fillRect(-5, dropY - 20, 10, 40);
        ctx.restore();
    }
}

/* ================================================================
   POWERUP
   FIX: Original used Date.now() directly inside render() which was
   called every frame. Now accepts a cached `now` timestamp from the
   game loop to avoid repeated system calls.
   ================================================================ */
class Powerup {
    constructor(x, y, pType) {
        this.x = x; this.y = y;
        this.pType     = pType;
        this.active    = true;
        this.eatRadius = 15;
        this.size      = pType === 'mega' ? 25 : 15;
    }

    render(ctx, nowMs) {
        if (!this.active) return;
        const floatY     = Math.sin(nowMs / 200) * 5;
        const useShadows = TIER_SETTINGS[PERF_TIER].shadows;
        const baseColor  = this.pType === 'magnet' ? '#3b82f6' :
                          (this.pType === 'mega'   ? '#ef4444' : '#facc15');
        ctx.save();
        ctx.fillStyle = baseColor;
        if (useShadows) { ctx.shadowColor = baseColor; ctx.shadowBlur = this.pType === 'mega' ? 30 : 15; }
        ctx.beginPath();
        ctx.arc(this.x, this.y + floatY, this.size, 0, Math.PI * 2);
        ctx.fill();
        if (useShadows) ctx.shadowBlur = 0;
        ctx.fillStyle = 'white';
        ctx.font      = 'bold 12px sans-serif';
        ctx.fillText(
            this.pType === 'magnet' ? 'M' : (this.pType === 'mega' ? 'MAX' : 'F'),
            this.x - (this.pType === 'mega' ? 12 : 5),
            this.y + floatY + 4
        );
        ctx.restore();
    }
}
